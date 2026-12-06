import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { LocalRankGridView } from '@/components/local-rank-grid';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  "Local Rank GeoGrid | SiteRadar",
  "Import your own pinned local search observations as CSV or TSV. Compare ranks by measured grid position without buying map data.",
  "/local-rank-grid",
);

export default function LocalRankGridPage() {
  return <div className="public-site">
    <PublicHeader />
    <main className="public-container about-page">
      <header className="public-page-title">
        <h1>Local Rank GeoGrid</h1>
        <p>See where a business ranked at the map points you actually measured. A missing point is never treated as a lost ranking.</p>
        <p lang="ar" dir="rtl">اعرض ترتيب نشاطك من نتائج جمعتها بنفسك. الخانة اللي ما انقاست بتظل غير مقاسة.</p>
      </header>
      <LocalRankGridView />
    </main>
    <PublicFooter />
  </div>;
}
