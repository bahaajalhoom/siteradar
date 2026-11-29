import { UiText } from '@/components/ui-language';
import { previousKeywordPositions } from "@/lib/search-insights";
import type { Audit } from "@/lib/types";
import { SemanticReviewPanel } from './semantic-review';
import { MagnifyingGlass, ArrowRight, ArrowSquareOut, GearSix } from "@phosphor-icons/react";
export function LiveKeywords({
  audit,
  history,
  onConnect,
  onEdit,
}: {
  audit: Audit;
  history: Audit[];
  onConnect: () => void;
  onEdit: () => void;
}) {
  const previousPositions = previousKeywordPositions(audit, history);
  const checked = audit.rankings?.filter((r) => !r.error) ?? [];
  const found = checked.filter((r) => r.position !== null);
  return (
    <>
      <SemanticReviewPanel audit={audit}/>
      <div className="section-heading">
        <div>
          <h2><UiText text={"Google search visibility"} /></h2>
          <p>
            Google · {[audit.config.city, audit.config.country].filter(Boolean).join(", ")} · {audit.config.language} ·{" "}
            {audit.config.device}
          </p>
        </div>
        <button className="btn" onClick={onEdit}>
          <GearSix size={17} />
          <UiText text={"Edit keywords"} />
        </button>
      </div>
      <p className="muted"><UiText text={"Your SEO audit score measures checks on your website. Search visibility measures where a site appeared for a specific keyword, market, and device."} /></p>
      {checked.length > 0 && (
        <div className="measurement-note">
          <MagnifyingGlass size={21} />
          <div>
            <strong>
              {found.length
                ? `SerpApi returned your website for ${found.length} of ${checked.length} checked keywords.`
                : `SerpApi did not return ${new URL(audit.url).hostname} in this snapshot.`}
            </strong>
            <p>
              This is the provider’s search snapshot, which can differ from your
              own Google search. Expand a row to inspect the exact results used.
              An absent match is not proof that your website has no rank or is
              not indexed.
            </p>
          </div>
        </div>
      )}
      {audit.rankingStatus !== "ready" && (
        <div className="measurement-note">
          <MagnifyingGlass size={21} />
          <div>
            <strong>
              {audit.rankingStatus === "failed"
                ? <UiText text={"The search provider needs attention."} />
                : <UiText text={"Check any keyword on Google."} />}
            </strong>
            <p>
              {audit.rankingStatus === "failed"
                ? <UiText text={"Check your provider key and credits, then run the project again."} />
                : <UiText text={"Use the Google links below to see the results in your browser. Automatic positions appear when SiteRadar’s search service or your optional integration is available."} />}
            </p>
            <button className="text-link" onClick={onConnect}>
              <UiText text={"Optional search integration"} />
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th><UiText text={"Keyword"} /></th>
              <th><UiText text={"Observed position"} /></th>
              <th><UiText text="Change since previous check" /></th>
              <th><UiText text={"Observed depth"} /></th>
              <th><UiText text={"Result / status"} /></th>
            </tr>
          </thead>
          <tbody>
            {audit.config.keywords.map((phrase) => {
              const r = audit.rankings?.find((x) => x.phrase === phrase);
              const previous = previousPositions.get(phrase);
              const change = previous?.position != null && r?.position != null ? previous.position - r.position : null;
              return (
                <tr key={phrase}>
                  <td>
                    <strong>{phrase}</strong>
                    <a className="table-sub text-link" href={`https://www.google.com/search?${new URLSearchParams({q:phrase})}`} target="_blank" rel="noreferrer">
                      <UiText text={"Search on Google"} /> <ArrowSquareOut size={14} />
                    </a>
                  </td>
                  <td>
                    {r?.position ? (
                      <span className="rank-position">{r.position}</span>
                    ) : r?.error ? (
                      "Check failed"
                    ) : r ? (
                      "Not in returned results"
                    ) : (
                      "Not measured"
                    )}
                    {r && !r.error && (
                      <details className="serp-evidence">
                        <summary>
                          View provider results ({r.results.length})
                        </summary>
                        <div className="serp-context">
                          <p>
                            <UiText text={"Checked:"} />{" "}
                            {new Date(r.checkedAt).toLocaleString("en-GB", {
                              timeZone: "Asia/Jerusalem",
                            })}{" "}
                            · SerpApi
                          </p>
                          <p>
                            <UiText text={"Requested market:"} /> {audit.config.country} ·{" "}
                            {audit.config.language} · {audit.config.device}
                          </p>
                          <p>
                            <UiText text={"Provider location:"} />{" "}
                            {r.context?.locationUsed ??
                              "Not recorded in this older snapshot"}
                          </p>
                          {r.context?.queryDisplayed && (
                            <p><UiText text={"Displayed query:"} /> {r.context.queryDisplayed}</p>
                          )}
                          {r.context?.spellingSuggestion && (
                            <p>
                              Google spelling suggestion:{" "}
                              {r.context.spellingSuggestion}
                            </p>
                          )}
                          {r.context?.resultState && (
                            <p>Query handling: {r.context.resultState}</p>
                          )}
                        </div>
                        <ol className="serp-result-list">
                          {r.results.map((result, i) => (
                            <li key={`${result.position}-${i}`}>
                              <strong>
                                {result.position}. {result.title}
                              </strong>
                              {/^https?:\/\//i.test(result.url) ? (
                                <a
                                  href={result.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {result.url}
                                </a>
                              ) : (
                                <span>{result.url}</span>
                              )}
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                  </td>
                  <td>
                    {!previous || change === null ? "—" : (
                      <>
                        <bdi>{change > 0 ? "+" : ""}{change}</bdi>
                        <span className="table-sub">
                          <UiText text="Previous position" /> <bdi>#{previous.position}</bdi>
                          {" · "}{new Date(previous.checkedAt).toLocaleDateString()}
                        </span>
                      </>
                    )}
                  </td>
                  <td>
                    {r && !r.error ? `${r.searched} organic results` : "—"}
                  </td>
                  <td>
                    {r?.error ? (
                      <span className="negative">{r.error}</span>
                    ) : r?.url ? (
                      <>
                        <span className="table-sub">{r.url}</span>
                        <span className="table-sub">
                          {new Date(r.checkedAt).toLocaleString("en-GB", {
                            timeZone: "Asia/Jerusalem",
                          })}{" "}
                          · SerpApi
                        </span>
                      </>
                    ) : r && !r.error ? (
                      `Not in ${r.searched} returned results`
                    ) : (
                      "Open Google to check manually"
                    )}
                    {r?.coverageNote && <span className="table-sub">{r.coverageNote}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!audit.config.keywords.length && (
        <div className="empty-state">
          <MagnifyingGlass size={30} />
          <h3><UiText text={"Add the phrases your customers search for."} /></h3>
          <p><UiText text={"Scan settings remembers them for every future run."} /></p>
          <button className="btn" onClick={onEdit}>
            <UiText text={"Add keywords"} />
          </button>
        </div>
      )}
    </>
  );
}
