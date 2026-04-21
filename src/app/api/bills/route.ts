import { NextResponse } from "next/server";
import { listBillsForUser } from "@/server/bills.store";
import { requireUserFromRequest } from "@/server/auth.session";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const bills = await listBillsForUser(user.userId);
  return NextResponse.json({
    bills: bills.map((b) => ({
      billId: b.billId,
      originalFilename: b.originalFilename,
      uploadedAt: b.uploadedAt,
      status: b.status,
      total: b.billTotal ?? b.analytics?.total ?? null,
    })),
  });
}

