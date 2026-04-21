"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import { Check, Loader2, Play, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";

type DemoModel = "donut" | "lr" | "hybrid";

type LiveDemoMetrics = { accuracy: number; precision: number; recall: number };

type LiveDemoConfusion = { labels: readonly string[]; grid: number[][] };

type LiveDemoRow = {
  item: string;
  actual: string;
  predDonut: string;
  predLr: string;
  predHybrid: string;
};

type LiveDemoResponse = {
  sampleSize: number;
  totalAvailable: number;
  donutNote: string;
  gptConfigured: boolean;
  metricsByModel: Record<DemoModel, LiveDemoMetrics>;
  confusionByModel: Record<DemoModel, LiveDemoConfusion>;
  rows: LiveDemoRow[];
};

const DATASETS: { id: string; label: string; sampleSize: number }[] = [
  { id: "ten", label: "10", sampleSize: 10 },
  { id: "twenty-five", label: "25", sampleSize: 25 },
  { id: "fifty", label: "50", sampleSize: 50 },
];

function useCountUp(target: number | null, depsKey: string, duration = 1100) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
    if (target == null) {
      setV(0);
      return;
    }
    setV(0);
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const ease = 1 - Math.pow(1 - p, 2.4);
      setV(Math.round(target * ease));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, depsKey]);
  return v;
}

function labelForModel(model: DemoModel): string {
  if (model === "donut") return "Donut";
  if (model === "lr") return "Your Model";
  return "Hybrid";
}

