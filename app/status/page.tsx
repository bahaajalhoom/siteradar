import type { Metadata } from "next";
import Link from "next/link";
import { Scan } from "@phosphor-icons/react/dist/ssr";
import { LanguageSwitch, UiText } from "@/components/ui-language";
import { publicMetadata } from "@/lib/seo";
import { ServiceStatus } from "./service-status";
import styles from "./status.module.css";

export const metadata:Metadata={
  ...publicMetadata("SiteRadar Service Status","Check whether the SiteRadar API responds from your browser right now.","/status"),
  alternates:{canonical:null},
  robots:{index:false,follow:true},
};

export default function StatusPage() {
  return <div className="public-site">
    <header className="public-header">
      <Link href="/" className="public-brand" dir="ltr"><Scan size={28} weight="bold"/>SiteRadar<span>.</span></Link>
      <div className="public-header-actions"><LanguageSwitch/></div>
    </header>
    <ServiceStatus/>
    <footer className={styles.footer}><Link href="/docs/"><UiText text="Documentation"/></Link></footer>
  </div>;
}
