import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { SeoExperimentAnalyzer } from "@/components/seo-experiment";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("SEO A/B Experiment Analyzer | SiteRadar",
  "Compare measured search CTR in equal before and after periods using real test and control counts.", "/seo-experiment");

export default function SeoExperimentPage() {
  return <div className="public-site"><PublicHeader /><main className="public-container about-page">
    <header className="public-page-title">
      <h1>SEO A/B Experiment Analyzer</h1>
      <p>Bring click and impression counts for your test and control pages. Compare observed CTR changes privately in this browser without splitting or altering live traffic.</p>
      <p lang="ar" dir="rtl">قارن تغيّر نسبة النقر بين صفحات غيّرتها وصفحات مشابهة ما تغيّرت، باستخدام بياناتك وبدون ما يتغيّر الموقع.</p>
    </header>
    <SeoExperimentAnalyzer />
  </main><PublicFooter /></div>;
}
