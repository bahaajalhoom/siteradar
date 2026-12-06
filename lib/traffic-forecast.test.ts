import { describe, expect, it } from "vitest";
import { forecastTraffic } from "./traffic-forecast";

const rows = (count: number, step = 1, clicks: (i: number) => number = i => i + 1) =>
  Array.from({ length: count }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i * step)).toISOString().slice(0,10), clicks(i)] as const);
const csv = (data: ReturnType<typeof rows>) => ["Date,Clicks,Impressions", ...data.map(([date, clicks]) => `${date},${clicks},1000`)].join("\n");

describe("traffic forecast", () => {
  it("repeats the most recent matching weekday and backtests using only prior observations", () => {
    const report = forecastTraffic(csv(rows(14).reverse()), "daily");
    expect(report).toMatchObject({ state:"ready", first:"2026-01-01", last:"2026-01-14",
      backtest:{ samples:7, mae:7 } });
    if (report.state !== "ready") throw new Error("missing forecast");
    expect(report.forecast.map(row => row.predicted)).toEqual([8,9,10,11,12,13,14]);
    expect(report.forecast[0]).toEqual({ date:"2026-01-15", predicted:8, band:null });
    expect(report.backtest.recent.at(-1)).toEqual({ date:"2026-01-14", actual:14, predicted:7, error:7 });
    expect(report.forecast.every(row => row.band === null)).toBe(true);
  });
  it("uses weekly persistence and lead-specific empirical historical errors", () => {
    const report = forecastTraffic(csv(rows(24,7,i=>i*3)), "weekly");
    if (report.state !== "ready") throw new Error("missing forecast");
    expect(report.forecast[0]).toMatchObject({ predicted:69, band:{ low:66, high:72, trials:23 } });
    expect(report.forecast[3]).toMatchObject({ predicted:69, band:{ low:57, high:81, trials:20 } });
  });
  it("handles quoted CSV fields and explicit zero without guessing empty counts", () => {
    const string = ["\uFEFF\"Date\",\"Clicks\",\"Note\"", ...rows(14,1,()=>0).map(([date]) => `"${date}","0","a,b"`)].join("\r\n");
    expect(forecastTraffic(string, "daily")).toMatchObject({ state:"ready", backtest:{ mae:0 } });
    expect(forecastTraffic("Date,Clicks\n2026-01-01,", "daily")).toEqual({ state:"row", number:2 });
  });
  it("rejects gaps, wrong cadence, duplicates and invalid dates", () => {
    expect(forecastTraffic(csv(rows(14).filter((_,i)=>i!==3)), "daily")).toEqual({ state:"gap", from:"2026-01-03", to:"2026-01-05" });
    expect(forecastTraffic(csv(rows(14)), "weekly")).toMatchObject({ state:"gap" });
    expect(forecastTraffic("Date,Clicks\n2026-01-01,6\n2026-01-01,7","daily")).toEqual({ state:"duplicate", date:"2026-01-01" });
    expect(forecastTraffic("Date,Clicks\n2026-02-30,6","daily")).toEqual({ state:"row", number:2 });
    expect(forecastTraffic(csv(rows(7,7)), "weekly")).toEqual({ state:"history", minimum:8 });
  });
});
