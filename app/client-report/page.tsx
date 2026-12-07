import type { Metadata } from "next";
import Link from "next/link";
import { ClientReportReader } from "@/components/client-report-access";
import { LanguageSwitch } from "@/components/ui-language";

export const metadata: Metadata = {
  title: "Client report | SiteRadar",
  alternates: { canonical: null },
  robots: { index: false, follow: false },
};

export default function ClientReportPage() {
  return (
    <div className="public-site">
      <header className="public-header">
        <Link href="/" className="public-brand" dir="ltr">SiteRadar<span>.</span></Link>
        <div className="public-header-actions"><LanguageSwitch /></div>
      </header>
      <main className="public-container pricing-page">
        <ClientReportReader />
      </main>
    </div>
  );
}
