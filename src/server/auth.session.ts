import { gatewayMe } from "./auth.gateway";

const COOKIE_NAME = "bw_token";

export function getSessionTokenFromRequest(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie") || "";
  const parts = cookieHeader.split(";").map((p) => p.trim());
  for (const part of parts) {
    if (!part) continue;
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    if (name !== COOKIE_NAME) continue;
    return decodeURIComponent(part.slice(eq + 1));
  }
  return null;
}

export function buildSessionCookie(params: {
  token: string;
  maxAgeSeconds: number;
  secure?: boolean;
}) {
  const secure = params.secure ?? process.env.NODE_ENV === "production";
  const segs = [
    `${COOKIE_NAME}=${encodeURIComponent(params.token)}`,
    "Path=/",
    `Max-Age=${params.maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (secure) segs.push("Secure");
  return segs.join("; ");
}

export function buildClearSessionCookie(params?: { secure?: boolean }) {
  const secure = params?.secure ?? process.env.NODE_ENV === "production";
  const segs = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (secure) segs.push("Secure");
  return segs.join("; ");
}

export async function requireUserFromRequest(req: Request): Promise<{
  userId: string;
  email: string;
  name: string;
} | null> {
  const token = getSessionTokenFromRequest(req);
  if (!token) return null;
  try {
    const user = await gatewayMe(token);
    return { userId: user.userId, email: user.email, name: user.name };
  } catch {
    return null;
  }
}

