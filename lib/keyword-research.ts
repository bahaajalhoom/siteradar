import { configuredKeywordSnapshots } from "./search-insights";
import type { Audit, RankRecord } from "./types";

export const MAX_KEYWORD_CSV_BYTES = 1024 * 1024;
const MAX_KEYWORD_CSV_ROWS = 2000;

export type KeywordMetrics = {
  keyword: string;
  monthlyVolume: number | null;
  cpc: number | null;
  difficulty: number | null;
  currency: string;
  source: string;
  market: string;
  filename: string;
  months: { month: string; volume: number }[];
};

export type KeywordCsvError =
  | "fileTooLarge" | "tooManyRows" | "missingColumns" | "malformedCsv"
  | "invalidRow" | "duplicateKeyword" | "empty";

type CsvImport =
  | { ok: true; rows: KeywordMetrics[] }
  | { ok: false; error: KeywordCsvError; record?: number };

export function keywordIdentity(keyword: string) {
  return keyword.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
}

class MalformedCsv extends Error {}

function* csvRecords(text: string): Generator<string[]> {
  let index = text.startsWith("\uFEFF") ? 1 : 0;
  while (index < text.length) {
    const record: string[] = [];
    do {
      if (text[index] === '"') {
        const start = ++index;
        let end = text.indexOf('"', start);
        while (end !== -1 && text[end + 1] === '"') end = text.indexOf('"', end + 2);
        if (end === -1) throw new MalformedCsv();
        record.push(text.slice(start, end).replaceAll('""', '"').trim());
        index = end + 1;
        while (text[index] === " ") index++;
      } else {
        const start = index;
        while (index < text.length && text[index] !== "," && text[index] !== "\r" && text[index] !== "\n") {
          if (text[index] === '"') throw new MalformedCsv();
          index++;
        }
        record.push(text.slice(start, index).trim());
      }
      if (text[index] !== ",") break;
      index++;
    } while (true);

    if (text[index] === "\r") index++;
    else if (index < text.length && text[index] !== "\n") throw new MalformedCsv();
    if (text[index] === "\n") index++;
    if (record.length > 1 || record[0]) yield record;
  }
}

