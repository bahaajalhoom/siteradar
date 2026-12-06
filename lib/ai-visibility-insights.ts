export const AI_VISIBILITY_ENGINES = {
  chatgpt: "ChatGPT",
  gemini: "Gemini",
  claude: "Claude",
  perplexity: "Perplexity",
  grok: "Grok",
  copilot: "Copilot",
  google_ai_mode: "Google AI Mode",
} as const;

export type AiVisibilityEngine = keyof typeof AI_VISIBILITY_ENGINES;
export const AI_VISIBILITY_TONES = ["positive", "neutral", "negative", "mixed"] as const;
export type AiVisibilityTone = typeof AI_VISIBILITY_TONES[number];
export type AiVisibilityToneReview = { label: AiVisibilityTone; quote: string; brandAlias: string };

const observationStates = ["observed", "answer_unavailable", "citations_unavailable", "provider_unavailable"] as const;
export type AiVisibilityObservation = {
  engine: AiVisibilityEngine;
  query: string;
  checkedAt: string;
  source: "manual" | "provider";
  status: typeof observationStates[number];
  citations: string[];
  answer?: string;
  toneReview?: AiVisibilityToneReview;
  country?: string;
  language?: string;
};

const asRecord = (input: unknown) => input !== null && typeof input === "object" && !Array.isArray(input)
  ? input as Record<string, unknown> : null;

const fold = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();

export function normalizeAiVisibilityDomain(value: string) {
  const domain = value.trim().toLowerCase().replace(/\.$/u, "");
  if (!domain || domain.length > 253 || /[\s:@/%?#\\]/u.test(domain)) return null;
  try {
    const host = new URL("https://" + domain).hostname.replace(/^www\./u, "");
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/u.test(host) ||
        /\.(?:local|localhost|internal|onion)$/u.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

function normalizeCitation(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        !normalizeAiVisibilityDomain(url.hostname)) return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

function normalizeDate(value: unknown) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/u.test(value)) return null;
  const timestamp = Date.parse(value);
  const day = Date.parse(value.slice(0, 10));
  if (!Number.isFinite(timestamp) || !Number.isFinite(day) ||
      new Date(day).toISOString().slice(0, 10) !== value.slice(0, 10) || /T24:/u.test(value)) return null;
  return new Date(timestamp).toISOString();
}

export function normalizeAiVisibilityObservation(value: unknown): AiVisibilityObservation | null {
  const input = asRecord(value);
  if (!input || typeof input.engine !== "string" || !Object.hasOwn(AI_VISIBILITY_ENGINES, input.engine) ||
      typeof input.query !== "string" || !input.query.trim() || input.query.trim().length > 240 ||
      (input.source !== "manual" && input.source !== "provider") ||
      typeof input.status !== "string" || !observationStates.some(status => status === input.status)) return null;
  const checkedAt = normalizeDate(input.checkedAt);
  if (!checkedAt) return null;

  let status = input.status as AiVisibilityObservation["status"];
  const citations: string[] = [];
  if (status === "observed" || status === "citations_unavailable") {
    const provided = Array.isArray(input.citations) ? input.citations.slice(0, 100) : [];
    const cleaned = provided.map(normalizeCitation);
    citations.push(...new Set(cleaned.filter((url): url is string => url !== null)));
    // Only an explicitly captured and fully parseable citation list can support a negative.
    if (!Array.isArray(input.citations) || input.citations.length > 100 || cleaned.some(url => url === null)) status = "citations_unavailable";
  }
  const answer = (status === "observed" || status === "citations_unavailable") &&
    typeof input.answer === "string" && input.answer.trim().length <= 24000 ? input.answer.trim() || undefined : undefined;
  const rawReview = asRecord(input.toneReview);
  const toneReview = rawReview && typeof rawReview.brandAlias === "string" && answer
    ? validateAiVisibilityToneReview(answer, rawReview.label, rawReview.quote, [rawReview.brandAlias])
    : null;
  const country = typeof input.country === "string" && /^[a-z]{2}$/i.test(input.country) ? input.country.toUpperCase() : undefined;
  const language = typeof input.language === "string" && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(input.language)
    ? input.language.toLowerCase() : undefined;
  return {
    engine: input.engine as AiVisibilityEngine, query: input.query.trim(), checkedAt,
    source: input.source, status, citations, ...(answer ? { answer } : {}), ...(toneReview ? { toneReview } : {}),
    ...(country ? { country } : {}), ...(language ? { language } : {}),
  };
}

const matchHost = (url: string, domain: string) => {
  const hostname = new URL(url).hostname.replace(/\.$/u, "");
  return hostname === domain || hostname.endsWith("." + domain);
};

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

function brandMentionMatcher(aliases: readonly string[]) {
  const normalized = [...new Set(aliases.map(fold).filter(value => value.length > 0 && value.length <= 100))].slice(0, 30);
  if (!normalized.length) return null;
  const pattern = new RegExp("(?<![\\p{L}\\p{M}\\p{N}_])(?:" + normalized.map(escape).join("|") + ")(?![\\p{L}\\p{M}\\p{N}_])", "u");
  return (answer: string) => {
    const plainAnswer = answer
      .replace(/https?:\/\/[^\s<>)\]]+/giu, " ")
      .replace(/\b(?:[a-z0-9-]+\.)+(?:[a-z][a-z0-9-]{1,62})(?=$|[^a-z0-9-])/giu, " ");
    return pattern.test(fold(plainAnswer));
  };
}

