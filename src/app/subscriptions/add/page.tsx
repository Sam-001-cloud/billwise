"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCircle2, Sparkles } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { cn } from "@/lib/cn";

type BillingCycle = "monthly" | "weekly" | "yearly";
type Category = "Entertainment" | "Utilities" | "Fitness" | "Other";

type SubscriptionRow = {
  subscriptionId: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
};

const NAME_SUGGESTIONS = [
  "Netflix",
  "Spotify",
  "Amazon Prime",
  "YouTube Premium",
  "Apple Music",
  "Gym Membership",
];

const CYCLE_LABEL: Record<BillingCycle, string> = {
  monthly: "month",
  weekly: "week",
  yearly: "year",
};

function formatDate(input: string) {
  if (!input) return "—";
  const date = new Date(`${input}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function cycleToMonthlyAmount(amount: number, cycle: BillingCycle) {
  if (cycle === "weekly") return amount * 4.33;
  if (cycle === "yearly") return amount / 12;
  return amount;
}

export default function AddSubscriptionPage() {
  useUserId({ redirectTo: "/login" });
  const router = useRouter();

  const [name, setName] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [billingCycle, setBillingCycle] = React.useState<BillingCycle>("monthly");
  const [nextBillingDate, setNextBillingDate] = React.useState("");
  const [category, setCategory] = React.useState<Category>("Entertainment");
  const [reminderEnabled, setReminderEnabled] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [showSuccess, setShowSuccess] = React.useState(false);
  const [existingSubs, setExistingSubs] = React.useState<SubscriptionRow[]>([]);

  React.useEffect(() => {
    fetch("/api/subscriptions", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as { subscriptions?: SubscriptionRow[] };
        if (!res.ok) return;
        setExistingSubs(data.subscriptions || []);
      })
      .catch(() => {});
  }, []);

  const numericAmount = Number(amount);
  const monthlyCost = Number.isFinite(numericAmount)
    ? cycleToMonthlyAmount(numericAmount, billingCycle)
    : 0;

  const totalExistingMonthly = existingSubs.reduce(
    (sum, s) => sum + cycleToMonthlyAmount(s.amount, s.billingCycle),
    0,
  );
  const totalAfterAdd = totalExistingMonthly + monthlyCost;

  const duplicate = existingSubs.find(
    (s) => s.name.trim().toLowerCase() === name.trim().toLowerCase() && name.trim().length > 1,
  );

  const filteredSuggestions = NAME_SUGGESTIONS.filter((s) =>
    name.trim()
      ? s.toLowerCase().includes(name.trim().toLowerCase())
      : true,
  ).slice(0, 4);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          amount: numericAmount,
          billingCycle,
          nextBillingDate,
          category,
          reminderEnabled,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(payload.error || "Failed to add subscription");
      setShowSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 850);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add subscription");
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-44 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.38),rgba(13,146,137,0)_60%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/dashboard" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <Link
          href="/subscriptions"
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
            "bg-white/[0.06] ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]",
          )}
        >
          Manage subscriptions
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-2">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Add Subscription</h1>
        <p className="mt-2 text-sm text-white/60">
          Track your recurring expenses and avoid hidden charges.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-5">
          <motion.form
            onSubmit={onSubmit}
            className="lg:col-span-3 rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Subscription Name">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Netflix / Spotify / Gym"
                  required
                  className={inputCls}
                />
              </Field>

              <Field label="Amount">
                <div className={cn(inputCls, "flex items-center gap-2")}>
                  <span className="text-white/55">₹</span>
                  <input
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    inputMode="decimal"
                    placeholder="499"
                    required
                    className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/30"
                  />
                </div>
              </Field>

              <Field label="Billing Cycle">
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className={inputCls}
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </Field>

              <Field label="Next Billing Date">
                <input
                  type="date"
                  value={nextBillingDate}
                  onChange={(e) => setNextBillingDate(e.target.value)}
                  required
                  className={inputCls}
                />
              </Field>

              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className={inputCls}
                >
                  <option value="Entertainment">Entertainment</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Fitness">Fitness</option>
                  <option value="Other">Other</option>
                </select>
              </Field>

              <Field label="Reminder">
                <button
                  type="button"
                  onClick={() => setReminderEnabled((v) => !v)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm ring-1 transition",
                    reminderEnabled
                      ? "bg-emerald-400/15 text-white ring-emerald-300/40"
                      : "bg-black/30 text-white/70 ring-white/[0.10]",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    Notify before renewal
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-6 w-11 items-center rounded-full p-1 transition",
                      reminderEnabled ? "bg-emerald-300/70" : "bg-white/20",
                    )}
                  >
                    <span
                      className={cn(
                        "h-4 w-4 rounded-full bg-black transition",
                        reminderEnabled ? "translate-x-5" : "translate-x-0",
                      )}
                    />
                  </span>
                </button>
              </Field>
            </div>

            <AnimatePresence>
              {filteredSuggestions.length > 0 && name.trim().length > 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="mt-4 rounded-2xl bg-black/25 p-3 ring-1 ring-white/[0.08]"
                >
                  <p className="text-xs font-semibold text-white/60">Smart suggestions</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {filteredSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setName(s)}
                        className="rounded-full bg-white/[0.08] px-3 py-1 text-xs font-semibold text-white/80 ring-1 ring-white/[0.10] hover:bg-white/[0.12]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {duplicate ? (
              <p className="mt-4 rounded-xl bg-amber-300/10 px-3 py-2 text-xs font-semibold text-amber-100 ring-1 ring-amber-200/20">
                You already have a similar subscription: {duplicate.name}
              </p>
            ) : null}

            {error ? <p className="mt-4 text-sm font-semibold text-red-200/90">{error}</p> : null}

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={{ scale: 0.985 }}
              className={cn(
                "mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
                "shadow-[0_10px_40px_rgba(13,146,137,0.25)] transition",
                "hover:translate-y-[-1px] hover:shadow-[0_16px_55px_rgba(13,146,137,0.33)]",
                "disabled:opacity-60 disabled:hover:translate-y-0",
              )}
            >
              + Add Subscription
            </motion.button>
          </motion.form>

          <motion.aside
            className="lg:col-span-2 space-y-4"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05, duration: 0.35 }}
          >
            <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                Live Preview
              </p>
              <div className="mt-4 rounded-2xl bg-black/25 p-4 ring-1 ring-white/[0.08]">
                <p className="text-lg font-semibold text-white/90">{name.trim() || "Netflix"}</p>
                <p className="mt-1 text-sm text-white/75">
                  ₹{Number.isFinite(numericAmount) ? Math.round(numericAmount) : 499}/
                  {CYCLE_LABEL[billingCycle]}
                </p>
                <p className="mt-3 text-xs text-white/55">
                  Next billing: {formatDate(nextBillingDate)}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-white/85">
                <Sparkles className="h-4 w-4 text-emerald-200/80" />
                AI Insight
              </div>
              <p className="mt-2 text-sm leading-6 text-white/65">
                You already have {existingSubs.length} subscriptions costing about ₹
                {Math.round(totalExistingMonthly)}/month. After this addition, your recurring
                monthly load is ~₹{Math.round(totalAfterAdd)}.
              </p>
            </div>
          </motion.aside>
        </div>
      </main>

      <AnimatePresence>
        {showSuccess ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 rounded-2xl bg-emerald-400/15 px-4 py-3 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-300/30 backdrop-blur"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Subscription added successfully
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/50">
        {props.label}
      </span>
      <div className="mt-2">{props.children}</div>
    </label>
  );
}

const inputCls = cn(
  "w-full rounded-2xl bg-black/30 px-4 py-3 text-sm text-white",
  "ring-1 ring-white/[0.10] outline-none transition",
  "placeholder:text-white/35 focus:ring-[#16c1b6]",
);
