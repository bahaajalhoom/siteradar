import { ToolInputGuide } from "@/components/tool-input-guide";
import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { LogAnalyzer } from "@/components/log-analyzer";
import { publicMetadata } from "@/lib/seo";

export const metadata=publicMetadata("Crawler Log Analyzer | SiteRadar","Analyze Apache and Nginx crawler log requests and errors privately in your browser.","/log-analyzer");

export default function LogAnalyzerPage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>Crawler Log Analyzer</h1><p>Find crawler requests, redirects and failing paths in your own web server logs.</p><p lang="ar" dir="rtl">شوف طلبات الزواحف وأخطاء الصفحات من ملف سجلات موقعك، بدون رفعه.</p></header>
    <LogAnalyzer/>
  <ToolInputGuide tool="logs" />
  </main><PublicFooter/></div>;
}
