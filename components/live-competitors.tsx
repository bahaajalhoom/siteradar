import { compareSearchCompetitors, configuredKeywordSnapshots } from '@/lib/search-insights';
import { UiText } from '@/components/ui-language';
import type { Audit } from "@/lib/types";
import { ChartPieSlice, ArrowRight } from "@phosphor-icons/react";
export function observedCompetitors(audit: Audit) {
  const map = new Map<
    string,
    { domain: string; appearances: number; positions: number[] }
  >();
  const own = new URL(audit.url).hostname.replace(/^www\./, "");
  for (const rank of configuredKeywordSnapshots(audit).values()) {
    if (rank.error) continue;
    const seen = new Set<string>();
    for (const r of rank.results) {
      if (r.domain === own || r.domain.endsWith(`.${own}`)) continue;
      if (seen.has(r.domain)) continue;
      seen.add(r.domain);
      const c = map.get(r.domain) ?? {
        domain: r.domain,
        appearances: 0,
        positions: [],
      };
      c.appearances++;
      c.positions.push(r.position);
      map.set(r.domain, c);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.appearances - a.appearances)
    .slice(0, 20);
}

export function LiveCompetitors({ audit, history, onConnect }: {
  audit: Audit;
  history: Audit[];
  onConnect: () => void;
}) {
  const competitors = observedCompetitors(audit);
  const benchmark = compareSearchCompetitors(audit, history, competitors.map(competitor => competitor.domain));
  const notable=benchmark?.rows.filter(row=>Math.abs(row.after-row.before)>=2 || (row.averageChange!==null && Math.abs(row.averageChange)>=3))
    .sort((a,b)=>Math.abs(b.after-b.before)-Math.abs(a.after-a.before)).slice(0,5) ?? [];
  return competitors.length ? (
    <>
      <div className="measurement-note">
        <ChartPieSlice size={20} />
        <p>
          <UiText text="Domains observed in saved results for configured queries. Search competitors may include publishers and directories." />
        </p>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th><UiText text={"Domain"} /></th>
              <th>Query appearances</th>
              <th><UiText text={"Average position"} /></th>
              <th><UiText text={"Source"} /></th>
            </tr>
          </thead>
          <tbody>
            {competitors.map((c) => (
              <tr key={c.domain}>
                <td>
                  <strong>{c.domain}</strong>
                </td>
                <td>{c.appearances}</td>
                <td>
                  {(
                    c.positions.reduce((a, b) => a + b, 0) / c.positions.length
                  ).toFixed(1)}
                </td>
                <td>SerpApi · Google</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {benchmark && (
        <section>
          <div className="section-heading">
            <div>
              <h2><UiText text="Competitor changes" /></h2>
              <p><UiText text="Matched queries" /> · {benchmark.queries} · <bdi>{benchmark.previousAt.slice(0, 10)}</bdi></p>
              <p><UiText text="Compares queries with matching search context and equal returned result counts. Mean position change uses only queries where the domain appeared in both audits." /></p>
            </div>
          </div>
          {notable.length>0 && <aside className="measurement-note">
            <div><h3><UiText text="Competitor changes to review" /></h3>
              <p><UiText text="Highlights changes in these saved snapshots: at least two appearances or three average positions. No notifications were sent." /></p>
              <ul>{notable.map(row=><li key={row.domain}><bdi>{row.domain}</bdi> · {row.before} → {row.after}
                {row.averageChange!==null&&<> · <UiText text="Mean position change" /> <bdi>{row.averageChange>0?"+":""}{row.averageChange.toFixed(1)}</bdi></>}
              </li>)}</ul>
            </div>
          </aside>}
          <div className="table-scroll">
            <table>
              <thead><tr><th><UiText text="Domain" /></th><th><UiText text="Earlier appearances" /></th><th><UiText text="Current appearances" /></th><th><UiText text="Mean position change" /></th></tr></thead>
              <tbody>{benchmark.rows.map(row => (
                <tr key={row.domain}>
                  <td><bdi>{row.domain}</bdi></td><td>{row.before}</td><td>{row.after}</td>
                  <td><bdi>{row.averageChange === null ? "—" : `${row.averageChange > 0 ? "+" : ""}${row.averageChange.toFixed(1)}`}</bdi></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  ) : (
    <div className="empty-state">
      <ChartPieSlice size={35} />
      <h3>Your comparison starts with shared search results.</h3>
      <p>
        Competitor comparisons use automatic search snapshots for the same keywords and market.
        Open Keywords to explore the results directly on Google.
      </p>
      <button className="btn" onClick={onConnect}>
        Set up search results
        <ArrowRight size={17} />
      </button>
    </div>
  );
}
