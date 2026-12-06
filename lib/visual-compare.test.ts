import {expect,it} from "vitest";
import {comparePixels} from "./visual-compare";
it("tracks real changed coordinates while ignoring invisible color differences",()=>{
  const a=Uint8ClampedArray.from([0,0,0,255,10,5,0,0,250,250,250,255,0,0,0,255]);
  const b=Uint8ClampedArray.from([0,0,0,255,200,50,80,0,252,251,250,255,255,0,0,255]);
  expect(comparePixels(a,b,2,2,4)).toMatchObject({changed:1,total:4,bounds:{left:1,top:1,right:1,bottom:1}});
  expect(comparePixels(a,b,2,2,255).changed).toBe(0);
  expect(()=>comparePixels(a,b,3,2,4)).toThrow();
});
