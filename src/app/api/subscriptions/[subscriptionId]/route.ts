import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import {
  deleteSubscriptionForUser,
  updateSubscriptionForUser,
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ subscriptionId: string }> },
) {
  const { subscriptionId } = await params;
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
  const patch: Record<string, unknown> = {};

  if ("name" in obj) {
    const v = String(obj.name || "").trim();
    if (v.length < 2) {
      return NextResponse.json({ error: "Subscription name is too short" }, { status: 400 });
    }
    patch.name = v;
  }
  if ("amount" in obj) {
    const v = Number(obj.amount);
    if (!Number.isFinite(v) || v <= 0) {
      return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 });
    }
    patch.amount = v;
  }
  if ("billingCycle" in obj) {
    const v = String(obj.billingCycle || "").toLowerCase() as BillingCycle;
    if (!VALID_CYCLES.includes(v)) {
      return NextResponse.json({ error: "Invalid billing cycle" }, { status: 400 });
    }
    patch.billingCycle = v;
  }
  if ("category" in obj) {
    const v = String(obj.category || "") as SubscriptionCategory;
    if (!VALID_CATEGORIES.includes(v)) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    patch.category = v;
  }
  if ("nextBillingDate" in obj) {
    const v = String(obj.nextBillingDate || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      return NextResponse.json({ error: "Invalid next billing date" }, { status: 400 });
    }
    patch.nextBillingDate = v;
  }
  if ("reminderEnabled" in obj) {
    patch.reminderEnabled = Boolean(obj.reminderEnabled);
  }

  const subscription = await updateSubscriptionForUser({
    userId: user.userId,
    subscriptionId,
    patch,
  });
  if (!subscription) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ subscription });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ subscriptionId: string }> },
) {
  const { subscriptionId } = await params;
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const ok = await deleteSubscriptionForUser({
    userId: user.userId,
    subscriptionId,
  });
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
