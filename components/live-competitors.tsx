import { showAiVisibility } from "@/lib/release-flags";
import { aiCitationSourceEvidence, organicCompetitorEvidence } from "@/lib/competitor-evidence";
import styles from "./competitor-evidence.module.css";
import { compareSearchCompetitors, configuredKeywordSnapshots } from '@/lib/search-insights';
import { UiText, useUiLanguage } from '@/components/ui-language';
import type { Audit } from "@/lib/types";
import { ChartPieSlice, ArrowRight } from "@phosphor-icons/react";
export function observedCompetitors(audit: Audit) {
  return organicCompetitorEvidence(audit).rivals;
}

type Copy = readonly [en:string,ar:string];
function EvidenceRows({ audit }: { audit:Audit }) {
  const {language}=useUiLanguage();
  const l=(value:Copy)=>value[language==="ar"?1:0];
  const f=(n:number)=>n.toLocaleString(language);
  const ai=aiCitationSourceEvidence(audit);
  const reasons = {
    named_domain: ["Cited source in a prompt that named your domain; excluded from gaps","مصدر مستشهد به في استعلام يذكر نطاقك؛ لا يدخل في الفجوات"],
    incomplete: ["Cited source; no gap established (incomplete evidence)","مصدر مستشهد به؛ لم تثبت فجوة (الأدلة غير مكتملة)"],
    unknown_scope: ["Cited source; no gap established (query or locale not verified)","مصدر مستشهد به؛ لم تثبت فجوة (سياق الاستعلام غير موثّق)"],
    own_cited: ["Cited source; your site was also cited","استُشهد بالمصدر وبموقعك أيضاً"],
    gap: ["Cited source; your site was not cited in this answer","استُشهد بالمصدر دون موقعك في هذه الإجابة"],
  } satisfies Record<string,Copy>;
  return <section className={styles.evidence} aria-labelledby="ai-cited-sources">
    <h3 id="ai-cited-sources">{l(["AI-cited sources and gaps","المصادر التي استشهد بها الذكاء الاصطناعي والفجوات"])}</h3>
    <p>{l(["These domains were cited by an AI answer. A citation does not make a domain a business competitor.",
      "ظهرت هذه النطاقات كمصادر في إجابات الذكاء الاصطناعي؛ هذا لا يعني أنها منافسة تجارياً."])}</p>
    {ai.withSourceLinks>0 && <p className="muted">
      {l(["Answers with saved source links","إجابات بروابط مصادر محفوظة"])}: {f(ai.withSourceLinks)} · {l(["Complete answers comparable for gaps","إجابات مكتملة قابلة للمقارنة"])}: {f(ai.comparableAnswers)}
    </p>}
    {ai.sources.length ? <div className={styles.sourceRows}>{ai.sources.map(row=>
      <details key={row.domain} className={styles.sourceRow}>
        <summary><bdi>{row.domain}</bdi> · {l(["Cited answers","إجابات تستشهد به"])}: {f(row.answers)} · {l(["Gap answers","إجابات بفجوة"])}: {f(row.gapAnswers)}</summary>
        <ul>{row.evidence.map((item,index)=><li key={index}>
          <bdi>{item.phrase}</bdi> · <bdi>{item.engine}</bdi>
          {item.market && <> · <bdi>{item.market}</bdi></>}{item.language && <> · <bdi>{item.language}</bdi></>}{item.device && <> · <bdi>{item.device}</bdi></>}
          {item.provider && <> · <bdi>{item.provider}</bdi></>} · {l(reasons[item.reason])} · <a href={item.url} target="_blank" rel="noopener noreferrer">{l(["Open cited page","فتح الصفحة المستشهد بها"])}</a>
        </li>)}</ul>
      </details>)}</div> : <p className="muted">{l(["No other cited domains are available in the saved source evidence. This is not a measured absence.",
      "لا توجد نطاقات أخرى متاحة في أدلة المصادر المحفوظة. هذا لا يثبت أنها غابت عن الإجابات."])}</p>}
    <p className="muted">{l(["A gap counts only when a complete citation list for a known query context includes this source but excludes your domain. Prompts naming your domain are excluded. API answers are not consumer-chat results.",
      "تُحسب الفجوة فقط عندما تضم قائمة استشهادات كاملة بسياق معروف هذا المصدر دون نطاقك. الاستعلامات التي تذكر نطاقك مستبعدة. إجابات API ليست نتائج تطبيقات المحادثة."])}</p>
  </section>;
}