export function validateAiVisibilityToneReview(answer: string, label: unknown, quote: unknown, aliases: readonly string[]): AiVisibilityToneReview | null {
  if (!AI_VISIBILITY_TONES.some(tone => tone === label) || typeof quote !== "string") return null;
  const exactQuote = quote.trim();
  if (!exactQuote || exactQuote.length > 600 || !answer.includes(exactQuote)) return null;
  const brandAlias = aliases.slice(0, 30).find(alias =>
    brandMentionMatcher([alias])?.(exactQuote) && brandMentionMatcher([alias])?.(answer));
  return brandAlias ? { label: label as AiVisibilityTone, quote: exactQuote, brandAlias: brandAlias.trim() } : null;
}

export function aiVisibilityToneStatus(row: AiVisibilityObservation, aliases: readonly string[]) {
  if (!row.answer) return { state: "answer_unavailable" } as const;
  const matcher = brandMentionMatcher(aliases);
  if (!matcher) return { state: "alias_needed" } as const;
  if (!matcher(row.answer)) return { state: "not_mentioned" } as const;
  const review = row.toneReview;
  if (!review || !aliases.some(alias => fold(alias) === fold(review.brandAlias)) ||
      !validateAiVisibilityToneReview(row.answer, review.label, review.quote, [review.brandAlias])) {
    return { state: "not_reviewed" } as const;
  }
  return { state: "reviewed", review } as const;
}

export function aiVisibilityObservationKey(row: AiVisibilityObservation) {
  return JSON.stringify([row.engine, fold(row.query), row.checkedAt, row.country ?? "", row.language ?? ""]);
}

const evidenceRank = (observation: AiVisibilityObservation) =>
  (observation.status === "observed" ? 8 : observation.status === "citations_unavailable" ? 4 : 0) +
  (observation.source === "provider" ? 2 : 0) + (observation.answer ? 1 : 0);

export function analyzeAiVisibility(input: readonly unknown[], {
  siteDomain, brandAliases = [], competitorDomains = [],
}: {
  siteDomain: string;
  brandAliases?: readonly string[];
  competitorDomains?: readonly string[];
}) {
  const observationsByKey = new Map<string, AiVisibilityObservation>();
  for (const item of input) {
    const observation = normalizeAiVisibilityObservation(item);
    if (!observation) continue;
    const key = aiVisibilityObservationKey(observation);
    const existing = observationsByKey.get(key);
    if (!existing || evidenceRank(observation) > evidenceRank(existing)) observationsByKey.set(key, observation);
  }
  const observations = [...observationsByKey.values()].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
  const site = normalizeAiVisibilityDomain(siteDomain);
  const competitors = [...new Set(competitorDomains.map(normalizeAiVisibilityDomain).filter((domain): domain is string => !!domain &&
    !!site && domain !== site && !domain.endsWith("." + site) && !site.endsWith("." + domain)))].slice(0, 20);
  const isMentioned = brandMentionMatcher(brandAliases);
  const citationGaps: {
    engine: AiVisibilityEngine;
    query: string;
    checkedAt: string;
    country?: string;
    language?: string;
    competitors: { domain: string; urls: string[] }[];
  }[] = [];

  const engines = (Object.keys(AI_VISIBILITY_ENGINES) as AiVisibilityEngine[]).map(engine => {
    const rows = observations.filter(row => row.engine === engine);
    let citationChecks = 0;
    let cited = 0;
    let partiallyCited = 0;
    let mentionChecks = 0;
    let mentioned = 0;
    for (const row of rows) {
      if (isMentioned && row.answer) {
        mentionChecks++;
        if (isMentioned(row.answer)) mentioned++;
      }
      if (!site) continue;
      const found = row.citations.some(url => matchHost(url, site));
      // Keep partial positives as evidence without biasing the complete-sample rate.
      if (row.status !== "observed") {
        if (found) partiallyCited++;
        continue;
      }
      citationChecks++;
      if (found) {
        cited++;
        continue;
      }
      const hits = competitors.map(domain => ({ domain, urls: row.citations.filter(url => matchHost(url, domain)) }))
        .filter(competitor => competitor.urls.length > 0);
      if (hits.length) citationGaps.push({ engine, query: row.query, checkedAt: row.checkedAt, country: row.country, language: row.language, competitors: hits });
    }
    return {
      engine, total: rows.length, citationChecks, cited, partiallyCited, citationRate: citationChecks ? cited / citationChecks : null,
      mentionChecks, mentioned, mentionRate: mentionChecks ? mentioned / mentionChecks : null,
    };
  });
  citationGaps.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
  return { observations, engines, citationGaps };
}

