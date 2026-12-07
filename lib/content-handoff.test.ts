import { expect,it } from "vitest";
import { contentHandoff, exportContentHandoff, unchecked, type ContentBrief } from "./content-handoff";

const brief:ContentBrief={action:"update",website:"https://example.test/",target:"https://example.test/guide",
  audience:"New developers",goal:"Answer setup questions",intent:"Informational",scopeNote:"Reviewed existing setup pages",
  sources:"https://example.test/manual\nhttps://example.test/manual"};
const branch="A saved draft paragraph explains the update in ordinary language with enough detail to show how the measured check works.";
const draft={title:"Setup guide",description:"A practical first setup.",topic:"Setup",body:`# Hello\n\n${branch}\n\n${branch}\n\n### Details`};
const approved={scope:true,facts:true,editorial:true};

it("requires scope, a same-site target, useful brief and current confirmations",()=>{
  expect(contentHandoff(draft,brief,unchecked).blockers).toEqual(["approval"]);
  expect(exportContentHandoff(draft,brief,unchecked)).toBeNull();
  expect(contentHandoff(draft,{...brief,target:"https://another.test/"},approved).blockers).toContain("target");
  expect(contentHandoff(draft,{...brief,action:"hold"},approved).blockers).toContain("hold");
  expect(contentHandoff(draft,{...brief,action:"create",target:"",scopeNote:""},approved).blockers).toContain("existing_pages");
  expect(contentHandoff(draft,{...brief,sources:"javascript:alert(1)"},approved).blockers).toContain("sources");
  expect(contentHandoff({...draft,description:""},brief,approved).blockers).toContain("draft");
});
it("exports a handoff, never a publish instruction, with deduped links and local review cues",()=>{
  const payload=exportContentHandoff(draft,brief,approved,new Date("2026-12-07T12:00:00Z"));
  expect(payload).toMatchObject({kind:"manual_editorial_handoff",preparedAt:"2026-12-07T12:00:00.000Z",
    brief:{sources:["https://example.test/manual"]},manualChecks:approved,reviewCues:{repeated:1,headingJumps:1}});
});
