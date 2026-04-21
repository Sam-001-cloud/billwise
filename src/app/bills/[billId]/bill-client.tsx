"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, FileText, Pencil, Sparkles, TriangleAlert, X } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { cn } from "@/lib/cn";

type BillRes = {
  billId: string;
  originalFilename: string;
  mimeType: string;
  uploadedAt: string;
  status: string;
  ocrText: string | null;
  billTotal: number | null;
  items: Array<{ item: string; amount: number; category: string }> | null;
  analytics:
    | { total: number; categories: Record<string, number>; anomalies: string[] }
    | null;
  insights: Array<{ text: string; severity?: "info" | "warning" }> | null;
};

const CATEGORY_ORDER = [
  "Food",
  "Shopping",
  "Utilities",
  "Subscription",
  "Transport",
  "Healthcare",
  "Entertainment",
  "Tax",
  "Other",
] as const;

export function BillClient({ billId }: { billId: string }) {
  const router = useRouter();
  const [bill, setBill] = React.useState<BillRes | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [draftItems, setDraftItems] = React.useState<
    Array<{ item: string; amount: string; category: string }>
  >([]);
  const [draftBillTotal, setDraftBillTotal] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/bills/${billId}`, { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) {
          const next = encodeURIComponent(window.location.pathname);
          router.replace(`/login?next=${next}`);
          return null;
        }
        if (!r.ok) throw new Error("Bill not found");
        return (await r.json()) as BillRes;
      })
      .then((b) => {
        if (b) setBill(b);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed"));
  }, [billId, router]);

  React.useEffect(() => {
    if (!bill) return;
    if (!editing) return;
    setDraftItems(
      (bill.items || []).map((x) => ({
        item: x.item,
        category: x.category,
        amount: String(x.amount),
      })),
    );
    const t =
      bill.billTotal != null
        ? String(bill.billTotal)
        : bill.analytics?.total != null
          ? String(bill.analytics.total)
          : "";
    setDraftBillTotal(t);
  }, [bill, editing]);

  async function saveEdits() {
    if (!bill) return;
    setSaving(true);
    setSaveError(null);
    try {
      let billTotal: number | null = null;
      if (draftBillTotal.trim() !== "") {
        const n = Number(draftBillTotal);
        if (!Number.isFinite(n)) {
          throw new Error("Final bill amount must be a number");
        }
        billTotal = n;
      }

      const res = await fetch(`/api/bills/${bill.billId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billTotal,
          items: draftItems.map((x) => ({
            item: x.item,
            category: x.category,
            amount: x.amount,
          })),
        }),
      });
      const j = (await res.json()) as BillRes & { error?: string };
      if (!res.ok) throw new Error(j.error || "Failed to save");
      setBill(j);
      setEditing(false);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <Shell>
        <p className="text-sm font-semibold text-red-200/90">{error}</p>
      </Shell>
    );
  }

  if (!bill) {
    return (
      <Shell>
        <p className="text-sm text-white/60">Loading…</p>
      </Shell>
    );
  }

  if (bill.status !== "complete") {
    return (
      <Shell>
        <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-6 backdrop-blur">
          <p className="text-sm font-semibold text-white/85">
            This bill is still processing.
          </p>
          <Link
            href={`/bills/${billId}/processing`}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]"
          >
            View status <ArrowRight className="h-4 w-4 text-white/60" />
          </Link>
        </div>
      </Shell>
    );
  }

  const fileUrl = `/api/bills/${billId}/file`;
  const isPdf = bill.mimeType === "application/pdf";
  const displayedTotal =
    bill.billTotal != null ? bill.billTotal : bill.analytics?.total ?? 0;

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-white/45">
            Bill breakdown
          </p>
          <p className="mt-1 text-sm font-semibold text-white/80">
            {bill.originalFilename}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]"
            >
              <Pencil className="h-4 w-4 text-white/60" />
              Edit amounts
            </button>
          ) : (
            <>
              <button
                onClick={() => setEditing(false)}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10] disabled:opacity-60"
              >
                <X className="h-4 w-4 text-white/60" />
                Cancel
              </button>
              <button
                onClick={saveEdits}
                disabled={saving}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
                  "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
                  "shadow-[0_10px_40px_rgba(13,146,137,0.25)] transition",
                  "hover:translate-y-[-1px] hover:shadow-[0_14px_55px_rgba(13,146,137,0.30)]",
                  "disabled:opacity-60 disabled:hover:translate-y-0",
                )}
              >
                <Check className="h-4 w-4" />
                {saving ? "Saving…" : "Save"}
              </button>
            </>
          )}
        </div>
      </div>

      {saveError ? (
        <p className="mt-4 text-sm font-semibold text-red-200/90">{saveError}</p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Stat
          title="Total spent"
          value={`₹${Math.round(displayedTotal)}`}
          sub={
            bill.billTotal != null
              ? "Detected final bill amount (editable)"
              : "Computed from extracted items"
          }
        />
        <Stat
          title="Top category"
          value={topCategory(bill.analytics?.categories || {})?.name || "—"}
          sub={
            topCategory(bill.analytics?.categories || {})?.value
              ? `₹${Math.round(topCategory(bill.analytics?.categories || {})!.value)}`
              : "—"
          }
        />
        <Stat
          title="Alerts"
          value={`${bill.analytics?.anomalies?.length ?? 0}`}
          sub="Detected anomalies"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card title="Bill preview">
          <div className="overflow-hidden rounded-2xl ring-1 ring-white/[0.10]">
            {isPdf ? (
              <iframe
                className="h-[520px] w-full bg-black/30"
                src={fileUrl}
                title="Bill PDF"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={fileUrl}
                alt={bill.originalFilename}
                className="max-h-[520px] w-full bg-black/30 object-contain"
              />
            )}
          </div>
          <div className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-white/55">
            <FileText className="h-4 w-4 text-white/45" />
            Preview
          </div>
        </Card>

        <Card title="Extracted items">
          {editing ? (
            <div className="mb-4 rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
              <p className="text-xs font-semibold text-white/70">Final bill amount</p>
              <p className="mt-1 text-[11px] text-white/45">
                This is what BillWise uses as your spend total for dashboards/history.
              </p>
              <input
                value={draftBillTotal}
                onChange={(e) => setDraftBillTotal(e.target.value)}
                className="mt-3 w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.08] outline-none focus:ring-white/[0.16]"
                placeholder="e.g. 1381"
                inputMode="decimal"
              />
            </div>
          ) : null}
          <div className="space-y-3">
            {!editing
              ? (bill.items || []).map((it) => (
                  <div
                    key={`${it.item}-${it.amount}`}
                    className="flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white/80">
                        {it.item}
                      </p>
                      <p className="text-xs text-white/45">{it.category}</p>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      ₹{Math.round(it.amount)}
                    </p>
                  </div>
                ))
              : draftItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06] md:grid-cols-[1fr_160px_120px]"
                  >
                    <input
                      value={it.item}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDraftItems((cur) =>
                          cur.map((x, i) => (i === idx ? { ...x, item: v } : x)),
                        );
                      }}
                      className="w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.08] outline-none focus:ring-white/[0.16]"
                      placeholder="Item"
                    />
                    <select
                      value={it.category}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDraftItems((cur) =>
                          cur.map((x, i) => (i === idx ? { ...x, category: v } : x)),
                        );
                      }}
                      className="w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.08] outline-none focus:ring-white/[0.16]"
                    >
                      {CATEGORY_ORDER.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      value={it.amount}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDraftItems((cur) =>
                          cur.map((x, i) => (i === idx ? { ...x, amount: v } : x)),
                        );
                      }}
                      className="w-full rounded-xl bg-black/30 px-3 py-2 text-sm text-white ring-1 ring-white/[0.08] outline-none focus:ring-white/[0.16]"
                      placeholder="Amount"
                      inputMode="decimal"
                    />
                    <div className="md:col-span-3 flex justify-end">
                      <button
                        onClick={() =>
                          setDraftItems((cur) => cur.filter((_, i) => i !== idx))
                        }
                        className="text-xs font-semibold text-red-200/90 hover:text-red-200"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
          </div>

          {editing ? (
            <button
              onClick={() =>
                setDraftItems((cur) => [
                  ...cur,
                  { item: "", category: "Other", amount: "" },
                ])
              }
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]"
            >
              Add item
            </button>
          ) : null}

          {bill.ocrText ? (
            <details className="mt-4 rounded-2xl bg-black/20 p-4 ring-1 ring-white/[0.06]">
              <summary className="cursor-pointer text-sm font-semibold text-white/75">
                View raw OCR text
              </summary>
              <pre className="mt-3 whitespace-pre-wrap text-xs leading-5 text-white/55">
                {bill.ocrText}
              </pre>
            </details>
          ) : null}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card title="AI insights">
          <div className="space-y-3">
            {(bill.insights || []).map((x, idx) => (
              <div
                key={idx}
                className={cn(
                  "rounded-2xl px-4 py-3 ring-1",
                  x.severity === "warning"
                    ? "bg-[linear-gradient(90deg,rgba(239,68,68,0.16),rgba(245,158,11,0.10))] ring-white/[0.10]"
                    : "bg-black/20 ring-white/[0.06]",
                )}
              >
                <div className="flex items-start gap-2">
                  {x.severity === "warning" ? (
                    <TriangleAlert className="mt-0.5 h-4 w-4 text-amber-200/90" />
                  ) : (
                    <Sparkles className="mt-0.5 h-4 w-4 text-emerald-200/80" />
                  )}
                  <p className="text-sm text-white/75">{x.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Category breakdown">
          <div className="space-y-3">
            {buildCategoryRows(bill.analytics?.categories || {}).map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06]"
              >
                <p className="text-sm font-semibold text-white/80">{k}</p>
                <p className="text-sm font-semibold text-white">
                  ₹{Math.round(v)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-44 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.38),rgba(13,146,137,0)_60%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <Link
          href="/upload"
          className="rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]"
        >
          Upload another
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-4">
        {children}
      </main>
    </div>
  );
}

function Stat({
  title,
  value,
  sub,
}: {
  title: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
      <p className="text-xs font-semibold tracking-wide text-white/60">{title}</p>
      <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-white">
        {value}
      </p>
      <p className="mt-1 text-sm text-white/55">{sub}</p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
      <p className="text-sm font-semibold text-white/85">{title}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function topCategory(categories: Record<string, number>) {
  const entries = Object.entries(categories);
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return { name: entries[0]![0], value: entries[0]![1] };
}

function buildCategoryRows(categories: Record<string, number>) {
  const merged: Array<[string, number]> = CATEGORY_ORDER.map((k) => [k, categories[k] || 0]);
  for (const [k, v] of Object.entries(categories)) {
    if (!CATEGORY_ORDER.includes(k as (typeof CATEGORY_ORDER)[number])) {
      merged.push([k, v]);
    }
  }
  return merged;
}

