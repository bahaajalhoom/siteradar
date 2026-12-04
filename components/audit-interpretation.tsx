import type { Audit } from "@/lib/types";
import { UiText } from "./ui-language";
import { ReportDisclosure } from "./report-disclosure";

export function AuditInterpretation({ audit }: { audit: Audit }) {
  const geo = audit.scores.find(score => score.category === "GEO readiness");
  const axe = audit.findings.filter(finding => finding.category === "Accessibility" && finding.rule.startsWith("AXE-"));
  const accessibilityChecks = audit.findings.filter(finding => finding.category === "Accessibility" && finding.rule.startsWith("A11Y-"));
  const axePages = [...new Set(axe.flatMap(finding => finding.pages))];
  const labPages = new Set(audit.performanceCoverage?.measurements.flatMap(({ report }) =>
    report?.source === "Lighthouse" ? [report.url] : []) ?? []);
  const leadLab = audit.performance?.source === "Lighthouse" ? audit.performance : undefined;
  if (leadLab) labPages.add(leadLab.url);

  return (
    <div className="audit-evidence-grid audit-evidence-overview">
      <ReportDisclosure title={<UiText text="Technical GEO readiness" />} caption={geo?.value != null
        ? <><bdi>{geo.value}/100</bdi> · <UiText text="Readiness score" /></>
        : <UiText text="Readiness score unavailable for this audit." />}>
        <p><UiText text="Readiness reflects observed content structure and structured entity signals on audited pages." /></p>
        <div className="audit-evidence-note">
          <strong><UiText text="AI search visibility" /></strong>
          <p><UiText text={audit.rankings?.some(row => row.answers)
            ? "Open AEO or AIO in Issues to review the saved search snapshots."
            : "Unavailable in this audit. Measuring mentions, citations, or answer visibility requires observations from an answer provider."} /></p>
        </div>
      </ReportDisclosure>
      <ReportDisclosure title={<UiText text="Accessibility" />} caption={labPages.size
        ? <>{labPages.size}{audit.performanceCoverage ? ` / ${audit.performanceCoverage.selected}` : ""} <UiText text="pages measured" /> · Lighthouse</>
        : <UiText text="No lab results were saved." />}>
        <div className="audit-evidence-grid">
          <div className="audit-evidence-stat"><UiText text="audited pages" /><strong>{audit.pages.length}</strong></div>
          <div className="audit-evidence-stat"><UiText text="recorded HTML rules with findings" /><strong>{accessibilityChecks.length}</strong></div>
        </div>
        <p>
          <UiText text="axe checks the first eligible rendered page when its browser measurement succeeds." />{" "}
          {axePages.length > 0 ? (
            <><UiText text="Saved axe rule violations" /> · {axe.length} · <bdi className="wrap-anywhere">{axePages.join(", ")}</bdi></>
          ) : leadLab ? (
            <><UiText text="No axe violations were recorded for the lead page." /> <bdi className="wrap-anywhere">{leadLab.url}</bdi></>
          ) : <UiText text="No axe results were saved." />}
        </p>
        <p className="audit-evidence-note"><UiText text="WCAG conformance remains unverified. Assess applicable criteria with manual review, including keyboard navigation and assistive technology." /></p>
      </ReportDisclosure>
    </div>
  );
}
