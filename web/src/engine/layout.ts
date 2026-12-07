import type { Box, Char, Label, Line, OcrWord, RawPage, Word } from "./types";

export const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function wordsOf(page: RawPage, p: number): Word[] {
  const out: Word[] = [];
  const emit = (cur: Char[]) => {
    const size = median(cur.map((c) => c.size));
    out.push({ text: cur.map((c) => c.c).join(""), chars: cur, page: p, box: union(cur.map((c) => c.box)), u: cur[0].u, uEnd: cur[cur.length - 1].uEnd, vBase: median(cur.map((c) => c.vBase)), size, angle: cur[0].angle, ocr: false });
  };
  // First into unbroken runs on one baseline, then split each run where a gap is wide for that run, so spaced-out capitals stay whole.
  let run: Char[] = [];
  const flush = () => {
    if (!run.length) return;
    const gap = (k: number) => (run[k].a - run[k - 1].aEnd) / run[k].size;
    const usual = run.length > 4 ? Math.max(0, median(run.slice(1).map((_, k) => gap(k + 1)))) : 0;
    let cur = [run[0]];
    for (let k = 1; k < run.length; k++) {
      if (gap(k) > usual + 0.15) { emit(cur); cur = []; }
      cur.push(run[k]);
    }
    emit(cur);
    run = [];
  };
  for (const ch of page.chars) {
    if (!ch) { flush(); continue; }
    const last = run[run.length - 1];
    if (last && (last.angle !== ch.angle || Math.abs(last.vBase - ch.vBase) > 0.35 * Math.max(last.size, ch.size) || ch.a - last.aEnd > 2 * ch.size || ch.a < last.a - 0.3 * ch.size)) flush();
    run.push(ch);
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
      const late: Word[] = [];
      row.sort((a, b) => a.u - b.u);
      let cur: Word[] = [];
      const flush = () => {
        if (!cur.length) return;
        out.push({ text: cur.map((w) => w.text).join(" "), words: cur, page: cur[0].page, box: union(cur.map((w) => w.box)), u: cur[0].u, uEnd: cur[cur.length - 1].uEnd, vBase: median(cur.map((w) => w.vBase)), size: median(cur.map((w) => w.size)), angle: cur[0].angle, ocr: cur.some((w) => w.ocr) });
        cur = [];
      };
      for (const w of row) {
        const last = cur[cur.length - 1];
        // Two pieces of text printed over each other: keep them apart.
        if (last && last.uEnd - w.u > 0.5 * w.size && w.uEnd > w.u) { late.push(w); continue; }
        if (last && w.u - last.uEnd > 1.1 * Math.min(last.size, w.size)) flush();
        // A bracket or comma set in its own font is still part of the word it touches.
        if (cur.length && w.chars[0].a - cur[cur.length - 1].chars.at(-1)!.aEnd < 0.08 * w.size) {
          const l = cur.pop()!;
          cur.push({ ...l, text: l.text + w.text, chars: [...l.chars, ...w.chars], box: union([l.box, w.box]), uEnd: w.uEnd, ocr: l.ocr || w.ocr });
        } else cur.push(w);
      }
      flush();
      if (late.length && late.length < row.length) rows.push(late);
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
    const chars: Char[] = [...o.text].map((c, k, a) => ({ c, box, a: box.x + (box.w * k) / a.length, aEnd: box.x + (box.w * (k + 1)) / a.length, u: box.x + (box.w * k) / a.length, uEnd: box.x + (box.w * (k + 1)) / a.length, vTop: box.y, vBase: box.y + box.h, size, font: "ocr", weight: 400, italic: false, color: [0, 0, 0], stroke: false, angle: 0 }));
    words.push({ text: o.text, chars, page: o.page, box, u: box.x, uEnd: box.x + box.w, vBase: box.y + box.h, size, angle: 0, ocr: true });
  }
  return { pages, lines: linesOf(words), unread: { needed: reasons.length > 0, ran: ocr !== null, words: added, reason: reasons.join(" and ") } };
}

/** A run of text with each letter still tied to the artwork. Text and chars have equal length; gaps are null. */
export interface Flow { text: string; chars: (Char | null)[]; lines: Line[]; page: number; ocr: boolean; headless?: boolean; cut?: boolean }

