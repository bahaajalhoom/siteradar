import type { Audit } from "@/lib/types";
import { UiText } from "./ui-language";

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
    <div className="grid gap-3 md:grid-cols-2">
      <section className="panel grid gap-2 p-4">
        <h3><UiText text="Technical GEO readiness" /></h3>
        {geo?.value != null ? (
          <p><bdi>{geo.value}/100</bdi> · {audit.synthetic ? <UiText text="Example readiness score" /> : <UiText text="Readiness score" />}</p>
        ) : <p><UiText text="Readiness score unavailable for this audit." /></p>}
        <p><UiText text="Readiness reflects observed content structure and structured entity signals on audited pages." /></p>
        <h4><UiText text="AI search visibility" /></h4>
        <p><UiText text="Unavailable in this audit. Measuring mentions, citations, or answer visibility requires observations from an answer provider." /></p>
      </section>
      <section className="panel grid gap-2 p-4">
        <h3><UiText text="Accessibility" /></h3>
        <p><UiText text="Automated HTML observations" /> · {audit.pages.length} <UiText text="audited pages" /> · {accessibilityChecks.length} <UiText text="recorded HTML rules with findings" /></p>
        <p>
          <UiText text="axe checks the first eligible rendered page when its browser measurement succeeds." />{" "}
          {axePages.length > 0 ? (
            <><UiText text="Saved axe rule violations" /> · {axe.length} · <bdi className="wrap-anywhere">{axePages.join(", ")}</bdi></>
          ) : leadLab ? (
            <><UiText text="No axe violations were recorded for the lead page." /> <bdi className="wrap-anywhere">{leadLab.url}</bdi></>
          ) : <UiText text="No axe results were saved." />}
        </p>
        <p><UiText text="Lighthouse lab accessibility" /> · {labPages.size
          ? <>{labPages.size}{audit.performanceCoverage ? <> / {audit.performanceCoverage.selected}</> : null} <UiText text="pages measured" /> · <bdi>{audit.config.device}</bdi></>
          : <UiText text="No lab results were saved." />}</p>
        <p><UiText text="WCAG conformance remains unverified. Assess applicable criteria with manual review, including keyboard navigation and assistive technology." /></p>
      </section>
    </div>
  );
}
