import { NextResponse } from "next/server";
import { listDatasetBills } from "@/server/dataset.store";
import { requireUserFromRequest } from "@/server/auth.session";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const bills = await listDatasetBills();
  return NextResponse.json({ bills });
}
