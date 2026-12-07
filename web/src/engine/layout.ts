import type { Box, Char, Label, Line, OcrWord, RawPage, Word } from "./types";

export const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function wordsOf(page: RawPage, p: number): Word[] {
  const out: Word[] = [];
  let cur: Char[] = [];
  const flush = () => {
    if (!cur.length) return;
    const size = median(cur.map((c) => c.size));
    out.push({ text: cur.map((c) => c.c).join(""), chars: cur, page: p, box: union(cur.map((c) => c.box)), u: cur[0].u, uEnd: cur[cur.length - 1].uEnd, vBase: median(cur.map((c) => c.vBase)), size, angle: cur[0].angle, ocr: false });
    cur = [];
  };
  // PDFium marks spaces, even ones a file leaves out, so only a column-sized gap splits a word here.
  for (const ch of page.chars) {
    if (!ch) { flush(); continue; }
    const last = cur[cur.length - 1];
    if (last && (last.angle !== ch.angle || Math.abs(last.vBase - ch.vBase) > 0.35 * Math.max(last.size, ch.size) || ch.u - last.uEnd > 0.6 * ch.size || ch.u < last.u - 0.3 * ch.size)) flush();
    cur.push(ch);
  }
  flush();
  return out;
}

export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/** Joins words that sit on one baseline with no column-sized gap between them. */
function linesOf(words: Word[]): Line[] {
  const out: Line[] = [];
  const groups = new Map<string, Word[]>();
  for (const w of words) { const k = `${w.page}/${w.angle}`; groups.set(k, [...(groups.get(k) ?? []), w]); }
  for (const g of groups.values()) {
    const rows: Word[][] = [];
    for (const w of [...g].sort((a, b) => a.vBase - b.vBase)) {
      const row = rows.find((r) => Math.abs(r[0].vBase - w.vBase) < 0.3 * Math.min(r[0].size, w.size));
      if (row) row.push(w); else rows.push([w]);
    }
    for (const row of rows) {
      row.sort((a, b) => a.u - b.u);
      let cur: Word[] = [];
      const flush = () => {
        if (!cur.length) return;
        out.push({ text: cur.map((w) => w.text).join(" "), words: cur, page: cur[0].page, box: union(cur.map((w) => w.box)), u: cur[0].u, uEnd: cur[cur.length - 1].uEnd, vBase: median(cur.map((w) => w.vBase)), size: median(cur.map((w) => w.size)), angle: cur[0].angle, ocr: cur.some((w) => w.ocr) });
        cur = [];
      };
      for (const w of row) {
        const last = cur[cur.length - 1];
        if (last && w.u - last.uEnd > 1.1 * Math.max(last.size, w.size)) flush();
        // A bracket or comma set in its own font is still part of the word it touches.
        if (cur.length && w.u - cur[cur.length - 1].uEnd < 0.08 * w.size) {
          const l = cur.pop()!;
          cur.push({ ...l, text: l.text + w.text, chars: [...l.chars, ...w.chars], box: union([l.box, w.box]), uEnd: w.uEnd, ocr: l.ocr || w.ocr });
        } else cur.push(w);
      }
      flush();
    }
  }
  return out.sort((a, b) => a.page - b.page || a.angle - b.angle || a.vBase - b.vBase || a.u - b.u);
}

/** Could this page hold words that aren't live text? */
export function needsOcr(page: RawPage): string {
  const area = page.width * page.height;
  const img = page.images.some((b) => b.w * b.h > 0.004 * area && b.w > 3 && b.h > 1);
  if (img) return "pictures";
  // Single outlined letters are small and have several segments; whole outlined paragraphs are one shape with hundreds.
  const letters = page.shapes.filter((s) => s.segments >= 4 && s.box.h < 12 && s.box.h > 0.4 && s.box.w < 14 && (s.curved || s.segments > 8)).length;
  const dense = page.shapes.some((s) => s.segments > 120);
  if (letters >= 8 || dense) return "shapes that could be outlined words";
  if (page.annotations > 0) return "notes or form fields";
  if (page.badUnicode > 0) return "letters whose code isn't in the file";
  if (page.oddAngle > 0) return "text set at an angle";
  return "";
}

