export const MAX_BACKLINK_CSV_BYTES = 5 * 1024 * 1024;
export const MAX_BACKLINK_CSV_ROWS = 25_000;
export const BACKLINK_CONCENTRATION_THRESHOLD = 20;

export type Backlink = { sourceUrl: string; targetUrl: string };
export type BacklinkFlag = "linkConcentration" | "ipAddress";
type ReferringDomain = { domain: string; links: number; flags: BacklinkFlag[] };
type DiscardedRows = { invalid: number; outsideSite: number; internal: number; duplicates: number };

export type BacklinkSnapshot = {
  links: Backlink[];
  domains: ReferringDomain[];
  discarded: DiscardedRows;
};

export type BacklinkImportError = "invalidSite" | "fileTooLarge" | "missingColumns" | "malformedCsv"
  | "tooManyRows" | "wrongSite" | "noUsableRows";

type ImportResult = { ok: true; snapshot: BacklinkSnapshot } | { ok: false; error: BacklinkImportError };

const SOURCE_HEADERS = ["sourceurl", "referringpageurl", "referringurl", "linkingpageurl", "linkingpage", "sourcepageurl", "sourcepage", "referringpage", "source"];
const TARGET_HEADERS = ["targeturl", "targetpageurl", "targetpage", "destinationurl", "destinationpageurl", "linkedpageurl", "linkedpage", "target"];

