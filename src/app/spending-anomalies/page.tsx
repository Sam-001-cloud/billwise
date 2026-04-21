"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";

type Insights = {
  anomalies: {
    alerts: string[];
    chart: Array<{ monthKey: string; total: number; isAnomaly: boolean }>;
    rows: Array<{ category: string; expected: number; actual: number; zScore: number; isAnomaly: boolean }>;
  };
};

export default function SpendingAnomaliesPage() {
  useUserId({ redirectTo: "/login" });
  const [data, setData] = React.useState<Insights | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/finance/advanced", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { insights?: Insights; error?: string };
        if (!r.ok) throw new Error(j.error || "Failed");
        return j.insights!;
      })
      .then((insights) => {
        if (!cancelled) setData(insights);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed");
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
        <h1 className="text-3xl font-semibold tracking-tight">Spending Anomalies</h1>

        {error ? <p className="text-red-200">{error}</p> : null}
        {!data ? <p className="text-white/60">Loading…</p> : null}

        {data ? (
          <>
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(data.anomalies.alerts.length ? data.anomalies.alerts : ["No high anomalies detected this month."]).map((a) => (
                <div key={a} className="rounded-2xl border border-rose-300/25 bg-rose-400/10 p-4">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-rose-100">
                    <AlertTriangle className="h-4 w-4" />
                    {a}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-sm font-semibold text-white/85">Monthly spending trend with anomaly points</p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.anomalies.chart}>
                    <CartesianGrid stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="monthKey" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} />
                    <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#22d3ee"
                      strokeWidth={2}
                      dot={(props) => {
                        const payload = props.payload as { isAnomaly?: boolean } | undefined;
                        const color = payload?.isAnomaly ? "#fb7185" : "#22d3ee";
                        return <circle cx={props.cx} cy={props.cy} r={4} fill={color} stroke={color} />;
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5">
              <p className="text-sm font-semibold text-white/85">Anomaly table (Z-score)</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-white/45">
                      <th className="py-2">Category</th>
                      <th className="py-2">Expected</th>
                      <th className="py-2">Actual</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.anomalies.rows.map((row) => (
                      <tr key={row.category} className="border-t border-white/[0.06]">
                        <td className="py-3 text-white/80">{row.category}</td>
                        <td className="py-3 text-white/75">₹{row.expected}</td>
                        <td className="py-3 text-white/75">₹{row.actual}</td>
                        <td className="py-3">{row.isAnomaly ? "⚠️" : "✅"}</td>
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
