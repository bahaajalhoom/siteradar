import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { TrafficForecast } from "@/components/traffic-forecast";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata("Traffic Forecast | SiteRadar",
  "Forecast daily or weekly organic clicks from your own Search Console data, with historical error checks in your browser.", "/traffic-forecast");

export default function TrafficForecastPage() {
  return <div className="public-site"><PublicHeader /><main className="public-container about-page">
    <header className="public-page-title">
      <h1>Traffic Forecast</h1>
      <p>Estimate future organic clicks from your actual dated counts. Your data stays in this tab. The forecast does not guarantee future traffic.</p>
      <p lang="ar" dir="rtl">توقّع النقرات من بياناتك الفعلية، بدون رفع الملف. القراءة تقديرية وليست ضمانًا للزيارات.</p>
    </header>
    <TrafficForecast />
  </main><PublicFooter /></div>;
}
