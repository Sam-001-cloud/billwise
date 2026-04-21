"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import {
  ProcessingScreen,
  type ProcessingStep,
} from "@/components/screens/ProcessingScreen";

const STEPS: ProcessingStep[] = [
  { id: "upload", label: "Uploading securely", hint: "Stored safely for processing." },
  { id: "ocr", label: "Extracting text (OCR)", hint: "Reading text from image/PDF." },
  { id: "ai", label: "Structuring with AI", hint: "Items, amounts, categories." },
  { id: "analytics", label: "Running analytics", hint: "Totals, split, anomalies." },
  { id: "insights", label: "Generating insights", hint: "Actionable suggestions." },
];

type StatusRes = {
  billId: string;
  status: string;
  statusMessage: string | null;
  activeStepIndex: number;
};

export function ProcessingClient({ billId }: { billId: string }) {
  const router = useRouter();

  const [activeStepIndex, setActiveStepIndex] = React.useState(0);
  const [message, setMessage] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);
  const [retryNonce, setRetryNonce] = React.useState(0);

  React.useEffect(() => {
    let alive = true;

    async function poll() {
      const res = await fetch(`/api/bills/${billId}/status`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        const next = encodeURIComponent(window.location.pathname);
        router.replace(`/login?next=${next}`);
        return;
      }
      if (!res.ok) throw new Error("Status not found");
      const json = (await res.json()) as StatusRes;
      if (!alive) return;

      setFailed(false);
      setActiveStepIndex(Math.max(0, json.activeStepIndex));
      setMessage(json.statusMessage || null);

      if (json.status === "complete") {
        router.replace(`/bills/${billId}`);
        return;
      }
      if (json.status === "failed") {
        setFailed(true);
        return;
      }

      window.setTimeout(poll, 650);
    }

    poll().catch(() => setFailed(true));
    return () => {
      alive = false;
    };
  }, [billId, retryNonce, router]);

  async function retryProcessing() {
    setRetrying(true);
    try {
      const res = await fetch(`/api/bills/${billId}/retry`, { method: "POST" });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error || "Failed to retry");
      setFailed(false);
      setMessage("Retrying processing…");
      setActiveStepIndex(0);
      setRetryNonce((x) => x + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Retry failed");
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="relative">
      <div className="pointer-events-none absolute left-6 top-6 z-10">
        <Link href="/" className="inline-flex items-center gap-2">
          <BillWiseLogo height={24} />
        </Link>
      </div>

      <ProcessingScreen
        title={failed ? "Processing failed" : message || "Analyzing your bill"}
        steps={STEPS}
        activeStepIndex={Math.min(activeStepIndex, STEPS.length - 1)}
      />

      {failed ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 z-20 mx-auto w-full max-w-md px-6">
          <div className="pointer-events-auto rounded-2xl border border-white/[0.12] bg-black/45 p-4 backdrop-blur">
            <p className="text-sm text-white/75">
              This bill failed to process. Retry now.
            </p>
            <button
              type="button"
              onClick={() => {
                void retryProcessing();
              }}
              disabled={retrying}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(90deg,#16c1b6,#0d9289)] px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              {retrying ? "Retrying..." : "Retry processing"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

