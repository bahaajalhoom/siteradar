import { describe, expect, it } from "vitest";
import {
  compareBacklinkCompetitor,
  compareBacklinkSnapshots,
  MAX_BACKLINK_CSV_BYTES,
  MAX_BACKLINK_CSV_ROWS,
  parseBacklinkCsv,
} from "./backlink-intelligence";

const header = "Source URL,Target URL\n";
const project = "https://www.example.com/";

function snapshot(csv: string, site = project) {
  const result = parseBacklinkCsv(csv, site);
  if (!result.ok) throw new Error(result.error);
  return result.snapshot;
}

describe("backlink CSV imports", () => {
  it("reads quoted exports, deduplicates URL pairs and reports discarded rows", () => {
    const csv = '\uFEFF"Referring page URL","Target URL","Anchor Text"\r\n'
      + '"https://WWW.Publisher.co.uk:443/story?q=a,b#headline","https://docs.example.com/guide#top","quoted ""text""\r\ncontinued"\r\n'
      + 'https://www.publisher.co.uk/story?q=a%2Cb,https://docs.example.com/guide,Separate query\r\n'
      + '"https://www.publisher.co.uk/story?q=a,b",https://docs.example.com/guide,Duplicate\r\n'
      + 'https://blog.publisher.co.uk/post,https://example.com/guide,Subdomain\r\n'
      + 'https://blog.example.com/post,https://example.com/guide,Internal\r\n'
      + 'https://publisher.co.uk/post,https://notexample.com/guide,Outside target\r\n'
      + 'javascript:alert(1),https://example.com/guide,Invalid\r\n'
      + 'https://user:password@publisher.co.uk/post,https://example.com/guide,Credentials\r\n';

    const result = snapshot(csv);
    expect(result.links).toHaveLength(3);
    expect(result.links[0]).toEqual({
      sourceUrl: "https://www.publisher.co.uk/story?q=a,b",
      targetUrl: "https://docs.example.com/guide",
    });
    expect(result.domains).toEqual([
      { domain: "publisher.co.uk", links: 2, flags: [] },
      { domain: "blog.publisher.co.uk", links: 1, flags: [] },
    ]);
    expect(result.discarded).toEqual({ duplicates: 1, outsideSite: 1, internal: 1, invalid: 2 });
  });

  it("accepts semicolon and tab exports with reordered or compact headers", () => {
    expect(snapshot('"Target page";"SourceURL"\n"https://example.com";"https://publisher.test/a;b"').links)
      .toEqual([{ sourceUrl: "https://publisher.test/a;b", targetUrl: "https://example.com/" }]);
    expect(snapshot("Linking Page\tTargetURL\nhttps://publisher.test\thttps://example.com").links)
      .toHaveLength(1);
  });

  it("distinguishes a header-only snapshot from malformed or unusable imports", () => {
    expect(snapshot(header + "\n").links).toEqual([]);
    expect(parseBacklinkCsv("Source URL\nhttps://source.test", project))
      .toEqual({ ok: false, error: "missingColumns" });
    expect(parseBacklinkCsv(header + '"https://source.test,https://example.com', project))
      .toEqual({ ok: false, error: "malformedCsv" });
    expect(parseBacklinkCsv(header + "https://source.test,https://example.com.bad/", project))
      .toEqual({ ok: false, error: "wrongSite" });
    expect(parseBacklinkCsv(header + "https://source.test,https://example.com,Extra field", project))
      .toEqual({ ok: false, error: "noUsableRows" });
    expect(parseBacklinkCsv(header, "ftp://example.com"))
      .toEqual({ ok: false, error: "invalidSite" });
  });

  it("rejects over-limit exports without returning a partial snapshot", () => {
    expect(parseBacklinkCsv("x".repeat(MAX_BACKLINK_CSV_BYTES + 1), project))
      .toEqual({ ok: false, error: "fileTooLarge" });
    const row = "https://source.test,https://example.com\n";
    expect(parseBacklinkCsv(header + row.repeat(MAX_BACKLINK_CSV_ROWS + 1), project))
      .toEqual({ ok: false, error: "tooManyRows" });
  });
});

describe("backlink snapshot comparisons", () => {
  it("compares unique source–target pairs and includes previous-only domains", () => {
    const previous = snapshot(header
      + "https://same.test/one,https://example.com/same\n"
      + "https://same.test/two,https://example.com/old\n"
      + "https://lost.test/,https://example.com/\n");
    const current = snapshot(header
      + "https://same.test/one#latest,https://example.com/same\n"
      + "https://same.test/two,https://example.com/new\n"
      + "https://new.test/,https://example.com/\n");
    const result = compareBacklinkSnapshots(current, previous);

    expect(result.newLinks?.map(({ targetUrl }) => targetUrl)).toEqual(["https://example.com/new", "https://example.com/"]);
    expect(result.lostLinks?.map(({ targetUrl }) => targetUrl)).toEqual(["https://example.com/old", "https://example.com/"]);
    expect(result.domains).toEqual([
      { domain: "same.test", current: 2, previous: 2, flags: [] },
      { domain: "new.test", current: 1, previous: 0, flags: [] },
      { domain: "lost.test", current: 0, previous: 1, flags: [] },
    ]);
    expect(compareBacklinkSnapshots(snapshot(header), previous).lostLinks).toHaveLength(3);
    expect(compareBacklinkSnapshots(current)).toMatchObject({ newLinks: null, lostLinks: null });
  });

  it("compares independent competitor snapshots by referring domain", () => {
    const current = snapshot(header
      + "https://www.shared.test/,https://example.com/\n"
      + "https://own.test/,https://example.com/\n");
    const competitor = snapshot(header
      + "https://shared.test/other,https://rival.test/\n"
      + "https://gap.test/one,https://rival.test/one\n"
      + "https://gap.test/two,https://rival.test/two\n"
      + "https://www.gap.test/three,https://rival.test/three\n"
      + "https://gap.test/four,https://rival.test/four\n", "rival.test");

    expect(compareBacklinkCompetitor(current, competitor)).toEqual({
      sharedDomains: 1,
      projectOnlyDomains: 1,
      competitorOnlyDomains: [{ domain: "gap.test", links: 4, flags: [], examples: [
        {sourceUrl:"https://gap.test/one",targetUrl:"https://rival.test/one"},
        {sourceUrl:"https://gap.test/two",targetUrl:"https://rival.test/two"},
        {sourceUrl:"https://www.gap.test/three",targetUrl:"https://rival.test/three"},
      ] }],
    });
  });

  it("flags observable link concentration and IP hosts with specific reasons", () => {
    const result = snapshot(header + Array.from({ length: 20 }, (_, index) =>
      `https://10.0.0.1/post,https://example.com/page-${index}\n`,
    ).join("") + "https://low.test/,https://example.com/");

    expect(result.domains).toEqual([
      { domain: "10.0.0.1", links: 20, flags: ["linkConcentration", "ipAddress"] },
      { domain: "low.test", links: 1, flags: [] },
    ]);
  });
});
