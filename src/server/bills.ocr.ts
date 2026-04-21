import { promises as fs } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";

const ENABLE_TESSERACT = process.env.BILLWISE_ENABLE_TESSERACT !== "0";
const execFileAsync = promisify(execFile);

const OCR_RECOGNIZE_TIMEOUT_MS = Math.min(
  120_000,
  Math.max(15_000, Number(process.env.BILLWISE_OCR_TIMEOUT_MS) || 45_000),
);

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`${label} timeout`)), timeoutMs);
  });
  return Promise.race([promise, timeout]) as Promise<T>;
}

function normalizeMoneyToken(raw: string): number | null {
  const cleaned = raw.replace(/[₹$€£,\s]/g, "").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function scoreLineForFinalTotal(line: string): number {
  const l = line.toLowerCase();
  let score = 0;
  if (/(grand\s*total|amount\s*payable|net\s*payable|total\s*payable|balance\s*due|amount\s*due|total\s*amount|final\s*amount)/i.test(
    l,
  )) {
    score += 80;
  }
  if (/(total\b)/i.test(l)) score += 25;
  if (/(payable|due|balance)/i.test(l)) score += 15;
  if (/(subtotal|taxable|gst|cgst|sgst|service\s*charge)/i.test(l)) score -= 20;
  return score;
}

function extractNumbersFromLine(line: string): number[] {
  const nums: number[] = [];
  const re = /(?:₹|\$|€|£)?\s*\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const n = normalizeMoneyToken(m[0]);
    if (n != null) nums.push(n);
  }
  return nums;
}

export function extractFinalAmountFromOcrText(text: string): number | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let best: { score: number; value: number } | null = null;
  for (const line of lines) {
    const score = scoreLineForFinalTotal(line);
    if (score <= 0) continue;
    const nums = extractNumbersFromLine(line);
    if (nums.length === 0) continue;
    const value = Math.max(...nums);
    if (!best || score > best.score || (score === best.score && value > best.value)) {
      best = { score, value };
    }
  }

  if (best) return best.value;

  const all: number[] = [];
  for (const line of lines) {
    all.push(...extractNumbersFromLine(line));
  }
  const plausible = all.filter((n) => n >= 10 && n <= 10_000_000);
  if (plausible.length === 0) return null;
  return Math.max(...plausible);
}

/** Detect PDF / common images when the browser sends `application/octet-stream`. */
function sniffMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return "application/pdf";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (webp === "WEBP") return "image/webp";
  }
  return null;
}

/**
 * Extract embedded text from digital PDFs (no OCR of scanned pages in this build).
 */
async function extractPdfText(bytes: Uint8Array): Promise<string> {
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: Buffer.from(bytes) });
    const result = await parser.getText({ first: 4 });
    await parser.destroy().catch(() => {});
    return String(result.text || "").replace(/\u0000/g, "").trim();
  } catch (e) {
    console.warn("[BillWise OCR] PDF text extraction failed:", e);
    return "";
  }
}

async function preprocessForOcr(bytes: Uint8Array): Promise<Uint8Array> {
  try {
    const sharpMod = await import("sharp");
    const sharp = sharpMod.default;
    const image = sharp(Buffer.from(bytes)).rotate();
    const meta = await image.metadata();
    const targetWidth = Math.max(1400, meta.width ?? 0);
    const out = await image
      .resize({ width: targetWidth > 0 ? targetWidth : 1600, withoutEnlargement: false })
      .rotate()
      .grayscale()
      .normalize()
      .linear(1.15, -8)
      .sharpen()
      .median(1)
      .png()
      .toBuffer();
    return new Uint8Array(out);
  } catch {
    return bytes;
  }
}

/**
 * Tesseract.js on Node loads core from `node_modules` (no CDN). Uses a worker with a longer timeout so the first
 * `eng.traineddata` download can finish on slow networks.
 */
