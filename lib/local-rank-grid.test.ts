import { describe, expect, it } from "vitest";
import { importLocalRankGrid, localRankGridCoverage } from "./local-rank-grid";

const header="keyword,market,source,checked_at,row,col,rank,depth,lat,lon";
const at="2026-12-06T12:00:00Z";
const row=(coordinates:string, keyword='"coffee, downtown"', time=at, source="Google Maps capture") =>
  `${keyword},Gaza,${source},${time},${coordinates}`;
const load=(...rows:string[])=>importLocalRankGrid([header,...rows].join("\n"));

describe("Local Rank GeoGrid",()=>{
  it("keeps captured ranks, not-found depth, and absent or unmeasured cells separate",()=>{
    const result=load(row("1,1,2,20,31.5,34.4"),row("1,2,not_found,20,,"),row("2,2,unmeasured,,,"));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    const [grid]=result.grids;
    expect(grid).toMatchObject({keyword:"coffee, downtown",rows:2,columns:2});
    expect(grid.cells).toEqual([
      {row:1,col:1,state:"ranked",position:2,latitude:31.5,longitude:34.4},
      {row:1,col:2,state:"not_found",depth:20},
      {row:2,col:2,state:"unmeasured"},
    ]);
    expect(localRankGridCoverage(grid)).toEqual({ranked:1,notFound:1,unmeasured:2,conflicts:0});
  });

  it("groups equivalent timestamps, excludes contradictory duplicates, and separates sources and measurement times",()=>{
    const result=load(row("1,1,2,20,,"),row("1,1,2,20,,","\"coffee, downtown\"","2026-12-06T14:00:00+02:00"),
      row("1,1,3,20,,"),row("1,1,4,20,,"),row("1,1,3,20,,","espresso"),row("1,1,5,20,,","\"coffee, downtown\"",at,"Different capture"),
      row("1,1,7,20,,","\"coffee, downtown\"","2026-12-06T13:00:00Z"));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.grids).toHaveLength(4);
    expect(result.conflicts).toBe(1);
    expect(result.grids.find(grid=>grid.cells.some(cell=>cell.state==="conflict"))?.cells).toEqual([{row:1,col:1,state:"conflict"}]);
  });

  it("parses TSV, escaped quotes, BOM and empty trailing rank",()=>{
    const result=importLocalRankGrid('\uFEFFkeyword\tmarket\tsource\tchecked_at\trow\tcol\trank\r\n"Coffee ""Near Me"""\tGaza\tManual\t'+at+'\t1\t1\t');
    expect(result).toMatchObject({ok:true,grids:[{keyword:'Coffee "Near Me"',cells:[{row:1,col:1,state:"unmeasured"}]}]});
  });

  it("rejects invented no-ranking values, unbounded cells, invalid timestamps and invalid coordinate pairs",()=>{
    for (const value of [
      row("1,1,not_found,,,"),
      row("1,1,3,2,,"),
      row("16,1,5,20,,"),
      row("1,1,4,20,31.5,"),
      row("1,1,4,20,91,33"),
      row("1,1,4,20,,","coffee","2026-02-30T12:00Z"),
      row("1,1,4,20,,","coffee","2026-12-06T12:00"),
    ]) expect(load(value).ok).toBe(false);
  });
});
