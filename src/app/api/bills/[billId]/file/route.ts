import { NextResponse } from "next/server";
import { getBill, readBillFile } from "@/server/bills.store";
import { requireUserFromRequest } from "@/server/auth.session";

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

  const file = await readBillFile(billId);
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": file.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${file.filename.replaceAll('"', "")}"`,
      "Cache-Control": "no-store",
    },
  });
}

