"use client";
import { useId, useMemo, useState, type ChangeEvent } from "react";
import { ArrowUpRight, CaretDown, ListChecks } from "@phosphor-icons/react";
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
const pageSize=3;
const empty: ActionDraft = {assignee:"",due:"",stage:"planned"};

export function AuditActions({auditId, report, previous, issuesHref, rescan, pageComparison, verification}:{
  auditId:string; report:AuditV2Report; previous?:AuditV2Report; issuesHref:string; rescan:Rescan; pageComparison:ReturnPageComparison; verification?:{audit:Audit;history:readonly Audit[]};
}) {
  const {language}=useUiLanguage();
  const l=(pair:Pair)=>pair[language==="ar"?1:0];
  const number=new Intl.NumberFormat(language,{maximumFractionDigits:0});
  const percent=new Intl.NumberFormat(language,{style:"percent",maximumFractionDigits:0});
  const titleId=useId();
  const [page,setPage]=useState(0);
  const [openKey,setOpenKey]=useState("");
  const [message,setMessage]=useState("");
  const [importing,setImporting]=useState(false);
  const fileId=useId();
  const scope={auditId, measuredAt:report.measuredAt, ruleVersion:report.ruleVersion, origin:rescan.origin};
  const date=new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
  const [drafts,setDrafts]=useState<Record<string,ActionDraft>>({});
  const queue=useMemo(()=>buildActionQueue(report.checks),[report.checks]);
  const changes=useMemo(()=>compareActionEvidence(report,previous),[report,previous]);
  const planned=queue.filter(item=>!!drafts[item.key]);
  const pageIndex=Math.min(page,Math.max(0,Math.ceil(queue.length/pageSize)-1));
  const start=pageIndex*pageSize;
  const visible=queue.slice(start,start+pageSize);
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
        const first=queue.findIndex(item=>!!result.drafts[item.key]);
        if(first>=0){setPage(Math.floor(first/pageSize));setOpenKey(queue[first].key);}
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
      <div className={styles.actionHeading}><span className={styles.iconBadge}><ListChecks size={17} aria-hidden="true"/></span>
        <h2 id={titleId}>{l(["Repair priorities","أولويات الإصلاح"])}</h2>
      </div>
      <a href={issuesHref} className={styles.reportAction}>{l(["Open issue evidence","افتح أدلة المشكلات"])}<ArrowUpRight size={15} aria-hidden="true"/></a>
    </header>
    <p className={`muted ${styles.actionHint}`}>{l(["Open a priority for the fix and evidence. Small notices stay in the full repair brief.","افتح الأولوية لتشوف الإصلاح والدليل. الملاحظات الصغيرة بتضل ببرومبت الإصلاح الكامل."])}</p>
    {!queue.length && <p>{l(["No actionable issue was saved in this sample. That does not cover untested pages.","ما انحفظت مشكلة إلها إجراء بهاي العينة. هذا ما بيحكم على الصفحات غير المفحوصة."])}</p>}
    {visible.length>0 && <ul className={styles.actionList}>{visible.map(item=>{
      const task=drafts[item.key];
      const validUrls=rescan?actionRescanUrls(item.urls,rescan.origin):[];
      const selectedUrls=validUrls.slice(0,actionRescanLimit);
      const expanded=openKey===item.key;
      return <li key={item.key} className={styles.actionRow} data-priority-row>
        <details className={styles.actionItem} open={expanded}>
          <summary className={styles.actionRowTop} onClick={event=>{
            event.preventDefault();setOpenKey(expanded?"":item.key);
          }}>
            <strong dir="auto">{item.check.title}</strong>
            <span className={styles.actionMeta}>
              <span className="muted">{number.format(item.urls.length)} {l(["URLs","روابط"])}</span>
              <span className={`badge ${item.priority==="review"?"notice":item.priority}`}>{l(priority[item.priority])}</span>
              <CaretDown size={15} aria-hidden="true" className={styles.actionCaret}/>
            </span>
          </summary>
          <div className={styles.actionEvidence}>
          <p className="muted" dir="auto"><bdi>{item.check.ruleId}</bdi> · <bdi>{item.check.source || l(["Source unavailable","المصدر غير متاح"])}</bdi></p>
          <p>{l(reasons[item.priority])}{item.reach!==null && <> {l(["Affected share of eligible URLs:","نسبة المتأثر من الروابط المؤهلة:"])} <bdi>{percent.format(item.reach)}</bdi>.</>}</p>
          <h3>{l(["Recommended action and URLs","الإجراء المقترح والروابط"])}</h3>
          <p dir="auto">{item.check.recommendation}</p>
          {item.urls.length>0 && <details className={styles.miniDetails}><summary>{l(["Show affected URLs","اعرض الروابط المتأثرة"])}</summary>
            <ul className={styles.list}>{item.urls.map(url=><li key={url}><bdi>{url}</bdi></li>)}</ul>
          </details>}
          {rescan && selectedUrls.length>0 && <p><button className="btn" type="button" onClick={()=>rescan.openSettings(selectedUrls)}>
            {l(["Verify with a targeted scan","تحقّق بفحص للروابط"])}
          </button> <small className="muted">{number.format(selectedUrls.length)} / {number.format(item.urls.length)} {l(["same-site URLs selected","رابط من نفس الموقع مختار"])}</small></p>}
        {!task ? <button className="btn outline" type="button" onClick={()=>edit(item.key,{})}>{l(["Add to plan","أضف للخطة"])}</button> :
          <div className={styles.actionFields}>
            <label>{l(["Owner","المسؤول"])}<input value={task.assignee} maxLength={80} onChange={event=>edit(item.key,{assignee:event.target.value})} /></label>
            <label>{l(["Due date","الموعد"])}<input type="date" value={task.due} onChange={event=>edit(item.key,{due:event.target.value})} /></label>
            <label>{l(["Task status","حالة المهمة"])}<select value={task.stage} onChange={event=>edit(item.key,{stage:event.target.value as ActionDraft["stage"]})}>
              {actionStages.map(stage=><option key={stage} value={stage}>{l(stages[stage])}</option>)}
            </select></label>
            <button className="btn outline" type="button" onClick={()=>setDrafts(values=>{const next={...values};delete next[item.key];return next;})}>{l(["Remove from plan","شيل من الخطة"])}</button>
          </div>}
          </div>
        </details>
      </li>;
    })}</ul>}
    {queue.length>pageSize && <nav className={styles.actionPaging} aria-label={l(["Repair priority pages","صفحات أولويات الإصلاح"])}>
      <button className="btn outline" type="button" disabled={pageIndex===0} onClick={()=>{setPage(pageIndex-1);setOpenKey("");}}>{l(["Previous priorities","الأولويات السابقة"])}</button>
      <span role="status">{number.format(start+1)}–{number.format(start+visible.length)} / {number.format(queue.length)}</span>
      <button className="btn outline" type="button" disabled={start+visible.length>=queue.length} onClick={()=>{setPage(pageIndex+1);setOpenKey("");}}>{l(["Next priorities","الأولويات التالية"])}</button>
    </nav>}
    {queue.length>0 && <details className={styles.miniDetails}>
      <summary>{l(["Repair plan","خطة الإصلاح"])} ({number.format(planned.length)})</summary>
      <div className={styles.actionFields}>
        <label htmlFor={fileId}>{l(["Import repair plan","استورد خطة الإصلاح"])}
          <input id={fileId} type="file" accept=".json,application/json" disabled={importing} onChange={importPlan}/>
        </label>
        {planned.length>0 && <button className="btn primary" type="button" onClick={downloadPlan}>{l(["Download repair plan","نزّل خطة الإصلاح"])} ({number.format(planned.length)})</button>}
      </div>
      {message && <p role="status">{message}</p>}
      <p className="muted">{l(["Drafts stay in this open report. Download your plan to keep it. Assigning an owner does not notify anyone.","المسودات بتضل بالتقرير المفتوح. نزّل الخطة لتحتفظ فيها. تعيين مسؤول ما ببعت إشعار."])}</p>
    </details>}
    <details className={styles.miniDetails}>
      <summary>{l(["Compare and verify changes","قارن التغييرات وتحقّق منها"])}</summary>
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
    </details>
  </section>;
}
