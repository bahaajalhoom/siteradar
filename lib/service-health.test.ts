import { expect, it, vi } from "vitest";
import { checkServiceHealth } from "./service-health";

const signal=()=>new AbortController().signal;
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json; charset=utf-8"}});

it("accepts only the real API contract and sends no credentials or referrer",async()=>{
  const fetcher=vi.fn<typeof fetch>(async()=>json({ok:true,service:"api_siteradar"}));
  const result=await checkServiceHealth(signal(),fetcher);
  expect(result).toMatchObject({state:"responding",checkedAt:expect.any(String)});
  expect(new URL(String(fetcher.mock.calls[0][0])).pathname).toBe("/health");
  expect(fetcher.mock.calls[0][1]).toMatchObject({credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",method:"GET"});
});

it("separates HTTP responses from wrong bodies and unrelated HTML",async()=>{
  const examples:[Response,string][]=[
    [json({},503),"http"],
    [json({ok:true,service:"other"}),"unexpected"],
    [json({ok:false,service:"api_siteradar"}),"unexpected"],
    [new Response("<html>Proxy OK</html>"),"unexpected"],
    [new Response("{",{headers:{"Content-Type":"application/json"}}),"unexpected"],
  ];
  for (const [response,state] of examples) {
    const result=await checkServiceHealth(signal(),async()=>response);
    expect(result?.state).toBe(state);
    if (response.status===503) expect(result).toMatchObject({status:503});
  }
});

it("separates no-network, timeout, and cancellation", async()=>{
  expect(await checkServiceHealth(signal(),async()=>{throw new TypeError("blocked");})).toMatchObject({state:"unreachable"});
  const deferred:typeof fetch=(_url,init)=>new Promise((_resolve,reject)=>{
    init?.signal?.addEventListener("abort",()=>reject(init.signal?.reason),{once:true});
  });
  vi.useFakeTimers({toFake:["setTimeout"]});
  try {
    const controller=new AbortController();
    const pending=checkServiceHealth(controller.signal,deferred,200);
    controller.abort();
    expect(await pending).toBeNull();
  } finally {vi.useRealTimers();}
  // Keep the native AbortSignal timer and the awaiting test process alive.
  const result=await Promise.all([checkServiceHealth(signal(),deferred,5),new Promise(resolve=>setTimeout(resolve,10))]);
  expect(result[0]).toMatchObject({state:"timeout"});
});
