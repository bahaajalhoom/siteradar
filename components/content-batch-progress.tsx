"use client";
import { ContentBatchOutcomes } from "./content-batch-outcomes";
import { useState } from "react";
import { batchFileLimit, batchOrigin, changeCampaignState, readCampaign, recordOutcome, type Campaign, type PageOutcome } from "@/lib/content-batch-progress";
import { useUiLanguage } from "./ui-language";
import styles from "./content-editor.module.css";

export function ContentBatchProgress({website,campaign,setCampaign}:{website:string;campaign:Campaign|null;setCampaign:(c:Campaign|null)=>void}) {
  const {language}=useUiLanguage();
  const t=(en:string,ar:string)=>language==="ar"?ar:en;
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [confirm,setConfirm]=useState<"stop"|"clear"|null>(null);
  const scopeMatches=campaign!==null && campaign.scope===batchOrigin(website);
  const active=scopeMatches && campaign.state==="active";
  const total=campaign?.weeks.reduce((sum,week)=>sum+week.urls.length,0)??0;
  const reviewed=campaign?.outcomes.filter(page=>page.outcome==="reviewed").length??0;
  const skipped=(campaign?.outcomes.length??0)-reviewed;
  async function importFile(file:File) {
    setLoading(true);
    setError("");
    try {
      if(file.size>batchFileLimit) throw new Error("limit");
      const result=readCampaign(await file.text(),website);
      if(result.ok) setCampaign(result.campaign);
      else setError(result.reason==="scope"?t("Enter the same HTTPS website as this campaign before importing.","أدخل نفس موقع الحملة في الخطة قبل الاستيراد."):t("This file is not a valid SiteRadar batch plan.","الملف مش خطة دفعة صالحة من SiteRadar."));
    } catch {setError(t("Could not read this file or it exceeds 256 KB.","تعذّر قراءة الملف أو حجمه أكبر من 256 كيلوبايت."));}
    finally {setLoading(false);}
  }
  function save() {
    if(!campaign) return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(campaign,null,2)+"\n"],{type:"application/json"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download="siteradar-campaign-progress.json";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return <section className={styles.campaign} aria-label={t("Batch progress","متابعة الدفعة")}>
    <h3>{t("Batch progress","متابعة الدفعة")}</h3>
    <p>{t("Progress is kept in this tab only. Download a copy before closing, then import it to pick up where you left off. Review dates do not trigger any jobs.","التقدّم بيضل بهالتبويب بس. نزّل نسخة قبل ما تسكّر، واستوردها بعدين لتكمّل. تواريخ المراجعة ما بتشغّل أي مهام.")}</p>
    {!campaign ? <label>{t("Import a saved checklist or campaign","استورد قائمة أو حملة محفوظة")}<input type="file" accept=".json,application/json" disabled={loading}
      onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file)void importFile(file);}}/></label>:<>
      <p role="status"><strong>{campaign.state==="active"?t("Active","نشطة"):campaign.state==="paused"?t("Paused","موقوفة مؤقتًا"):t("Stopped","متوقفة نهائيًا")}</strong> · {t("Reviewed","تمت مراجعتها")}: {reviewed}/{total} · {t("Skipped","تم تجاوزها")}: {skipped} · {t("Pending","متبقية")}: {total-reviewed-skipped}</p>
      {!scopeMatches && <p role="alert">{t("This campaign belongs to a different website. Restore its website to edit progress.","الحملة لموقع مختلف. رجّع موقعها عشان تعدّل التقدّم.")} <b dir="ltr">{campaign.scope}</b></p>}
      <div className={styles.campaignActions}>
        <button className="btn primary" type="button" onClick={save}>{t("Download progress","نزّل التقدّم")}</button>
        {scopeMatches && campaign.state!=="stopped" && <>
          <button className="btn outline" type="button" onClick={()=>{setConfirm(null);setCampaign(changeCampaignState(campaign,active?"paused":"active"));}}>{active?t("Pause campaign","أوقف مؤقتًا"):t("Resume campaign","استأنف الحملة")}</button>
          <button className="btn outline" type="button" onClick={()=>setConfirm("stop")}>{t("Stop campaign","أوقف الحملة نهائيًا")}</button>
        </>}
        <button className="btn outline" type="button" onClick={()=>setConfirm("clear")}>{t("Close campaign","أغلق الحملة")}</button>
      </div>
      {confirm && (confirm==="clear" || (scopeMatches && campaign.state!=="stopped")) && <div className={styles.campaignActions}>
        <p>{confirm==="stop"?t("Stop permanently? You can still export the results.","توقفها نهائيًا؟ بتقدر تضل تنزّل النتائج."):t("Close this campaign? Download it first if you want to keep your progress.","تغلق الحملة؟ نزّلها أول إذا بدك تحتفظ بالتقدّم.")}</p>
        <button className="btn outline" type="button" onClick={()=>{setCampaign(confirm==="stop"?changeCampaignState(campaign,"stopped"):null);setError("");setConfirm(null);}}>{t("Confirm","تأكيد")}</button>
        <button className="btn outline" type="button" onClick={()=>setConfirm(null)}>{t("Cancel","إلغاء")}</button>
      </div>}
      <div className={styles.campaignWeeks}>{campaign.weeks.map(week=><details key={week.on}>
        <summary><time dateTime={week.on}>{week.on}</time> · {week.urls.length} {t("pages","صفحات")}</summary>
        <ul>{week.urls.map(url=>{
          const page=campaign.outcomes.find(item=>item.url===url);
          return <li key={url}><label><span dir="ltr">{url}</span><select aria-label={url} disabled={!active} value={page?.outcome??"pending"}
            onChange={event=>setCampaign(recordOutcome(campaign,url,event.target.value as PageOutcome|"pending",new Date().toISOString().slice(0,10)))}>
            <option value="pending">{t("Pending","بانتظار المراجعة")}</option><option value="reviewed">{t("Reviewed manually","تمت مراجعتها يدويًا")}</option><option value="skipped">{t("Skipped","تم تجاوزها")}</option>
          </select>{page && <time dateTime={page.on}>{page.on} UTC</time>}</label></li>;
        })}</ul>
      </details>)}</div>
      {scopeMatches&&<ContentBatchOutcomes urls={campaign.weeks.flatMap(week=>week.urls)}/>}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
