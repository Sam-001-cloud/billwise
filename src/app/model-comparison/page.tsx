"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipPayload } from "recharts";
import { ArrowLeft, Check, GitCompare, Sparkles, X } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { LiveEvaluationDemo } from "@/components/model-comparison/LiveEvaluationDemo";
import { cn } from "@/lib/cn";

type ModelId = "donut" | "lr" | "hybrid";

const ACCURACY = {
  donut: 92,
  hybrid: 95,
  lr: 85,
} as const;

const BAR_ORDER = [
  { id: "donut" as const, label: "Donut", acc: ACCURACY.donut, fill: "#3b82f6" },
  { id: "lr" as const, label: "Your model", acc: ACCURACY.lr, fill: "#f59e0b" },
  { id: "hybrid" as const, label: "Hybrid", acc: ACCURACY.hybrid, fill: "#16c1b6" },
];

const CATEGORY_EVAL = [
  { category: "Food", correctPct: 80 },
  { category: "Subscription", correctPct: 90 },
  { category: "Utilities", correctPct: 85 },
];

const INSIGHTS: Record<
  ModelId,
  { headline: string; body: string; secondary: string }
> = {
  hybrid: {
    headline: "BillWise leads on end-to-end bill intelligence.",
    body: "BillWise outperforms Donut in overall accuracy due to its hybrid architecture combining OCR, machine learning, and generative AI. The pipeline is tuned for noisy scans, mixed layouts, and real-world receipts—not only clean PDFs.",
    secondary:
      "Donut performs well in structured document understanding but lacks the flexibility to explain decisions, plug in a custom classifier, or recover when text is imperfect.",
  },
  donut: {
    headline: "Donut is strong on clean, structured documents.",
    body: "Donut (Document Understanding Transformer) reaches 92% accuracy when the document layout is consistent and text is machine-readable. It excels at end-to-end parsing without a separate OCR stage.",
    secondary:
      "Where Donut struggles is explainability, customization, and hybrid fallbacks when OCR quality drops—areas where BillWise deliberately invests.",
  },
  lr: {
    headline: "Your ML model is a fast, transparent baseline.",
    body: "The logistic regression model scores 85% and is ideal for lightweight classification on engineered features. It is inexpensive to run and easy to audit compared with large transformer stacks.",
    secondary:
      "Accuracy is lower than Donut or the hybrid stack, but it pairs well with rules and AI in BillWise to lift precision where it matters most.",
  },
};

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!;
  const row = p.payload as { label?: string } | undefined;
  const label = row?.label ?? (typeof p.name === "string" || typeof p.name === "number" ? String(p.name) : "Accuracy");
  const raw = p.value;
  const value = typeof raw === "number" ? raw : Number(raw);
  return (
    <div className="rounded-xl border border-white/[0.12] bg-[#0b0d12] px-3 py-2 shadow-xl">
      <p className="text-xs font-semibold text-white/70">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-white">{Number.isFinite(value) ? `${value}%` : "—"}</p>
    </div>
  );
}

