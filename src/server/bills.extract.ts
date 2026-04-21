import type { BillItem } from "./bills.types";

export function parseMoney(raw: string): number | null {
  const normalized = raw
    .replace(/[Oo]/g, "0")
    .replace(/[Il]/g, "1")
    .replace(/[Ss]/g, "5");
  const cleaned = normalized.replace(/[₹$€£,\s]/g, "").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Rule-based baseline categorizer (used for comparisons + fallbacks). */
export function categoryFromName(name: string): string {
  const n = name.toLowerCase();
  if (/(swiggy|zomato|uber\s*eats|restaurant|cafe|food|meal|dine)/i.test(n)) return "Food";
  if (/(electric|electricity|water|gas|internet|wifi|broadband|utility|phone\s*bill)/i.test(n))
    return "Utilities";
  if (/(netflix|spotify|prime|youtube|subscription|membership|renewal)/i.test(n))
    return "Subscription";
  if (/(amazon|flipkart|myntra|shopping|mall|store|mart|retail)/i.test(n)) return "Shopping";
  if (/(uber|ola|rapido|metro|bus|fuel|petrol|diesel|transport|travel)/i.test(n))
    return "Transport";
  if (/(pharmacy|medical|hospital|clinic|doctor|health)/i.test(n)) return "Healthcare";
  if (/(movie|cinema|game|entertainment|bookmyshow)/i.test(n)) return "Entertainment";
  return "Other";
}

export function structureFromOcr(text: string): BillItem[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: BillItem[] = [];
  const skipKeywords =
    /(total|grand\s*total|amount\s*payable|net\s*payable|subtotal|gst|cgst|sgst|tax|balance|due|invoice|receipt|bill\s*no|date)/i;

  for (const line of lines) {
    const m = line.match(/^(.{2,}?)\s+([₹$€£]?\s*\d[\d,]*(?:\.\d{1,2})?)$/);
    if (!m) continue;
    const name = m[1].replace(/[-–—:]+$/, "").trim();
    if (name.length < 2) continue;
    if (skipKeywords.test(name)) continue;
    const amount = parseMoney(m[2]);
    if (amount == null || amount <= 0) continue;
    const category = categoryFromName(name);
    out.push({ item: name, amount, category });
  }
  return out;
}

export function normalizeOcrText(text: string): string {
  return text
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/\t/g, " ")
    .replace(/[ \u00A0]{2,}/g, " ");
}
