"use client";

import { useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useUiLanguage } from "@/components/ui-language";
import {
  buildKeywordResearch,
  compareKeywordMetrics,
  type KeywordMetricSort,
  keywordIdentity,
  MAX_KEYWORD_CSV_BYTES,
  parseKeywordMetricsCsv,
  type KeywordCsvError,
  type KeywordMetrics,
} from "@/lib/keyword-research";
import type { Audit } from "@/lib/types";

const PAGE_SIZE = 25;

const arabic = {
  "Keyword research": "بحث الكلمات المفتاحية",
  "Explore your audit keywords and add search metrics from a CSV.": "استكشف كلمات التدقيق وأضف مقاييس البحث من ملف CSV.",
  "Import metrics CSV": "استورد ملف مقاييس CSV",
  "Replace metrics CSV": "استبدل ملف مقاييس CSV",
  "Clear imported metrics": "امسح المقاييس المستوردة",
  "Reading CSV…": "تجري قراءة ملف CSV…",
  "Imported keywords": "الكلمات المستوردة",
  "CSV format": "تنسيق ملف CSV",
  "Use a comma-separated UTF-8 file with one row per keyword. Files are read locally and cleared when you leave this view.": "استخدم ملفًا بترميز UTF-8 مفصولًا بفواصل، مع صف واحد لكل كلمة. تُقرأ الملفات محليًا وتُمسح عند مغادرة هذه الواجهة.",
  "Required column": "العمود المطلوب",
  "Include at least one metric column": "أدرج عمود مقاييس واحدًا على الأقل",
  "Optional provenance columns": "أعمدة اختيارية لتوثيق المصدر",
  "Enter whole numbers for search volume, nonnegative CPC with a decimal point, and difficulty on a 0–100 scale. Leave unknown values blank.": "أدخل أعدادًا صحيحة لحجم البحث، وتكلفة نقرة غير سالبة مع فاصلة عشرية، وصعوبة على مقياس من ٠ إلى ١٠٠. اترك القيم المجهولة فارغة.",
  "The CSV must be at most 1 MiB.": "الحد الأقصى لحجم ملف CSV هو ١ ميبي بايت.",
  "The CSV must contain at most 2,000 keyword rows.": "الحد الأقصى لملف CSV هو ٢٠٠٠ صف للكلمات المفتاحية.",
  "Use unique column names, including keyword and at least one metric column.": "استخدم أسماء أعمدة فريدة تتضمن keyword وعمود مقاييس واحدًا على الأقل.",
  "Check the CSV delimiter and quotation marks.": "تحقق من فاصل الحقول وعلامات الاقتباس في ملف CSV.",
  "Check the keyword, column count, currency code, and metric values.": "تحقق من الكلمة وعدد الأعمدة ورمز العملة وقيم المقاييس.",
  "Include each keyword once in the CSV.": "أدرج كل كلمة مفتاحية مرة واحدة في ملف CSV.",
  "The CSV has no keyword rows with metrics.": "لا يحتوي ملف CSV على صفوف لكلمات مفتاحية مع مقاييس.",
  "Could not read this file as UTF-8 CSV.": "تعذرت قراءة هذا الملف على أنه CSV بترميز UTF-8.",
  "CSV record": "سجل CSV",
  "Search keywords": "ابحث عن كلمات مفتاحية",
  "Related topics": "المواضيع ذات الصلة",
  "Related Google searches": "عمليات بحث ذات صلة في Google",
  "Related Google questions": "أسئلة ذات صلة في Google",
  "All imported markets": "كل الأسواق المستوردة",
  "Market and source": "السوق والمصدر",
  "Sort within this dataset": "رتّب داخل نفس المجموعة",
  "Highest volume": "أعلى حجم بحث",
  "Highest CPC": "أعلى تكلفة للنقرة",
  "Lowest difficulty": "أقل صعوبة",
  "Choose a common market and source to sort metrics. CPC also needs the same stated currency.": "اختَر سوقًا ومصدرًا موحدين لترتيب المقاييس. ترتيب تكلفة النقرة يتطلب عملة موحدة ومذكورة.",
  "All keywords": "كل الكلمات المفتاحية",
  "Topics group keywords that share a term after removing common words and normalizing Arabic letter variants, diacritics, and the definite article. Intent is inferred from the displayed wording cue.": "تجمع المواضيع الكلمات التي تشترك في مصطلح بعد حذف الكلمات الشائعة وتوحيد صيغ الحروف العربية وإزالة التشكيل وأداة التعريف. يُستدل على النية من العبارة المعروضة.",
  "No shared topics yet.": "لا توجد مواضيع مشتركة بعد.",
  "Run an audit with keywords or import a metrics CSV to start.": "ابدأ بتدقيق يتضمن كلمات مفتاحية أو استورد ملف مقاييس CSV.",
  "No keywords match the filters.": "لا توجد كلمات تطابق عوامل التصفية.",
  "Keyword metrics and saved rankings": "مقاييس الكلمات المفتاحية وترتيبها المحفوظ",
  "Keyword": "الكلمة المفتاحية",
  "Inferred intent": "النية المستنتجة",
  "Monthly volume": "حجم البحث الشهري",
  "CPC": "تكلفة النقرة",
  "Difficulty": "الصعوبة",
  "Metric source": "مصدر المقاييس",
  "Monthly trend": "الاتجاه الشهري",
  "Saved ranking": "الترتيب المحفوظ",
  "Currency unspecified": "العملة غير محددة",
  "Market unspecified": "السوق غير محدد",
  "User CSV": "ملف CSV من المستخدم",
  "Not available": "غير متاح",
  "View months": "اعرض الأشهر",
  "Recurring peaks": "ذروات متكررة",
  "No recurring peaks in the two latest full consecutive years": "لا توجد ذروات متكررة في آخر سنتين كاملتين متتاليتين",
  "Seasonality requires two full consecutive years": "يتطلب تقدير الموسمية بيانات سنتين كاملتين متتاليتين",
  "Saved audit": "تدقيق محفوظ",
  "Outside returned results": "خارج النتائج المسترجعة",
  "Keywords pagination": "صفحات الكلمات المفتاحية",
  "Previous": "السابق",
  "Next": "التالي",
  "Potential keyword cannibalization": "تنافس محتمل بين صفحات الموقع على الكلمات المفتاحية",
  "Two or more pages from your site appeared for the same keyword in one saved organic result list. Review whether the pages serve the same search intent.": "ظهرت صفحتان أو أكثر من موقعك للكلمة المفتاحية نفسها في قائمة نتائج بحث طبيعية محفوظة. راجع ما إذا كانت الصفحات تخدم نية البحث نفسها.",
  "No matching saved rankings with organic results are available.": "لا تتوفر بيانات ترتيب محفوظة مطابقة تتضمن نتائج بحث طبيعية.",
  "No page overlap was observed in the saved results.": "لم يُرصد تداخل بين الصفحات في النتائج المحفوظة.",
  "Ranking pages": "الصفحات المرتبة",
  "Snapshot evidence": "بيانات اللقطة",
  "Returned results": "النتائج المسترجعة",
  "Informational": "معلوماتية",
  "Commercial": "تجارية",
  "Transactional": "شرائية",
  "Navigational": "تنقّلية",
  "Unclear": "غير واضحة",
} as const;

