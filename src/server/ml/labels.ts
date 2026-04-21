/** Core classes for the logistic-regression categorizer (project requirement). */
export const ML_CATEGORIES = ["Food", "Subscription", "Utilities"] as const;
export type MlCategory = (typeof ML_CATEGORIES)[number];

export function isMlCategory(s: string): s is MlCategory {
  return (ML_CATEGORIES as readonly string[]).includes(s);
}

export function normalizeMlLabel(raw: string): MlCategory | null {
  const t = raw.trim();
  if (isMlCategory(t)) return t;
  const lower = t.toLowerCase();
  if (/(food|meal|grocery|restaurant|swiggy|zomato)/i.test(lower)) return "Food";
  if (/(subscri|netflix|spotify|prime|saas|software|membership)/i.test(lower)) return "Subscription";
  if (/(util|electric|water|gas|internet|broadband|phone|utility|tax|grid)/i.test(lower))
    return "Utilities";
  return null;
}
