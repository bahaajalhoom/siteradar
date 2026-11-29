import type { Audit } from "@/lib/types";
import { searchInsights } from "@/lib/search-insights";
import { UiText } from "./ui-language";

export function SearchInsights({ audit, kind }: { audit: Audit; kind: "overlap" | "opportunities" }) {
  const { overlap, opportunities, observed } = searchInsights(audit);
  if (!observed) return null;
  const isOverlap = kind === "overlap";
  return (
    <div className="panel report-panel">
      <div className="section-heading">
        <div>
          <h2><UiText text={isOverlap ? "Keyword overlap" : "Competitor opportunities"} /></h2>
          <p><UiText text={isOverlap
            ? "Multiple pages in the same search snapshot are a signal to review search intent."
            : "See the strongest observed competitor for each tracked query where another domain ranked ahead."} /></p>
        </div>
      </div>
      <div className="table-scroll">
        {isOverlap ? overlap.length ? (
          <table>
            <thead><tr><th><UiText text="Keyword" /></th><th><UiText text="Ranking pages" /></th></tr></thead>
            <tbody>{overlap.map(({ phrase, pages }) => (
              <tr key={phrase}>
                <td><bdi>{phrase}</bdi></td>
                <td><ul>{pages.map(page => (
                  <li key={page.url}><bdi>#{page.position} · {page.url}</bdi></li>
                ))}</ul></td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p><UiText text="No overlapping pages were observed in the returned results." /></p>
        : opportunities.length ? (
          <table>
            <thead><tr><th><UiText text="Keyword" /></th><th><UiText text="Competitor" /></th><th><UiText text="Your position" /></th><th><UiText text="Results checked" /></th></tr></thead>
            <tbody>{opportunities.map(({ phrase, competitor, ownPosition, searched }) => (
              <tr key={phrase}>
                <td><bdi>{phrase}</bdi></td>
                <td><bdi>#{competitor.position} · {competitor.domain}</bdi></td>
                <td>{ownPosition ?? <UiText text="Not in returned results" />}</td>
                <td>{searched}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p><UiText text="No competitor opportunities were observed in the returned results." /></p>}
      </div>
    </div>
  );
}
