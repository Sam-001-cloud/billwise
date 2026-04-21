import { NextResponse } from "next/server";
import { createBillFromDataset } from "@/server/bills.store";
import { startBillPipeline } from "@/server/bills.pipeline";
import { requireUserFromRequest } from "@/server/auth.session";
import { getDatasetBillById } from "@/server/dataset.store";
import type { BillModelMode } from "@/server/bills.types";

export const runtime = "nodejs";

function isMode(x: unknown): x is BillModelMode {
  return x === "your_model" || x === "gpt" || x === "hybrid";
}

export async function POST(req: Request) {
  try {
    const user = await requireUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = (await req.json()) as { datasetBillId?: unknown; modelMode?: unknown };
    const datasetBillId = typeof body.datasetBillId === "string" ? body.datasetBillId.trim() : "";
    const modelMode = isMode(body.modelMode) ? body.modelMode : "hybrid";

    if (!datasetBillId) {
      return NextResponse.json({ error: "Missing datasetBillId" }, { status: 400 });
    }

    const row = await getDatasetBillById(datasetBillId);
    if (!row) {
      return NextResponse.json({ error: "Dataset bill not found" }, { status: 404 });
    }

    const rec = await createBillFromDataset({
      userId: user.userId,
      datasetBillId: row.bill_id,
      text: row.text,
      modelMode,
    });

    void startBillPipeline(rec.billId);

    return NextResponse.json({ bill_id: rec.billId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed" },
      { status: 500 },
    );
  }
}
