import { expect, it } from "vitest";
import { savedAuditState } from "./audit-job-display";
import { exampleAudit } from "./example";

const saved={...exampleAudit, pages:exampleAudit.pages.slice(0,1), finishedAt:"2026-12-07T10:00:00Z"};

it("does not label failed/cancelled jobs as complete even with saved measurements",()=>{
  expect(savedAuditState({...saved,status:"failed"}).banner).toBe("Scan failed · partial observations saved");
  expect(savedAuditState({...saved,status:"cancelled",pages:[]}).banner).toBe("Scan cancelled · no page observations saved");
  expect(savedAuditState({...saved,status:"running"}).finishedAt).toBeNull();
  expect(savedAuditState({...saved,status:"queued"}).banner).toBe("Waiting for the worker · nothing measured yet");
});
it("does not invent timestamps for older jobs or observations for empty results",()=>{
  const empty={...saved, performance:undefined, pages:[], completedAt:undefined, finishedAt:undefined, startedAt:"invalid"};
  expect(savedAuditState({...empty,status:"completed"})).toMatchObject({banner:"No page observations were saved",startedAt:null,finishedAt:null});
  expect(savedAuditState({...empty,status:"completed",completedAt:saved.finishedAt}).finishedAt).toBe(saved.finishedAt);
});
