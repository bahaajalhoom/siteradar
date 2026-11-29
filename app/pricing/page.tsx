import { UiText } from '@/components/ui-language';
import { Info, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { PublicHeader, PublicFooter } from "@/components/public-shell";
import {publicMetadata, siteEntities} from '@/lib/seo';
import {absoluteUrl} from '@/lib/site';
import {JsonLd} from '@/components/json-ld';
import {currentUser} from '@/server/auth';
import { PricingPlans } from '@/components/billing';
export const metadata = publicMetadata('Pricing | SiteRadar','SiteRadar is free with unlimited projects, scans, saved keywords and reports. No subscription or credit card required.','/pricing');
export default async function Pricing() {
  const user=await currentUser();
  const entities=siteEntities();
  return (
    <div className="public-site">
      <PublicHeader active="pricing" />
      <JsonLd data={{
        ...entities,
        '@graph': [
          ...entities['@graph'],
          {
            '@type': 'WebPage',
            '@id': absoluteUrl('/pricing/#webpage'),
            name: 'Pricing | SiteRadar',
            url: absoluteUrl('/pricing/'),
            isPartOf: {'@id': absoluteUrl('/#website')},
            about: {'@id': absoluteUrl('/#application')},
            inLanguage: 'en',
          },
        ],
      }} />
      <main className="public-container pricing-page">
        <div className="public-page-title">
          <span className="public-eyebrow"><UiText text="SITERADAR PRICING" /></span>
          <h1><UiText text="Free. Unlimited projects and audits." /></h1>
          <p><UiText text="Free. Unlimited projects and audits. No credit card." /></p>
        </div>
        <PricingPlans initialSignedIn={Boolean(user)} />
        <div className="pricing-note">
          <Info size={21} />
          <p><UiText text="Crawl time and resource safeguards apply on every plan. Optional search-data providers may charge separately." /></p>
        </div>
        <div className="pricing-faq">
          <span className="public-eyebrow"><UiText text="THE DETAILS, MADE SIMPLE" /></span>
          <h2><UiText text={"Good to know."} /></h2>
          <details>
            <summary><UiText text={"How does the Free plan work?"} /><CaretDown size={18} /></summary>
            <p>
              <UiText text="Free includes unlimited projects, scans, saved keywords and reports." />
            </p>
          </details>
          <details>
            <summary><UiText text="Are there usage limits?" /><CaretDown size={18} /></summary>
            <p><UiText text="The plan includes unlimited projects and scans. Each scan has its own time and page limits." /></p>
            <ul>
              <li><UiText text="Default crawl ceiling: 10,000 discoverable pages or 300 seconds per scan, whichever comes first." /></li>
              <li><UiText text="Default Lighthouse ceiling: 25 page measurements or 240 seconds per scan." /></li>
              <li><UiText text="Targeted scans accept up to 200 selected URLs per import." /></li>
            </ul>
            <p><UiText text="For a 5,000-page site, a scan may finish earlier if it reaches the time limit. The report shows the actual coverage." /></p>
          </details>
          <details>
            <summary><UiText text={"Do I need a search-provider account?"} /><CaretDown size={18} /></summary>
            <p>
              <UiText text="Live keyword rankings and search competitors use an optional search-data provider. Audits and reports work without it." />
            </p>
            <p><UiText text="The shared service checks up to four saved keywords per audit when available. A personal SerpApi key uses your own credits, with up to three results requests per keyword. Provider billing is separate." /></p>
            <p><a className="text-link" href="https://serpapi.com/pricing"><UiText text="Current SerpApi prices" /></a>
            </p>
          </details>

        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
