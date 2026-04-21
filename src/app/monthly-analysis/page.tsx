"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Brain, Check, X } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { cn } from "@/lib/cn";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_MONTH_ORDER,
  type SampleMonth,
  barCompareData,
  buildAiMonthlyNarrative,
  buildAiSuggestions,
  categoryChangeRow,
  categoryTrendThreeMonth,
  healthScoreForMonth,
  lineChartSeries,
  orderMonths,
  spendingPatternType,
  trendAccuracyRows,
} from "@/lib/monthly-analysis-sample";

const tooltipBox = {
  background: "#0b0d12",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 12,
};

export default function MonthlyAnalysisPage() {
  const userId = useUserId({ redirectTo: "/login" });
  const [checkingData, setCheckingData] = React.useState(true);
  const [hasCompletedBills, setHasCompletedBills] = React.useState(false);

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setCheckingData(true);
    fetch("/api/bills", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return [] as Array<{ status?: string }>;
        const j = (await r.json()) as { bills?: Array<{ status?: string }> };
        return j.bills || [];
      })
      .then((rows) => {
        if (cancelled) return;
        const completed = rows.some((b) => b.status === "complete");
        setHasCompletedBills(completed);
      })
      .catch(() => {
        if (cancelled) return;
        setHasCompletedBills(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const [leftMonth, setLeftMonth] = React.useState<SampleMonth>("March");
  const [rightMonth, setRightMonth] = React.useState<SampleMonth>("April");

  const { earlier, later } = orderMonths(leftMonth, rightMonth);
  const lineData = React.useMemo(() => lineChartSeries(), []);
  const barData = React.useMemo(() => barCompareData(earlier, later), [earlier, later]);
  const comparisonRows = React.useMemo(
    () => SAMPLE_CATEGORIES.map((c) => categoryChangeRow(earlier, later, c)),
    [earlier, later],
  );
  const trendEval = React.useMemo(() => trendAccuracyRows(earlier, later), [earlier, later]);
  const pattern = React.useMemo(() => spendingPatternType(), []);
  const narrative = React.useMemo(() => buildAiMonthlyNarrative(), []);
  const suggestions = React.useMemo(() => buildAiSuggestions(), []);

  const scoreEarlier = healthScoreForMonth(earlier);
  const scoreLater = healthScoreForMonth(later);
  const scoreDelta = scoreLater - scoreEarlier;

  const earlierShort = earlier.slice(0, 3);
  const laterShort = later.slice(0, 3);

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[640px] w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.28),rgba(13,146,137,0)_58%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/dashboard" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] backdrop-blur transition hover:bg-white/[0.10]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-20 pt-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/40">
          <Brain className="h-4 w-4 text-emerald-200/80" />
          AI insights
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">AI monthly analysis</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          Sample dataset across January–April: compare any two months, visualize trends, score financial health, and
          sanity-check trend predictions against realized spending.
        </p>

        {checkingData ? (
          <section className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-6 backdrop-blur">
            <p className="text-sm text-white/60">Loading monthly analysis…</p>
          </section>
        ) : !hasCompletedBills ? (
          <section className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-6 backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/45">Monthly AI analysis</p>
            <p className="mt-2 text-4xl font-semibold text-white">0</p>
            <p className="mt-2 text-sm text-white/60">
              No completed bills yet for this account. Upload bills to generate personalized monthly AI analysis.
            </p>
          </section>
        ) : null}

        {!checkingData && !hasCompletedBills ? null : (
          <>

        <section className="mt-8 flex flex-col gap-4 rounded-3xl border border-white/[0.10] bg-white/[0.04] p-5 backdrop-blur sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-white/45">Compare</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-white/50">
                Month A
                <select
                  value={leftMonth}
                  onChange={(e) => setLeftMonth(e.target.value as SampleMonth)}
                  className="mt-1 block w-40 rounded-xl border border-white/[0.12] bg-[#0b0d12] px-3 py-2 text-sm font-medium text-white/90 outline-none focus:ring-2 focus:ring-emerald-400/35"
                >
                  {SAMPLE_MONTH_ORDER.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <span className="pt-6 text-sm font-semibold text-white/35">vs</span>
              <label className="text-xs font-semibold text-white/50">
                Month B
                <select
                  value={rightMonth}
                  onChange={(e) => setRightMonth(e.target.value as SampleMonth)}
                  className="mt-1 block w-40 rounded-xl border border-white/[0.12] bg-[#0b0d12] px-3 py-2 text-sm font-medium text-white/90 outline-none focus:ring-2 focus:ring-emerald-400/35"
                >
                  {SAMPLE_MONTH_ORDER.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-3 text-xs text-white/45">
              Table and bars use chronological order: <span className="text-white/70">{earlier}</span> →{" "}
              <span className="text-white/70">{later}</span>.
            </p>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">One-on-one comparison</p>
            <p className="mt-1 text-xs text-white/50">Red = higher spend vs prior month; green = lower spend.</p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.08]">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-semibold uppercase tracking-wide text-white/45">
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">{earlierShort}</th>
                    <th className="px-4 py-3">{laterShort}</th>
                    <th className="px-4 py-3">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => {
                    const up = row.diff > 0;
                    const flat = row.diff === 0;
                    const pctStr = row.pct == null ? "—" : `${up && !flat ? "↑ " : !up && !flat ? "↓ " : ""}${Math.abs(row.pct)}%`;
                    return (
                      <tr key={row.category} className="border-t border-white/[0.06]">
                        <td className="px-4 py-3 font-medium text-white/85">{row.category}</td>
                        <td className="px-4 py-3 text-white/70">₹{row.earlier.toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-white/70">₹{row.later.toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "font-semibold",
                              flat ? "text-white/50" : up ? "text-rose-200" : "text-emerald-200",
                            )}
                          >
                            {pctStr}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Financial health</p>
            <p className="mt-1 text-xs text-white/50">Dynamic score: higher total spend in a month lowers the score on this demo scale.</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-10">
              <ScoreRing label={earlier} score={scoreEarlier} />
              <div className="flex flex-col items-center gap-1 text-center">
                <div
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ring-1",
                    scoreDelta < 0
                      ? "bg-rose-400/15 text-rose-100 ring-rose-300/30"
                      : scoreDelta > 0
                        ? "bg-emerald-400/15 text-emerald-100 ring-emerald-300/30"
                        : "bg-white/[0.08] text-white/60 ring-white/[0.12]",
                  )}
                >
                  {scoreDelta < 0 ? (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  ) : scoreDelta > 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : null}
                  {scoreDelta === 0 ? "Flat" : `${scoreDelta > 0 ? "+" : ""}${scoreDelta} pts`}
                </div>
                <p className="text-[11px] text-white/45">{laterShort} vs {earlierShort}</p>
              </div>
              <ScoreRing label={later} score={scoreLater} />
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Spending by month (line)</p>
            <p className="mt-1 text-xs text-white/50">Animated on load — totals trend upward into April.</p>
            <div className="mt-4 h-64 min-h-[256px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
                <LineChart data={lineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipBox} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "rgba(255,255,255,0.65)" }} />
                  <Line type="monotone" dataKey="Food" stroke="#34d399" strokeWidth={2} dot animationDuration={900} />
                  <Line type="monotone" dataKey="Utilities" stroke="#22d3ee" strokeWidth={2} dot animationDuration={900} />
                  <Line
                    type="monotone"
                    dataKey="Subscriptions"
                    stroke="#c084fc"
                    strokeWidth={2}
                    dot
                    animationDuration={900}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Category comparison (bar)</p>
            <p className="mt-1 text-xs text-white/50">
              {earlier} vs {later} — grouped spend.
            </p>
            <div className="mt-4 h-64 min-h-[256px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
                <BarChart data={barData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipBox} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey={earlier} fill="#16c1b6" radius={[6, 6, 0, 0]} name={earlier} animationDuration={900} />
                  <Bar dataKey={later} fill="#6366f1" radius={[6, 6, 0, 0]} name={later} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Spending pattern</p>
            <p className="mt-2 text-lg font-semibold text-white">{pattern.type}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{pattern.description}</p>
          </div>
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Trend detection (3-month window)</p>
            <p className="mt-1 text-xs text-white/50">Based on January → March movement per category.</p>
            <ul className="mt-4 space-y-3 text-sm text-white/70">
              {SAMPLE_CATEGORIES.map((c) => (
                <li key={c} className="flex items-center justify-between rounded-2xl bg-black/25 px-3 py-2 ring-1 ring-white/[0.06]">
                  <span className="font-medium text-white/85">{c}</span>
                  <span className="text-xs font-semibold text-cyan-100/90">{categoryTrendThreeMonth(c)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-violet-400/20 bg-violet-500/[0.06] p-5 backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-200/85">AI analysis</p>
          <p className="mt-3 text-sm leading-relaxed text-white/75">{narrative}</p>
        </section>

        <section className="mt-8 rounded-3xl border border-emerald-400/20 bg-emerald-500/[0.06] p-5 backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200/85">Suggestions</p>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-white/70">
            {suggestions.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-300" />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white/85">Model evaluation — trend direction</p>
              <p className="mt-1 text-xs text-white/50">
                Predicted trend from Jan→Mar momentum vs actual {earlierShort}→{laterShort} move (same rules as live
                evaluation demos).
              </p>
            </div>
            <p className="text-sm font-semibold text-emerald-100">
              Trend accuracy: {trendEval.trendAccuracyPct}%
            </p>
          </div>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.08]">
            <table className="w-full min-w-[360px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-semibold uppercase tracking-wide text-white/45">
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Actual</th>
                  <th className="px-4 py-3">Predicted</th>
                  <th className="px-4 py-3">Correct</th>
                </tr>
              </thead>
              <tbody>
                {trendEval.rows.map((r) => (
                  <tr key={r.category} className="border-t border-white/[0.06]">
                    <td className="px-4 py-3 font-medium text-white/85">{r.category}</td>
                    <td className="px-4 py-3 text-white/70">{r.actual}</td>
                    <td className="px-4 py-3 text-white/70">{r.predicted}</td>
                    <td className="px-4 py-3">
                      {r.correct ? (
                        <span className="inline-flex items-center gap-1 text-emerald-200">
                          <Check className="h-4 w-4" /> Yes
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-200">
                          <X className="h-4 w-4" /> No
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
          </>
        )}
      </main>
    </div>
  );
}

function ScoreRing(props: { label: string; score: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - props.score / 100);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-32 w-32">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <defs>
            <linearGradient id={`grad-${props.label.replace(/\s+/g, "")}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={`url(#grad-${props.label.replace(/\s+/g, "")})`}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-2xl font-semibold tabular-nums text-white">{props.score}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">score</p>
        </div>
      </div>
      <p className="text-xs font-semibold text-white/70">{props.label}</p>
    </div>
  );
}
