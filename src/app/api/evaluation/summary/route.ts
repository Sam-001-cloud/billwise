import { NextResponse } from "next/server";
import { computeEvaluationMetrics } from "@/server/ml/evaluation";
import { requireUserFromRequest } from "@/server/auth.session";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const summary = await computeEvaluationMetrics();
    return NextResponse.json(summary);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Evaluation failed" },
      { status: 500 },
    );
  }
}
