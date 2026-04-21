"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, BellOff, Pencil, Plus, Trash2 } from "lucide-react";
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
  nextBillingDate: string;
  category: Category;
  reminderEnabled: boolean;
};

const cycleLabel: Record<BillingCycle, string> = {
  monthly: "month",
  weekly: "week",
  yearly: "year",
};

function toMonthly(amount: number, cycle: BillingCycle) {
  if (cycle === "weekly") return amount * 4.33;
  if (cycle === "yearly") return amount / 12;
  return amount;
}

export default function SubscriptionsPage() {
  useUserId({ redirectTo: "/login" });
  const [rows, setRows] = React.useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Partial<SubscriptionRow>>({});

  const monthlyTotal = rows.reduce((sum, r) => sum + toMonthly(r.amount, r.billingCycle), 0);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/subscriptions", { cache: "no-store" });
      const data = (await res.json()) as { subscriptions?: SubscriptionRow[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to load subscriptions");
      setRows(data.subscriptions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function remove(id: string) {
    const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.subscriptionId !== id));
    }
  }

  async function toggleReminder(row: SubscriptionRow) {
    const res = await fetch(`/api/subscriptions/${row.subscriptionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reminderEnabled: !row.reminderEnabled }),
    });
    if (!res.ok) return;
    setRows((prev) =>
      prev.map((r) =>
        r.subscriptionId === row.subscriptionId
          ? { ...r, reminderEnabled: !row.reminderEnabled }
          : r,
      ),
    );
  }

  function startEdit(row: SubscriptionRow) {
    setEditingId(row.subscriptionId);
    setDraft(row);
  }

  async function saveEdit() {
    if (!editingId) return;
    const res = await fetch(`/api/subscriptions/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const data = (await res.json()) as { subscription?: SubscriptionRow; error?: string };
    if (!res.ok || !data.subscription) {
      setError(data.error || "Failed to update subscription");
      return;
    }
    setRows((prev) =>
      prev.map((r) => (r.subscriptionId === editingId ? data.subscription! : r)),
    );
    setEditingId(null);
    setDraft({});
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
          href="/subscriptions/add"
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
            "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
          )}
        >
          <Plus className="h-4 w-4" />
          Add subscription
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-4">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Manage subscriptions</h1>
        <p className="mt-2 text-sm text-white/60">
          Edit, delete, and toggle reminders for recurring expenses.
        </p>
        <div className="mt-4">
          <Link
            href="/subscriptions/add"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
              "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
            )}
          >
            <Plus className="h-4 w-4" />
            Add subscription
          </Link>
        </div>
        <p className="mt-4 text-sm font-semibold text-white/80">
          Current monthly load: ₹{Math.round(monthlyTotal)}
        </p>

        {error ? <p className="mt-4 text-sm font-semibold text-red-200/90">{error}</p> : null}

        <div className="mt-6 space-y-3">
          {loading ? <p className="text-sm text-white/60">Loading subscriptions…</p> : null}

          {!loading && rows.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/[0.10]">
              <p className="text-sm text-white/65">No subscriptions found yet.</p>
            </div>
          ) : null}

          {rows.map((row) => (
            <motion.div
              key={row.subscriptionId}
              className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/[0.10]"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white/90">{row.name}</p>
                  <p className="mt-1 text-xs text-white/55">
                    ₹{Math.round(row.amount)}/{cycleLabel[row.billingCycle]} • {row.category} •
                    Next {new Date(`${row.nextBillingDate}T00:00:00`).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleReminder(row)}
                    className="rounded-full bg-black/30 p-2 ring-1 ring-white/[0.10] hover:bg-black/45"
                    title={row.reminderEnabled ? "Disable reminder" : "Enable reminder"}
                  >
                    {row.reminderEnabled ? (
                      <Bell className="h-4 w-4 text-emerald-200" />
                    ) : (
                      <BellOff className="h-4 w-4 text-white/60" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(row)}
                    className="rounded-full bg-black/30 p-2 ring-1 ring-white/[0.10] hover:bg-black/45"
                    title="Edit subscription"
                  >
                    <Pencil className="h-4 w-4 text-white/70" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(row.subscriptionId)}
                    className="rounded-full bg-black/30 p-2 ring-1 ring-white/[0.10] hover:bg-red-400/25"
                    title="Delete subscription"
                  >
                    <Trash2 className="h-4 w-4 text-red-200" />
                  </button>
                </div>
              </div>

              {editingId === row.subscriptionId ? (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
                  <input
                    value={draft.name || ""}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                    className={inputCls}
                  />
                  <input
                    value={draft.amount ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, amount: Number(e.target.value || 0) }))
                    }
                    className={inputCls}
                  />
                  <select
                    value={draft.billingCycle || "monthly"}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, billingCycle: e.target.value as BillingCycle }))
                    }
                    className={inputCls}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                  <input
                    type="date"
                    value={draft.nextBillingDate || ""}
                    onChange={(e) => setDraft((d) => ({ ...d, nextBillingDate: e.target.value }))}
                    className={inputCls}
                  />
                  <div className="md:col-span-4 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-full bg-white/[0.06] px-4 py-2 text-xs font-semibold ring-1 ring-white/[0.10]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void saveEdit();
                      }}
                      className="rounded-full bg-[linear-gradient(90deg,#16c1b6,#0d9289)] px-4 py-2 text-xs font-semibold text-black"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : null}
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}

const inputCls = cn(
  "w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white outline-none",
  "ring-1 ring-white/[0.10] focus:ring-[#16c1b6]",
);
