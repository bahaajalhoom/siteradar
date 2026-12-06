import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";

export const metadata: Metadata = {
  title: 'Sample audit report | SiteRadar',
  description: 'Illustrative SiteRadar report. Not a measurement of a live website.',
  alternates: { canonical: null },
  robots: { index: false, follow: true },
};

export default function Demo() {
  return <Workspace demo />;
}
