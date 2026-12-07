"use client";

import { useEffect, useState } from "react";
import styles from "@/app/audit-v2.module.css";
import { useUiLanguage } from "./ui-language";
import { auditOverviewVisibility, googleAiModeEngine } from "@/lib/audit-observed-visibility";
import { auditDomain } from "@/lib/visibility-readiness";
import {
  AI_VISIBILITY_ENGINES, assessVisibilityFrequency, normalizeAiVisibilityDomain,
  normalizeAiVisibilityObservation, type AiVisibilityObservation, type VisibilityFrequency,
} from "@/lib/ai-visibility-insights";
import { visibilityStorageKey, visibilitySampleLimit, splitVisibilityAliases } from "@/lib/visibility-storage";
import type { AuditV2Report } from "@/lib/audit-v2";

const status: Record<VisibilityFrequency, readonly [string, string]> = {
  always: ["Always in this sample", "دائمًا بالعينة"],
  sometimes: ["Sometimes in this sample", "أحيانًا بالعينة"],
  not_observed: ["Not seen in this sample", "ما ظهر بالعينة"],
  insufficient: ["Small sample", "العينة قليلة"],
  not_measured: ["Not measured", "لم يُقَس"],
  setup_needed: ["Not measured", "لم يُقَس"],
};

export function AuditAiVisibility({ url, report }: { url: string; report: AuditV2Report }) {
  const { language } = useUiLanguage();
  const ar = language === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const number = new Intl.NumberFormat(language).format;
  const domain = auditDomain(url);
  const [local, setLocal] = useState<{ domain: string; rows: AiVisibilityObservation[]; aliases: string[] } | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    function read() {
      setLocal(null);
      try {
        const data = JSON.parse(localStorage.getItem(visibilityStorageKey) ?? "null");
        const savedDomain = typeof data?.siteDomain === "string" ? normalizeAiVisibilityDomain(data.siteDomain) : null;
        if (savedDomain && Array.isArray(data?.observations)) {
          const rows = data.observations.slice(0, visibilitySampleLimit).flatMap((row: unknown) => normalizeAiVisibilityObservation(row) ?? []);
          const aliases = typeof data.brands === "string" ? splitVisibilityAliases(data.brands.slice(0, 500)) : [];
          setLocal({ domain: savedDomain, rows, aliases });
        }
      } catch { /* No readable evidence on this device. */ }
      setLoaded(true);
    }
    read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === visibilityStorageKey || event.key === null) read();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const evidence = local && domain === local.domain ? local : null;
  const rows = assessVisibilityFrequency(evidence?.rows ?? [], domain ?? "", evidence?.aliases ?? []);
  const overview = auditOverviewVisibility(report.visibility);
  const aiMode = auditOverviewVisibility(report.visibility, googleAiModeEngine);
  const platformRows = (report.visibility.aiQueries ?? []).filter(row => ["OpenAI API web search", "Claude API web search", "Perplexity Sonar API web search", "Grok API web search"].includes(row.engine)).slice(0,4);
  const coverageText = loaded
    ? t("This scan may include Google AI Overview and optional Google AI Mode evidence. Saved browser answers appear separately and are not live checks.", "الفحص ممكن يجيب رصد Google AI Overview، ورصد Google AI Mode إذا فعّلته. إجابات المتصفح المحفوظة مبينة بشكل منفصل، ومش فحص حي.")
    : t("Loading saved AI answers…", "جاري تحميل إجابات الذكاء الاصطناعي المحفوظة…");
  const count = (hits: number, total: number) => `${number(hits)}/${number(total)}`;
  return <section className={`panel ${styles.card} ${styles.stack}`} aria-labelledby="report-ai-visibility">
    <h2 id="report-ai-visibility">{t("Observed AI visibility", "الظهور الفعلي في الذكاء الاصطناعي")}</h2>
    <p className="muted">{coverageText}</p>
    <div className="table-scroll">
      <table>
        <thead><tr>
          <th scope="col">{t("Engine", "المحرّك")}</th>
          <th scope="col">{t("Cited a link", "استشهد برابطك")}</th>
          <th scope="col">{t("Mentioned the brand", "ذكر اسمك")}</th>
        </tr></thead>
        <tbody>
          {[overview, aiMode].map(({ engine, citations: { matched, measured, state } }) => <tr key={engine}>
            <th scope="row">{engine}</th>
            <td>{measured ? <><bdi>{count(matched, measured)}</bdi> · {matched ? t("Cited in this scan", "استشهد بموقعك في الفحص") : t("No site link in measured answers", "ما استشهد بموقعك في الإجابات المقاسة")}</>
              : state === "no_usable_data" ? t("No usable citation data", "ما في بيانات استشهاد صالحة للقياس") : t("Not measured", "لم يُقَس")}</td>
            <td>{t("Not measured", "لم يُقَس")}</td>
          </tr>)}
          {rows.filter(row => row.engine !== "google_ai_mode" || row.citations.total > 0 || row.mentions.total > 0 || row.partialPositive > 0).map(row => <tr key={row.engine}>
            <th scope="row">{AI_VISIBILITY_ENGINES[row.engine]}{row.engine === "google_ai_mode" && <><br/><small>{t("Saved answers", "إجابات محفوظة")}</small></>}</th>
            {[row.citations, row.mentions].map((metric, index) => <td key={index}>
              {metric.total > 0 && <><bdi>{count(metric.hits, metric.total)}</bdi> · </>}
              {status[metric.state][ar ? 1 : 0]}
              {index === 0 && row.partialPositive > 0 && <small className="muted"><br/>{t(
                `Link seen in ${number(row.partialPositive)} incomplete answers`,
                `رابطك ظهر في ${number(row.partialPositive)} إجابات ناقصة`,
              )}</small>}
            </td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {platformRows.map(row => <section key={row.engine+row.checkedAt}>
      <h3>{row.engine}</h3>
      <p>{row.queryKind === "named_domain"
        ? t("The question named the domain. This is not unprompted discovery.", "السؤال ذكر الدومين. هاي مش نتيجة ظهور بدون ذكر الاسم.")
        : t("One API answer. Not a consumer chat result.", "هاي عينة من الـAPI، مش من تطبيق الدردشة.")}</p>
      <p><bdi>{row.phrase}</bdi> · <bdi>{row.model}</bdi></p>
      <p>{row.state === "citations_observed" ? <><bdi>{count(row.siteCitations,row.citations)}</bdi> · {row.siteCitations > 0 ? t("Your domain was cited in this answer", "استشهد بدومينك في هاي الإجابة") : t("Your domain was not cited in this answer", "ما استشهد بدومينك في هاي الإجابة")}</>
        : row.state === "budget_not_available" ? t("Daily quota reached; not measured.", "وصلنا لحد الفحص اليومي، فلم يُقَس.") : t("No usable measurement.", "ما في قياس صالح.")}</p>
      {!!row.sourceLinks?.length && <ul>{row.sourceLinks.slice(0,20).filter(link=>!!auditDomain(link)).map(link =>
        <li key={link}><a href={link} target="_blank" rel="noopener noreferrer"><bdi>{auditDomain(link)}</bdi></a></li>
      )}</ul>}
    </section>)}
    <p className="muted">{t("Counts show matches out of usable answers. Prompts that name your site are excluded from saved-answer results. Not measured does not mean not visible.", "الأرقام هي عدد مرات الظهور من الإجابات الصالحة للقياس. الأسئلة اللي بتذكر اسمك أو دومينك مستبعدة من نتائج الإجابات المحفوظة. «لم يُقَس» ما يعني إنك مش ظاهر.")}</p>
    <div><a className="btn" href="/ai-visibility/#add-visibility-evidence">{t("Add or review captured answers", "أضف أو راجع إجابات المحركات")}</a></div>
  </section>;
}
