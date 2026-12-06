import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { ContentEditor } from '@/components/content-editor';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'SEO Content Editor | SiteRadar',
  'Review draft titles, descriptions, headings and sentence length privately in your browser. No account required.',
  '/content-editor',
);

export default function SeoContentEditorPage() {
  return <div className="public-site"><PublicHeader /><ContentEditor /><PublicFooter /></div>;
}
