import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createDispatcher, observeAiMode } from "../public/downloads/siteradar-mcp.mjs";

const reply = { text_blocks: [{ snippet: "Website audit results" }], references: [
  { link: "https://docs.siteradar.site/seo#proof" },
  { link: "https://docs.siteradar.site/seo" },
  { link: "https://siteradar.site.lookalike.test/" },
  { link: "https://user:secret@siteradar.site/" },
]};
assert.deepEqual(observeAiMode(reply, "siteradar.site").matchingCitations, ["https://docs.siteradar.site/seo"]);
assert.equal(observeAiMode(reply, "different.test").status, "not_cited_in_this_answer");
assert.equal(observeAiMode({text_blocks: reply.text_blocks}, "siteradar.site").status, "citations_unavailable");
assert.equal(observeAiMode({references: reply.references}, "siteradar.site").status, "answer_unavailable");
assert.equal(observeAiMode({error: "unauthorized"}, "siteradar.site").status, "provider_unavailable");

const testKey = "sr_report_" + "x".repeat(43);
const dispatch = createDispatcher({env: { SITERADAR_REPORT_KEY: testKey, SITERADAR_SERPAPI_KEY: "test-provider" },
  fetcher: async (rawUrl, options) => {
    const url = new URL(rawUrl);
    assert.equal(options.redirect, "error");
    if (url.hostname === "api-siteradar.apps.taqat.academy") {
      assert.equal(options.headers.Authorization, "Bearer " + testKey);
      return Response.json({ data: { name: "Fixture", origin: "https://example.test", reports: [{score: 91.8}] } });
    }
    assert.equal(url.hostname, "serpapi.com");
    assert.equal(url.searchParams.get("engine"), "google_ai_mode");
    assert.equal(url.searchParams.get("q"), "website audit");
    assert.equal(url.searchParams.get("gl"), "us");
    assert.equal(options.headers, undefined);
    return Response.json(reply);
  },
});
const request = (id, method, params) => ({ jsonrpc: "2.0", id, method, params });
assert.equal((await dispatch(request(0, "tools/list"))).error.code, -32002);
await dispatch(request(1, "initialize", { protocolVersion: "2025-11-25" }));
const report = await dispatch(request(2, "tools/call", { name: "site_report" }));
assert.equal(JSON.parse(report.result.content[0].text).reports[0].score, 91.8);
assert(!JSON.stringify(report).includes(testKey));
const scan = await dispatch(request(3, "tools/call", { name: "check_google_ai_mode", arguments: { domain: "siteradar.site", query: "website audit" } }));
assert.equal(JSON.parse(scan.result.content[0].text).status, "cited");
assert(!JSON.stringify(scan).includes("test-provider"));
assert.equal((await dispatch(request(4, "tools/call", { name: "check_google_ai_mode", arguments: { domain: "https://siteradar.site", query: "test" } }))).error.code, -32602);

const processTest = spawn(process.execPath, ["public/downloads/siteradar-mcp.mjs"], { env: {}, stdio: ["pipe", "pipe", "inherit"] });
try {
  const lines = createInterface({ input: processTest.stdout })[Symbol.asyncIterator]();
  for (const message of [
    request(1, "initialize", { protocolVersion: "2025-06-18" }),
    { jsonrpc: "2.0", method: "notifications/initialized" },
    request(2, "tools/list"),
    request(3, "tools/call", { name: "site_report" }),
  ]) processTest.stdin.write(JSON.stringify(message) + "\n");
  assert.equal(JSON.parse((await lines.next()).value).result.protocolVersion, "2025-06-18");
  assert.equal(JSON.parse((await lines.next()).value).result.tools.length, 2);
  assert.equal(JSON.parse((await lines.next()).value).result.isError, true);
} finally {
  processTest.stdin.end();
  processTest.kill();
}
console.log("MCP handshake, tools, project auth, and citation logic passed.");
