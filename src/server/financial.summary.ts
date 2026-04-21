import type { BillItem, BillRecord } from "./bills.types";
import type { BillingCycle, SubscriptionRecord } from "./subscriptions.types";

export type MonthKey = `${number}-${string}`; // YYYY-MM

export type CategoryTotals = Record<string, number>;

export type CategoryChange = {
  category: string;
  current: number;
  previous: number;
  diff: number;
  pct: number | null; // null when previous is 0
  direction: "up" | "down" | "flat" | "new";
};

export type FinancialSummary = {
  currentMonthKey: MonthKey;
  previousMonthKey: MonthKey;
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  changes: CategoryChange[];
  healthScore: number; // 0-100
  healthBand: "excellent" | "good" | "ok" | "poor";
  healthReasons: string[];
  subscriptionCount: number;
  subscriptionMonthlyLoad: number;
  aiMonthlyInsights: string[];
  savingsOpportunities: string[];
  scoreBreakdown: Array<{ label: string; points: number }>;
  previousHealthScore: number | null;
  healthDelta: number | null;
  prediction: {
    nextMonthTotal: number;
    confidence: "low" | "medium" | "high";
    note: string;
  };
  spendingPersonality: {
    type: string;
    description: string;
  };
  proactiveAlert: string | null;
};

export type FinancialSummarySnapshotInput = {
  currentMonthKey: MonthKey;
  previousMonthKey: MonthKey;
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  beforePreviousTotals?: CategoryTotals;
  subscriptionCount?: number;
  subscriptionMonthlyLoad?: number;
  anomalyCount?: number;
};

function cycleToMonthlyAmount(amount: number, cycle: BillingCycle) {
  if (cycle === "weekly") return amount * 4.33;
  if (cycle === "yearly") return amount / 12;
  return amount;
}

