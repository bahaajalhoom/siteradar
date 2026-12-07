import { showAiVisibility } from "@/lib/release-flags";
import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { publicMetadata } from '@/lib/seo';

const endpoint = "https://api-siteradar.apps.taqat.academy/mcp";
export const metadata = publicMetadata(
  'Connect to SiteRadar Remote MCP | SiteRadar',
  'Connect SiteRadar to ChatGPT, Codex, Claude or supported Gemini surfaces. Sign in to read projects, create a project, and run an authorized website audit.',
  '/mcp',
);

export default function McpPage() {
  return (
    <div className="public-site">
      <PublicHeader />
      <main className="public-container about-page">
        <header className="public-page-title">
          <h1>SiteRadar Remote MCP</h1>
          <p>Use this URL in your MCP client, not this documentation page. Authentication opens SiteRadar in your browser.</p>
          <p style={{overflowWrap:'anywhere'}}><code>{endpoint}</code></p>
        </header>
        <article className="founder-bio">
          <h2>Connect your app</h2>
          <ul>
            <li><strong>ChatGPT Plugins:</strong> Add a custom plugin using Server URL, choose OAuth, and sign in when prompted. If client registration is offered, choose dynamic registration.</li>
            <li><strong>Codex:</strong> Settings → MCP servers → Add → Streamable HTTP. Save the URL, then choose Authenticate.</li>
            <li><strong>Claude:</strong> Add a custom remote connector in Connectors and follow its OAuth sign-in.</li>
            <li><strong>Gemini:</strong> Use a supported custom-app connection or Gemini CLI. Availability varies by surface. Custom app registration has not been tested end-to-end on a real Gemini account.</li>
          </ul>
          <p>ChatGPT plugin connection has been tested. The server accepts the documented OAuth callback types for the clients above; individual accounts and clients can have additional requirements.</p>
          <p>If you do not have a SiteRadar account, <Link href="/sign-up/">create one</Link> first. No report key is needed for remote OAuth.</p>
          <h2>What the connection can do</h2>
          <p>List your projects and audits, create a project, and queue an audit only when you authorize scanning the website. It cannot edit your site, delete projects, or publish changes.</p>
          <p>Try: “List my SiteRadar projects.”</p>
          {showAiVisibility && <details>
            <summary>Optional local-only Google AI Mode check</summary>
            <p>This is a separate local script. It reads project summaries with a report key and can run a real Google AI Mode citation check if you configure your own SerpApi key. Provider credits may apply.</p>
            <p><a className="btn" href="/downloads/siteradar-mcp.mjs" download>Download local MCP script</a></p>
            <pre><code>{`[mcp_servers.siteradar_local]
command = "node"
args = ["/full/path/siteradar-mcp.mjs"]

[mcp_servers.siteradar_local.env]
SITERADAR_REPORT_KEY = "your-read-only-report-key"`}</code></pre>
            <p>Get the key from Client report access in your project, keep it private, and add <code>SITERADAR_SERPAPI_KEY</code> only if you want the optional check. Save observed citations in the <Link href="/ai-visibility/">AI Visibility Tracker</Link>.</p>
          </details>}
          <section lang="ar" dir="rtl">
            <h2>كيف أربطه؟</h2>
            <p>انسخ رابط السيرفر فوق إلى تطبيقك واختَر OAuth. سجّل دخولك بحساب SiteRadar. ما بتحتاج مفتاح. الربط بيسمح بقراءة التقارير وإنشاء مشروع وتشغيل فحص بطلب منك، وما بنشر أو بحذف شي.</p>
          </section>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
