"use client";

import type { ChangeEvent } from "react";
import { contentHandoff, exportContentHandoff, type ContentBrief, type ReviewConfirmations } from "@/lib/content-handoff";
import type { SeoDraft } from "@/lib/content-editor";
import { useUiLanguage } from "./ui-language";
import styles from "./content-editor.module.css";

type Text=readonly [string,string];
const blockers:Record<string,Text>={
  hold:["This brief is on hold. Choose Update or Create to continue.","الخطة مؤجلة. اختَر تحديث أو إنشاء حتى تكمل."],
  website:["Enter a valid HTTPS website address.","أدخل رابط الموقع بصيغة HTTPS."],
  target:["For an update, enter the existing HTTPS page on the same site.","للتحديث، أدخل رابط الصفحة الحالية على نفس الموقع."],
  brief:["Fill in the audience, goal and search intent.","عبّي الجمهور والهدف ونية البحث."],
  existing_pages:["For a new page, explain why an existing page cannot be updated.","للصفحة الجديدة، وضّح ليش تحديث صفحة موجودة ما بكفي."],
  draft:["Add the title, description and draft text.","أضف العنوان والوصف ونص المسودة."],
  sources:["Use a full HTTPS link for each source, one per line.","حط رابط HTTPS كامل لكل مصدر، رابط بكل سطر."],
  approval:["Complete all three human review steps.","كمّل خطوات المراجعة البشرية الثلاثة."],
};
const confirmations:Record<keyof ReviewConfirmations,Text>={
  scope:["I checked the existing pages, the target URL and search intent.","راجعت الصفحات الموجودة والرابط المستهدف ونية البحث."],
  facts:["I verified claims against sources, or removed claims I could not verify.","تحققت من الادعاءات بالمصادر، أو شلت اللي ما قدرت أثبته."],
  editorial:["I reviewed the outline, language and usefulness before handoff.","راجعت ترتيب النص ولغته وفايدته قبل التسليم."],
};
const limits={website:300,target:500,audience:250,goal:350,intent:160,scopeNote:750,sources:3000};
export function ContentBriefPanel({brief,change}:{brief:ContentBrief;change:<K extends keyof ContentBrief>(key:K,value:ContentBrief[K])=>void}) {
  const {language}=useUiLanguage();
  const l=(copy:Text)=>copy[language==="ar"?1:0];
  const handler=(key:Exclude<keyof ContentBrief,"action">)=>(event:ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change(key,event.target.value);
  return <section id="content-brief" className={styles.panel} aria-labelledby="content-brief-title">
    <h2 id="content-brief-title">{l(["1. Content brief","١. خطة المحتوى"])}</h2>
    <p className={styles.hint}>{l(["Start with the page decision and the evidence you have. No ranking or topic demand is assumed.","ابدأ بقرار الصفحة والدليل اللي عندك. ما بنفترض ترتيب أو حجم بحث."])}</p>
    <div className={styles.briefFields}>
      <label>{l(["Page decision","قرار الصفحة"])}
        <select value={brief.action} onChange={e=>change("action",e.target.value as ContentBrief["action"])}>
          <option value="update">{l(["Update an existing page","تحديث صفحة موجودة"])}</option>
          <option value="create">{l(["Create a new page","إنشاء صفحة جديدة"])}</option>
          <option value="hold">{l(["Hold / no change","تأجيل / بدون تعديل"])}</option>
        </select>
      </label>
      <label>{l(["Website address","عنوان الموقع"])}<input type="url" dir="ltr" value={brief.website} maxLength={limits.website} onChange={handler("website")}/></label>
      <label>{l(["Target page address","عنوان الصفحة المستهدفة"])}<input type="url" dir="ltr" value={brief.target} maxLength={limits.target} onChange={handler("target")}/></label>
      <label>{l(["Audience","الجمهور"])}<input dir="auto" value={brief.audience} maxLength={limits.audience} onChange={handler("audience")}/></label>
      <label>{l(["Page goal","هدف الصفحة"])}<input dir="auto" value={brief.goal} maxLength={limits.goal} onChange={handler("goal")}/></label>
      <label>{l(["Search intent","نية البحث"])}<input dir="auto" value={brief.intent} maxLength={limits.intent} onChange={handler("intent")}/></label>
      <label>{l(["Existing pages and scope notes","الصفحات الموجودة وملاحظات النطاق"])}<textarea rows={3} dir="auto" value={brief.scopeNote} maxLength={limits.scopeNote} onChange={handler("scopeNote")}/></label>
      <label>{l(["Source URLs to verify, one per line","روابط المصادر للتحقق، رابط بكل سطر"])}<textarea rows={3} dir="ltr" value={brief.sources} maxLength={limits.sources} onChange={handler("sources")}/></label>
    </div>
    <p className={styles.hint}>{l(["SiteRadar does not open source links or verify the claims for you.","SiteRadar ما بيفتح روابط المصادر ولا بيتحقق من الادعاءات عنك."])}</p>
  </section>;
}

export function ContentHandoffPanel({draft,brief,checks,confirm}:{draft:SeoDraft;brief:ContentBrief;checks:ReviewConfirmations;confirm:(key:keyof ReviewConfirmations,value:boolean)=>void}) {
  const {language}=useUiLanguage();
  const l=(copy:Text)=>copy[language==="ar"?1:0];
  const result=contentHandoff(draft,brief,checks);
  const fmt=new Intl.NumberFormat(language);
  function download() {
    const approved=exportContentHandoff(draft,brief,checks);
    if(!approved) return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(approved,null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="siteradar-content-handoff.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return <section id="editorial-review" className={styles.panel} aria-labelledby="editorial-review-title">
    <h2 id="editorial-review-title">{l(["3. Review and hand off","٣. راجع وسلّم المسودة"])}</h2>
    <p>{l(["Do the human checks after the last edit. Editing the brief or draft clears those confirmations.","اعمل المراجعة البشرية بعد آخر تعديل. تعديل الخطة أو المسودة بمسح التأكيدات."])}</p>
    <dl className={styles.metrics}>
      <div><dt>{l(["Repeated paragraphs","فقرات مكررة"])}</dt><dd>{fmt.format(result.editorial.repeated)}</dd></div>
      <div><dt>{l(["Heading jumps","قفزات بمستوى العناوين"])}</dt><dd>{fmt.format(result.editorial.headingJumps)}</dd></div>
      <div><dt>{l(["Source links supplied","روابط مصادر مدخلة"])}</dt><dd>{fmt.format(result.sources.length)}</dd></div>
    </dl>
    <p className={styles.hint}>{l(["These cues only review the text in this tab. They do not certify originality, factual accuracy or search performance.","هاي مؤشرات للنص الموجود هون بس. ما بتثبت الأصالة أو صحة المعلومات أو أداء البحث."])}</p>
    <div className={styles.confirmations}>
      {(Object.keys(confirmations) as (keyof ReviewConfirmations)[]).map(key=><label key={key}><input type="checkbox" checked={checks[key]} onChange={e=>confirm(key,e.target.checked)}/>{l(confirmations[key])}</label>)}
    </div>
    {result.ready ? <p role="status"><strong>{l(["Ready for manual handoff","جاهزة للتسليم اليدوي"])}</strong></p> : <ul aria-label={l(["Remaining review steps","خطوات المراجعة المتبقية"])} className={styles.blockers}>
      {result.blockers.map(item=><li key={item}>{l(blockers[item])}</li>)}
    </ul>}
    <button className="btn primary" type="button" disabled={!result.ready} onClick={download}>{l(["Download approved draft package","نزّل حزمة المسودة المراجَعة"])}</button>
    <p className={styles.hint}>{l(["Downloads a draft for manual handoff. Nothing is sent to WordPress or published.","هذا تنزيل للتسليم اليدوي. ما بنرسل شي لووردبريس وما بننشره."])}</p>
  </section>;
}
