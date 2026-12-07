"use client";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { useUiLanguage } from "@/components/ui-language";
import { docs, docsGroups, type Guide } from "@/lib/docs";
import { arabicGuide } from "@/lib/docs-ar";

export function DocsArticle({slug}:{slug:string}) {
  const {language}=useUiLanguage();
  const t=(en:string,ar:string)=>language==="ar"?ar:en;
  const localized=(guide:Guide)=>language==="ar"?arabicGuide(guide):guide;
  const index=docs.findIndex(guide=>guide.slug===slug);
  const group=docsGroups.find(item=>item.slugs.includes(slug));
  if (index<0 || !group) return null;
  const current=localized(docs[index]);
  const adjacent=[docs[index-1],docs[index+1]];
  return (
      <main className="public-container docs-layout" lang={language} dir={language==="ar"?"rtl":"ltr"}>
        <aside className="docs-sidebar">
          <Link href="/docs/"><ArrowLeft className="docs-direction" size={16} aria-hidden="true" />{t("All documentation","كل الأدلة")}</Link>
          <nav aria-label={t("Documentation topics","موضوعات التوثيق")}>
            {docsGroups.map(item => <div className="docs-side-group" key={item.id}>
              <h2>{t(item.title,item.ar)}</h2>
              {docs.filter(guide=>item.slugs.includes(guide.slug)).map(guide=>
                <Link key={guide.slug} href={`/docs/${guide.slug}/`} aria-current={guide.slug===slug?"page":undefined}>
                  {localized(guide).title}
                </Link>
              )}
            </div>)}
          </nav>
          <Link href="/app/" className="btn primary">{t("Open workspace","افتح مساحة العمل")} <ArrowRight className="docs-direction" size={16} aria-hidden="true" /></Link>
        </aside>
        <article className="docs-article">
          <Link className="docs-mobile-nav" href="/docs/"><ArrowLeft className="docs-direction" size={16} aria-hidden="true" />{t("All documentation","كل الأدلة")}</Link>
          <header>
            <span className="public-eyebrow">{t("DOCUMENTATION","التوثيق")} / {t(group.title,group.ar)}</span>
            <h1>{current.title}</h1>
            <p className="article-description">{current.description}</p>
          </header>
          <nav className="article-toc" aria-label={t("On this page","في هذه الصفحة")}>
            <strong>{t("On this page","في هذه الصفحة")}</strong>
            {current.sections.map((section,i)=><a href={`#section-${i}`} key={section.title}>{section.title}</a>)}
          </nav>
          {current.sections.map((section,i)=><section id={`section-${i}`} key={section.title}>
            {current.slug === "changelog" && /^\d{4}-\d{2}-\d{2} · /.test(section.title)
              ? <>
                <time dir="ltr" className="docs-release-date" dateTime={section.title.slice(0,10)}>{section.title.slice(0,10)}</time>
                <h2>{section.title.slice(13)}</h2>
              </>
              : <h2>{section.title}</h2>}
            <p>{section.body}</p>
            {section.link && <a className="text-link docs-section-link" href={section.link.href} download={section.link.download||undefined}>
              {section.link.label}<ArrowRight className="docs-direction" size={15} aria-hidden="true" />
            </a>}
          </section>)}
          <nav className="docs-reading-nav" aria-label={t("Previous and next guide","الدليل السابق والتالي")}>
            {adjacent.map((guide,i)=>guide && <Link key={guide.slug} className="docs-next" href={`/docs/${guide.slug}/`}>
              {i===0 && <ArrowLeft className="docs-direction" size={20} aria-hidden="true" />}
              <span>{i===0?t("Previous guide","الدليل السابق"):t("Next guide","الدليل التالي")}<strong>{localized(guide).title}</strong></span>
              {i===1 && <ArrowRight className="docs-direction" size={20} aria-hidden="true" />}
            </Link>)}
          </nav>
        </article>
      </main>
  );
}
