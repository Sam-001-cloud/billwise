import { NextResponse } from "next/server";
import { deleteBillForUser, getBill, updateBill } from "@/server/bills.store";
import { requireUserFromRequest } from "@/server/auth.session";
import type { BillInsight, BillItem } from "@/server/bills.types";

export const runtime = "nodejs";

function analyze(items: BillItem[]) {
  const total = items.reduce(
    (s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0),
    0,
  );
  const categories: Record<string, number> = {};
  for (const it of items) {
    const key = it.category || "Other";
    categories[key] = (categories[key] || 0) + (Number.isFinite(it.amount) ? it.amount : 0);
  }

  const anomalies: string[] = [];
  const util = categories["Utilities"] || 0;
  if (util >= 2000) anomalies.push("Utilities charge looks high vs typical month.");
  const subs = categories["Subscription"] || 0;
  if (subs > 0) anomalies.push("Recurring subscriptions detected.");

  return { total, categories, anomalies };
}

function insightsFrom(analytics: ReturnType<typeof analyze>): BillInsight[] {
  const insights: BillInsight[] = [];
  const cats = analytics.categories || {};
  const food = cats["Food"] || 0;
  const subs = cats["Subscription"] || 0;
  const util = cats["Utilities"] || 0;

  if (food > 1000)
    insights.push({
      text: "Food spending is high this bill—consider reducing delivery orders.",
      severity: "warning",
    });
  if (subs > 0)
    insights.push({
      text: "You have subscriptions—review if you still use them to save monthly.",
      severity: "info",
    });
  if (util > 2000)
    insights.push({
      text: "Electricity/utility spike detected—check for rate changes or late fees.",
      severity: "warning",
    });

  if (insights.length === 0)
    insights.push({ text: "Looks normal—no unusual charges detected.", severity: "info" });
  return insights;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ billId: string }> },
) {
  const { billId } = await params;
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const bill = await getBill(billId);
  if (!bill) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (bill.userId !== user.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    billId: bill.billId,
    originalFilename: bill.originalFilename,
    mimeType: bill.mimeType,
    uploadedAt: bill.uploadedAt,
    status: bill.status,
    statusMessage: bill.statusMessage || null,
    activeStepIndex: bill.activeStepIndex,
    ocrText: bill.ocrText || null,
    billTotal: bill.billTotal ?? null,
    items: bill.items || null,
    analytics: bill.analytics || null,
    insights: bill.insights || null,
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ billId: string }> },
) {
  const { billId } = await params;
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const bill = await getBill(billId);
  if (!bill) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (bill.userId !== user.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const obj =
    typeof body === "object" && body != null ? (body as Record<string, unknown>) : {};
  const itemsRaw = obj.items;
  if (!Array.isArray(itemsRaw)) {
    return NextResponse.json({ error: "items must be an array" }, { status: 400 });
  }

  let billTotal: number | undefined;
  if ("billTotal" in obj) {
    if (obj.billTotal === null) {
      billTotal = undefined;
    } else if (typeof obj.billTotal === "number") {
      if (!Number.isFinite(obj.billTotal)) {
        return NextResponse.json({ error: "billTotal must be finite" }, { status: 400 });
      }
      billTotal = obj.billTotal;
    } else if (typeof obj.billTotal === "string") {
      const n = Number(obj.billTotal);
      if (!Number.isFinite(n)) {
        return NextResponse.json({ error: "billTotal must be a number" }, { status: 400 });
      }
      billTotal = n;
    } else {
      return NextResponse.json({ error: "billTotal must be a number" }, { status: 400 });
    }
  }

  const items: BillItem[] = [];
  for (const it of itemsRaw) {
    const rec =
      typeof it === "object" && it != null ? (it as Record<string, unknown>) : null;
    if (!rec) continue;
    const item = typeof rec.item === "string" ? rec.item.trim() : "";
    const category = typeof rec.category === "string" ? rec.category.trim() : "Other";
    const amount =
      typeof rec.amount === "number"
        ? rec.amount
        : typeof rec.amount === "string"
          ? Number(rec.amount)
          : NaN;
    if (!item) continue;
    if (!Number.isFinite(amount)) continue;
    items.push({ item, category: category || "Other", amount });
  }

  const computed = analyze(items);
  const nextBillTotal =
    billTotal !== undefined ? billTotal : bill.billTotal ?? undefined;
  const authoritativeTotal =
    nextBillTotal != null && Number.isFinite(nextBillTotal) ? nextBillTotal : computed.total;
  const analytics = { ...computed, total: authoritativeTotal };
  const insights = insightsFrom(analytics);
  const updated = await updateBill(billId, {
    items,
    analytics,
    insights,
    ...(billTotal !== undefined ? { billTotal } : {}),
  });
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    billId: updated.billId,
    originalFilename: updated.originalFilename,
    mimeType: updated.mimeType,
    uploadedAt: updated.uploadedAt,
    status: updated.status,
    statusMessage: updated.statusMessage || null,
    activeStepIndex: updated.activeStepIndex,
    ocrText: updated.ocrText || null,
    billTotal: updated.billTotal ?? null,
    items: updated.items || null,
    analytics: updated.analytics || null,
    insights: updated.insights || null,
  });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ billId: string }> },
) {
  const { billId } = await params;
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const ok = await deleteBillForUser({ billId, userId: user.userId });
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

