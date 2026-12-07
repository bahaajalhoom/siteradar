export const batchLimits={urls:100,perWeek:20,characters:40000};
export type BatchResult = {ok:false;reason:"site"|"date"|"limit"|"urls";row?:number}
  | {ok:true;groups:{on:string;urls:string[]}[];duplicates:number;total:number};

export function planContentBatch(website:string, list:string, starts:string, perWeek:number, maxChanges:number):BatchResult {
  const parse=(value:string)=>{
    if(!URL.canParse(value)) return null;
    const url=new URL(value);
    if(url.protocol!=="https:"||url.username||url.password||url.hash) return null;
    return url;
  };
  const site=parse(website.trim());
  if(!site) return {ok:false,reason:"site"};
  const at=new Date(starts+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(starts)||!Number.isFinite(at.getTime())||at.toISOString().slice(0,10)!==starts)
    return {ok:false,reason:"date"};
  if(!Number.isInteger(perWeek)||perWeek<1||perWeek>batchLimits.perWeek||
      !Number.isInteger(maxChanges)||maxChanges<1||maxChanges>batchLimits.urls)
    return {ok:false,reason:"limit"};
  const seen=new Set<string>();
  let duplicates=0;
  if(list.length>batchLimits.characters) return {ok:false,reason:"limit"};
  const lines=list.split(/\r?\n/);
  for(let i=0;i<lines.length;i++) {
    const value=lines[i].trim();
    if(!value) continue;
    const url=parse(value);
    if(!url||url.origin!==site.origin||url.search||url.href.length>2048) return {ok:false,reason:"urls",row:i+1};
    if(seen.has(url.href)) duplicates++;
    else seen.add(url.href);
    if(seen.size>maxChanges) return {ok:false,reason:"limit"};
  }
  if(!seen.size) return {ok:false,reason:"urls"};
  const urls=[...seen];
  if(urls.join("\n").length>batchLimits.characters) return {ok:false,reason:"limit"};
  const groups: {on:string;urls:string[]}[]=[];
  const week=604800000;
  for(let offset=0;offset<urls.length;offset+=perWeek) {
    const on=new Date(at.getTime()+groups.length*week).toISOString().split("T")[0];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(on)) return {ok:false,reason:"date"};
    groups.push({on,urls:urls.slice(offset,offset+perWeek)});
  }
  return {ok:true,groups,duplicates,total:urls.length};
}
