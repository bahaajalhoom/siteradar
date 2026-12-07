"use client";
import { useId, useState, type ChangeEvent } from "react";
import { verifyRepairPlan, type VerificationState } from "@/lib/repair-plan-verification";
import { maxPlanBytes } from "@/lib/repair-plan-io";
import type { Audit } from "@/lib/types";
import { useUiLanguage } from "./ui-language";
import styles from "@/app/audit-v2.module.css";

type Pair=readonly [string,string];
const resultLabels: Record<VerificationState,Pair> = {
  passed:["Verified in this scan","تأكد في هذا الفحص"], still_observed:["Still observed","المشكلة لسه مرصودة"],
  incomplete:["Not enough evidence","الأدلة ما بتكفي"], manual_review:["Needs human review","بحاجة لمراجعة بشرية"],
};
const errors={
  invalid:["Choose a valid SiteRadar JSON plan exported from the same project.","اختَر ملف خطة JSON صالح ومصدّر من نفس المشروع."],
  no_baseline:["The original completed audit is not available in this project's history, or this is not a newer scan.","الفحص الأصلي المكتمل مش موجود بسجل المشروع، أو الفحص المفتوح مش أحدث منه."],
  context_changed:["The market, language or device changed. Run a scan with matching settings.","السوق أو اللغة أو الجهاز تغيّر. اعمل فحص بنفس الإعدادات."],
  rules_changed:["The audit rules changed. Verify these items against the original rules or review them manually.","قواعد الفحص تغيّرت. راجع المهام يدويًا أو افحص بنفس القواعد الأصلية."],
} as const;
export function RepairPlanVerification({audit,history}:{audit:Audit;history:readonly Audit[]}) {
  const {language}=useUiLanguage();
  const l=(pair:Pair)=>pair[language==="ar"?1:0];
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<ReturnType<typeof verifyRepairPlan>>();
  const input=useId();
  const date=new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
  const number=new Intl.NumberFormat(language);
  async function select(event:ChangeEvent<HTMLInputElement>) {
    const file=event.currentTarget.files?.[0];
    event.currentTarget.value="";
    if(!file||busy) return;
    setBusy(true);
    try {setResult(verifyRepairPlan(file.size<=maxPlanBytes?await file.text():"",audit,history));}
    catch {setResult({state:"invalid"});}
    finally {setBusy(false);}
  }
  return <details className={styles.miniDetails}>
    <summary>{l(["Verify a plan from an earlier audit","تحقّق من خطة فحص سابق"])}</summary>
    <p className="muted">{l(["Open a newer completed scan for the same project, then choose the plan JSON. Nothing is uploaded or run automatically.","افتح فحص أحدث مكتمل لنفس المشروع، وبعدين اختَر ملف الخطة. الملف ما برتفع وما بنشغّل فحص تلقائيًا."])}</p>
    <div className={styles.actionFields}><label htmlFor={input}>{l(["Select plan to verify","اختَر خطة للتحقق"])}
      <input id={input} type="file" accept=".json,application/json" disabled={busy} onChange={select}/>
    </label></div>
    {result && (result.state==="ready"?<>
      <p role="status">{number.format(result.rows.length)} {l(["tasks checked using saved evidence.","مهام انقارنت بالأدلة المحفوظة."])} {number.format(result.skipped)} {l(["skipped.","تخطّيناها."])}</p>
      <p className="muted">{l(["Audit dates:","تواريخ الفحوص:"])} <time dateTime={result.originalMeasuredAt}>{date.format(new Date(result.originalMeasuredAt))}</time> → <time dateTime={result.measuredAt}>{date.format(new Date(result.measuredAt))} <bdi>UTC</bdi></time></p>
      <ul className={styles.actionList}>{result.rows.map(row=><li className={styles.actionRow} key={row.key}>
        <div className={styles.actionRowTop}><strong dir="auto">{row.title}</strong><span className={styles.tag}>{l(resultLabels[row.state])}</span></div>
        <p className="muted"><bdi>{row.ruleId}</bdi> · <bdi>{number.format(row.passed)}/{number.format(row.expected)}</bdi> {l(["explicit passes","اجتازت بوضوح"])} · <bdi>{number.format(row.stillObserved)}</bdi> {l(["still observed","لسه فيها المشكلة"])} · <bdi>{number.format(row.unmeasured)}</bdi> {l(["unconfirmed","غير مؤكدة"])}</p>
      </li>)}</ul>
    </>:<p role="status">{l(errors[result.state])}</p>)}
  </details>;
}