export function buildLabel(pages: RawPage[], ocr: OcrWord[] | null): Label {
  const words = pages.flatMap((p, i) => wordsOf(p, i));
  const reasons = [...new Set(pages.map(needsOcr).filter(Boolean))];
  let added = 0;
  for (const o of ocr ?? []) {
    if (o.confidence < 55 || !/[\p{L}\d]/u.test(o.text)) continue;
    if (words.some((w) => !w.ocr && w.page === o.page && overlaps(w.box, o.box))) continue;
    // Not on a picture, shape or note: OCR is re-reading live text it misplaced.
    added++;
    const { box } = o, size = box.h * 1.3;
    const chars: Char[] = [...o.text].map((c, k, a) => ({ c, box, u: box.x + (box.w * k) / a.length, uEnd: box.x + (box.w * (k + 1)) / a.length, vTop: box.y, vBase: box.y + box.h, size, font: "ocr", weight: 400, italic: false, color: [0, 0, 0], stroke: false, angle: 0 }));
    words.push({ text: o.text, chars, page: o.page, box, u: box.x, uEnd: box.x + box.w, vBase: box.y + box.h, size, angle: 0, ocr: true });
  }
  return { pages, lines: linesOf(words), unread: { needed: reasons.length > 0, ran: ocr !== null, words: added, reason: reasons.join(" and ") } };
}

/** A run of text with each letter still tied to the artwork. Text and chars have equal length; gaps are null. */
export interface Flow { text: string; chars: (Char | null)[]; lines: Line[]; page: number; ocr: boolean }

export function flowOf(lines: Line[]): Flow {
  let text = "";
  const chars: (Char | null)[] = [];
  lines.forEach((l, li) => {
    if (li) {
      // "hazel-" / "nuts": mend words broken across lines.
      if (/\p{Ll}-$/u.test(text) && /^\p{Ll}/u.test(l.text)) { text = text.slice(0, -1); chars.pop(); }
      else { text += " "; chars.push(null); }
    }
    l.words.forEach((w, wi) => {
      if (wi) { text += " "; chars.push(null); }
      for (const c of w.chars) {
        const t = c.c.normalize("NFD").replace(/\p{M}/gu, "").replace(/[‘’]/g, "'").replace(/[‐-‒]/g, "-");
        for (const one of t) { text += one; chars.push(c); }
      }
    });
  });
  return { text, chars, lines, page: lines[0]?.page ?? 0, ocr: lines.some((l) => l.ocr) };
}

export function boxOf(flow: Flow, from: number, to: number): Box | undefined {
  const cs = flow.chars.slice(from, to).filter((c): c is Char => !!c);
  return cs.length ? union(cs.map((c) => c.box)) : undefined;
}

/** Page (index) of a span, since a flow can in principle cross pages. */
export function pageOf(flow: Flow): number { return flow.page; }

const STOP = /^(allerg|for allerg|nutrition|typical (values|nutrition)|average values|energy\b|per 100|storage|store\b|keep\b|best before|use by|bbe\b|net\b|weight\b|may (also )?contain|contains:|suitable for|not suitable|produced|made (by|in|for|with love)|manufactured|packed|packaged|handmade|hand made|prepared by|distributed|serving|serves|directions|to serve|how to|cooking|refrigerat|once opened|after opening|consume|www\.|produce of|product of|country of origin|lot\b|batch|recycle|barcode|℗|e?\s?\d+\s?(g|kg|ml|l)\s*e?$|gluten.free|vegan\b|vegetarian)/i;
const STOP_MID = /[.;]\s*(?=(allerg|for allerg|may (also )?contain|contains:|store\b|storage|keep\b|suitable for|not suitable|produced|made in|manufactured|packed|best before|use by|nutrition|once opened)\b)/i;

