import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const reportEndpoint = "https://api-siteradar.apps.taqat.academy/api/pro/client-report";
const reportKeyFormat = /^sr_report_[A-Za-z0-9_-]{43}$/;
const protocolVersions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const engine = "Google AI Mode";
const tools = [
  {
    name: "site_report",
    description: "Read the connected SiteRadar project's recent completed audit summaries. Scores describe audits, not live AI visibility.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "check_google_ai_mode",
    description: "Check an actual Google AI Mode answer for one public query and see if its citations include a domain. Requires configured SerpApi credentials and may use a provider credit. Does not modify the website or check other AI engines.",
    inputSchema: { type: "object", required: ["query", "domain"], additionalProperties: false, properties: {
      query: { type: "string", minLength: 1, maxLength: 240 },
      domain: { type: "string", description: "Public hostname only, e.g. siteradar.site" },
      country: { type: "string", pattern: "^[a-zA-Z]{2}$", default: "us" },
      language: { type: "string", pattern: "^[a-zA-Z]{2}$", default: "en" },
    } },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
];

export function observeAiMode(payload, domain) {
  if (!payload || payload.error || /^(error|queued|processing)$/i.test(payload.search_metadata?.status ?? "")) {
    return { status: "provider_unavailable" };
  }
  const blocks = payload.text_blocks;
  if (!Array.isArray(blocks) || !blocks.length) return { status: "answer_unavailable" };
  const citations = [...new Set((Array.isArray(payload.references) ? payload.references : []).slice(0, 100).flatMap(ref => {
    const link = ref?.link;
    if (typeof link !== "string" || link.length > 2048 || !URL.canParse(link)) return [];
    const url = new URL(link);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return [];
    url.hash = "";
    return [url.href];
  }))];
  if (!citations.length) return { status: "citations_unavailable" };
  const matchingCitations = citations.filter(link => {
    const host = new URL(link).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return host === domain || host.endsWith("." + domain);
  });
  return { status: matchingCitations.length ? "cited" : "not_cited_in_this_answer",
    citationsChecked: citations.length, matchingCitations, sourceLinks: citations.slice(0, 20) };
}

function toolResult(data, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(data) }], ...(isError ? { isError: true } : {}) };
}

export function createDispatcher({ fetcher = fetch, env = process.env } = {}) {
  let initialized = false;
  let running = false;
  return async function dispatch(message) {
    const response = data => ({ jsonrpc: "2.0", id: message?.id ?? null, ...data });
    const fail = (code, error) => response({ error: { code, message: error } });
    if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") return fail(-32600, "Invalid request");
    if (!Object.hasOwn(message, "id")) return;
    if (message.method === "initialize") {
      const version = message.params?.protocolVersion;
      initialized = true;
      return response({ result: { protocolVersion: protocolVersions.includes(version) ? version : protocolVersions[0],
        capabilities: { tools: {} }, serverInfo: { name: "siteradar", version: "0.1.0" } } });
    }
    if (message.method === "ping") return response({ result: {} });
    if (!initialized) return fail(-32002, "Initialize the MCP server first");
    if (message.method === "tools/list") return response({ result: { tools } });
    if (message.method !== "tools/call") return fail(-32601, "Method not found");
    const { name, arguments: args = {} } = message.params ?? {};
    const result = (data, isError = false) => response({ result: toolResult(data, isError) });
    if (!tools.some(tool => tool.name === name) || !args || typeof args !== "object" || Array.isArray(args)) return fail(-32602, "Invalid tool or arguments");
    if (running) return result({ error: "One SiteRadar request is already running. Retry after it completes." }, true);
    running = true;
    try {
      const requestOptions = { redirect: "error", signal: AbortSignal.timeout(20_000) };
      if (name === "site_report") {
        if (Object.keys(args).length) return fail(-32602, "site_report takes no arguments");
        const key = env.SITERADAR_REPORT_KEY?.trim();
        if (!key || !reportKeyFormat.test(key)) return result({ error: "Set a SiteRadar report key in SITERADAR_REPORT_KEY. Do not paste it into a chat." }, true);
        const res = await fetcher(reportEndpoint, { ...requestOptions, headers: { Authorization: "Bearer " + key } });
        if (!res.ok) return result({ error: res.status === 401 ? "Report key expired, was revoked, or is invalid." : "SiteRadar report service unavailable." }, true);
        const { data } = await res.json();
        if (!data || !Array.isArray(data.reports)) return result({ error: "Unexpected report response." }, true);
        return result({ source: "SiteRadar completed audit summaries", ...data, reports: data.reports.slice(0, 12) });
      }

      const { query, country = "us", language = "en" } = args;
      const domain = typeof args.domain === "string" ? args.domain.trim().toLowerCase().replace(/^www\./, "") : "";
      if (typeof query !== "string" || !query.trim() || query.length > 240 ||
          domain.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(domain) ||
          typeof country !== "string" || !/^[a-z]{2}$/i.test(country) ||
          typeof language !== "string" || !/^[a-z]{2}$/i.test(language) ||
          Object.keys(args).some(key => !["query", "domain", "country", "language"].includes(key))) return fail(-32602, "Provide a short query, public hostname, and optional two-letter locale");
      const key = env.SITERADAR_SERPAPI_KEY?.trim();
      if (!key) return result({ error: "Google AI Mode needs SITERADAR_SERPAPI_KEY." }, true);
      const params = new URLSearchParams({ engine: "google_ai_mode", q: query.trim(), gl: country.toLowerCase(),
        hl: language.toLowerCase(), no_cache: "true", api_key: key });
      const res = await fetcher("https://serpapi.com/search.json?" + params, requestOptions);
      const observation = res.ok ? observeAiMode(await res.json(), domain) : { status: "provider_unavailable" };
      return result({ engine, provider: "SerpApi", domain, query: query.trim(), country, language, checkedAt: new Date().toISOString(),
        ...observation, scope: "One answer in the requested locale. Not a measure of all searches or AI engines." },
        observation.status === "provider_unavailable");
    } catch {
      return result({ error: "Provider was unreachable or returned an invalid response." }, true);
    } finally {
      running = false;
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dispatch = createDispatcher();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
  input.on("line", async line => {
    if (!line.trim()) return;
    let message;
    try { if (line.length > 65536) throw new Error(); message = JSON.parse(line); }
    catch { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON frame" } }) + "\n"); return; }
    const reply = await dispatch(message);
    if (reply) process.stdout.write(JSON.stringify(reply) + "\n");
  });
}
