"use client";

import { useId, useState } from "react";
import { contentDecay, type DecayCandidate } from "@/lib/content-decay";
import type { SearchReport } from "@/lib/diagnosis/decline";
import { searchConsolePrompt } from "@/lib/search-console-prompt";
import { useUiLanguage } from "./ui-language";

export type ContentDecayData = Pick<SearchReport, "propertyId" | "periods" | "pages" | "topRows">;
const selectClass = "min-w-0 max-w-full rounded-md border border-[var(--border)] bg-white px-3 py-2";

export function ContentDecayPanel({ report, projectUrl }: { report: ContentDecayData; projectUrl?: string }) {
  const { language } = useUiLanguage();
  const t = (en: string, ar: string) => language === "ar" ? ar : en;
  const headingId = useId();
  const [minLost, setMinLost] = useState(5);
  const [minDrop, setMinDrop] = useState(0);
  const [limit, setLimit] = useState(8);
  const [status, setStatus] = useState("");
  const result = contentDecay(report, projectUrl);
  const { current, previous } = report.periods;
  const rows = result.state === "ready" ? result.candidates.filter(row => row.clicksLost >= minLost && row.clickDrop >= minDrop / 100) : [];
  const fmt = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const rate = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 });

  async function copyEvidence(row: DecayCandidate) {
    const evidence = searchConsolePrompt([{ key: row.url, current: row.current, previous: row.previous }], projectUrl ?? row.url,
      `${current.startDate} – ${current.endDate}`, `${previous.startDate} – ${previous.endDate}`);
    if (!evidence) return;
    try {
      await navigator.clipboard.writeText(evidence);
      setStatus(t("Evidence copied. No changes were made to the page.", "تم نسخ الأدلة. لم تُعدّل الصفحة."));
    } catch { setStatus(t("Copy unavailable. You can still read the evidence below.", "تعذّر النسخ. تقدر تقرأ الأدلة الظاهرة أدناه.")); }
  }

  return <section aria-labelledby={headingId} className="grid min-w-0 gap-3 rounded-md border border-[var(--border)] p-3">
    <div>
      <h3 id={headingId}>{t("Content Decay", "تراجع أداء المحتوى")}</h3>
      <p className="muted">{t("Prioritize pages by actual clicks lost. A decline does not establish its cause.", "رتّب مراجعة الصفحات حسب خسارة النقرات الفعلية. التراجع لا يثبت سببه.")}</p>
    </div>
    {result.state !== "ready" ? <p>{result.state === "incompatible_periods"
      ? t("This workflow needs two adjacent periods of the same length.", "يحتاج التقرير فترتين متتاليتين بنفس المدة.")
      : t("Select a Search Console property that covers this project.", "اختَر موقع Search Console الذي يغطي مشروعك.")}</p> : <>
      <p><bdi>{previous.startDate} – {previous.endDate}</bdi> → <bdi>{current.startDate} – {current.endDate}</bdi>{" · "}
        {t("Final web search data (Pacific time)", "بيانات بحث ويب نهائية (توقيت المحيط الهادئ)")}</p>
      <p className="muted"><bdi>{fmt.format(result.comparable)}</bdi>{" "}{t("pages compared", "صفحة قابلة للمقارنة")}{" · "}
        <bdi>{fmt.format(result.unavailable)}</bdi>{" "}{t("excluded without comparable data", "مستبعدة لعدم وجود بيانات قابلة للمقارنة")}{" · "}
        {t(`Google returned up to ${report.topRows} pages per period; this is not a site-wide count.`, `أعاد Google حتى ${fmt.format(report.topRows)} صفحة لكل فترة، وليس كل صفحات الموقع.`)}</p>
      {result.candidates.length > 0 && <div className="flex min-w-0 flex-wrap gap-3">
        <label className="grid min-w-0 gap-1">{t("Minimum clicks lost", "الحد الأدنى لخسارة النقرات")}
          <select className={selectClass} value={minLost} onChange={e => { setMinLost(Number(e.target.value)); setLimit(8); }}>
            {[1, 5, 10, 25, 50].map(value => <option key={value} value={value}>{fmt.format(value)}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1">{t("Minimum percentage decline", "الحد الأدنى لنسبة التراجع")}
          <select className={selectClass} value={minDrop} onChange={e => { setMinDrop(Number(e.target.value)); setLimit(8); }}>
            {[0, 20, 30, 50].map(value => <option key={value} value={value}>{value === 0 ? t("Any decline", "أي تراجع") : rate.format(value / 100)}</option>)}
          </select>
        </label>
      </div>}
      {status && <p role="status">{status}</p>}
      {!rows.length && <p>{!result.comparable
        ? t("Google returned no eligible pages with data in both periods.", "لم يُرجع Google صفحات مؤهلة لها بيانات في الفترتين.")
        : result.candidates.length ? t("No pages match these filters. Lower the thresholds to review smaller declines.", "لا توجد صفحات تطابق الفلاتر. خفّض الحدود لمراجعة التراجعات الأصغر.")
        : t("No compared page lost clicks in this sample.", "لا يوجد تراجع في النقرات بين الصفحات المقارنة في هذه العينة.")}</p>}
      {rows.length > 0 && <ul className="m-0 grid list-none gap-2 p-0">
        {rows.slice(0, limit).map(row => <li key={row.url} className="min-w-0">
          <details className="rounded-md border border-[var(--border)] p-2">
            <summary className="cursor-pointer wrap-anywhere"><bdi>{row.url}</bdi>{" · "}
              <strong>{t(`${fmt.format(row.clicksLost)} clicks lost`, `خسارة ${fmt.format(row.clicksLost)} نقرة`)}{" "}<bdi>({rate.format(row.clickDrop)})</bdi></strong>
            </summary>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {([
                ["clicks", "Clicks", "النقرات"], ["impressions", "Impressions", "مرات الظهور"],
                ["ctr", "Click-through rate", "نسبة النقر"], ["position", "Average position", "متوسط الترتيب"],
              ] as const).map(([key, en, ar]) => {
                const render = (value: number | null) => value === null ? "—" : (key === "ctr" ? rate : fmt).format(value);
                return <div key={key}><dt>{t(en, ar)}</dt><dd><bdi>{render(row.previous[key])} → {render(row.current[key])}</bdi></dd></div>;
              })}
            </dl>
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={row.url} className="btn" target="_blank" rel="noopener noreferrer">{t("Open page", "افتح الصفحة")}</a>
              <button type="button" className="btn" onClick={() => void copyEvidence(row)}>{t("Copy investigation brief", "انسخ ملخص المراجعة")}</button>
            </div>
          </details>
        </li>)}
      </ul>}
      {rows.length > limit && <button type="button" className="btn justify-self-start" onClick={() => setLimit(value => value + 8)}>
        {t("Show more pages", "اعرض صفحات أكثر")}</button>}
    </>}
  </section>;
}
