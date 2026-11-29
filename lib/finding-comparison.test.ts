import { expect, it } from "vitest";
import { exampleAudit } from "./example";
import { compareAuditFindings } from "./finding-comparison";

it("only compares successful pages using the same input and measurement scope", () => {
  const base = { ...exampleAudit, synthetic: false, status: "completed" as const };
  const urls = ["https://example.test/a", "https://example.test/b", "https://example.test/c"];
  const pages = urls.map(url => ({ ...base.pages[0], url, status: 200, rendered: true }));
  const finding = { ...base.findings[0], rule: "SEO-FIX-TEST", pages: urls };
  const previous = { ...base, id: "before", createdAt: "2026-01-01", pages, findings: [finding] };
  const current = { ...base, id: "after", createdAt: "2026-02-01", pages: [pages[0], { ...pages[1], rendered: false }], findings: [] };
  const result = compareAuditFindings(current, [previous]);
  expect(result?.pages).toBe(1);
  expect(result?.noLongerObserved).toMatchObject([{ url: urls[0], rule: finding.rule }]);
  expect(compareAuditFindings({ ...current, config: { ...current.config, device: "Other" } }, [previous])).toBeNull();
});