function monthKeyFromDate(d: Date): MonthKey {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` as MonthKey;
}

function addMonths(d: Date, delta: number) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + delta);
  return x;
}

function sumItems(items: BillItem[] | undefined | null): CategoryTotals {
  const out: CategoryTotals = {};
  for (const it of items || []) {
    const cat = (it.category || "Other").trim() || "Other";
    const amt = Number.isFinite(it.amount) ? it.amount : 0;
    out[cat] = (out[cat] || 0) + amt;
  }
  return out;
}

function mergeTotals(a: CategoryTotals, b: CategoryTotals): CategoryTotals {
  const out: CategoryTotals = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] || 0) + v;
  }
  return out;
}

function totalAll(t: CategoryTotals) {
  return Object.values(t).reduce((s, v) => s + v, 0);
}

function computeChanges(current: CategoryTotals, previous: CategoryTotals): CategoryChange[] {
  const cats = new Set<string>([...Object.keys(current), ...Object.keys(previous)]);
  const rows: CategoryChange[] = [];

  for (const category of cats) {
    const c = current[category] || 0;
    const p = previous[category] || 0;
    if (c === 0 && p === 0) continue;

    const diff = c - p;
    let direction: CategoryChange["direction"] = "flat";
    if (p === 0 && c > 0) direction = "new";
    else if (diff > 0.0001) direction = "up";
    else if (diff < -0.0001) direction = "down";

    const pct = p === 0 ? null : (diff / p) * 100;
    rows.push({ category, current: c, previous: p, diff, pct, direction });
  }

  rows.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  return rows;
}

function buildAiMonthlyInsights(params: {
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  changes: CategoryChange[];
  subscriptionMonthlyLoad: number;
  subscriptionCount: number;
}): { insights: string[]; opportunities: string[] } {
  const insights: string[] = [];
  const opportunities: string[] = [];
  const curTotal = totalAll(params.currentTotals);
  const prevTotal = totalAll(params.previousTotals);

  if (prevTotal > 0) {
    const deltaPct = ((curTotal - prevTotal) / prevTotal) * 100;
    const direction = deltaPct >= 0 ? "increased" : "decreased";
    insights.push(
      `Overall spending ${direction} by ${Math.round(Math.abs(deltaPct))}% month-over-month.`,
    );
  } else if (curTotal > 0) {
    insights.push("This is your first month with enough data for full comparisons.");
  }

  const majorUp = params.changes
    .filter((c) => c.direction === "up" && (c.pct == null || c.pct > 15))
    .slice(0, 2);
  for (const c of majorUp) {
    insights.push(
      c.pct == null
        ? `${c.category} is a new cost this month.`
        : `${c.category} is up ${Math.round(Math.abs(c.pct))}% vs last month.`,
    );
  }

  const majorDown = params.changes.find((c) => c.direction === "down" && c.pct != null && c.pct > 15);
  if (majorDown && majorDown.pct != null) {
    insights.push(`${majorDown.category} dropped by ${Math.round(Math.abs(majorDown.pct))}% — good progress.`);
  }

  const highestCurrent = Object.entries(params.currentTotals).sort((a, b) => b[1] - a[1])[0];
  if (highestCurrent) {
    const [cat, amount] = highestCurrent;
    const share = curTotal > 0 ? (amount / curTotal) * 100 : 0;
    insights.push(`${cat} is your largest category (${Math.round(share)}% of this month’s spend).`);
  }

  if (params.subscriptionCount > 0) {
    insights.push(
      `You have ${params.subscriptionCount} active subscriptions (~₹${Math.round(
        params.subscriptionMonthlyLoad,
      )}/month).`,
    );
    if (params.subscriptionMonthlyLoad >= 1200) {
      opportunities.push("Review recurring subscriptions—pausing one or two can quickly reduce monthly burn.");
    }
  }

  const food = params.currentTotals["Food"] || 0;
  if (curTotal > 0 && food / curTotal > 0.4) {
    opportunities.push("Food is a high-share category; setting a weekly cap can stabilize month-end totals.");
  }

  const worstUp = params.changes.find((c) => c.direction === "up");
  if (worstUp) {
    opportunities.push(`Focus first on ${worstUp.category}; it has the strongest upward pressure this month.`);
  }

  if (opportunities.length === 0) {
    opportunities.push("Spending pattern is relatively stable—maintain consistency and track weekly check-ins.");
  }

  return { insights: insights.slice(0, 5), opportunities: opportunities.slice(0, 3) };
}

function computeHealthScore(params: {
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  changes: CategoryChange[];
  subscriptions: SubscriptionRecord[];
  anomalyCount?: number;
}): {
  score: number;
  band: FinancialSummary["healthBand"];
  reasons: string[];
  breakdown: Array<{ label: string; points: number }>;
} {
  let score = 100;
  const reasons: string[] = [];
  const breakdown: Array<{ label: string; points: number }> = [];

  const curTotal = totalAll(params.currentTotals);
  const prevTotal = totalAll(params.previousTotals);

  // Factor 1: month-over-month movement
  if (prevTotal > 0) {
    const delta = (curTotal - prevTotal) / prevTotal;
    if (delta > 0.2) {
      score -= 10;
      reasons.push("Spending increased more than 20% vs last month.");
      breakdown.push({ label: "Sudden month-over-month increase", points: -10 });
    } else if (delta < -0.1) {
      score += 10;
      reasons.push("Overall spending decreased vs last month.");
      breakdown.push({ label: "Improved month-over-month spend", points: 10 });
    }
  }

  // Factor 2: subscription count and load
  const unnecessarySubs = Math.max(0, params.subscriptions.length - 2);
  if (unnecessarySubs > 0) {
    const countPenalty = Math.min(25, unnecessarySubs * 5);
    score -= countPenalty;
    reasons.push("You have multiple subscriptions that may be unnecessary.");
    breakdown.push({ label: "Too many subscriptions", points: -countPenalty });
  }

  const trackedSubsMonthly = params.subscriptions.reduce(
    (sum, s) => sum + cycleToMonthlyAmount(s.amount, s.billingCycle),
    0,
  );
  if (trackedSubsMonthly > 0) {
    const subsPenalty = Math.min(15, Math.floor(trackedSubsMonthly / 800) * 5);
    if (subsPenalty > 0) {
      score -= subsPenalty;
      reasons.push("Tracked subscription load is high for your monthly budget.");
      breakdown.push({ label: "Subscription burden", points: -subsPenalty });
    }
  } else {
    const inferredSubs = params.currentTotals["Subscription"] || 0;
    if (inferredSubs > 0) {
      const penaltySteps = Math.min(4, Math.floor(inferredSubs / 500));
      const penalty = penaltySteps * 5;
      if (penalty > 0) {
        score -= penalty;
        reasons.push("Subscription spending is material this month.");
        breakdown.push({ label: "Subscription spending in bills", points: -penalty });
      }
    }
  }

  // Factor 3: category distribution (food-heavy / balanced)
  const food = params.currentTotals["Food"] || 0;
  if (curTotal > 0) {
    const foodShare = food / curTotal;
    if (foodShare > 0.3) {
      score -= 15;
      reasons.push("A large share of spending is food—often a lever to save.");
      breakdown.push({ label: "High food spending ratio", points: -15 });
    }

    const sortedShares = Object.values(params.currentTotals)
      .filter((v) => v > 0)
      .map((v) => v / curTotal)
      .sort((a, b) => b - a);
    const isBalanced = sortedShares.length >= 3 && (sortedShares[0] || 0) < 0.45;
    if (isBalanced) {
      score += 5;
      reasons.push("Spending looks relatively balanced across categories.");
      breakdown.push({ label: "Balanced category distribution", points: 5 });
    }
  }

  // Factor 4: worst category trend
  const worstUp = params.changes.find((c) => c.direction === "up" && c.pct != null && c.pct > 20);
  if (worstUp && worstUp.pct != null) {
    score -= 10;
    reasons.push(`${worstUp.category} spending increased sharply vs last month.`);
    breakdown.push({ label: `${worstUp.category} spike`, points: -10 });
  }

  // Factor 5: anomaly penalty
  if ((params.anomalyCount || 0) > 0) {
    score -= 10;
    reasons.push("Unusual spending patterns were detected in recent bills.");
    breakdown.push({ label: "Detected anomalies", points: -10 });
  }

  const normalized = Math.max(0, Math.min(100, Math.round(score)));
  const band: FinancialSummary["healthBand"] =
    normalized >= 80 ? "excellent" : normalized >= 60 ? "good" : normalized >= 40 ? "ok" : "poor";

  if (reasons.length === 0) reasons.push("No major risk flags detected from the available bill data.");
  if (breakdown.length === 0) breakdown.push({ label: "Stable spending pattern", points: 0 });

  return { score: normalized, band, reasons, breakdown };
}

function buildPrediction(params: {
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  changes: CategoryChange[];
}): FinancialSummary["prediction"] {
  const curTotal = totalAll(params.currentTotals);
  const prevTotal = totalAll(params.previousTotals);
  const growth = prevTotal > 0 ? (curTotal - prevTotal) / prevTotal : 0;
  const nextMonthTotal = Math.max(0, Math.round(curTotal * (1 + growth * 0.45)));
  const confidence: FinancialSummary["prediction"]["confidence"] =
    prevTotal <= 0 ? "low" : params.changes.length >= 3 ? "high" : "medium";
  const note =
    growth > 0.1
      ? "Current upward trend may continue unless major categories are controlled."
      : growth < -0.1
        ? "Recent reductions suggest next month can stay lower with consistency."
        : "Trend is relatively stable based on available two-month data.";
  return { nextMonthTotal, confidence, note };
}

function buildSpendingPersonality(params: {
  currentTotals: CategoryTotals;
  subscriptionMonthlyLoad: number;
}): FinancialSummary["spendingPersonality"] {
  const total = totalAll(params.currentTotals);
  const food = params.currentTotals["Food"] || 0;
  const util = params.currentTotals["Utilities"] || 0;
  if (total > 0 && food / total > 0.4) {
    return {
      type: "Convenience-driven spender",
      description:
        "You prioritize food and convenience purchases. Small weekly limits can unlock strong savings.",
    };
  }
  if (params.subscriptionMonthlyLoad > 1200) {
    return {
      type: "Subscription-heavy planner",
      description:
        "You rely on recurring services. Reviewing renewals monthly can improve financial flexibility.",
    };
  }
  if (total > 0 && util / total > 0.35) {
    return {
      type: "Essentials-focused spender",
      description:
        "Most spend is on utilities and core needs. Efficiency optimizations can improve score.",
    };
  }
  return {
    type: "Balanced spender",
    description:
      "Your spend is reasonably distributed. Continue tracking changes to keep this advantage.",
  };
}

function buildSyntheticSubscriptions(
  count: number,
  monthlyLoad: number,
): SubscriptionRecord[] {
  if (count <= 0 || monthlyLoad <= 0) return [];
  const each = monthlyLoad / count;
  const now = new Date().toISOString();
  const list: SubscriptionRecord[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      subscriptionId: `synthetic-${i}`,
      userId: "synthetic",
      name: `Synthetic subscription ${i + 1}`,
      amount: each,
      billingCycle: "monthly",
      nextBillingDate: now.slice(0, 10),
      category: "Other",
      reminderEnabled: false,
      createdAt: now,
    });
  }
  return list;
}

function buildFinancialSummaryCore(params: {
  currentMonthKey: MonthKey;
  previousMonthKey: MonthKey;
  currentTotals: CategoryTotals;
  previousTotals: CategoryTotals;
  beforePreviousTotals: CategoryTotals;
  subscriptions: SubscriptionRecord[];
  anomalyCount: number;
}): FinancialSummary {
  const {
    currentMonthKey,
    previousMonthKey,
    currentTotals,
    previousTotals,
    beforePreviousTotals,
    subscriptions,
    anomalyCount,
  } = params;
  const changes = computeChanges(currentTotals, previousTotals);
  const { score, band, reasons, breakdown } = computeHealthScore({
    currentTotals,
    previousTotals,
    changes,
    subscriptions,
    anomalyCount,
  });
  const previousChanges = computeChanges(previousTotals, beforePreviousTotals);
  const previousHealth = computeHealthScore({
    currentTotals: previousTotals,
    previousTotals: beforePreviousTotals,
    changes: previousChanges,
    subscriptions,
    anomalyCount: 0,
  }).score;
  const previousHealthScore =
    totalAll(previousTotals) > 0 || totalAll(beforePreviousTotals) > 0 ? previousHealth : null;
  const healthDelta = previousHealthScore == null ? null : score - previousHealthScore;
  const subscriptionMonthlyLoad = subscriptions.reduce(
    (sum, s) => sum + cycleToMonthlyAmount(s.amount, s.billingCycle),
    0,
  );
  const { insights, opportunities } = buildAiMonthlyInsights({
    currentTotals,
    previousTotals,
    changes,
    subscriptionMonthlyLoad,
    subscriptionCount: subscriptions.length,
  });
  const prediction = buildPrediction({ currentTotals, previousTotals, changes });
  const spendingPersonality = buildSpendingPersonality({
    currentTotals,
    subscriptionMonthlyLoad,
  });
  const topIncrease = changes.find((c) => c.direction === "up");
  const proactiveAlert = topIncrease
    ? topIncrease.pct == null
      ? `⚠️ New spend detected in ${topIncrease.category}. Review if this is recurring.`
      : `⚠️ ${topIncrease.category} spending increased by ${Math.round(Math.abs(topIncrease.pct))}%.`
    : null;

  return {
    currentMonthKey,
    previousMonthKey,
    currentTotals,
    previousTotals,
    changes,
    healthScore: score,
    healthBand: band,
    healthReasons: reasons,
    subscriptionCount: subscriptions.length,
    subscriptionMonthlyLoad,
    aiMonthlyInsights: insights,
    savingsOpportunities: opportunities,
    scoreBreakdown: breakdown,
    previousHealthScore,
    healthDelta,
    prediction,
    spendingPersonality,
    proactiveAlert,
  };
}

export function buildFinancialSummaryFromBills(
  bills: BillRecord[],
  subscriptions: SubscriptionRecord[] = [],
  now: Date = new Date(),
): FinancialSummary {
  const currentMonthKey = monthKeyFromDate(now);
  const previousMonthKey = monthKeyFromDate(addMonths(now, -1));

  let currentTotals: CategoryTotals = {};
  let previousTotals: CategoryTotals = {};
  let beforePreviousTotals: CategoryTotals = {};
  let currentMonthAnomalyCount = 0;
  const beforePreviousMonthKey = monthKeyFromDate(addMonths(now, -2));

  for (const b of bills) {
    if (b.status !== "complete") continue;
    const d = new Date(b.uploadedAt);
    const mk = monthKeyFromDate(d);
    const totalsFromBill =
      b.items && b.items.length > 0
        ? sumItems(b.items)
        : b.analytics?.categories
          ? { ...b.analytics.categories }
          : {};

    // If we only have billTotal but no categories, bucket as Other for comparisons.
    const billSpend =
      b.billTotal != null && Number.isFinite(b.billTotal)
        ? b.billTotal
        : b.analytics?.total != null && Number.isFinite(b.analytics.total)
          ? b.analytics.total
          : totalAll(totalsFromBill);

    const normalizedTotals =
      Object.keys(totalsFromBill).length > 0
        ? totalsFromBill
        : billSpend > 0
          ? { Other: billSpend }
          : {};

    if (mk === currentMonthKey) {
      currentTotals = mergeTotals(currentTotals, normalizedTotals);
      currentMonthAnomalyCount += b.analytics?.anomalies?.length || 0;
    } else if (mk === previousMonthKey) {
      previousTotals = mergeTotals(previousTotals, normalizedTotals);
    } else if (mk === beforePreviousMonthKey) {
      beforePreviousTotals = mergeTotals(beforePreviousTotals, normalizedTotals);
    }
  }

  return buildFinancialSummaryCore({
    currentMonthKey,
    previousMonthKey,
    currentTotals,
    previousTotals,
    beforePreviousTotals,
    subscriptions,
    anomalyCount: currentMonthAnomalyCount,
  });
}

export function buildFinancialSummaryFromSnapshot(
  input: FinancialSummarySnapshotInput,
): FinancialSummary {
  const syntheticSubs = buildSyntheticSubscriptions(
    Math.max(0, Math.floor(input.subscriptionCount || 0)),
    Math.max(0, Number(input.subscriptionMonthlyLoad || 0)),
  );
  return buildFinancialSummaryCore({
    currentMonthKey: input.currentMonthKey,
    previousMonthKey: input.previousMonthKey,
    currentTotals: input.currentTotals,
    previousTotals: input.previousTotals,
    beforePreviousTotals: input.beforePreviousTotals || {},
    subscriptions: syntheticSubs,
    anomalyCount: input.anomalyCount || 0,
  });
}

export function humanizeCategoryChange(c: CategoryChange): string {
  if (c.direction === "new") {
    return `New spending in ${c.category} this month.`;
  }
  if (c.direction === "flat") {
    return `${c.category} spending remained stable.`;
  }
  if (c.pct == null) {
    return `${c.category} spending ${c.direction === "up" ? "increased" : "decreased"}.`;
  }
  const pct = Math.round(Math.abs(c.pct));
  if (c.direction === "up") {
    return `${c.category} spending increased by ${pct}%.`;
  }
  return `${c.category} spending decreased by ${pct}%.`;
}

export function buildExplainMyBillText(summary: FinancialSummary): string {
  const curTotal = totalAll(summary.currentTotals);
  const prevTotal = totalAll(summary.previousTotals);

  const topCat = Object.entries(summary.currentTotals).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topCatAmt = topCat ? summary.currentTotals[topCat] || 0 : 0;

  const biggestChange = summary.changes[0];
  const changeSentence = biggestChange ? humanizeCategoryChange(biggestChange) : "";

  const bandWord =
    summary.healthBand === "excellent"
      ? "excellent"
      : summary.healthBand === "good"
        ? "good"
        : summary.healthBand === "ok"
          ? "okay"
          : "needs attention";

  return [
    `Your financial health score is ${summary.healthScore}/100 (${bandWord}).`,
    curTotal > 0
      ? `This month’s tracked spend is about ₹${Math.round(curTotal)} across your bills.`
      : `I don’t have enough completed bill data for ${summary.currentMonthKey} yet.`,
    topCat
      ? `Most of this month’s categorized spend is ${topCat} (about ₹${Math.round(topCatAmt)}).`
      : "",
    prevTotal > 0
      ? `Compared to last month (about ₹${Math.round(prevTotal)}), overall activity ${curTotal > prevTotal ? "increased" : curTotal < prevTotal ? "decreased" : "is similar"}.`
      : "",
    changeSentence ? `Notable change: ${changeSentence}` : "",
    summary.healthReasons[0] ? `Why: ${summary.healthReasons[0]}` : "",
    summary.aiMonthlyInsights[0] ? `AI insight: ${summary.aiMonthlyInsights[0]}` : "",
    summary.savingsOpportunities[0] ? `Next best action: ${summary.savingsOpportunities[0]}` : "",
    "Tip: upload bills consistently so month-to-month comparisons stay accurate.",
  ]
    .filter(Boolean)
    .join(" ");
}
