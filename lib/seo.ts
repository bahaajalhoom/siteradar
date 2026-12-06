import type {Metadata} from 'next';
import {absoluteUrl,canonicalPageUrl,configuredSiteUrl,founder,site} from './site';
export function publicMetadata(title:string,description:string,path:string):Metadata{
  return {title,description,alternates:{canonical:canonicalPageUrl(path)},authors:[{name:founder.name,url:canonicalPageUrl(founder.path)}],creator:founder.name,openGraph:{title,description,url:canonicalPageUrl(path),siteName:site.name,type:'website',locale:'en_US',images:[{url:absoluteUrl('/opengraph-image'),width:1200,height:630,alt:'SiteRadar — website audit intelligence by AhmadJalhoom'}]},twitter:{card:'summary_large_image',title,description,images:[absoluteUrl('/opengraph-image')]},robots:{index:configuredSiteUrl().public,follow:true}};
}
export function siteEntities(){
  const origin=canonicalPageUrl('/');const personId=canonicalPageUrl(founder.path+'#person'),orgId=absoluteUrl('/#organization'),appId=absoluteUrl('/#application');
  return {'@context':'https://schema.org','@graph':[
    {'@type':'Person','@id':personId,name:founder.name,alternateName:'Ahmad Jalhoom',jobTitle:founder.role,url:canonicalPageUrl(founder.path),sameAs:[founder.profileUrl],description:'AhmadJalhoom is the founder and developer of SiteRadar, a website auditing product for SEO, performance, accessibility and content readiness.',mainEntityOfPage:{'@id':canonicalPageUrl(founder.path+'#profile')}},
    {'@type':'Organization','@id':orgId,name:site.name,url:origin,founder:{'@id':personId},logo:absoluteUrl('/icon.svg')},
    {'@type':'WebSite','@id':absoluteUrl('/#website'),name:site.name,url:origin,publisher:{'@id':orgId},creator:{'@id':personId},inLanguage:['en','ar']},
    {'@type':'WebApplication','@id':appId,name:site.name,url:origin,description:site.description,applicationCategory:'DeveloperApplication',operatingSystem:'Any',browserRequirements:'Requires a web browser',creator:{'@id':personId},author:{'@id':personId},publisher:{'@id':orgId},offers:{'@type':'Offer',price:'0',priceCurrency:'USD',description:'Free with unlimited projects and scans.'}},
  ]};
}
export function breadcrumbSchema(items:{name:string;path:string}[]){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((item,index)=>({'@type':'ListItem',position:index+1,name:item.name,item:canonicalPageUrl(item.path)}))};}
export function serializeJsonLd(value:unknown){return JSON.stringify(value).replaceAll('<','\\u003c');}
