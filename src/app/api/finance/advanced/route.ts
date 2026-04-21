import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import { listBillsForUser } from "@/server/bills.store";
import { buildAdvancedInsightsFromBills } from "@/server/advanced.insights";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const nowParam = searchParams.get("now");
  const now = nowParam ? new Date(nowParam) : new Date();
  const bills = await listBillsForUser(user.userId);
  const insights = buildAdvancedInsightsFromBills(bills, now);
  return NextResponse.json({ insights });
}