function numericValue(value: string, integer: boolean, max = Number.MAX_SAFE_INTEGER) {
  if (!value) return null;
  const decimal = value
    .replace(/[٠-٩۰-۹]/g, digit => String("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(digit) % 10))
    .replaceAll("٫", ".")
    .replaceAll("٬", ",");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(decimal)) return NaN;
  const number = Number(decimal.replaceAll(",", ""));
  return number <= max && (!integer || Number.isSafeInteger(number)) ? number : NaN;
}

export function parseKeywordMetricsCsv(csv: string, filename: string): CsvImport {
  if (new TextEncoder().encode(csv).byteLength > MAX_KEYWORD_CSV_BYTES) {
    return { ok: false, error: "fileTooLarge" };
  }
  const rows: KeywordMetrics[] = [];
  const seen = new Set<string>();
  let record = 1;
  try {
    const records = csvRecords(csv);
    const first = records.next();
    if (first.done) return { ok: false, error: "empty" };
    const header = first.value.map(column => column.toLowerCase());
    const columns = new Map(header.map((column, index) => [column, index]));
    const monthColumns = [...columns.keys()].filter(column => /^\d{4}-(0[1-9]|1[0-2])$/.test(column)).sort();
    if (columns.size !== header.length || !columns.has("keyword") ||
        !["monthly_volume", "cpc", "difficulty", ...monthColumns].some(column => columns.has(column))) {
      return { ok: false, error: "missingColumns" };
    }

    for (const values of records) {
      record++;
      if (rows.length >= MAX_KEYWORD_CSV_ROWS) return { ok: false, error: "tooManyRows" };
      const get = (column: string) => values[columns.get(column) ?? -1] ?? "";
      const keyword = get("keyword");
      const monthlyVolume = numericValue(get("monthly_volume"), true);
      const cpc = numericValue(get("cpc"), false);
      const difficulty = numericValue(get("difficulty"), false, 100);
      const currency = get("currency").toUpperCase();
      const months = monthColumns.flatMap(month => {
        const volume = numericValue(get(month), true);
        return volume === null ? [] : [{ month, volume }];
      });
      const metrics = [monthlyVolume, cpc, difficulty, ...months.map(month => month.volume)];
      if (values.length !== header.length || !keyword || keyword.length > 300 ||
          (currency && !/^[A-Z]{3}$/.test(currency)) ||
          metrics.every(value => value === null) || metrics.some(Number.isNaN)) {
        return { ok: false, error: "invalidRow", record };
      }
      const key = keywordIdentity(keyword);
      if (seen.has(key)) return { ok: false, error: "duplicateKeyword", record };
      seen.add(key);
      rows.push({
        keyword, monthlyVolume, cpc, difficulty, currency, filename,
        source: get("source"), market: get("market"), months,
      });
    }
  } catch (error) {
    if (!(error instanceof MalformedCsv)) throw error;
    return { ok: false, error: "malformedCsv" };
  }
  return rows.length ? { ok: true, rows } : { ok: false, error: "empty" };
}

const intentRules = [
  ["transactional", /\b(?:buy|order|book|subscribe|purchase)\b|(?:^| )(?:شراء|اشتري|احجز|حجز|اشترك)(?= |$)/u],
  ["commercial", /\b(?:best|compare|comparison|reviews?|vs|prices?|pricing)\b|(?:^| )(?:افضل|مقارنه|مراجعه|مراجعات|سعر|اسعار)(?= |$)/u],
  ["informational", /\b(?:how|what|why|guide|tutorial|meaning)\b|(?:^| )(?:كيف|ما هو|ما هي|دليل|شرح|معني|طريقه)(?= |$)/u],
  ["navigational", /\b(?:login|log in|sign in|official site)\b|(?:^| )(?:تسجيل الدخول|الموقع الرسمي)(?= |$)/u],
] as const;

function topicForm(keyword: string) {
  return keywordIdentity(keyword.normalize("NFKC"))
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ة/gu, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function inferIntent(keyword: string) {
  const normalized = topicForm(keyword);
  for (const [kind, rule] of intentRules) {
    const cue = rule.exec(normalized)?.[0].trim();
    if (cue) return { kind, cue };
  }
  return { kind: "unknown" as const, cue: null };
}

const stopWords = new Set(
  "the a an of in to for on and or near me with is what how why best buy guide review compare login في من الي علي عن مع او هو هي ما كيف دليل شرح افضل شراء سعر مقارنه مراجعات طريقه".split(" "),
);

function topicTerms(keyword: string) {
  return new Set(topicForm(keyword).split(" ")
    .map(term => term.replace(/^(?:[وفبك]?ال|لل)(?=\p{Script=Arabic}{3})/u, ""))
    .filter(term => term.length >= 3 && /\p{L}/u.test(term) && !stopWords.has(term)));
}

type RankedPage = { url: string; position: number };
type Ranking = {
  position: number | null;
  url: string | null;
  checkedAt: string;
  searched: number;
  hasOrganicResults: boolean;
  coverageNote?: string;
  context: RankRecord["context"];
  relatedSearches?: string[];
  relatedQuestions?: string[];
  pages: RankedPage[];
};

function webUrl(value: string) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url : null;
}

const siteHost = (hostname: string) => hostname.replace(/^www\./, "").replace(/\.$/, "");
const validPosition = (position: number | null): position is number =>
  position !== null && Number.isInteger(position) && position > 0;

function readRanking(rank: RankRecord | undefined, auditUrl: string): Ranking | null {
  if (!rank || rank.error || !Number.isFinite(Date.parse(rank.checkedAt))) return null;
  const { checkedAt, searched, context, coverageNote } = rank;
  if (context?.queryDisplayed && keywordIdentity(context.queryDisplayed) !== keywordIdentity(rank.phrase)) return null;

  const site = webUrl(auditUrl);
  if (!site) return null;
  const host = siteHost(site.hostname);
  const isOwn = (url: URL) => {
    const candidate = siteHost(url.hostname);
    return candidate === host || candidate.endsWith(`.${host}`);
  };
  const ownPages = new Map<string, RankedPage>();
  let hasOrganicResults = false;
  for (const result of rank.results ?? []) {
    const url = webUrl(result.url);
    if (!url || !validPosition(result.position)) continue;
    hasOrganicResults = true;
    if (!isOwn(url)) continue;
    const key = JSON.stringify([siteHost(url.hostname), url.port, url.pathname, url.search]);
    const previous = ownPages.get(key);
    if (!previous || result.position < previous.position) {
      ownPages.set(key, { url: result.url, position: result.position });
    }
  }

  const pages = [...ownPages.values()].sort((a, b) => a.position - b.position || compareText(a.url, b.url));
  const legacyUrl = !rank.results?.length && rank.url ? webUrl(rank.url) : null;
  const best = pages[0] ?? (rank.url && legacyUrl && isOwn(legacyUrl) && validPosition(rank.position)
    ? { url: rank.url, position: rank.position }
    : null);
  if (!best && !hasOrganicResults) return null;
  return {
    position: best?.position ?? null, url: best?.url ?? null, checkedAt, searched,
    context, coverageNote, pages, hasOrganicResults,
    relatedSearches: rank.relatedSearches,
    relatedQuestions: rank.relatedQuestions,
  };
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function recurringPeakMonths(months: KeywordMetrics["months"]) {
  const volumesByYear = new Map<number, Map<number, number>>();
  for (const { month, volume } of months) {
    const [year, monthNumber] = month.split("-").map(Number);
    const volumes = volumesByYear.get(year) ?? new Map<number, number>();
    volumes.set(monthNumber, volume);
    volumesByYear.set(year, volumes);
  }
  const fullYears = [...volumesByYear.entries()].filter(([, year]) => year.size === 12)
    .sort(([a], [b]) => b - a);
  const [latest, previous] = fullYears;
  if (!latest || !previous || latest[0] - previous[0] !== 1) return null;

  const highMonths = (year: Map<number, number>) => {
    const mean = [...year.values()].reduce((sum, volume) => sum + volume, 0) / 12;
    return [...year].filter(([, volume]) => mean > 0 && volume >= mean * 1.25).map(([month]) => month);
  };
  const previousHigh = new Set(highMonths(previous[1]));
  return highMonths(latest[1]).filter(month => previousHigh.has(month)).sort((a, b) => a - b);
}

export function buildKeywordResearch(audit?: Audit | null, metrics: readonly KeywordMetrics[] = []) {
  const keys = new Map<string, string>();
  const rankings = new Map<string, Ranking>();
  if (audit && !audit.synthetic) {
    const snapshots = configuredKeywordSnapshots(audit);
    for (const keyword of audit.config.keywords) {
      const key = keywordIdentity(keyword);
      if (!key) continue;
      const ranking = readRanking(snapshots.get(keyword), audit.url);
      const existing = rankings.get(key);
      if (!keys.has(key) || (ranking && (!existing || Date.parse(ranking.checkedAt) > Date.parse(existing.checkedAt)))) {
        keys.set(key, keyword);
        if (ranking) rankings.set(key, ranking);
      }
    }
  }

  const imported = new Map(metrics.map(row => [keywordIdentity(row.keyword), row]));
  for (const [key, row] of imported) {
    if (!keys.has(key)) keys.set(key, row.keyword);
  }

  const rows = [...keys].sort(([a], [b]) => compareText(a, b)).map(([key, keyword]) => {
    const metrics = imported.get(key) ?? null;
    return {
      key, keyword, intent: inferIntent(keyword), ranking: rankings.get(key) ?? null, metrics,
      peakMonths: metrics?.months.length ? recurringPeakMonths(metrics.months) : null,
    };
  });

  const terms = new Map<string, string[]>();
  for (const { keyword } of rows) {
    for (const term of topicTerms(keyword)) {
      const keywords = terms.get(term) ?? [];
      keywords.push(keyword);
      terms.set(term, keywords);
    }
  }
  const topics = [...terms].filter(([, keywords]) => keywords.length > 1)
    .map(([term, keywords]) => ({ term, keywords }))
    .sort((a, b) => b.keywords.length - a.keywords.length || compareText(a.term, b.term));
  const overlaps = rows.flatMap(({ keyword, ranking }) =>
    ranking && ranking.pages.length > 1 ? [{ ...ranking, keyword }] : [],
  );

  return { rows, topics, overlaps };
}

export type KeywordMetricSort = "keyword" | "monthlyVolume" | "cpc" | "difficulty";
type KeywordResearchRow = ReturnType<typeof buildKeywordResearch>["rows"][number];

export function compareKeywordMetrics(rows: readonly KeywordResearchRow[], sourceMarket: string, sort: KeywordMetricSort) {
  const keyOf = (m: KeywordMetrics) => m.market && m.source ? JSON.stringify([m.market.toLowerCase(),m.source.toLowerCase()]) : "";
  const groups = new Map<string,{key:string; market:string; source:string}>();
  for (const row of rows) {
    if (!row.metrics) continue;
    const key=keyOf(row.metrics);
    if (key && !groups.has(key)) groups.set(key,{key,market:row.metrics.market,source:row.metrics.source});
  }
  const selected=groups.has(sourceMarket)?sourceMarket:"";
  const filtered=rows.filter(row=>!selected || (row.metrics && keyOf(row.metrics)===selected));
  const currencies=new Set(filtered.flatMap(row=>row.metrics?.cpc != null ? [row.metrics.currency] : []));
  const comparableCpc=currencies.size===1&&!currencies.has("");
  const effectiveSort=selected && (sort!=="cpc" || comparableCpc) ? sort:"keyword";
  const sorted=[...filtered].sort((a,b)=>{
    if(effectiveSort==="keyword")return compareText(a.key,b.key);
    const left=a.metrics?.[effectiveSort],right=b.metrics?.[effectiveSort];
    if(left==null&&right==null)return compareText(a.key,b.key);
    if(left==null)return 1;
    if(right==null)return -1;
    const difference=left-right;
    return (effectiveSort==="difficulty"?difference:-difference)||compareText(a.key,b.key);
  });
  return {rows:sorted,groups:[...groups.values()],selected,effectiveSort,comparableCpc};
}
