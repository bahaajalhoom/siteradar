export const HEADER_INPUT_LIMIT = 32000;
export type HeaderCheck = {
  id: "hsts" | "csp" | "framing" | "nosniff" | "referrer" | "cookies";
  title: string;
  status: "present" | "not_seen" | "review" | "not_assessed";
  evidence: string;
};
export type HeaderAudit = { ok: true; checks: HeaderCheck[]; headerCount: number; statusCode?: number } |
  { ok: false; error: string };

const tracked = new Set([
  "strict-transport-security", "content-security-policy", "content-security-policy-report-only",
  "x-frame-options", "x-content-type-options", "referrer-policy", "set-cookie",
]);
const referrerPolicies = new Set([
  "no-referrer", "no-referrer-when-downgrade", "origin", "origin-when-cross-origin", "same-origin",
  "strict-origin", "strict-origin-when-cross-origin", "unsafe-url",
]);

export function auditResponseHeaders(input: string, scheme: "unknown" | "https" | "http" = "unknown"): HeaderAudit {
  if (!input.trim() || input.length > HEADER_INPUT_LIMIT) return { ok: false, error: "Paste one response header block, up to 32,000 characters." };
  const rows = input.trim().split(/\r?\n/);
  if (rows.length > 200) return { ok: false, error: "Paste no more than 200 header lines." };
  const headers = new Map<string, string[]>();
  let statusCode: number | undefined;
  let headerCount = 0;
  for (const [index, line] of rows.entries()) {
    if (!line.trim()) continue;
    const status = /^HTTP\/\d+(?:\.\d+)?\s+([1-5]\d{2})(?:\s+.*)?$/i.exec(line.trim());
    if (status || /^:status:\s*[1-5]\d{2}$/i.test(line.trim())) {
      if (index !== 0) return { ok: false, error: "Paste one response, not multiple responses or redirects. Use the final response." };
      statusCode = Number(status?.[1] ?? line.trim().slice(-3));
      continue;
    }
    const header = /^([!#$%&'*+.^_`|~0-9a-z-]+):[\t ]*([^\u0000-\u0008\u000a-\u001f\u007f]*)$/i.exec(line);
    if (!header) return { ok: false, error: "Each response header needs its own “Name: value” line. Remove request lines, body content, and wrapping." };
    ++headerCount;
    const name = header[1].toLowerCase();
    if (tracked.has(name)) headers.set(name, [...(headers.get(name) ?? []), header[2].trim()]);
  }
  if (!headerCount) return { ok: false, error: "No response header lines were recognized." };
  const get = (name: string) => headers.get(name) ?? [];
  const checks: HeaderCheck[] = [];
  const add = (id: HeaderCheck["id"], title: string, status: HeaderCheck["status"], evidence: string) => checks.push({id, title, status, evidence});

  const hsts = get("strict-transport-security");
  const ages = hsts[0]?.split(";").filter(part => /^\s*max-age\s*=/i.test(part)) ?? [];
  const ageMatch = ages.length === 1 ? /^\s*max-age\s*=\s*(?:([0-9]+)|"([0-9]+)")\s*$/i.exec(ages[0]) : null;
  const age = ageMatch?.[1] ?? ageMatch?.[2];
  const hasAge = !!age && /[1-9]/.test(age);
  if (scheme === "http") add("hsts", "HSTS", "not_assessed", "Browsers only process HSTS from HTTPS responses. Review the final HTTPS response.");
  else if (!hsts.length) add("hsts", "HSTS", "not_seen", "No Strict-Transport-Security header was pasted. Confirm against the final HTTPS response.");
  else if (hsts.length !== 1 || !hasAge) add("hsts", "HSTS", "review", "The pasted lines do not show a single HSTS header with a valid positive max-age.");
  else add("hsts", "HSTS", scheme === "https" ? "present" : "review", scheme === "https"
    ? "One HSTS header with a positive max-age is present." : "A positive max-age is present, but the response scheme was not supplied.");

  const csp = get("content-security-policy");
  const enforcedPolicies = csp.flatMap(value => value.split(",")).map(policy =>
    policy.split(";").map(directive => directive.trim()).filter(Boolean));
  const reportOnly = get("content-security-policy-report-only").length > 0;
  const loadPolicy = enforcedPolicies.some(directives => directives.some(item => /^(?:default-src|script-src|script-src-elem)\s+\S/i.test(item)));
  if (!csp.length) add("csp", "Content Security Policy", reportOnly ? "review" : "not_seen",
    reportOnly ? "A report-only header is present. This does not enforce resource restrictions." : "No enforced CSP header was pasted.");
  else add("csp", "Content Security Policy", loadPolicy ? "present" : "review",
    loadPolicy ? "An enforced CSP header lists resource-loading directives. Policy strength was not assessed."
      : "A CSP header is listed, but no non-empty default or script-loading directive was recognized. Review its intended coverage.");

  const framing = enforcedPolicies.some(directives => {
    const rule = directives.find(item => /^frame-ancestors(?:\s|$)/i.test(item));
    const sources = rule?.split(/\s+/).slice(1) ?? [];
    return sources.length > 0 && !sources.includes("*");
  });
  const xfo = get("x-frame-options");
  const standardXfo = xfo.length === 1 && /^(deny|sameorigin)$/i.test(xfo[0]);
  if (framing || standardXfo) add("framing", "Embedding policy", "present",
    framing ? "An enforced CSP frame-ancestors directive is listed. Its allowed origins were not verified."
      : "X-Frame-Options lists DENY or SAMEORIGIN. Browser behavior was not tested.");
  else add("framing", "Embedding policy", xfo.length || csp.some(value => /frame-ancestors/i.test(value)) ? "review" : "not_seen",
    "No supported embedding restraint was recognized in this response. Review whether the page is intentionally embeddable.");

  const nosniff = get("x-content-type-options");
  if (!nosniff.length) add("nosniff", "MIME sniffing", "not_seen", "No X-Content-Type-Options header was pasted.");
  else if (nosniff.length === 1 && nosniff[0].toLowerCase() === "nosniff")
    add("nosniff", "MIME sniffing", "present", "The nosniff directive is present. Resource MIME types were not checked.");
  else add("nosniff", "MIME sniffing", "review", "Expected a single X-Content-Type-Options header with the nosniff directive.");

  const referrer = get("referrer-policy");
  // Browsers use the last supported policy in a comma-separated fallback list.
  const effective = referrer.flatMap(value => value.split(",")).map(value => value.trim().toLowerCase()).filter(value => referrerPolicies.has(value)).at(-1);
  if (!referrer.length) add("referrer", "Referrer policy", "not_seen", "No explicit Referrer-Policy header was pasted. Browser defaults may still apply.");
  else if (!effective || ["unsafe-url", "no-referrer-when-downgrade", "origin-when-cross-origin"].includes(effective))
    add("referrer", "Referrer policy", "review", effective
      ? "A recognized policy can share more referrer information than stricter options. Review your site's privacy requirements."
      : "No recognized Referrer-Policy value was found.");
  else add("referrer", "Referrer policy", "present", "A recognized explicit policy is present. No browser behavior was tested.");

  const cookies = get("set-cookie");
  if (!cookies.length) add("cookies", "Cookie attributes", "not_assessed", "No Set-Cookie lines were pasted. No conclusion about cookies can be drawn.");
  else {
    let missingSecure = 0, missingHttpOnly = 0, missingSameSite = 0, noneWithoutSecure = 0, unrecognized = 0;
    for (const cookie of cookies) {
      const [pair, ...attributes] = cookie.split(";");
      if (!/^\s*[^\s=;]+\s*=/.test(pair)) { unrecognized++; continue; }
      const names = attributes.map(part => part.trim().toLowerCase());
      const secure = names.includes("secure");
      if (!secure) missingSecure++;
      if (!names.includes("httponly")) missingHttpOnly++;
      const sameSite = names.filter(name => /^samesite\s*=/.test(name));
      if (sameSite.length !== 1 || !/^samesite\s*=\s*(strict|lax|none)$/.test(sameSite[0])) missingSameSite++;
      if (!secure && sameSite.some(name => /^samesite\s*=\s*none$/.test(name))) noneWithoutSecure++;
    }
    add("cookies", "Cookie attributes", missingSecure || missingHttpOnly || missingSameSite || unrecognized ? "review" : "present",
      `${cookies.length} Set-Cookie line(s); ${missingSecure} without Secure, ${missingHttpOnly} without HttpOnly, ${missingSameSite} without an unambiguous SameSite value, ${noneWithoutSecure} with SameSite=None but no Secure, ${unrecognized} unrecognized. Flags depend on cookie purpose; cookie names and values are not shown.`);
  }

  return {ok: true, checks, headerCount, ...(statusCode ? {statusCode} : {})};
}
