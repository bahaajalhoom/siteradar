import {PublicHeader,PublicFooter} from "@/components/public-shell";
import {VisualCompare} from "@/components/visual-compare";
import {publicMetadata} from "@/lib/seo";
export const metadata=publicMetadata("Visual Comparison | SiteRadar","Compare screenshots privately and identify changed pixels using the same viewport.","/visual-compare");
export default function VisualComparePage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>Visual Comparison</h1><p>Find what moved or changed between two captures. This is an on-demand comparison, not scheduled monitoring.</p>
    <p dir="rtl" lang="ar">قارن صورتين للموقع بنفس الحجم. بنبيّن البكسلات اللي تغيّرت بدون رفع الصور أو جدولة مراقبة.</p></header>
    <VisualCompare/>
  </main><PublicFooter/></div>;
}
