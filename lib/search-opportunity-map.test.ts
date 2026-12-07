import { expect, it } from "vitest";
import { pairedSearchOpportunities, savedKeywordMap, type PairContext } from "./search-opportunity-map";
import type { Audit } from "./types";

const origin="https://example.test", root=origin+"/", guide=root+"guide";
const ctx:PairContext={origin,property:"sc-domain:example.test",checkedAt:"2026-12-07T00:00:00Z",rowLimit:250,
  days:{previous:{startDate:"2026-11-21",endDate:"2026-11-27"},current:{startDate:"2026-11-28",endDate:"2026-12-04"}}};
const row=(query:string,url:string,clicks:number,impressions:number,position:number|null=4)=>({keys:[query,url],clicks,impressions,position});

it("compares only paired same-site evidence in the same adjacent windows",()=>{
  const result=pairedSearchOpportunities(ctx,[
    row("Brand guide",root,4,60,7),row("Brand guide",guide,2,25),row("other",guide,1,15),row("Brand guide","https://other.test/",8,10),
    row("not a real pair",root,1,5),row("not a real pair",root,2,5),
  ],[row("Brand guide",root,12,90,3),row("other",guide,3,17)],["Brand"])!;
  expect(result.queries.find(q=>q.query==="Brand guide")).toMatchObject({brand:"matches",overlap:2});
  expect(result.queries.some(q=>q.query==="not a real pair")).toBe(false);
  expect(result).toMatchObject({comparable:2,excluded:2,refresh:[{query:"Brand guide",lost:8,signals:["impressions","ctr","position"]}]});
  expect(pairedSearchOpportunities({...ctx,days:{...ctx.days,current:{...ctx.days.current,endDate:"2026-12-05"}}},[],[],[])).toBeNull();
});

it("does not treat missing previous rows as zero or skip property subpaths",()=>{
  const pref={...ctx,property:origin+"/docs/",projectUrl:origin+"/docs/start"};
  let result=pairedSearchOpportunities(pref,[row("phrase",origin+"/docs/page",4,30),row("phrase",root,6,90)],[],[])!;
  expect(result).toMatchObject({comparable:0,excluded:1,refresh:[]});
  expect(result.queries[0]).toMatchObject({brand:"unknown",overlap:0});
});

it("maps saved SERP rows to the site only and retains the missing/partial distinction",()=>{
  const audit={id:"audit-1",projectId:"p",url:root,status:"completed",createdAt:ctx.checkedAt,
    config:{url:root,keywords:["guide","missing"],country:"US",device:"Desktop",language:"English",maxPages:2,authorized:true},
    rankings:[{phrase:"guide",provider:"dataforseo",position:3,url:guide,checkedAt:ctx.checkedAt,searched:5,
      results:[{url:guide,domain:"example.test",title:"Guide",position:3},{url:"https://other.test/",domain:"example.test",title:"Claim",position:4}]}],
    name:"Test",pages:[],findings:[],score:null,scores:[],events:[],
  } satisfies Audit;
  const [first,second]=savedKeywordMap(audit,[]);
  expect(first).toMatchObject({status:"partial",provider:"DataForSEO",pages:[{url:guide,position:3}]});
  expect(second).toMatchObject({status:"not_measured",pages:[]});
});
