import { NextResponse } from "next/server";
import { getDatasetBillById } from "@/server/dataset.store";
import { requireUserFromRequest } from "@/server/auth.session";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ billId: string }> },
) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { billId } = await params;
  const row = await getDatasetBillById(billId);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ bill: row });
}
