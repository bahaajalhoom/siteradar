import type { Audit, AuditPage, Finding, Severity } from "./types";

const severityRank: Record<Severity, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

function webUrl(value: string, base: string) {
  if (!value.trim()) return;
  try {
    const url = new URL(value, base);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      url.hash = "";
      return url.href;
    }
  } catch { /* A malformed URL has no matching page snapshot. */ }
}

function affectsSearch(finding: Finding) {
  return finding.category === "SEO" || finding.category === "GEO readiness" ||
    (finding.category === "Technical" && /^(SEO-|CRAWL-|AR-HREFLANG-|TECH-VIEWPORT-)/.test(finding.rule));
}

export function buildProReport(audit: Audit) {
  const snapshots = new Map<string, AuditPage>();
  for (const page of audit.pages) {
    const url = webUrl(page.url, audit.url);
    if (url) snapshots.set(url, page);
  }

  const findings = audit.findings.map(finding => ({
    finding,
    pages: [...new Set(finding.pages.filter(page => page.trim()).map(page => webUrl(page, audit.url) ?? page))]
      .map(url => {
        const snapshot = snapshots.get(url);
        return snapshot ? { url, snapshot } : { url };
      }),
  })).sort((a, b) => severityRank[a.finding.severity] - severityRank[b.finding.severity] ||
    Number(a.finding.kind === "Needs review") - Number(b.finding.kind === "Needs review") ||
    b.pages.length - a.pages.length);

  const repairs = findings.filter(({ finding }) =>
    affectsSearch(finding) && finding.evidence.trim() && finding.recommendation.trim());

  const review = audit.semanticReview;
  const sources = new Map(review?.sources?.map(source => [source.id, source.url]));
  const editorial = review?.status === "completed" ? (review.keywords ?? []).flatMap(item => {
    const url = webUrl(sources.get(item.source) ?? "", audit.url);
    return url && item.phrase.trim() && item.quote.trim() ? [{ ...item, url }] : [];
  }) : [];

  return { findings, repairs, editorial, editorialSummary: editorial.length ? review?.summary?.trim() : undefined };
}

export const proReportLogoLimits = { bytes: 1024 * 1024, dimension: 2048 };

function jpegSize(bytes: Uint8Array, header: DataView) {
  if (header.getUint16(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset++] !== 0xff) return null;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) return null;
    const length = header.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) return null;
    // Frame markers carry dimensions. C4, C8, and CC describe other JPEG segments.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (length < 8) return null;
      return { width: header.getUint16(offset + 5), height: header.getUint16(offset + 3) };
    }
    offset += length;
  }
  return null;
}

export function readProReportLogoSize(bytes: Uint8Array, mime: string) {
  if (bytes.length < 4 || bytes.length > proReportLogoLimits.bytes) return null;
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let size = null;
  if (mime === "image/png" && bytes.length >= 24 && header.getUint32(0) === 0x89504e47 &&
      header.getUint32(4) === 0x0d0a1a0a && header.getUint32(8) === 13 && header.getUint32(12) === 0x49484452) {
    size = { width: header.getUint32(16), height: header.getUint32(20) };
  } else if (mime === "image/jpeg") {
    size = jpegSize(bytes, header);
  }
  const max = proReportLogoLimits.dimension;
  return size && size.width > 0 && size.width <= max && size.height > 0 && size.height <= max ? size : null;
}
