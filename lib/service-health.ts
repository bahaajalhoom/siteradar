import { apiUrl } from "./api";

export type ServiceHealth =
  | { state:"responding"; checkedAt:string }
  | { state:"http"; status:number; checkedAt:string }
  | { state:"unexpected" | "timeout" | "unreachable"; checkedAt:string };

export async function checkServiceHealth(
  cancel:AbortSignal,
  request:typeof fetch=fetch,
  timeoutMs=6_000,
):Promise<ServiceHealth|null> {
  const timeout=AbortSignal.timeout(timeoutMs);
  const signal=AbortSignal.any([cancel,timeout]);
  try {
    const response=await request(apiUrl("/health"),{
      method:"GET", credentials:"omit", cache:"no-store", redirect:"error", referrerPolicy:"no-referrer",signal,
      headers:{Accept:"application/json"},
    });
    signal.throwIfAborted();
    if (!response.ok) return {state:"http",status:response.status,checkedAt:new Date().toISOString()};
    let healthy=false;
    if (response.status === 200 && /^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type")??"")) {
      try {
        const payload:unknown=await response.json();
        healthy=typeof payload==="object" && payload!==null &&
          "ok" in payload && payload.ok===true && "service" in payload && payload.service==="api_siteradar";
      } catch { /* A malformed response is not a successful probe. */ }
    }
    signal.throwIfAborted();
    return {state:healthy?"responding":"unexpected",checkedAt:new Date().toISOString()};
  } catch {
    return cancel.aborted?null:{state:timeout.aborted?"timeout":"unreachable",checkedAt:new Date().toISOString()};
  }
}
