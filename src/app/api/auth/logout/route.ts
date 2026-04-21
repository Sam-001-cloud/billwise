import { NextResponse } from "next/server";
import { buildClearSessionCookie } from "@/server/auth.session";

export const runtime = "nodejs";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", buildClearSessionCookie());
  return res;
}

