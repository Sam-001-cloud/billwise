import type { BillRecord } from "./bills.types";

type MonthPoint = {
  monthKey: string;
  totals: Record<string, number>;
  total: number;
};

type AnomalyRow = {
  category: string;
  expected: number;
  actual: number;
  zScore: number;
  isAnomaly: boolean;
};

type PredictionRow = {
  category: string;
  linearRegression: number;
  movingAverage: number;
};

type BudgetRow = {
  category: string;
  current: number;
  recommended: number;
};

export type AdvancedInsights = {
  months: MonthPoint[];
  anomalies: {
    alerts: string[];
    rows: AnomalyRow[];
    chart: Array<{ monthKey: string; total: number; isAnomaly: boolean }>;
  };
  prediction: {
    nextMonthTotalLinear: number;
    nextMonthTotalMovingAverage: number;
    chart: Array<{ monthKey: string; actual: number; predictedLinear: number | null }>;
    byCategory: PredictionRow[];
  };
  budget: {
    estimatedIncome: number;
    rows: BudgetRow[];
    potentialSavings: number;
  };
};

const CORE_CATEGORIES = ["Food", "Utilities", "Subscription"] as const;

function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function sumValues(obj: Record<string, number>): number {
  return Object.values(obj).reduce((s, v) => s + v, 0);
}

function mean(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((s, v) => s + v, 0) / nums.length;
}

function std(nums: number[]): number {
  if (nums.length <= 1) return 0;
  const m = mean(nums);
  const variance = mean(nums.map((v) => (v - m) ** 2));
  return Math.sqrt(variance);
}

function linearRegressionPredict(values: number[]): number {
  if (values.length === 0) return 0;
  if (values.length === 1) return values[0]!;
  const xs = values.map((_, i) => i + 1);
  const ys = values;
  const xBar = mean(xs);
  const yBar = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - xBar) * (ys[i]! - yBar);
    den += (xs[i]! - xBar) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = yBar - slope * xBar;
  const nextX = xs.length + 1;
  return Math.max(0, intercept + slope * nextX);
}

function movingAverage(values: number[], window = 3): number {
  if (values.length === 0) return 0;
  const slice = values.slice(Math.max(0, values.length - window));
  return mean(slice);
}

function monthlyTotalsFromBills(bills: BillRecord[], now: Date): MonthPoint[] {
  const byMonth = new Map<string, Record<string, number>>();
  for (const bill of bills) {
    if (bill.status !== "complete") continue;
    const d = new Date(bill.uploadedAt);
    const mk = monthKeyFromDate(d);
    const existing = byMonth.get(mk) || {};
    if (bill.items && bill.items.length > 0) {
      for (const it of bill.items) {
        const cat = (it.category || "Other").trim() || "Other";
        const amount = Number.isFinite(it.amount) ? it.amount : 0;
        existing[cat] = (existing[cat] || 0) + amount;
      }
    } else if (bill.analytics?.categories) {
      for (const [cat, amount] of Object.entries(bill.analytics.categories)) {
        existing[cat] = (existing[cat] || 0) + (Number.isFinite(amount) ? amount : 0);
      }
    } else if (bill.billTotal && Number.isFinite(bill.billTotal)) {
      existing.Other = (existing.Other || 0) + bill.billTotal;
    }
    byMonth.set(mk, existing);
  }

  // Ensure at least 6 trailing months exist.
  const monthKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now);
    d.setMonth(d.getMonth() - i);
    const mk = monthKeyFromDate(d);
    monthKeys.push(mk);
    if (!byMonth.has(mk)) byMonth.set(mk, {});
  }

  return monthKeys.map((mk) => {
    const totals = byMonth.get(mk) || {};
    return { monthKey: mk, totals, total: sumValues(totals) };
  });
}

export function buildAdvancedInsightsFromBills(
  bills: BillRecord[],
  now: Date = new Date(),
): AdvancedInsights {
  const months = monthlyTotalsFromBills(bills, now);
  const current = months[months.length - 1]!;
  const history = months.slice(0, -1);
  const historyTotals = history.map((m) => m.total);
  const historyMean = mean(historyTotals);
  const historyStd = std(historyTotals);
  const totalZ = historyStd === 0 ? 0 : (current.total - historyMean) / historyStd;

  const anomalyRows: AnomalyRow[] = CORE_CATEGORIES.map((category) => {
    const hist = history.map((m) => m.totals[category] || 0);
    const expected = mean(hist);
    const s = std(hist);
    const actual = current.totals[category] || 0;
    const z = s === 0 ? 0 : (actual - expected) / s;
    return {
      category,
      expected: Math.round(expected),
      actual: Math.round(actual),
      zScore: Math.round(z * 100) / 100,
      isAnomaly: z > 2,
    };
  });

  const anomalyAlerts = anomalyRows
    .filter((r) => r.isAnomaly)
    .map((r) => `⚠️ ${r.category} spending unusually high (${Math.round(((r.actual - r.expected) / Math.max(1, r.expected)) * 100)}%)`);
  if (totalZ > 2) {
    anomalyAlerts.push("⚠️ Total monthly spending spike detected");
  }

  const predictionByCategory: PredictionRow[] = CORE_CATEGORIES.map((category) => {
    const series = months.map((m) => m.totals[category] || 0);
    return {
      category,
      linearRegression: Math.round(linearRegressionPredict(series)),
      movingAverage: Math.round(movingAverage(series, 3)),
    };
  });
  const nextLinearTotal = Math.round(
    predictionByCategory.reduce((s, row) => s + row.linearRegression, 0),
  );
  const nextMovingTotal = Math.round(
    predictionByCategory.reduce((s, row) => s + row.movingAverage, 0),
  );

  const budgetRows: BudgetRow[] = CORE_CATEGORIES.map((category) => {
    const series = months.map((m) => m.totals[category] || 0);
    const m = mean(series);
    const s = std(series);
    const recommended = Math.max(0, Math.round(m - 0.2 * s));
    return {
      category,
      current: Math.round(current.totals[category] || 0),
      recommended,
    };
  });

  const estimatedIncome = Math.max(
    1,
    Math.round(Math.max(current.total * 1.25, nextLinearTotal * 1.2)),
  );
  const rawBudgetTotal = budgetRows.reduce((s, r) => s + r.recommended, 0);
  let scaledBudgetRows = budgetRows;
  if (rawBudgetTotal > estimatedIncome) {
    const factor = estimatedIncome / rawBudgetTotal;
    scaledBudgetRows = budgetRows.map((r) => ({
      ...r,
      recommended: Math.round(r.recommended * factor),
    }));
  }
  const potentialSavings = scaledBudgetRows.reduce(
    (s, r) => s + Math.max(0, r.current - r.recommended),
    0,
  );

  return {
    months,
    anomalies: {
      alerts: anomalyAlerts,
      rows: anomalyRows,
      chart: months.map((m) => ({
        monthKey: m.monthKey,
        total: Math.round(m.total),
        isAnomaly: historyStd > 0 && (m.total - historyMean) / historyStd > 2,
      })),
    },
    prediction: {
      nextMonthTotalLinear: nextLinearTotal,
      nextMonthTotalMovingAverage: nextMovingTotal,
      chart: months.map((m) => ({
        monthKey: m.monthKey,
        actual: Math.round(m.total),
        predictedLinear: null,
      })),
      byCategory: predictionByCategory,
    },
    budget: {
      estimatedIncome,
      rows: scaledBudgetRows,
      potentialSavings: Math.round(potentialSavings),
    },
  };
}
