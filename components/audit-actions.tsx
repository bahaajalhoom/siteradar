"use client";
import { useId, useMemo, useState, type ChangeEvent } from "react";
import { ArrowUpRight, ListChecks } from "@phosphor-icons/react";
import { actionRescanLimit, actionRescanUrls, actionStages, buildActionQueue, compareActionEvidence, type ActionDraft } from "@/lib/audit-actions";
import { maxPlanBytes, readRepairPlan, repairPlanExport } from "@/lib/repair-plan-io";
import { RepairPlanVerification } from "./repair-plan-verification";
import type { Audit } from "@/lib/types";
import { PageSnapshotChanges } from "./page-snapshot-changes";
import type { ReturnPageComparison } from "@/lib/page-snapshot-comparison";
import type { AuditV2Report } from "@/lib/audit-v2";
import { useUiLanguage } from "./ui-language";
import styles from "@/app/audit-v2.module.css";

type Rescan = {origin:string; openSettings:(urls:string[])=>void};
type Pair = readonly [string,string];
const priority = {
  critical:["Critical","حرجة"], high:["High","مرتفعة"], medium:["Medium","متوسطة"],
  low:["Low","منخفضة"], review:["Review first","تحتاج مراجعة"],
} as const;
const stages = {
  planned:["Planned","مخططة"], in_progress:["In progress","قيد العمل"],
  ready_to_verify:["Ready to recheck","جاهزة لإعادة الفحص"], dismissed:["Dismissed","مستبعدة"],
} as const;
const reasons = {
  critical:["A high-confidence issue affects indexing or site-wide behavior.","مشكلة بثقة عالية تؤثر على الفهرسة أو على الموقع كله."],
  high:["Prioritized by observed severity or by indexing impact across a large share of eligible pages.","الأولوية من الشدة المرصودة أو أثر الفهرسة على نسبة كبيرة من الصفحات المؤهلة."],
  medium:["An observed issue to address after higher-impact fixes.","مشكلة مرصودة تتعالج بعد الإصلاحات الأعلى أثرًا."],
  low:["An observed issue with lower severity.","مشكلة مرصودة شدّتها أقل."],
  review:["Review the evidence first. This check is uncertain or needs human review.","راجع الدليل أولًا. النتيجة غير مؤكدة أو بدها مراجعة بشرية."],
} as const;
const empty: ActionDraft = {assignee:"",due:"",stage:"planned"};

