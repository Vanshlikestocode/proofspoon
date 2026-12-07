import type { WrappedPdfiumModule } from "@embedpdf/pdfium";
import type { Box, Char, RawPage } from "./types";

const MM = 25.4 / 72;
export const LIMITS = { bytes: 40 * 1024 * 1024, pages: 12, chars: 60_000, objects: 60_000, pageMm: 3000, pixels: 60_000_000 };

export class PdfProblem extends Error {}

export interface Picture { width: number; height: number; rgba: Uint8ClampedArray }
export interface ReadResult { pages: RawPage[]; pictures: Picture[] }

/** Reads a PDF into characters, shapes and page pictures. Throws PdfProblem with a message fit for the user. */
export function readPdf(m: WrappedPdfiumModule, bytes: Uint8Array, pictureDpi = 300): ReadResult {
  if (bytes.length === 0) throw new PdfProblem("That file is empty.");
  if (bytes.length > LIMITS.bytes) throw new PdfProblem("That file is over 40 MB. Export a smaller PDF and try again.");
  if (!new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-"))
    throw new PdfProblem("That file isn't a PDF. Export the label artwork as a PDF and try again.");

  const { malloc, free } = m.pdfium.wasmExports;
  const heap = () => new DataView(m.pdfium.HEAPU8.buffer);
  const file = malloc(bytes.length);
  const tmp = malloc(128);
  let doc = 0;
  try {
    m.pdfium.HEAPU8.set(bytes, file);
    doc = m.FPDF_LoadMemDocument(file, bytes.length, "");
    if (!doc) {
      throw new PdfProblem(m.FPDF_GetLastError() === 4
        ? "That PDF is locked with a password. Save an unlocked copy and try again."
        : "That PDF is damaged and can't be opened. Export it again from your design software.");
    }
    const count = m.FPDF_GetPageCount(doc);
    if (count < 1) throw new PdfProblem("That PDF has no pages.");
    if (count > LIMITS.pages) throw new PdfProblem(`That PDF has ${count} pages. Check up to ${LIMITS.pages} at a time.`);

    const pages: RawPage[] = [];
    const pictures: Picture[] = [];
    let total = 0;
    for (let i = 0; i < count; i++) {
      const page = m.FPDF_LoadPage(doc, i);
      if (!page) throw new PdfProblem(`Page ${i + 1} of that PDF is damaged and can't be read.`);
      const text = m.FPDFText_LoadPage(page);
      try {
        const r = readPage(page, text);
        total += r.raw.chars.length;
        if (total > LIMITS.chars) throw new PdfProblem("That PDF has far more text than a label. Export just the label artwork.");
        hideUnseen(r.raw, r.picture);
        pages.push(r.raw);
        pictures.push(r.picture);
      } finally {
        if (text) m.FPDFText_ClosePage(text);
        m.FPDF_ClosePage(page);
      }
    }
    return { pages, pictures };
  } finally {
    if (doc) m.FPDF_CloseDocument(doc);
    free(file);
    free(tmp);
  }

  function f64(k: number) { return heap().getFloat64(tmp + k * 8, true); }
  function f32(k: number) { return heap().getFloat32(tmp + k * 4, true); }
  function u32(k: number) { return heap().getUint32(tmp + k * 4, true); }

  function readPage(page: number, text: number): { raw: RawPage; picture: Picture } {
    const wPt = m.FPDF_GetPageWidthF(page), hPt = m.FPDF_GetPageHeightF(page);
    const width = wPt * MM, height = hPt * MM;
    if (!(width > 1 && height > 1)) throw new PdfProblem("A page in that PDF has no size.");
    if (width > LIMITS.pageMm || height > LIMITS.pageMm) throw new PdfProblem("A page in that PDF is over 3 metres wide. Export the label at its real print size.");

    // FPDF_PageToDevice accounts for the crop box and page rotation. Device units are 1/1000 pt.
    const K = 1000, dw = Math.round(wPt * K), dh = Math.round(hPt * K);
    const pt = (x: number, y: number): [number, number] => {
      m.FPDF_PageToDevice(page, 0, 0, dw, dh, 0, x, y, tmp, tmp + 4);
      return [(heap().getInt32(tmp, true) / K) * MM, (heap().getInt32(tmp + 4, true) / K) * MM];
    };
    const toBox = (l: number, b: number, r: number, t: number): Box => {
      const [x1, y1] = pt(l, b), [x2, y2] = pt(r, t);
      return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
    };
    const turn = m.FPDFPage_GetRotation(page) * 90;

    const chars: (Char | null)[] = [];
    let badUnicode = 0, oddAngle = 0;
    const hidden: string[] = [];
    const n = text ? Math.max(0, m.FPDFText_CountChars(text)) : 0;
    if (n > LIMITS.chars) throw new PdfProblem("That PDF has far more text than a label. Export just the label artwork.");
    const fonts = new Map<number, { font: string; weight: number; italic: boolean; stroke: boolean; invisible: boolean }>();
    for (let j = 0; j < n; j++) {
      // PDFium reports a line-end hyphen as code 2.
      const code = m.FPDFText_IsHyphen(text, j) === 1 ? 0x2d : m.FPDFText_GetUnicode(text, j);
      const s = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
      if (m.FPDFText_HasUnicodeMapError(text, j) === 1 || code === 0 || code === 0xfffd || (code >= 0xe000 && code <= 0xf8ff)) { badUnicode++; chars.push(null); continue; }
      // PDFium invents spaces from its own guess at letter gaps, often wrongly. layout.ts measures gaps instead.
      if (m.FPDFText_IsGenerated(text, j) === 1) continue;
      if (!s.trim()) { chars.push(null); continue; }
      if (code === 0xad || (code >= 0x200b && code <= 0x200f) || code === 0xfeff) continue;

      if (!m.FPDFText_GetCharBox(text, j, tmp, tmp + 8, tmp + 16, tmp + 24)) continue;
      const box = toBox(f64(0), f64(2), f64(1), f64(3));
      m.FPDFText_GetCharOrigin(text, j, tmp, tmp + 8);
      const [ox, oy] = pt(f64(0), f64(1));
      // PDFium gives clockwise angles, and page rotation is clockwise too; ours run anticlockwise.
      const deg = (((-(m.FPDFText_GetCharAngle(text, j) * 180) / Math.PI - turn) % 360) + 720) % 360;
      const near = Math.round(deg / 90) * 90;
      if (Math.abs(deg - near) > 4) { oddAngle++; continue; }
      const angle = near % 360;

      let size = m.FPDFText_GetFontSize(text, j);
      if (m.FPDFText_GetMatrix(text, j, tmp)) size *= Math.hypot(f32(2), f32(3)) || 1;
      size *= MM;

      const obj = m.FPDFText_GetTextObject(text, j);
      let f = fonts.get(obj);
      if (!f) {
        m.FPDFText_GetFontInfo(text, j, tmp + 4, 120, tmp);
        const flags = u32(0);
        const font = m.pdfium.UTF8ToString(tmp + 4).replace(/^[A-Z]{6}\+/, "");
        const mode = obj ? m.FPDFTextObj_GetTextRenderMode(obj) : 0;
        f = { font, weight: m.FPDFText_GetFontWeight(text, j), italic: (flags & 64) !== 0, stroke: mode === 1 || mode === 2, invisible: mode === 3 || mode === 7 };
        fonts.set(obj, f);
      }
      const along = (b: Box): [number, number] => angle === 0 ? [b.x, b.x + b.w] : angle === 90 ? [-(b.y + b.h), -b.y] : angle === 180 ? [-(b.x + b.w), -b.x] : [b.y, b.y + b.h];
      let [a, aEnd] = along(box);
      if (m.FPDFText_GetLooseCharBox(text, j, tmp)) [a, aEnd] = along(toBox(f32(0), f32(3), f32(2), f32(1)));
      const bold = /bold|black|heavy|semibd|demi/i.test(f.font);
      let color: [number, number, number] = [0, 0, 0], alpha = 255;
      if (m.FPDFText_GetFillColor(text, j, tmp, tmp + 4, tmp + 8, tmp + 12)) { color = [u32(0), u32(1), u32(2)]; alpha = u32(3); }
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      if (f.invisible || alpha < 20 || cx < 0 || cy < 0 || cx > width || cy > height) { hidden.push(s); chars.push(null); continue; }

      const [u, uEnd, vTop, vBase] =
        angle === 0 ? [box.x, box.x + box.w, box.y, oy]
        : angle === 90 ? [-(box.y + box.h), -box.y, box.x, ox]
        : angle === 180 ? [-(box.x + box.w), -box.x, -(box.y + box.h), -oy]
        : [box.y, box.y + box.h, -(box.x + box.w), -ox];
      for (const c of s.normalize("NFKC"))
        chars.push({ c, box, a, aEnd, u, uEnd, vTop, vBase, size, font: f.font, weight: Math.max(f.weight, bold ? 700 : 0), italic: f.italic || /ital|obli/i.test(f.font), color, stroke: f.stroke, angle });
    }

    const images: Box[] = [];
    const shapes: RawPage["shapes"] = [];
    let seen = 0;
    const walk = (get: (k: number) => number, size: number, depth: number, place: ((b: Box) => Box) | null) => {
      for (let k = 0; k < size; k++) {
        if (++seen > LIMITS.objects) return;
        const o = get(k);
        if (!o) continue;
        const type = m.FPDFPageObj_GetType(o);
        if (type === 5 && depth < 6) {
          // Boxes inside a form are in the form's own space; only its outer box is placed reliably.
          let outer: Box | null = null;
          if (m.FPDFPageObj_GetBounds(o, tmp, tmp + 4, tmp + 8, tmp + 12)) outer = toBox(f32(0), f32(1), f32(2), f32(3));
          const inner = place && outer ? place(outer) : outer;
          walk((q) => m.FPDFFormObj_GetObject(o, q), m.FPDFFormObj_CountObjects(o), depth + 1, () => inner ?? { x: 0, y: 0, w: width, h: height });
          continue;
        }
        if (type !== 2 && type !== 3 && type !== 4) continue;
        if (!m.FPDFPageObj_GetBounds(o, tmp, tmp + 4, tmp + 8, tmp + 12)) continue;
        let box = toBox(f32(0), f32(1), f32(2), f32(3));
        if (place) box = place(box);
        if (type === 3 || type === 4) { images.push(box); continue; }
        const segments = m.FPDFPath_CountSegments(o);
        let curved = false;
        for (let q = 0; q < Math.min(segments, 400) && !curved; q++) curved = m.FPDFPathSegment_GetType(m.FPDFPath_GetPathSegment(o, q)) === 1;
        let fill: [number, number, number] | null = null, stroked = false;
        if (m.FPDFPath_GetDrawMode(o, tmp, tmp + 4)) {
          stroked = u32(1) !== 0;
          if (u32(0) && m.FPDFPageObj_GetFillColor(o, tmp, tmp + 4, tmp + 8, tmp + 12) && u32(3) > 20) fill = [u32(0), u32(1), u32(2)];
        }
        shapes.push({ box, segments, curved, fill, stroked });
      }
    };
    walk((k) => m.FPDFPage_GetObject(page, k), m.FPDFPage_CountObjects(page), 0, null);

    // Cap the picture so a poster-sized page can't exhaust memory.
    const scale = Math.min(pictureDpi / 72, 4200 / Math.max(wPt, hPt), Math.sqrt(LIMITS.pixels / m.FPDF_GetPageCount(doc) / (wPt * hPt)));
    const pw = Math.max(1, Math.round(wPt * scale)), ph = Math.max(1, Math.round(hPt * scale));
    const bmp = m.FPDFBitmap_Create(pw, ph, 0);
    if (!bmp) throw new PdfProblem("That page is too large to draw.");
    let rgba: Uint8ClampedArray;
    try {
      m.FPDFBitmap_FillRect(bmp, 0, 0, pw, ph, 0xffffffff);
      m.FPDF_RenderPageBitmap(bmp, page, 0, 0, pw, ph, 0, 0x01 | 0x10); // draw annotations; RGBA byte order
      const at = m.FPDFBitmap_GetBuffer(bmp), stride = m.FPDFBitmap_GetStride(bmp);
      rgba = new Uint8ClampedArray(pw * ph * 4);
      for (let y = 0; y < ph; y++) rgba.set(m.pdfium.HEAPU8.subarray(at + y * stride, at + y * stride + pw * 4), y * pw * 4);
      for (let k = 3; k < rgba.length; k += 4) rgba[k] = 255;
    } finally { m.FPDFBitmap_Destroy(bmp); }

    return {
      raw: { width, height, chars, images, shapes, annotations: m.FPDFPage_GetAnnotCount(page), hidden, badUnicode, oddAngle },
      picture: { width: pw, height: ph, rgba },
    };
  }
}

/** Drops words that leave no mark on the drawn page: covered, or the same colour as what's behind them. */
function hideUnseen(raw: RawPage, pic: Picture) {
  const s = pic.width / raw.width;
  const unseen = raw.chars.map((ch) => {
    if (!ch) return false;
    const x0 = Math.max(0, Math.floor(ch.box.x * s) - 1), x1 = Math.min(pic.width - 1, Math.ceil((ch.box.x + ch.box.w) * s) + 1);
    const y0 = Math.max(0, Math.floor(ch.box.y * s) - 1), y1 = Math.min(pic.height - 1, Math.ceil((ch.box.y + ch.box.h) * s) + 1);
    const lo = [255, 255, 255], hi = [0, 0, 0];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let k = 0; k < 3; k++) {
      const v = pic.rgba[(y * pic.width + x) * 4 + k];
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
    return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 24;
  });
  // Judge word by word: one odd letter box (a ligature, say) mustn't knock a hole in a visible word.
  for (let i = 0; i < raw.chars.length; ) {
    let j = i;
    const next = (a: Char, b: Char) => a.angle === b.angle && Math.abs(a.vBase - b.vBase) < 0.35 * a.size && Math.abs(b.a - a.aEnd) < 0.15 * a.size;
    while (j < raw.chars.length && raw.chars[j] && (j === i || next(raw.chars[j - 1]!, raw.chars[j]!))) j++;
    if (j > i && unseen.slice(i, j).filter(Boolean).length > 0.6 * (j - i)) for (let k = i; k < j; k++) {
      raw.hidden.push(raw.chars[k]!.c);
      raw.hiddenBox ??= raw.chars[k]!.box;
      raw.chars[k] = null;
    }
    i = j === i || !raw.chars[j] ? j + 1 : j;
  }
}
