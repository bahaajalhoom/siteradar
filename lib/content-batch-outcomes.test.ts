import { expect,it } from "vitest";
import { compareBatchOutcomes } from "./content-batch-outcomes";
const site="https://example.test";
const urls=[site+"/one",site+"/two",site+"/with,comma"];
const windows:[string,string,string,string]=["2026-11-01","2026-11-07","2026-11-15","2026-11-21"];
const csv=(rows:string)=>"URL,Clicks,Impressions\n"+rows;

it("compares matching pages only, preserves observed zero, and parses a quoted comma in a URL",()=>{
  const a=csv(`${urls[0]},0,40\n"${urls[2]}",2,50\nhttps://elsewhere.test/no,1,1`);
  const b=csv(`${urls[0]},3,50\n${urls[1]},1,50\n"${urls[2]}",5,70`);
  expect(compareBatchOutcomes(urls,windows,a,b)).toMatchObject({ok:true,days:7,notMeasured:[urls[1]],
    pairs:[{url:urls[0],clickChange:3},{url:urls[2],clickChange:3}],
    prior:{clicks:2,impressions:90},latest:{clicks:8,impressions:120},issues:{before:{outside:1}}});
});

it("does not count duplicates or invalid metrics as zero",()=>{
  const a=csv(`${urls[0]},1,10\n${urls[0]},2,10\n${urls[1]},4,3`);
  const b=csv(`${urls[0]},1,10\n${urls[1]},4,5`);
  expect(compareBatchOutcomes(urls,windows,a,b)).toMatchObject({ok:true,pairs:[],notMeasured:urls,
    issues:{before:{duplicates:1,invalid:1}}});
});

it("rejects overlapping, unequal, invalid windows and bad headers",()=>{
  const a=csv(`${urls[0]},1,10`);
  expect(compareBatchOutcomes(urls,["2026-11-01","2026-11-07","2026-11-07","2026-11-13"],a,a)).toEqual({ok:false,reason:"window"});
  expect(compareBatchOutcomes(urls,["2026-11-01","2026-11-07","2026-11-15","2026-11-23"],a,a)).toEqual({ok:false,reason:"window"});
  expect(compareBatchOutcomes(urls,["2026-11-01","2026-11-07","2026-11-31","2026-12-06"],a,a)).toEqual({ok:false,reason:"window"});
  expect(compareBatchOutcomes(urls,windows,"URL,CTR,Impressions",a)).toEqual({ok:false,reason:"csv"});
});
