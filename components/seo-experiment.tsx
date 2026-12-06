"use client";

import { useState, type FormEvent } from "react";
import { analyzeSeoExperiment, experimentCohorts, experimentPeriods } from "@/lib/seo-experiment";
import { useUiLanguage } from "./ui-language";
import styles from "./seo-experiment.module.css";

export function SeoExperimentAnalyzer() {
  const { language } = useUiLanguage();
  const t = (en: string, ar: string) => language === "ar" ? ar : en;
  const [result, setResult] = useState<ReturnType<typeof analyzeSeoExperiment> | null>(null);
  const headings = { control: t("Control", "الصفحات الضابطة"), test: t("Test", "الصفحات المعدّلة"),
    before: t("Before", "قبل"), after: t("After", "بعد") };
  const percent = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 3 });
  const points = new Intl.NumberFormat(language, { maximumFractionDigits: 3, signDisplay: "exceptZero" });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const str = (name: string) => String(form.get(name) ?? "");
    const number = (name: string) => str(name) === "" ? NaN : Number(str(name));
    const window = (period: string) => ({ start: str(period + "-start"), end: str(period + "-end") });
    const counts = (group: string, period: string) => ({ clicks: number(group + "-" + period + "-clicks"),
      impressions: number(group + "-" + period + "-impressions") });
    setResult(analyzeSeoExperiment({
      periods: { before: window("before"), after: window("after") },
      counts: {
        control: { before: counts("control", "before"), after: counts("control", "after") },
        test: { before: counts("test", "before"), after: counts("test", "after") },
      },
    }));
  }
  function pp(value: number) {
    return <><bdi>{points.format(100 * value)}</bdi>{" "}{t("pp", "نقطة مئوية")}</>;
  }

  return <div className={styles.experiment}>
    <form className={`panel report-panel ${styles.card}`} onSubmit={submit} onChange={() => setResult(null)}>
      <div>
        <h2>{t("Enter measured data", "أدخل البيانات المرصودة")}</h2>
        <p className="muted">{t(
          "Use finalized Google Search Console counts for disjoint, fixed page groups: changed pages and similar unchanged pages. Use the same search, country and device filters in both groups and periods.",
          "استخدم نقرات ومرات ظهور نهائية من Search Console لمجموعتين منفصلتين وثابتتين: صفحات معدّلة وصفحات مشابهة لم تُعدّل. وحّد فلاتر البحث والبلد والجهاز بين المجموعتين والفترتين.",
        )}</p>
      </div>
      <div className={styles.grid}>
        {experimentPeriods.map(period => <fieldset key={period} className={styles.group}>
          <legend>{headings[period]} · {t("date range", "الفترة الزمنية")}</legend>
          <label>{t("Start date", "تاريخ البداية")}<input type="date" name={period + "-start"} required /></label>
          <label>{t("End date", "تاريخ النهاية")}<input type="date" name={period + "-end"} required /></label>
        </fieldset>)}
      </div>
      <div className={styles.grid}>
        {experimentCohorts.map(group => <fieldset key={group} className={styles.group}>
          <legend>{headings[group]}</legend>
          {experimentPeriods.flatMap(period => (["clicks", "impressions"] as const).map(metric =>
            <label key={period + metric}>{headings[period]} · {metric === "clicks" ? t("Clicks", "النقرات") : t("Impressions", "مرات الظهور")}
              <input type="number" name={group + "-" + period + "-" + metric} required
                inputMode="numeric" min={metric === "clicks" ? 0 : 1} step={1} />
            </label>))}
        </fieldset>)}
      </div>
      <div className={styles.actions}>
        <button className="btn primary" type="submit">{t("Analyze experiment", "حلّل التجربة")}</button>
        <button className="btn" type="reset" onClick={() => setResult(null)}>{t("Clear", "امسح")}</button>
      </div>
    </form>
    {result?.state === "periods" && <p className={styles.card} role="alert">{t("Use valid, equal-length date ranges. The after period must start after the before period ends.", "اختَر فترتين صحيحتين بنفس المدة وبدون تداخل.")}</p>}
    {result?.state === "counts" && <p className={styles.card} role="alert">{headings[result.cohort]} · {headings[result.period]}:{" "}
      {t("Enter whole counts: impressions above zero, clicks between zero and impressions.", "اكتب أعدادًا صحيحة: مرات الظهور أكبر من صفر، والنقرات بين صفر وعدد مرات الظهور.")}</p>}
    {result?.state === "ready" && <section className={`panel report-panel ${styles.card}`} aria-label={t("Observed experiment result", "نتيجة التجربة المرصودة")} aria-live="polite">
      <h2>{t("Observed experiment result", "نتيجة التجربة المرصودة")}</h2>
      <p className={styles.outcome}><span>{t("Difference-in-differences", "الفرق بين التغيّرين")}</span><strong>{pp(result.differenceInDifferences)}</strong></p>
      <p>{t("Test CTR change minus control CTR change. A positive number means test CTR increased more or fell less than control CTR.", "تغيّر نسبة النقر للمجموعة المعدّلة ناقص تغيّرها للمجموعة الضابطة. الرقم الموجب يعني تحسّنًا أكبر أو هبوطًا أقل للمعدّلة.")}</p>
      <div className={styles.grid}>
        {experimentCohorts.map(group => <article key={group} className={styles.group}>
          <h3>{headings[group]}</h3>
          <dl className={styles.metrics}>
            <div><dt>{headings.before}</dt><dd><bdi>{percent.format(result[group].before)}</bdi></dd></div>
            <div><dt>{headings.after}</dt><dd><bdi>{percent.format(result[group].after)}</bdi></dd></div>
            <div><dt>{t("Change", "التغيّر")}</dt><dd>{pp(result[group].delta)}</dd></div>
          </dl>
        </article>)}
      </div>
      <p className="muted">{t(
        "This is an observed comparison, not proof of causality or statistical significance. Page mix, seasonality, and concurrent changes may affect the result.",
        "هذه مقارنة مرصودة وليست إثباتًا لسبب أو لدلالة إحصائية. اختلاف الصفحات والموسمية والتعديلات المتزامنة ممكن تأثّر على النتيجة.",
      )}</p>
    </section>}
  </div>;
}
