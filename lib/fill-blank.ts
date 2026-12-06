const apostrophe = /['‘’ʼ]/gu;
const hyphen = /[-‐‑]/gu;

function normalizeAnswer(value: string) {
  return value.normalize("NFKC").trim().toLowerCase()
    .replace(apostrophe, "'").replace(hyphen, "-").replace(/\s+/gu, " ");
}

export function matchesAnswer(input: string, answer: string) {
  return normalizeAnswer(input) === normalizeAnswer(answer);
}

export function blankExample(example: string, answer: string) {
  const term = answer.trim();
  if (!term) return null;
  const pattern = Array.from(term, (char) => {
    if ("'‘’ʼ".includes(char)) return "['‘’ʼ]";
    if ("-‐‑".includes(char)) return "[-‐‑]";
    return char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("").replace(/\s+/gu, "\\s+");
  const wholeTerm = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])${pattern}(?![\\p{L}\\p{M}\\p{N}_])`, "giu");
  const parts = example.trim().split(wholeTerm);
  return parts.length > 1 ? parts : null;
}
