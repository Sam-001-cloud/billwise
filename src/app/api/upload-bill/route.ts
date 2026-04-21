import { NextResponse } from "next/server";
import { createBill } from "@/server/bills.store";
import { startBillPipeline } from "@/server/bills.pipeline";
import { requireUserFromRequest } from "@/server/auth.session";
import type { BillModelMode } from "@/server/bills.types";

export const runtime = "nodejs";

function parseMode(raw: FormDataEntryValue | null): BillModelMode | undefined {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s === "your_model" || s === "gpt" || s === "hybrid") return s;
  return undefined;
}

export async function POST(req: Request) {
  try {
    const user = await requireUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const maxSizeBytes = 20 * 1024 * 1024; // 20MB
    if (file.size > maxSizeBytes) {
      return NextResponse.json(
        { error: "File too large. Please upload a bill under 20MB." },
        { status: 400 },
      );
    }

    const ab = await file.arrayBuffer();
    const modelMode = parseMode(form.get("modelMode"));
    const rec = await createBill({
      userId: user.userId,
      originalFilename: file.name || "upload",
      mimeType: file.type || "application/octet-stream",
      fileBytes: new Uint8Array(ab),
      ...(modelMode ? { modelMode } : {}),
    });

    // Async pipeline kickoff (OCR → AI → analytics → insights).
    void startBillPipeline(rec.billId);

    return NextResponse.json({ bill_id: rec.billId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 500 },
    );
  }
}

