"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, GitCompare, LayoutDashboard, MessageCircle, Sparkles, TrendingUp, Upload } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { cn } from "@/lib/cn";

type MeRes = {
  userId: string;
  email: string;
  name: string;
};

type BillRow = {
  billId: string;
  originalFilename: string;
  uploadedAt: string;
  status: string;
  total: number | null;
};

type SubscriptionRow = {
  subscriptionId: string;
  amount: number;
  billingCycle: "monthly" | "weekly" | "yearly";
};

type CategoryChange = {
  category: string;
  current: number;
  previous: number;
  diff: number;
  pct: number | null;
  direction: "up" | "down" | "flat" | "new";
};

type FinancialSummary = {
  currentMonthKey: string;
  previousMonthKey: string;
  currentTotals: Record<string, number>;
  previousTotals: Record<string, number>;
  changes: CategoryChange[];
  healthScore: number;
  healthBand: "excellent" | "good" | "ok" | "poor";
  healthReasons: string[];
  scoreBreakdown: Array<{ label: string; points: number }>;
  previousHealthScore: number | null;
  healthDelta: number | null;
  prediction: { nextMonthTotal: number; confidence: "low" | "medium" | "high"; note: string };
  spendingPersonality: { type: string; description: string };
  proactiveAlert: string | null;
  aiMonthlyInsights: string[];
  savingsOpportunities: string[];
};

