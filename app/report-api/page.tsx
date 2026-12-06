import Link from "next/link";
import {PublicHeader,PublicFooter} from "@/components/public-shell";
import {publicMetadata} from "@/lib/seo";

const endpoint="https://api-siteradar.apps.taqat.academy/api/pro/client-report";
export const metadata=publicMetadata("SiteRadar Report API | SiteRadar","Read shared project summaries with a scoped SiteRadar report key.","/report-api");
export default function ReportApiPage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>SiteRadar Report API</h1><p>Read the most recent completed audit summaries for one project with a scoped bearer key.</p>
    <p dir="rtl" lang="ar">واجهة قراءة ملخصات التقارير لمشروع واحد، بمفتاح قراءة قابل للإلغاء.</p></header>
    <article className="founder-bio">
      <h2>Make a read-only request</h2>
      <p><a download href="/downloads/siteradar-report-api.openapi.json">Download the OpenAPI schema</a></p>
      <ol><li>Open the project in <Link href="/app/">SiteRadar</Link>.</li><li>Under Client report access, create a report key. It expires after 30 days and can be revoked.</li>
      <li>Set the key privately in your local environment. Keep it out of URLs, chat, client-side bundles and source control.</li></ol>
      <pre><code>{`curl --fail-with-body \\\n  -H "Authorization: Bearer $SITERADAR_REPORT_KEY" \\\n  ${endpoint}`}</code></pre>
      <p>Returns the project name, origin and up to 12 completed audit summaries. A missing, revoked or expired key returns 401.</p>
      <p>This endpoint does not create audits. For authorized scans and projects use <Link href="/mcp/">SiteRadar MCP</Link>.</p>
    </article>
  </main><PublicFooter/></div>;
}
