import { createHash } from "node:crypto";
import { expect,it } from "vitest";
import { docs, docsGroups } from "./docs";
import { arabicDocs, arabicGroupDescriptions, arabicGuide } from "./docs-ar";

it("keeps Arabic docs current down to each paragraph and link label",()=>{
  expect(Object.keys(arabicDocs).sort()).toEqual(docs.map(g=>g.slug).sort());
  for(const group of docsGroups) expect(arabicGroupDescriptions[group.id]).toMatch(/\p{Script=Arabic}/u);
  for(const guide of docs){
    const ar=arabicDocs[guide.slug];
    expect(ar.source,guide.slug+" Arabic copy needs review").toBe(createHash("sha256").update(JSON.stringify(guide)).digest("hex"));
    expect(Object.keys(ar.sections).sort()).toEqual(guide.sections.map(s=>s.title).sort());
    const article=arabicGuide(guide);
    expect(article.title).toMatch(/\p{Script=Arabic}/u);
    expect(article.description).toMatch(/\p{Script=Arabic}/u);
    for(const [i,section] of article.sections.entries()){
      const en=guide.sections[i];
      expect(section.title).toMatch(/\p{Script=Arabic}/u);
      expect(section.body).toMatch(/\p{Script=Arabic}/u);
      if(en.link){
        expect(section.link?.label).toMatch(/\p{Script=Arabic}/u);
        expect(section.link?.href).toBe(en.link.href);
        expect(section.link?.download).toBe(en.link.download);
      }
      if(guide.slug==="changelog") expect(section.title.slice(0,13)).toBe(en.title.slice(0,13));
    }
  }
});