export default function ModelComparisonPage() {
  useUserId({ redirectTo: "/login" });
  const [selected, setSelected] = React.useState<ModelId>("hybrid");
  const [chartKey, setChartKey] = React.useState(0);

  React.useEffect(() => {
    setChartKey((k) => k + 1);
  }, [selected]);

  const chartData = BAR_ORDER.map((row) => ({
    ...row,
    label: row.label,
    dim: selected !== row.id,
  }));

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[640px] w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.32),rgba(13,146,137,0)_58%)] blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[420px] w-[420px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.18),rgba(59,130,246,0)_60%)] blur-3xl" />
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
          <GitCompare className="h-4 w-4 text-emerald-200/80" />
          Research
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">Model comparison</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          Performance comparison between BillWise AI and Donut (Document Understanding Transformer)—accuracy,
          trade-offs, and how the hybrid stack behaves in production-like conditions.
        </p>

        <section className="mt-8 rounded-3xl border border-white/[0.10] bg-white/[0.04] p-5 backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white/90">Select model</p>
              <p className="mt-1 text-xs text-white/50">
                Updates the highlighted accuracy card, chart emphasis, and insight copy.
              </p>
            </div>
            <div className="inline-flex rounded-full bg-black/35 p-1 ring-1 ring-white/[0.08]">
              {(
                [
                  { id: "donut" as const, label: "Donut" },
                  { id: "lr" as const, label: "Your model" },
                  { id: "hybrid" as const, label: "Hybrid" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelected(opt.id)}
                  className={cn(
                    "rounded-full px-4 py-2 text-xs font-semibold transition",
                    selected === opt.id
                      ? "bg-white/[0.14] text-white shadow-sm ring-1 ring-white/[0.14]"
                      : "text-white/55 hover:text-white/80",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <AccuracyCard
            title="Donut"
            accent="border-blue-400/25 bg-gradient-to-br from-blue-500/15 to-transparent"
            dotClass="bg-blue-400"
            accuracy={ACCURACY.donut}
            typeLabel="Transformer"
            active={selected === "donut"}
          />
          <AccuracyCard
            title="BillWise hybrid"
            accent="border-emerald-300/30 bg-gradient-to-br from-emerald-400/18 to-transparent"
            dotClass="bg-emerald-300"
            accuracy={ACCURACY.hybrid}
            typeLabel="OCR + ML + AI"
            active={selected === "hybrid"}
            featured
          />
          <AccuracyCard
            title="Your ML model"
            accent="border-amber-300/25 bg-gradient-to-br from-amber-400/16 to-transparent"
            dotClass="bg-amber-300"
            accuracy={ACCURACY.lr}
            typeLabel="Logistic regression"
            active={selected === "lr"}
          />
        </section>

        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur lg:col-span-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-white/85">Accuracy by model</p>
                <p className="mt-1 text-xs text-white/50">Bars animate on load; hover any bar for the exact value.</p>
              </div>
              <span className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white/60 ring-1 ring-white/[0.08]">
                Classification
              </span>
            </div>
            <div className="mt-6 h-72 min-h-[288px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart key={chartKey} data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    content={(tip) => <ChartTooltip active={tip.active} payload={tip.payload} />}
                  />
                  <Bar dataKey="acc" radius={[10, 10, 0, 0]} animationDuration={900} animationEasing="ease-out" maxBarSize={56}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={entry.fill}
                        fillOpacity={entry.dim ? 0.35 : 1}
                        stroke={entry.dim ? "transparent" : "rgba(255,255,255,0.35)"}
                        strokeWidth={entry.dim ? 0 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur lg:col-span-2">
            <p className="text-sm font-semibold text-white/85">Category-level evaluation</p>
            <p className="mt-1 text-xs text-white/50">Share of predictions that matched ground truth labels.</p>
            <ul className="mt-5 space-y-4">
              {CATEGORY_EVAL.map((row) => (
                <li key={row.category}>
                  <div className="flex items-center justify-between text-xs font-semibold text-white/70">
                    <span>{row.category}</span>
                    <span className="text-white">{row.correctPct}% correct</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/[0.06]">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400/90 to-cyan-300/90"
                      initial={{ width: 0 }}
                      animate={{ width: `${row.correctPct}%` }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs leading-relaxed text-white/45">
              This view summarizes correct versus wrong predictions by category so stakeholders can see where the
              model is reliable—and where human review still helps.
            </p>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-3xl border border-white/[0.10] bg-white/[0.05] backdrop-blur">
          <div className="border-b border-white/[0.08] px-5 py-4">
            <p className="text-sm font-semibold text-white/85">Feature comparison</p>
            <p className="mt-1 text-xs text-white/50">Donut vs BillWise across the dimensions that matter for billing workflows.</p>
          </div>
          <div className="overflow-x-auto px-2 pb-2">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wide text-white/45">
                  <th className="px-4 py-3">Feature</th>
                  <th className="px-4 py-3">Donut</th>
                  <th className="px-4 py-3">BillWise</th>
                </tr>
              </thead>
              <tbody className="text-white/80">
                <FeatureRow label="OCR required" donut={<X className="h-4 w-4 text-rose-300/90" />} billwise={<Check className="h-4 w-4 text-emerald-300/90" />} donutText="No" billwiseText="Yes" />
                <FeatureRow label="Custom model" donut={<X className="h-4 w-4 text-rose-300/90" />} billwise={<Check className="h-4 w-4 text-emerald-300/90" />} donutText="No" billwiseText="Yes" />
                <FeatureRow label="Explainability" donut="Low" billwise="High" />
                <FeatureRow label="Flexibility" donut="Medium" billwise="High" />
                <FeatureRow label="Accuracy" donut="92%" billwise="95%" emphasize />
              </tbody>
            </table>
          </div>
        </section>

        <LiveEvaluationDemo />

        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-200/90" />
              <p className="text-sm font-semibold text-white/85">Key insights</p>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={selected}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="mt-4 space-y-3"
              >
                <p className="text-sm font-semibold text-white/90">{INSIGHTS[selected].headline}</p>
                <p className="text-sm leading-relaxed text-white/65">{INSIGHTS[selected].body}</p>
                <p className="text-sm leading-relaxed text-white/55">{INSIGHTS[selected].secondary}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
            <p className="text-sm font-semibold text-white/85">Why BillWise is better</p>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-white/65">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300/90" />
                Hybrid architecture improves accuracy by combining OCR recovery, classical ML, and generative reasoning.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300/90" />
                Better explainability: every classification can be tied to features, rules, or model rationale.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300/90" />
                Customizable ML model so teams can retrain on their own bill distributions.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300/90" />
                Real-time insights: anomalies, subscriptions, and savings opportunities—not just raw JSON.
              </li>
            </ul>
          </div>
        </section>

        <section className="mt-8">
          <p className="text-sm font-semibold text-white/85">Visual comparison</p>
          <p className="mt-1 text-xs text-white/50">Side-by-side: generic document in → what each system emphasizes out.</p>
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <VisualLane
              title="Donut"
              subtitle="Image → end-to-end JSON"
              imageLabel="Bill scan"
              outputTitle="Model output"
              muted
            >
              <pre className="max-h-44 overflow-auto text-[11px] leading-relaxed text-blue-100/85">
{`{
  "merchant": "City Mart",
  "total": 128.4,
  "lines": [
    {"desc": "Groceries", "amt": 96.1},
    {"desc": "Tax", "amt": 12.3}
  ]
}`}
              </pre>
            </VisualLane>
            <VisualLane
              title="BillWise"
              subtitle="Image → structured data + insights"
              imageLabel="Same bill scan"
              outputTitle="Structured + insights"
              featured
            >
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 font-semibold text-emerald-100 ring-1 ring-emerald-300/25">
                    Category: Food · 62%
                  </span>
                  <span className="rounded-full bg-cyan-400/12 px-2.5 py-1 font-semibold text-cyan-100 ring-1 ring-cyan-300/20">
                    Subscription risk: low
                  </span>
                </div>
                <div className="rounded-2xl bg-black/30 p-3 ring-1 ring-white/[0.06]">
                  <p className="text-[11px] font-semibold text-white/75">Line items</p>
                  <ul className="mt-2 space-y-1.5 text-[11px] text-white/65">
                    <li className="flex justify-between gap-2">
                      <span>Fresh produce</span>
                      <span className="text-white/80">₹42.00</span>
                    </li>
                    <li className="flex justify-between gap-2">
                      <span>Household</span>
                      <span className="text-white/80">₹54.10</span>
                    </li>
                  </ul>
                </div>
                <p className="text-[11px] leading-relaxed text-white/50">
                  Hybrid stack explains the category split, flags recurring merchants, and keeps totals aligned with OCR
                  text for auditability.
                </p>
              </div>
            </VisualLane>
          </div>
        </section>
      </main>
    </div>
  );
}

function AccuracyCard(props: {
  title: string;
  accent: string;
  dotClass: string;
  accuracy: number;
  typeLabel: string;
  active?: boolean;
  featured?: boolean;
}) {
  return (
    <motion.div
      layout
      className={cn(
        "relative overflow-hidden rounded-3xl border p-5 backdrop-blur transition",
        props.accent,
        props.featured ? "border-emerald-300/35 ring-1 ring-emerald-300/25" : "border-white/[0.10]",
        props.active ? "ring-2 ring-white/25" : "",
      )}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {props.featured ? (
        <div className="absolute right-4 top-4 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-100 ring-1 ring-emerald-300/30">
          Recommended
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", props.dotClass)} />
        <p className="text-sm font-semibold text-white/90">{props.title}</p>
      </div>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-white">{props.accuracy}%</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/45">Accuracy</p>
      <p className="mt-4 text-sm text-white/60">
        Type: <span className="text-white/85">{props.typeLabel}</span>
      </p>
    </motion.div>
  );
}

function FeatureRow(props: {
  label: string;
  donut: React.ReactNode;
  billwise: React.ReactNode;
  donutText?: string;
  billwiseText?: string;
  emphasize?: boolean;
}) {
  const donutCell =
    props.donutText != null ? (
      <span className="inline-flex items-center gap-2">
        {props.donut}
        <span>{props.donutText}</span>
      </span>
    ) : (
      <span className={props.emphasize ? "font-semibold text-white" : ""}>{props.donut}</span>
    );
  const billCell =
    props.billwiseText != null ? (
      <span className="inline-flex items-center gap-2">
        {props.billwise}
        <span>{props.billwiseText}</span>
      </span>
    ) : (
      <span className={props.emphasize ? "font-semibold text-emerald-100" : ""}>{props.billwise}</span>
    );

  return (
    <tr className="border-t border-white/[0.06]">
      <td className="px-4 py-3 font-medium text-white/75">{props.label}</td>
      <td className="px-4 py-3 text-white/70">{donutCell}</td>
      <td className="px-4 py-3 text-white/70">{billCell}</td>
    </tr>
  );
}

function VisualLane(props: {
  title: string;
  subtitle: string;
  imageLabel: string;
  outputTitle: string;
  featured?: boolean;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border p-5 backdrop-blur",
        props.featured ? "border-emerald-300/25 bg-white/[0.06]" : "border-white/[0.10] bg-white/[0.04]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white/90">{props.title}</p>
          <p className="mt-1 text-xs text-white/50">{props.subtitle}</p>
        </div>
        {props.featured ? (
          <span className="rounded-full bg-emerald-400/12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-100 ring-1 ring-emerald-300/25">
            Smarter output
          </span>
        ) : null}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={cn(
            "flex min-h-[140px] flex-col justify-between rounded-2xl bg-gradient-to-br p-4 ring-1",
            props.muted
              ? "from-blue-500/20 via-[#0b1020] to-[#050608] ring-blue-400/20"
              : "from-emerald-500/18 via-[#0b1020] to-[#050608] ring-emerald-300/22",
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">{props.imageLabel}</p>
          <div className="mt-6 space-y-2">
            <div className="h-2 w-3/4 rounded-full bg-white/[0.12]" />
            <div className="h-2 w-2/3 rounded-full bg-white/[0.08]" />
            <div className="h-2 w-5/6 rounded-full bg-white/[0.10]" />
          </div>
          <p className="mt-4 text-[10px] text-white/40">Representative receipt / statement frame</p>
        </div>
        <div className="rounded-2xl bg-black/35 p-4 ring-1 ring-white/[0.08]">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">{props.outputTitle}</p>
          <div className="mt-3">{props.children}</div>
        </div>
      </div>
    </div>
  );
}
