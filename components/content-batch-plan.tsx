"use client";
import { useState } from "react";
import { batchLimits, planContentBatch } from "@/lib/content-batch-plan";
import { batchOrigin, openCampaign, type Campaign } from "@/lib/content-batch-progress";
import { ContentBatchProgress } from "./content-batch-progress";
import { useUiLanguage } from "./ui-language";
import styles from "./content-editor.module.css";

export function ContentBatchPlan({website}:{website:string}) {
  const {language}=useUiLanguage();
  const t=(en:string,ar:string)=>language==="ar"?ar:en;
  const [urls,setUrls]=useState("");
  const [start,setStart]=useState("");
  const [pace,setPace]=useState("3");
  const [limit,setLimit]=useState("20");
  const [block,setBlock]=useState(false);
  const [campaign,setCampaign]=useState<Campaign|null>(null);
  const result=planContentBatch(website,urls,start,Number(pace),Number(limit));
  function download() {
    if(!result.ok) return;
    const snapshot={type:"manual-content-update-plan",scope:new URL(website.trim()).origin,total:result.total,
      maxPages:Number(limit),perWeek:Number(pace),weeks:result.groups};
    const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)+"\n"],{type:"application/json"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download="siteradar-content-update-plan.json";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return <details className={styles.panel}>
    <summary>{t("Plan a batch of page updates","خطّط لدفعة تحديث صفحات")}</summary>
    <p>{t("Use the website in the brief and paste existing page URLs. This only prepares a dated checklist. It does not schedule jobs, spend credits, or publish changes.","استخدم موقع الخطة والصق روابط صفحات موجودة. هذا بجهّز قائمة مراجعة بتواريخ، بدون جدولة مهام أو صرف رصيد أو نشر.")}</p>
    <fieldset disabled={campaign!==null} className={styles.campaignSetup}>
    <div className={styles.briefFields}>
      <label>{t("Existing page URLs","روابط الصفحات الموجودة")}<textarea value={urls} maxLength={batchLimits.characters} dir="ltr" rows={4} onChange={e=>{setUrls(e.target.value);setBlock(false);}}/></label>
      <label>{t("First review date","موعد أول مراجعة")}<input type="date" value={start} onChange={e=>{setStart(e.target.value);setBlock(false);}}/></label>
      <label>{t("Pages per week","صفحات بالأسبوع")}<input type="number" min={1} max={batchLimits.perWeek} value={pace} onChange={e=>{setPace(e.target.value);setBlock(false);}}/></label>
      <label>{t("Maximum pages in the batch","الحد الأقصى للدفعة")}<input type="number" min={1} max={batchLimits.urls} value={limit} onChange={e=>{setLimit(e.target.value);setBlock(false);}}/></label>
    </div>
    <button className="btn outline" type="button" onClick={()=>setBlock(true)}>{t("Preview dated plan","عاين الخطة المؤرخة")}</button>
    {block && (!result.ok ? <p role="status">{result.reason==="site"?t("Enter a valid HTTPS site in the brief first.","أدخل موقع HTTPS صالح بالخطة أولًا.")
      :result.reason==="date"?t("Choose the first review date.","اختَر تاريخ أول مراجعة.")
      :result.reason==="limit"?t("The input or page count exceeds the chosen limit.","القائمة أو عدد الصفحات بتجاوز الحد المختار.")
      :t(result.row ? `Line ${result.row}: use an exact same-site HTTPS page without a query or fragment.` : "Add existing pages first.",result.row ? `سطر ${result.row}: استخدم رابط HTTPS من نفس الموقع بدون معاملات أو جزء إضافي.` : "أضف روابط الصفحات أولًا.")}</p>:<>
      <p role="status">{result.total} {t("pages planned; duplicate entries skipped:","صفحة بالخطة؛ التكرار المستبعد:")} {result.duplicates}</p>
      <ul className={styles.blockers}>{result.groups.slice(0,12).map(group=><li key={group.on}><time dateTime={group.on}>{group.on}</time> · {group.urls.length} {t("pages","صفحات")}</li>)}</ul>
      {result.groups.length>12 && <p>{t("The download includes all weeks.","الملف فيه كل الأسابيع.")}</p>}
      <div className={styles.campaignActions}><button className="btn outline" type="button" onClick={download}>{t("Download update checklist","نزّل قائمة التحديث")}</button>
      <button className="btn primary" type="button" onClick={()=>{const scope=batchOrigin(website);if(scope){setCampaign(openCampaign(scope,Number(limit),Number(pace),result.groups));setBlock(false);}}}>{t("Start tracking this batch","ابدأ متابعة الدفعة")}</button></div>
    </>)}
    </fieldset>
    <ContentBatchProgress website={website} campaign={campaign} setCampaign={setCampaign}/>
  </details>;
}
