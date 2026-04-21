import type { BillItem } from "./bills.types";

function openAiModel() {
  return process.env.OPENAI_MODEL?.trim() || "gpt-4o";
}

export async function structureFromAi(text: string): Promise<BillItem[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  try {
    const prompt = [
      "You extract transaction line items from OCR receipt text.",
      "Return strict JSON only.",
      "Each element must be: {\"item\": string, \"amount\": number, \"category\": string}.",
      "Categories allowed: Food, Utilities, Subscription, Shopping, Transport, Healthcare, Entertainment, Tax, Other.",
      "Ignore totals, taxes summary rows, and metadata lines.",
      "",
      text.slice(0, 6000),
    ].join("\n");

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: openAiModel(),
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a strict JSON extraction engine." },
          { role: "user", content: `${prompt}\n\nReturn object: {\"items\": [...]}` },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as { items?: Array<Record<string, unknown>> };
    if (!Array.isArray(parsed.items)) return null;
    const out: BillItem[] = [];
    for (const row of parsed.items) {
      const item = String(row.item || "").trim();
      const amount = Number(row.amount);
      const category = String(row.category || "Other").trim() || "Other";
      if (!item || !Number.isFinite(amount) || amount <= 0) continue;
      out.push({ item, amount, category });
    }
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}
