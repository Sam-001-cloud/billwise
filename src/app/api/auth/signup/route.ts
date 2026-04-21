import { NextResponse } from "next/server";
import { gatewayLogin, gatewaySignup } from "@/server/auth.gateway";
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
  const name = typeof obj.name === "string" ? obj.name : "";

  if (!email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  if (!name.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }

  try {
    const created = await gatewaySignup({ email, password, name });
    // Immediately log in to obtain JWT
    const login = await gatewayLogin({ email, password });
    const res = NextResponse.json({
      userId: created.userId,
      email: created.email,
      name: created.name,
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
    const status = err.status ?? 400;
    const code = err.code || "SIGNUP_FAILED";
    const msg =
      code === "EMAIL_ALREADY_EXISTS"
        ? "An account with this email already exists."
        : err.message || "Signup failed";
    return NextResponse.json({ error: code, message: msg }, { status });
  }
}

