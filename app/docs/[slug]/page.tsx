import { notFound } from "next/navigation";
import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { publicMetadata, breadcrumbSchema } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";


import { DocsArticle } from "@/components/docs-article";
import { docs } from "@/lib/docs";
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
  const current=docs.find(guide=>guide.slug===slug);
  if (!current) notFound();
  return <div className="public-site">
    <PublicHeader active="docs" />
    <JsonLd data={breadcrumbSchema([{name:"Home",path:"/"},{name:"Documentation",path:"/docs"},{name:current.title,path:`/docs/${slug}`}])}/>
    <DocsArticle slug={slug} />
    <PublicFooter />
  </div>;
}
