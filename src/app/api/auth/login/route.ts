import { NextResponse } from "next/server";
import { gatewayLogin } from "@/server/auth.gateway";
import { buildSessionCookie } from "@/server/auth.session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const obj = typeof body === "object" && body != null ? (body as Record<string, unknown>) : {};
  const email = typeof obj.email === "string" ? obj.email : "";
  const password = typeof obj.password === "string" ? obj.password : "";

  if (!email.trim() || !password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 },
    );
  }

  try {
    const login = await gatewayLogin({ email, password });
    const res = NextResponse.json({
      userId: login.userId,
      email: login.email,
      name: login.name,
    });
    res.headers.set(
      "Set-Cookie",
      buildSessionCookie({
        token: login.accessToken,
        maxAgeSeconds: login.expiresIn || 60 * 60,
      }),
    );
    return res;
  } catch (e) {
    const err = e as { code?: string; message?: string; status?: number };
    const status = err.status ?? 401;
    const code = err.code || "INVALID_CREDENTIALS";
    const msg =
      code === "INVALID_PASSWORD" || code === "INVALID_CREDENTIALS"
        ? "Invalid email or password"
        : err.message || "Login failed";
    return NextResponse.json({ error: code, message: msg }, { status });
  }
}