export default function DashboardPage() {
  const router = useRouter();
  const userId = useUserId({ redirectTo: "/login" });
  const [me, setMe] = React.useState<MeRes | null>(null);
  const [bills, setBills] = React.useState<BillRow[]>([]);
  const [subscriptions, setSubscriptions] = React.useState<SubscriptionRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [compare, setCompare] = React.useState(false);
  const [summary, setSummary] = React.useState<FinancialSummary | null>(null);
  const [baseSummary, setBaseSummary] = React.useState<FinancialSummary | null>(null);
  const [summaryError, setSummaryError] = React.useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = React.useState(false);
  const [whatIfLoading, setWhatIfLoading] = React.useState(false);
  const [editMode, setEditMode] = React.useState(false);
  const [editableCurrent, setEditableCurrent] = React.useState<Record<string, number>>({});
  const [editablePrevious, setEditablePrevious] = React.useState<Record<string, number>>({});
  const [explainOpen, setExplainOpen] = React.useState(false);
  const [explainText, setExplainText] = React.useState<string>("");
  const [explainShown, setExplainShown] = React.useState<string>("");
  const [explainLoading, setExplainLoading] = React.useState(false);
  const [explainNonce, setExplainNonce] = React.useState(0);
  const [explainQuestion, setExplainQuestion] = React.useState("");
  const [showScoreDetails, setShowScoreDetails] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function load() {
      try {
        const [meRes, billsRes, subsRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/bills", { cache: "no-store" }),
          fetch("/api/subscriptions", { cache: "no-store" }),
        ]);

        if (!meRes.ok) {
          throw new Error("Failed to load profile");
        }
        const meJson = (await meRes.json()) as MeRes;

        if (!billsRes.ok) {
          const j = (await billsRes.json()) as { error?: string };
          throw new Error(j.error || "Failed to load bills");
        }
        if (!subsRes.ok) {
          const j = (await subsRes.json()) as { error?: string };
          throw new Error(j.error || "Failed to load subscriptions");
        }
        const billsJson = (await billsRes.json()) as { bills?: BillRow[] };
        const subsJson = (await subsRes.json()) as { subscriptions?: SubscriptionRow[] };

        if (cancelled) return;
        setMe(meJson);
        setBills(billsJson.bills || []);
        setSubscriptions(subsJson.subscriptions || []);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load dashboard");
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  React.useEffect(() => {
    if (!compare) {
      setSummary(null);
      setSummaryError(null);
      setSummaryLoading(false);
      return;
    }
    if (!userId) return;

    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(null);
    fetch("/api/finance/summary", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { summary?: FinancialSummary; error?: string };
        if (!r.ok) throw new Error(j.error || "Failed to load summary");
        return j.summary;
      })
      .then((s) => {
        if (cancelled) return;
        setSummary(s || null);
        setBaseSummary(s || null);
      })
      .catch((e) => {
        if (cancelled) return;
        setSummary(null);
        setSummaryError(e instanceof Error ? e.message : "Failed to load summary");
      })
      .finally(() => {
        if (cancelled) return;
        setSummaryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [compare, userId]);

  React.useEffect(() => {
    if (!summary) return;
    setEditableCurrent(summary.currentTotals || {});
    setEditablePrevious(summary.previousTotals || {});
  }, [summary]);

  React.useEffect(() => {
    if (!explainOpen) {
      setExplainText("");
      setExplainShown("");
      setExplainLoading(false);
      return;
    }
    if (!summary) return;

    let cancelled = false;
    setExplainLoading(true);
    setExplainShown("");
    fetch("/api/finance/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ summary, nonce: explainNonce, question: explainQuestion }),
    })
      .then(async (r) => {
        const j = (await r.json()) as { text?: string; error?: string };
        if (!r.ok) throw new Error(j.error || "Failed to explain");
        return String(j.text || "");
      })
      .then((t) => {
        if (cancelled) return;
        setExplainText(t);
      })
      .catch((e) => {
        if (cancelled) return;
        setExplainText(e instanceof Error ? e.message : "Failed to explain");
      })
      .finally(() => {
        if (cancelled) return;
        setExplainLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [explainOpen, explainNonce, explainQuestion, summary]);

  React.useEffect(() => {
    if (!explainText) return;
    setExplainShown("");
    let i = 0;
    const id = window.setInterval(() => {
      i += 2;
      setExplainShown(explainText.slice(0, i));
      if (i >= explainText.length) {
        window.clearInterval(id);
      }
    }, 18);
    return () => window.clearInterval(id);
  }, [explainText]);

  const totalBills = bills.length;
  const totalSpending = bills.reduce(
    (sum, b) => sum + (b.total == null ? 0 : b.total),
    0,
  );
  const subscriptionsMonthlyLoad = subscriptions.reduce((sum, s) => {
    if (s.billingCycle === "weekly") return sum + s.amount * 4.33;
    if (s.billingCycle === "yearly") return sum + s.amount / 12;
    return sum + s.amount;
  }, 0);

  // Simple derived data for charts
  const monthly = React.useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const b of bills) {
      if (!b.total) continue;
      const d = new Date(b.uploadedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      byMonth.set(key, (byMonth.get(key) || 0) + b.total);
    }
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => ({ label: k, value: v }));
  }, [bills]);

  const editableCategories = React.useMemo(() => {
    const keys = new Set<string>([
      ...Object.keys(editableCurrent || {}),
      ...Object.keys(editablePrevious || {}),
    ]);
    return Array.from(keys).sort((a, b) => a.localeCompare(b));
  }, [editableCurrent, editablePrevious]);

  async function runWhatIfPrediction() {
    if (!summary) return;
    setWhatIfLoading(true);
    setSummaryError(null);
    try {
      const res = await fetch("/api/finance/what-if", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentMonthKey: summary.currentMonthKey,
          previousMonthKey: summary.previousMonthKey,
          currentTotals: editableCurrent,
          previousTotals: editablePrevious,
          subscriptionCount: summary.subscriptionCount,
          subscriptionMonthlyLoad: summary.subscriptionMonthlyLoad,
          anomalyCount: summary.proactiveAlert ? 1 : 0,
        }),
      });
      const j = (await res.json()) as { summary?: FinancialSummary; error?: string };
      if (!res.ok) throw new Error(j.error || "Failed to update prediction");
      if (j.summary) setSummary(j.summary);
    } catch (e) {
      setSummaryError(e instanceof Error ? e.message : "Failed to update prediction");
    } finally {
      setWhatIfLoading(false);
    }
  }

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore and continue redirect
    } finally {
      router.replace("/login");
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-44 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.38),rgba(13,146,137,0)_60%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/upload"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            <Upload className="h-4 w-4" />
            Upload bill
          </Link>
          <Link
            href="/analytics"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            Analytics
          </Link>
          <Link
            href="/model-comparison"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            <GitCompare className="h-4 w-4" />
            Models
          </Link>
          <Link
            href="/monthly-analysis"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            <TrendingUp className="h-4 w-4" />
            Monthly AI
          </Link>
          <Link
            href="/spending-anomalies"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            Anomalies
          </Link>
          <Link
            href="/future-spending-prediction"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            Prediction
          </Link>
          <Link
            href="/smart-budget-planner"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            Budget Planner
          </Link>
          <Link
            href="/history"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16]",
            )}
          >
            History
          </Link>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-4">
        <motion.div
          className="flex items-center justify-between gap-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/40">
              Dashboard
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">
              {me ? `Welcome back, ${me.name}` : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm text-white/60">
              Here&apos;s your financial summary.
            </p>
          </div>
          <motion.div
            className="hidden md:flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white/70 ring-1 ring-white/[0.10]"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15, duration: 0.4 }}
          >
            <LayoutDashboard className="h-4 w-4 text-emerald-200/80" />
            Personalized for {me?.email ?? "you"}
          </motion.div>
        </motion.div>

        {error ? (
          <p className="mt-6 text-sm font-semibold text-red-200/90">{error}</p>
        ) : null}

        <motion.div
          className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4 }}
        >
          <StatCard
            label="Total bills"
            value={String(totalBills)}
            hint="Uploaded so far"
          />
          <StatCard
            label="Total spending"
            value={totalBills === 0 ? "—" : `₹${Math.round(totalSpending)}`}
            hint="Across all bills"
          />
          <StatCard
            label="Active subscriptions"
            value={String(subscriptions.length)}
            hint={
              subscriptions.length > 0
                ? `~₹${Math.round(subscriptionsMonthlyLoad)}/month recurring`
                : "No recurring subscriptions yet"
            }
          />
        </motion.div>

        <motion.div
          className="mt-8"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.45 }}
        >
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Spending trend</p>
            <p className="mt-1 text-xs text-white/55">
              Month-over-month totals for your uploaded bills.
            </p>
            <div className="mt-4 h-40 rounded-2xl bg-black/25 p-3 ring-1 ring-white/[0.06]">
              <LineChart data={monthly} />
            </div>
          </div>
        </motion.div>

        <motion.div
          className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.45 }}
        >
          {summary?.proactiveAlert ? (
            <div className="mb-4 rounded-2xl bg-red-300/10 px-4 py-3 text-sm font-semibold text-red-100 ring-1 ring-red-200/30">
              {summary.proactiveAlert}
            </div>
          ) : null}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-white/85">Monthly comparison</p>
              <p className="mt-1 text-xs text-white/55">
                Compare {summary?.currentMonthKey ?? "this month"} vs{" "}
                {summary?.previousMonthKey ?? "last month"} using your completed bills.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCompare((v) => !v)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
                compare
                  ? "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black"
                  : "bg-white/[0.06] text-white/80 ring-1 ring-white/[0.10] hover:bg-white/[0.10]",
              )}
            >
              <GitCompare className="h-4 w-4" />
              Compare with last month
            </button>
            {compare && summary ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
                    editMode
                      ? "bg-emerald-400/85 text-emerald-950"
                      : "bg-white/[0.06] text-white/80 ring-1 ring-white/[0.10]",
                  )}
                >
                  {editMode ? "Editing enabled" : "Edit values"}
                </button>
                {editMode ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void runWhatIfPrediction()}
                      disabled={whatIfLoading}
                      className="inline-flex items-center rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/85 ring-1 ring-white/[0.10] disabled:opacity-60"
                    >
                      {whatIfLoading ? "Predicting…" : "Predict from edits"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!baseSummary) return;
                        setSummary(baseSummary);
                        setEditableCurrent(baseSummary.currentTotals || {});
                        setEditablePrevious(baseSummary.previousTotals || {});
                      }}
                      className="inline-flex items-center rounded-full bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/70 ring-1 ring-white/[0.08]"
                    >
                      Reset
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          {summaryError ? (
            <p className="mt-4 text-sm font-semibold text-red-200/90">{summaryError}</p>
          ) : null}

          {compare ? (
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06] lg:col-span-2">
                <p className="text-xs font-semibold text-white/60">Category changes</p>
                <div className="mt-3 space-y-2">
                  {summaryLoading ? (
                    <p className="text-sm text-white/55">Loading comparison…</p>
                  ) : !summary || summary.changes.length === 0 ? (
                    <p className="text-sm text-white/55">
                      Not enough completed bills in the last two months to compare yet.
                    </p>
                  ) : (
                    editMode ? (
                      editableCategories.map((cat) => {
                        const cur = editableCurrent[cat] || 0;
                        const prev = editablePrevious[cat] || 0;
                        const diff = cur - prev;
                        const pct = prev === 0 ? null : Math.round((Math.abs(diff) / prev) * 100);
                        return (
                          <div key={cat} className="rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06]">
                            <p className="text-sm font-semibold text-white/85">{cat}</p>
                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <label className="text-xs text-white/55">
                                Current month
                                <input
                                  type="number"
                                  min={0}
                                  value={cur}
                                  onChange={(e) =>
                                    setEditableCurrent((m) => ({
                                      ...m,
                                      [cat]: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="mt-1 w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.10] outline-none"
                                />
                              </label>
                              <label className="text-xs text-white/55">
                                Previous month
                                <input
                                  type="number"
                                  min={0}
                                  value={prev}
                                  onChange={(e) =>
                                    setEditablePrevious((m) => ({
                                      ...m,
                                      [cat]: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="mt-1 w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.10] outline-none"
                                />
                              </label>
                            </div>
                            <p className="mt-2 text-xs text-white/60">
                              Change: {diff >= 0 ? "↑" : "↓"} ₹{Math.abs(Math.round(diff))}
                              {pct == null ? "" : ` (${pct}%)`}
                            </p>
                          </div>
                        );
                      })
                    ) : (
                      summary.changes.slice(0, 6).map((c) => (
                        <ComparisonRow key={c.category} change={c} />
                      ))
                    )
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <p className="text-xs font-semibold text-white/60">Financial health</p>
                <div className="mt-3 flex items-center gap-4">
                  <HealthRing
                    score={summary?.healthScore ?? 0}
                    band={summary?.healthBand ?? "ok"}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white/85">
                      {summary ? `${summary.healthScore}/100` : "—"}
                    </p>
                    {summary?.healthDelta != null ? (
                      <p
                        className={cn(
                          "mt-1 text-xs font-semibold",
                          summary.healthDelta < 0
                            ? "text-red-200"
                            : summary.healthDelta > 0
                              ? "text-emerald-200"
                              : "text-white/55",
                        )}
                      >
                        {summary.healthDelta > 0 ? "↑" : summary.healthDelta < 0 ? "↓" : "→"}{" "}
                        {Math.abs(summary.healthDelta)} vs last month
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-white/55">
                      {summary
                        ? summary.healthBand === "excellent"
                          ? "Excellent"
                          : summary.healthBand === "good"
                            ? "Good"
                            : summary.healthBand === "ok"
                              ? "Okay"
                              : "Needs attention"
                        : "Turn on comparison to compute a score."}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {(summary?.healthReasons || []).slice(0, 3).map((r, idx) => (
                    <p key={idx} className="text-xs text-white/60">
                      • {r}
                    </p>
                  ))}
                </div>
                {summary?.scoreBreakdown?.length ? (
                  <div className="mt-4 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setShowScoreDetails((v) => !v)}
                      className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60 hover:text-white/80"
                    >
                      Why this score?
                    </button>
                    {showScoreDetails ? (
                      <div className="mt-2 space-y-1">
                        {summary.scoreBreakdown.slice(0, 5).map((x, idx) => (
                          <p key={idx} className="text-xs text-white/70">
                            • {x.label} ({x.points >= 0 ? "+" : ""}
                            {x.points})
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <button
                  type="button"
                  disabled={!summary || explainLoading}
                  onClick={() => {
                    setExplainNonce((n) => n + 1);
                    setExplainOpen(true);
                  }}
                  className={cn(
                    "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                    "bg-white/[0.06] ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]",
                    "disabled:opacity-60",
                  )}
                >
                  <MessageCircle className="h-4 w-4 text-white/70" />
                  Explain my bill
                </button>
              </div>
            </div>
          ) : null}

          {compare && summary ? (
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <p className="text-xs font-semibold text-white/60">Next month prediction</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  ₹{Math.round(summary.prediction.nextMonthTotal)}
                </p>
                <p className="mt-1 text-xs text-white/55">
                  Confidence: {summary.prediction.confidence}
                </p>
                <p className="mt-2 text-sm text-white/70">{summary.prediction.note}</p>
              </div>
              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <p className="text-xs font-semibold text-white/60">Spending personality</p>
                <p className="mt-2 text-sm font-semibold text-white/85">
                  {summary.spendingPersonality.type}
                </p>
                <p className="mt-1 text-sm text-white/70">
                  {summary.spendingPersonality.description}
                </p>
              </div>
              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <p className="text-xs font-semibold text-white/60">AI monthly insights</p>
                <div className="mt-3 space-y-2">
                  {(summary.aiMonthlyInsights || []).slice(0, 4).map((insight, idx) => (
                    <p key={idx} className="text-sm text-white/75">
                      • {insight}
                    </p>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
                <p className="text-xs font-semibold text-white/60">Recommended actions</p>
                <div className="mt-3 space-y-2">
                  {(summary.savingsOpportunities || []).slice(0, 3).map((item, idx) => (
                    <p key={idx} className="text-sm text-white/75">
                      • {item}
                    </p>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/subscriptions"
                    className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/85 ring-1 ring-white/[0.10]"
                  >
                    Manage subscriptions
                  </Link>
                  <Link
                    href="/upload"
                    className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/85 ring-1 ring-white/[0.10]"
                  >
                    Upload latest bill
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
        </motion.div>

        {explainOpen ? (
          <motion.div
            className="mt-6 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-white/85">
                <Sparkles className="h-4 w-4 text-emerald-200/80" />
                BillWise explanation
              </div>
              <button
                type="button"
                onClick={() => setExplainOpen(false)}
                className="text-xs font-semibold text-white/55 hover:text-white/75"
              >
                Close
              </button>
            </div>

            <div className="mt-4 rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.06]">
              <p className="text-sm leading-6 text-white/75">
                {explainLoading ? "Thinking…" : explainShown || explainText}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <input
                value={explainQuestion}
                onChange={(e) => setExplainQuestion(e.target.value)}
                placeholder="Ask AI about any card (e.g. how can I reduce food spend?)"
                className="min-w-[260px] flex-1 rounded-full bg-black/25 px-4 py-2 text-sm text-white ring-1 ring-white/[0.10] outline-none placeholder:text-white/35"
              />
              <button
                type="button"
                disabled={!summary || explainLoading}
                onClick={() => {
                  setExplainNonce((n) => n + 1);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
                  "bg-white/[0.06] ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]",
                  "disabled:opacity-60",
                )}
              >
                Ask more
              </button>
            </div>
          </motion.div>
        ) : null}

        <motion.div
          className="mt-8"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4 }}
        >
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Quick actions</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href="/upload"
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold",
                  "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
                  "shadow-[0_10px_40px_rgba(13,146,137,0.25)] transition",
                  "hover:translate-y-[-1px] hover:shadow-[0_14px_55px_rgba(13,146,137,0.30)]",
                )}
              >
                <Upload className="h-4 w-4" />
                Upload a bill
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/subscriptions"
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold",
                  "bg-white/[0.06] ring-1 ring-white/[0.10] transition",
                  "hover:bg-white/[0.10] hover:ring-white/[0.16]",
                )}
              >
                Manage subscriptions
              </Link>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="mt-8 mb-2 flex justify-center"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.35 }}
        >
          <button
            type="button"
            onClick={() => void logout()}
            disabled={loggingOut}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold",
              "bg-white/[0.06] text-white/80 ring-1 ring-white/[0.10] transition",
              "hover:bg-white/[0.10] hover:ring-white/[0.16] disabled:opacity-60",
            )}
          >
            {loggingOut ? "Signing out…" : "Logout"}
          </button>
        </motion.div>
      </main>
    </div>
  );
}

function StatCard(props: { label: string; value: string; hint: string }) {
  return (
    <motion.div
      className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur"
      whileHover={{ y: -2, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
    >
      <p className="text-xs font-semibold tracking-wide text-white/60">
        {props.label}
      </p>
      <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-white">
        {props.value}
      </p>
      <p className="mt-1 text-sm text-white/55">{props.hint}</p>
    </motion.div>
  );
}

function LineChart({ data }: { data: { label: string; value: number }[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-white/50">
        Not enough data yet.
      </div>
    );
  }

  return (
    <div className="flex h-full items-end gap-2">
      {data.map((d, idx) => {
        const max = Math.max(...data.map((x) => x.value)) || 1;
        const h = Math.max(8, Math.round((d.value / max) * 100));
        const shortLabel =
          d.label.length > 5 ? `${d.label.slice(2)}` : d.label;
        return (
          <div
            key={idx}
            className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
          >
            <div className="mb-1 text-[10px] font-semibold text-white/40 opacity-0 transition group-hover:opacity-100">
              ₹{Math.round(d.value)}
            </div>
            <div
              className="w-full rounded-t-md bg-[linear-gradient(180deg,#22d3ee,#16c1b6)] shadow-[0_0_18px_rgba(34,211,238,0.18)] transition-all"
              style={{ height: `${h}%` }}
            />
            <div className="mt-1 truncate text-[10px] text-white/45">{shortLabel}</div>
          </div>
        );
      })}
    </div>
  );
}

function ComparisonRow({ change }: { change: CategoryChange }) {
  const arrow =
    change.direction === "up" ? "↑" : change.direction === "down" ? "↓" : change.direction === "new" ? "✦" : "→";
  const pctText =
    change.pct == null
      ? change.direction === "new"
        ? "New"
        : "—"
      : `${Math.round(Math.abs(change.pct))}%`;

  const tone =
    change.direction === "down"
      ? "text-emerald-200 ring-emerald-300/25"
      : change.direction === "up" || change.direction === "new"
        ? "text-red-200 ring-red-300/25"
        : "text-white/70 ring-white/10";

  return (
    <div className="rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white/85">{change.category}</p>
          <p className="mt-0.5 text-xs text-white/45">
            ₹{Math.round(change.previous)} → ₹{Math.round(change.current)}
          </p>
        </div>
        <div
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1",
            tone,
          )}
        >
          <span>{arrow}</span>
          <span>{pctText}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-white/55">{humanizeCategoryChange(change)}</p>
    </div>
  );
}

function humanizeCategoryChange(c: CategoryChange): string {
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

function HealthRing({ score, band }: { score: number; band: FinancialSummary["healthBand"] }) {
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const radius = 18;
  const c = 2 * Math.PI * radius;
  const dash = c * pct;

  const stroke =
    band === "excellent" || band === "good"
      ? "#34d399"
      : band === "ok"
        ? "#fbbf24"
        : "#fb7185";

  return (
    <svg viewBox="0 0 48 48" className="h-16 w-16">
      <circle cx="24" cy="24" r={radius} fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="5" />
      <circle
        cx="24"
        cy="24"
        r={radius}
        fill="none"
        stroke={stroke}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c - dash}`}
        transform="rotate(-90 24 24)"
      />
    </svg>
  );
}

