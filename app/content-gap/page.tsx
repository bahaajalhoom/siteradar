import { ToolInputGuide } from "@/components/tool-input-guide";
import {PublicHeader,PublicFooter} from "@/components/public-shell";
import {ContentGap} from "@/components/content-gap";
import {publicMetadata} from "@/lib/seo";
export const metadata=publicMetadata("Content Gap | SiteRadar","Compare your topic inventory to evidence you collected from competitors.","/content-gap");
export default function ContentGapPage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>Content Gap</h1><p>Compare your topic list with up to three competitors. See what appears in their supplied lists but not yours.</p>
    <p lang="ar" dir="rtl">قارن قائمة مواضيعك بمواضيع المنافسين اللي جمعتها. النتيجة تخص القوائم اللي ضفتها، مش كل صفحات المواقع.</p></header>
    <ContentGap/>
  <ToolInputGuide tool="gap" />
  </main><PublicFooter/></div>;
}
