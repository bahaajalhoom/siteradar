import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { SecurityHeadersCheck } from '@/components/security-headers-check';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'Passive HTTP Header Review | SiteRadar',
  'Review the security configuration visible in one pasted HTTP response. Browser-only, with no network scans or saved headers.',
  '/security-check',
);

export default function SecurityCheckPage() {
  return <div className="public-site">
    <PublicHeader />
    <main className="public-container about-page">
      <header className="public-page-title">
        <h1>Passive HTTP header review</h1>
        <p>Check security-related settings from a response you already have. This tool does not access any site, test vulnerabilities, or score your security.</p>
        <p lang="ar" dir="rtl">راجع إعدادات الأمان الظاهرة في ترويسات استجابة عندك. بدون فحص مباشر للموقع أو تقييم أمني شامل.</p>
      </header>
      <SecurityHeadersCheck />
    </main>
    <PublicFooter />
  </div>;
}
