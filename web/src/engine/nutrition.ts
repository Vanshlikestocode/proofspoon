import { flowOf } from "./layout";
import type { Finding, Label, Line } from "./types";
import { union } from "./layout";

type Key = "energy" | "fat" | "saturates" | "mono" | "poly" | "carbohydrate" | "sugars" | "polyols" | "starch" | "fibre" | "protein" | "salt" | "sodium";
const ORDER: Key[] = ["energy", "fat", "saturates", "mono", "poly", "carbohydrate", "sugars", "polyols", "starch", "fibre", "protein", "salt"];
const NAMES: [Key, RegExp][] = [
  ["energy", /^energy|^calories|^kcals?\b|^kj\b/i], ["saturates", /^\W*(?:of which\W*)?saturate[sd]?(?: fat\w*)?/i], ["mono", /^\W*(?:of which\W*)?mono-?\s?unsaturate/i], ["poly", /^\W*(?:of which\W*)?poly-?\s?unsaturate/i],
  ["sugars", /^\W*(?:of which\W*)?sugars?\b/i], ["polyols", /^\W*(?:of which\W*)?polyols/i], ["starch", /^\W*(?:of which\W*)?starch/i], ["fat", /^(?:total )?fats?\b/i], ["carbohydrate", /^(?:total )?carb(?:ohydrate)?s?\b/i],
  ["fibre", /^(?:dietary )?fib(?:re|er)\b/i], ["protein", /^proteins?\b/i], ["salt", /^salt\b/i], ["sodium", /^sodium\b/i],
];
const SAY: Record<Key, string> = { energy: "energy", fat: "fat", saturates: "saturates", mono: "mono-unsaturates", poly: "polyunsaturates", carbohydrate: "carbohydrate", sugars: "sugars", polyols: "polyols", starch: "starch", fibre: "fibre", protein: "protein", salt: "salt", sodium: "sodium" };

interface Row { key: Key; text: string; lines: Line[] }
interface Table { rows: Row[]; lines: Set<Line>; head: string; page: number }

const heading = /\b(nutrition(al)?( information| declaration| facts)?|typical values|average values)\b/i;

function table(label: Label): Table | null {
  const head = label.lines.find((l) => heading.test(l.text) && !/see|visit|www/i.test(l.text)) ?? label.lines.find((l) => /^energy\b/i.test(l.text)) ?? label.lines.find((l) => /per 100\s?(g|ml)/i.test(l.text));
  const energy = label.lines.find((l) => /\benergy\b.*|\bkj\b|\bkcal\b/i.test(l.text) && (!head || (l.page === head.page && l.angle === head.angle)));
  if (!energy && !(head && label.lines.some((l) => l.page === head.page && /^(of which\W*)?(saturates|carbohydrate)/i.test(l.text)))) return null;
  const anchor = head ?? energy!;
  const pool = label.lines.filter((l) => l.page === anchor.page && l.angle === anchor.angle);

  // Run-on form: "Energy 1046kJ/250kcal, Fat 12g, of which saturates 3g, ..."
  const i = pool.indexOf(anchor);
  const runLines = pool.slice(i).filter((l) => l.vBase - anchor.vBase < 12 * anchor.size && l.u < anchor.uEnd + 2 && l.uEnd > anchor.u - 2);
  const run = runLines.map((l) => flowOf([l]).text).join(" ");
  const parts = run.slice(Math.max(0, run.search(/\benergy\b/i))).split(/[,;|]|\.\s/).map((s) => s.trim());
  const inline: Row[] = [];
  for (const p of parts) { const key = NAMES.find(([, re]) => re.test(p))?.[0]; if (key && /\d/.test(p) && !inline.some((r) => r.key === key)) inline.push({ key, text: p, lines: runLines }); else if (inline.length >= 4 && !key) break; }
  if (inline.length >= 4 && runLines.some((l) => (flowOf([l]).text.match(/\d\s?g\b/g) ?? []).length >= 2 && /,/.test(l.text) && NAMES.filter(([, re]) => flowOf([l]).text.split(/[,;|]/).some((s) => re.test(s.trim()))).length >= 2))
    return { rows: inline, lines: new Set(runLines.filter((l) => /\d/.test(l.text) || heading.test(l.text))), head: run.slice(0, Math.max(120, run.search(/\benergy\b/i) + 60)), page: anchor.page };

  const rows: Row[] = [], lines = new Set<Line>(head ? [head] : []);
  let prev: Line | null = null;
  for (const l of pool) {
    if (head && l.vBase < head.vBase - head.size * 1.5) continue;
    const t = flowOf([l]).text.replace(/^[\s\-–•*]+/, "");
    const key = NAMES.find(([, re]) => re.test(t))?.[0];
    if (!key || rows.some((r) => r.key === key)) continue;
    const beside = (slack: number) => pool.filter((o) => o !== l && o.u > l.u && Math.abs(o.vBase - l.vBase) < slack * l.size && o.u - l.uEnd < 110 && /\d|trace|nil|<|negligible/i.test(o.text)).sort((a, b) => a.u - b.u);
    // A label wrapped onto two lines has its value centred between them.
    const same = beside(0.6).length ? beside(0.6) : /\d/.test(t) ? [] : beside(1.1);
    if (!same.length && !/\d/.test(t)) continue;
    // Stay in the table's own column.
    if (prev && (l.vBase - prev.vBase > 6 * l.size || Math.abs(l.u - rows[0].lines[0].u) > 12 * l.size)) continue;
    let text = [t, ...same.map((o) => o.text)].join("  ");
    const used = [l, ...same];
    if (key === "energy") {
      const more = pool.filter((o) => o.vBase > l.vBase + 0.3 * l.size && o.vBase < l.vBase + 2.2 * l.size && /\d\s*k(cal|j)/i.test(o.text) && !NAMES.some(([k, re]) => k !== "energy" && re.test(o.text)));
      text += "  " + more.map((o) => o.text).join("  "); used.push(...more);
    }
    rows.push({ key, text, lines: used });
    used.forEach((u) => lines.add(u));
    prev = l;
  }
  if (rows.length < 3) return null;
  const top = rows[0].lines[0];
  const heads = pool.filter((l) => l.vBase <= top.vBase + 0.3 && top.vBase - l.vBase < 6 * top.size && /\bper\b|100\s?(g|ml)|typical|nutrition|values|serving|portion/i.test(l.text) && Math.abs(l.u - top.u) < 140);
  heads.forEach((h) => lines.add(h));
  return { rows, lines, head: heads.map((h) => h.text).join(" "), page: anchor.page };
}

