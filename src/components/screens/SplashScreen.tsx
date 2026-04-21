"use client";

import { motion } from "framer-motion";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { cn } from "@/lib/cn";

type Props = {
  className?: string;
  subtitle?: string;
};

export function SplashScreen({
  className,
  subtitle = "Turn bills into insights",
}: Props) {
  return (
    <div
      className={cn(
        "relative grid min-h-dvh place-items-center overflow-hidden bg-[#050608]",
        className,
      )}
    >
      {/* Ambient gradients */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.45),rgba(13,146,137,0)_60%)] blur-2xl" />
        <div className="absolute -bottom-48 right-[-140px] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.24),rgba(34,211,238,0)_60%)] blur-3xl" />
        <div className="absolute -bottom-44 left-[-180px] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle_at_center,rgba(52,211,153,0.18),rgba(52,211,153,0)_60%)] blur-3xl" />
      </div>

      {/* Content */}
      <div className="relative flex flex-col items-center gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            animate={{
              boxShadow: [
                "0 0 0px rgba(13,146,137,0.0)",
                "0 0 32px rgba(13,146,137,0.35)",
                "0 0 0px rgba(13,146,137,0.0)",
              ],
            }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="rounded-2xl"
          >
            <div className="rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/[0.10] backdrop-blur">
              <BillWiseLogo height={32} />
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.6, ease: "easeOut" }}
          className="text-center"
        >
          <p className="text-sm font-medium tracking-wide text-white/75">
            {subtitle}
          </p>
        </motion.div>

        <motion.div
          className="mt-2 flex items-center gap-2 text-xs text-white/45"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55, duration: 0.6 }}
        >
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300/70" />
          <span className="font-medium">Initializing secure pipeline…</span>
        </motion.div>
      </div>
    </div>
  );
}

