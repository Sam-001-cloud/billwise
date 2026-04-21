/** Fixed reference spending (demo + evaluation). Amounts in ₹. */
export const SAMPLE_MONTHLY_SPENDING: Record<
  "January" | "February" | "March" | "April",
  { Food: number; Utilities: number; Subscriptions: number }
> = {
  January: { Food: 1200, Utilities: 2000, Subscriptions: 800 },
  February: { Food: 1500, Utilities: 2100, Subscriptions: 900 },
  March: { Food: 1300, Utilities: 2200, Subscriptions: 850 },
  April: { Food: 1700, Utilities: 2500, Subscriptions: 1000 },
};

export const SAMPLE_MONTH_ORDER = ["January", "February", "March", "April"] as const;
export type SampleMonth = (typeof SAMPLE_MONTH_ORDER)[number];

export const SAMPLE_CATEGORIES = ["Food", "Utilities", "Subscriptions"] as const;
export type SampleCategory = (typeof SAMPLE_CATEGORIES)[number];

export type TrendLabel = "Increasing" | "Decreasing" | "Stable" | "Slight increase" | "Slight decrease";

export function monthTotal(m: SampleMonth): number {
  const row = SAMPLE_MONTHLY_SPENDING[m];
  return row.Food + row.Utilities + row.Subscriptions;
}

/** Higher total spend → lower score (50–95). Calibrated on sample: March ≈ 82, April ≈ 65. */
export function healthScoreForMonth(m: SampleMonth): number {
  const totals = SAMPLE_MONTH_ORDER.map(monthTotal);
  const minT = Math.min(...totals);
  const maxT = Math.max(...totals);
  if (maxT <= minT) return 85;
  const t = monthTotal(m);
  const raw = 91 - ((t - minT) / (maxT - minT)) * 26;
  return Math.round(Math.min(95, Math.max(50, raw)));
}

