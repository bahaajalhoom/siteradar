export const experimentCohorts = ["control", "test"] as const;
export const experimentPeriods = ["before", "after"] as const;
export type ExperimentCohort = typeof experimentCohorts[number];
export type ExperimentPeriod = typeof experimentPeriods[number];
export type ExperimentCounts = { clicks: number; impressions: number };
type PeriodRange = { start: string; end: string };
export type SeoExperiment = {
  periods: Record<ExperimentPeriod, PeriodRange>;
  counts: Record<ExperimentCohort, Record<ExperimentPeriod, ExperimentCounts>>;
};
const day = 86_400_000;

function dateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const parsed = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value ? parsed : NaN;
}

export function analyzeSeoExperiment(input: SeoExperiment) {
  const { before, after } = input.periods;
  const [a, b, c, d] = [before.start, before.end, after.start, after.end].map(dateOnly);
  if (![a, b, c, d].every(Number.isFinite) || b < a || d < c || c <= b || b - a !== d - c)
    return { state: "periods" } as const;
  for (const cohort of experimentCohorts) for (const period of experimentPeriods) {
    const { clicks, impressions } = input.counts[cohort][period];
    if (!Number.isSafeInteger(clicks) || !Number.isSafeInteger(impressions) || clicks < 0 || impressions <= 0 || clicks > impressions)
      return { state: "counts", cohort, period } as const;
  }
  const measure = ({ before, after }: SeoExperiment["counts"]["test"]) => {
    const ctrBefore = before.clicks / before.impressions;
    const ctrAfter = after.clicks / after.impressions;
    return { before: ctrBefore, after: ctrAfter, delta: ctrAfter - ctrBefore };
  };
  const control = measure(input.counts.control);
  const test = measure(input.counts.test);
  return { state: "ready", daysPerPeriod: (b - a) / day + 1, control, test,
    differenceInDifferences: test.delta - control.delta } as const;
}
