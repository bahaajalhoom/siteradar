import type { MetadataRoute } from 'next';
import { docs } from '@/lib/docs';
import { canonicalPageUrl, configuredSiteUrl } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  if (!configuredSiteUrl().public) return [];
  const paths = ['/', '/website-audit', '/pricing', '/about', '/about/ahmadjalhoom', '/docs',
    ...docs.map(doc => `/docs/${doc.slug}`)];
  return paths.map(path => ({ url: canonicalPageUrl(path) }));
}