/** Finds ingredients lists: the heading, then the lines that follow it in the same column. */
export function ingredientLists(label: Label): Flow[] {
  const lists: Flow[] = [];
  const used = new Set<Line>();
  for (const head of label.lines) {
    if (used.has(head)) continue;
    const at = head.text.search(/\bingredients?\b/i);
    if (at < 0 || /\b(see|in|of|our|the|finest|quality|local|natural|allergenic|with|from|these|using|best|all)\s+(the\s+)?(\w+\s+)?ingredients?\b/i.test(head.text) && !/ingredients?\s*:/i.test(head.text)) continue;
    const alone = /^\W*(\w+\s+){0,3}ingredients?\W*$/i.test(head.text);
    if (!alone && at > 25) continue;
    const taken: Line[] = [head];
    let left = head.box && head.u, right = head.uEnd, last = head;
    const below = label.lines.filter((l) => l.page === head.page && l.angle === head.angle && l.vBase > head.vBase + 0.3 * head.size).sort((a, b) => a.vBase - b.vBase || a.u - b.u);
    for (const l of below) {
      const gap = l.vBase - last.vBase;
      if (l !== last && Math.abs(gap) < 0.3 * last.size) {
        // Same row: a wide gap split it. Take it only if it is inside the column already seen.
        if (l.u >= left - 0.5 && l.uEnd <= right + 0.5 && taken.length > 2 && !STOP.test(l.text)) { taken.push(l); }
        continue;
      }
      if (gap > (taken.length === 1 ? 3 : 2.3) * Math.max(last.size, l.size)) { if (Math.min(l.uEnd, right) - Math.max(l.u, left) > 0) break; else continue; }
      const over = Math.min(l.uEnd, right) - Math.max(l.u, left);
      if (over < 0.3 * Math.min(l.uEnd - l.u, right - left)) continue;
      if (STOP.test(l.text)) break;
      if (taken.length > 1 && (l.size > 1.5 * last.size || l.size < 0.62 * last.size)) break;
      taken.push(l); last = l;
      left = Math.min(left, l.u); right = Math.max(right, l.uEnd);
    }
    let flow = flowOf(taken);
    const start = flow.text.search(/\bingredients?\b/i);
    const skip = flow.text.slice(start).match(/^ingredients?\s*[:.\-–]?\s*/i)![0].length + start;
    const stop = flow.text.slice(skip).search(STOP_MID);
    const end = stop >= 0 ? skip + stop + 1 : flow.text.length;
    flow = { ...flow, text: flow.text.slice(skip, end), chars: flow.chars.slice(skip, end) };
    taken.forEach((l) => used.add(l));
    if (flow.text.trim().length > 2) lists.push(flow);
  }
  return lists;
}

/** Height of the lowercase letters in a line, in mm. null when it can't be measured. */
export function xHeight(line: Line, ratios: Map<string, number>): number | null {
  if (line.ocr) return null;
  const cs = line.words.flatMap((w) => w.chars);
  const h = (set: string) => cs.filter((c) => set.includes(c.c)).map((c) => c.vBase - c.vTop);
  for (const set of ["xzvw", "ur", "nmpqy", "aeosc"]) { const v = h(set); if (v.length) return median(v); }
  const est = cs.map((c) => ratios.get(c.font)).map((r, i) => (r ? r * cs[i].size : 0)).filter(Boolean);
  return est.length ? median(est) : null;
}

/** x-height as a share of type size, per font, so all-capitals lines can be judged too. */
export function fontRatios(label: Label): Map<string, number> {
  const seen = new Map<string, number[]>();
  for (const l of label.lines) for (const w of l.words) if (!w.ocr) for (const c of w.chars)
    if ("xzvwurn".includes(c.c) && c.size > 0) seen.set(c.font, [...(seen.get(c.font) ?? []), (c.vBase - c.vTop) / c.size]);
  return new Map([...seen].map(([k, v]) => [k, median(v)]));
}
