import { describe, expect, it } from "vitest";
import { auditResponseHeaders } from "./security-headers";

const inspect = (headers: string, scheme: "unknown" | "http" | "https" = "https") => {
  const result = auditResponseHeaders(headers, scheme);
  if (!result.ok) throw new Error(result.error);
  return { ...result, statuses: Object.fromEntries(result.checks.map(check => [check.id, check.status])) };
};

describe("passive response header review", () => {
  it("recognizes scoped response configuration without echoing secrets or script nonces", () => {
    const result = inspect([
      "HTTP/2 200", "Strict-Transport-Security: max-age=31536000",
      "Content-Security-Policy: default-src 'none'; script-src 'nonce-private-csp'; frame-ancestors 'none'",
      "X-Content-Type-Options: NOSNIFF", "Referrer-Policy: no-referrer",
      "Set-Cookie: sid=private-session-value; Secure; HttpOnly; SameSite=Lax",
      "X-Unrelated: unrelated-secret-value",
    ].join("\r\n"));
    expect(result.statusCode).toBe(200);
    expect(result.statuses).toEqual({hsts:"present", csp:"present", framing:"present", nosniff:"present", referrer:"present", cookies:"present"});
    expect(JSON.stringify(result)).not.toMatch(/sid|private-session-value|private-csp|unrelated-secret-value/);
  });

  it("distinguishes report-only, unsupported embedding and absent inputs", () => {
    const reportOnly = inspect("Content-Security-Policy-Report-Only: default-src 'self'; frame-ancestors 'none'");
    expect(reportOnly.statuses).toMatchObject({csp:"review", framing:"not_seen", cookies:"not_assessed"});
    const wildcard = inspect("Content-Security-Policy: frame-ancestors https://examples.test *");
    expect(wildcard.statuses).toMatchObject({framing:"review"});
    expect(inspect("X-Frame-Options: SAMEORIGIN").statuses.framing).toBe("present");
  });

  it("handles HTTPS context, invalid HSTS, ambiguous flags, and comma-separated referrer fallbacks", () => {
    expect(inspect("Strict-Transport-Security: max-age=900", "http").statuses.hsts).toBe("not_assessed");
    expect(inspect("Strict-Transport-Security: max-age=900", "unknown").statuses.hsts).toBe("review");
    expect(inspect("Strict-Transport-Security: max-age=0").statuses.hsts).toBe("review");
    expect(inspect('Strict-Transport-Security: max-age="900').statuses.hsts).toBe("review");
    const result = inspect("Set-Cookie: x=secret; SameSite=None\nReferrer-Policy: no-referrer, unsafe-url");
    expect(result.statuses).toMatchObject({cookies:"review", referrer:"review"});
    expect(result.checks.find(check => check.id === "cookies")?.evidence).toContain("1 with SameSite=None but no Secure");
  });

  it("requires one parseable header block and returns fixed errors only", () => {
    expect(auditResponseHeaders("HTTP/1.1 302\nLocation: /next\n\nHTTP/2 200\nContent-Type: text/html").ok).toBe(false);
    const unsafe = auditResponseHeaders("Authorization: private-token\n extra-private-token");
    expect(unsafe.ok).toBe(false);
    expect(JSON.stringify(unsafe)).not.toContain("private-token");
    expect(auditResponseHeaders(" ", "unknown").ok).toBe(false);
  });
});
