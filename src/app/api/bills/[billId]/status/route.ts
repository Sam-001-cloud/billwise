import { NextResponse } from "next/server";
import { getBill } from "@/server/bills.store";
import { requireUserFromRequest } from "@/server/auth.session";
import { startBillPipeline } from "@/server/bills.pipeline";

export const runtime = "nodejs";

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

  // Auto-resume processing for in-progress bills (e.g. after server restart).
  if (bill.status !== "complete" && bill.status !== "failed") {
    void startBillPipeline(bill.billId);
  }

  return NextResponse.json({
    billId: bill.billId,
    status: bill.status,
    statusMessage: bill.statusMessage || null,
    activeStepIndex: bill.activeStepIndex,
  });
}

