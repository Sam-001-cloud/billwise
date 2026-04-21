"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Trash2 } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { cn } from "@/lib/cn";

type BillRow = {
  billId: string;
  originalFilename: string;
  uploadedAt: string;
  status: string;
  total: number | null;
};

export default function HistoryPage() {
  const router = useRouter();
  const userId = useUserId({ redirectTo: "/login" });
  const [bills, setBills] = React.useState<BillRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!userId) return;
    fetch("/api/bills", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { bills?: BillRow[]; error?: string };
        if (!r.ok) throw new Error(j.error || "Failed to load");
        return j.bills || [];
      })
      .then(setBills)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [userId]);

  async function removeBill(billId: string) {
    setDeletingId(billId);
    setError(null);
    try {
      const res = await fetch(`/api/bills/${billId}`, { method: "DELETE" });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Failed to delete bill");
      setBills((prev) => prev.filter((b) => b.billId !== billId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete bill");
    } finally {
      setDeletingId(null);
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
        <button
          onClick={() => router.push("/upload")}
          className={cn(
            "rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80",
            "ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]",
          )}
        >
          Upload bill
        </button>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-4">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Bill history</h1>
        <p className="mt-2 text-sm text-white/60">
          See your previously added bills and remove any you no longer want.
        </p>

        {error ? <p className="mt-5 text-sm font-semibold text-red-200/90">{error}</p> : null}

        <div className="mt-6 space-y-3">
          {bills.length === 0 ? (
            <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-6 backdrop-blur">
              <p className="text-sm font-semibold text-white/85">No bills yet.</p>
            </div>
          ) : (
            bills.map((b) => (
              <div
                key={b.billId}
                className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <Link
                    href={b.status === "complete" ? `/bills/${b.billId}` : `/bills/${b.billId}/processing`}
                    className="min-w-0 flex-1"
                  >
                    <p className="truncate text-sm font-semibold text-white/85">
                      {b.originalFilename}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-white/50">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(b.uploadedAt).toLocaleString()}
                      <span className="text-white/35">•</span>
                      <span className="font-semibold text-white/60">{b.status}</span>
                    </div>
                  </Link>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs font-semibold text-white/60">Total</p>
                      <p className="text-lg font-semibold text-white">
                        {b.total == null ? "—" : `₹${Math.round(b.total)}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void removeBill(b.billId);
                      }}
                      disabled={deletingId === b.billId}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold",
                        "bg-red-300/10 text-red-100 ring-1 ring-red-200/30 transition",
                        "hover:bg-red-300/20 disabled:opacity-60",
                      )}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingId === b.billId ? "Removing..." : "Remove"}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

