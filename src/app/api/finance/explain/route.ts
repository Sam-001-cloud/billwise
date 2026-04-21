import { NextResponse } from "next/server";
import { requireUserFromRequest } from "@/server/auth.session";
import type { FinancialSummary } from "@/server/financial.summary";
import { buildExplainMyBillText } from "@/server/financial.summary";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await requireUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const obj =
    typeof body === "object" && body != null ? (body as Record<string, unknown>) : {};
  const summary = obj.summary as FinancialSummary | undefined;
  if (!summary || typeof summary !== "object") {
    return NextResponse.json({ error: "summary is required" }, { status: 400 });
  }
  const question = typeof obj.question === "string" ? obj.question.trim() : "";
  const target = typeof obj.target === "string" ? obj.target.trim() : "";

  const nonce = typeof obj.nonce === "number" ? obj.nonce : 0;
  const base = question
    ? buildInteractiveAnswer(summary, question, target)
    : buildExplainMyBillText(summary);
  const text =
    nonce > 0
      ? `${base} (Follow-up #${nonce}: focus on the biggest month-over-month change and one concrete next step.)`
      : base;

  return NextResponse.json({ text });
}

function buildInteractiveAnswer(
  summary: FinancialSummary,
  question: string,
  target: string,
): string {
  const q = `${question} ${target}`.toLowerCase();
  if (q.includes("reduce") || q.includes("save")) {
    return `To reduce spend quickly, start with this month’s top opportunity: ${summary.savingsOpportunities[0] || "set category budgets and review recurring costs weekly."}`;
  }
  if (q.includes("predict") || q.includes("next month") || q.includes("forecast")) {
    return `Prediction: next month spending is around ₹${Math.round(summary.prediction.nextMonthTotal)} (${summary.prediction.confidence} confidence). ${summary.prediction.note}`;
  }
  if (q.includes("score") || q.includes("health")) {
    const top = summary.scoreBreakdown
      .slice(0, 3)
      .map((x) => `${x.label} (${x.points >= 0 ? "+" : ""}${x.points})`)
      .join(", ");
    return `Your financial health is ${summary.healthScore}/100. Main score drivers: ${top}.`;
  }
  if (q.includes("personality")) {
    return `${summary.spendingPersonality.type}: ${summary.spendingPersonality.description}`;
  }
  if (q.includes("utilities") || q.includes("food") || q.includes("shopping") || q.includes("subscription")) {
    const matched = summary.changes.find((c) => q.includes(c.category.toLowerCase()));
    if (matched) {
      return `For ${matched.category}, month-over-month moved from ₹${Math.round(matched.previous)} to ₹${Math.round(matched.current)}. ${matched.pct == null ? "This category is newly active." : `That is a ${Math.round(Math.abs(matched.pct))}% ${matched.direction === "down" ? "decrease" : "increase"}.`}`;
    }
  }
  return buildExplainMyBillText(summary);
}