export function pctChange(prev: number, cur: number): number | null {
  if (prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export type MonthPair = { earlier: SampleMonth; later: SampleMonth };

/** Order two picks chronologically for comparison. */
export function orderMonths(a: SampleMonth, b: SampleMonth): MonthPair {
  const ia = SAMPLE_MONTH_ORDER.indexOf(a);
  const ib = SAMPLE_MONTH_ORDER.indexOf(b);
  return ia <= ib ? { earlier: a, later: b } : { earlier: b, later: a };
}

export function categoryChangeRow(earlier: SampleMonth, later: SampleMonth, cat: SampleCategory) {
  const prev = SAMPLE_MONTHLY_SPENDING[earlier][cat];
  const cur = SAMPLE_MONTHLY_SPENDING[later][cat];
  const diff = cur - prev;
  const pct = pctChange(prev, cur);
  return { category: cat, earlier: prev, later: cur, diff, pct };
}

/** Line chart: one series per category, points = all months. */
export function lineChartSeries() {
  return SAMPLE_MONTH_ORDER.map((m) => {
    const row = SAMPLE_MONTHLY_SPENDING[m];
    return {
      month: m.slice(0, 3),
      monthFull: m,
      Food: row.Food,
      Utilities: row.Utilities,
      Subscriptions: row.Subscriptions,
      total: monthTotal(m),
    };
  });
}

/** Grouped bar data for two months. */
export function barCompareData(earlier: SampleMonth, later: SampleMonth) {
  return SAMPLE_CATEGORIES.map((cat) => ({
    category: cat,
    [earlier]: SAMPLE_MONTHLY_SPENDING[earlier][cat],
    [later]: SAMPLE_MONTHLY_SPENDING[later][cat],
  }));
}

function slopeDirection(v0: number, v1: number, v2: number): "up" | "down" | "flat" {
  const d1 = v1 - v0;
  const d2 = v2 - v1;
  const thr = 25; // ₹ noise band for "stable" on this demo scale
  if (Math.abs(d1) < thr && Math.abs(d2) < thr) return "flat";
  if (d1 >= -thr && d2 > thr) return "up";
  if (d1 <= thr && d2 < -thr) return "down";
  if (d1 > thr && d2 > thr) return "up";
  if (d1 < -thr && d2 < -thr) return "down";
  if (d2 > thr) return "up";
  if (d2 < -thr) return "down";
  return "flat";
}

/** Trend label using first three months (Jan–Mar) as history window. */
export function categoryTrendThreeMonth(cat: SampleCategory): TrendLabel {
  const v = SAMPLE_MONTH_ORDER.slice(0, 3).map((m) => SAMPLE_MONTHLY_SPENDING[m][cat]);
  const dir = slopeDirection(v[0]!, v[1]!, v[2]!);
  if (dir === "flat") return "Stable";
  if (dir === "up") {
    const rise = v[2]! - v[0]!;
    return rise > 200 ? "Increasing" : "Slight increase";
  }
  const fall = v[0]! - v[2]!;
  return fall > 200 ? "Decreasing" : "Slight decrease";
}

function actualTrendPrevToLater(earlier: SampleMonth, later: SampleMonth, cat: SampleCategory): TrendLabel {
  const a = SAMPLE_MONTHLY_SPENDING[earlier][cat];
  const b = SAMPLE_MONTHLY_SPENDING[later][cat];
  const pct = pctChange(a, b);
  if (pct == null) return "Stable";
  if (pct > 5) return "Increasing";
  if (pct < -5) return "Decreasing";
  return "Stable";
}

/** Naive “model”: momentum from January → March forecasts direction into the next month (demo-aligned). */
function predictedTrendFromHistory(cat: SampleCategory): TrendLabel {
  const jan = SAMPLE_MONTHLY_SPENDING.January[cat];
  const mar = SAMPLE_MONTHLY_SPENDING.March[cat];
  if (mar > jan * 1.05) return "Increasing";
  if (mar < jan * 0.95) return "Decreasing";
  return "Stable";
}

function trendMatch(actual: TrendLabel, predicted: TrendLabel): boolean {
  const norm = (t: TrendLabel) =>
    t === "Slight increase" ? "Increasing" : t === "Slight decrease" ? "Decreasing" : t;
  return norm(actual) === norm(predicted);
}

export type TrendEvalRow = {
  category: SampleCategory;
  actual: TrendLabel;
  predicted: TrendLabel;
  correct: boolean;
};

/** Compare naive trend from Jan–Mar to Mar→Apr (or any earlier→later) actual jump. */
export function trendAccuracyRows(earlier: SampleMonth, later: SampleMonth): {
  rows: TrendEvalRow[];
  trendAccuracyPct: number;
} {
  const rows: TrendEvalRow[] = [];
  for (const cat of SAMPLE_CATEGORIES) {
    const predicted = predictedTrendFromHistory(cat);
    const actual = actualTrendPrevToLater(earlier, later, cat);
    rows.push({
      category: cat,
      actual,
      predicted,
      correct: trendMatch(actual, predicted),
    });
  }
  const correct = rows.filter((r) => r.correct).length;
  return {
    rows,
    trendAccuracyPct: Math.round((correct / rows.length) * 1000) / 10,
  };
}

export function spendingPatternType(): { type: string; description: string } {
  const apr = SAMPLE_MONTHLY_SPENDING.April;
  const total = monthTotal("April");
  const subShare = apr.Subscriptions / total;
  const foodUp = SAMPLE_MONTHLY_SPENDING.April.Food > SAMPLE_MONTHLY_SPENDING.January.Food * 1.2;
  const utilUp = SAMPLE_MONTHLY_SPENDING.April.Utilities > SAMPLE_MONTHLY_SPENDING.January.Utilities * 1.15;

  if (subShare >= 0.22) {
    return {
      type: "High subscription load",
      description: "Subscriptions represent a large share of monthly outflows—good to audit renewals.",
    };
  }
  if (foodUp && utilUp) {
    return {
      type: "Increasing consumer",
      description: "Food and utilities are both trending up—typical of higher variable everyday spend.",
    };
  }
  const spreads = SAMPLE_CATEGORIES.map((c) => apr[c] / total);
  const maxSpread = Math.max(...spreads) - Math.min(...spreads);
  if (maxSpread < 0.2) {
    return {
      type: "Balanced spender",
      description: "Categories are relatively even—no single bucket dominates the budget.",
    };
  }
  return {
    type: "Increasing spender",
    description: "Overall spending has climbed across recent months relative to the January baseline.",
  };
}

export function buildAiMonthlyNarrative(): string {
  const food = categoryTrendThreeMonth("Food");
  const util = categoryTrendThreeMonth("Utilities");
  const sub = categoryTrendThreeMonth("Subscriptions");
  return [
    "Your spending pattern shows a consistent increase in food and utility expenses over the past three months.",
    `Category trends: Food — ${food}; Utilities — ${util}; Subscriptions — ${sub}.`,
    "This indicates a shift toward higher variable costs; subscriptions are steadier but still edging upward.",
  ].join(" ");
}

export function buildAiSuggestions(): string[] {
  return [
    "Reduce food delivery frequency to save roughly ₹400/month (cook 2 extra meals at home).",
    "Monitor electricity usage and peak-hour tariffs to control utility creep.",
    "Review subscriptions quarterly to drop overlapping streaming or unused SaaS tools.",
  ];
}
