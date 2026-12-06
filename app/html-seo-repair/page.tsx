import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { HtmlSeoRepair } from '@/components/html-seo-repair';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'HTML SEO Patch Preview | SiteRadar',
  'Preview title and meta description changes on pasted HTML without running the code or publishing the page.',
  '/html-seo-repair',
);

export default function HtmlSeoRepairPage() {
  return <div className="public-site"><PublicHeader /><HtmlSeoRepair /><PublicFooter /></div>;
}
