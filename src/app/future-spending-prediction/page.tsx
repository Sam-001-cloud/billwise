"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";

type Insights = {
  months: Array<{ monthKey: string; total: number }>;
  prediction: {
    nextMonthTotalLinear: number;
    nextMonthTotalMovingAverage: number;
    byCategory: Array<{ category: string; linearRegression: number; movingAverage: number }>;
  };
};

export default function FutureSpendingPredictionPage() {
  useUserId({ redirectTo: "/login" });
  const [data, setData] = React.useState<Insights | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/finance/advanced", { cache: "no-store" })
      .then(async (r) => (await r.json()) as { insights?: Insights })
      .then((j) => {
        if (!cancelled) setData(j.insights || null);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const chartData = React.useMemo(() => {
    if (!data) return [];
    const out = data.months.map((m) => ({ monthKey: m.monthKey, actual: m.total, predicted: null as number | null }));
    const last = data.months[data.months.length - 1];
    if (last) {
      const [y, mm] = last.monthKey.split("-");
      const next = new Date(Number(y), Number(mm) - 1, 1);
      next.setMonth(next.getMonth() + 1);
      const nextKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
      out.push({ monthKey: nextKey, actual: NaN, predicted: data.prediction.nextMonthTotalLinear });
    }
    if (out.length > 0) {
      out[out.length - 2] = { ...out[out.length - 2]!, predicted: out[out.length - 2]!.actual };
    }
    return out;
  }, [data]);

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
        <h1 className="text-3xl font-semibold tracking-tight">Future Spending Prediction</h1>
        {!data ? <p className="text-white/60">Loading…</p> : null}
        {data ? (
          <>
            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-xs uppercase tracking-wide text-white/45">Next month prediction</p>
              <p className="mt-2 text-3xl font-semibold text-emerald-100">₹{data.prediction.nextMonthTotalLinear}</p>
              <p className="mt-1 text-sm text-white/60">Moving average baseline: ₹{data.prediction.nextMonthTotalMovingAverage}</p>
            </section>

            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-sm font-semibold text-white/85">Past trend + predicted curve</p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="monthKey" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                    <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="actual" stroke="#22d3ee" strokeWidth={2} />
                    <Line type="monotone" dataKey="predicted" stroke="#34d399" strokeWidth={2} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-sm font-semibold text-white/85">Category-wise prediction</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-white/45">
                      <th className="py-2">Category</th>
                      <th className="py-2">Linear Regression</th>
                      <th className="py-2">Moving Average</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.prediction.byCategory.map((r) => (
                      <tr key={r.category} className="border-t border-white/[0.06]">
                        <td className="py-3 text-white/80">{r.category}</td>
                        <td className="py-3 text-white/75">₹{r.linearRegression}</td>
                        <td className="py-3 text-white/75">₹{r.movingAverage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
