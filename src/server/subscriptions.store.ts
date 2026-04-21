import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type {
  BillingCycle,
  SubscriptionCategory,
  SubscriptionRecord,
} from "./subscriptions.types";

const DATA_DIR = path.join(process.cwd(), ".billwise-data");
const SUBSCRIPTIONS_PATH = path.join(DATA_DIR, "subscriptions.json");

async function ensureFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(SUBSCRIPTIONS_PATH);
  } catch {
    await fs.writeFile(SUBSCRIPTIONS_PATH, "[]", "utf8");
  }
}

async function readAll(): Promise<SubscriptionRecord[]> {
  await ensureFile();
  const raw = await fs.readFile(SUBSCRIPTIONS_PATH, "utf8");
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? (parsed as SubscriptionRecord[]) : [];
}

async function writeAll(rows: SubscriptionRecord[]) {
  await ensureFile();
  await fs.writeFile(SUBSCRIPTIONS_PATH, JSON.stringify(rows, null, 2), "utf8");
}

export async function listSubscriptionsForUser(
  userId: string,
): Promise<SubscriptionRecord[]> {
  const rows = await readAll();
  return rows
    .filter((r) => r.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function createSubscription(params: {
  userId: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextBillingDate: string;
  category: SubscriptionCategory;
  reminderEnabled: boolean;
}): Promise<SubscriptionRecord> {
  const rows = await readAll();
  const rec: SubscriptionRecord = {
    subscriptionId: randomUUID(),
    userId: params.userId,
    name: params.name,
    amount: params.amount,
    billingCycle: params.billingCycle,
    nextBillingDate: params.nextBillingDate,
    category: params.category,
    reminderEnabled: params.reminderEnabled,
    createdAt: new Date().toISOString(),
  };
  rows.push(rec);
  await writeAll(rows);
  return rec;
}

export async function updateSubscriptionForUser(params: {
  userId: string;
  subscriptionId: string;
  patch: Partial<
    Pick<
      SubscriptionRecord,
      "name" | "amount" | "billingCycle" | "nextBillingDate" | "category" | "reminderEnabled"
    >
  >;
}): Promise<SubscriptionRecord | null> {
  const rows = await readAll();
  const idx = rows.findIndex(
    (r) => r.subscriptionId === params.subscriptionId && r.userId === params.userId,
  );
  if (idx < 0) return null;
  const next: SubscriptionRecord = { ...rows[idx], ...params.patch };
  rows[idx] = next;
  await writeAll(rows);
  return next;
}

export async function deleteSubscriptionForUser(params: {
  userId: string;
  subscriptionId: string;
}): Promise<boolean> {
  const rows = await readAll();
  const before = rows.length;
  const next = rows.filter(
    (r) => !(r.subscriptionId === params.subscriptionId && r.userId === params.userId),
  );
  if (next.length === before) return false;
  await writeAll(next);
  return true;
}
