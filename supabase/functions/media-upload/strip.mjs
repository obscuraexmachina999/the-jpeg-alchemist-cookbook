// Removes metadata (EXIF, GPS, XMP, IPTC, comments, text chunks) from JPEG,
// PNG and WebP files without re-encoding them. Pure JavaScript with no
// dependencies, so it runs in the Edge Function (Deno) and in Node tests.
//
// It works by keeping only what is needed to display the image (an allow
// list), never by removing known-bad parts. Anything unrecognised is dropped,
// and a file that doesn't parse cleanly is rejected.

export class StripError extends Error {}
const bad = msg => new StripError(msg);

export const TYPES = {
  jpeg: { mime: "image/jpeg", ext: "jpg" },
  png: { mime: "image/png", ext: "png" },
  webp: { mime: "image/webp", ext: "webp" },
};

const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to));
const startsWith = (b, text) => b.length >= text.length && ascii(b, 0, text.length) === text;
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// Type from the file's own bytes ("magic numbers"), never from its name or header.
export function detect(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)) return "png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "webp";
  return null;
}

// ── JPEG ──────────────────────────────────────────────────────────────────
// Keeps: all non-APPn segments (frame, tables, scans), APP0 "JFIF", APP2
// "ICC_PROFILE" (colour) and APP14 "Adobe" (colour transform).
// Drops: APP1 (EXIF incl. GPS and thumbnails, XMP), APP13 (IPTC/Photoshop),
// other APPn (MPF, maker data), COM comments, and anything after EOI.
function stripJpeg(b) {
  const out = [b.subarray(0, 2)], removed = [];
  let i = 2, sawScan = false, sawEnd = false;
  while (i < b.length) {
    if (b[i] !== 0xff) throw bad("Damaged JPEG (marker expected).");
    while (b[i + 1] === 0xff) i++;                       // fill bytes
    const m = b[i + 1];
    if (m === undefined) throw bad("Damaged JPEG (truncated).");
    if (m === 0xd9) { out.push(b.subarray(i, i + 2)); i += 2; sawEnd = true; break; }   // EOI
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { out.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > b.length) throw bad("Damaged JPEG (truncated).");
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) throw bad("Damaged JPEG (bad segment length).");
    const data = b.subarray(i + 4, i + 2 + len);
    let keep = true;
    if (m >= 0xe0 && m <= 0xef) {
      keep = (m === 0xe0 && startsWith(data, "JFIF\0"))
        || (m === 0xe2 && startsWith(data, "ICC_PROFILE\0"))
        || (m === 0xee && startsWith(data, "Adobe"));
    } else if (m === 0xfe) keep = false;
    if (keep) out.push(b.subarray(i, i + 2 + len));
    else removed.push(m === 0xfe ? "JPEG comment" : `JPEG APP${m - 0xe0}`);
    i += 2 + len;
    if (m === 0xda) {                                     // SOS: entropy-coded data until the next real marker
      sawScan = true;
      let j = i;
      while (j < b.length - 1 && !(b[j] === 0xff && b[j + 1] !== 0x00 && b[j + 1] !== 0xff && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j++;
      if (j >= b.length - 1) throw bad("Damaged JPEG (no end marker).");
      out.push(b.subarray(i, j));
      i = j;
    }
  }
  if (!sawScan || !sawEnd) throw bad("Damaged JPEG (incomplete).");
  if (i < b.length) removed.push("data after end of image");
  return { bytes: concat(out), removed };
}

// ── PNG ───────────────────────────────────────────────────────────────────
// Keeps image, colour, transparency, density and animation chunks. Drops
// eXIf, tEXt, zTXt, iTXt, tIME and anything unknown or after IEND.
const PNG_KEEP = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "bKGD", "pHYs", "acTL", "fcTL", "fdAT"]);
function stripPng(b) {
  const out = [b.subarray(0, 8)], removed = [];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8, first = true, sawEnd = false, sawData = false;
  while (i + 12 <= b.length) {
    const len = view.getUint32(i), type = ascii(b, i + 4, i + 8);
    if (len > 0x7fffffff || i + 12 + len > b.length) throw bad("Damaged PNG (bad chunk length).");
    if (first && type !== "IHDR") throw bad("Damaged PNG (no header).");
    first = false;
    if (PNG_KEEP.has(type)) out.push(b.subarray(i, i + 12 + len));
    else removed.push(`PNG ${type}`);
    if (type === "IDAT") sawData = true;
    i += 12 + len;
    if (type === "IEND") { sawEnd = true; break; }
  }
  if (!sawEnd || !sawData) throw bad("Damaged PNG (incomplete).");
  if (i < b.length) removed.push("data after end of image");
  return { bytes: concat(out), removed };
}

// ── WebP ──────────────────────────────────────────────────────────────────
// Keeps VP8, VP8L, VP8X, ALPH, ANIM, ANMF and ICCP. Drops EXIF, XMP and
// unknown chunks, clears the EXIF and XMP flags in VP8X, and recomputes the
// RIFF size.
const WEBP_KEEP = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP"]);
function stripWebp(b) {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const riff = view.getUint32(4, true);
  if (riff < 4 || riff + 8 > b.length) throw bad("Damaged WebP (bad size).");
  const end = 8 + riff, chunks = [], removed = [];
  let i = 12, sawImage = false;
  while (i + 8 <= end) {
    const type = ascii(b, i, i + 4), size = view.getUint32(i + 4, true);
    if (i + 8 + size > end) throw bad("Damaged WebP (bad chunk size).");
    const next = Math.min(end, i + 8 + size + (size & 1));
    if (WEBP_KEEP.has(type)) {
      const chunk = b.slice(i, next);
      if (type === "VP8X") { if (size < 10) throw bad("Damaged WebP (bad header)."); chunk[8] &= ~0x0c; }  // clear EXIF (0x08) and XMP (0x04) flags
      if (type === "VP8 " || type === "VP8L" || type === "ANMF") sawImage = true;
      chunks.push(chunk);
    } else removed.push(`WebP ${type.trim()}`);
    i = next;
  }
  if (!sawImage) throw bad("Damaged WebP (no image data).");
  if (end < b.length) removed.push("data after end of image");
  const body = concat(chunks);
  const head = new Uint8Array(12);
  head.set([82, 73, 70, 70]); new DataView(head.buffer).setUint32(4, 4 + body.length, true); head.set([87, 69, 66, 80], 8);
  return { bytes: concat([head, body]), removed };
}

// Returns { type, mime, ext, bytes, removed }. Throws StripError for files
// that aren't a supported, well-formed image.
export function strip(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  const type = detect(b);
  if (!type) throw bad("Only JPEG, PNG or WebP images can be uploaded.");
  const { bytes, removed } = type === "jpeg" ? stripJpeg(b) : type === "png" ? stripPng(b) : stripWebp(b);
  return { type, ...TYPES[type], bytes, removed };
}
