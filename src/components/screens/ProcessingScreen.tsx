"use client";

import { motion } from "framer-motion";
import { Check, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

export type ProcessingStep = {
  id: string;
  label: string;
  hint?: string;
};

type Props = {
  className?: string;
  title?: string;
  steps: ProcessingStep[];
  activeStepIndex: number;
};

export function ProcessingScreen({
  className,
  title = "Analyzing your bill",
  steps,
  activeStepIndex,
}: Props) {
  return (
    <div
      className={cn(
        "relative min-h-dvh overflow-hidden bg-[#050608] text-white",
        className,
      )}
    >
      {/* Ambient gradients */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.40),rgba(13,146,137,0)_60%)] blur-2xl" />
        <div className="absolute -bottom-52 right-[-180px] h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.18),rgba(34,211,238,0)_60%)] blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-5xl items-center px-6 py-14">
        <div className="w-full">
          <div className="flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-white/60">
              <Sparkles className="h-4 w-4 text-emerald-300/80" />
              Secure AI pipeline
            </div>

            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] md:text-4xl">
              {title}
            </h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-white/60">
              We’re extracting text, structuring transactions, detecting
              anomalies, and generating insights. This usually takes a few
              seconds.
            </p>

            <div className="mt-8 space-y-3">
              {steps.map((s, idx) => {
                const isDone = idx < activeStepIndex;
                const isActive = idx === activeStepIndex;

                return (
                  <motion.div
                    key={s.id}
                    layout
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border px-4 py-3",
                      "border-white/[0.08] bg-white/[0.06] backdrop-blur",
                    )}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(idx * 0.06, 0.35),
                      ease: "easeOut",
                    }}
                  >
                    <div className="mt-0.5 grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] ring-1 ring-white/[0.10]">
                      {isDone ? (
                        <Check className="h-4 w-4 text-emerald-300" />
                      ) : isActive ? (
                        <Loader2 className="h-4 w-4 animate-spin text-cyan-200" />
                      ) : (
                        <span className="text-xs font-semibold text-white/55">
                          {idx + 1}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p
                          className={cn(
                            "truncate text-sm font-semibold",
                            isDone
                              ? "text-white/80"
                              : isActive
                                ? "text-white"
                                : "text-white/65",
                          )}
                        >
                          {s.label}
                        </p>

                        {isActive ? (
                          <motion.span
                            className="text-[11px] font-medium text-emerald-200/70"
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{
                              duration: 1.6,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          >
                            working…
                          </motion.span>
                        ) : null}
                      </div>

                      {s.hint ? (
                        <p className="mt-1 text-xs leading-5 text-white/50">
                          {s.hint}
                        </p>
                      ) : null}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

