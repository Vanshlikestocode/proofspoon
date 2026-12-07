import { findAllergens, LABELS, NOT_TO_EMPHASISE, unknownIngredients, type Allergen, type Hit } from "./allergens";
import { boxOf, flowOf, type Flow } from "./layout";
import { withNext } from "./checks-label";
import type { Char, Finding, Label, Shape } from "./types";

type Look = "yes" | "no" | "unsure";
const letter = (c: Char | null): c is Char => !!c && /\p{L}/u.test(c.c);
const key = (c: Char) => `${c.font}|${Math.round(c.weight / 100)}|${c.italic}|${c.stroke}|${c.color.map((v) => v >> 4).join()}|${Math.round(c.size * 8)}`;
const colourGap = (a: Char, b: Char) => Math.max(...a.color.map((v, i) => Math.abs(v - b.color[i])));

/** Decides whether stretches of one ingredients list stand out from the rest of it. */
export class Emphasis {
  private base: Char | null = null;
  private capsList = false;
  /** Share of ordinary ingredient letters that also look emphasised. */
  noise = 0;
  constructor(private flow: Flow, hits: Hit[], private shapes: Shape[]) {
    const marked = new Set<number>();
    for (const h of hits) for (let i = h.from; i < h.to; i++) marked.add(i);
    const plain = flow.chars.map((c, i) => ({ c, i })).filter((x): x is { c: Char; i: number } => letter(x.c) && !marked.has(x.i));
    const pool = plain.length >= 6 ? plain.map((x) => x.c) : flow.chars.filter(letter);
    const count = new Map<string, number>();
    for (const c of pool) count.set(key(c), (count.get(key(c)) ?? 0) + 1);
    const best = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    this.base = pool.find((c) => key(c) === best) ?? null;
    const letters = pool.filter((c) => /\p{Lu}|\p{Ll}/u.test(c.c));
    this.capsList = letters.filter((c) => /\p{Lu}/u.test(c.c)).length > 0.6 * letters.length;
    if (this.base && plain.length) this.noise = plain.filter((x) => this.differs(x.c) === "yes").length / plain.length;
  }
  private differs(c: Char): Look {
    const b = this.base!;
    if (c.weight - b.weight >= 120 || b.weight - c.weight >= 200 || c.italic !== b.italic || c.stroke !== b.stroke) return "yes";
    if (c.size > b.size * 1.15) return "yes";
    const g = colourGap(c, b);
    if (g > 70) return "yes";
    if (c.font !== b.font || g > 25) return "unsure";
    return "no";
  }
  look(from: number, to: number): Look {
    const cs = this.flow.chars.slice(from, to).filter(letter);
    if (!cs.length || !this.base || this.flow.ocr) return "unsure";
    const raw = cs.map((c) => c.c).join("");
    if (!this.capsList && cs.length >= 3 && raw === raw.toUpperCase() && raw !== raw.toLowerCase()) return this.settle("yes");
    const ds = cs.map((c) => this.differs(c));
    const yes = ds.filter((d) => d === "yes").length / ds.length;
    if (yes > 0.8) return this.settle("yes");
    const b = boxOf(this.flow, from, to)!;
    const line = Math.max(...this.flow.lines.map((l) => l.box.w));
    for (const s of this.shapes) {
      const sits = s.box.x <= b.x + 0.4 && s.box.x + s.box.w >= b.x + b.w - 0.4 && s.box.w < Math.max(0.7 * line, b.w * 1.6);
      if (!sits) continue;
      const under = s.box.h < 0.7 && s.box.y > b.y + b.h * 0.4 && s.box.y < b.y + b.h + 0.8;
      const behind = s.box.h >= b.h * 0.8 && s.box.h < b.h * 3.2 && s.box.y <= b.y + 0.4 && s.box.y + s.box.h >= b.y + b.h - 0.4;
      if (under || behind) return this.settle("yes");
    }
    if (yes > 0.3 || ds.filter((d) => d === "unsure").length > 0.5 * ds.length) return "unsure";
    return "no";
  }
  private settle(l: Look): Look { return this.noise > 0.3 ? "unsure" : l; }
}

