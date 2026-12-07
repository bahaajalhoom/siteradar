import { showAiVisibility } from "@/lib/release-flags";
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { VisibilityTracker } from '@/components/visibility-tracker';
import { publicMetadata } from '@/lib/seo';

export const metadata = showAiVisibility ? publicMetadata('AI Visibility Tracker | SiteRadar',
  'Track captured answers, brand mentions, and citation gaps by AI engine. Analyze evidence instead of estimating visibility from a SEO score.',
  '/ai-visibility') : { title: 'Page unavailable | SiteRadar', robots: { index:false, follow:false } };

export default function AiVisibilityPage() {
  if (!showAiVisibility) return <main className="public-container about-page"><h1>Page unavailable</h1><p><a href="/">Back to SiteRadar</a></p></main>;
  return (
    <div className="public-site">
      <PublicHeader />
      <main className="public-container about-page">
        <header className="public-page-title">
          <h1>AI Visibility Tracker</h1>
          <p>See which AI engines mentioned or cited your site in captured answers. Separately load a saved Audit v2 to see what needs work in SEO, GEO, AIO and AEO.</p>
          <p lang="ar" dir="rtl">شوف مين ذكر موقعك أو استشهد فيه فعلًا. درجات SEO وGEO وAIO وAEO موجودة بقسم منفصل، وما بتحدد لحالها إذا موقعك ظاهر.</p>
        </header>
        <nav aria-label="AI visibility report sections"><a href="#visibility-evidence">Observed AI visibility</a> · <a href="#audit-readiness">Saved audit readiness</a> · <a href="#add-visibility-evidence">Add an answer</a></nav>
        <VisibilityTracker />
      </main>
      <PublicFooter />
    </div>
  );
}
