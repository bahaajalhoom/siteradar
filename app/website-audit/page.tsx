import { showAiVisibility } from "@/lib/release-flags";
import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { JsonLd } from '@/components/json-ld';
import { breadcrumbSchema, publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'Website Audit Guide: SEO, AEO, GEO & AI Readiness | SiteRadar',
  'Learn what SiteRadar measures, what the evidence looks like, and how to verify technical SEO and AI search readiness after making fixes.',
  '/website-audit',
);

export default function WebsiteAuditGuide() {
  return (
    <div className="public-site">
      <PublicHeader />
      <JsonLd data={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Website audit guide', path: '/website-audit' }])} />
      <main className="public-container about-page">
        <header className="public-page-title">
          <h1>How to audit a website with SiteRadar</h1>
          <p>SiteRadar is a free website audit tool for site owners and developers. It turns sampled pages into a report with evidence, recommended fixes and a record of what was not checked.</p>
          <p><Link href="#arabic" lang="ar">دليل فحص المواقع بالعربي</Link></p>
        </header>
        <article className="founder-bio">
          <h2>What does Audit v2 actually measure?</h2>
          <p>Audit v2 measures technical SEO, answer and content readiness, performance and accessibility in the pages it sampled. It does not measure whether a search engine indexed or ranked those pages.</p>
          <ul>
            <li><strong>Technical SEO:</strong> Crawl discovery, status codes, redirects, robots directives, sitemaps and canonicals. An audit finds signals that affect eligibility; it does not report Google’s indexing decision.</li>
            <li><strong>AEO (answer engine optimization):</strong> Whether pages give a clear, relevant answer near the question, rather than merely placing text under it.</li>
            <li><strong>GEO (generative engine optimization):</strong> Readiness signals such as clear entity descriptions and evidence that supports claims. Schema and crawler files alone do not prove AI citations.</li>
            <li><strong>AI readiness (AIO):</strong> How easily a system can interpret and verify page content.{showAiVisibility && " Observed AI citations appear separately, only when measured with a supported source."}</li>
            <li><strong>Performance and accessibility:</strong> Lighthouse lab measurements and automated accessibility checks. These are not a substitute for field data or manual accessibility testing.</li>
          </ul>
          <h2>Example: a page points its canonical at a redirect</h2>
          <p>Open the finding and compare the audited URL, its declared canonical, and the final destination. If the redirect is intentional, point the canonical, internal links and sitemap at the same final URL. Re-run the audit with the same scope and confirm the finding is gone; check indexing separately in Search Console.</p>
          <h2>How do I know the site improved?</h2>
          <p>You can tell whether the site improved by repeating the same scan after fixing a verified issue and checking the affected pages for new evidence. Compare the evidence, not just the score. Audit v2 shows a score change only when the two measurements are comparable.</p>
          <p><Link href="/docs/audit-v2/">Read the scoring methodology</Link> · <Link href="/docs/getting-started/">Run your first audit</Link> · <Link href="/about/ahmadjalhoom/">About the founder</Link></p>
          <section id="arabic" lang="ar" dir="rtl" aria-labelledby="arabic-title">
            <h2 id="arabic-title">ما هو SiteRadar وكيف تفحص موقعك؟</h2>
            <p>SiteRadar أداة مجانية لفحص المواقع، أسسها وطوّرها مهندس البرمجيات أحمد جلهوم (AhmadJalhoom). يفحص الموقع باستخدام عينة من صفحاته، ويعرض الأدلة والصفحات المتأثرة والتوصيات وما لم يستطع قياسه.</p>
            <p>يعالج التدقيق الفني SEO مشاكل الزحف والروابط الأساسية والفهرسة المحتملة. يفحص AEO وضوح الإجابة وقربها من السؤال، بينما يفحص GEO وAIO وضوح هوية الموقع، بنية المحتوى والأدلة التي تدعم الادعاءات. لا يعني ارتفاع الجاهزية أن Google فهرس الصفحة أو أن ChatGPT استشهد بها.</p>
            <p>ابدأ بموقع تملكه أو عندك إذن بفحصه. أصلح مشكلة مثبتة، ثم أعد الفحص بالإعدادات نفسها وقارن الأدلة. استخدم Search Console لمعرفة ما فهرسه Google فعليًا.</p>
          </section>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
