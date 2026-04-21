import type { BillItem, BillModelMode, BillRecord } from "./bills.types";
import { structureFromAi } from "./bills.ai";
import { normalizeOcrText, structureFromOcr } from "./bills.extract";
import { getBill, updateBill } from "./bills.store";
import { extractFinalAmountFromOcrText, ocrBillFile } from "./bills.ocr";
import { getBillWiseClassifier } from "./ml/classifier-cache";
import { predictClass } from "./ml/logistic";

const running = new Set<string>();

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

const UI_STEP_DELAY_MS = 150;

function defaultMode(): BillModelMode {
  return "hybrid";
}

function analyze(items: BillItem[]) {
  const total = items.reduce((s, x) => s + (Number.isFinite(x.amount) ? x.amount : 0), 0);
  const categories: Record<string, number> = {};
  for (const it of items) {
    categories[it.category] = (categories[it.category] || 0) + it.amount;
  }

  const anomalies: string[] = [];
  if (items.length === 0) {
    anomalies.push("Could not reliably extract line items from this bill.");
  }
  const util = categories["Utilities"] || 0;
  if (util >= 2000) anomalies.push("Utilities charge looks high vs typical month.");
  const subs = categories["Subscription"] || 0;
  if (subs > 0) anomalies.push("Recurring subscriptions detected.");

  return { total, categories, anomalies };
}

function insightsFrom(rec: BillRecord) {
  const insights: { text: string; severity?: "info" | "warning" }[] = [];
  const itemCount = rec.items?.length || 0;
  const cats = rec.analytics?.categories || {};
  const food = cats["Food"] || 0;
  const subs = cats["Subscription"] || 0;
  const util = cats["Utilities"] || 0;

  if (itemCount === 0) {
    insights.push({
      text: "We could not read detailed items from this bill. You can edit and save amounts manually.",
      severity: "info",
    });
  }
  if (food > 1000) insights.push({ text: "Food spending is high this bill—consider reducing delivery orders.", severity: "warning" });
  if (subs > 0) insights.push({ text: "You have subscriptions—review if you still use them to save monthly.", severity: "info" });
  if (util > 2000) insights.push({ text: "Electricity/utility spike detected—check for rate changes or late fees.", severity: "warning" });

  if (insights.length === 0) insights.push({ text: "Looks normal—no unusual charges detected.", severity: "info" });
  return insights;
}

async function buildLineItems(params: {
  ocrText: string;
  hasReadableText: boolean;
  mode: BillModelMode;
}) {
  const { ocrText, hasReadableText, mode } = params;
  const ml = await getBillWiseClassifier();
  const heuristic = structureFromOcr(ocrText);
  const mlOnly: BillItem[] = heuristic.map((row) => ({
    ...row,
    category: predictClass(ml, row.item),
  }));

  if (mode === "your_model") {
    return { items: mlOnly };
  }

  const gptItems = hasReadableText ? await structureFromAi(ocrText) : null;

  if (mode === "gpt") {
    const items = gptItems && gptItems.length > 0 ? gptItems : heuristic;
    return { items };
  }

  // hybrid: GPT extracts/cleans lines; logistic regression anchors the 3 core categories.
  if (!gptItems || gptItems.length === 0) {
    return { items: mlOnly };
  }
  const hybrid: BillItem[] = gptItems.map((g) => ({
    ...g,
    category: predictClass(ml, g.item),
  }));
  return { items: hybrid };
}

export async function startBillPipeline(billId: string) {
  if (running.has(billId)) return;
  running.add(billId);

  try {
    const bill = await getBill(billId);
    if (!bill) return;

    const mode = bill.modelMode ?? defaultMode();

    await updateBill(billId, {
      status: "ocr",
      statusMessage: "Extracting text (OCR)…",
      activeStepIndex: 1,
    });
    await sleep(UI_STEP_DELAY_MS);
    const latestForOcr = await getBill(billId);
    if (!latestForOcr) return;

    let ocrText: string;
    if (latestForOcr.presetOcrText && latestForOcr.presetOcrText.trim().length > 0) {
      ocrText = normalizeOcrText(latestForOcr.presetOcrText);
    } else {
      const rawOcrText = await ocrBillFile(latestForOcr.filePath, latestForOcr.mimeType);
      ocrText = normalizeOcrText(rawOcrText);
    }
    const hasReadableText = ocrText.trim().length > 0;

    const billTotal = extractFinalAmountFromOcrText(ocrText);
    await updateBill(billId, {
      ocrText,
      ...(billTotal == null ? {} : { billTotal }),
    });

    await updateBill(billId, {
      status: "ai_structuring",
      statusMessage: hasReadableText
        ? "OCR → ML → GPT structuring…"
        : "OCR confidence is low, applying safe fallback…",
      activeStepIndex: 2,
    });
    await sleep(UI_STEP_DELAY_MS);

    const { items } = await buildLineItems({
      ocrText,
      hasReadableText,
      mode,
    });
    await updateBill(billId, { items });

    await updateBill(billId, {
      status: "analytics",
      statusMessage: "Running analytics…",
      activeStepIndex: 3,
    });
    await sleep(UI_STEP_DELAY_MS);
    const latestForAnalytics = await getBill(billId);
    const computed = analyze(items);
    const authoritativeTotal =
      latestForAnalytics?.billTotal != null && Number.isFinite(latestForAnalytics.billTotal)
        ? latestForAnalytics.billTotal
        : computed.total;
    const analytics = { ...computed, total: authoritativeTotal };
    await updateBill(billId, { analytics });

    await updateBill(billId, {
      status: "insights",
      statusMessage: "Generating insights…",
      activeStepIndex: 4,
    });
    await sleep(UI_STEP_DELAY_MS);
    const latest = await getBill(billId);
    if (!latest) return;
    const insights = insightsFrom(latest);
    await updateBill(billId, { insights });

    await updateBill(billId, {
      status: "complete",
      statusMessage: "Complete",
      activeStepIndex: 5,
    });
  } catch (e) {
    await updateBill(billId, {
      status: "failed",
      statusMessage: e instanceof Error ? e.message : "Pipeline failed",
    });
  } finally {
    running.delete(billId);
  }
}
