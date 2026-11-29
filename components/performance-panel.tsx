import { UiText } from '@/components/ui-language';
import { summarizePerformance } from "@/lib/performance-summary";
import type { Audit } from "@/lib/types";
import { Info, ArrowSquareOut } from "@phosphor-icons/react";
export function PerformancePanel({ audit }: { audit: Audit }) {
  return <>
    <SampleSummary audit={audit} />
    <LeadMeasurement audit={audit} />
    {audit.performanceCoverage && <PageMeasurements coverage={audit.performanceCoverage} />}
  </>;
}

function SampleSummary({ audit }: { audit: Audit }) {
  const summary = summarizePerformance(audit);
  if (!summary.eligible && !summary.measured) return null;
  const labels = { home: "Homepage", product: "Product URLs", article: "Article URLs", category: "Category URLs", other: "Other URLs" };
  return (
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="Performance across measured pages" /></h2>
          <p><UiText text="Measured" /> {summary.measured} · <UiText text="Eligible" /> {summary.eligible ?? "—"} ·{" "}
            <UiText text="Eligible pages without a measurement" /> {summary.eligible == null ? "—" : Math.max(0, summary.eligible - summary.measured)}</p>
        </div>
      </div>
      <dl className="performance-metrics">
        <div><dt><UiText text="Mean performance" /></dt><dd><strong>{summary.performance?.mean ?? "—"}</strong></dd></div>
        <div><dt><UiText text="Median performance" /></dt><dd><strong>{summary.performance?.median ?? "—"}</strong></dd></div>
        <div><dt><UiText text="Mean automated accessibility" /></dt><dd><strong>{summary.accessibility?.mean ?? "—"}</strong></dd></div>
      </dl>
      {summary.groups.length > 0 && <>
        <h3 className="mt-4"><UiText text="Performance by inferred page type" /></h3>
        <ul>{summary.groups.map(group => (
          <li key={group.kind}><UiText text={labels[group.kind]} /> · {group.count} · {group.score?.mean ?? "—"}/100</li>
        ))}</ul>
        <h3 className="mt-4"><UiText text="Up to 10 lowest performance scores" /></h3>
        <ol>{summary.worst.map(({ url, report }) => (
          <li className="wrap-anywhere" key={url}><bdi>{url}</bdi> · {report.score}/100</li>
        ))}</ol>
      </>}
    </section>
  );
}

function LeadMeasurement({ audit }: { audit: Audit }) {
  const p = audit.performance;
  if (!p)
    return audit.measurementError ? (
      <div className="measurement-note">
        <Info size={19} />
        <div>
          <strong><UiText text={"Performance measurement needs another attempt."} /></strong>
          <p>{audit.measurementError}</p>
          <span>
            <UiText text={"Run again to retry. Collected page findings are preserved."} />
          </span>
        </div>
      </div>
    ) : null;
  const ms = (v: number | null) =>
    v === null ? "—" : `${(v / 1000).toFixed(2)} s`;
  const metrics = [
    {
      label: "Largest Contentful Paint",
      value: ms(p.lcp),
      name: "LCP",
      good: p.lcp !== null && p.lcp <= 2500,
    },
    {
      label: "Total Blocking Time",
      value: p.tbt === null ? "—" : `${Math.round(p.tbt)} ms`,
      name: "TBT · lab responsiveness",
      good: p.tbt !== null && p.tbt <= 200,
    },
    {
      label: "Layout Shift",
      value: p.cls?.toFixed(3) ?? "—",
      name: "CLS",
      good: p.cls !== null && p.cls <= 0.1,
    },
    {
      label: "First Contentful Paint",
      value: ms(p.fcp),
      name: "FCP",
      good: p.fcp !== null && p.fcp <= 1800,
    },
    {
      label: "Speed Index",
      value: ms(p.speedIndex),
      name: "Visual loading",
      good: p.speedIndex !== null && p.speedIndex <= 3400,
    },
  ];
  return (
    <section className="panel performance-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text={"Performance, measured."} /></h2>
          <p>
            Lighthouse · {p.device} · <UiText text="Lead page lab test" /> ·{" "}
            {new Date(p.measuredAt).toLocaleString("en-GB", {
              timeZone: "Asia/Jerusalem",
            })}
          </p>
        </div>
        <a className="text-link" href="/docs/measurements">
          <UiText text={"About these metrics"} />
          <ArrowSquareOut size={15} />
        </a>
      </div>
      <div className="performance-metrics">
        {metrics.map((m) => (
          <div key={m.label}>
            <span><UiText text={m.label}/></span>
            <strong className={m.good ? "positive" : "amber-text"}>
              {m.value}
            </strong>
            <small><UiText text={m.name}/></small>
          </div>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 20 }}>
        <UiText text={"Lab observations, not real-user data. TBT is not INP. Individual runs vary with device profile and network conditions."} />
      </p>
      {p.warnings.length > 0 && (
        <details style={{ marginTop: 15, fontSize: 13 }}>
          <summary><UiText text={"Lighthouse measurement notes"} /></summary>
          {p.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </details>
      )}
    </section>
  );
}


function PageMeasurements({ coverage }: { coverage: NonNullable<Audit["performanceCoverage"]> }) {
  const measured = coverage.measurements.filter(entry => entry.report).length;
  return (
    <section className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text="Lighthouse by page" /></h2>
          <p><UiText text="Measured" /> {measured} · <UiText text="Selected" /> {coverage.selected} · <UiText text="Eligible" /> {coverage.eligible}</p>
        </div>
      </div>
      {coverage.selected > coverage.measurements.length && <p className="muted"><UiText text="Some selected pages were not attempted within the worker limits." /></p>}
      {coverage.measurements.length > 0 && <div className="table-scroll">
        <table>
          <thead><tr>{["Page", "Score", "LCP", "CLS", "TBT", "Status"].map(label => <th key={label} scope="col"><UiText text={label} /></th>)}</tr></thead>
          <tbody>{coverage.measurements.map(({ url, report, error }) => <tr key={url}>
            <td className="wrap-anywhere"><bdi>{url}</bdi></td>
            <td>{report?.score ?? "—"}</td>
            <td>{report?.lcp == null ? "—" : `${(report.lcp / 1000).toFixed(2)} s`}</td>
            <td>{report?.cls?.toFixed(3) ?? "—"}</td>
            <td>{report?.tbt == null ? "—" : `${Math.round(report.tbt)} ms`}</td>
            <td>{report ? <UiText text="Measured" /> : <span title={error}><UiText text="Unavailable" /></span>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
  );
}
