/**
 * Turns a raw upstream provider service name into a clean, customer-friendly
 * product display name.
 *
 * Display-only: never affects provider_service_id, routing or pricing.
 *
 * Rules:
 *  - strip emoji / flags / decorative symbols and internal batch tags (NEW, Source Offer, ...)
 *  - normalise fancy unicode letters to plain ASCII
 *  - keep genuinely useful attributes (refill / guarantee / drop / speed / quality / duration)
 *    and reformat them plainly
 *  - drop provider-internal markers (server ids, RAV™/RST™ style tags, "check description", ...)
 */

const FANCY_OFFSETS: Array<[number, number, number]> = [
  [0x1d400, 0x1d419, 0x41], // bold caps
  [0x1d41a, 0x1d433, 0x61], // bold lower
  [0x1d5d4, 0x1d5ed, 0x41], // sans bold caps
  [0x1d5ee, 0x1d607, 0x61], // sans bold lower
  [0x1d434, 0x1d44d, 0x41], // italic caps
  [0x1d44e, 0x1d467, 0x61], // italic lower
];

function deFancy(s: string): string {
  return Array.from(s)
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      for (const [start, end, base] of FANCY_OFFSETS) {
        if (cp >= start && cp <= end) return String.fromCharCode(base + (cp - start));
      }
      return ch;
    })
    .join("");
}

function stripDecor(s: string): string {
  return s
    // emoji, flags, dingbats, symbols
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}\u{2190}-\u{21FF}\u{2122}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Segments that carry no customer value. */
const DROP_PATTERNS: RegExp[] = [
  /^(rav|rst|rsv|hrv)\b/i,
  /real\s*social\s*traffic/i,
  /source\s*offer/i,
  /check\s*description/i,
  /read\s*description/i,
  /^new$/i,
  /^recommended$/i,
  /^best$/i,
  /^s\d+$/i, // server tags: S1, S12
  /^server\s*\d+/i,
  /^batch/i,
  /^id\s*\d+/i,
  /^api\b/i,
  /flag\s*(on|off)/i,
  /^from\s+app$/i,
  /^mix$/i,
  /^\d+$/,
];

const KEEP_PATTERNS: RegExp[] = [
  /refill/i,
  /guarantee/i,
  /drop/i,
  /speed/i,
  /max/i,
  /min\b/i,
  /instant/i,
  /\b(hq|high quality|real|active|premium|organic)\b/i,
  /\d+\s*(day|days|hour|hours|min|mins|minute|minutes)\b/i,
  /life\s*time|lifetime/i,
  /^(sad|love|haha|wow|angry|care|like|male|female)$/i,
];

function titleAttr(seg: string): string {
  let s = seg.replace(/\s+/g, " ").trim();
  s = s.replace(/^-\s*/, "").replace(/\s*-\s*$/, "");
  // "Refill: 120 Days" / "Refill 120 Days" -> "120 Days Refill"
  const refill = s.match(/^refill\s*[:\-]?\s*(\d+\s*days?)$/i);
  if (refill) return `${refill[1].replace(/\s+/g, " ")} Refill`;
  const guarantee = s.match(/^guarantee\s*[:\-]?\s*(\d+\s*days?)$/i);
  if (guarantee) return `${guarantee[1]} Guarantee`;
  // "Max - 100k" / "Max: 100K" -> "Max 100K"
  s = s.replace(/^max\s*[:\-]\s*/i, "Max ");
  s = s.replace(/^min\s*[:\-]\s*/i, "Min ");
  s = s.replace(/^speed\s*[:\-]\s*/i, "Speed ");
  s = s.replace(/\s*\/\s*day/i, "/day");
  // Capitalise first letter
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function dedupe(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of list) {
    const k = a.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

export function cleanProductName(raw: string): string {
  if (!raw) return raw;
  let s = stripDecor(deFancy(String(raw)));

  const attrs: string[] = [];

  // pull out bracketed / parenthesised segments
  s = s.replace(/[\[\(]([^\[\]\(\)]*)[\]\)]/g, (_m, inner: string) => {
    for (const part of String(inner).split(/\s*[;,]\s*/)) {
      const seg = part.trim();
      if (!seg) continue;
      if (DROP_PATTERNS.some((rx) => rx.test(seg))) continue;
      if (KEEP_PATTERNS.some((rx) => rx.test(seg))) attrs.push(titleAttr(seg));
    }
    return " ";
  });

  // pipe-separated segments: first is the base name, rest are attributes
  const pipeParts = s.split("|").map((p) => p.trim()).filter(Boolean);
  let base = pipeParts.shift() ?? "";
  for (const p of pipeParts) {
    if (DROP_PATTERNS.some((rx) => rx.test(p))) continue;
    if (KEEP_PATTERNS.some((rx) => rx.test(p))) attrs.push(titleAttr(p));
  }

  // trailing " - Attribute" style on the base
  const dashParts = base.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length > 1) {
    base = dashParts.shift()!;
    for (const p of dashParts) {
      if (DROP_PATTERNS.some((rx) => rx.test(p))) continue;
      if (KEEP_PATTERNS.some((rx) => rx.test(p))) attrs.push(titleAttr(p));
    }
  }

  base = base
    .replace(/[\[\]\(\)]/g, " ")
    .replace(/\s*[-–—:|]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!base) base = stripDecor(deFancy(String(raw))).replace(/\s+/g, " ").trim();

  const kept = dedupe(attrs).slice(0, 4);
  return kept.length ? `${base} — ${kept.join(" · ")}` : base;
}