function webUrl(value: string): URL | null {
  const text = value.trim();
  if (!/^https?:\/\/[^/]/i.test(text) || /[\u0000-\u0020\u007f\\]/.test(text)) return null;
  try {
    const url = new URL(text);
    if (url.username || url.password) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function referringHost(hostname: string) {
  return hostname.replace(/\.$/, "").replace(/^www\./, "");
}

export function backlinkSite(value: string) {
  const text = value.trim();
  const url = webUrl(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  return url ? referringHost(url.hostname) : null;
}

export function isBacklinkSiteHost(host: string, site: string) {
  const domain = referringHost(host);
  return domain === site || domain.endsWith(`.${site}`);
}

class MalformedCsv extends Error {}

function* csvRecords(csv: string, delimiter: string): Generator<string[]> {
  let index = csv.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (index < csv.length) {
    const row: string[] = [];
    while (true) {
      if (csv[index] === '"') {
        const start = ++index;
        let end = csv.indexOf('"', start);
        while (end !== -1 && csv[end + 1] === '"') end = csv.indexOf('"', end + 2);
        if (end === -1) throw new MalformedCsv();
        row.push(csv.slice(start, end).replaceAll('""', '"'));
        index = end + 1;
        while (csv[index] === " ") index++;
      } else {
        const start = index;
        while (index < csv.length && csv[index] !== delimiter && csv[index] !== "\r" && csv[index] !== "\n") {
          if (csv[index] === '"') throw new MalformedCsv();
          index++;
        }
        row.push(csv.slice(start, index));
      }

      if (csv[index] === delimiter) {
        index++;
        continue;
      }
      if (csv[index] === "\r") index++;
      else if (csv[index] !== "\n" && index < csv.length) throw new MalformedCsv();
      if (csv[index] === "\n") index++;
      break;
    }
    if (row.length > 1 || row[0].trim()) yield row;
  }
}

function headerIndex(header: string[], aliases: string[]) {
  for (const alias of aliases) {
    const index = header.indexOf(alias);
    if (index >= 0) return index;
  }
  return -1;
}

function backlinkColumns(csv: string) {
  for (const delimiter of [",", ";", "\t"]) {
    const records = csvRecords(csv, delimiter);
    try {
      const first = records.next();
      if (first.done) continue;
      const header = first.value.map((cell) => cell.toLowerCase().replace(/[^a-z0-9]/g, ""));
      const source = headerIndex(header, SOURCE_HEADERS);
      const target = headerIndex(header, TARGET_HEADERS);
      if (source >= 0 && target >= 0) return { records, source, target, width: header.length };
    } catch (error) {
      // Quoted headers from another delimiter can appear malformed on this pass.
      if (!(error instanceof MalformedCsv)) throw error;
    }
  }
  return null;
}

function linkIdentity(link: Backlink) {
  return `${link.sourceUrl}\n${link.targetUrl}`;
}

function domainFlags(domain: string, links: number) {
  const flags: BacklinkFlag[] = [];
  if (links >= BACKLINK_CONCENTRATION_THRESHOLD) flags.push("linkConcentration");
  if (domain.startsWith("[") || /^(?:\d+\.){3}\d+$/.test(domain)) flags.push("ipAddress");
  return flags;
}

export function parseBacklinkCsv(csv: string, targetSite: string): ImportResult {
  const site = backlinkSite(targetSite);
  if (!site) return { ok: false, error: "invalidSite" };
  if (csv.length > MAX_BACKLINK_CSV_BYTES || new TextEncoder().encode(csv).byteLength > MAX_BACKLINK_CSV_BYTES) {
    return { ok: false, error: "fileTooLarge" };
  }

  const columns = backlinkColumns(csv);
  if (!columns) return { ok: false, error: "missingColumns" };

  const discarded: DiscardedRows = { invalid: 0, outsideSite: 0, internal: 0, duplicates: 0 };
  const links = new Map<string, Backlink>();
  const counts = new Map<string, number>();
  let rows = 0;

  try {
    for (const row of columns.records) {
      if (++rows > MAX_BACKLINK_CSV_ROWS) return { ok: false, error: "tooManyRows" };
      const source = row.length === columns.width ? webUrl(row[columns.source]) : null;
      const target = row.length === columns.width ? webUrl(row[columns.target]) : null;
      if (!source || !target) {
        discarded.invalid++;
        continue;
      }
      if (!isBacklinkSiteHost(target.hostname, site)) {
        discarded.outsideSite++;
        continue;
      }
      if (isBacklinkSiteHost(source.hostname, site)) {
        discarded.internal++;
        continue;
      }

      const link = { sourceUrl: source.href, targetUrl: target.href };
      const identity = linkIdentity(link);
      if (links.has(identity)) {
        discarded.duplicates++;
        continue;
      }
      links.set(identity, link);
      const domain = referringHost(source.hostname);
      counts.set(domain, (counts.get(domain) ?? 0) + 1);
    }
  } catch (error) {
    if (!(error instanceof MalformedCsv)) throw error;
    return { ok: false, error: "malformedCsv" };
  }

  if (rows && !links.size) {
    return { ok: false, error: discarded.outsideSite ? "wrongSite" : "noUsableRows" };
  }
  const domains = Array.from(counts, ([domain, links]) => ({ domain, links, flags: domainFlags(domain, links) }))
    .sort((a, b) => b.links - a.links || a.domain.localeCompare(b.domain));
  return { ok: true, snapshot: { links: [...links.values()], domains, discarded } };
}

function linksAbsentFrom(links: Backlink[], other: Backlink[]) {
  const identities = new Set(other.map(linkIdentity));
  return links.filter((link) => !identities.has(linkIdentity(link)));
}

export function compareBacklinkSnapshots(current?: BacklinkSnapshot, previous?: BacklinkSnapshot) {
  const currentDomains = new Map(current?.domains.map((entry) => [entry.domain, entry]));
  const previousDomains = new Map(previous?.domains.map((entry) => [entry.domain, entry]));
  const domains = Array.from(new Set([...currentDomains.keys(), ...previousDomains.keys()]), (domain) => ({
    domain,
    current: currentDomains.get(domain)?.links ?? 0,
    previous: previousDomains.get(domain)?.links ?? 0,
    flags: currentDomains.get(domain)?.flags ?? [],
  })).sort((a, b) => b.current - a.current || b.previous - a.previous || a.domain.localeCompare(b.domain));

  return {
    newLinks: current && previous ? linksAbsentFrom(current.links, previous.links) : null,
    lostLinks: current && previous ? linksAbsentFrom(previous.links, current.links) : null,
    domains,
  };
}

export function compareBacklinkCompetitor(current: BacklinkSnapshot, competitor: BacklinkSnapshot) {
  const projectDomains = new Set(current.domains.map(({ domain }) => domain));
  const competitorOnlyDomains = competitor.domains.filter(({ domain }) => !projectDomains.has(domain));
  const sharedDomains = competitor.domains.length - competitorOnlyDomains.length;
  const examples = new Map<string, Backlink[]>();
  const indexed = new Set(competitorOnlyDomains.map(({ domain }) => domain));
  for (const link of competitor.links) {
    const parsed = webUrl(link.sourceUrl);
    if (!parsed) continue;
    const host = referringHost(parsed.hostname);
    if (!indexed.has(host)) continue;
    const rows = examples.get(host) ?? [];
    if (rows.length >= 3) continue;
    rows.push(link);
    examples.set(host, rows);
  }
  return { sharedDomains, projectOnlyDomains: current.domains.length - sharedDomains,
    competitorOnlyDomains: competitorOnlyDomains.map(domain => ({...domain, examples: examples.get(domain.domain) ?? []})) };

}
