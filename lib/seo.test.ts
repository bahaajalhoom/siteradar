import {describe,it,expect} from 'vitest';
import {canonicalPageUrl,configuredSiteUrl} from './site';
import {publicMetadata,serializeJsonLd,siteEntities} from './seo';
describe('indexing and founder identity',()=>{
 it('requires a real HTTPS domain before indexing is enabled',()=>{expect(configuredSiteUrl('').public).toBe(false);expect(configuredSiteUrl('https://siteradar.example').public).toBe(true);expect(()=>configuredSiteUrl('http://public.example')).toThrow();expect(()=>configuredSiteUrl('https://public.example/path')).toThrow();});
 it('connects the real founder to the application without inventing social profiles',()=>{const graph=siteEntities()['@graph'];const person=graph.find(n=>n['@type']==='Person');const app=graph.find(n=>n['@type']==='WebApplication');expect(person?.name).toBe('AhmadJalhoom');expect(app?.creator?.['@id']).toBe(person?.['@id']);expect(JSON.stringify(graph)).not.toContain('linkedin.com');expect(serializeJsonLd({text:'</script><script>'})).not.toContain('<');});
});

it('uses the same canonical page URLs as the live sitemap', () => {
  const about = canonicalPageUrl('/about');
  expect(new URL(about).pathname).toBe('/about/');
  expect(canonicalPageUrl('/about/')).toBe(about);
  expect(publicMetadata('About', 'About SiteRadar', '/about').alternates?.canonical).toBe(about);
  expect(new URL(canonicalPageUrl('/about/ahmadjalhoom#person')).hash).toBe('#person');
});
