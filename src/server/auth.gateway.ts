import { authenticateUser, createUser, getUserById } from "./auth.store";

const GATEWAY_BASE_URL =
  process.env.BILLWISE_GATEWAY_BASE_URL || "https://api.billwise.com";
const APP_ID = process.env.BILLWISE_APP_ID || "billwise";
const APP_SECRET = process.env.BILLWISE_APP_SECRET || "secret123";

// If you're using the default placeholder URL, run in mock mode (no real network calls).
const MOCK_MODE =
  !process.env.BILLWISE_GATEWAY_BASE_URL ||
  GATEWAY_BASE_URL === "https://api.billwise.com";

function basicAuthHeader() {
  const raw = `${APP_ID}:${APP_SECRET}`;
  const encoded =
    typeof Buffer !== "undefined"
      ? Buffer.from(raw, "utf8").toString("base64")
      : btoa(raw);
  return `Basic ${encoded}`;
}

type GatewaySignupBody = {
  email: string;
  password: string;
  name: string;
};

type GatewaySignupSuccess = {
  userId: string;
  email: string;
  name: string;
  createdAt: string;
};

type GatewayError = {
  error: string;
  message: string;
};

type GatewayLoginBody = {
  email: string;
  password: string;
};

type GatewayLoginSuccess = {
  userId: string;
  email: string;
  name: string;
  accessToken: string;
  expiresIn: number;
};

type GatewayMeSuccess = {
  userId: string;
  email: string;
  name: string;
};

const LEGACY_DEMO_EMAIL = "demo@billwise.local";
const LEGACY_DEMO_PASSWORD = "Demo@12345";
const LEGACY_DEMO_NAME = "Demo User";

async function handleJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Gateway returned non-JSON response (status ${res.status})`);
  }

  if (!res.ok) {
    const err = json as Partial<GatewayError>;
    const code = err.error || `HTTP_${res.status}`;
    const msg = err.message || `Gateway error (${res.status})`;
    const e: Error & { code?: string; status?: number } = new Error(msg);
    e.code = code;
    e.status = res.status;
    throw e;
  }

  return json as T;
}

export async function gatewaySignup(
  body: GatewaySignupBody,
): Promise<GatewaySignupSuccess> {
  if (MOCK_MODE) {
    try {
      const created = await createUser({
        email: body.email,
        password: body.password,
        name: body.name,
      });
      return {
        userId: created.userId,
        email: created.email,
        name: created.name,
        createdAt: created.createdAt,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Signup failed";
      const err: Error & { code?: string; status?: number } = new Error(msg);
      if (msg.toLowerCase().includes("email already")) {
        err.code = "EMAIL_ALREADY_EXISTS";
        err.status = 409;
      } else {
        err.code = "SIGNUP_FAILED";
        err.status = 400;
      }
      throw err;
    }
  }

  const res = await fetch(`${GATEWAY_BASE_URL}/auth/signup`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return handleJsonResponse<GatewaySignupSuccess>(res);
}

export async function gatewayLogin(
  body: GatewayLoginBody,
): Promise<GatewayLoginSuccess> {
  if (MOCK_MODE) {
    // Keep a backwards-compatible demo account for local presentations.
    if (body.email.trim().toLowerCase() === LEGACY_DEMO_EMAIL && body.password === LEGACY_DEMO_PASSWORD) {
      const tokenPayload = {
        userId: "usr_demo",
        email: LEGACY_DEMO_EMAIL,
        name: LEGACY_DEMO_NAME,
        ts: Date.now(),
      };
      const token =
        "local-token:" +
        (typeof Buffer !== "undefined"
          ? Buffer.from(JSON.stringify(tokenPayload), "utf8").toString("base64url")
          : btoa(JSON.stringify(tokenPayload)));
      return {
        userId: "usr_demo",
        email: LEGACY_DEMO_EMAIL,
        name: LEGACY_DEMO_NAME,
        accessToken: token,
        expiresIn: 60 * 60 * 24,
      };
    }

    const user = await authenticateUser({ email: body.email, password: body.password });
    if (!user) {
      const e: Error & { code?: string; status?: number } = new Error("Invalid email or password");
      e.code = "INVALID_CREDENTIALS";
      e.status = 401;
      throw e;
    }
    const email = user.email;
    const name = user.name;
    const token =
      "local-token:" +
      (typeof Buffer !== "undefined"
        ? Buffer.from(JSON.stringify({ userId: user.userId, ts: Date.now() }), "utf8").toString("base64url")
        : btoa(JSON.stringify({ userId: user.userId, ts: Date.now() })));

    return {
      userId: user.userId,
      email,
      name,
      accessToken: token,
      expiresIn: 60 * 60 * 24,
    };
  }

  const res = await fetch(`${GATEWAY_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return handleJsonResponse<GatewayLoginSuccess>(res);
}

export async function gatewayMe(accessToken: string): Promise<GatewayMeSuccess> {
  if (MOCK_MODE) {
    if (!accessToken.startsWith("local-token:")) {
      const e: Error & { code?: string; status?: number } = new Error(
        "Invalid local token",
      );
      e.code = "UNAUTHENTICATED";
      e.status = 401;
      throw e;
    }
    const encoded = accessToken.slice("local-token:".length);
    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(encoded, "base64url").toString("utf8")
        : atob(encoded);
    let payload: { userId?: string; email?: string; name?: string } = {};
    try {
      payload = JSON.parse(json) as { userId?: string };
    } catch {
      payload = {};
    }
    const userId = payload.userId || "";
    if (userId === "usr_demo") {
      return {
        userId: "usr_demo",
        email: payload.email || LEGACY_DEMO_EMAIL,
        name: payload.name || LEGACY_DEMO_NAME,
      };
    }
    const user = userId ? await getUserById(userId) : null;
    if (!user) {
      const e: Error & { code?: string; status?: number } = new Error("Session expired");
      e.code = "UNAUTHENTICATED";
      e.status = 401;
      throw e;
    }
    return {
      userId: user.userId,
      email: user.email,
      name: user.name,
    };
  }

  const res = await fetch(`${GATEWAY_BASE_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  return handleJsonResponse<GatewayMeSuccess>(res);
}

