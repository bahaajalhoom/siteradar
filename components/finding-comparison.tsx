import type { Audit } from "@/lib/types";
import { compareAuditFindings } from "@/lib/finding-comparison";
import { UiText } from "@/components/ui-language";
import { ReportDisclosure } from "./report-disclosure";

export function FindingComparison({ audit, history }: { audit: Audit; history: Audit[] }) {
  const comparison = compareAuditFindings(audit, history);
  if (!comparison) return null;
  return (
    <ReportDisclosure title={<UiText text="Findings compared with the previous scan" />} caption={<>
      <UiText text="Pages compared" />: {comparison.pages} · <bdi>{comparison.previous.createdAt.slice(0, 10)}</bdi>
    </>}>
      <p className="muted"><UiText text="Only pages successfully checked in both scans are compared. Review the evidence before marking a repair verified." /></p>
      <div className="audit-evidence-grid">
      {([
        ["New findings", comparison.newFindings],
        ["Findings no longer observed", comparison.noLongerObserved],
      ] as const).map(([title, rows]) => (
        <section key={title} className="audit-evidence-stat">
          <h3><UiText text={title} /></h3>
          <strong>{rows.length}</strong>
          {rows.length > 0 && <ul>{rows.slice(0, 12).map(row => (
            <li key={JSON.stringify([row.rule, row.url])} className="wrap-anywhere">
              <bdi>{row.title}</bdi> · <bdi>{row.url}</bdi>
            </li>
          ))}</ul>}
          {rows.length > 12 && <p className="muted"><UiText text="Showing the first 12 changes." /></p>}
        </section>
      ))}
      </div>
    </ReportDisclosure>
  );
}
