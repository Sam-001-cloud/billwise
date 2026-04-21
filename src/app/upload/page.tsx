"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Database, ShieldCheck, UploadCloud } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { useUserId } from "@/components/auth/useUserId";
import { UploadDropzone } from "@/components/upload/UploadDropzone";
import { cn } from "@/lib/cn";

type DatasetRow = { bill_id: string; preview: string; itemCount: number };

type InputMode = "upload" | "dataset";
type ModelMode = "your_model" | "gpt" | "hybrid";

export default function UploadPage() {
  const router = useRouter();
  const userId = useUserId({ redirectTo: "/login" });
  const [inputMode, setInputMode] = React.useState<InputMode>("upload");
  const [modelMode, setModelMode] = React.useState<ModelMode>("hybrid");
  const [file, setFile] = React.useState<File | null>(null);
  const [datasetRows, setDatasetRows] = React.useState<DatasetRow[]>([]);
  const [datasetBillId, setDatasetBillId] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (inputMode !== "dataset") return;
    let cancelled = false;
    fetch("/api/dataset", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { bills?: DatasetRow[] };
        if (!r.ok) return;
        if (!cancelled) {
          setDatasetRows(j.bills || []);
          setDatasetBillId((cur) => cur || (j.bills?.[0]?.bill_id ?? ""));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [inputMode]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/");
  }

  async function submitUpload() {
    if (!file) return;
    if (!userId) return;
    setSubmitting(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("modelMode", modelMode);

      const res = await fetch("/api/upload-bill", { method: "POST", body: fd });
      const json = (await res.json()) as { bill_id?: string; error?: string };
      if (!res.ok || !json.bill_id) {
        throw new Error(json.error || "Upload failed");
      }

      router.push(`/bills/${json.bill_id}/processing`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      setSubmitting(false);
    }
  }

  async function submitDataset() {
    if (!datasetBillId) return;
    if (!userId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/bills/from-dataset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetBillId, modelMode }),
      });
      const json = (await res.json()) as { bill_id?: string; error?: string };
      if (!res.ok || !json.bill_id) {
        throw new Error(json.error || "Dataset run failed");
      }
      router.push(`/bills/${json.bill_id}/processing`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dataset run failed");
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.45),rgba(13,146,137,0)_60%)] blur-3xl" />
        <div className="absolute -bottom-64 right-[-240px] h-[860px] w-[860px] rounded-full bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.18),rgba(34,211,238,0)_60%)] blur-3xl" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="inline-flex items-center gap-2">
          <BillWiseLogo height={28} />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/analytics"
            className="rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]"
          >
            Analytics
          </Link>
          <button
            onClick={logout}
            className={cn(
              "rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white/80",
              "ring-1 ring-white/[0.10] transition hover:bg-white/[0.10]",
            )}
          >
            Logout
          </button>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-start">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em] md:text-4xl">
              Add a bill
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">
              Choose a real upload or a fixed dataset sample. Pipeline: OCR → logistic regression →
              GPT-4 structuring (when configured) → analytics.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-black/30 px-4 py-3 text-sm font-semibold text-white/70 ring-1 ring-white/[0.08]">
                <ShieldCheck className="h-4 w-4 text-emerald-300/80" />
                Private by design
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-2">
              <ModeChip
                active={inputMode === "upload"}
                icon={<UploadCloud className="h-4 w-4" />}
                label="Upload mode"
                onClick={() => setInputMode("upload")}
              />
              <ModeChip
                active={inputMode === "dataset"}
                icon={<Database className="h-4 w-4" />}
                label="Dataset mode"
                onClick={() => setInputMode("dataset")}
              />
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/45">
                Model selection
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ModelChip
                  active={modelMode === "your_model"}
                  label="Your model"
                  onClick={() => setModelMode("your_model")}
                />
                <ModelChip active={modelMode === "gpt"} label="GPT" onClick={() => setModelMode("gpt")} />
                <ModelChip
                  active={modelMode === "hybrid"}
                  label="Hybrid"
                  onClick={() => setModelMode("hybrid")}
                />
              </div>
              <p className="mt-2 text-xs text-white/45">
                Hybrid uses GPT line extraction plus your trained classifier for Food / Subscription /
                Utilities.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {inputMode === "upload" ? (
              <UploadDropzone
                disabled={submitting}
                onFileSelected={(f) => {
                  setFile(f);
                  setError(null);
                }}
              />
            ) : (
              <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
                <p className="text-sm font-semibold text-white/85">Dataset bill</p>
                <p className="mt-1 text-xs text-white/55">
                  Pulled from <code className="text-white/70">/data/dataset.json</code>
                </p>
                <select
                  value={datasetBillId}
                  onChange={(e) => setDatasetBillId(e.target.value)}
                  className="mt-4 w-full rounded-2xl bg-black/30 px-4 py-3 text-sm text-white ring-1 ring-white/[0.10] outline-none"
                >
                  {datasetRows.map((d) => (
                    <option key={d.bill_id} value={d.bill_id}>
                      #{d.bill_id} — {d.preview || "sample"} ({d.itemCount} items)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="rounded-3xl border border-white/[0.10] bg-white/[0.05] p-5 backdrop-blur">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white/85">
                    {inputMode === "upload" ? "Selected file" : "Dataset selection"}
                  </p>
                  <p className="mt-1 truncate text-sm text-white/55">
                    {inputMode === "upload"
                      ? file
                        ? file.name
                        : "None"
                      : datasetBillId
                        ? `Bill #${datasetBillId}`
                        : "Loading…"}
                  </p>
                </div>
                <button
                  onClick={inputMode === "upload" ? submitUpload : submitDataset}
                  disabled={
                    !userId ||
                    submitting ||
                    (inputMode === "upload" ? !file : !datasetBillId)
                  }
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold",
                    "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
                    "shadow-[0_10px_40px_rgba(13,146,137,0.25)] transition",
                    "hover:translate-y-[-1px] hover:shadow-[0_14px_55px_rgba(13,146,137,0.30)]",
                    "disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-[0_10px_40px_rgba(13,146,137,0.25)]",
                  )}
                >
                  Run pipeline <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {error ? (
                <p className="mt-3 text-sm font-medium text-red-200/90">{error}</p>
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function ModeChip(props: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
        props.active
          ? "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black ring-transparent"
          : "bg-white/[0.06] text-white/80 ring-white/[0.10] hover:bg-white/[0.10]",
      )}
    >
      {props.icon}
      {props.label}
    </button>
  );
}

function ModelChip(props: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "rounded-full px-4 py-2 text-xs font-semibold ring-1 transition",
        props.active
          ? "bg-white/[0.14] text-white ring-white/[0.22]"
          : "bg-white/[0.04] text-white/65 ring-white/[0.08] hover:bg-white/[0.08]",
      )}
    >
      {props.label}
    </button>
  );
}
