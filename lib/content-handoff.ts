import { reviewContentDraft, type SeoDraft } from "./content-editor";

export type ContentBrief = {
  action:"update"|"create"|"hold";
  website:string; target:string; audience:string; goal:string; intent:string;
  scopeNote:string; sources:string;
};
export type ReviewConfirmations = { scope:boolean; facts:boolean; editorial:boolean };
export const blankBrief:ContentBrief={action:"update",website:"",target:"",audience:"",goal:"",intent:"",scopeNote:"",sources:""};
export const unchecked:ReviewConfirmations={scope:false,facts:false,editorial:false};
const safeHttps=(text:string)=>{
  if(!URL.canParse(text)) return null;
  const url=new URL(text);
  return url.protocol==="https:"&&!url.username&&!url.password?url:null;
};
const paragraphKey=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();

export function contentHandoff(draft:SeoDraft,brief:ContentBrief,checks:ReviewConfirmations) {
  const website=safeHttps(brief.website.trim()), target=safeHttps(brief.target.trim());
  const sources=[...new Set(brief.sources.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
  const invalidSources=sources.filter(source=>!safeHttps(source));
  const blockers:string[]=[];
  if(brief.action==="hold") blockers.push("hold");
  if(!website) blockers.push("website");
  if((brief.action==="update"&&!target)||(brief.target.trim()&&(!target||target.origin!==website?.origin))) blockers.push("target");
  if(!brief.audience.trim()||!brief.goal.trim()||!brief.intent.trim()) blockers.push("brief");
  if(brief.action==="create"&&!brief.scopeNote.trim()) blockers.push("existing_pages");
  if(!draft.title.trim()||!draft.description.trim()||!draft.body.trim()) blockers.push("draft");
  if(invalidSources.length) blockers.push("sources");
  if(!checks.scope||!checks.facts||!checks.editorial) blockers.push("approval");

  const editor=reviewContentDraft(draft);
  const paragraphs=new Set<string>();
  let repeated=0;
  for(const block of draft.body.split(/\r?\n\s*\r?\n/)) {
    const normalized=paragraphKey(block);
    if(normalized.length<100||/^(?:#|>|\x60\x60\x60)/.test(normalized)) continue;
    if(paragraphs.has(normalized)) repeated++;
    paragraphs.add(normalized);
  }
  return { blockers,ready:blockers.length===0,sources,invalidSources:invalidSources.length,
    editorial:{repeated,headingJumps:editor.headings.filter(heading=>heading.skipsLevel).length,longSentences:editor.longSentenceCount} };
}

export function exportContentHandoff(draft:SeoDraft,brief:ContentBrief,checks:ReviewConfirmations,now=new Date()) {
  const result=contentHandoff(draft,brief,checks);
  if(!result.ready) return null;
  return {
    schema:"siteradar-editorial-handoff-v1",
    kind:"manual_editorial_handoff",
    preparedAt:now.toISOString(),
    // The user decides where to hand off or publish this draft. No CMS request is made.
    brief:{action:brief.action,website:brief.website.trim(),target:brief.target.trim()||null,
      audience:brief.audience.trim(),goal:brief.goal.trim(),intent:brief.intent.trim(),scopeNote:brief.scopeNote.trim()||null,
      sources:result.sources},
    draft,
    manualChecks:{...checks},
    reviewCues:result.editorial,
  };
}
