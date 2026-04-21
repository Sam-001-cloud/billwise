"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { cn } from "@/lib/cn";
import { ArrowLeft, FlaskConical } from "lucide-react";

type EvalSummary = {
  datasetSizeBills: number;
  datasetSizeItems: number;
  classification: {
    ruleBased: number;
    yourModel: number;
    gpt: number;
    hybrid: number;
    gptConfigured: boolean;
  };
  extraction: { lineItemMatchPct: number };
  confusionMl: Array<{ trueLabel: string; predLabel: string; count: number }>;
  categoryDistribution: Array<{ name: string; value: number }>;
  monthlyTrend: Array<{ month: string; total: number }>;
  errorRates: Array<{ name: string; rate: number }>;
  conclusion: string;
};

type DatasetRow = { bill_id: string; preview: string; itemCount: number };

type DatasetBill = {
  bill_id: string;
  text: string;
  ground_truth: Array<{ item: string; amount: number; category: string }>;
};

const PIE_COLORS = ["#16c1b6", "#22d3ee", "#a78bfa"];

export default function AnalyticsPage() {
  const userId = useUserId({ redirectTo: "/login" });
  const [summary, setSummary] = React.useState<EvalSummary | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [dataset, setDataset] = React.useState<DatasetRow[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<DatasetBill | null>(null);

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetch("/api/evaluation/summary", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as EvalSummary & { error?: string };
        if (!r.ok) throw new Error(j.error || "Failed to load evaluation");
        return j as EvalSummary;
      })
      .then((s) => {
        if (!cancelled) setSummary(s);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed");
      });
    fetch("/api/dataset", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { bills?: DatasetRow[] };
        if (!r.ok) return;
        if (!cancelled) setDataset(j.bills || []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [userId]);

  React.useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/dataset/${encodeURIComponent(selectedId)}`, { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { bill?: DatasetBill };
        if (!r.ok) return;
        if (!cancelled) setDetail(j.bill || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const accBars = summary
    ? [
        { name: "Rule-based", acc: summary.classification.ruleBased },
        { name: "Your model (LR)", acc: summary.classification.yourModel },
        { name: "GPT-4", acc: summary.classification.gpt },
        { name: "Hybrid", acc: summary.classification.hybrid },
      ]
    : [];

  const confusionGrid = React.useMemo(() => {
    if (!summary) return { labels: [] as string[], grid: [] as number[][] };
    const labels = Array.from(
      new Set([
        ...summary.confusionMl.map((c) => c.trueLabel),
        ...summary.confusionMl.map((c) => c.predLabel),
      ]),
    ).sort();
    const idx = new Map(labels.map((l, i) => [l, i]));
    const grid = labels.map(() => labels.map(() => 0));
    for (const c of summary.confusionMl) {
      const ti = idx.get(c.trueLabel);
      const pi = idx.get(c.predLabel);
      if (ti == null || pi == null) continue;
      grid[ti][pi] += c.count;
    }
    return { labels, grid };
  }, [summary]);

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[640px] w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.35),rgba(13,146,137,0)_60%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/dashboard" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/40">
          <FlaskConical className="h-4 w-4 text-emerald-200/80" />
          Analytics / Research
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">Evaluation dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          Dataset-driven metrics: logistic regression vs rule baseline vs GPT-4 classification vs hybrid.
          Hybrid typically wins when{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-xs text-white/80">
            OPENAI_API_KEY
          </code>{" "}
          is configured.
        </p>

        {error ? (
          <p className="mt-6 text-sm font-semibold text-red-200/90">{error}</p>
        ) : null}

        {summary ? (
          <>
            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-4">
              <Stat label="Dataset bills" value={String(summary.datasetSizeBills)} />
              <Stat label="Line items (labeled)" value={String(summary.datasetSizeItems)} />
              <Stat
                label="Extraction match"
                value={`${summary.extraction.lineItemMatchPct}%`}
                hint="Parsed lines vs ground truth"
              />
              <Stat
                label="GPT eval"
                value={summary.classification.gptConfigured ? "Live" : "Key off"}
                hint="Classification uses API when key set"
              />
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Panel title="Accuracy comparison (classification)">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={accBars}>
                      <CartesianGrid stroke="rgba(148,163,184,0.15)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#0b0d12",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 12,
                        }}
                        labelStyle={{ color: "rgba(255,255,255,0.75)" }}
                      />
                      <Bar dataKey="acc" fill="#16c1b6" radius={[6, 6, 0, 0]} name="Accuracy %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>

              <Panel title="Category distribution (ground truth)">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.categoryDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={2}
                      >
                        {summary.categoryDistribution.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Legend />
                      <Tooltip
                        contentStyle={{
                          background: "#0b0d12",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 12,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Panel title="Confusion matrix (your model)">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className="p-2 text-left text-xs font-semibold text-white/45">True vs Pred</th>
                        {confusionGrid.labels.map((l) => (
                          <th key={l} className="p-2 text-xs font-semibold text-white/55">
                            {l}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {confusionGrid.labels.map((row, i) => (
                        <tr key={row}>
                          <td className="p-2 text-xs font-semibold text-white/60">{row}</td>
                          {confusionGrid.labels.map((_, j) => (
                            <td
                              key={row + j}
                              className={cn(
                                "p-2 text-center text-xs font-semibold",
                                i === j ? "bg-emerald-400/15 text-emerald-100" : "bg-white/[0.04] text-white/80",
                              )}
                            >
                              {confusionGrid.grid[i]?.[j] ?? 0}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel title="Error rate (lower is better)">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.errorRates}>
                      <CartesianGrid stroke="rgba(148,163,184,0.15)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#0b0d12",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 12,
                        }}
                      />
                      <Bar dataKey="rate" fill="#fb7185" radius={[6, 6, 0, 0]} name="Error %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>

            <div className="mt-8">
              <Panel title="Monthly spending trend (dataset sample)">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={summary.monthlyTrend}>
                      <CartesianGrid stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#0b0d12",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 12,
                        }}
                      />
                      <Line type="monotone" dataKey="total" stroke="#22d3ee" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>

            <div className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
              <p className="text-sm font-semibold text-white/85">Model comparison</p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="text-xs font-semibold uppercase tracking-wide text-white/45">
                      <th className="py-2">Model</th>
                      <th className="py-2">Classification accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="text-white/80">
                    <tr className="border-t border-white/[0.06]">
                      <td className="py-3">Rule-based</td>
                      <td className="py-3 font-semibold text-white">{summary.classification.ruleBased}%</td>
                    </tr>
                    <tr className="border-t border-white/[0.06]">
                      <td className="py-3">Your model (logistic regression)</td>
                      <td className="py-3 font-semibold text-emerald-200">
                        {summary.classification.yourModel}%
                      </td>
                    </tr>
                    <tr className="border-t border-white/[0.06]">
                      <td className="py-3">GPT-4</td>
                      <td className="py-3 font-semibold text-cyan-200">
                        {summary.classification.gpt}%
                        {!summary.classification.gptConfigured ? (
                          <span className="ml-2 text-xs font-normal text-white/45">
                            (set API key for live GPT eval)
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr className="border-t border-white/[0.06]">
                      <td className="py-3">Hybrid</td>
                      <td className="py-3 font-semibold text-violet-200">
                        {summary.classification.hybrid}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-sm leading-6 text-white/60">{summary.conclusion}</p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
                <p className="text-sm font-semibold text-white/85">Dataset viewer</p>
                <p className="mt-1 text-xs text-white/55">Pick a bill to inspect OCR-like text and labels.</p>
                <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {dataset.map((d) => (
                    <button
                      key={d.bill_id}
                      type="button"
                      onClick={() => setSelectedId(d.bill_id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm ring-1 transition",
                        selectedId === d.bill_id
                          ? "bg-white/[0.10] ring-emerald-300/30"
                          : "bg-black/20 ring-white/[0.06] hover:bg-white/[0.06]",
                      )}
                    >
                      <span className="font-semibold text-white/85">#{d.bill_id}</span>
                      <span className="text-xs text-white/45">{d.itemCount} items</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
                <p className="text-sm font-semibold text-white/85">Ground truth</p>
                {detail ? (
                  <div className="mt-4 space-y-3">
                    <pre className="max-h-36 overflow-auto rounded-2xl bg-black/30 p-3 text-xs leading-relaxed text-white/70 ring-1 ring-white/[0.06]">
                      {detail.text}
                    </pre>
                    <div className="space-y-2">
                      {detail.ground_truth.map((g, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between rounded-2xl bg-black/25 px-3 py-2 text-sm ring-1 ring-white/[0.06]"
                        >
                          <span className="text-white/80">{g.item}</span>
                          <span className="text-white/55">₹{g.amount}</span>
                          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-emerald-200/90">
                            {g.category}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-white/55">Select a dataset bill.</p>
                )}
              </div>
            </div>
          </>
        ) : !error ? (
          <p className="mt-10 text-sm text-white/55">Loading metrics…</p>
        ) : null}
      </main>
    </div>
  );
}

function Stat(props: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-wide text-white/50">{props.label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{props.value}</p>
      {props.hint ? <p className="mt-1 text-xs text-white/45">{props.hint}</p> : null}
    </div>
  );
}

function Panel(props: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
      <p className="text-sm font-semibold text-white/85">{props.title}</p>
      <div className="mt-4">{props.children}</div>
    </div>
  );
}
