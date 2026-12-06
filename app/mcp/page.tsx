import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'SiteRadar MCP for Codex | SiteRadar',
  'Connect Codex to SiteRadar project summaries with a read-only report key. Run an optional Google AI Mode citation check.',
  '/mcp',
);

export default function McpPage() {
  return (
    <div className="public-site">
      <PublicHeader />
      <main className="public-container about-page">
        <header className="public-page-title">
          <h1>SiteRadar MCP for Codex</h1>
          <p>Read saved project summaries in Codex. Optionally check whether a real Google AI Mode answer cites your domain.</p>
          <p><a className="btn" href="/downloads/siteradar-mcp.mjs" download>Download SiteRadar MCP</a></p>
        </header>
        <article className="founder-bio">
          <h2>Connect in Codex</h2>
          <ol>
            <li>Open your project in <Link href="/app/">SiteRadar</Link>. Under Client report access, create a read-only report key. It expires after 30 days and can be revoked.</li>
            <li>Download the script and keep it in a fixed folder. Requires Node.js 22+.</li>
            <li>Add the config below to Codex. Replace the path with the full path of your downloaded file. Keep your report key private in the MCP configuration; never send it in a chat or save it in a project repository.</li>
          </ol>
          <pre><code>{`[mcp_servers.siteradar]
command = "node"
args = ["/full/path/siteradar-mcp.mjs"]

[mcp_servers.siteradar.env]
SITERADAR_REPORT_KEY = "your-read-only-report-key"`}</code></pre>
          <p>Restart Codex, then ask: “Use SiteRadar to show my latest audit summary.” This connection is local (stdio), not a hosted MCP URL.</p>
          <h2>Check AI visibility</h2>
          <p>Add your own <code>SITERADAR_SERPAPI_KEY</code> under the same private environment configuration. Each check can use a credit. Ask: “Check Google AI Mode for siteradar.site with a specific query.” The response tells you if the domain was cited in that answer, lists evidence links, and distinguishes unavailable evidence from an answer that did not cite the domain.</p>
          <p>Save observations and compare citation gaps in the <Link href="/ai-visibility/">AI Visibility Tracker</Link>.</p>
          <p>SiteRadar does not infer citations from SEO scores. This tool does not check ChatGPT, Gemini, Claude, Perplexity, Grok, or Copilot.</p>
          <section lang="ar" dir="rtl">
            <h2>كيف أربطه؟</h2>
            <p>نزّل الملف واربطه في Codex. اعمل مفتاح قراءة من مشروعك في SiteRadar. خليه في إعداداتك الخاصة، لا تحطه بالشات.</p>
            <p>فحص الظهور اختياري: يبحث في Google AI Mode ويعرض الاستشهادات الفعلية لسؤال واحد، وبيحتاج مفتاح SerpApi.</p>
          </section>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
