import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import { getBill, updateBill } from "@/server/bills.store";
import { startBillPipeline } from "@/server/bills.pipeline";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ billId: string }> },
) {
  const { billId } = await params;
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const bill = await getBill(billId);
  if (!bill || bill.userId !== user.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await updateBill(billId, {
    status: "uploaded",
    statusMessage: "Retry requested. Restarting pipeline…",
    activeStepIndex: 0,
  });
  void startBillPipeline(billId);

  return NextResponse.json({ ok: true });
}
