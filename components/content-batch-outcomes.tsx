"use client";
import { useState } from "react";
import { compareBatchOutcomes, outcomeInputLimit } from "@/lib/content-batch-outcomes";
import { useUiLanguage } from "./ui-language";
import styles from "./content-editor.module.css";

export function ContentBatchOutcomes({urls}:{urls:string[]}) {
  const {language}=useUiLanguage();
  const t=(en:string,ar:string)=>language==="ar"?ar:en;
  const [windows,setWindows]=useState<[string,string,string,string]>(["","","",""]);
  const [before,setBefore]=useState("");
  const [after,setAfter]=useState("");
  const [ready,setReady]=useState(false);
  const [same,setSame]=useState(false);
  const result=ready&&same?compareBatchOutcomes(urls,windows,before,after):null;
  const dates=[t("Before start","بداية الفترة السابقة"),t("Before end","نهاية الفترة السابقة"),t("After start","بداية الفترة اللاحقة"),t("After end","نهاية الفترة اللاحقة")];
  const signed=(n:number)=>(n>0?"+":"")+n;
  function download() {
    if(!result?.ok||!result.pairs.length) return;
    const file=URL.createObjectURL(new Blob([JSON.stringify({format:"siteradar-batch-outcomes-v1",...result},null,2)+"\n"],{type:"application/json"}));
    const a=document.createElement("a");a.href=file;a.download="siteradar-batch-outcomes.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(file),2000);
  }
  return <details className={styles.campaign} onToggle={e=>{if(!e.currentTarget.open)setReady(false);}}>
    <summary>{t("Compare campaign outcomes","قارن نتائج الحملة")}</summary>
    <p>{t("Paste two Pages exports from the same Search Console property with the same filters and equal non-overlapping periods. Keep the URL, Clicks and Impressions columns only. Nothing is uploaded.","الصق ملفَي الصفحات من نفس خاصية Search Console وبنفس الفلاتر لفترتين متساويتين من غير تداخل. خلّي أعمدة URL وClicks وImpressions فقط. ما بنرفع شي.")}</p>
    <div className={styles.briefFields}>
      {dates.map((label,index)=><label key={label}>{label}<input type="date" value={windows[index]} onChange={e=>{
        const value=e.target.value;setWindows(old=>{const next=[...old] as typeof old;next[index]=value;return next;});setReady(false);setSame(false);
      }}/></label>)}
      <label>{t("Before pages CSV","CSV الصفحات قبل التعديل")}<textarea dir="ltr" maxLength={outcomeInputLimit} value={before} onChange={e=>{setBefore(e.target.value);setReady(false);setSame(false);}} rows={4}/></label>
      <label>{t("After pages CSV","CSV الصفحات بعد التعديل")}<textarea dir="ltr" maxLength={outcomeInputLimit} value={after} onChange={e=>{setAfter(e.target.value);setReady(false);setSame(false);}} rows={4}/></label>
    </div>
    <p><label><input type="checkbox" checked={same} onChange={e=>{setSame(e.target.checked);setReady(false);}}/> {t("I used the same property, filters and search type.","استخدمت نفس الخاصية والفلاتر ونوع البحث.")}</label></p>
    <button className="btn outline" type="button" disabled={!same} onClick={()=>setReady(true)}>{t("Compare matched pages","قارن الصفحات المتطابقة")}</button>
    {result&&!result.ok&&<p role="alert">{result.reason==="window"?t("Use valid, equal-length non-overlapping periods, with After later than Before.","استخدم فترات صالحة ومتساوية وغير متداخلة، وخلي الفترة اللاحقة بعد السابقة."):t("Each CSV needs exactly URL, Clicks and Impressions headers.","كل CSV لازم يكون فيه أعمدة URL وClicks وImpressions فقط.")}</p>}
    {result?.ok&&<>
      <p role="status">{t("Matched pages","الصفحات المتطابقة")}: {result.pairs.length}/{urls.length} · {t("Days per period","أيام بكل فترة")}: {result.days}</p>
      {(result.issues.before.invalid+result.issues.after.invalid+result.issues.before.duplicates+result.issues.after.duplicates)>0&&<p>{t("Invalid or duplicate rows were found; ambiguous pages are excluded.","في صفوف غير صالحة أو مكررة؛ استبعدنا الصفحات الملتبسة.")}</p>}
      <p>{t("Only matched rows count. Missing or ambiguous rows are unmeasured, not zero. Differences do not prove that a change caused them.","حسبنا الصفوف المتطابقة بس. الصفوف الغايبة أو الملتبسة ما انقاست، مش صفر. التغيّر ما بيثبت إن التعديل هو السبب.")}</p>
      {result.pairs.length>0&&<>
        <p>{t("Matched totals","إجمالي الصفحات المتطابقة")}: {result.prior.clicks} → {result.latest.clicks} {t("clicks","نقرة")} ({signed(result.latest.clicks-result.prior.clicks)}) · {result.prior.impressions} → {result.latest.impressions} {t("impressions","ظهور")}</p>
        <ul className={styles.campaignUrls}>{result.pairs.map(row=><li key={row.url}><bdi>{row.url}</bdi> · {row.previous.clicks} → {row.current.clicks} {t("clicks","نقرة")}</li>)}</ul>
        <button className="btn primary" type="button" onClick={download}>{t("Download outcome evidence","نزّل أدلة النتائج")}</button>
      </>}
      {!!result.notMeasured.length&&<details><summary>{t("Unmeasured pages","صفحات ما انقاست")} ({result.notMeasured.length})</summary><ul className={styles.campaignUrls}>{result.notMeasured.map(url=><li key={url}><bdi>{url}</bdi></li>)}</ul></details>}
    </>}
  </details>;
}
