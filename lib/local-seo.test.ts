import {describe,expect,it} from "vitest";
import {compareBusinessListings} from "./local-seo";
describe("local listing comparisons",()=>{
  it("normalizes formatting only, preserves country prefixes and distinguishes blank fields",()=>{
    const r=compareBusinessListings({name:"My Business",address:"Main  Road",phone:"+972 555 0123"},
      "Profile | my business | Main Road | +٩٧٢-٥٥٥-٠١٢٣\nMap | My Business | | 05550123\ninvalid");
    expect(r?.entries[0].fields.map(f=>f.result)).toEqual(["match","match","match"]);
    expect(r?.entries[1].fields.map(f=>f.result)).toEqual(["match","unverified","different"]);
    expect(r?.skipped).toBe(1);
  });
});
