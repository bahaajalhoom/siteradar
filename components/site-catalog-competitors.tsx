"use client";

import { useEffect, useState } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { apiFetch } from "@/lib/api";

type Catalog = {
  status:string; pages:number; domains:number; querySource?:string;
  results:{domain:string;url:string;title:string;checkedAt:string;signals:{query:string;terms:string[]}[]}[];
};
function validLink(raw:string) {
  if (!URL.canParse(raw)) return false;
  const url=new URL(raw);
  return url.protocol==="https:" && !url.username && !url.password;
}
export function SiteCatalogCompetitors({auditId}:{auditId:string}) {
  const {language}=useUiLanguage();
  const ar=language==="ar", t=(en:string,arabic:string)=>ar?arabic:en;
  const [state,setState]=useState<Catalog|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    setState(null);setFailed(false);
    void apiFetch("/api/audits/"+encodeURIComponent(auditId)+"/independent-competitors",{signal:controller.signal})
      .then(async result=>{
        if (!result.ok) throw new Error();
        const {data}=await result.json();
        if (!Array.isArray(data?.results)) throw new Error();
        if (!controller.signal.aborted) setState(data);
      }).catch(()=>{if (!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[auditId]);
  if (failed || !state || state.status==="unavailable") return null;
  return <section className="panel report-panel" aria-labelledby="independent-catalog">
    <div className="section-heading"><div>
      <h3 id="independent-catalog">{t("Potential competitors in the SiteRadar index","منافسون محتملون من فهرس SiteRadar")}</h3>
      <p>{t("Matched public pages in our catalog. No search-provider key. This is not a Google ranking or proof that two businesses compete.","صفحات عامة مطابقة من فهرسنا، بدون مفتاح مزوّد. النتيجة مش ترتيب Google، وما بتثبت إن النشاطين منافسين تجاريًا.")}</p>
    </div></div>
    <p>{t("Catalog coverage","تغطية الفهرس")}: <bdi>{state.pages}</bdi> {t("pages across","صفحة من")} <bdi>{state.domains}</bdi> {t("other sites","مواقع ثانية")}.
      {" "}{state.querySource==="page_title" && t("Compared using your audited page title.","المقارنة من عنوان الصفحة المفحوصة.")}</p>
    {state.status==="limited_coverage" && <p className="muted">{t("Small catalog. Treat these matches as leads, not a market-wide list.","الفهرس لسه صغير. اعتبرها اقتراحات للمراجعة، مش قائمة بكل السوق.")}</p>}
    {state.results.length ? <ul>{state.results.slice(0,12).map(row=><li key={row.domain} className="audit-evidence-stat">
      <strong><bdi>{row.domain}</bdi></strong>{" · "}
      {validLink(row.url) ? <a href={row.url} target="_blank" rel="noopener noreferrer"><bdi>{row.title}</bdi></a> : <bdi>{row.title}</bdi>}
      <p>{t("Indexed on","تاريخ الفهرسة")}: <bdi>{row.checkedAt.slice(0,10)}</bdi></p>
      <ul>{row.signals.slice(0,4).map(signal=><li key={signal.query}>
        <bdi>{signal.query}</bdi> · {t("Matched terms","الكلمات المطابقة")}: <bdi>{signal.terms.join(", ")}</bdi>
      </li>)}</ul>
    </li>)}</ul> : <p className="muted">{state.status==="catalog_empty" ? t("The catalog has no recent pages yet.","الفهرس لسه ما فيه صفحات حديثة.")
      : state.status==="no_query_signals" ? t("Save keywords in Scan settings to compare this site.","احفظ كلمات من إعدادات الفحص حتى نقارن الموقع.")
      : t("No pages in the current catalog matched. This does not mean you have no competitors.","ما في مطابقة بالفهرس الحالي، مش معناته إنك بلا منافسين.")}</p>}
  </section>;
}
