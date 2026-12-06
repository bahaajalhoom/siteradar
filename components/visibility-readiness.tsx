"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useUiLanguage } from "@/components/ui-language";
import { auditDomain,isVisibilityReadyAudit,organizeVisibilityReadiness,savedOverviewEvidence,visibilityAuditId } from "@/lib/visibility-readiness";
import { normalizeAiVisibilityDomain } from "@/lib/ai-visibility-insights";
import type { Audit } from "@/lib/types";
import type { AuditV2Report } from "@/lib/audit-v2";
import styles from "./visibility-tracker.module.css";

const categories = {
  technical:["Technical SEO","السيو التقني"], on_page:["On-page SEO","عناصر الصفحة"],
  content:["Content and intent","المحتوى ونية البحث"], performance:["Performance and UX","الأداء وتجربة الاستخدام"],
  geo:["Generative answer readiness","الجاهزية للبحث التوليدي"], aio:["Citation quality within your content","جودة الاستشهادات داخل محتواك"],
  aeo:["Answer quality","جودة الإجابات"],
} as const;
const stageLabels = {
  measured:["Measured","مقاسة"], provisional:["Provisional","مؤقتة"], insufficient:["Not measured","لم تُقَس"],
} as const;
type Saved = Audit & {auditV2:AuditV2Report};

function responseReason(code:number) {
  if(code===401||code===403)return "signin";
  if(code===404)return "missing";
  return "error";
}
type State="idle"|"loading"|"ready"|"signin"|"missing"|"empty"|"error";

