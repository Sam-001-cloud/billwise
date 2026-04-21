export type BillStatus =
  | "uploaded"
  | "ocr"
  | "ai_structuring"
  | "analytics"
  | "insights"
  | "complete"
  | "failed";

export type BillItem = {
  item: string;
  amount: number;
  category: string;
};

export type BillAnalytics = {
  total: number;
  categories: Record<string, number>;
  anomalies: string[];
};

export type BillInsight = {
  text: string;
  severity?: "info" | "warning";
};

/** How line items are structured after OCR (see pipeline). */
export type BillModelMode = "your_model" | "gpt" | "hybrid";

export type BillRecord = {
  billId: string;
  userId: string;
  originalFilename: string;
  mimeType: string;
  uploadedAt: string;
  status: BillStatus;
  statusMessage?: string;
  activeStepIndex: number;
  filePath: string;
  /** Default pipeline mode when not set. */
  modelMode?: BillModelMode;
  /** Upload vs fixed dataset-driven bill. */
  source?: "upload" | "dataset";
  /** When `source` is dataset, references `data/dataset.json`. */
  datasetBillId?: string;
  /** Skip OCR and use this text (dataset mode). */
  presetOcrText?: string;
  ocrText?: string;
  /**
   * Best-effort final payable amount detected from the bill image/PDF OCR.
   * This is used as the authoritative spend total for dashboards/history.
   */
  billTotal?: number;
  items?: BillItem[];
  analytics?: BillAnalytics;
  insights?: BillInsight[];
};

