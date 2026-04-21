"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";

type Insights = {
  budget: {
    estimatedIncome: number;
    rows: Array<{ category: string; current: number; recommended: number }>;
    potentialSavings: number;
  };
};

export default function SmartBudgetPlannerPage() {
  useUserId({ redirectTo: "/login" });
  const [data, setData] = React.useState<Insights | null>(null);
  const [overrides, setOverrides] = React.useState<Record<string, number>>({});

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/finance/advanced", { cache: "no-store" })
      .then(async (r) => (await r.json()) as { insights?: Insights })
      .then((j) => {
        if (cancelled || !j.insights) return;
        setData(j.insights);
        const initial: Record<string, number> = {};
        for (const row of j.insights.budget.rows) initial[row.category] = row.recommended;
        setOverrides(initial);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalRecommended = Object.values(overrides).reduce((s, v) => s + v, 0);
  const potentialSavings = data
    ? data.budget.rows.reduce((s, r) => s + Math.max(0, r.current - (overrides[r.category] ?? r.recommended)), 0)
    : 0;

  return (
    <div className="min-h-dvh bg-[#050608] px-6 pb-16 text-white">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-6">
        <Link href="/dashboard">
          <BillWiseLogo height={28} />
        </Link>
        <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm ring-1 ring-white/[0.10]">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">Smart Budget Planner</h1>
        {!data ? <p className="text-white/60">Loading…</p> : null}
        {data ? (
          <>
            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-sm font-semibold text-white/85">Budget suggestions</p>
              <p className="mt-1 text-xs text-white/55">
                Rule + stats logic: recommended = mean - (0.2 × std), constrained to stay under estimated income.
              </p>
              <div className="mt-3 space-y-4">
                {data.budget.rows.map((row) => {
                  const current = row.current;
                  const value = overrides[row.category] ?? row.recommended;
                  const maxSlider = Math.max(current + 1000, row.recommended + 1500, 2000);
                  return (
                    <div key={row.category} className="rounded-2xl border border-white/[0.08] bg-black/20 p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-white/85">{row.category}</p>
                        <p className="text-xs text-white/60">
                          Current ₹{current} · Recommended ₹{row.recommended}
                        </p>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={maxSlider}
                        value={value}
                        onChange={(e) =>
                          setOverrides((prev) => ({ ...prev, [row.category]: Number(e.target.value) }))
                        }
                        className="mt-3 w-full"
                      />
                      <p className="mt-1 text-sm text-emerald-100">Planned: ₹{Math.round(value)}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-white/[0.10] bg-white/[0.05] p-4">
                <p className="text-xs uppercase tracking-wide text-white/45">Estimated income cap</p>
                <p className="mt-2 text-2xl font-semibold text-white">₹{data.budget.estimatedIncome}</p>
              </div>
              <div className="rounded-2xl border border-white/[0.10] bg-white/[0.05] p-4">
                <p className="text-xs uppercase tracking-wide text-white/45">Planned budget</p>
                <p className="mt-2 text-2xl font-semibold text-white">₹{Math.round(totalRecommended)}</p>
              </div>
              <div className="rounded-2xl border border-emerald-300/25 bg-emerald-500/[0.08] p-4">
                <p className="text-xs uppercase tracking-wide text-emerald-100/85">Potential savings</p>
                <p className="mt-2 text-2xl font-semibold text-emerald-100">₹{Math.round(potentialSavings)}</p>
                <p className="mt-1 text-xs text-white/60">Baseline auto estimate: ₹{data.budget.potentialSavings}/month</p>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
