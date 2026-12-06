import {load} from 'cheerio';

export const repairLimits = {source:250000,title:200,description:500};
export type RepairIssue = 'source' | 'changes' | 'bounds' | 'head' | 'duplicate' | 'placement' | 'attribute';
export class HtmlRepairError extends Error {
  constructor(public code: RepairIssue) { super(code); }
}
type Patch = {start:number;end:number;text:string};
type Span = {startOffset:number;endOffset:number};
type MetadataChange = {before:string|null;after:string};
const textEscape = (value:string) => value.replace(/[&<>]/g,c => c==='&' ? '&amp;' : c==='<' ? '&lt;' : '&gt;');
const attrEscape = (value:string) => textEscape(value).replace(/"/g,'&quot;');
const span = (location:unknown): Span | null => {
  if (!location || typeof location !== 'object' || !('startOffset' in location) || !('endOffset' in location)) return null;
  const {startOffset,endOffset} = location;
  return typeof startOffset === 'number' && typeof endOffset === 'number' ? {startOffset,endOffset} : null;
};
function tags(node:{sourceCodeLocation?:unknown}) {
  const mark = node.sourceCodeLocation;
  return {
    start:mark && typeof mark === 'object' && 'startTag' in mark ? span(mark.startTag) : null,
    end:mark && typeof mark === 'object' && 'endTag' in mark ? span(mark.endTag) : null,
  };
}
// Source location offsets for attributes alone can silently hide duplicate attributes. Read only the known start tag.
function scanAttributes(tag: string) {
  const attributes: {name:string;valueStart:number|null;valueEnd:number;nameEnd:number}[] = [];
  const open = /^<meta(?=[\t\n\f\r />])/i.exec(tag);
  if (!open) throw new HtmlRepairError('attribute');
  let index = open[0].length;
  const spaces = () => { while (/[\t\n\f\r ]/.test(tag[index] ?? '')) index++; };
  while (index < tag.length) {
    spaces();
    if (/^(?:\/>|>)$/.test(tag.slice(index))) return {attributes, close:index};
    const name = /^[^\t\n\f\r =/>'"<]+/.exec(tag.slice(index));
    if (!name) throw new HtmlRepairError('attribute');
    index += name[0].length;
    const nameEnd = index;
    spaces();
    let valueStart: number | null = null;
    if (tag[index] === '=') {
      ++index;
      spaces();
      valueStart = index;
      const next = tag[index];
      if (next === '"' || next === "'") {
        const end = tag.indexOf(next,index+1);
        if (end === -1) throw new HtmlRepairError('attribute');
        index = end + 1;
      } else {
        const value = /^[^\t\n\f\r >'"<`=]+/.exec(tag.slice(index));
        if (!value) throw new HtmlRepairError('attribute');
        index += value[0].length;
      }
    }
    attributes.push({name:name[0].toLowerCase(),valueStart,valueEnd:index,nameEnd});
  }
  throw new HtmlRepairError('attribute');
}

export function previewHtmlRepair(source:string, input:{title:string;description:string}) {
  if (!source.trim() || source.length > repairLimits.source) throw new HtmlRepairError('source');
  if (input.title.length > repairLimits.title || input.description.length > repairLimits.description ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(input.title+input.description)) throw new HtmlRepairError('bounds');
  const title = input.title.trim(), description = input.description.trim();
  if (!title && !description) throw new HtmlRepairError('changes');
  // No browser DOM: reading source ranges in an inert parser never runs any content.
  const tree = load(source,{sourceCodeLocationInfo:true});
  const head = tree('html > head').get(0);
  const headTags = head ? tags(head) : null;
  if (!head || !headTags?.start || !headTags.end) throw new HtmlRepairError('head');
  const hStart = headTags.start.endOffset, hEnd = headTags.end.startOffset;
  const patches:Patch[] = [];
  const insertions:string[] = [];
  const changes:{title?: MetadataChange;description?:MetadataChange} = {};
  if (title) {
    const options = tree('title').filter((_,node) => !tree(node).closest('svg,template').length).toArray();
    if (options.length > 1) throw new HtmlRepairError('duplicate');
    const entry = options[0];
    if (entry) {
      const range = tags(entry);
      if (entry.parent !== head || !range.start || !range.end ||
        range.start.startOffset < hStart || range.end.endOffset > hEnd) throw new HtmlRepairError('placement');
      changes.title = {before:tree(entry).text(),after:title};
      patches.push({start:range.start.endOffset,end:range.end.startOffset,text:textEscape(title)});
    } else {
      changes.title = {before:null,after:title};
      insertions.push('<title>' + textEscape(title) + '</title>');
    }
  }
  if (description) {
    const options = tree('meta[name]').filter((_,node) => !tree(node).closest('template').length &&
      tree(node).attr('name')?.trim().toLowerCase()==='description').toArray();
    if (options.length > 1) throw new HtmlRepairError('duplicate');
    const entry = options[0];
    const replacement = '"' + attrEscape(description) + '"';
    if (entry) {
      const range = tags(entry).start;
      if (entry.parent !== head || !range || range.startOffset < hStart || range.endOffset > hEnd) throw new HtmlRepairError('placement');
      const parsed = scanAttributes(source.slice(range.startOffset,range.endOffset));
      const names=parsed.attributes.filter(attr=>attr.name==='name');
      const content=parsed.attributes.filter(attr=>attr.name==='content');
      if (names.length!==1 || content.length>1) throw new HtmlRepairError('duplicate');
      changes.description = {before:tree(entry).attr('content') ?? null,after:description};
      const attribute = content[0];
      if (attribute?.valueStart != null) patches.push({
        start:range.startOffset+attribute.valueStart,end:range.startOffset+attribute.valueEnd,text:replacement,
      });
      else if (attribute) patches.push({start:range.startOffset+attribute.nameEnd,end:range.startOffset+attribute.nameEnd,text:'='+replacement});
      else patches.push({start:range.startOffset+parsed.close,end:range.startOffset+parsed.close,text:' content='+replacement});
    } else {
      changes.description = {before:null,after:description};
      insertions.push('<meta name="description" content='+replacement+'>');
    }
  }
  if (insertions.length) {
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    patches.push({start:hEnd,end:hEnd,text:newline+insertions.map(line=>'  '+line).join(newline)+newline});
  }
  let html=source;
  for (const patch of patches.sort((a,b)=>b.start-a.start)) html=html.slice(0,patch.start)+patch.text+html.slice(patch.end);
  return {html,changes};
}