/** Build repeat history without comparing incomplete citation lists or uncertain locales. */
export function aiVisibilityPromptHistory(observations: readonly AiVisibilityObservation[], siteDomain: string) {
  const groups = new Map<string, Map<string, AiVisibilityObservation>>();
  for (const row of observations) {
    const key = JSON.stringify([row.engine, fold(row.query), row.country ?? "", row.language ?? ""]);
    const samples = groups.get(key) ?? new Map<string, AiVisibilityObservation>();
    const saved = samples.get(row.checkedAt);
    if (!saved || evidenceRank(row) > evidenceRank(saved)) samples.set(row.checkedAt, row);
    groups.set(key, samples);
  }
  const domain = normalizeAiVisibilityDomain(siteDomain);
  const citedSite = (row: AiVisibilityObservation) => domain
    ? row.citations.some(url => matchHost(url, domain)) : null;
  return [...groups.entries()].flatMap(([key, samples]) => {
    const captures = [...samples.values()].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
    const newest = captures[0];
    if (captures.length < 2) return [];
    const [latest, earlier] = captures.filter(row => row.status === "observed");
    const comparableLocale = !!(newest.country && newest.language);
    const comparison = comparableLocale && latest && earlier ? {
      latest: {checkedAt: latest.checkedAt, siteCited: citedSite(latest), count: latest.citations.length},
      earlier: {checkedAt: earlier.checkedAt, siteCited: citedSite(earlier), count: earlier.citations.length},
      added: latest.citations.filter(url => !earlier.citations.includes(url)),
      removed: earlier.citations.filter(url => !latest.citations.includes(url)),
    } : null;
    return [{key, newest, captures, comparableLocale, comparison}];
  }).sort((a, b) => b.newest.checkedAt.localeCompare(a.newest.checkedAt));
}

export const visibilityMinimum = {captureCount:3, utcDays:2} as const;
export type VisibilityFrequency = "setup_needed"|"not_measured"|"insufficient"|"always"|"sometimes"|"not_observed";

function frequency(observations: readonly {at:string; seen:boolean}[], enabled: boolean) {
  const total=observations.length;
  const days=new Set(observations.map(item=>item.at.slice(0,10))).size;
  const hits=observations.filter(item=>item.seen).length;
  let state:VisibilityFrequency;
  if(!enabled)state="setup_needed";
  else if(!total)state="not_measured";
  else if(total<visibilityMinimum.captureCount||days<visibilityMinimum.utcDays)state="insufficient";
  else state=hits===0?"not_observed":hits===total?"always":"sometimes";
  return {state,hits,total,days};
}

/** Rates describe the supplied samples only. A citation needs complete source evidence,
 * while an identifiable brand mention needs the answer text, independently. */
export function assessVisibilityFrequency(observations: readonly AiVisibilityObservation[], siteDomain:string,
  aliases:readonly string[], useBrandPrompts = false) {
  const site=normalizeAiVisibilityDomain(siteDomain);
  const namesBrand=brandMentionMatcher(aliases);
  const promptsSite=(prompt:string)=>{
    if(namesBrand?.(prompt))return true;
    if(!site)return false;
    return (prompt.match(/(?:[\p{L}\p{N}-]+\.)+[\p{L}\p{N}-]{2,}/gu)??[]).some(host=>{
      const assumed=normalizeAiVisibilityDomain(host);
      return !!assumed && (assumed===site || assumed.endsWith("."+site));
    });
  };
  const prior=new Map<string,AiVisibilityObservation>();
  for(const row of observations) {
    const key=aiVisibilityObservationKey(row);
    const previous=prior.get(key);
    if(!previous||evidenceRank(row)>evidenceRank(previous))prior.set(key,row);
  }
  return (Object.keys(AI_VISIBILITY_ENGINES) as AiVisibilityEngine[]).map(engine=>{
    const rows=[...prior.values()].filter(row=>row.engine===engine);
    const eligible=useBrandPrompts?rows:rows.filter(row=>!promptsSite(row.query));
    return {
      engine, omittedPrompted:rows.length-eligible.length,
      partialPositive:site?eligible.filter(row=>row.status==="citations_unavailable" &&
        row.citations.some(url=>matchHost(url,site))).length:0,
      citations:frequency(site?eligible.filter(row=>row.status==="observed").map(row=>({
        at:row.checkedAt,seen:row.citations.some(url=>matchHost(url,site)),
      })):[],!!site),
      mentions:frequency(namesBrand?eligible.flatMap(row=>row.answer?[{
        at:row.checkedAt,seen:namesBrand(row.answer),
      }]:[]):[],!!namesBrand),
    };
  });
}
