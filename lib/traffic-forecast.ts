export type TrafficCadence = "daily" | "weekly";
type DateClicks = { date: string; time: number; clicks: number };
export const minBandTrials = 12;
const day = 86_400_000;
const maxCsvLength = 256_000;
const maxRows = 1500;
const backtestLimit = 60;

function isoDay(date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return NaN;
  const instant = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === date ? instant : NaN;
}

// Standard comma-separated rows with optional quoted fields. No formulas, external fetches or parsing HTML.
function columns(line: string) {
  const result: string[] = [];
  let quoted = false;
  let closed = false;
  let field = "";
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === ",") { result.push(field.trim()); field = ""; closed = false; }
    else if (closed) {
      if (char.trim()) return null;
    } else if (char === '"') {
      if (field.trim()) return null;
      field = "";
      quoted = true;
    } else field += char;
  }
  return quoted ? null : [...result, field.trim()];
}

export function forecastTraffic(input: string, cadence: TrafficCadence) {
  if (input.length > maxCsvLength) return { state: "limit" } as const;
  const rows = input.trim().replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  if (rows.length > maxRows + 1) return { state: "limit" } as const;
  const header = columns(rows[0] ?? "")?.map(key => key.toLowerCase());
  if (!header || header.filter(key => key === "date").length !== 1 || header.filter(key => key === "clicks").length !== 1)
    return { state: "header" } as const;
  const dateColumn = header.indexOf("date"), clicksColumn = header.indexOf("clicks");
  const history: DateClicks[] = [];
  const seen = new Set<number>();
  for (let i = 1; i < rows.length; i++) {
    const fields = columns(rows[i]);
    const date = fields?.[dateColumn] ?? "";
    const timestamp = isoDay(date);
    const clicks = fields?.[clicksColumn] ?? "";
    if (fields?.length !== header.length || !Number.isFinite(timestamp) || !/^\d+$/.test(clicks) || !Number.isSafeInteger(Number(clicks)))
      return { state: "row", number: i + 1 } as const;
    if (seen.has(timestamp)) return { state: "duplicate", date } as const;
    seen.add(timestamp);
    history.push({ date, time: timestamp, clicks: Number(clicks) });
  }
  history.sort((a,b) => a.time - b.time);
  const spacing = cadence === "daily" ? day : 7 * day;
  for (let i = 1; i < history.length; i++) if (history[i].time - history[i-1].time !== spacing)
    return { state: "gap", from: history[i-1].date, to: history[i].date } as const;

  const lag = cadence === "daily" ? 7 : 1;
  const horizon = cadence === "daily" ? 7 : 4;
  const minimum = cadence === "daily" ? 14 : 8;
  if (history.length < minimum) return { state: "history", minimum } as const;

  // For each past origin, use only observations that existed before the origin.
  const checkBack = (lead: number) => {
    const checks = [];
    const lastOrigin = history.length - lead - 1;
    for (let origin = Math.max(lag - 1, lastOrigin - backtestLimit + 1); origin <= lastOrigin; origin++) {
      const baseline = history[origin - lag + 1 + (lead - 1) % lag].clicks;
      const actual = history[origin + lead];
      checks.push({ date: actual.date, actual: actual.clicks, predicted: baseline, error: Math.abs(actual.clicks - baseline) });
    }
    return checks;
  };
  const checks = checkBack(1);
  const mae = checks.reduce((total, row) => total + row.error, 0) / checks.length;
  const last = history[history.length - 1];
  const forecast = Array.from({ length: horizon }, (_, i) => {
    const predicted = history[history.length - lag + i % lag].clicks;
    const errors = checkBack(i + 1).map(check => check.error).sort((a,b) => a-b);
    const width = errors.length < minBandTrials ? null : errors[Math.ceil(errors.length * .8) - 1];
    return { date: new Date(last.time + spacing * (i + 1)).toISOString().slice(0, 10), predicted,
      band: width === null ? null : { low: Math.max(0, predicted - width), high: predicted + width, trials: errors.length } };
  });
  return { state: "ready", cadence, historySize: history.length, first: history[0].date, last: last.date, forecast,
    backtest: { mae, samples: checks.length, recent: checks.slice(-6) } } as const;
}