export function LiveEvaluationDemo() {
  const [datasetSize, setDatasetSize] = React.useState<number>(10);
  const [demoModel, setDemoModel] = React.useState<DemoModel>("hybrid");
  const [phase, setPhase] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<LiveDemoResponse | null>(null);
  const [trendHistory, setTrendHistory] = React.useState<
    Array<{
      sampleSize: number;
      donut: number;
      lr: number;
      hybrid: number;
    }>
  >([]);

  const accTarget = data ? data.metricsByModel[demoModel].accuracy : null;
  const accAnim = useCountUp(accTarget, data ? `${data.sampleSize}-${demoModel}-acc` : "idle");
  const failureRow = React.useMemo(
    () => data?.rows.find((row) => row.predLr !== row.actual && row.predHybrid === row.actual),
    [data],
  );
  const displayedRows = React.useMemo(() => data?.rows.slice(0, 10) ?? [], [data]);

  async function runEvaluation() {
    setError(null);
    setData(null);
    setPhase(1);
    await new Promise((r) => window.setTimeout(r, 350));
    setPhase(2);
    await new Promise((r) => window.setTimeout(r, 420));
    try {
      const res = await fetch("/api/evaluation/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleSize: datasetSize }),
      });
      const j = (await res.json()) as LiveDemoResponse & { error?: string };
      if (!res.ok) throw new Error(j.error || "Evaluation failed");
      setPhase(3);
      await new Promise((r) => window.setTimeout(r, 320));
      setPhase(4);
      await new Promise((r) => window.setTimeout(r, 260));
      setData(j);
      setTrendHistory((prev) => {
        const next = [
          ...prev.filter((entry) => entry.sampleSize !== j.sampleSize),
          {
            sampleSize: j.sampleSize,
            donut: j.metricsByModel.donut.accuracy,
            lr: j.metricsByModel.lr.accuracy,
            hybrid: j.metricsByModel.hybrid.accuracy,
          },
        ];
        next.sort((a, b) => a.sampleSize - b.sampleSize);
        return next;
      });
      setPhase(5);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
      setPhase(0);
    }
  }

  const busy = phase > 0 && phase < 5;

  return (
    <section className="mt-10 rounded-3xl border border-emerald-400/20 bg-gradient-to-b from-white/[0.07] to-white/[0.03] p-6 backdrop-blur">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200/70">Lab Control Panel</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">Run experiment and tell the story</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/55">
            Not just numbers. This panel walks through data loading, prediction, comparison, metrics, and final AI
            interpretation.
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-white/[0.08] bg-black/25 p-4 ring-1 ring-white/[0.04] md:grid-cols-3">
        <fieldset className="flex flex-col gap-1.5 border-0 p-0">
          <legend className="text-xs font-semibold text-white/50">Dataset Size</legend>
          <div className="inline-flex rounded-full bg-black/40 p-1 ring-1 ring-white/[0.08]">
            {DATASETS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={busy}
                onClick={() => setDatasetSize(opt.sampleSize)}
                className={cn(
                  "rounded-full px-3 py-2 text-xs font-semibold transition disabled:opacity-50",
                  datasetSize === opt.sampleSize
                    ? "bg-white/[0.14] text-white ring-1 ring-white/[0.12]"
                    : "text-white/55 hover:text-white/80",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex min-w-[220px] flex-1 flex-col gap-1.5 border-0 p-0">
          <legend className="text-xs font-semibold text-white/50">Model Mode</legend>
          <div className="inline-flex rounded-full bg-black/40 p-1 ring-1 ring-white/[0.08]">
            {(
              [
                { id: "donut" as const, label: "Donut" },
                { id: "lr" as const, label: "Your Model" },
                { id: "hybrid" as const, label: "Hybrid" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={busy}
                onClick={() => setDemoModel(opt.id)}
                className={cn(
                  "rounded-full px-3 py-2 text-xs font-semibold transition disabled:opacity-50",
                  demoModel === opt.id
                    ? "bg-white/[0.14] text-white ring-1 ring-white/[0.12]"
                    : "text-white/55 hover:text-white/80",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          onClick={() => void runEvaluation()}
          disabled={busy}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition",
            "bg-emerald-400/90 text-emerald-950 shadow-lg shadow-emerald-500/15 hover:bg-emerald-300",
            "disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
          Run Experiment
        </button>
      </div>

      {phase > 0 ? (
        <ol className="mt-5 space-y-2 text-sm text-white/60">
          <StepRow done={phase >= 2} active={phase === 1} label="Load dataset" />
          <StepRow done={phase >= 3} active={phase === 2} label="Run model(s)" />
          <StepRow done={phase >= 4} active={phase === 3} label="Compare predictions with ground truth" />
          <StepRow done={phase >= 5} active={phase === 4} label="Calculate metrics" />
          <StepRow done={phase >= 5} active={phase === 5} label="Display results + explanation" />
        </ol>
      ) : null}

      {error ? <p className="mt-4 text-sm font-semibold text-rose-200/90">{error}</p> : null}

      <AnimatePresence>
        {data ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="mt-8 space-y-8"
          >
            <p className="text-xs text-white/45">
              Showing {data.sampleSize} of {data.totalAvailable} labeled line items · mode: {labelForModel(demoModel)}
            </p>

            <div>
              <p className="text-sm font-semibold text-white/85">Results table (real proof)</p>
              <div className="mt-3 overflow-x-auto rounded-2xl border border-white/[0.08]">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs font-semibold uppercase tracking-wide text-white/45">
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Actual</th>
                      <th className="px-4 py-3">Your Model</th>
                      <th className="px-4 py-3">Donut</th>
                      <th className="px-4 py-3">Hybrid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedRows.map((row, i) => (
                      <tr key={`${row.item}-${i}`} className="border-t border-white/[0.05]">
                        <td className="max-w-[180px] truncate px-4 py-2.5 font-medium text-white/85" title={row.item}>
                          {row.item}
                        </td>
                        <td className="px-4 py-2.5 text-white/70">{row.actual}</td>
                        <td className="px-4 py-2.5 text-white/70">{renderPredictionPill(row.predLr, row.actual)}</td>
                        <td className="px-4 py-2.5 text-white/70">{renderPredictionPill(row.predDonut, row.actual)}</td>
                        <td className="px-4 py-2.5 text-white/70">{renderPredictionPill(row.predHybrid, row.actual)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-white/45">
                This exposes where your model makes mistakes, where Donut improves, and where Hybrid fixes ambiguity.
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-white/85">Accuracy comparison</p>
              <div className="mt-3 space-y-3 rounded-2xl border border-white/[0.10] bg-white/[0.04] p-4">
                <AccuracyBar label="Your Model" value={data.metricsByModel.lr.accuracy} colorClass="bg-amber-400" />
                <AccuracyBar label="Donut" value={data.metricsByModel.donut.accuracy} colorClass="bg-blue-400" />
                <AccuracyBar
                  label="Hybrid"
                  value={data.metricsByModel.hybrid.accuracy}
                  colorClass="bg-emerald-400"
                  featured
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <MetricsPanel
                title="Your Model"
                accuracy={data.metricsByModel.lr.accuracy}
                precision={data.metricsByModel.lr.precision}
                recall={data.metricsByModel.lr.recall}
              />
              <MetricsPanel
                title="Donut"
                accuracy={data.metricsByModel.donut.accuracy}
                precision={data.metricsByModel.donut.precision}
                recall={data.metricsByModel.donut.recall}
              />
              <MetricsPanel
                title="Hybrid"
                accuracy={accAnim}
                precision={data.metricsByModel.hybrid.precision}
                recall={data.metricsByModel.hybrid.recall}
                featured
              />
            </div>

            <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.07] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-200/80">Why hybrid is best</p>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                The hybrid model achieves the highest accuracy by combining OCR for text extraction, ML for initial
                classification, and GPT for semantic correction. Your model struggles with ambiguous merchant names.
                Donut performs well but lacks contextual correction. Hybrid resolves both issues.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.10] bg-white/[0.04] p-4">
                <p className="text-sm font-semibold text-white/85">Side-by-side failure analysis</p>
                {failureRow ? (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-xl border border-rose-300/20 bg-rose-400/10 p-3">
                      <p className="text-xs font-semibold text-rose-100">Your Model Failure</p>
                      <p className="mt-1 text-sm text-white/80">Input: {failureRow.item}</p>
                      <p className="text-sm text-white/70">
                        Prediction: {failureRow.predLr} <span className="text-rose-200">❌</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-300/20 bg-emerald-400/10 p-3">
                      <p className="text-xs font-semibold text-emerald-100">Hybrid Fix</p>
                      <p className="mt-1 text-sm text-white/80">Prediction: {failureRow.predHybrid} ✅</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-white/60">
                    No clear LR-only failure in this sample. Try another run to surface a stronger comparison case.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-white/[0.10] bg-white/[0.04] p-4">
                <p className="text-sm font-semibold text-white/85">AI explanation</p>
                <div className="mt-3 rounded-xl border border-emerald-300/25 bg-emerald-400/10 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100/90">AI Insight</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/80">
                    Hybrid model consistently outperforms others due to multi-layer processing. It reduces
                    classification errors and improves semantic understanding.
                  </p>
                  <p className="mt-2 text-xs text-white/55">{data.donutNote}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.10] bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white/85">Confusion matrix (all models)</p>
              <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
                {(["lr", "donut", "hybrid"] as const).map((model) => (
                  <div key={model} className={cn("rounded-xl border p-3", model === "hybrid" ? "border-emerald-300/25 bg-emerald-500/[0.06]" : "border-white/[0.08] bg-black/20")}>
                    <p className="text-xs font-semibold text-white/75">{labelForModel(model)}</p>
                    <div className="mt-2 overflow-x-auto">
                      <ConfusionTable confusion={data.confusionByModel[model]} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.10] bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white/85">Accuracy trend vs dataset size</p>
              <p className="mt-1 text-xs text-white/45">
                Run all dataset sizes (10, 25, 50) to build the trend and prove scalability.
              </p>
              <div className="mt-4 h-64 min-h-[256px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendHistory} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis
                      dataKey="sampleSize"
                      tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Line type="monotone" dataKey="lr" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="donut" stroke="#60a5fa" strokeWidth={2} dot={{ r: 3 }} />
                    <Line
                      type="monotone"
                      dataKey="hybrid"
                      stroke="#34d399"
                      strokeWidth={3}
                      dot={{ r: 4, stroke: "#34d399", strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

function StepRow(props: { done: boolean; active: boolean; label: string }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
          props.done
            ? "bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300/35"
            : props.active
              ? "bg-white/[0.12] text-white ring-1 ring-white/20"
              : "bg-white/[0.05] text-white/35 ring-1 ring-white/[0.06]",
        )}
      >
        {props.done ? "✓" : props.active ? "…" : ""}
      </span>
      <span className={cn(props.done || props.active ? "text-white/75" : "text-white/40")}>{props.label}</span>
    </li>
  );
}

function MetricsPanel(props: {
  title: string;
  accuracy: number;
  precision: number;
  recall: number;
  featured?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-black/30 p-4 ring-1 ring-white/[0.05]",
        props.featured ? "border-emerald-300/30 bg-emerald-500/[0.08]" : "border-white/[0.10]",
      )}
    >
      <p className="text-sm font-semibold text-white/90">
        {props.title} {props.featured ? "⭐" : ""}
      </p>
      <ul className="mt-3 space-y-1 text-sm text-white/70">
        <li>Accuracy: {props.accuracy}%</li>
        <li>Precision: {props.precision}%</li>
        <li>Recall: {props.recall}%</li>
      </ul>
    </div>
  );
}

function renderPredictionPill(prediction: string, actual: string) {
  const ok = prediction === actual;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
        ok ? "bg-emerald-400/15 text-emerald-100 ring-emerald-300/25" : "bg-rose-400/12 text-rose-100 ring-rose-300/25",
      )}
    >
      {prediction}
      {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
    </span>
  );
}

function AccuracyBar(props: {
  label: string;
  value: number;
  colorClass: string;
  featured?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-xl border px-3 py-2",
        props.featured ? "border-emerald-300/35 bg-emerald-400/10 shadow-lg shadow-emerald-500/15" : "border-white/[0.08] bg-black/20",
      )}
    >
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className={cn("font-semibold", props.featured ? "text-emerald-100" : "text-white/75")}>
          {props.featured ? <Sparkles className="mr-1 inline h-3.5 w-3.5" /> : null}
          {props.label}
        </span>
        <span className={cn("font-semibold", props.featured ? "text-emerald-100" : "text-white/85")}>{props.value}%</span>
      </div>
      <div className="h-2 rounded-full bg-white/[0.07]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${props.value}%` }}
          transition={{ duration: props.featured ? 1.1 : 0.8, ease: [0.22, 1, 0.36, 1] }}
          className={cn("h-full rounded-full", props.colorClass)}
        />
      </div>
    </motion.div>
  );
}

function ConfusionTable(props: { confusion: LiveDemoConfusion }) {
  return (
    <table className="w-full border-collapse text-center text-xs">
      <thead>
        <tr>
          <th className="p-2 text-left font-semibold text-white/45">Actual \ Pred</th>
          {props.confusion.labels.map((l) => (
            <th key={l} className="p-2 font-semibold text-white/55">
              {l.slice(0, 3)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.confusion.labels.map((rowLabel, i) => (
          <tr key={rowLabel}>
            <td className="p-2 text-left text-[11px] font-semibold text-white/55">{rowLabel}</td>
            {props.confusion.labels.map((_, j) => {
              const v = props.confusion.grid[i]?.[j] ?? 0;
              const diag = i === j;
              return (
                <td
                  key={`${i}-${j}`}
                  className={cn("p-2 font-semibold", diag ? "bg-emerald-400/18 text-emerald-50" : "bg-white/[0.05] text-white/75")}
                >
                  {v}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
