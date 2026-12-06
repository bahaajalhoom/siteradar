import { describe, expect, it } from "vitest";
import { exampleAudit } from "./example";
import { buildKeywordResearch, compareKeywordMetrics, parseKeywordMetricsCsv, recurringPeakMonths } from "./keyword-research";
import type { RankRecord } from "./types";

it("identifies only recurring spikes across two complete consecutive years", () => {
  const year = (year: number, peaks: number[]) => Array.from({ length: 12 }, (_, index) => ({
    month: `${year}-${String(index + 1).padStart(2, "0")}`, volume: peaks.includes(index + 1) ? 300 : 100,
  }));
  expect(recurringPeakMonths([...year(2024, [2, 11]), ...year(2025, [3, 11])])).toEqual([11]);
  expect(recurringPeakMonths([...year(2024, [2]), ...year(2025, [3])])).toEqual([]);
  expect(recurringPeakMonths([...year(2023, [2]), ...year(2025, [2])])).toBeNull();
  expect(recurringPeakMonths([...year(2024, [2]), ...year(2025, [2]).slice(0, 11)])).toBeNull();
});

const rank: RankRecord = {
  phrase: "دليل القهوة",
  checkedAt: "2026-04-19T08:00:00Z",
  position: 2,
  url: "https://example.com/guide",
  searched: 4,
  results: [
    { position: 1, url: "https://other.test/guide", title: "", domain: "example.com" },
    { position: 2, url: "https://example.com/guide", title: "", domain: "example.com" },
    { position: 3, url: "http://www.example.com/guide#top", title: "", domain: "example.com" },
    { position: 4, url: "https://example.com/coffee", title: "", domain: "example.com" },
  ],
  context: { googleDomain: "google.com", requestedLocation: "Saudi Arabia" },
};
const audit = {
  ...exampleAudit,
  id: "saved",
  status: "completed" as const,
  synthetic: false,
  url: "https://example.com/",
  config: { ...exampleAudit.config, keywords: [rank.phrase, "شراء قَهْوَة", "قهوة"] },
  rankings: [rank],
};

describe("keyword metric imports", () => {
  it("preserves zeros, provenance and dated observations without filling missing months", () => {
    const result = parseKeywordMetricsCsv(
      '\uFEFFkeyword,monthly_volume,cpc,difficulty,currency,source,market,2026-03,2026-01,2026-02\r\n' +
        '"قهوة, عربية","١٬٠٠٠",٠٫٢٥,,SAR,"Export, March",SA,0,42,\r\n',
      "metrics.csv",
    );
    expect(result).toEqual({ ok: true, rows: [{
      keyword: "قهوة, عربية", monthlyVolume: 1000, cpc: 0.25, difficulty: null,
      currency: "SAR", source: "Export, March", market: "SA", filename: "metrics.csv",
      months: [{ month: "2026-01", volume: 42 }, { month: "2026-03", volume: 0 }],
    }] });
  });

  it.each([
    ['keyword,cpc\n"unfinished,1', "malformedCsv"],
    ["keyword,cpc\na,-1", "invalidRow"],
    ["keyword,difficulty\na,101", "invalidRow"],
    ["keyword,monthly_volume\na,1.5", "invalidRow"],
    ["keyword,monthly_volume\na,1\n A ,2", "duplicateKeyword"],
    ["keyword,2026-13\na,1", "missingColumns"],
    ["keyword,cpc\n\n", "empty"],
  ])("rejects ambiguous or invalid input (%s)", (csv, error) => {
    expect(parseKeywordMetricsCsv(csv, "metrics.csv")).toMatchObject({ ok: false, error });
  });
});

