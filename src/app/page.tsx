"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { SplashScreen } from "@/components/screens/SplashScreen";

type View = "splash" | "redirecting";

export default function Home() {
  const router = useRouter();
  const [view, setView] = React.useState<View>("splash");

  React.useEffect(() => {
    const splashMs = 1300;
    const splashTimer = window.setTimeout(() => setView("redirecting"), splashMs);

    async function routeAfterSplash() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          router.replace("/dashboard");
          return;
        }
      } catch {
        // ignore and fall through to login
      }
      router.replace("/login");
    }

    const routeTimer = window.setTimeout(() => {
      void routeAfterSplash();
    }, splashMs);

    return () => {
      window.clearTimeout(splashTimer);
      window.clearTimeout(routeTimer);
    };
  }, [router]);

  return (
    <AnimatePresence mode="wait">
      {view === "splash" ? (
        <motion.div key="splash" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <SplashScreen />
        </motion.div>
      ) : (
        <motion.div
          key="redirecting"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="relative flex min-h-dvh items-center justify-center bg-[#050608] text-white"
        >
          <p className="text-sm text-white/60">Opening sign in…</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
