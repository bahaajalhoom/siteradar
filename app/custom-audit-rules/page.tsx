import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { CustomAuditRules } from '@/components/custom-audit-rules';
import { publicMetadata } from '@/lib/seo';

export const metadata = publicMetadata(
  'Custom HTML Audit Rules | SiteRadar',
  'Check pasted HTML against your own tag and attribute rules, without executing scripts or uploading a page.',
  '/custom-audit-rules',
);

export default function CustomAuditRulesPage() {
  return <div className="public-site"><PublicHeader /><CustomAuditRules /><PublicFooter /></div>;
}
