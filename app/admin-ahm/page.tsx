import type { Metadata } from 'next';
import { AdminOverview } from '@/components/admin-overview';

export const metadata: Metadata = {
  title: 'Administration | SiteRadar',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function AdminPage() {
  return <AdminOverview />;
}
