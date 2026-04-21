import { loadDataset } from "../dataset.store";
import type { MlCategory } from "./labels";
import { ML_CATEGORIES } from "./labels";
import { trainClassifierFromRows, type TrainedClassifier } from "./logistic";

let cached: TrainedClassifier | null = null;

export async function getBillWiseClassifier(): Promise<TrainedClassifier> {
  if (cached) return cached;
  const ds = await loadDataset();
  const rows: Array<{ text: string; label: MlCategory }> = [];
  for (const b of ds.bills) {
    for (const g of b.ground_truth) {
      const lab = ML_CATEGORIES.find((c) => c === g.category);
      if (!lab) continue;
      rows.push({ text: g.item, label: lab });
    }
  }
  cached = trainClassifierFromRows(rows);
  return cached;
}

export function coerceToMlCategory(raw: string): MlCategory | null {
  const t = raw.trim();
  if ((ML_CATEGORIES as readonly string[]).includes(t)) return t as MlCategory;
  return null;
}
