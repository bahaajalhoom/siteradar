import type { MetadataRoute } from 'next';
import { configuredSiteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const config = configuredSiteUrl();
  if (!config.public) return { rules: { userAgent: '*', disallow: '/' } };
  const disallow = ['/app', '/api', '/admin-ahm'];
  // Keep crawler rules aligned: explicitly enabling search bots must not expose workspace routes.
  // Practice demo, login and client-report pages send noindex and must be crawlable to read it.
  return {
    rules: ['*', 'OAI-SearchBot'].map(userAgent => ({ userAgent, allow: '/', disallow })),
    sitemap: `${config.url}/sitemap.xml`,
  };
}
