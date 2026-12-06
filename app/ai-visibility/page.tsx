import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { VisibilityTracker } from '@/components/visibility-tracker';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata('AI Visibility Tracker | SiteRadar',
  'Track captured answers, brand mentions, and citation gaps by AI engine. Analyze evidence instead of estimating visibility from a SEO score.',
  '/ai-visibility');

export default function AiVisibilityPage() {
  return (
    <div className="public-site">
      <PublicHeader />
      <main className="public-container about-page">
        <header className="public-page-title">
          <h1>AI Visibility Tracker</h1>
          <p>Compare citations and brand mentions across answers you captured. Import a Google AI Mode check from <Link href="/mcp/">SiteRadar MCP</Link> or add evidence manually from another engine.</p>
          <p lang="ar" dir="rtl">أضف إجابات واستشهادات فعلية، وقارن ظهور موقعك وذكر علامتك بكل محرك. هذه الصفحة لا ترسل استعلامات تلقائيًا.</p>
        </header>
        <VisibilityTracker />
      </main>
      <PublicFooter />
    </div>
  );
}
