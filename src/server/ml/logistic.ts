import type { MlCategory } from "./labels";
import { ML_CATEGORIES } from "./labels";
import { addBias, bagOfWords, buildVocabulary } from "./features";

export type TrainedClassifier = {
  vocab: string[];
  /** K x (d+1) weight matrix; rows align with ML_CATEGORIES order */
  W: number[][];
  classes: readonly MlCategory[];
};

function softmax(logits: number[]): number[] {
  const m = Math.max(...logits);
  const ex = logits.map((z) => Math.exp(Math.min(20, z - m)));
  const s = ex.reduce((a, b) => a + b, 0) || 1;
  return ex.map((e) => e / s);
}

function matVec(W: number[][], x: number[]): number[] {
  return W.map((row) => row.reduce((s, w, i) => s + w * (x[i] ?? 0), 0));
}

export function trainSoftmaxClassifier(params: {
  X: number[][]; // each row includes bias as last feature
  y: number[]; // class index 0..K-1
  classes: readonly MlCategory[];
  epochs?: number;
  lr?: number;
  l2?: number;
}): number[][] {
  const K = params.classes.length;
  const d = params.X[0]?.length || 0;
  const n = params.X.length;
  if (n === 0 || d === 0) return Array.from({ length: K }, () => Array(d).fill(0));

  const epochs = params.epochs ?? 800;
  const lr = params.lr ?? 0.35;
  const l2 = params.l2 ?? 1e-3;

  const W = Array.from({ length: K }, () => Array(d).fill(0));

  for (let e = 0; e < epochs; e++) {
    const grad = Array.from({ length: K }, () => Array(d).fill(0));

    for (let i = 0; i < n; i++) {
      const xi = params.X[i];
      const logits = matVec(W, xi);
      const p = softmax(logits);
      const yi = params.y[i];
      for (let k = 0; k < K; k++) {
        const indicator = yi === k ? 1 : 0;
        const err = p[k] - indicator;
        for (let j = 0; j < d; j++) grad[k][j] += err * (xi[j] ?? 0);
      }
    }

    for (let k = 0; k < K; k++) {
      for (let j = 0; j < d; j++) {
        const g = grad[k][j] / n + l2 * W[k][j];
        W[k][j] -= lr * g;
      }
    }
  }

  return W;
}

export function predictClass(model: TrainedClassifier, text: string): MlCategory {
  const x = addBias(bagOfWords(text, model.vocab));
  const d = model.W[0]?.length ?? 0;
  if (d === 0) return ML_CATEGORIES[0];
  const xi =
    x.length >= d ? x.slice(0, d) : [...x, ...Array.from({ length: d - x.length }, () => 0)];
  const logits = matVec(model.W, xi);
  const p = softmax(logits);
  let best = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[best]) best = i;
  return model.classes[best] ?? ML_CATEGORIES[0];
}

export function trainClassifierFromRows(
  rows: Array<{ text: string; label: MlCategory }>,
): TrainedClassifier {
  const classes = ML_CATEGORIES;
  if (rows.length === 0) {
    return { vocab: [], W: classes.map(() => [0]), classes };
  }
  const texts = rows.map((r) => r.text);
  const vocab = buildVocabulary(texts);
  const X = rows.map((r) => addBias(bagOfWords(r.text, vocab)));
  const y = rows.map((r) => classes.indexOf(r.label));
  const W = trainSoftmaxClassifier({ X, y, classes, epochs: 1200, lr: 0.45, l2: 1e-3 });
  return { vocab, W, classes };
}
