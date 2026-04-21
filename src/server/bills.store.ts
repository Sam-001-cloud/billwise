import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { BillModelMode, BillRecord } from "./bills.types";
import { maybeMirrorUploadToS3 } from "./cloud/storage";

const DATA_DIR = path.join(process.cwd(), ".billwise-data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const BILLS_DIR = path.join(DATA_DIR, "bills");

async function ensureDirs() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(BILLS_DIR, { recursive: true });
}

function billPath(billId: string) {
  return path.join(BILLS_DIR, `${billId}.json`);
}

/** Minimal valid 1×1 PNG (placeholder file for dataset-driven runs). */
const _MIN_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function minPngBytes(): Uint8Array {
  return Uint8Array.from(Buffer.from(_MIN_PNG_B64, "base64"));
}

export async function createBill(params: {
  userId: string;
  originalFilename: string;
  mimeType: string;
  fileBytes: Uint8Array;
  modelMode?: BillModelMode;
}): Promise<BillRecord> {
  await ensureDirs();

  const billId = randomUUID();
  const safeName =
    params.originalFilename?.replace(/[^a-zA-Z0-9._-]+/g, "_") || "upload";
  const filePath = path.join(UPLOADS_DIR, `${billId}-${safeName}`);

  await fs.writeFile(filePath, params.fileBytes);
  void maybeMirrorUploadToS3({
    localPath: filePath,
    key: `uploads/${billId}/${safeName}`,
    contentType: params.mimeType || "application/octet-stream",
  });

  const rec: BillRecord = {
    billId,
    userId: params.userId,
    originalFilename: params.originalFilename,
    mimeType: params.mimeType,
    uploadedAt: new Date().toISOString(),
    status: "uploaded",
    statusMessage: "File uploaded",
    activeStepIndex: 0,
    filePath,
    source: "upload",
    ...(params.modelMode ? { modelMode: params.modelMode } : {}),
  };

  await fs.writeFile(billPath(billId), JSON.stringify(rec, null, 2), "utf8");
  return rec;
}

export async function createBillFromDataset(params: {
  userId: string;
  datasetBillId: string;
  text: string;
  modelMode: BillModelMode;
}): Promise<BillRecord> {
  await ensureDirs();

  const billId = randomUUID();
  const safeName = `dataset-${params.datasetBillId}.png`;
  const filePath = path.join(UPLOADS_DIR, `${billId}-${safeName}`);
  await fs.writeFile(filePath, minPngBytes());

  const rec: BillRecord = {
    billId,
    userId: params.userId,
    originalFilename: `dataset-${params.datasetBillId}.png`,
    mimeType: "image/png",
    uploadedAt: new Date().toISOString(),
    status: "uploaded",
    statusMessage: "Dataset bill loaded",
    activeStepIndex: 0,
    filePath,
    source: "dataset",
    datasetBillId: params.datasetBillId,
    presetOcrText: params.text,
    modelMode: params.modelMode,
  };

  await fs.writeFile(billPath(billId), JSON.stringify(rec, null, 2), "utf8");
  return rec;
}

export async function getBill(billId: string): Promise<BillRecord | null> {
  try {
    const raw = await fs.readFile(billPath(billId), "utf8");
    return JSON.parse(raw) as BillRecord;
  } catch {
    return null;
  }
}

export async function updateBill(
  billId: string,
  patch: Partial<BillRecord>,
): Promise<BillRecord | null> {
  const cur = await getBill(billId);
  if (!cur) return null;
  const next: BillRecord = { ...cur, ...patch };
  await fs.writeFile(billPath(billId), JSON.stringify(next, null, 2), "utf8");
  return next;
}

export async function listBillsForUser(userId: string): Promise<BillRecord[]> {
  await ensureDirs();
  const files = await fs.readdir(BILLS_DIR);
  const bills: BillRecord[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const raw = await fs.readFile(path.join(BILLS_DIR, f), "utf8");
    const rec = JSON.parse(raw) as BillRecord;
    if (rec.userId === userId) bills.push(rec);
  }
  bills.sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
  return bills;
}

export async function readBillFile(billId: string): Promise<{
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
} | null> {
  const bill = await getBill(billId);
  if (!bill) return null;
  try {
    const bytes = new Uint8Array(await fs.readFile(bill.filePath));
    return { bytes, mimeType: bill.mimeType, filename: bill.originalFilename };
  } catch {
    return null;
  }
}

export async function deleteBillForUser(params: {
  billId: string;
  userId: string;
}): Promise<boolean> {
  const bill = await getBill(params.billId);
  if (!bill || bill.userId !== params.userId) return false;

  await Promise.allSettled([
    fs.unlink(billPath(params.billId)),
    fs.unlink(bill.filePath),
  ]);
  return true;
}

