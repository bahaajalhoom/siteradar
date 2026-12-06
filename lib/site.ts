export const founder={name:'AhmadJalhoom',role:'Software Engineer',path:'/about/ahmadjalhoom',profileUrl:'https://taqat.work/en/talents/2122'} as const;
export const site={name:'SiteRadar',description:'SiteRadar is a free website audit tool for technical SEO, Lighthouse performance, accessibility, and answer and AI search readiness. Find page-level evidence and prioritize fixes.'} as const;
export function configuredSiteUrl(raw=process.env.APP_BASE_URL){
  const url=new URL(raw||(process.env.NODE_ENV==='production'?'https://siteradar.site':'http://127.0.0.1:3000'));
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('APP_BASE_URL must be the website origin, for example https://your-domain.com.');
  const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
  if(!local&&url.protocol!=='https:')throw new Error('A public APP_BASE_URL must use HTTPS.');
  return {url:url.origin,public:!local};
}
export function absoluteUrl(path:string){return new URL(path,configuredSiteUrl().url).href;}

// Firebase Hosting redirects public page routes to a trailing slash.
export function canonicalPageUrl(path: string) {
  const url = new URL(path, configuredSiteUrl().url);
  url.pathname = url.pathname.replace(/\/+$/, '') + '/';
  return url.href;
}