async function ocrWithTesseractJs(bytes: Uint8Array): Promise<string> {
  if (!ENABLE_TESSERACT) {
    return "";
  }
  let worker: { recognize: (b: Buffer) => Promise<{ data?: { text?: string } }>; terminate: () => Promise<void> } | null =
    null;
  try {
    const Tesseract = await import("tesseract.js");
    const createWorker = Tesseract.createWorker as (langs: string, oem: number, opts?: object) => Promise<{
      recognize: (b: Buffer) => Promise<{ data?: { text?: string } }>;
      terminate: () => Promise<void>;
    }>;
    const OEM = Tesseract.OEM ?? { LSTM_ONLY: 1 };
    const oem = typeof OEM === "object" && OEM && "LSTM_ONLY" in OEM ? (OEM as { LSTM_ONLY: number }).LSTM_ONLY : 1;

    worker = await withTimeout(
      createWorker("eng", oem, {
        // Node worker child: avoid blob URLs for file-based worker scripts on Windows.
        workerBlobURL: false,
      }),
      60_000,
      "OCR createWorker",
    );

    const runRecognize = async (buf: Buffer) => {
      const result = await withTimeout(worker!.recognize(buf), OCR_RECOGNIZE_TIMEOUT_MS, "OCR recognize");
      return String(result?.data?.text || "").trim();
    };

    let text = await runRecognize(Buffer.from(bytes));
    if (text.length < 8) {
      const preprocessed = await preprocessForOcr(bytes);
      text = await runRecognize(Buffer.from(preprocessed));
    }
    return text;
  } catch (e) {
    console.warn("[BillWise OCR] tesseract.js failed:", e);
    return "";
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

async function ocrBillFileWithNativeTesseract(filePath: string): Promise<string> {
  try {
    const { stdout } = await withTimeout(
      execFileAsync("tesseract", [filePath, "stdout", "-l", "eng", "--psm", "6"], {
        maxBuffer: 10 * 1024 * 1024,
      }),
      15_000,
      "Native OCR",
    );
    return String(stdout || "");
  } catch (e) {
    console.warn("[BillWise OCR] native tesseract failed:", e);
    return "";
  }
}

async function rasterizePdfFirstPageToPngBytes(pdfPath: string): Promise<Uint8Array | null> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "billwise-pdf-"));
  const outBase = path.join(tmpDir, "page1");
  const outPath = `${outBase}.png`;
  try {
    // Prefer poppler if present: high fidelity conversion of first page only.
    await withTimeout(
      execFileAsync("pdftoppm", ["-f", "1", "-singlefile", "-png", "-r", "300", pdfPath, outBase], {
        maxBuffer: 10 * 1024 * 1024,
      }),
      20_000,
      "PDF rasterize",
    );
    const png = await fs.readFile(outPath);
    return new Uint8Array(png);
  } catch (e) {
    console.warn("[BillWise OCR] PDF rasterization failed:", e);
    return null;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function effectiveMime(mimeType: string, bytes: Uint8Array): string {
  const raw = (mimeType || "").toLowerCase().trim();
  if (raw && raw !== "application/octet-stream") return raw;
  return sniffMime(bytes) || raw || "application/octet-stream";
}

export async function ocrBillImageBytes(bytes: Uint8Array): Promise<string> {
  return ocrWithTesseractJs(bytes);
}

export async function ocrBillFile(filePath: string, mimeType: string): Promise<string> {
  const bytes = new Uint8Array(await fs.readFile(filePath));
  const mt = effectiveMime(mimeType, bytes);

  if (mt.includes("pdf")) {
    const pdfText = await extractPdfText(bytes);
    if (pdfText.length > 0) {
      return pdfText;
    }
    const pageImage = await rasterizePdfFirstPageToPngBytes(filePath);
    if (!pageImage) {
      console.warn(
        "[BillWise OCR] PDF has little/no selectable text and rasterization is unavailable; OCR will return empty text.",
      );
      return "";
    }
    const preprocessed = await preprocessForOcr(pageImage);
    const ocrText = await ocrBillImageBytes(preprocessed);
    if (ocrText.trim().length === 0) {
      console.warn("[BillWise OCR] PDF rasterization succeeded but OCR text is empty.");
    }
    return ocrText;
  }

  if (!mt.startsWith("image/")) {
    console.warn(`[BillWise OCR] Unsupported mime type for OCR: ${mimeType || mt || "unknown"}`);
    return "";
  }

  const nativeText = await ocrBillFileWithNativeTesseract(filePath);
  if (nativeText.trim()) return nativeText;

  return ocrWithTesseractJs(bytes);
}
