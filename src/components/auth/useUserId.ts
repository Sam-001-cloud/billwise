"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export function useUserId(opts?: { redirectTo?: string }) {
  const router = useRouter();
  const [userId, setUserId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return null;
        const j = (await r.json()) as { userId?: string };
        if (!r.ok) return null;
        return typeof j.userId === "string" ? j.userId : null;
      })
      .then((id) => {
        if (cancelled) return;
        setUserId(id);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUserId(null);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (!opts?.redirectTo) return;
    if (loading) return;
    if (userId) return;
    router.replace(opts.redirectTo);
  }, [loading, opts?.redirectTo, router, userId]);

  return userId;
}

