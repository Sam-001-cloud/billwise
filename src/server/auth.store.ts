import { promises as fs } from "node:fs";
import path from "node:path";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { StoredSession, StoredUser } from "./auth.types";

const scryptAsync = promisify(scrypt);

const DATA_DIR = path.join(process.cwd(), ".billwise-data");
const USERS_PATH = path.join(DATA_DIR, "users.json");
const SESSIONS_PATH = path.join(DATA_DIR, "sessions.json");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath: string, value: unknown) {
  await ensureDir();
  await fs.writeFile(filePath, JSON.stringify(value, null, 2), "utf8");
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function sha256Hex(input: string) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

async function hashPassword(password: string): Promise<{
  saltB64: string;
  hashB64: string;
}> {
  const salt = randomBytes(16);
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return {
    saltB64: salt.toString("base64"),
    hashB64: derivedKey.toString("base64"),
  };
}

async function verifyPassword(params: {
  password: string;
  saltB64: string;
  expectedHashB64: string;
}): Promise<boolean> {
  const salt = Buffer.from(params.saltB64, "base64");
  const expected = Buffer.from(params.expectedHashB64, "base64");
  const derived = (await scryptAsync(params.password, salt, expected.length)) as Buffer;
  return timingSafeEqual(derived, expected);
}

export async function createUser(params: {
  email: string;
  password: string;
  name: string;
}): Promise<StoredUser> {
  const email = normalizeEmail(params.email);
  const name = params.name.trim();
  if (!name) {
    throw new Error("Name is required");
  }
  const users = await readJsonFile<StoredUser[]>(USERS_PATH, []);
  if (users.some((u) => u.email === email)) {
    throw new Error("Email already in use");
  }
  const { saltB64, hashB64 } = await hashPassword(params.password);
  const user: StoredUser = {
    userId: randomUUID(),
    email,
    name,
    passwordSaltB64: saltB64,
    passwordHashB64: hashB64,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await writeJsonFile(USERS_PATH, users);
  return user;
}

export async function getUserByEmail(email: string): Promise<StoredUser | null> {
  const users = await readJsonFile<Array<StoredUser & { name?: string }>>(USERS_PATH, []);
  const norm = normalizeEmail(email);
  const found = users.find((u) => u.email === norm);
  if (!found) return null;
  return {
    ...found,
    name: (found.name || found.email.split("@")[0] || "User").trim(),
  };
}

export async function getUserById(userId: string): Promise<StoredUser | null> {
  const users = await readJsonFile<Array<StoredUser & { name?: string }>>(USERS_PATH, []);
  const found = users.find((u) => u.userId === userId);
  if (!found) return null;
  return {
    ...found,
    name: (found.name || found.email.split("@")[0] || "User").trim(),
  };
}

export async function authenticateUser(params: {
  email: string;
  password: string;
}): Promise<StoredUser | null> {
  const user = await getUserByEmail(params.email);
  if (!user) return null;
  const ok = await verifyPassword({
    password: params.password,
    saltB64: user.passwordSaltB64,
    expectedHashB64: user.passwordHashB64,
  });
  return ok ? user : null;
}

const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export async function createSession(params: {
  userId: string;
  ttlMs?: number;
}): Promise<{ token: string; session: StoredSession }> {
  const ttlMs = params.ttlMs ?? DEFAULT_SESSION_TTL_MS;
  const token = randomBytes(32).toString("base64url");
  const tokenHashHex = sha256Hex(token);

  const sessions = await readJsonFile<StoredSession[]>(SESSIONS_PATH, []);
  const session: StoredSession = {
    sessionId: randomUUID(),
    tokenHashHex,
    userId: params.userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ttlMs).toISOString(),
  };
  sessions.push(session);
  await writeJsonFile(SESSIONS_PATH, sessions);
  return { token, session };
}

export async function getSessionByToken(token: string): Promise<StoredSession | null> {
  const tokenHashHex = sha256Hex(token);
  const sessions = await readJsonFile<StoredSession[]>(SESSIONS_PATH, []);
  const now = Date.now();
  const s = sessions.find((x) => x.tokenHashHex === tokenHashHex) || null;
  if (!s) return null;
  if (Date.parse(s.expiresAt) <= now) return null;
  return s;
}

export async function deleteSessionByToken(token: string): Promise<void> {
  const tokenHashHex = sha256Hex(token);
  const sessions = await readJsonFile<StoredSession[]>(SESSIONS_PATH, []);
  const next = sessions.filter((x) => x.tokenHashHex !== tokenHashHex);
  await writeJsonFile(SESSIONS_PATH, next);
}

