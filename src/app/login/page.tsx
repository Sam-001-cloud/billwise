"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, LogIn } from "lucide-react";
import { BillWiseLogo } from "@/components/brand/BillWiseLogo";
import { cn } from "@/lib/cn";

function LoginPageInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/dashboard";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const j = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(j.message || j.error || "Login failed");
      router.replace(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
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
        <Link
          href="/signup"
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold",
            "bg-white/[0.06] ring-1 ring-white/[0.10] backdrop-blur transition",
            "hover:bg-white/[0.10] hover:ring-white/[0.16]",
          )}
        >
          Create account <ArrowRight className="h-4 w-4 text-white/60" />
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-8">
        <div className="mx-auto w-full max-w-md rounded-[28px] border border-white/[0.10] bg-white/[0.05] p-6 backdrop-blur">
          <h1 className="text-2xl font-semibold tracking-[-0.03em]">Sign in</h1>
          <p className="mt-2 text-sm text-white/60">
            Sign in with your registered account to access your personalized dashboard.
          </p>
          <p className="mt-1 text-xs text-white/45">
            New users must create an account before logging in.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-white/75">Email</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                required
                className={cn(
                  "mt-2 w-full rounded-2xl bg-black/30 px-4 py-3 text-sm text-white",
                  "ring-1 ring-white/[0.10] placeholder:text-white/35 outline-none",
                  "focus:ring-white/[0.18]",
                )}
                placeholder="you@example.com"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-white/75">Password</span>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                autoComplete="current-password"
                required
                className={cn(
                  "mt-2 w-full rounded-2xl bg-black/30 px-4 py-3 text-sm text-white",
                  "ring-1 ring-white/[0.10] placeholder:text-white/35 outline-none",
                  "focus:ring-white/[0.18]",
                )}
                placeholder="••••••••"
              />
            </label>

            {error ? (
              <p className="text-sm font-semibold text-red-200/90">{error}</p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className={cn(
                "inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold",
                "bg-[linear-gradient(90deg,#16c1b6,#0d9289)] text-black",
                "shadow-[0_10px_40px_rgba(13,146,137,0.25)] transition",
                "hover:translate-y-[-1px] hover:shadow-[0_14px_55px_rgba(13,146,137,0.30)]",
                "disabled:opacity-60 disabled:hover:translate-y-0",
              )}
            >
              <LogIn className="h-4 w-4" />
              {submitting ? "Signing in…" : "Sign in"}
            </button>

            <p className="text-center text-sm text-white/60">
              New here?{" "}
              <Link href="/signup" className="font-semibold text-white/85 underline">
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="relative min-h-dvh overflow-hidden bg-[#050608] text-white">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -top-40 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(13,146,137,0.45),rgba(13,146,137,0)_60%)] blur-3xl" />
            <div className="absolute -bottom-64 right-[-240px] h-[860px] w-[860px] rounded-full bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.18),rgba(34,211,238,0)_60%)] blur-3xl" />
          </div>
          <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl items-center justify-center px-6">
            <p className="text-sm font-semibold text-white/60">Loading…</p>
          </div>
        </div>
      }
    >
      <LoginPageInner />
    </React.Suspense>
  );
}