export function LiveCompetitors({ audit, history, onConnect }: {
  audit: Audit;
  history: Audit[];
  onConnect: () => void;
}) {
  const {language}=useUiLanguage();
  const l=(value:Copy)=>value[language==="ar"?1:0];
  const {rivals:competitors,measuredQueries}=organicCompetitorEvidence(audit);
  const benchmark = compareSearchCompetitors(audit, history, competitors.map(competitor => competitor.domain));
  const notable=benchmark?.rows.filter(row=>Math.abs(row.after-row.before)>=2 || (row.averageChange!==null && Math.abs(row.averageChange)>=3))
    .sort((a,b)=>Math.abs(b.after-b.before)-Math.abs(a.after-a.before)).slice(0,5) ?? [];
  return <>
    <section className={styles.evidence} aria-labelledby="organic-search-rivals">
    <h3 id="organic-search-rivals">{l(["Organic search visibility rivals","نطاقات تنافسك في نتائج البحث العضوية"])}</h3>
    {measuredQueries>0 && <p className="muted">{l(["Configured queries with saved results","استعلامات محفوظة بنتائج مرصودة"])}: {measuredQueries.toLocaleString(language)}</p>}
    {competitors.length ? (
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
              <th>{l(["Query appearances","مرات الظهور حسب الاستعلام"])}</th>
              <th><UiText text={"Average position"} /></th>
              <th><UiText text={"Source"} /></th>
            </tr>
          </thead>
          <tbody>
            {competitors.map((c) => (
              <tr key={c.domain}>
                <td>
                  <details className={styles.sourceRow}>
                    <summary><strong><bdi>{c.domain}</bdi></strong></summary>
                    <ul>{c.evidence.map((item,index)=><li key={index}>
                      <bdi>{item.phrase}</bdi> · <bdi>#{item.position}</bdi>{item.market && <> · <bdi>{item.market}</bdi></>} · <bdi>{item.provider}</bdi> · <time dateTime={item.checkedAt} dir="ltr">{new Date(item.checkedAt).toISOString()}</time>
                      {item.googleDomain && <> · <bdi>{item.googleDomain}</bdi></>}
                      {!item.market && item.requestedMarket && <> · {l(["Requested market","السوق المطلوب"])}: <bdi>{item.requestedMarket}</bdi></>}
                      {" · "}{item.searched} {l(["results returned","نتيجة مرصودة"])}{item.partial && <> · {l(["Partial","جزئي"])}</>}
                      {" · "}<a href={item.url} target="_blank" rel="noopener noreferrer">{l(["Open result","فتح النتيجة"])}</a>
                    </li>)}</ul>
                  </details>
                </td>
                <td>{c.appearances}</td>
                <td>
                  {(
                    c.positions.reduce((a, b) => a + b, 0) / c.positions.length
                  ).toFixed(1)}
                </td>
                <td><bdi>{[...new Set(c.evidence.map(item=>item.provider))].join(" · ")}</bdi></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!benchmark && <p className="muted">{l(["No matching earlier snapshot with recorded provider, market and comparable result coverage. Missing comparison does not mean no change.",
        "ما في لقطة سابقة مطابقة بمزوّد وسوق وتغطية نتائج موثّقة. غياب المقارنة لا يعني عدم وجود تغيّر."])}</p>}
      {benchmark && (
        <section>
          <div className="section-heading">
            <div>
              <h2><UiText text="Competitor changes" /></h2>
              <p><UiText text="Matched queries" /> · {benchmark.queries} · <bdi>{benchmark.previousAt.slice(0, 10)}</bdi></p>
              <p>{l(["Shows matched saved Google samples from the same provider and market, with the same returned positions. Mean position change uses only domains observed in both samples.",
                "يعرض لقطات Google المحفوظة المتطابقة بالمزوّد والسوق والمواضع المرصودة. متوسط تغيّر الموضع يُحسب للنطاقات التي ظهرت في اللقطتين فقط."])}</p>
              <details className={styles.sourceRow}>
                <summary>{l(["Matched snapshot evidence","أدلة اللقطات المطابقة"])}</summary>
                <ul>{benchmark.provenance.map(item=><li key={item.phrase}>
                  <bdi>{item.phrase}</bdi> · <bdi>{item.provider}</bdi> · <bdi>{item.market}</bdi> · <bdi>{item.googleDomain}</bdi> · <bdi>{item.language}</bdi> · <bdi>{item.device}</bdi> · {item.depth} {l(["results","نتائج"])}
                  <br/><time dateTime={item.before} dir="ltr">{new Date(item.before).toISOString()}</time>
                  {" → "}<time dateTime={item.after} dir="ltr">{new Date(item.after).toISOString()}</time>
                </li>)}</ul>
              </details>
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
      <p>{l(["No rival domains are shown in the saved organic results. Add search evidence to compare your visibility for the same queries.",
        "لا تظهر نطاقات منافسة في نتائج البحث العضوية المحفوظة. أضف أدلة بحث لمقارنة الظهور لنفس الاستعلامات."])}</p>
      <button className="btn" onClick={onConnect}>
        {l(["Set up optional Google ranking data","إعداد بيانات ترتيب Google الاختيارية"])}
        <ArrowRight size={17} />
      </button>
    </div>
    )}
    </section>
    {showAiVisibility && <EvidenceRows audit={audit} />}
  </>;
}
