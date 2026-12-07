import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { docs, docsGroups } from "@/lib/docs";
import { publicMetadata, breadcrumbSchema } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const article=docs.find(d=>d.slug===slug);
  return article ? publicMetadata(`${article.title} | SiteRadar Docs`, article.description, `/docs/${slug}`)
    : {title:"Article not found",robots:{index:false,follow:false}};
}
export function generateStaticParams() {
  return docs.map(({slug}) => ({slug}));
}
export default async function Article({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const index=docs.findIndex(guide=>guide.slug===slug);
  const current=docs[index];
  const group=docsGroups.find(item=>item.slugs.includes(slug));
  if (!current || !group) notFound();
  const adjacent=[docs[index-1],docs[index+1]];
  return (
    <div className="public-site">
      <PublicHeader active="docs" />
      <JsonLd data={breadcrumbSchema([{name:"Home",path:"/"},{name:"Documentation",path:"/docs"},{name:current.title,path:`/docs/${slug}`}])}/>
      <main className="public-container docs-layout" lang="en" dir="ltr">
        <aside className="docs-sidebar">
          <Link href="/docs/"><ArrowLeft size={16} aria-hidden="true" />All documentation</Link>
          <nav aria-label="Documentation topics">
            {docsGroups.map(item => <div className="docs-side-group" key={item.id}>
              <h2>{item.title}</h2>
              {docs.filter(guide=>item.slugs.includes(guide.slug)).map(guide=>
                <Link key={guide.slug} href={`/docs/${guide.slug}/`} aria-current={guide.slug===slug?"page":undefined}>
                  {guide.title}
                </Link>
              )}
            </div>)}
          </nav>
          <Link href="/app/" className="btn primary">Open workspace <ArrowRight size={16} aria-hidden="true" /></Link>
        </aside>
        <article className="docs-article">
          <Link className="docs-mobile-nav" href="/docs/"><ArrowLeft size={16} aria-hidden="true" />All documentation</Link>
          <header>
            <span className="public-eyebrow">DOCUMENTATION / {group.title}</span>
            <h1>{current.title}</h1>
            <p className="article-description">{current.description}</p>
          </header>
          <nav className="article-toc" aria-label="On this page">
            <strong>On this page</strong>
            {current.sections.map((section,i)=><a href={`#section-${i}`} key={section.title}>{section.title}</a>)}
          </nav>
          {current.sections.map((section,i)=><section id={`section-${i}`} key={section.title}>
            {current.slug === "changelog" && /^\d{4}-\d{2}-\d{2} · /.test(section.title)
              ? <>
                <time className="docs-release-date" dateTime={section.title.slice(0,10)}>{section.title.slice(0,10)}</time>
                <h2>{section.title.slice(13)}</h2>
              </>
              : <h2>{section.title}</h2>}
            <p>{section.body}</p>
            {section.link && <a className="text-link docs-section-link" href={section.link.href} download={section.link.download||undefined}>
              {section.link.label}<ArrowRight size={15} aria-hidden="true" />
            </a>}
          </section>)}
          <nav className="docs-reading-nav" aria-label="Previous and next guide">
            {adjacent.map((guide,i)=>guide && <Link key={guide.slug} className="docs-next" href={`/docs/${guide.slug}/`}>
              {i===0 && <ArrowLeft size={20} aria-hidden="true" />}
              <span>{i===0?"Previous guide":"Next guide"}<strong>{guide.title}</strong></span>
              {i===1 && <ArrowRight size={20} aria-hidden="true" />}
            </Link>)}
          </nav>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
