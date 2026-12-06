import type { Audit } from "./types";
import type { AuditV2Report } from "./audit-v2";

type SavedAudit = Pick<Audit, "id" | "url" | "projectId" | "status" | "auditV2" | "synthetic">;
const sameSample = (a: string[], b: string[]) => {
  const other = new Set(b);
  return a.length > 0 && new Set(a).size === other.size && a.every(url => other.has(url));
};

type Comparison = { reason: "rules" | "sample" | "coverage" } | { delta: number };

export function compareAuditV2Scores(current: AuditV2Report, prior: AuditV2Report): Comparison {
  if (current.ruleVersion !== prior.ruleVersion) return { reason: "rules" } as const;
  const a = current.scoringInputs;
  const b = prior.scoringInputs;
  if (!a || !b || !sameSample(a.sampleUrls, b.sampleUrls)) return { reason: "sample" } as const;
  if (current.overall.state !== "measured" || prior.overall.state !== "measured" ||
      current.overall.score === null || prior.overall.score === null ||
      current.overall.availableWeight !== prior.overall.availableWeight ||
      a.siteCoverage !== b.siteCoverage || a.performanceEligible !== b.performanceEligible ||
      current.categories.length !== prior.categories.length ||
      current.categories.some(category => {
        const previous = prior.categories.find(item => item.category === category.category);
        return !previous || previous.state !== category.state || previous.coverage !== category.coverage ||
          previous.source !== category.source || (previous.score === null) !== (category.score === null);
      })) return { reason: "coverage" } as const;
  return { delta: current.overall.score - prior.overall.score } as const;
}

export function previousAuditV2(current: SavedAudit, history: readonly SavedAudit[]) {
  const currentAt = Date.parse(current.auditV2?.measuredAt ?? "");
  let latest: AuditV2Report | undefined;
  if (current.status !== "completed" || current.synthetic || !Number.isFinite(currentAt)) return;
  for (const candidate of history) {
    const report = candidate.auditV2;
    if (candidate.id === current.id || candidate.url !== current.url || candidate.projectId !== current.projectId ||
        candidate.status !== "completed" || candidate.synthetic || report?.mode !== "visible") continue;
    const at = Date.parse(report.measuredAt);
    if (Number.isFinite(at) && at < currentAt && (!latest || at > Date.parse(latest.measuredAt))) latest = report;
  }
  return latest;
}
