// Redact personal data before review text leaves for the classification provider.
// Goal: reduce exposure of personal data, not guarantee perfect anonymization.

const PATTERNS: Array<[RegExp, string]> = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]"],
  [/https?:\/\/\S+/gi, "[URL]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[CARD]"],
  [/(?:\+?\d{1,3}[ -]?)?(?:\(\d{2,4}\)[ -]?)?\d{3,4}[ -]?\d{3,4}[ -]?\d{2,5}\b/g, "[PHONE]"],
  [/\b(?:eyJ[A-Za-z0-9_-]{10,}|[A-Za-z0-9_-]{32,})\b/g, "[TOKEN]"],
];

export const MAX_CHARS = 1500;

export function redact(text: string): string {
  let out = text ?? "";
  for (const [re, tag] of PATTERNS) out = out.replace(re, tag);
  out = out.replace(/\s+/g, " ").trim();
  return out.length > MAX_CHARS ? out.slice(0, MAX_CHARS) : out;
}
