import { PublicHeader, PublicFooter } from "@/components/public-shell";
import { DocsBrowser } from "@/components/docs-browser";
import {publicMetadata, siteEntities} from '@/lib/seo';
import {absoluteUrl} from '@/lib/site';
import {JsonLd} from '@/components/json-ld';
import {docs} from '@/lib/docs';
export const metadata = publicMetadata('Documentation | SiteRadar','Learn to run and understand SiteRadar audits, compare search results, use content and testing tools, and connect MCP or the Report API.','/docs');
export default function Docs() {
  const entities=siteEntities();
  return (
    <div className="public-site">
      <PublicHeader active="docs" />
      <JsonLd data={{
        ...entities,
        '@graph': [
          ...entities['@graph'],
          {
            '@type': 'CollectionPage',
            '@id': absoluteUrl('/docs/#webpage'),
            name: 'Documentation | SiteRadar',
            url: absoluteUrl('/docs/'),
            isPartOf: {'@id': absoluteUrl('/#website')},
            about: {'@id': absoluteUrl('/#application')},
            inLanguage: 'en',
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: docs.map((doc, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: doc.title,
                url: absoluteUrl(`/docs/${doc.slug}/`),
              })),
            },
          },
        ],
      }} />
      <main className="public-container docs-home">
        <DocsBrowser />
      </main>
      <PublicFooter />
    </div>
  );
}
