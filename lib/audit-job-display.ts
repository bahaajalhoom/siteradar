import type { Audit } from "./types";

type SavedJob = Pick<Audit, "status" | "pages" | "performance" | "startedAt" | "finishedAt" | "completedAt">;

const validDate = (value?: string) => value && Number.isFinite(Date.parse(value)) ? value : null;

export function savedAuditState(audit: SavedJob) {
  const pagesSaved = audit.pages.length;
  const active = audit.status === "queued" || audit.status === "running";
  const banner = audit.status === "queued" ? "Waiting for the worker · nothing measured yet"
    : audit.status === "running" ? "Audit in progress · measurements will appear as checks finish"
    : audit.status === "cancelled" ? (pagesSaved ? "Scan cancelled · partial observations saved" : "Scan cancelled · no page observations saved")
    : audit.status === "failed" ? (pagesSaved ? "Scan failed · partial observations saved" : "Scan failed · no page observations saved")
    : audit.performance ? "Browser measurements collected · open Performance for page coverage"
    : pagesSaved ? "Page observations collected · run again to add current browser measurements"
    : "No page observations were saved";
  return { pagesSaved, banner, startedAt: validDate(audit.startedAt),
    finishedAt: active ? null : validDate(audit.finishedAt) ?? (audit.status === "completed" ? validDate(audit.completedAt) : null) };
}


const activeStatus = (status: Audit["status"]) => status === "queued" || status === "running";

// A delayed list/poll response must not resurrect a stopped or finished job.
export function keepLatestJob<T extends Pick<Audit,"id"|"status">>(current: T | undefined, incoming: T): T {
  if (!current || current.id !== incoming.id) return incoming;
  if (!activeStatus(current.status) && activeStatus(incoming.status)) return current;
  if (current.status === "running" && incoming.status === "queued") return current;
  return incoming;
}

export function mergeJobHistory<T extends Pick<Audit,"id"|"status">>(current: readonly T[], incoming: T[]) {
  const byId = new Map(current.map(job => [job.id,job]));
  return incoming.map(job => keepLatestJob(byId.get(job.id),job));
}
