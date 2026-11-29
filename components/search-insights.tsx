import type { Audit } from "@/lib/types";
import { searchInsights } from "@/lib/search-insights";
import { UiText } from "./ui-language";

export function SearchInsights({ audit, kind }: { audit: Audit; kind: "overlap" | "opportunities" }) {
  if (audit.synthetic || audit.status !== "completed") return null;
  const { overlap, opportunities, contentOpportunities, observed, comparable } = searchInsights(audit);

  if (kind === "overlap") {
    if (!observed) return null;
    return (
      <section className="panel report-panel">
        <div className="section-heading">
          <div>
            <h2><UiText text="Keyword overlap" /></h2>
            <p><UiText text="Multiple pages in the same search snapshot are a signal to review search intent." /></p>
          </div>
        </div>
        {overlap.length ? (
          <div className="table-scroll">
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
          </div>
        ) : <p><UiText text="No overlapping pages were observed in the returned results." /></p>}
      </section>
    );
  }

  const configured = new Set(audit.config.keywords).size;
  if (!configured) return null;
  const market = [audit.config.city, audit.config.country, audit.config.language, audit.config.device].filter(Boolean).join(" · ");

  return (
    <>
      <section className="panel report-panel">
        <div className="section-heading">
          <div>
            <h2><UiText text="Keyword gaps" /></h2>
            <p><UiText text="Compare your best position with the strongest rival in each saved result list." /></p>
          </div>
        </div>
        <p className="muted">
          <bdi>{comparable}/{configured}</bdi> <UiText text="configured queries with usable saved results" /> · <bdi>{market}</bdi>
        </p>
        <p className="muted">
          <UiText text="Based on configured queries and returned organic results only. Failed, partial, empty, and rewritten queries are excluded. Search volume and traffic are not estimated." />
        </p>
        {opportunities.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr>
                <th><UiText text="Keyword" /></th>
                <th><UiText text="Winning rival page" /></th>
                <th><UiText text="Your position" /></th>
                <th><UiText text="Snapshot evidence" /></th>
              </tr></thead>
              <tbody>{opportunities.map(({ phrase, competitor, ownPosition, ownUrl, searched, checkedAt, context }) => (
                <tr key={phrase}>
                  <td><strong><bdi>{phrase}</bdi></strong></td>
                  <td>
                    <bdi>#{competitor.position} · {competitor.domain}</bdi>
                    <span className="table-sub"><bdi>{competitor.url}</bdi></span>
                  </td>
                  <td>{ownPosition === undefined ? <UiText text="Not in returned results" /> : <bdi>#{ownPosition}</bdi>}
                    {ownUrl && <span className="table-sub"><bdi>{ownUrl}</bdi></span>}
                  </td>
                  <td>
                    <bdi>{searched}</bdi> <UiText text="organic results checked" />
                    <span className="table-sub"><bdi>{checkedAt}</bdi></span>
                    <span className="table-sub">
                      <bdi>{context?.googleDomain ?? "Google"} · {context?.locationUsed ?? context?.requestedLocation ?? "SerpApi"}</bdi>
                    </span>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p><UiText text={comparable
          ? "No rival ranked ahead of your site in the usable saved results."
          : "Keyword gaps will appear after an audit saves usable search results for these queries."} /></p>}
      </section>

      <section className="panel report-panel">
        <div className="section-heading">
          <div>
            <h2><UiText text="Content opportunities" /></h2>
            <p><UiText text="When the same rival page wins across multiple queries in the same recorded search context, review whether one page on your site could serve those queries." /></p>
          </div>
        </div>
        {contentOpportunities.length ? (
          <div className="table-scroll">
            <table>
              <thead><tr>
                <th><UiText text="Winning rival page" /></th>
                <th><UiText text="Supporting queries and rival positions" /></th>
                <th><UiText text="Content review" /></th>
              </tr></thead>
              <tbody>{contentOpportunities.map(({ competitor, queries }) => {
                const context = queries[0].context;
                return (
                  <tr key={JSON.stringify([competitor.url, context?.googleDomain, context?.requestedLocation, context?.locationUsed])}>
                    <td>
                      <strong><bdi>{competitor.title || competitor.domain}</bdi></strong>
                      <span className="table-sub"><bdi>{competitor.url}</bdi></span>
                      <span className="table-sub"><bdi>{context?.googleDomain} · {context?.locationUsed ?? context?.requestedLocation}</bdi></span>
                    </td>
                    <td>
                      <ul>{queries.map(({ phrase, competitor }) => (
                        <li key={phrase}><bdi>#{competitor.position} · {phrase}</bdi></li>
                      ))}</ul>
                    </td>
                    <td><UiText text={queries.some(query => query.ownPosition !== undefined)
                      ? "Review the ranking pages on your site for shared intent and missing coverage."
                      : "Check whether an existing page serves these queries before planning new content."} /></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <p><UiText text="A cluster needs at least two distinct queries won by the same rival page in a matching recorded search context." /></p>}
      </section>
    </>
  );
}