describe("keyword research from saved evidence", () => {
  it("groups Arabic variants by a shared topic and exposes the intent cue", () => {
    const result = buildKeywordResearch(audit);
    expect(result.topics.find(topic => topic.term === "قهوه")?.keywords).toEqual([
      "دليل القهوة", "شراء قَهْوَة", "قهوة",
    ]);
    expect(result.rows.find(row => row.keyword === "شراء قَهْوَة")?.intent).toEqual({
      kind: "transactional", cue: "شراء",
    });
    expect(result.rows.find(row => row.keyword === "قهوة")?.intent.kind).toBe("unknown");
  });

  it("requires distinct owned URLs in a single, matching snapshot", () => {
    const result = buildKeywordResearch(audit);
    expect(result.overlaps).toMatchObject([{
      keyword: rank.phrase, checkedAt: rank.checkedAt, searched: 4,
      pages: [{ url: rank.url, position: 2 }, { url: "https://example.com/coffee", position: 4 }],
    }]);
    expect(result.rows.find(row => row.keyword === rank.phrase)).toMatchObject({
      ranking: { position: 2 }, metrics: null,
    });
    const rewritten = { ...rank, context: { ...rank.context!, queryDisplayed: "قهوة مختلفة" } };
    expect(buildKeywordResearch({ ...audit, rankings: [rewritten] }).overlaps).toEqual([]);
    expect(buildKeywordResearch({ ...audit, rankings: [{ ...rank, results: rank.results.slice(0, 3) }] }).overlaps).toEqual([]);
  });

  it("joins metric rows by conservative keyword identity and retains CSV-only keywords", () => {
    const imported = parseKeywordMetricsCsv(
      "keyword,monthly_volume\n  دليل القهوة  ,0\nدليل القهوه,52\ncoffee beans,93",
      "metrics.csv",
    );
    if (!imported.ok) throw new Error(imported.error);
    const result = buildKeywordResearch(audit, imported.rows);
    expect(result.rows.find(row => row.keyword === rank.phrase)).toMatchObject({
      metrics: { monthlyVolume: 0 }, ranking: { position: 2 },
    });
    expect(result.rows.find(row => row.keyword === "دليل القهوه")).toMatchObject({
      metrics: { monthlyVolume: 52 }, ranking: null,
    });
    expect(buildKeywordResearch({ ...audit, synthetic: true }, imported.rows)).toMatchObject({
      rows: [expect.anything(), expect.anything(), expect.anything()], overlaps: [],
    });
  });

  it("uses the latest snapshot without pooling pages from separate checks", () => {
    const newer = { ...rank, checkedAt: "2026-05-01T08:00:00Z", results: [rank.results[3]] };
    const result = buildKeywordResearch({ ...audit, rankings: [newer, rank] });
    expect(result.overlaps).toEqual([]);
    expect(result.rows.find(row => row.keyword === rank.phrase)?.ranking).toMatchObject({
      url: "https://example.com/coffee", position: 4, checkedAt: newer.checkedAt,
    });
  });

  it("shows a legacy saved position without claiming organic result coverage", () => {
    const result = buildKeywordResearch({ ...audit, rankings: [{ ...rank, results: [] }] });
    expect(result.overlaps).toEqual([]);
    expect(result.rows.find(row => row.keyword === rank.phrase)?.ranking).toMatchObject({
      position: 2, hasOrganicResults: false,
    });
  });
});


it("compares keyword metrics only within the same market and source, and refuses mixed CPC currencies", () => {
  const parsed = parseKeywordMetricsCsv([
    "keyword,monthly_volume,cpc,difficulty,currency,source,market",
    "alpha,10,1,18,USD,Example Analytics,US",
    "beta,80,2,39,EUR,Example Analytics,US",
    "gamma,30,3,1,USD,Another Provider,US",
    "delta,50,4,12,USD,Example Analytics,UK",
  ].join("\n"),"metrics.csv");
  expect(parsed.ok).toBe(true);
  if(!parsed.ok)return;
  const rows = buildKeywordResearch(null, parsed.rows).rows;
  const group = JSON.stringify(["us","example analytics"]);
  expect(compareKeywordMetrics(rows,group,"monthlyVolume").rows.map(r=>r.keyword)).toEqual(["beta","alpha"]);
  expect(compareKeywordMetrics(rows,group,"difficulty").rows.map(r=>r.keyword)).toEqual(["alpha","beta"]);
  expect(compareKeywordMetrics(rows,group,"cpc")).toMatchObject({effectiveSort:"keyword",comparableCpc:false});
  expect(compareKeywordMetrics(rows,"","monthlyVolume").effectiveSort).toEqual("keyword");
});
