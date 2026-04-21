const STOP = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "for",
  "to",
  "in",
  "on",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOP.has(t));
}

export function buildVocabulary(texts: string[]): string[] {
  const set = new Set<string>();
  for (const t of texts) {
    for (const w of tokenize(t)) set.add(w);
  }
  return Array.from(set).sort();
}

export function bagOfWords(text: string, vocab: string[]): number[] {
  const counts = new Map<string, number>();
  for (const w of tokenize(text)) counts.set(w, (counts.get(w) || 0) + 1);
  const vec = vocab.map((v) => counts.get(v) || 0);
  const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0)) || 1;
  return vec.map((x) => x / norm);
}

export function addBias(x: number[]): number[] {
  return [...x, 1];
}
