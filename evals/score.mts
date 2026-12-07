// Scores the checker against a set of labels with known faults.
//   cd web && npx tsx ../evals/score.mts tuning|heldout [-v]
// Rules fixed before the held-out set was first scored:
//   caught     a "problem" under the fault's own check id (or one its author listed in alsoAccept); allergen and QUID faults must also name the right word
//   couldn't   no such problem, but a "couldn't check" that points at it
//   silent     neither. This is the miss that matters.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { loadPdfium } from "../web/src/engine/pdfium-node";
import { readPdf, type Picture } from "../web/src/engine/reader";
import { needsOcr } from "../web/src/engine/layout";
import { analyse } from "../web/src/engine/analyse";
import type { Finding, OcrWord } from "../web/src/engine/types";

const set = process.argv[2], verbose = process.argv.includes("-v");
const here = new URL(".", import.meta.url).pathname, r = createRequire(here + "../web/package.json");
interface Fault { check: string; target: string; note?: string; alsoAccept?: string[] }
const truth: { id: string; pdf: string; pack: object; faults: Fault[] }[] = JSON.parse(readFileSync(`${here}${set}/truth.json`, "utf8"));
const m = await loadPdfium();
const { createWorker } = r("tesseract.js");
const worker = await createWorker("eng", 1, { langPath: here + "../web/node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none" });

async function ocr(pic: Picture, page: number, widthMm: number): Promise<OcrWord[]> {
  const head = Buffer.from(`P6\n${pic.width} ${pic.height}\n255\n`), body = Buffer.alloc(pic.width * pic.height * 3);
  for (let i = 0; i < pic.width * pic.height; i++) { body[i * 3] = pic.rgba[i * 4]; body[i * 3 + 1] = pic.rgba[i * 4 + 1]; body[i * 3 + 2] = pic.rgba[i * 4 + 2]; }
  const { data } = await worker.recognize(Buffer.concat([head, body]), {}, { blocks: true });
  const k = widthMm / pic.width, out: OcrWord[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) out.push({ text: w.text, confidence: w.confidence, page, box: { x: w.bbox.x0 * k, y: w.bbox.y0 * k, w: (w.bbox.x1 - w.bbox.x0) * k, h: (w.bbox.y1 - w.bbox.y0) * k } });
  return out;
}

const norm = (s = "") => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/-/g, "").replace(/[^a-z0-9%]+/g, " ").trim();
const stems = (s: string) => s.replace(/ies$|y$|s$/, "");
const NAMED = /^(allergen-(emphasis|reference|missing)|quid)$/;
const points = (f: Finding, x: Fault) => {
  if (!(f.check === x.check || x.alsoAccept?.includes(f.check) || (f.check === "allergen-unknown" && NAMED.test(x.check) && x.check.startsWith("allergen-") && f.status === "unknown"))) return false;
  if (!NAMED.test(x.check) || !norm(x.target)) return true;
  if (f.check === "allergen-emphasis" && /don't stand out/.test(f.title)) return true;
  const t = norm(x.target), g = norm(f.target);
  return (g.length > 2 && (t.includes(g) || g.includes(t))) || stems(t) === stems(g) || t.split(" ").some((w) => w.length > 3 && g.split(" ").some((y) => y.replace(/ies$|y$|s$/, "") === w.replace(/ies$|y$|s$/, "")));
};

const by: Record<string, { n: number; caught: number; couldnt: number; silent: number }> = {};
const silent: string[] = [], alarms: string[] = [];
let clean = 0, cleanAlarmed = 0;
const alarmBy: Record<string, number> = {};
for (const L of truth) {
  const { pages, pictures } = readPdf(m, readFileSync(`${here}${set}/${L.pdf}`));
  let words: OcrWord[] | null = [];
  for (let i = 0; i < pages.length; i++) if (needsOcr(pages[i])) words.push(...(await ocr(pictures[i], i, pages[i].width)));
  const rep = analyse(pages, words, L.pack);
  for (const x of L.faults) {
    const s = (by[x.check] ??= { n: 0, caught: 0, couldnt: 0, silent: 0 });
    s.n++;
    const hit = rep.findings.filter((f) => points(f, x));
    if (hit.some((f) => f.status === "problem")) s.caught++;
    else if (hit.length) { s.couldnt++; if (verbose) console.log(`couldn't ${L.id} ${x.check} "${x.target}"`); }
    else { s.silent++; silent.push(`${L.id} ${x.check} "${x.target}" ${x.note ?? ""}`); }
  }
  const extra = rep.findings.filter((f) => f.status === "problem" && !L.faults.some((x) => points(f, x)));
  extra.forEach((f) => { alarms.push(`${L.id}${L.faults.length ? "" : " CLEAN"} ${f.check}: ${f.title}`); alarmBy[f.check] = (alarmBy[f.check] ?? 0) + 1; });
  if (!L.faults.length) { clean++; if (extra.length) cleanAlarmed++; }
  if (process.argv.includes("-l")) console.log(L.id, rep.ingredients);
}
await worker.terminate();
console.table(by);
const sum = (k: "n" | "caught" | "couldnt" | "silent", re = /./) => Object.entries(by).filter(([c]) => re.test(c)).reduce((a, [, v]) => a + v[k], 0);
console.log("all faults", sum("n"), "caught", sum("caught"), "couldn't", sum("couldnt"), "silent", sum("silent"));
const al = /^allergen-/;
console.log("allergen faults", sum("n", al), "caught", sum("caught", al), "couldn't", sum("couldnt", al), "silent", sum("silent", al));
console.log(`clean labels with a false alarm: ${cleanAlarmed}/${clean}; false alarms in all: ${alarms.length}`);
if (verbose) { console.log("SILENT\n" + silent.join("\n")); console.log("ALARMS\n" + alarms.join("\n")); }
const save = process.argv.find((a) => a.startsWith("--save="))?.slice(7);
if (save) writeFileSync(save, JSON.stringify({ set, date: new Date().toISOString().slice(0, 10), labels: truth.length, by, clean, cleanAlarmed, falseAlarms: alarms.length, alarmBy }, null, 1));
