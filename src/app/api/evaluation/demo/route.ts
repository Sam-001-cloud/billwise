import { NextResponse } from "next/server";
import { computeLiveDemo } from "@/server/ml/evaluation";
import { requireUserFromRequest } from "@/server/auth.session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    let sampleSize = 16;
    try {
      const j = (await req.json()) as { sampleSize?: number };
      if (typeof j.sampleSize === "number" && Number.isFinite(j.sampleSize)) {
        sampleSize = j.sampleSize;
      }
    } catch {
      // empty body is fine
    }
    const result = await computeLiveDemo({ limit: sampleSize });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Demo evaluation failed" },
      { status: 500 },
    );
  }
}