export const nutritionLines = (label: Label): Set<Line> => table(label)?.lines ?? new Set();

const grams = (t: string) => { const m = t.replace(/^[^\d<]*/, "").match(/(<)?\s*(\d+(?:[.,]\d+)?)\s*(mg|g)?/); return m ? parseFloat(m[2].replace(",", ".")) / (m[3] === "mg" ? 1000 : 1) : null; };

export function nutritionChecks(label: Label): Finding[] {
  const t = table(label);
  if (!t) return [];
  const out: Finding[] = [];
  const row = (k: Key) => t.rows.find((r) => r.key === k);
  const ocr = [...t.lines].some((l) => l.ocr);
  const where = (k?: Key) => ({ page: t.page, box: union((k && row(k) ? row(k)!.lines : [...t.lines]).map((l) => l.box)) });
  const put = (check: Finding["check"], title: string, detail: string, k?: Key, status: Finding["status"] = "problem", rule = "nutrition") => out.push({ check, status: ocr && check !== "nutr-missing-row" ? "unknown" : status, title, detail, rule, target: k ? SAY[k] : undefined, ...where(k) });

  for (const k of ["energy", "fat", "saturates", "carbohydrate", "sugars", "protein", "salt"] as Key[])
    if (!row(k)) {
      if (k === "salt" && row("sodium")) continue;
      put("nutr-missing-row", `The nutrition table has no ${SAY[k]}`, "Energy, fat, saturates, carbohydrate, sugars, protein and salt are all needed.", undefined, ocr ? "unknown" : "problem");
      out[out.length - 1].target = SAY[k];
    }
  if (row("sodium")) put("nutr-units", "The table shows sodium instead of salt", "Give salt, which is sodium times 2.5.", "sodium");

  const seen = t.rows.map((r) => r.key).filter((k) => k !== "sodium");
  for (let i = 1; i < seen.length; i++) if (ORDER.indexOf(seen[i]) < ORDER.indexOf(seen[i - 1])) { put("nutr-order", `${SAY[seen[i]]} should come before ${SAY[seen[i - 1]]}`.replace(/^./, (c) => c.toUpperCase()), "The order is energy, fat, saturates, carbohydrate, sugars, fibre, protein, salt.", seen[i]); break; }

  const all = label.lines.filter((l) => l.page === t.page).map((l) => l.text).join(" ");
  if (!/100\s?(g|ml)\b/i.test(t.head + " " + [...t.lines].map((l) => l.text).join(" "))) put("nutr-units", "The table isn't per 100 g or 100 ml", /100\s?(g|ml)\b/i.test(all) ? "“Per 100 g” appears elsewhere, but not on the table." : "Values must be given per 100 g or 100 ml. Per portion may be added.");
  const e = row("energy");
  const eText = e ? e.text + " " + t.head : "";
  if (e) {
    if (!/kj/i.test(eText)) put("nutr-units", "Energy isn't given in kJ", "Show energy in kJ and kcal.", "energy");
    if (!/kcal/i.test(eText)) put("nutr-units", /calorie/i.test(eText) ? "“Calories” should be kcal" : "Energy isn't given in kcal", "Show energy in kJ and kcal.", "energy");
  }
  for (const k of ["fat", "saturates", "carbohydrate", "sugars", "protein", "salt"] as Key[]) { const r = row(k); if (r && !/\d\s*m?g\b/i.test(r.text) && !/\(g\)|\bg\b/i.test(r.text + t.head)) put("nutr-units", `${SAY[k]} has no unit`.replace(/^./, (c) => c.toUpperCase()), "Show grams.", k, "unknown"); }

  const num = (re: RegExp) => { const m = e?.text.replace(/(\d)[, ](\d{3})\b/g, "$1$2").match(re); return m ? parseFloat((m[1] ?? m[2]).replace(",", ".")) : null; };
  const kj = num(/(\d+(?:\.\d+)?)\s*kj|kj\)?\W*(\d+(?:\.\d+)?)/i), kcal = num(/(\d+(?:\.\d+)?)\s*kcal|kcal\)?\W*(\d+(?:\.\d+)?)/i);
  const v = Object.fromEntries(t.rows.map((r) => [r.key, grams(r.text.replace(/^\D*?(?=[<\d])/, ""))])) as Partial<Record<Key, number | null>>;
  if (kj && kcal && Math.abs(kj / kcal - 4.184) > 0.15 && Math.abs(kj - kcal * 4.184) > 8) put("nutr-arith", `${kj} kJ and ${kcal} kcal don't agree`, `${kcal} kcal is about ${Math.round(kcal * 4.184)} kJ.`, "energy", "problem", "energy");
  if (v.fat != null && v.saturates != null && v.saturates > v.fat + 0.05) put("nutr-arith", "Saturates are higher than fat", `Saturates ${v.saturates} g can't be more than total fat ${v.fat} g.`, "saturates", "problem", "energy");
  if (v.carbohydrate != null && v.sugars != null && v.sugars > v.carbohydrate + 0.05) put("nutr-arith", "Sugars are higher than carbohydrate", `Sugars ${v.sugars} g can't be more than carbohydrate ${v.carbohydrate} g.`, "sugars", "problem", "energy");
  if (v.fat != null && v.carbohydrate != null && v.protein != null) {
    const sum = v.fat + v.carbohydrate + v.protein + (v.fibre ?? 0) + (v.salt ?? 0);
    if (sum > 101 && /100\s?(g|ml)/i.test(t.head)) put("nutr-arith", "The nutrients add up to more than 100 g", `They come to ${sum.toFixed(1)} g per 100 g.`, "fat", "problem", "energy");
    const want = 37 * v.fat + 17 * v.carbohydrate + 17 * v.protein + 8 * (v.fibre ?? 0);
    const polyols = v.polyols != null || label.lines.some((l) => /xylitol|maltitol|sorbitol|erythritol|isomalt/i.test(l.text));
    const given = kj ?? (kcal ? kcal * 4.184 : null);
    if (given && Math.abs(given - want) > Math.max(45, 0.1 * want)) put("nutr-arith", "Energy doesn't match the nutrients", `Fat, carbohydrate${v.fibre != null ? ", fibre" : ""} and protein work out at about ${Math.round(want)} kJ, but the table says ${Math.round(given)} kJ.${v.fibre == null && given > want ? " Undeclared fibre can explain part of the gap." : ""}`, "energy", polyols ? "unknown" : "problem", "energy");
  }
  return out;
}
