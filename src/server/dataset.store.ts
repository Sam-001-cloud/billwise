import { promises as fs } from "node:fs";
import path from "node:path";
import type { DatasetBill, DatasetFile } from "./dataset.types";

let cached: DatasetFile | null = null;

export async function loadDataset(): Promise<DatasetFile> {
  if (cached) return cached;
  const p = path.join(process.cwd(), "data", "dataset.json");
  const raw = await fs.readFile(p, "utf8");
  cached = JSON.parse(raw) as DatasetFile;
  return cached;
}

export async function getDatasetBillById(billId: string): Promise<DatasetBill | null> {
  const ds = await loadDataset();
  return ds.bills.find((b) => b.bill_id === billId) || null;
}

export async function listDatasetBills(): Promise<
  Array<{ bill_id: string; preview: string; itemCount: number }>
> {
  const ds = await loadDataset();
  return ds.bills.map((b) => ({
    bill_id: b.bill_id,
    preview: b.text.split("\n")[0]?.slice(0, 80) || "",
    itemCount: b.ground_truth.length,
  }));
}
