import { describe, expect, it } from "vitest";
import { exampleAudit } from "./example";
import { buildProReport, readProReportLogoSize } from "./pro-report-tools";
import type { Audit } from "./types";

describe("pro report evidence", () => {
  it("orders search findings by severity and resolves only the affected page URLs", () => {
    const finding = exampleAudit.findings[0];
    const audit: Audit = {
      ...exampleAudit,
      findings: [
        ...exampleAudit.findings,
        { ...finding, id: "review", kind: "Needs review", pages: ["/about?version=2", "/", "/journal", "/contact"] },
        { ...finding, id: "no-evidence", evidence: " " },
      ],
    };
    const report = buildProReport(audit);
    expect(report.repairs.map(({ finding }) => finding.id)).toEqual(["f1", "review", "f3", "f4", "f6"]);
    expect(report.repairs[0].pages[0]).toMatchObject({
      url: "https://formandfield.example/collections/desk-essentials",
      snapshot: { title: "Desk essentials | Form & Field", indexable: false },
    });
    expect(report.repairs[1].pages[0]).toEqual({ url: "https://formandfield.example/about?version=2" });
    expect(report.findings).toHaveLength(audit.findings.length);
  });

  it("leaves a repair action out when the audit has no recommendation or captured evidence", () => {
    const finding = exampleAudit.findings[0];
    const audit = { ...exampleAudit, pages: [], findings: [
      { ...finding, evidence: "" },
      { ...finding, id: "no-recommendation", recommendation: "" },
    ] };
    const report = buildProReport(audit);
    expect(report.findings[0].pages[0]).toEqual({ url: "https://formandfield.example/collections/desk-essentials" });
    expect(report.repairs).toEqual([]);
    expect(report.editorial).toEqual([]);
    expect(report.editorialSummary).toBeUndefined();
  });

  it("uses completed semantic items with an excerpt and a matching source URL", () => {
    const item = {
      phrase: "desk lamp", fit: "broad" as const, reason: "The copy is about one model.",
      source: "p1", quote: "Arc desk lamp", suggestion: "Use the model name.",
    };
    const review: NonNullable<Audit["semanticReview"]> = {
      status: "completed", model: "local", reviewedAt: exampleAudit.createdAt,
      summary: "One model is covered.",
      sources: [{ id: "p1", url: "/products/arc-desk-lamp", characters: 50 },
        { id: "bad", url: "javascript:alert(1)", characters: 20 }],
      keywords: [item, { ...item, source: "bad" }, { ...item, source: "unknown" }, { ...item, quote: " " }],
    };
    const audit = { ...exampleAudit, semanticReview: review };
    expect(buildProReport(audit).editorial).toEqual([
      { ...item, url: "https://formandfield.example/products/arc-desk-lamp" },
    ]);
    expect(buildProReport({ ...audit, semanticReview: { ...review, status: "failed" } }).editorial).toEqual([]);
    expect(buildProReport({ ...audit, semanticReview: undefined }).editorial).toEqual([]);
  });
});

describe("pro report logo bounds", () => {
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
    0, 0, 0, 64, 0, 0, 0, 48]);
  const jpeg = Uint8Array.from([255, 216, 255, 192, 0, 11, 8, 0, 48, 0, 64, 1, 1, 17, 0]);

  it("requires a matching PNG or JPEG header and bounded dimensions before decoding", () => {
    expect(readProReportLogoSize(png, "image/png")).toEqual({ width: 64, height: 48 });
    expect(readProReportLogoSize(jpeg, "image/jpeg")).toEqual({ width: 64, height: 48 });
    expect(readProReportLogoSize(png, "image/jpeg")).toBeNull();
    expect(readProReportLogoSize(png, "image/svg+xml")).toBeNull();
    expect(readProReportLogoSize(jpeg.subarray(0, 10), "image/jpeg")).toBeNull();
    expect(readProReportLogoSize(new Uint8Array(1024 * 1024 + 1), "image/png")).toBeNull();
    const oversized = png.slice();
    oversized[18] = 9;
    expect(readProReportLogoSize(oversized, "image/png")).toBeNull();
  });
});