const csvErrors = {
  fileTooLarge: "The CSV must be at most 1 MiB.",
  tooManyRows: "The CSV must contain at most 2,000 keyword rows.",
  missingColumns: "Use unique column names, including keyword and at least one metric column.",
  malformedCsv: "Check the CSV delimiter and quotation marks.",
  invalidRow: "Check the keyword, column count, currency code, and metric values.",
  duplicateKeyword: "Include each keyword once in the CSV.",
  empty: "The CSV has no keyword rows with metrics.",
  readFailed: "Could not read this file as UTF-8 CSV.",
} as const;

const intentNames = {
  informational: "Informational",
  commercial: "Commercial",
  transactional: "Transactional",
  navigational: "Navigational",
  unknown: "Unclear",
} as const;

export type KeywordResearchProps = { audit?: Audit | null };

export function KeywordResearch({ audit }: KeywordResearchProps) {
  return <KeywordResearchPanel key={audit?.projectId ?? audit?.url ?? ""} audit={audit} />;
}

function KeywordResearchPanel({ audit }: KeywordResearchProps) {
  const { language } = useUiLanguage();
  const t = (label: keyof typeof arabic) => language === "ar" ? arabic[label] : label;
  const heading = useId();
  const pendingFile = useRef(0);
  const [metrics, setMetrics] = useState<KeywordMetrics[]>([]);
  const [error, setError] = useState<{ code: KeywordCsvError | "readFailed"; record?: number }>();
  const [reading, setReading] = useState(false);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [page, setPage] = useState(0);
  const [sourceMarket,setSourceMarket] = useState("");
  const [sort,setSort] = useState<KeywordMetricSort>("keyword");

  const research = useMemo(() => buildKeywordResearch(audit, metrics), [audit, metrics]);
  const selection = research.topics.find(group => group.term === topic);
  const topicKeywords = selection && new Set(selection.keywords);
  const text = keywordIdentity(query);
  const matching = research.rows.filter(row =>
    row.key.includes(text) && (!topicKeywords || topicKeywords.has(row.keyword)),
  );
  const comparison=compareKeywordMetrics(research.rows,sourceMarket,sort);
  const matches=new Set(matching.map(row=>row.key));
  const rows=comparison.rows.filter(row=>matches.has(row.key));
  const lastPage = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const first = currentPage * PAGE_SIZE;
  const visible = rows.slice(first, first + PAGE_SIZE);
  const number = new Intl.NumberFormat(language, { maximumSignificantDigits: 16 });
  const monthName = new Intl.DateTimeFormat(language, { month: "short", timeZone: "UTC", calendar: "gregory" });
  const metric = (value?: number | null) => value == null
    ? <><span className="muted" aria-hidden="true">—</span><span className="sr-only">{t("Not available")}</span></>
    : <bdi>{number.format(value)}</bdi>;

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const request = ++pendingFile.current;
    setError(undefined);
    setReading(false);
    if (file.size > MAX_KEYWORD_CSV_BYTES) {
      setError({ code: "fileTooLarge" });
      return;
    }

    setReading(true);
    try {
      const bytes = await file.arrayBuffer();
      if (request !== pendingFile.current) return;
      const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      const result = parseKeywordMetricsCsv(csv, file.name);
      if (result.ok) {
        setMetrics(result.rows);
        setTopic("");
        setPage(0);
      } else {
        setError({ code: result.error, record: result.record });
      }
    } catch {
      if (request === pendingFile.current) setError({ code: "readFailed" });
    } finally {
      if (request === pendingFile.current) setReading(false);
    }
  }

  return (
    <div className="space-y-4 [&_td]:text-start [&_th]:text-start" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <section className="panel report-panel" aria-labelledby={heading}>
        <div className="section-heading">
          <div>
            <h2 id={heading}>{t("Keyword research")}</h2>
            <p>{t("Explore your audit keywords and add search metrics from a CSV.")}</p>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label>
              <input type="file" accept=".csv,text/csv" className="peer sr-only" onChange={importFile} disabled={reading}
                aria-label={t(metrics.length ? "Replace metrics CSV" : "Import metrics CSV")} />
              <span className="btn peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50" aria-hidden="true">
                {t(metrics.length ? "Replace metrics CSV" : "Import metrics CSV")}
              </span>
            </label>
            {metrics.length > 0 && (
              <button type="button" className="btn" disabled={reading} onClick={() => {
                setMetrics([]);
                setTopic("");
                setPage(0);
                setError(undefined);
              }}>
                {t("Clear imported metrics")}
              </button>
            )}
          </div>
          <div role="status" className="muted text-sm [overflow-wrap:anywhere]">
            {reading ? t("Reading CSV…") : metrics.length > 0 && (
              <>{t("Imported keywords")} {number.format(metrics.length)} · <bdi>{metrics[0].filename}</bdi></>
            )}
          </div>
          {error && <p className="form-error" role="alert">
            {error.record && <>{t("CSV record")} {number.format(error.record)} · </>}
            {t(csvErrors[error.code])}
          </p>}
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">{t("CSV format")}</summary>
            <div className="muted mt-2 space-y-1">
              <p>{t("Use a comma-separated UTF-8 file with one row per keyword. Files are read locally and cleared when you leave this view.")}</p>
              <p>{t("Required column")} · <bdi><code>keyword</code></bdi></p>
              <p>{t("Include at least one metric column")} · <bdi><code>monthly_volume, cpc, difficulty, YYYY-MM</code></bdi></p>
              <p>{t("Optional provenance columns")} · <bdi><code>source, market, currency</code></bdi></p>
              <p>{t("Enter whole numbers for search volume, nonnegative CPC with a decimal point, and difficulty on a 0–100 scale. Leave unknown values blank.")}</p>
            </div>
          </details>
        </div>

        {research.rows.length ? <>
          <div className="filters mt-4 items-end">
            <label className="space-y-1 text-sm">
              <span className="block">{t("Search keywords")}</span>
              <span className="search-input focus-within:outline-2">
                <input type="search" className="w-full" value={query} dir="auto"
                  onChange={event => { setQuery(event.target.value); setPage(0); }} />
              </span>
            </label>
            <label className="min-w-0 space-y-1 text-sm">
              <span className="block">{t("Related topics")}</span>
              <select className="max-w-full rounded-md border border-[var(--border)] bg-white px-2.5 py-2 text-xs"
                value={selection?.term ?? ""} disabled={!research.topics.length}
                onChange={event => { setTopic(event.target.value); setPage(0); }}>
                <option value="">{t(research.topics.length ? "All keywords" : "No shared topics yet.")}</option>
                {research.topics.map(group => (
                  <option value={group.term} key={group.term}>{group.term} ({number.format(group.keywords.length)})</option>
                ))}
              </select>
            </label>
            {comparison.groups.length>0 && <>
              <label>{t("Market and source")}{" "}<select value={comparison.selected} onChange={e=>{setSourceMarket(e.target.value);setSort("keyword");setPage(0);}}>
                <option value="">{t("All imported markets")}</option>
                {comparison.groups.map(g=><option key={g.key} value={g.key}>{g.market} · {g.source}</option>)}
              </select></label>
              <label>{t("Sort within this dataset")}{" "}<select disabled={!comparison.selected} value={comparison.effectiveSort}
                onChange={e=>{setSort(e.target.value as KeywordMetricSort);setPage(0);}}>
                <option value="keyword">{t("Keyword")}</option>
                <option value="monthlyVolume">{t("Highest volume")}</option>
                <option value="difficulty">{t("Lowest difficulty")}</option>
                {comparison.comparableCpc && <option value="cpc">{t("Highest CPC")}</option>}
              </select></label>
            </>}
          </div>
          {comparison.groups.length>0&&<p className="muted">{t("Choose a common market and source to sort metrics. CPC also needs the same stated currency.")}</p>}
          <p className="muted my-3 text-sm">
            {t("Topics group keywords that share a term after removing common words and normalizing Arabic letter variants, diacritics, and the definite article. Intent is inferred from the displayed wording cue.")}
          </p>
          {rows.length ? (
            <div className="table-scroll">
              <table aria-label={t("Keyword metrics and saved rankings")}>
                <thead><tr>
                  {(["Keyword", "Inferred intent", "Monthly volume", "CPC", "Difficulty", "Monthly trend", "Metric source", "Saved ranking"] as const)
                    .map(column => <th key={column} scope="col">{t(column)}</th>)}
                </tr></thead>
                <tbody>{visible.map(row => (
                  <tr key={row.key}>
                    <td className="[overflow-wrap:anywhere]">
                      <strong><bdi>{row.keyword}</bdi></strong>
                      {([
                        ["Related Google searches", row.ranking?.relatedSearches],
                        ["Related Google questions", row.ranking?.relatedQuestions],
                      ] as const).map(([label, phrases]) => Boolean(phrases?.length) && (
                        <details key={label} className="mt-1">
                          <summary className="cursor-pointer text-sm">{t(label)}</summary>
                          <ul>{[...new Set(phrases)].map(phrase => <li key={phrase}><bdi>{phrase}</bdi></li>)}</ul>
                        </details>
                      ))}
                    </td>
                    <td>{t(intentNames[row.intent.kind])}
                      {row.intent.cue && <span className="table-sub"><bdi>{row.intent.cue}</bdi></span>}
                    </td>
                    <td>{metric(row.metrics?.monthlyVolume)}</td>
                    <td>{metric(row.metrics?.cpc)}
                      {row.metrics?.cpc != null && <span className="table-sub">
                        {row.metrics.currency ? <bdi>{row.metrics.currency}</bdi> : t("Currency unspecified")}
                      </span>}
                    </td>
                    <td>{metric(row.metrics?.difficulty)}</td>
                    <td>{row.metrics?.months.length ? (
                      <details>
                        <summary className="cursor-pointer">{t("View months")}</summary>
                        <p>{row.peakMonths === null ? t("Seasonality requires two full consecutive years")
                          : row.peakMonths.length ? <>{t("Recurring peaks")} · {row.peakMonths.map(month =>
                            monthName.format(Date.UTC(2024, month - 1, 1))).join(", ")}</>
                          : t("No recurring peaks in the two latest full consecutive years")}</p>
                        <ul className="mt-1 space-y-1">
                          {row.metrics.months.map(({ month, volume }) => (
                            <li className="whitespace-nowrap" key={month}><bdi dir="ltr">{month}</bdi> · {metric(volume)}</li>
                          ))}
                        </ul>
                      </details>
                    ) : metric()}</td>
                    <td className="[overflow-wrap:anywhere]">{row.metrics ? <>
                      {t("User CSV")} · <bdi>{row.metrics.filename}</bdi>
                      {row.metrics.source && <span className="table-sub"><bdi>{row.metrics.source}</bdi></span>}
                      <span className="table-sub">{row.metrics.market ? <bdi>{row.metrics.market}</bdi> : t("Market unspecified")}</span>
                    </> : metric()}</td>
                    <td className="[overflow-wrap:anywhere]">{row.ranking ? <>
                      {row.ranking.position === null ? t("Outside returned results") : (
                        <span className="rank-position">{metric(row.ranking.position)}</span>
                      )}
                      {row.ranking.url && <span className="table-sub"><bdi>{row.ranking.url}</bdi></span>}
                      <span className="table-sub">{t("Saved audit")} · <bdi>{row.ranking.checkedAt}</bdi></span>
                      {row.ranking.coverageNote && <span className="table-sub"><bdi>{row.ranking.coverageNote}</bdi></span>}
                    </> : metric()}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p role="status">{t("No keywords match the filters.")}</p>}
          {lastPage > 0 && <nav className="prompt-actions mt-3" aria-label={t("Keywords pagination")}>
            <button type="button" className="btn" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{t("Previous")}</button>
            <span role="status"><bdi>{number.format(first + 1)}–{number.format(first + visible.length)} / {number.format(rows.length)}</bdi></span>
            <button type="button" className="btn" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>{t("Next")}</button>
          </nav>}
        </> : <p className="muted mt-4">{t("Run an audit with keywords or import a metrics CSV to start.")}</p>}
      </section>

      <section className="panel report-panel" aria-labelledby={`${heading}-overlap`}>
        <div className="section-heading">
          <div>
            <h2 id={`${heading}-overlap`}>{t("Potential keyword cannibalization")}</h2>
            <p>{t("Two or more pages from your site appeared for the same keyword in one saved organic result list. Review whether the pages serve the same search intent.")}</p>
          </div>
        </div>
        {research.overlaps.length ? (
          <div className="table-scroll">
            <table aria-labelledby={`${heading}-overlap`}>
              <thead><tr>
                <th scope="col">{t("Keyword")}</th>
                <th scope="col">{t("Ranking pages")}</th>
                <th scope="col">{t("Snapshot evidence")}</th>
              </tr></thead>
              <tbody>{research.overlaps.map(({ keyword, pages, checkedAt, searched, context, coverageNote }) => (
                <tr key={keyword}>
                  <td><strong><bdi>{keyword}</bdi></strong></td>
                  <td><ul className="space-y-1 [overflow-wrap:anywhere]">{pages.map(result => (
                    <li key={result.url}><bdi>#{number.format(result.position)} · {result.url}</bdi></li>
                  ))}</ul></td>
                  <td>
                    {t("Returned results")} {metric(searched)}
                    <span className="table-sub"><bdi>{checkedAt}</bdi></span>
                    <span className="table-sub"><bdi>{[
                      context?.googleDomain, context?.locationUsed ?? context?.requestedLocation ?? audit?.config.country,
                      audit?.config.language, audit?.config.device,
                    ].filter(Boolean).join(" · ")}</bdi></span>
                    {coverageNote && <span className="table-sub"><bdi>{coverageNote}</bdi></span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">{t(research.rows.some(row => row.ranking?.hasOrganicResults)
          ? "No page overlap was observed in the saved results."
          : "No matching saved rankings with organic results are available.")}</p>}
      </section>
    </div>
  );
}