export function VisibilityReadiness({siteDomain,onChooseDomain}:{siteDomain:string;onChooseDomain:(domain:string)=>void}){
  const {language}=useUiLanguage();
  const ar=language==="ar";
  const t=(en:string,arabic:string)=>ar?arabic:en;
  const [state,setState]=useState<State>("idle");
  const [audits,setAudits]=useState<Saved[]>([]);
  const [selected,setSelected]=useState<Saved|null>(null);
  const running=useRef<AbortController|null>(null);
  const date=(value:string)=>{
    const result=new Date(value);
    return Number.isFinite(result.getTime())?new Intl.DateTimeFormat(language,{dateStyle:"medium",timeZone:"UTC"}).format(result):"—";
  };

  async function loadSaved(id?:string){
    running.current?.abort();
    const req=new AbortController();
    running.current=req;
    setState("loading");
    setSelected(null);
    try {
      const response=await apiFetch(id?`/api/audits/${encodeURIComponent(id)}`:"/api/audits",{cache:"no-store",signal:req.signal});
      if(req.signal.aborted)return;
      if(!response.ok){setState(responseReason(response.status));return;}
      const payload=await response.json() as {data:unknown};
      if(req.signal.aborted)return;
      if(id){
        if(!isVisibilityReadyAudit(payload.data)){setState("missing");return;}
        setAudits([payload.data]);
        setSelected(payload.data);
      }else{
        const rows=Array.isArray(payload.data)?payload.data.filter(isVisibilityReadyAudit):[];
        rows.sort((a,b)=>String(b.auditV2.measuredAt).localeCompare(String(a.auditV2.measuredAt)));
        setAudits(rows.slice(0,100));
        if(!rows.length){setState("empty");return;}
        const domain=normalizeAiVisibilityDomain(siteDomain);
        setSelected(rows.slice(0,100).find(row=>auditDomain(row.url)===domain)??null);
      }
      setState("ready");
    }catch{if(!req.signal.aborted)setState("error");}
  }
  useEffect(()=>{
    const id=visibilityAuditId(new URLSearchParams(window.location.search).get("audit"));
    if(id)void loadSaved(id);
    return ()=>running.current?.abort();
    // A URL-selected audit is loaded once; editing the evidence domain does not fetch account data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const domain=selected?auditDomain(selected.url):null;
  const match=!!domain&&domain===normalizeAiVisibilityDomain(siteDomain);
  const observations=selected?savedOverviewEvidence(selected.auditV2):[];
  const number=new Intl.NumberFormat(language,{minimumFractionDigits:1,maximumFractionDigits:1});
  const pct=new Intl.NumberFormat(language,{style:"percent",maximumFractionDigits:0});

  return <section id="audit-readiness" className="panel report-panel" dir={ar?"rtl":"ltr"} aria-labelledby="audit-readiness-heading">
    <h2 id="audit-readiness-heading">{t("Website readiness from Audit v2","جاهزية الموقع من تدقيق v2")}</h2>
    <p>{t("These are your saved SEO, GEO, AIO and AEO measurements. They identify what to improve; they do not prove that an AI engine has seen or cited the site.","هاي درجات SEO وGEO وAIO وAEO من تدقيق محفوظ. بتوضح شو يتحسّن، بس ما بتثبت إن محرك ذكاء اصطناعي شاف موقعك أو استشهد فيه.")}</p>
    <div className={styles.readinessControls}>
      <button type="button" className="btn" disabled={state==="loading"} onClick={()=>void loadSaved()}>
        {t("Load my saved audits","اعرض تدقيقاتي المحفوظة")}
      </button>
      <Link href="/app/">{t("Open SiteRadar workspace","افتح مساحة SiteRadar")}</Link>
    </div>
    {state==="idle"&&<p className="muted">{t("Load a completed Audit v2 to see measurements. You can use the observed visibility section without signing in.","افتح تدقيق v2 مكتمل لتشوف الجاهزية. قسم الظهور الفعلي بيشتغل بدون تسجيل دخول.")}</p>}
    {state==="loading"&&<p role="status">{t("Loading saved audits…","بجيب التدقيقات المحفوظة…")}</p>}
    {state==="signin"&&<p role="status">{t("Sign in to load your private audits. Captured answer evidence is unaffected.","سجّل دخولك حتى تعرض تدقيقاتك. أدلة الإجابات اللي حفظتها بتظل متاحة.")}{" "}<Link href="/sign-in/">{t("Sign in","سجّل دخول")}</Link></p>}
    {state==="empty"&&<p role="status">{t("No completed Audit v2 was found. Run a site audit from the workspace.","ما لقينا تدقيق v2 مكتمل. اعمل فحص من مساحة العمل.")}</p>}
    {state==="missing"&&<p role="status">{t("That saved report is unavailable or has no completed Audit v2. Pick another report.","هالتقرير مش متاح أو ما فيه تدقيق v2 مكتمل. اختَر تقرير ثاني.")}</p>}
    {state==="error"&&<p role="status">{t("Could not load saved audits. Try again.","ما قدرنا نحمّل التدقيقات. جرّب مرة ثانية.")}</p>}
    {state==="ready"&&<>
      <label className={styles.auditSelection}>{t("Saved Audit v2","تدقيق v2 محفوظ")}
        <select value={selected?.id??""} onChange={e=>setSelected(audits.find(a=>a.id===e.target.value)??null)}>
          <option value="">{t("Choose a saved report","اختَر تقرير محفوظ")}</option>
          {audits.map(a=><option key={a.id} value={a.id}>{auditDomain(a.url)} · {date(a.auditV2.measuredAt)}</option>)}
        </select>
      </label>
      {selected&&domain&&<>
        <div className={styles.readinessControls}>
          <p><strong><bdi>{domain}</bdi></strong> · {t("Audit date","تاريخ التدقيق")}: <bdi>{date(selected.auditV2.measuredAt)}</bdi></p>
          {!match&&<button type="button" className="btn" onClick={()=>onChooseDomain(domain)}>{t("Use this domain in visibility","استخدم هالدومين بقسم الظهور")}</button>}
          <Link href={`/app/audits/${encodeURIComponent(selected.id)}/`}>{t("Open full audit","افتح التدقيق الكامل")}</Link>
        </div>
        {siteDomain.trim()&&!match&&<p className="muted">{t("This audit is for a different domain than your visibility view. The results are shown separately and will not be combined.","هالتدقيق لدومين مختلف عن قسم الظهور. النتائج منفصلة وما بتندمج.")}</p>}
        <div className={styles.frequencyGrid}>
          {organizeVisibilityReadiness(selected.auditV2).map(group=><article key={group.id} className={styles.frequencyCard} aria-label={group.title}>
            <h3>{group.title}</h3>
            <dl>{group.rows.map(({category,entry})=><div key={category}>
              <dt>{categories[category][ar?1:0]}</dt>
              <dd>{entry?.score!=null&&Number.isFinite(entry.score)?<strong><bdi>{number.format(entry.score)}/100</bdi></strong>:<strong>{t("Not measured","لم يُقَس")}</strong>}
                {entry?.state==="provisional"&&<small>{stageLabels.provisional[ar?1:0]}</small>}
                {entry?.coverage!=null&&Number.isFinite(entry.coverage)&&<small>{t("Coverage","التغطية")}: {pct.format(entry.coverage)}</small>}
              </dd>
            </div>)}</dl>
          </article>)}
        </div>
        {observations.length>0&&<details className={styles.savedVisibilityEvidence}>
          <summary>{t("Extra evidence from Google AI Overview","أدلة إضافية من Google AI Overview")}</summary>
          <p className="muted">{t("These query records came from the selected audit. Google AI Overview is not Google AI Mode. They are not included in the engine verdicts above.","هاي سجلات أسئلة من التدقيق المختار. Google AI Overview مش Google AI Mode، وما دخلت بالأحكام اللي فوق.")}</p>
          <ul>{observations.map((row,index)=><li key={index}><bdi>{row.phrase}</bdi> · <bdi>{date(row.checkedAt)}</bdi> · {row.siteCitations>0
            ? t("Site link observed","ظهر رابط للموقع")
            : row.state==="citations_observed"||row.state==="no_citations_returned"
              ? t("No site link recorded in this sample","ما تسجّل رابط للموقع بهالعينة")
              : t("Citation evidence unavailable","أدلة الاستشهاد غير متاحة")}</li>)}</ul>
        </details>}
      </>}
    </>}
  </section>;
}