export function AuditActions({auditId, report, previous, issuesHref, rescan, pageComparison, verification}:{
  auditId:string; report:AuditV2Report; previous?:AuditV2Report; issuesHref:string; rescan:Rescan; pageComparison:ReturnPageComparison; verification?:{audit:Audit;history:readonly Audit[]};
}) {
  const {language}=useUiLanguage();
  const l=(pair:Pair)=>pair[language==="ar"?1:0];
  const number=new Intl.NumberFormat(language,{maximumFractionDigits:0});
  const percent=new Intl.NumberFormat(language,{style:"percent",maximumFractionDigits:0});
  const titleId=useId();
  const [all,setAll]=useState(false);
  const [message,setMessage]=useState("");
  const [importing,setImporting]=useState(false);
  const fileId=useId();
  const scope={auditId, measuredAt:report.measuredAt, ruleVersion:report.ruleVersion, origin:rescan.origin};
  const date=new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
  const [drafts,setDrafts]=useState<Record<string,ActionDraft>>({});
  const queue=useMemo(()=>buildActionQueue(report.checks),[report.checks]);
  const changes=useMemo(()=>compareActionEvidence(report,previous),[report,previous]);
  const planned=queue.filter(item=>!!drafts[item.key]);
  const visible=all ? queue : queue.slice(0,5);
  const edit=(key:string,part:Partial<ActionDraft>)=>setDrafts(previousValues=>({
    ...previousValues,[key]:{...(previousValues[key] ?? empty),...part},
  }));
  async function importPlan(event:ChangeEvent<HTMLInputElement>) {
    const file=event.currentTarget.files?.[0];
    event.currentTarget.value="";
    if (!file||importing) return;
    setImporting(true);
    try {
      const result=readRepairPlan(file.size<=maxPlanBytes?await file.text():"",scope,queue);
      if (result.state==="different_audit") {
        setMessage(l(["This plan belongs to a different audit. Open the original report.","الخطة من فحص ثاني. افتح تقريرها الأصلي."]));
      } else if (result.state==="ready") {
        // Existing edits take precedence over any values read from a file.
        setDrafts(current=>({...result.drafts,...current}));
        if (Object.keys(result.drafts).length) setAll(true);
        setMessage(l([
          `Plan loaded: ${number.format(Object.keys(result.drafts).length)} recognized, ${number.format(result.skipped)} skipped. Existing drafts were kept.`,
          `تم فتح الخطة: ${number.format(Object.keys(result.drafts).length)} مهمة معروفة، و${number.format(result.skipped)} متخطّاة. مسوداتك الحالية بقيت زي ما هي.`,
        ]));
      } else setMessage(l(["Use a valid SiteRadar plan JSON file under 2 MB.","اختَر ملف خطة SiteRadar بصيغة JSON وحجمه أقل من 2 ميغابايت."]));
    } catch {
      setMessage(l(["The file could not be read.","ما قدرنا نقرأ الملف."]));
    } finally {setImporting(false);}
  }
  function downloadPlan() {
    const payload=JSON.stringify(repairPlanExport(scope,queue,drafts),null,2)+"\n";
    if (planned.length>1000||new TextEncoder().encode(payload).byteLength>maxPlanBytes) {
      setMessage(l(["This plan is too large. Remove some drafts and download again.","الخطة كبيرة. شيل بعض المسودات ونزّلها مرة ثانية."]));
      return;
    }
    const address=URL.createObjectURL(new Blob([payload],{type:"application/json"}));
    const anchor=document.createElement("a");
    anchor.href=address;anchor.download="siteradar-repair-plan.json";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(address),2000);
  }
  return <section id="repair-priorities" className={`panel ${styles.card} ${styles.actionPanel}`} aria-labelledby={titleId}>
    <header className={styles.actionHeader}>
      <div><span className={styles.iconBadge}><ListChecks size={19} aria-hidden="true"/></span>
        <h2 id={titleId}>{l(["Repair priorities","أولويات الإصلاح"])}</h2>
        <p className="muted">{l(["Priorities come from saved findings, not predicted rankings. Small notices are still in the full repair brief.","الأولويات من نتائج الفحص المحفوظة، مش توقع للترتيب. الملاحظات الصغيرة بتضل ببرومبت الإصلاح الكامل."])}</p>
      </div>
      <a href={issuesHref} className={styles.reportAction}>{l(["Open issue evidence","افتح أدلة المشكلات"])}<ArrowUpRight size={15} aria-hidden="true"/></a>
    </header>
    {!queue.length && <p>{l(["No actionable issue was saved in this sample. That does not cover untested pages.","ما انحفظت مشكلة إلها إجراء بهاي العينة. هذا ما بيحكم على الصفحات غير المفحوصة."])}</p>}
    {visible.length>0 && <ul className={styles.actionList}>{visible.map(item=>{
      const task=drafts[item.key];
      const validUrls=rescan?actionRescanUrls(item.urls,rescan.origin):[];
      const selectedUrls=validUrls.slice(0,actionRescanLimit);
      return <li key={item.key} className={styles.actionRow}>
        <div className={styles.actionRowTop}>
          <strong dir="auto">{item.check.title}</strong>
          <span className={`badge ${item.priority==="review"?"notice":item.priority}`}>{l(priority[item.priority])}</span>
        </div>
        <p className="muted" dir="auto"><bdi>{item.check.ruleId}</bdi> · <bdi>{item.check.source || l(["Source unavailable","المصدر غير متاح"])}</bdi> · {number.format(item.urls.length)} {l(["affected URLs","روابط متأثرة"])}</p>
        <p>{l(reasons[item.priority])}{item.reach!==null && <> {l(["Affected share of eligible URLs:","نسبة المتأثر من الروابط المؤهلة:"])} <bdi>{percent.format(item.reach)}</bdi>.</>}</p>
        <details className={styles.miniDetails}>
          <summary>{l(["Recommended action and URLs","الإجراء المقترح والروابط"])}</summary>
          <p dir="auto">{item.check.recommendation}</p>
          {item.urls.length>0 && <details className={styles.miniDetails}><summary>{l(["Show affected URLs","اعرض الروابط المتأثرة"])}</summary>
            <ul className={styles.list}>{item.urls.map(url=><li key={url}><bdi>{url}</bdi></li>)}</ul>
          </details>}
          {rescan && selectedUrls.length>0 && <p><button className="btn" type="button" onClick={()=>rescan.openSettings(selectedUrls)}>
            {l(["Verify with a targeted scan","تحقّق بفحص للروابط"])}
          </button> <small className="muted">{number.format(selectedUrls.length)} / {number.format(item.urls.length)} {l(["same-site URLs selected","رابط من نفس الموقع مختار"])}</small></p>}
        </details>
        {!task ? <button className="btn outline" type="button" onClick={()=>edit(item.key,{})}>{l(["Add to plan","أضف للخطة"])}</button> :
          <div className={styles.actionFields}>
            <label>{l(["Owner","المسؤول"])}<input value={task.assignee} maxLength={80} onChange={event=>edit(item.key,{assignee:event.target.value})} /></label>
            <label>{l(["Due date","الموعد"])}<input type="date" value={task.due} onChange={event=>edit(item.key,{due:event.target.value})} /></label>
            <label>{l(["Task status","حالة المهمة"])}<select value={task.stage} onChange={event=>edit(item.key,{stage:event.target.value as ActionDraft["stage"]})}>
              {actionStages.map(stage=><option key={stage} value={stage}>{l(stages[stage])}</option>)}
            </select></label>
            <button className="btn outline" type="button" onClick={()=>setDrafts(values=>{const next={...values};delete next[item.key];return next;})}>{l(["Remove from plan","شيل من الخطة"])}</button>
          </div>}
      </li>;
    })}</ul>}
    {queue.length>5 && <button className="btn outline" type="button" aria-expanded={all} onClick={()=>setAll(value=>!value)}>
      {all ? l(["Show top five","اعرض أول خمس"]) : l(["Show all priorities","اعرض كل الأولويات"])}
    </button>}
    {queue.length>0 && <div className={styles.actionFields}>
      <label htmlFor={fileId}>{l(["Import repair plan","استورد خطة الإصلاح"])}
        <input id={fileId} type="file" accept=".json,application/json" disabled={importing} onChange={importPlan}/>
      </label>
    </div>}
    {message && <p role="status">{message}</p>}
    {queue.length>0 && <p className="muted">{l(["Drafts stay in this open report only. Assigning an owner does not notify anyone. Download your plan to keep a copy.","المسودات هون بس طالما التقرير مفتوح. تعيين مسؤول ما ببعت إشعار. نزّل الخطة إذا بدك تحتفظ فيها."])}</p>}
    {planned.length>0 && <button className="btn primary" type="button" onClick={downloadPlan}>{l(["Download repair plan","نزّل خطة الإصلاح"])} ({number.format(planned.length)})</button>}
    <details className={styles.miniDetails}>
      <summary>{l(["Compare check evidence","قارن أدلة الفحوص"])}</summary>
      {changes.state==="no_baseline" ? <p>{l(["No comparable earlier completed audit was found.","ما في فحص سابق مكتمل قابل للمقارنة."])}</p>
        : changes.state==="incompatible_rules" ? <p>{l(["Rule versions changed. The findings are not compared.","إصدار القواعد تغيّر. النتائج مش قابلة للمقارنة."])}</p>
        : <div>
          <p>{number.format(changes.comparable)} {l(["matching URL and check pairs","زوج مطابق من الرابط والفحص"])}. {l(["A missing or uncertain check is never counted as a fix.","الفحص المفقود أو غير المؤكد ما بنحسبه إصلاح."])}</p>
          <p>{l(["Newly observed issues:","مشكلات مرصودة حديثًا:"])} <bdi>{number.format(changes.newIssues.length)}</bdi> · {l(["Previously failing checks now passed:","فحوص كانت تفشل واجتازت الآن:"])} <bdi>{number.format(changes.passedAgain.length)}</bdi></p>
          {([changes.newIssues,changes.passedAgain] as const).map((rows,i)=>rows.length>0 && <section key={i} className={styles.stack}>
            <h3>{i===0?l(["New issues","مشكلات جديدة"]):l(["Now passed","اجتازت الآن"])}</h3>
            <ul className={styles.list}>{rows.slice(0,10).map(row=><li key={row.rule+row.url}><bdi>{row.rule}</bdi>: <bdi>{row.url}</bdi></li>)}</ul>
          </section>)}
        </div>}
    </details>
    {verification && <RepairPlanVerification {...verification} />}
    <PageSnapshotChanges comparison={pageComparison} l={l} number={number} date={date} />
  </section>;
}
