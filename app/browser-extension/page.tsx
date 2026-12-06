import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { publicMetadata } from "@/lib/seo";

export const metadata=publicMetadata("SiteRadar Browser Extension | SiteRadar","Check the rendered page title, description, headings and canonical directly from your Chrome tab.","/browser-extension");
export default function BrowserExtensionPage(){
  return <div className="public-site"><PublicHeader/><main className="public-container about-page">
    <header className="public-page-title"><h1>SiteRadar Quick Page Check for Chrome</h1>
      <p>Inspect the current tab’s title, description, H1, canonical, robots meta tag and language. This preview reads a tab only after you ask. It doesn’t upload page contents, run a full crawl, or verify indexing.</p>
      <p><a className="btn" download href="/downloads/siteradar-chrome-extension.zip">Download extension ZIP</a></p></header>
    <article className="founder-bio"><h2>Install the test build</h2>
      <ol><li>Download and unzip the file.</li><li>In Chrome, open <code>chrome://extensions</code>, then enable Developer mode.</li>
        <li>Choose Load unpacked and pick the folder containing <code>manifest.json</code>.</li><li>Open a regular website tab, click the SiteRadar extension, then choose Check this page.</li></ol>
      <p>This is an unpacked test build. It is not listed in the Chrome Web Store.</p>
      <section lang="ar" dir="rtl"><h2>التركيب</h2><p>فك الضغط، وافتح صفحة الإضافات في Chrome، شغّل Developer mode، واختَر Load unpacked. الإضافة بتفحص الصفحة المفتوحة عند الطلب، وبتخلي النتائج على جهازك.</p></section>
    </article>
  </main><PublicFooter/></div>;
}
