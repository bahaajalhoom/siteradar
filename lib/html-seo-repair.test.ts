import { describe, expect, it } from 'vitest';
import { previewHtmlRepair } from './html-seo-repair';

const wrap = (head:string,body = '<script>window.original=true</script>') =>
  '<!doctype html>\r\n<html lang="en"><head data-n="1">\r\n'+head+'\r\n</head><body>'+body+'</body></html>';

describe('offline HTML SEO patch preview',()=>{
  it('changes only targeted ranges, preserves original scripts, and escapes replacement content',()=>{
    const source=wrap('<TITLE class="custom">Original &amp; title</TITLE>\r\n  <META data-a=1 NAME="Description" CONTENT = \'Old &quot;text&quot;\' />');
    const out=previewHtmlRepair(source,{title:'New </title> & <script>',description:'New "quoted" & <image>'});
    expect(out.changes).toEqual({title:{before:'Original & title',after:'New </title> & <script>'},description:{before:'Old "text"',after:'New "quoted" & <image>'}});
    expect(out.html).toBe(source.replace('Original &amp; title','New &lt;/title&gt; &amp; &lt;script&gt;')
      .replace("'Old &quot;text&quot;'","\"New &quot;quoted&quot; &amp; &lt;image&gt;\""));
  });

  it('adds missing tags inside the explicit head while leaving all unrelated source unchanged',()=>{
    const source=wrap('<!-- no metadata -->');
    const patch=previewHtmlRepair(source,{title:'Title',description:'Description'});
    expect(patch.changes).toEqual({title:{before:null,after:'Title'},description:{before:null,after:'Description'}});
    expect(patch.html).toBe(source.replace('</head>','\r\n  <title>Title</title>\r\n  <meta name="description" content="Description">\r\n</head>'));
    const partial=previewHtmlRepair(wrap('<meta name=description data-test="x">'),{title:'',description:'New'});
    expect(partial.html).toContain('<meta name=description data-test="x" content="New">');
  });

  it('refuses missing head and duplicates instead of guessing which occurrence to overwrite',()=>{
    expect(()=>previewHtmlRepair('<title>Implicit head</title>',{title:'New',description:''})).toThrow('head');
    expect(()=>previewHtmlRepair(wrap('<title>First</title><title>Second</title>'),{title:'New',description:''})).toThrow('duplicate');
    expect(()=>previewHtmlRepair(wrap('<meta name=description content=one><meta name=DESCRIPTION content=two>'),{title:'',description:'New'})).toThrow('duplicate');
    expect(()=>previewHtmlRepair(wrap('<meta name=description content=one content=two>'),{title:'',description:'New'})).toThrow('duplicate');
    expect(()=>previewHtmlRepair(wrap('', '<meta name=description content=body>'),{title:'',description:'New'})).toThrow('placement');
  });

  it('leaves SVG titles, text inside original scripts, and an unrequested field alone',()=>{
    const source=wrap('<title>Old</title><meta name=description content=preserve>',
      '<svg><title>Image label</title></svg><script>const marker="<title>Fake</title>"</script>');
    expect(previewHtmlRepair(source,{title:'Changed',description:''}).html).toBe(source.replace('<title>Old</title>','<title>Changed</title>'));
    expect(()=>previewHtmlRepair(source,{title:'   ',description:''})).toThrow('changes');
  });
});
