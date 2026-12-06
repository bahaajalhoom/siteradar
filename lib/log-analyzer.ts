const bots = [
  ["Googlebot", /\bGooglebot(?:-[A-Za-z]+)?\b/i], ["Bingbot", /\b(?:bingbot|msnbot)\b/i],
  ["OAI-SearchBot", /\bOAI-SearchBot\b/i], ["GPTBot", /\bGPTBot\b/i], ["ChatGPT-User", /\bChatGPT-User\b/i],
  ["ClaudeBot", /\bClaudeBot\b/i], ["Claude-SearchBot", /\bClaude-SearchBot\b/i],
  ["PerplexityBot", /\bPerplexityBot\b/i], ["Applebot", /\bApplebot\b/i],
] as const;
const maxRows = 50_000;
const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const timePattern = /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/;
const linePattern = /^[^\[]*\[([^\]]{1,60})\]\s+"([^"]{1,4000})"\s+([1-5]\d{2})\s+(?:\d+|-)\s+"(?:[^"\\]|\\.)*"\s+"((?:[^"\\]|\\.)*)"\s*$/;
function parseTime(value: string) {
  const m = value.match(timePattern);
  if (!m) return null;
  const [, dd, mon, yyyy, hh, mm, ss, sign, zh, zm] = m;
  const month = months.indexOf(mon);
  if (month < 0 || Number(hh)>23 || Number(mm)>59 || Number(ss)>59 || Number(zh)>23 || Number(zm)>59) return null;
  const date = new Date(Date.UTC(Number(yyyy),month,Number(dd),Number(hh),Number(mm),Number(ss)));
  if (date.getUTCDate() !== Number(dd) || date.getUTCMonth() !== month) return null;
  return date.getTime() - (sign === '-' ? -1 : 1) * (Number(zh)*60 + Number(zm))*60_000;
}
function cleanTarget(request: string) {
  const m=request.match(/^[A-Z]+ (\S+) HTTP\/\d+(?:\.\d+)?$/);
  if (!m) return null;
  const target=m[1];
  if (!target.startsWith("/") || target.startsWith("//") || /[\\\x00-\x1f\x7f]/.test(target)) return null;
  return target.split(/[?#]/,1)[0].slice(0,400);
}
type Counts = {requests:number; redirects:number; clientErrors:number; serverErrors:number};
const counts = (): Counts => ({requests:0,redirects:0,clientErrors:0,serverErrors:0});
function add(value: Counts, status: number) {
  value.requests++;
  if(status>=500) value.serverErrors++;
  else if(status>=400) value.clientErrors++;
  else if([301,302,303,307,308].includes(status)) value.redirects++;
}
export function analyzeCrawlerLogs(raw: string) {
  const byBot=new Map<string, Counts>(), byPath=new Map<string, Counts>();
  let parsed=0, skipped=0, processed=0, earliest:number|null=null, latest:number|null=null;
  const summary=counts();
  const lines=raw.split(/\r?\n/);
  let truncated=false;
  for(const line of lines){
    if(!line.trim())continue;
    if(processed>=maxRows){truncated=true;break;}
    processed++;
    const m=line.length<=8192?line.match(linePattern):null;
    const time=m?parseTime(m[1]):null, path=m?cleanTarget(m[2]):null;
    if(!m || time===null || path===null){skipped++;continue;}
    parsed++;
    earliest=earliest===null?time:Math.min(earliest,time);
    latest=latest===null?time:Math.max(latest,time);
    const bot=bots.find(([,pattern])=>pattern.test(m[4]))?.[0];
    if(!bot)continue;
    const status=Number(m[3]);
    const botCounter=byBot.get(bot)??counts();
    const pathCounter=byPath.get(path)??counts();
    add(botCounter,status);add(pathCounter,status);add(summary,status);
    byBot.set(bot,botCounter);byPath.set(path,pathCounter);
  }
  const sorted=(data:Map<string,Counts>)=>[...data.entries()].sort(([ak,a],[bk,b])=>b.requests-a.requests||ak.localeCompare(bk));
  const errorPaths=[...byPath.entries()].filter(([,n])=>n.clientErrors+n.serverErrors>0)
    .sort(([ak,a],[bk,b])=>b.serverErrors+b.clientErrors-a.serverErrors-a.clientErrors||ak.localeCompare(bk))
    .slice(0,30).map(([path,data])=>({path,...data}));
  return {processed,parsed,skipped,truncated,summary,earliest:earliest===null?null:new Date(earliest).toISOString(),
    latest:latest===null?null:new Date(latest).toISOString(), crawlers:sorted(byBot).map(([name,data])=>({name,...data})), errorPaths};
}
