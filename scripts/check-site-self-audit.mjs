import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { load } from "cheerio";

const root=resolve(process.argv[2]??".firebase/export");
const get=route=>load(readFileSync(join(root,route,"index.html"),"utf8"));
const hasNoindex=$=>/\bnoindex\b/i.test($('head meta[name="robots"]').attr("content")??"");
for(const route of ["status","client-report","demo","demo/performance","demo/keywords","sign-in","sign-up"]) {
  assert(hasNoindex(get(route)),route+" must remain excluded from indexing");
}
for(const route of ["status","client-report","demo","demo/performance","demo/keywords"]) {
  assert.equal(get(route)('head link[rel="canonical"]').length,0,route+" is not a duplicate of the public homepage");
}
const client=get("client-report");
assert.equal(client("main h1").text().trim(),"Open a client report");
assert.equal(client('form input[type="password"]').length,1);
const headings=get("demo/performance")("main h1,main h2,main h3").toArray().map(el=>el.name);
assert.deepEqual(headings.slice(0,2),["h1","h2"]);
const pricing=get("pricing");
const names=pricing('script[type="application/ld+json"]').toArray().flatMap(el=>JSON.parse(pricing(el).text())["@graph"]??[])
  .filter(item=>item["@type"]==="WebPage").map(item=>item.name);
assert.deepEqual(names,[pricing("main h1").text().trim()]);
const landing=get("");
for(const [query,answer] of [["install anything","install anything"],["better search rankings","better search rankings"]]) {
 const pair=landing("details").filter((_,el)=>landing(el).find("summary").text().includes(query)).first();
 assert(pair.find("p").text().includes(answer));
}
const guide=get("website-audit");
assert.match(guide("h2").filter((_,el)=>guide(el).text().startsWith("What does Audit")).next("p").text(),/^Audit v2 measures/);
function* demoRoutes(dir,route) {
 for(const entry of readdirSync(dir)){
  const path=join(dir,entry);
  if(statSync(path).isDirectory()) yield* demoRoutes(path,route+"/"+entry);
  if(entry==="index.html") yield route;
 }
}
for(const route of demoRoutes(join(root,"demo"),"demo")) assert(hasNoindex(get(route)),route+" example must be noindex");
console.log("Self-audit checks passed: private examples excluded, clean canonicals, heading levels, pricing name and direct answers.");
