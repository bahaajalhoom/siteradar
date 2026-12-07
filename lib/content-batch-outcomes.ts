type Counts={clicks:number;impressions:number};
export const outcomeInputLimit=180_000;
const days=86_400_000;
function instant(input:string) {
  const n=Date.parse(input+"T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(input)&&Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===input?n:NaN;
}
function cells(line:string):string[] {
  const fields:string[]=[];
  let i=0;
  while(fields.length<3) {
    while(i<line.length&&(line[i]===" "||line[i]==="\t")) i++;
    let value="";
    if(line[i]==='"') {
      const parts:string[]=[];
      i++;
      let start=i, closed=false;
      while(i<line.length) {
        if(line[i++]!=='"') continue;
        parts.push(line.slice(start,i-1));
        if(line[i]!=='"') {closed=true;break;}
        parts.push('"');
        start=++i;
      }
      if(!closed) return [];
      value=parts.join("");
      while(i<line.length&&(line[i]===" "||line[i]==="\t")) i++;
      if(i<line.length&&line[i]!==",") return [];
    } else {
      const start=i;
      while(i<line.length&&line[i]!==",") {if(line[i]==='"') return [];i++;}
      value=line.slice(start,i);
    }
    fields.push(value.trim());
    if(i===line.length) return fields;
    i++;
  }
  return [];
}
function parseRows(csv:string, targets:Set<string>) {
  const known=new Map<string,Counts|null>();
  let outside=0,invalid=0,duplicates=0;
  if(csv.length>outcomeInputLimit) return null;
  const rows=csv.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  const header=cells(rows.shift()??"").map(v=>v.toLowerCase());
  if(!header||header.length!==3||new Set(header).size!==3) return null;
  const urlIndex=header.findIndex(v=>v==="url"||v==="page"||v==="top pages");
  const clickIndex=header.indexOf("clicks"), impressionIndex=header.indexOf("impressions");
  if(urlIndex<0||clickIndex<0||impressionIndex<0) return null;
  for(const line of rows) {
    if(!line.trim()) continue;
    const fields=cells(line);
    if(fields.length!==3||!URL.canParse(fields[urlIndex])) {invalid++;continue;}
    const url=new URL(fields[urlIndex]);
    if(!targets.has(url.href)) {outside++;continue;}
    if(known.has(url.href)) {known.set(url.href,null);duplicates++;continue;}
    const c=fields[clickIndex],i=fields[impressionIndex];
    const clicks=Number(c),impressions=Number(i);
    if(!/^\d+$/.test(c)||!/^\d+$/.test(i)||!Number.isSafeInteger(clicks)||!Number.isSafeInteger(impressions)||
      impressions<clicks||impressions>1_000_000_000) {known.set(url.href,null);invalid++;continue;}
    known.set(url.href,{clicks,impressions});
  }
  return {known,outside,invalid,duplicates};
}
export function compareBatchOutcomes(urls:string[], windows:[string,string,string,string], before:string, after:string) {
  const [a,b,c,d]=windows.map(instant);
  if(![a,b,c,d].every(Number.isFinite)||b<a||d<c||c<=b||d-c!==b-a) return {ok:false,reason:"window"} as const;
  const targets=new Set(urls);
  const left=parseRows(before,targets),right=parseRows(after,targets);
  if(!left||!right) return {ok:false,reason:"csv"} as const;
  const pairs=[];
  const notMeasured=[];
  const prior:Counts={clicks:0,impressions:0},latest:Counts={clicks:0,impressions:0};
  for(const url of targets) {
    const previous=left.known.get(url),current=right.known.get(url);
    if(!previous||!current) {notMeasured.push(url);continue;}
    pairs.push({url,previous,current,clickChange:current.clicks-previous.clicks});
    prior.clicks+=previous.clicks;prior.impressions+=previous.impressions;
    latest.clicks+=current.clicks;latest.impressions+=current.impressions;
  }
  const issues=(o:typeof left)=>({outside:o.outside,invalid:o.invalid,duplicates:o.duplicates});
  return {ok:true,days:(b-a)/days+1,pairs,notMeasured,windows,prior,latest,input:"manual_search_console_page_csv",
    issues:{before:issues(left),after:issues(right)}} as const;
}