/** The stretch of text a reference may sit in: this ingredient, plus the bracket straight after it. */
export function scopeOf(text: string, from: number, to: number): { from: number; to: number; parent: string; parentFrom: number } {
  let a = from, b = to, depth = 0;
  while (a > 0 && !/[,;:()[\]]/.test(text[a - 1])) a--;
  while (b < text.length && !/[,;:()[\].]/.test(text[b])) b++;
  // "Nuts (14%) (almonds, cashews)": take every bracket in a row.
  while (/^\s*[([]/.test(text.slice(b))) { do { if (/[([]/.test(text[b])) depth++; if (/[)\]]/.test(text[b] ?? "")) depth--; b++; } while (b < text.length && (depth > 0 || text[b - 1] === " ")); }
  let open = a - 1; depth = 0;
  while (open >= 0) { if (/[)\]]/.test(text[open])) depth++; if (/[([]/.test(text[open])) { if (depth === 0) break; depth--; } open--; }
  let p = open;
  while (p > 0 && !/[,;:()[\]]/.test(text[p - 1])) p--;
  return { from: a, to: b, parent: open > 0 ? text.slice(p, open).trim() : "", parentFrom: p };
}

const find = (f: Flow, h: { from: number; to: number }) => ({ page: f.page, box: boxOf(f, h.from, h.to) });
const q = (s: string) => `“${s.trim()}”`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function allergenChecks(label: Label, lists: Flow[], foodName: string, pictured: string[]): Finding[] {
  const out: Finding[] = [];
  const anyInLists = new Set<Allergen>(), namedInLists = new Set<Allergen>();

  for (const f of lists) {
    const hits = findAllergens(f.text);
    const look = new Emphasis(f, hits, label.pages[f.page]?.shapes ?? []);
    const opens = (f.text.match(/[([]/g) ?? []).length, closes = (f.text.match(/[)\]]/g) ?? []).length;
    if (opens !== closes) out.push({ check: "allergen-unknown", status: "unknown", rule: "ingredients", title: "The ingredients list may not have been read to the end", detail: `It has ${opens} opening and ${closes} closing brackets. Either the list has a typing slip or part of it was missed. Read it yourself against the recipe.`, page: f.page, box: boxOf(f, 0, f.text.length) });
    if (look.noise > 0.3 && hits.some((h) => h.term.kind === "name")) out.push({ check: "allergen-emphasis", status: "problem", rule: "emphasis", title: "Allergens don't stand out from the rest of the list", detail: "Too much of the ingredients list is in the same emphasised style, so the allergens don't look different from other ingredients.", page: f.page, box: boxOf(f, 0, f.text.length), target: f.text.slice(0, 40) });

    for (const h of hits) {
      anyInLists.add(h.term.allergen);
      if (h.term.kind === "name") {
        namedInLists.add(h.term.allergen);
        const s = scopeOf(f.text, h.from, h.to);
        // "butter (milk)": the bracket carries the allergen, so "butter" itself needn't stand out.
        if (/^(butter|cream|yog|cheese|celeriac)/i.test(h.text) && hits.some((o) => /^(milk|celery)/i.test(o.text) && o.from >= s.from && o.to <= s.to)) continue;
        const l = look.look(h.from, h.to);
        if (l === "no") out.push({ check: "allergen-emphasis", status: "problem", rule: "emphasis", title: `${q(h.text)} isn't emphasised`, detail: `${cap(LABELS[h.term.allergen])} must stand out from the rest of the ingredients every time. This one looks the same as the words around it.`, target: h.text, ...find(f, h) });
        if (l === "unsure" && look.noise <= 0.3) out.push({ check: "allergen-emphasis", status: "unknown", rule: "emphasis", title: `Couldn't tell if ${q(h.text)} is emphasised`, detail: f.ocr ? "This text is part of a picture or outlined shapes, so its style can't be measured. Check that it stands out." : "It looks only slightly different from the rest of the list. Check that a shopper would notice.", target: h.text, ...find(f, h) });
        continue;
      }
      if (h.term.kind === "hidden") {
        const s = scopeOf(f.text, h.from, h.to);
        const named = hits.some((o) => o.term.kind === "name" && o.term.allergen === h.term.allergen && o.from >= s.from && o.to <= s.to && !(o.from < h.to && o.to > h.from && o.to - o.from >= h.to - h.from));
        const parentNames = findAllergens(s.parent).some((o) => o.term.kind === "name" && o.term.allergen === h.term.allergen && (/fish|crustaceans|molluscs/.test(h.term.allergen) || s.parent.replace(/\s*\d+([.,]\d+)?\s*%/, "").trim().length <= o.text.length + 2));
        // Flour-based foods often list their own ingredients in the bracket; that bracket was searched above.
        if (named || parentNames) continue;
        if (hits.some((o) => o !== h && o.term.kind === "hidden" && o.term.allergen === h.term.allergen && o.from >= h.to && o.to <= s.to)) continue; // reported on the inner ingredient
        const bracketed = /[([][^)\]]*[a-z]{3}/i.test(f.text.slice(h.to, s.to));
        const generic = h.term.allergen === "gluten" && bracketed;
        out.push({ check: "allergen-reference", status: generic ? "unknown" : "problem", rule: h.term.rule,
          title: generic ? `Couldn't tell which cereal is in ${q(h.text)}` : `${q(h.text)} doesn't say ${h.term.allergen === "gluten" ? "which cereal it contains" : h.term.allergen === "nuts" ? "which nut" : h.term.say}`,
          detail: generic ? "Its own ingredients don't name wheat, rye, barley or oats. If it contains one, name it and emphasise it." : `This is normally ${h.term.allergen === "gluten" ? "made from wheat, rye, barley or oats" : `made from or contains ${h.term.say}`}. The list must name the allergen beside it, emphasised.`, target: h.text, ...find(f, h) });
        continue;
      }
      const s = scopeOf(f.text, h.from, h.to);
      if (hits.some((o) => o.term.kind === "name" && o.term.allergen === h.term.allergen && o.from >= s.from && o.to <= s.to)) continue;
      out.push({ check: "allergen-unknown", status: "unknown", rule: h.term.rule, title: `Check the recipe for ${LABELS[h.term.allergen]} in ${q(h.text)}`, detail: `${h.term.say} The artwork can't show it. Check your supplier's specification.`, target: h.text, ...find(f, h) });
    }

    for (const m of f.text.matchAll(NOT_TO_EMPHASISE)) if (!f.ocr && look.look(m.index, m.index + m[0].length) === "yes" && look.noise < 0.3)
      out.push({ check: "allergen-emphasis", status: "problem", rule: "nuts", title: `${q(m[0])} shouldn't be emphasised`, detail: "It isn't one of the 14 allergens, so emphasising it misleads people who rely on the bold words.", target: m[0], ...find(f, { from: m.index, to: m.index + m[0].length }) });

    const odd = unknownIngredients(f.text);
    if (odd.length) out.push({ check: "allergen-unknown", status: "unknown", rule: "reference", title: odd.length === 1 ? "One ingredient isn't in our dictionary" : `${odd.length} ingredients aren't in our dictionary`, detail: `Check these against the 14 allergens yourself: ${odd.join("; ")}.`, target: odd.join("; "), page: f.page, box: boxOf(f, 0, f.text.length) });
  }

  // Everything else printed on the label.
  const listed = new Set(lists.flatMap((f) => f.lines));
  const rest = label.lines.filter((l) => !listed.has(l));
  const blocks = rest.map((l) => flowOf([l]));
  const skip = /may (also )?contain|not suitable|free|allerg|factory|handles|made in a|traces|vegan|kitchen|site that|nutrition|protein|with nuts|without|\bno\b/i;
  const context = (i: number) => blocks.slice(Math.max(0, i - 2), i + 1).filter((b) => b.page === blocks[i].page && Math.abs((b.lines[0]?.vBase ?? 0) - blocks[i].lines[0].vBase) < 3 * blocks[i].lines[0].size * 2).map((b) => b.text).join(" ");
  const told = new Set<string>();
  if (lists.length) {
    blocks.forEach((b, i) => {
      if (skip.test(context(i))) return;
      for (const h of findAllergens(b.text)) {
        if (h.term.kind === "maybe" || told.has(h.term.allergen) || /^dairy$/i.test(h.text)) continue;
        if ((h.term.kind === "name" ? namedInLists : anyInLists).has(h.term.allergen)) continue;
        told.add(h.term.allergen);
        // A plain allergen name is a claim about the food. "Cake" or "curd" in small print may be a serving idea.
        const sure = h.term.kind === "name" && !b.ocr;
        out.push({ check: "allergen-missing", status: sure ? "problem" : "unknown", rule: "emphasis", title: `The label mentions ${q(h.text)} but the ingredients don't list ${LABELS[h.term.allergen]}`, detail: "If it's in the food, add it to the ingredients and emphasise it. If it's only a serving idea, make that clear.", target: h.text, ...find(b, h) });
      }
    });
    for (const s of [foodName, ...pictured]) for (const h of findAllergens(s)) {
      if (h.term.kind === "maybe" || (h.term.kind === "name" ? namedInLists : anyInLists).has(h.term.allergen) || out.some((o) => o.check === "allergen-missing" && o.status === "problem" && o.target?.toLowerCase() === h.text.toLowerCase())) continue;
      told.add(h.term.allergen);
      out.push({ check: "allergen-missing", status: h.term.kind === "hidden" && h.term.allergen === "gluten" ? "unknown" : "problem", rule: "emphasis", title: `You named ${q(h.text)} but the ingredients don't list ${LABELS[h.term.allergen]}`, detail: "If it's in the food, add it to the ingredients and emphasise it.", target: h.text });
    }
  }


  if (!lists.length) {
    const seen = [...new Set(label.lines.flatMap((l) => findAllergens(flowOf([l]).text)).filter((h) => h.term.kind !== "maybe").map((h) => h.text.toLowerCase()))];
    out.push({ check: "allergen-unknown", status: "unknown", rule: "emphasis", title: "Allergens weren't checked", detail: `No ingredients list could be read.${seen.length ? ` These allergen words appear on the label: ${seen.join(", ")}.` : ""} Check them yourself.`, target: seen.join(", ") });
  }

  for (const l of label.lines) {
    const f = flowOf([l]);
    const m = f.text.match(/(?:^|[.;]\s*)(?:allergens?\s*[:-]?\s*)?contains\s*:?\s+(.+)/i) ?? f.text.match(/^(?:allergens|allergen information|allergy information)\s*[:-]\s*(?:contains\s*)?(.+)/i);
    if (m && lists.length && findAllergens(m[1]).some((h) => h.term.kind === "name") && !/may\s*(also\s*)?$/i.test(f.text.slice(0, m.index! + m[0].toLowerCase().indexOf("contains"))) && !/see|bold|capital|highlight|ingredients/i.test(m[1]))
      out.push({ check: "allergen-statement", status: "problem", rule: "statement", title: "A separate allergen list isn't allowed here", detail: "When there's an ingredients list, allergens are shown by emphasising them in it. Replace this with a line such as “For allergens, see ingredients in bold”.", target: f.text, ...find(f, { from: 0, to: f.text.length }) });
    if (/may (also )?contain/i.test(f.text) && /\ballergens?\b/i.test(f.text))
      out.push({ check: "allergen-statement", status: "problem", rule: "pal", title: "The may-contain warning names no allergen", detail: "Say which allergen could be present.", target: f.text, ...find(f, { from: 0, to: f.text.length }) });
  }

  const listHits = lists.flatMap((f) => findAllergens(f.text).map((h) => ({ h, f })));
  const claim = (re: RegExp, bad: (h: Hit) => boolean, what: string, ruleId: string) => {
    for (const l of label.lines) {
      const m = withNext(label.lines, l).match(re);
      if (!m || m.index! >= l.text.length || listed.has(l) || /not (suitable )?(for )?|isn't|unless/i.test(l.text.slice(0, m.index))) continue;
      const clash = listHits.filter(({ h }) => h.term.kind !== "maybe" && bad(h));
      const f = flowOf([l]);
      if (clash.length) out.push({ check: "allergen-claim", status: "problem", rule: ruleId, title: `${q(m[0])} clashes with ${q(clash[0].h.text)}`, detail: `The label claims ${what}, but the ingredients include ${[...new Set(clash.map((c) => c.h.text.toLowerCase()))].join(", ")}.`, target: m[0], ...find(f, { from: 0, to: f.text.length }) });
      else out.push({ check: "allergen-claim", status: "unknown", rule: ruleId, title: `Couldn't check the claim ${q(m[0])}`, detail: "Nothing in the ingredients list contradicts it, but only testing and your suppliers' records can support it.", target: m[0], ...find(f, { from: 0, to: f.text.length }) });
    }
  };
  const meaty = (h: Hit) => ["milk", "eggs", "fish", "crustaceans", "molluscs"].includes(h.term.allergen);
  claim(/gluten[- ]?free|free from gluten|no gluten/i, (h) => h.term.allergen === "gluten" && !/^oat/i.test(h.text), "no gluten", "gluten-free");
  claim(/wheat[- ]?free/i, (h) => h.term.allergen === "gluten" && /wheat|semolina|spelt|cous|durum|bulg/i.test(h.text), "no wheat", "free-from");
  claim(/dairy[- ]?free|milk[- ]?free|lactose[- ]?free|free from (dairy|milk)|no dairy/i, (h) => h.term.allergen === "milk", "no milk", "free-from");
  claim(/egg[- ]?free|free from egg/i, (h) => h.term.allergen === "eggs", "no egg", "free-from");
  claim(/(?<!pea)nut[- ]free|free from nuts/i, (h) => h.term.allergen === "nuts" || h.term.allergen === "peanuts", "no nuts", "free-from");
  claim(/peanut[- ]free/i, (h) => h.term.allergen === "peanuts", "no peanut", "free-from");
  claim(/soya?[- ]free|free from soya?/i, (h) => h.term.allergen === "soya", "no soya", "free-from");
  claim(/sesame[- ]free/i, (h) => h.term.allergen === "sesame", "no sesame", "free-from");
  claim(/\bvegan\b|plant[- ]based|\b100% plant/i, meaty, "no animal ingredients", "free-from");
  claim(/\bvegetarian\b/i, (h) => ["fish", "crustaceans", "molluscs"].includes(h.term.allergen), "to be vegetarian", "free-from");

  return out;
}
