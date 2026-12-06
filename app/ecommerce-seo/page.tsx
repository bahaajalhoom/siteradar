import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { EcommerceSeo } from '@/components/ecommerce-seo';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'Product JSON-LD Review | SiteRadar',
  'Review Product and Offer JSON-LD for price, currency and stock fields. Pasted source only, no account or upload.',
  '/ecommerce-seo',
);

export default function EcommerceSeoPage() {
  return <div className="public-site"><PublicHeader /><EcommerceSeo /><PublicFooter /></div>;
}
