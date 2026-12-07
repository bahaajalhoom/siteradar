"use client";
import Link from "next/link";
import { useState } from "react";
import { MagnifyingGlass, ArrowRight, BookOpen, X } from "@phosphor-icons/react";
import { arabicGuide, arabicGroupDescriptions } from "@/lib/docs-ar";
import { docs, docsGroups } from "@/lib/docs";
import { useUiLanguage } from "@/components/ui-language";

const searchAliases: Record<string, string> = {
  start:"فحص موقع مشروع تشغيل مشكلة",
  reports:"درجة تقييم تقرير تصليح أداء اخطاء سكور ادلة",
  search:"كلمات مفتاحية ترتيب منافسين روابط جوجل محلي",
  tools:"محتوى تجربة مقارنة تعديل توقع متجر",
  integrations:"حساب اتصال كوديكس كلود ربط اعدادات",
};
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[أإآ]/g,"ا").trim();

export function DocsBrowser() {
  const [q, setQ] = useState("");
  const [active, setActive] = useState<string>("all");
  const {language} = useUiLanguage();
  const t = (en:string, ar:string) => language === "ar" ? ar : en;
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const groups = docsGroups.filter(group => active === "all" || group.id === active).map(group => ({
    ...group,
    guides:docs.filter(guide => group.slugs.includes(guide.slug) && terms.every(term => {
      const ar=arabicGuide(guide);
      return normalize([group.title,group.ar,searchAliases[group.id],guide.title,guide.description,ar.title,ar.description,
        ...[...guide.sections,...ar.sections].flatMap(section=>[section.title,section.body])].join(" ")).includes(term);
    })).map(guide=>language==="ar"?arabicGuide(guide):guide),
  })).filter(group => group.guides.length);
  const count = groups.reduce((sum, group) => sum + group.guides.length, 0);

  return <>
    <header className="docs-hero">
      <span className="public-eyebrow">{t("SITERADAR DOCUMENTATION","توثيق SITERADAR")}</span>
      <h1>{t("SiteRadar Documentation","دليل SiteRadar")}</h1>
      <p>{t("Run your first audit, understand the results, and verify what you fix.","ابدأ أول فحص، افهم النتائج، وتأكد إن الإصلاح حلّ المشكلة.")}</p>
      <div className="docs-hero-actions">
        <Link className="btn primary" href="/docs/getting-started/">{t("Start with your first audit","ابدأ أول فحص")} <ArrowRight className="docs-direction" size={17} aria-hidden="true" /></Link>
        <Link className="btn outline" href="/docs/audit-v2/">{t("How scoring works","كيف بنحسب الدرجة")}</Link>
      </div>
    </header>
    <div className="docs-controls">
      <label className="docs-search">
        <MagnifyingGlass size={21} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={t("Try canonical, keywords, or MCP…","جرّب: منافسين، Lighthouse، أو MCP…")}
          aria-label={t("Search documentation","ابحث في الدليل")} />
      </label>
      <div className="docs-filters" role="group" aria-label={t("Filter by topic","فلترة حسب الموضوع")}>
        <button type="button" aria-pressed={active === "all"} onClick={()=>setActive("all")}>{t("All guides","كل الأدلة")}</button>
        {docsGroups.map(group => <button type="button" key={group.id} aria-pressed={active === group.id}
          onClick={()=>setActive(group.id)}>{t(group.title,group.ar)}</button>)}
      </div>
    </div>
    <div className="docs-results-meta" role="status">
      {t(`${count} ${count === 1 ? "guide" : "guides"}`,`عدد الأدلة: ${count}`)}
    </div>
    {groups.map(group => <section className="docs-group" key={group.id} aria-labelledby={`docs-${group.id}`}>
      <header><h2 id={`docs-${group.id}`}>{t(group.title,group.ar)}</h2><p>{t(group.description,arabicGroupDescriptions[group.id])}</p></header>
      <div className="docs-index" lang={language} dir={language==="ar"?"rtl":"ltr"}>
        {group.guides.map(guide => <Link key={guide.slug} href={`/docs/${guide.slug}/`}>
          <BookOpen size={23} aria-hidden="true" />
          <div><h3>{guide.title}</h3><p>{guide.description}</p></div>
          <ArrowRight className="docs-direction" size={18} aria-hidden="true" />
        </Link>)}
      </div>
    </section>)}
    {!count && <div className="docs-empty">
      <p>{t("No guides match this search. Try another term or clear the filters.","ما في أدلة مطابقة. جرّب كلمة ثانية أو امسح الفلاتر.")}</p>
      <button type="button" className="btn outline" onClick={()=>{setQ("");setActive("all");}}>
        <X size={16} aria-hidden="true" />{t("Reset search","امسح البحث")}
      </button>
    </div>}
  </>;
}
