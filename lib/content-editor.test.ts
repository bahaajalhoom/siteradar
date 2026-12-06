import { describe, expect, it } from "vitest";
import { reviewContentDraft, draftLimits, type SeoDraft } from "./content-editor";

const analyze = (fields: Partial<SeoDraft> = {}) => reviewContentDraft({title:"",description:"",topic:"",body:"",...fields});

describe("SEO content draft review", () => {
  it("counts grapheme clusters rather than UTF-16 units, and separates field guidance from measured prose", () => {
    expect(analyze().title.state).toBe("missing");
    const result = analyze({title:"a".repeat(29) + "👨‍👩‍👧‍👧",description:"a".repeat(161),body:"One line of draft content."});
    expect(result.title).toEqual({count:30,state:"within",min:30,max:60});
    expect(result.description).toMatchObject({count:161,state:"long"});
    expect(result.bodyWords).toBe(5);
  });

  it("handles Arabic segments and diacritics without treating partial words as topic matches", () => {
    const result = analyze({topic:"فحص الموقع",title:"أداة فَحْص الموقِع",body:"# دليل فحص الموقع\n\nهذه طريقة فحص المواقع."});
    expect(result.topic).toEqual({title:true,headings:true,body:false});
    expect(result.bodyWords).toBe(4);
    expect(analyze({topic:"فحص الموقع",title:"لفحص الموقع"}).topic?.title).toBe(false);
    expect(analyze({topic:"seo",title:"SEOtool",body:"The SEO tool works."}).topic).toEqual({title:false,headings:false,body:true});
    expect(analyze({topic:"???",title:"SEO",body:"SEO"}).topic).toBeNull();
  });

  it("records the Markdown outline and its line numbers, excluding fenced code", () => {
    const result = analyze({body:[
      "Main title","==========","", "### Jump here", "", "```js","# Not a heading","ignore this","```",
      "", "One real sentence.", "", "## [Second section](https://example.test/)",
    ].join("\n")});
    expect(result.headings).toEqual([
      {level:1,text:"Main title",line:1,skipsLevel:false},
      {level:3,text:"Jump here",line:4,skipsLevel:true},
      {level:2,text:"Second section",line:13,skipsLevel:false},
    ]);
    expect(result.bodyWords).toBe(3);
    expect(result.h1Count).toBe(1);
  });

  it("measures long sentences without counting headings, code, or word repetitions in a snippet as a separate score", () => {
    const long = "word ".repeat(25).trim() + ".";
    const result = analyze({body:"# " + long + "\n\n" + long + " This is short.\n\n~~~\n" + long + "\n~~~"});
    expect(result).toMatchObject({sentenceCount:2,longSentenceCount:1,bodyWords:28});
    expect(result.longSentences[0]).toEqual({paragraph:1,text:long,words:25});
    expect(analyze({body:"x".repeat(draftLimits.body + 20)}).bodyWords).toBe(1);
  });
});
