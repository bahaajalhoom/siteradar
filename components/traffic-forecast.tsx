"use client";

import { useState, type FormEvent } from "react";
import { forecastTraffic, minBandTrials, type TrafficCadence } from "@/lib/traffic-forecast";
import { useUiLanguage } from "./ui-language";
import styles from "./traffic-forecast.module.css";

export function TrafficForecast() {
  const { language } = useUiLanguage();
  const t = (en: string, ar: string) => language === "ar" ? ar : en;
  const [cadence, setCadence] = useState<TrafficCadence>("daily");
  const [source, setSource] = useState("");
  const [result, setResult] = useState<ReturnType<typeof forecastTraffic> | null>(null);
  const [fileError, setFileError] = useState(false);
  const f = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFileError(false);
    setResult(forecastTraffic(source, cadence));
  }

  const errors = result && result.state !== "ready" ? {
    limit: () => t("Use at most 1,500 observations and 256,000 characters.", "الحد هو ١٬٥٠٠ سجل و٢٥٦٬٠٠٠ حرف."),
    header: () => t("Include Date and Clicks column headers in comma-separated CSV.", "أضف عمودَي Date وClicks في CSV مفصول بفواصل."),
    row: () => result.state === "row" ? t(`CSV record ${result.number} needs an ISO date and a whole, nonnegative click count.`, `السجل ${result.number} يحتاج تاريخ ISO وعدد نقرات صحيحًا وغير سالب.`) : "",
    duplicate: () => result.state === "duplicate" ? t(`Multiple rows use ${result.date}. Keep one total per period.`, `التاريخ ${result.date} مكرّر. استخدم مجموعًا واحدًا لكل فترة.`) : "",
    gap: () => result.state === "gap" ? t(`The dates ${result.from} and ${result.to} do not match the selected cadence. No missing rows were filled.`, `الفاصل بين ${result.from} و${result.to} لا يطابق التكرار. لم نملأ البيانات الناقصة.`) : "",
    history: () => result.state === "history" ? t(`At least ${result.minimum} consecutive observations are needed.`, `أدخل على الأقل ${result.minimum} سجلات متتالية.`) : "",
  }[result.state]() : "";

  return <div className={styles.forecast}>
    <form className={`panel report-panel ${styles.card}`} onSubmit={submit}>
      <div><h2>{t("Enter actual click counts", "أدخل نقرات فعلية")}</h2><p className="muted">{t(
        "Choose or paste a comma-separated Search Console Dates CSV with Date and Clicks columns. Dates use YYYY-MM-DD. Use complete periods, with the same property and filters throughout.",
        "اختَر أو الصق CSV من تبويب التواريخ في Search Console. المطلوب Date وClicks بصيغة YYYY-MM-DD. استخدم فترات مكتملة بنفس الفلاتر والموقع.",
      )}</p></div>
      <div className={styles.fields}>
        <label>{t("Cadence", "الفاصل الزمني")}
          <select value={cadence} onChange={event => { setCadence(event.target.value === "weekly" ? "weekly" : "daily"); setResult(null); }}>
            <option value="daily">{t("Daily totals", "مجموع يومي")}</option>
            <option value="weekly">{t("Weekly totals, same weekday", "مجموع أسبوعي، نفس يوم الأسبوع")}</option>
          </select>
        </label>
        <label>{t("Choose CSV file (optional)", "اختَر ملف CSV (اختياري)")}
          <input type="file" accept=".csv,text/csv" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setFileError(false); setResult(null);
            try { if (file.size > 256_000) throw new Error(); setSource(await file.text()); }
            catch { setFileError(true); }
          }} />
        </label>
      </div>
      <label>{t("Click history CSV", "CSV لسجل النقرات")}
        <textarea dir="ltr" rows={7} required maxLength={256000} value={source} placeholder="Date,Clicks"
          onChange={event => { setSource(event.target.value); setResult(null); setFileError(false); }} />
      </label>
      <div className={styles.actions}>
        <button className="btn primary" type="submit">{t("Forecast clicks", "توقّع النقرات")}</button>
        <button className="btn" type="button" onClick={() => { setSource(""); setResult(null); setFileError(false); }}>{t("Clear data", "امسح البيانات")}</button>
      </div>
      {fileError && <p role="alert">{t("Could not read this file. Use a UTF-8 CSV under 256 KB.", "تعذّرت قراءة الملف. استخدم CSV بترميز UTF-8 أصغر من ٢٥٦ كيلوبايت.")}</p>}
      {errors && <p role="alert">{errors}</p>}
    </form>
    {result?.state === "ready" && <section aria-label={t("Forecast results", "نتائج التوقّع")} className={`panel report-panel ${styles.card}`} aria-live="polite">
      <div><h2>{t("Forecast results", "نتائج التوقّع")}</h2><p>{result.cadence === "daily"
        ? t("Seven-day baseline: repeat each weekday’s latest observed clicks.", "خط أساس لسبعة أيام: نكرّر أحدث عدد نقرات من نفس يوم الأسبوع.")
        : t("Four-week baseline: carry the last observed weekly total forward.", "خط أساس لأربعة أسابيع: نكرّر أحدث مجموع أسبوعي مرصود.")}</p></div>
      <p className="muted">{t(`${f.format(result.historySize)} historical observations`, `${f.format(result.historySize)} سجل سابق`)}{" · "}<bdi>{result.first} – {result.last}</bdi></p>
      <div className={styles.table}><table>
        <caption className="sr-only">{t("Predicted clicks", "النقرات المتوقّعة")}</caption>
        <thead><tr><th scope="col">{t("Date", "التاريخ")}</th><th scope="col">{t("Predicted clicks", "النقرات المتوقّعة")}</th><th scope="col">{t("Historical error band", "نطاق الخطأ التاريخي")}</th></tr></thead>
        <tbody>{result.forecast.map(row => <tr key={row.date}>
          <th scope="row"><bdi>{row.date}</bdi></th><td><bdi>{f.format(row.predicted)}</bdi></td>
          <td>{row.band ? <bdi>{f.format(row.band.low)}–{f.format(row.band.high)} ({f.format(row.band.trials)} {t("trials", "اختبار")})</bdi> : t("Not enough backtests", "اختبارات تاريخية غير كافية")}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="muted">{t(
        `This range uses the 80th percentile of rolling absolute errors at each forecast horizon, only when at least ${minBandTrials} historical tests exist. It is not a confidence interval or a guarantee.`,
        `النطاق مبني على المئين ٨٠ للأخطاء المطلقة التاريخية لكل أفق، فقط عند وجود ${f.format(minBandTrials)} اختبارًا أو أكثر. ليس فترة ثقة ولا ضمانًا.`,
      )}</p>
      <details><summary>{t("One-step backtest", "اختبار تاريخي لفترة واحدة")}</summary>
        <p>{t("Average absolute error", "متوسط الخطأ المطلق")}: <bdi>{f.format(result.backtest.mae)}</bdi>{" · "}
          {t("Completed tests", "اختبارات مكتملة")}: <bdi>{f.format(result.backtest.samples)}</bdi></p>
        <ul>{result.backtest.recent.map(row => <li key={row.date}><bdi>{row.date}</bdi> · {t("Predicted", "المتوقّع")}: <bdi>{f.format(row.predicted)}</bdi> · {t("Actual", "الفعلي")}: <bdi>{f.format(row.actual)}</bdi></li>)}</ul>
      </details>
    </section>}
  </div>;
}
