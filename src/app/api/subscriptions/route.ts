import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import {
  createSubscription,
  listSubscriptionsForUser,
} from "@/server/subscriptions.store";
import type {
  BillingCycle,
  SubscriptionCategory,
} from "@/server/subscriptions.types";

export const runtime = "nodejs";

const VALID_CYCLES: BillingCycle[] = ["monthly", "weekly", "yearly"];
const VALID_CATEGORIES: SubscriptionCategory[] = [
  "Entertainment",
  "Utilities",
  "Fitness",
  "Other",
];

export async function GET(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const subscriptions = await listSubscriptionsForUser(user.userId);
  return NextResponse.json({ subscriptions });
}

export async function POST(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const obj =
    typeof body === "object" && body != null ? (body as Record<string, unknown>) : {};
  const name = String(obj.name || "").trim();
  const amount = Number(obj.amount);
  const billingCycle = String(obj.billingCycle || "").toLowerCase() as BillingCycle;
  const nextBillingDate = String(obj.nextBillingDate || "");
  const category = String(obj.category || "") as SubscriptionCategory;
  const reminderEnabled = Boolean(obj.reminderEnabled);

  if (name.length < 2) {
    return NextResponse.json({ error: "Subscription name is too short" }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 });
  }
  if (!VALID_CYCLES.includes(billingCycle)) {
    return NextResponse.json({ error: "Invalid billing cycle" }, { status: 400 });
  }
  if (!VALID_CATEGORIES.includes(category)) {
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextBillingDate)) {
    return NextResponse.json({ error: "Invalid next billing date" }, { status: 400 });
  }

  const rec = await createSubscription({
    userId: user.userId,
    name,
    amount,
    billingCycle,
    nextBillingDate,
    category,
    reminderEnabled,
  });

  return NextResponse.json({ subscription: rec }, { status: 201 });
}
