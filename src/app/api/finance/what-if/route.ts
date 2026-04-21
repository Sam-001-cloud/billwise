import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import { buildFinancialSummaryFromSnapshot } from "@/server/financial.summary";

export const runtime = "nodejs";

type Payload = {
  currentMonthKey: string;
  previousMonthKey: string;
  currentTotals: Record<string, number>;
  previousTotals: Record<string, number>;
  subscriptionCount?: number;
  subscriptionMonthlyLoad?: number;
  anomalyCount?: number;
};

export async function POST(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as Payload;
    const summary = buildFinancialSummaryFromSnapshot({
      currentMonthKey: body.currentMonthKey as `${number}-${string}`,
      previousMonthKey: body.previousMonthKey as `${number}-${string}`,
      currentTotals: body.currentTotals || {},
      previousTotals: body.previousTotals || {},
      subscriptionCount: body.subscriptionCount || 0,
      subscriptionMonthlyLoad: body.subscriptionMonthlyLoad || 0,
      anomalyCount: body.anomalyCount || 0,
    });
    return NextResponse.json({ summary });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to run what-if analysis" },
      { status: 400 },
    );
  }
}