export function flowOf(lines: Line[], listed = false): Flow {
  let text = "";
  const chars: (Char | null)[] = [];
  lines.forEach((l, li) => {
    if (li) {
      // "hazel-" / "nuts": mend words broken across lines.
      if (/\p{Ll}-$/u.test(text) && /^\p{Ll}/u.test(l.text)) { text = text.slice(0, -1); chars.pop(); }
      else { text += listed ? ", " : " "; chars.push(...(listed ? [null, null] : [null])); }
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

const STOP = /^(allerg|for allerg|nutrition|typical (values|nutrition)|average values|per 100|storage|store\b|keep (refrig|cool|in|out|chilled|frozen)|best before|use by|bbe\b|net\b|may (also )?contain|contains:|suitable for|not suitable|made (by|in|for|with love)|manufactured|prepared by|distributed|directions|to serve|how to|refrigerat|once opened|after opening|consume|www\.|produce of|product of|country of origin|lot\b|recycle|barcode|℗|e?\s?\d+\s?(g|kg|ml|l)\s*e?$)/i;
// These can also start a line of ingredients ("cooking bacon", "gluten-free oats"), so they don't end a list that stopped on a comma.
const MAYBE_STOP = /^(energy\b|keep\b|weight\b|produced|packed|packaged|handmade|hand made|serving|serves|cooking|batch|gluten.free|vegan\b|vegetarian)/i;
const OPEN = /(?:[,;&([/]|\b(?:and|or|with|from|of))\s*$/i;
const stops = (text: string, before = "") => STOP.test(text) || (MAYBE_STOP.test(text) && (!/,\s*$/.test(before) || /^[^,]{0,30}:/.test(text)));
const STOP_MID = /[.;]\s*(?=(allerg|for allerg|may (also )?contain|contains:|store\b|storage|keep\b|suitable for|not suitable|produced|made in|manufactured|packed|best before|use by|nutrition|once opened)\b)/i;

/** Lists split by bullets, bars, slashes or dashes become comma lists of the same length. */
const commas = (t: string) => {
  let s = t.replace(/[•|●▪■◦∙]/g, ",");
  for (const re of [/ \/ /g, / [-–—] /g]) if ((s.match(re) ?? []).length >= 2) s = s.replace(re, " , ");
  return s;
};

/** Finds ingredients lists: the heading, then the lines that follow it in the same column. */
export function ingredientLists(label: Label): Flow[] {
  const lists: Flow[] = [];
  const used = new Set<Line>();
  for (const head of label.lines) {
    if (used.has(head)) continue;
    const at = head.text.search(/\bingredients?\b/i);
    if (at < 0 || /\b(see|in|of|our|the|finest|quality|local|natural|allergenic|with|from|these|using|best|all)\s+(the\s+)?(\w+\s+)?ingredients?\b/i.test(head.text) && !/ingredients?\s*:/i.test(head.text)) continue;
    if (/\bingredients?\s+(in|that|which|shown|highlighted|marked|listed|are|from|with|printed|set|we)\b/i.test(head.text)) continue;
    const alone = /^\W*(\w+\s+){0,3}ingredients?\W*$/i.test(head.text);
    if (!alone && at > (/\bingredients?\s*:/i.test(head.text) ? 60 : 25)) continue;
    const taken: Line[] = [head];
    let left = head.box && head.u, right = head.uEnd, last = head;
    const below = label.lines.filter((l) => l.page === head.page && l.angle === head.angle && l.vBase > head.vBase + 0.3 * head.size).sort((a, b) => Math.round((a.vBase - b.vBase) * 3) || a.u - b.u);
    for (const l of below) {
      const gap = l.vBase - last.vBase;
      if (l !== last && Math.abs(gap) < 0.3 * last.size) {
        // Same row: a wide gap split it. Take it only if it is inside the column already seen.
        if (l.u >= left - 0.5 && l.uEnd <= right + 0.5 && taken.length > 1 && !stops(l.text, taken.at(-1)!.text)) { taken.push(l); }
        continue;
      }
      if (gap > (taken.length === 1 ? 3 : 2.3) * Math.max(last.size, l.size)) { if (Math.min(l.uEnd, right) - Math.max(l.u, left) > 0) break; else continue; }
      const over = Math.min(l.uEnd, right) - Math.max(l.u, left);
      if (over < 0.3 * Math.min(l.uEnd - l.u, right - left)) continue;
      if (stops(l.text, last.text)) break;
      if (taken.length > 1 && (l.size > 1.5 * last.size || l.size < 0.62 * last.size)) break;
      taken.push(l); last = l;
      left = Math.min(left, l.u); right = Math.max(right, l.uEnd);
    }
    // Justified type can leave a wide gap after the heading itself.
    taken.splice(1, 0, ...label.lines.filter((l) => l !== head && l.page === head.page && l.angle === head.angle && Math.abs(l.vBase - head.vBase) < 0.3 * head.size && l.u > head.uEnd && l.uEnd <= right + 0.5 && taken.length > 1).sort((a, b) => a.u - b.u));
    // A list that stops mid-sentence may carry on at the top of the next column.
    for (let col = 0; col < 2 && !/[.]\s*$/.test(taken[taken.length - 1].text); col++) {
      const top = label.lines.filter((l) => !taken.includes(l) && l.page === head.page && l.angle === head.angle && l.u > right && l.u - right < 12 * head.size && Math.abs(l.vBase - head.vBase) < 1.6 * head.size && Math.abs(l.size - last.size) < 0.1 * last.size).sort((a, b) => a.vBase - b.vBase || a.u - b.u)[0];
      if (!top || stops(top.text, taken.at(-1)!.text) || (!/,/.test(top.text) && !OPEN.test(taken.at(-1)!.text))) break;
      let end = top;
      taken.push(top); left = top.u; right = top.uEnd;
      for (const l of label.lines.filter((x) => x.page === top.page && x.angle === top.angle && x.vBase > top.vBase + 0.3 * top.size).sort((a, b) => a.vBase - b.vBase)) {
        if (Math.min(l.uEnd, right) - Math.max(l.u, left) <= 0 || l.u < top.u - 1) continue;
        if (l.vBase - end.vBase > 2.3 * end.size || stops(l.text, end.text)) break;
        taken.push(l); end = l; right = Math.max(right, l.uEnd);
      }
      last = end;
    }
    // One ingredient to a line, with nothing between them.
    const columns = taken.length >= 5 && !/[,;•|●▪]/.test(taken.map((l) => l.text).join("")) && !taken.some((l) => / [/–-] /.test(l.text));
    let flow = flowOf(taken, columns);
    const start = flow.text.search(/\bingredients?\b/i);
    const skip = flow.text.slice(start).match(/^ingredients?\s*[:.\-–]?\s*/i)![0].length + start;
    const stop = flow.text.slice(skip).search(STOP_MID);
    const end = stop >= 0 ? skip + stop + 1 : flow.text.length;
    const body = commas(flow.text.slice(skip, end).replace(/^, /, "  "));
    flow = { ...flow, text: body, chars: flow.chars.slice(skip, end), cut: OPEN.test(body) };
    taken.forEach((l) => used.add(l));
    if (flow.text.trim().length > 2) lists.push(flow);
  }
  if (!lists.length) lists.push(...headless(label));
  return lists;
}

const blocksOf = (lines: Line[]) => {
  const blocks: Line[][] = [];
  for (const l of lines) {
    const b = blocks.find((x) => { const e = x[x.length - 1]; return e.page === l.page && e.angle === l.angle && l.vBase - e.vBase > 0.3 * e.size && l.vBase - e.vBase < 2 * e.size && Math.abs(l.size - e.size) < 0.15 * e.size && Math.min(l.uEnd, e.uEnd) > Math.max(l.u, e.u); });
    if (b && !stops(l.text, b[b.length - 1].text)) b.push(l); else blocks.push([l]);
  }
  return blocks;
};
const count = (t: string) => (t.match(/,/g) ?? []).length;

/** Comma-heavy text with several food words reads like an ingredients list that has lost its heading. */
function headless(label: Label): Flow[] {
  return blocksOf(label.lines).map((b) => flowOf(b)).map((f) => ({ ...f, text: commas(f.text) })).filter((f) => {
    const n = count(f.text);
    return n >= 4 && f.text.length / n < 30 && !/\d\s*k(j|cal)\b|[A-Z]{1,2}\d{1,2}[A-Z]? \d[A-Z]{2}|ingredients in/i.test(f.text) && !stops(f.text);
  }).map((f) => ({ ...f, headless: true, cut: OPEN.test(f.text) }));
}

/** Text outside every list that still reads like ingredients: a second component, a missed column, an odd heading. */
export function strays(label: Label, lists: Flow[]): Flow[] {
  const used = new Set(lists.flatMap((f) => f.lines));
  return blocksOf(label.lines.filter((l) => !used.has(l))).map((b) => flowOf(b)).filter((f) => {
    const start = f.text.split(",")[0];
    if (/may (also )?contain|made in|produced|handles|factory|kitchen|allerg|suitable|free from|see ingredients|\bstore\b|serve|enjoy|perfect|delicious|try /i.test(start) || /\d\s*k(j|cal)\b|[A-Z]{1,2}\d{1,2}[A-Z]? \d[A-Z]{2}/.test(f.text)) return false;
    return count(commas(f.text)) >= (/^[\w\s&'-]{2,45}:/.test(f.text) || /\bingredients?\b/i.test(f.text) ? 1 : 2);
  });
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
