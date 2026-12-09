import type { LetterFlag } from "./flags";

/**
 * Regex PII detection.
 *
 * Deterministic, dependency-free, and run on every submission. The result
 * records only which categories matched and how often — matched values are
 * discarded immediately so personal information is never duplicated into the
 * `flags` JSON, the admin queue or the logs.
 */
export const PII_CODES = ["pii_email", "pii_phone", "pii_url", "pii_handle"] as const;
export type PiiCode = (typeof PII_CODES)[number];

interface PiiRule {
  code: PiiCode;
  label: string;
  severity: LetterFlag["severity"];
  patterns: RegExp[];
}

const PII_RULES: PiiRule[] = [
  {
    code: "pii_email",
    label: "Possible email address",
    severity: "medium",
    patterns: [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi],
  },
  {
    code: "pii_phone",
    label: "Possible phone number",
    severity: "medium",
    patterns: [
      // Philippine mobile: +63 9xx xxx xxxx, 63 9xx..., 09xx xxx xxxx
      /(?:\+?63[\s.-]?|0)9\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
      // International with explicit country code
      /\+\d{1,3}(?:[\s.-]?\(?\d{1,4}\)?){2,4}\b/g,
      // Local formats with separators: (02) 8123 4567, 555-123-4567
      /\b\(?\d{2,4}\)?[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g,
      // Long bare digit runs starting with 0 (PH landline/mobile)
      /\b0\d{9,10}\b/g,
    ],
  },
  {
    code: "pii_url",
    label: "Possible link or profile URL",
    severity: "medium",
    patterns: [
      /\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi,
      /\b(?:instagram|facebook|fb|tiktok|twitter|x|threads|snapchat|telegram|linkedin)\.(?:com|me|co)\/[^\s<>"']+/gi,
      /\b(?:t\.me|wa\.me)\/[^\s<>"']+/gi,
    ],
  },
  {
    code: "pii_handle",
    label: "Possible social media handle",
    severity: "low",
    patterns: [/(?<![\w.@])@[A-Za-z0-9_]{2,30}\b/g],
  },
];

interface Range {
  start: number;
  end: number;
}

function mergeRanges(ranges: Range[]): Range[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Range[] = [sorted[0]!];

  for (const range of sorted.slice(1)) {
    const last = merged[merged.length - 1]!;
    if (range.start < last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

function matchRanges(text: string, patterns: RegExp[]): Range[] {
  const ranges: Range[] = [];
  for (const pattern of patterns) {
    // Reset lastIndex because the regexes are global and shared across calls.
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? -1;
      if (start < 0) continue;
      ranges.push({ start, end: start + match[0].length });
    }
  }
  return mergeRanges(ranges);
}

export function detectPii(text: string): LetterFlag[] {
  const flags: LetterFlag[] = [];

  for (const rule of PII_RULES) {
    const count = matchRanges(text, rule.patterns).length;
    if (count === 0) continue;
    flags.push({
      code: rule.code,
      label: rule.label,
      severity: rule.severity,
      source: "pii",
      count,
    });
  }

  return flags;
}

export function hasPii(text: string): boolean {
  return detectPii(text).length > 0;
}
