import { LanguageSwitch, UiText } from '@/components/ui-language';
import Link from "next/link";
import { ArrowUpRight, Scan } from "@phosphor-icons/react/dist/ssr";
import {currentUser} from '@/server/auth';
import {PublicAccount} from './public-account';
export async function PublicHeader({ active }: { active?: string }) {
  const user=await currentUser();
  return (
    <header className="public-header">
      <Link href="/" className="public-brand" dir="ltr">
        <Scan size={30} weight="bold" />
        SiteRadar<span>.</span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/#how-it-works"><UiText text={"How it works"} /></Link>
        <Link
          href="/pricing"
          aria-current={active === "pricing" ? "page" : undefined}
        >
          <UiText text={"Pricing"} />
        </Link>
        <Link
          href="/docs"
          aria-current={active === "docs" ? "page" : undefined}
        >
          <UiText text={"Docs"} />
        </Link>
        <Link href="/about" aria-current={active==='about'?'page':undefined}><UiText text={"About"} /></Link>
      </nav>
      <div className="public-header-actions">
        <PublicAccount initialUser={user}/>
        <LanguageSwitch />
      </div>
    </header>
  );
}
export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div>
        <Link href="/" className="public-brand">
          <Scan size={23} />
          SiteRadar.
        </Link>
        <p>See clearly. Improve deliberately.</p>
        <p>Founded and developed by <Link href="/about/ahmadjalhoom">engineer AhmadJalhoom</Link>.</p>
      </div>
      <nav aria-label="Footer navigation">
        <Link href="/pricing"><UiText text={"Pricing"} /></Link>
        <Link href="/docs"><UiText text={"Documentation"} /></Link>
        <Link href="/website-audit/">Website audit guide</Link>
        <Link href="/mcp/">Connect MCP</Link>
        <Link href="/content-editor/">Content editor</Link>
        <Link href="/log-analyzer/">Crawler log analyzer</Link>
        <Link href="/browser-extension/">Chrome extension</Link>
        <Link href="/content-gap/">Content gap</Link>
        <Link href="/security-check/">Header security review</Link>
        <Link href="/seo-experiment/">SEO experiment</Link>
        <Link href="/custom-audit-rules/">Custom audit rules</Link>
        <Link href="/ecommerce-seo/">Product markup review</Link>
        <Link href="/traffic-forecast/">Traffic forecast</Link>
        <Link href="/local-rank-grid/">Local rank grid</Link>
        <Link href="/local-seo/">Local listing review</Link>
        <Link href="/topic-coverage/">Topic coverage</Link>
        <Link href="/visual-compare/">Visual comparison</Link>
        <Link href="/html-seo-repair/">HTML repair preview</Link>
        <Link href="/report-api/">Report API</Link>
        <Link prefetch={false} href="/demo">Example report</Link>
        <Link prefetch={false} href="/app"><UiText text={"Your workspace"} /></Link>
        <Link href="/about"><UiText text={"About SiteRadar"} /></Link>
      </nav>
      <span>© {new Date().getFullYear()} SiteRadar</span>
    </footer>
  );
}
