import {PublicHeader,PublicFooter} from "@/components/public-shell";
import {TopicCoverage} from "@/components/topic-coverage";
import {publicMetadata} from "@/lib/seo";
export const metadata=publicMetadata("Topic Coverage | SiteRadar","Measure topic coverage in your editorial inventory using linked evidence. No invented authority score.","/topic-coverage");
export default function TopicCoveragePage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>Topic Coverage</h1><p>Review which topics you have covered and which need evidence or content.</p>
    <p dir="rtl" lang="ar">راجع تغطية مواضيعك بالأدلة اللي ضفتها، بدون درجة سلطة مخمّنة.</p></header>
    <TopicCoverage/>
  </main><PublicFooter/></div>;
}
