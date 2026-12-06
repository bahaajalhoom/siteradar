import Link from "next/link";
import {PublicHeader,PublicFooter} from "@/components/public-shell";
import {LocalSeo} from "@/components/local-seo";
import {publicMetadata} from "@/lib/seo";
export const metadata=publicMetadata("Local SEO Listing Review | SiteRadar","Compare real directory listings you supply for consistent business names, addresses and phone numbers.","/local-seo");
export default function LocalSeoPage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>Local SEO Listing Review</h1><p>Compare your official details with listings you have checked. This does not query Google Business Profile or certify listing accuracy.</p>
    <p lang="ar" dir="rtl">قارن الاسم والعنوان والرقم بالقوائم اللي بتضيفها. ما بنستعلم من Google ولا نعتبر الفرق مشكلة مؤكدة.</p>
    <p><Link href="/local-rank-grid/">Analyze local rank observations</Link></p></header>
    <LocalSeo/>
  </main><PublicFooter/></div>;
}
