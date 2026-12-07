import { boxOf, flowOf, fontRatios, median, union, xHeight, type Flow } from "./layout";
import type { Finding, Label, Line, Pack } from "./types";
import { nutritionChecks, nutritionLines } from "./nutrition";

const q = (s: string) => `“${s.trim()}”`;
const at = (l: Line) => ({ page: l.page, box: l.box });
const low = (l: Line) => flowOf([l]).text.toLowerCase();

const POSTCODE = /\b(?:[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}|GIR ?0AA)\b/;
const DATE = /\b(best before(?: end)?|use by|use-by|best-before)\b/i;
const BAD_DATE = /\b(expir(?:y|es|ation)(?: date)?|exp(?: date|\.|:)|sell[ -]by|display until|bbe\b|bb:|bb date|best by|best if used by|consume (?:by|before)|eat by|best used by|enjoy by|use before)/i;
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
const QTY = /(?:^|[^\d.,/])((?:\d+\s?[x×]\s?)?\d+(?:[.,]\d+)?)\s?(kg|g|ml|cl|l|litres?|liters?|grams?|kilograms?|millilitres?)\b(?!\s*(?:\/|per|of (?:fruit|sugar|protein|fat|salt|fibre|prepared)))/gi;

/** A line plus the one under it, for anything that may wrap. */
export const withNext = (all: Line[], l: Line) => {
  const n = all.find((o) => o.page === l.page && o.angle === l.angle && o.vBase > l.vBase + 0.3 * l.size && o.vBase < l.vBase + 2 * l.size && Math.min(o.uEnd, l.uEnd) > Math.max(o.u, l.u));
  return n ? `${l.text} ${n.text}` : l.text;
};

export interface Quantity { value: number; unit: string; text: string; line: Line; from: number; to: number; eMark: boolean }

export function findQuantity(label: Label, exclude: Set<Line>): Quantity | null {
  const found: (Quantity & { score: number })[] = [];
  for (const line of label.lines) {
    if (exclude.has(line)) continue;
    const f = flowOf([line]);
    for (const m of f.text.matchAll(QTY)) {
      const before = f.text.slice(0, m.index + 1);
      if (/(per|serving|portion|of which|contains|add|with|energy|prepared|made with|using|each|bake|mix)\s*(size)?\s*\W*$/i.test(before) || /per\s+100|reference|typical/i.test(f.text)) continue;
      const [, num, unit] = m;
      const mult = /[x×]/i.test(num) ? num.split(/[x×]/i).map((s) => parseFloat(s)).reduce((a, b) => a * b, 1) : parseFloat(num.replace(",", "."));
      const u = unit.toLowerCase(), base = /^(kg|kilo)/.test(u) || u === "l" || /^lit/.test(u) ? mult * 1000 : u === "cl" ? mult * 10 : mult;
      const from = m.index + m[0].indexOf(num), to = m.index + m[0].length;
      const alone = f.text.replace(m[0], "").replace(/net|weight|wt|quantity|vol(ume)?|contents|℮|\be\b|[^a-z]/gi, "").length < 3;
      found.push({ value: base, unit: u, text: f.text.slice(from, to), line, from, to, eMark: /℮|\be\s*$/.test(f.text.slice(to, to + 3)), score: (/(net|weight|contents|℮)/i.test(f.text) ? 4 : 0) + (alone ? 3 : 0) + line.size / 4 });
    }
  }
  return found.sort((a, b) => b.score - a.score)[0] ?? null;
}

export function particulars(label: Label, lists: Flow[], pack: Pack): Finding[] {
  const out: Finding[] = [];
  const L = label.lines;
  const listLines = new Set(lists.flatMap((f) => f.lines));
  const nutr = nutritionLines(label);
  const skip = new Set([...listLines, ...nutr]);
  // With unread artwork, "missing" can only ever mean "not in the part we read".
  const blind = label.unread.needed && !label.unread.ran;
  const missing = (check: Finding["check"], rule: string, what: string, detail: string): void => {
    out.push({ check, rule, status: blind ? "unknown" : "problem", title: blind ? `Couldn't find ${what} in the text we could read` : `No ${what} found`, detail });
  };

  // Name
  if (!pack.foodName?.trim()) out.push({ check: "part-name", status: "unknown", rule: "particulars", title: "Couldn't check the name of the food", detail: "Type the name of the food above so it can be looked for on the label. A brand name doesn't count." });
  else {
    const hay = L.map(low).join(" ").replace(/[^a-z0-9]+/g, " ");
    const words = pack.foodName.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z0-9]+/g) ?? [];
    const gone = words.filter((w) => w.length > 2 && !hay.includes(w));
    if (gone.length) out.push({ check: "part-name", status: blind || label.unread.needed ? "unknown" : "problem", rule: "particulars", title: "The name of the food isn't on the label as you typed it", detail: `Not found: ${gone.join(", ")}.` });
  }

  // Ingredients
  if (lists.some((f) => f.headless)) out.push({ check: "part-ingredients", status: "problem", rule: "ingredients", title: "The ingredients list has no heading", detail: "It must be headed by the word \u201cingredients\u201d. We checked the text that looks like the list.", page: lists[0].page, box: boxOf(lists[0], 0, lists[0].text.length) });
  if (!lists.length) {
    const any = L.find((l) => /ingredients?/i.test(l.text) && !/see ingredients/i.test(l.text));
    if (any) out.push({ check: "part-ingredients", status: "unknown", rule: "ingredients", title: "Couldn't read the ingredients list", detail: "There is an ingredients heading, but the list after it couldn't be followed. No allergen check has been done.", ...at(any) });
    else missing("part-ingredients", "ingredients", "ingredients list", "The list must be headed by the word “ingredients”. No allergen check has been done. A few single-ingredient foods don't need one.");
  }

  // Net quantity
  const qty = findQuantity(label, skip);
  if (!qty) {
    const imp = L.find((l) => !skip.has(l) && /\d\s?(oz|lbs?|fl\.? ?oz|pints?|ounces?)\b/i.test(l.text));
    if (imp) out.push({ check: "part-quantity", status: "problem", rule: "quantity", title: "The quantity isn't in metric", detail: "Show it in g, kg, ml or litres. Imperial may appear beside it.", target: imp.text, ...at(imp) });
    else missing("part-quantity", "quantity", "net quantity", "Show the weight or volume in g, kg, ml or litres. Food sold by number can differ.");
  } else {
    const f = flowOf([qty.line]);
    const digits = f.chars.slice(qty.from, qty.to).filter((c) => c && /\d/.test(c.c)).map((c) => c!.vBase - c!.vTop);
    const need = qty.value < 50 ? 2 : qty.value < 200 ? 3 : qty.value < 1000 ? 4 : 6;
    const tall = median(digits), where = { page: qty.line.page, box: boxOf(f, qty.from, qty.to), target: qty.text };
    if (qty.line.ocr || !digits.length) out.push({ check: "qty-height", status: "unknown", rule: "qty-height", title: "Couldn't measure the quantity figures", detail: `They should be at least ${need} mm tall.`, ...where });
    else if (tall < need - 0.04) out.push({ check: "qty-height", status: qty.eMark || tall < need * 0.9 ? "problem" : "unknown", rule: "qty-height", title: `The quantity ${q(qty.text)} is ${tall.toFixed(2)} mm tall`, detail: `Packs filled to an average weight need figures at least ${need} mm tall at this size.${qty.eMark ? "" : " If every pack is filled to at least the stated weight and has no ℮ mark, the smaller type limit can apply instead."}`, ...where });
    if (label.pages.length > 1) out.push({ check: "part-quantity", status: "unknown", rule: "particulars", title: "Couldn't check that name and quantity can be seen together", detail: "The artwork has several pages. The name of the food and its quantity must be in the same field of vision.", ...at(qty.line) });
  }

  // Date marks
  const dates = L.filter((l) => !listLines.has(l) && DATE.test(l.text));
  const bad = L.filter((l) => !listLines.has(l) && BAD_DATE.test(l.text) && !DATE.test(l.text));
  for (const l of bad) out.push({ check: "date-wording", status: "problem", rule: "date", title: `${q(l.text.match(BAD_DATE)![0])} isn't the right date wording`, detail: "Use “best before”, “best before end” or “use by”, written out.", target: l.text.match(BAD_DATE)![0], ...at(l) });
  if (!dates.length && !bad.length) missing("part-date", "date", "date mark", "Show “best before” or “use by”, or say where the date is printed. A few foods, such as vinegar, salt and sugar, don't need one.");
  for (const l of dates) {
    const i = L.indexOf(l);
    const near = [l, ...L.slice(i + 1).filter((o) => o.page === l.page && o.angle === l.angle && o.vBase - l.vBase < 3 * l.size && o.vBase > l.vBase && Math.min(o.uEnd, l.uEnd + 20) - Math.max(o.u, l.u) > 0).slice(0, 1)].map((x) => x.text).join(" ").toLowerCase();
    const after = near.slice(near.search(DATE));
    const day = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?[ ./-]+(?:${MONTH}|\\d{1,2})\\b`, "i").test(after);
    const monthYear = new RegExp(`^\\D{0,25}(?:${MONTH}[ ./-]*(?:20)?\\d{2}|\\d{1,2}[./-]20\\d{2})\\b`, "i").test(after);
    const yearOnly = /^\D{0,20}20\d{2}\b/.test(after);
    const end = /best before end/.test(after);
    if (/best before/.test(after) && !end && !day && (monthYear || yearOnly)) out.push({ check: "date-wording", status: "problem", rule: "date", title: "A date with no day needs “best before end”", detail: "“Best before” is followed by a day. With only a month or year, write “best before end”.", target: l.text, ...at(l) });
    if (end && day) out.push({ check: "date-wording", status: "problem", rule: "date", title: "“Best before end” isn't used with a day", detail: "Write “best before” when the date includes the day.", target: l.text, ...at(l) });
    if (/use[ -]by/.test(after) && !day && (monthYear || yearOnly)) out.push({ check: "date-wording", status: "problem", rule: "date", title: "“Use by” needs a day and month", detail: "Give the day and month, in that order.", target: l.text, ...at(l) });
  }
  const useBy = dates.find((l) => /use[ -]by/i.test(l.text));
  if (useBy && dates.some((l) => /best before/i.test(l.text))) out.push({ check: "date-wording", status: "problem", rule: "date", title: "The label has both “use by” and “best before”", detail: "Use one.", ...at(useBy) });
  const store = L.some((l) => /\b(keep|store|stored|storage|refrigerat\w*|chilled|fridge|freez\w*|frozen|cool,? dry|below \d|\d\s?°\s?c)\b/i.test(l.text.replace(/once opened.*|after opening.*/i, "")) || /\d\s?°\s?c/i.test(l.text));
  if (useBy && !store) out.push({ check: "storage", status: "problem", rule: "storage", title: "“Use by” has no storage instructions", detail: "Say how to store it, such as “Keep refrigerated below 5°C”.", target: useBy.text, ...at(useBy) });
  if (!useBy && !store) out.push({ check: "storage", status: "unknown", rule: "storage", title: "Couldn't tell if storage instructions are needed", detail: "None were found. Add them if the food keeps its quality only under certain conditions." });

  // Address
  if (!L.some((l) => POSTCODE.test(withNext(L, l).replace(/\d\s?(mg|kg|ml|cl|kj)\b/g, "").toUpperCase()))) missing("part-address", "address", "UK postal address", "Give the name and a full postal address, with postcode, in the UK, Channel Islands or Isle of Man. A website, email or phone number isn't enough.");

  // Lot mark
  if (!L.some((l) => /\b(lot|batch)\b|\bL\s?\d{3,}/i.test(l.text))) out.push({ check: "part-lot", status: "unknown", rule: "lot", title: "Couldn't check the lot mark", detail: "None is in the artwork. It may be added at packing, and a date with day and month can do the job." });

  // Nutrition
  if (!nutr.size) {
    if (pack.nutritionExempt) out.push({ check: "part-nutrition", status: "unknown", rule: "nutrition-exempt", title: "No nutrition table; you said you're exempt", detail: "The exemption covers businesses with fewer than 10 staff and small turnover that sell direct or to local shops. It's lost if you make a nutrition or health claim." });
    else missing("part-nutrition", "nutrition", "nutrition table", "Most prepacked food needs one. Very small producers selling direct or locally, very small packs and some plain foods don't.");
  } else out.push(...nutritionChecks(label));

  return out;
}

const FLAVOUR = /^(vanilla|mint|peppermint|garlic|chill?i(es)?|herbs?|spices?|salt(ed)?|pepper|black|sea|rosemary|thyme|basil|sage|parsley|coriander|cumin|cinnamon|nutmeg|cardamom|saffron|smoked|paprika|ginger|lemon|lime|rose|mustard|curry)$/i;
const NOT_FOOD = new Set("barbecue bbq style flavour flavoured bowl pot loaf pasty noodle noodles burger burgers bake roll rolls tea share with and the of in a our from style home made homemade handmade classic traditional luxury original fine finest old recipe mini large small free range slow cooked roasted toasted smoked spiced spicy hot sweet crunchy crispy creamy smooth rich golden fresh organic artisan british scottish welsh english cornish yorkshire soup sauce pie jam chutney relish bar bars cake cakes biscuit biscuits cookie cookies bread loaf crackers pasta granola muesli dip pesto curry stew ready meal meals snack bites balls brittle fudge toffee truffles spread paste pickle marmalade jelly curd cordial juice drink salad slaw wrap quiche tart flapjack flapjacks shortbread brownie brownies mix seasoning rub dressing marinade butter cream white dark red green black brown".split(" "));
const KEEP = new Set(["butter", "cream", "curd"]);

export function quid(label: Label, lists: Flow[], pack: Pack): Finding[] {
  if (!lists.length) return [];
  const out: Finding[] = [];
  const list = lists.map((f) => f.text).join(" , ").toLowerCase();
  const stem = (w: string) => w.replace(/ies$/, "y").replace(/(oes|ses|shes|ches)$/, (s) => s.slice(0, -2)).replace(/s$/, "");
  const nameWords = (pack.foodName ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z]+/g) ?? [];
  const rest = label.lines.filter((l) => !lists.some((f) => f.lines.includes(l))).map((l) => flowOf([l]).text.toLowerCase()).join(" \n ");
  const ask = (w: string, why: "name" | "picture") => {
    const s = stem(w);
    if (s.length < 3) return;
    const re = new RegExp(`\\b${s.replace(/y$/, "(?:y|ie)")}(?:s|es)?\\b`);
    const m = list.match(re);
    if (!m) {
      if (why === "picture") out.push({ check: "quid", status: "problem", rule: "quid", title: `${q(w)} is pictured but not in the ingredients`, detail: "An ingredient shown on the pack should be in the food, with its percentage.", target: w });
      return;
    }
    // A percentage counts if it belongs to this ingredient: beside it, or on the bracket it sits in.
    const parts: string[] = []; let depth = 0, cur = "";
    for (const c of list) { if (/[([]/.test(c)) depth++; if (/[)\]]/.test(c)) depth--; if (c === "," && depth <= 0) { parts.push(cur); cur = ""; } else cur += c; }
    parts.push(cur);
    const mine = parts.filter((p) => re.test(p));
    const leaf = (p: string) => { const i = p.search(re); const a = Math.max(p.lastIndexOf(",", i), p.slice(0, i).search(/[([](?!.*[([])/)) + 1; const tail = p.slice(i); const e = tail.search(/,|\)(?!\s*[([]?\s*\d)/); return p.slice(a, e < 0 ? p.length : i + e + 1) + (p.slice(0, a).match(/\d+([.,]\d+)?\s*%[^,]*$/)?.[0] ?? ""); };
    const pct = /\d+(?:[.,]\d+)?\s*%|\d+(?:[.,]\d+)?\s?g per 100/;
    if (mine.some((p) => pct.test(leaf(p)))) return;
    if (new RegExp(`\\d+(?:[.,]\\d+)?\\s*%\\s*(?:\\w+\\s+){0,2}${s}|${s}\\w*\\s*[(\\[]?\\s*(?:min(?:imum)?\\.?\\s*)?\\d+(?:[.,]\\d+)?\\s*%`).test(rest) || /prepared with \d+\s?g/.test(rest)) return;
    const minor = FLAVOUR.test(w) || new RegExp(`${s}\\w*\\s+(flavou?r|extract|oil)`).test(list);
    const f = lists.find((x) => re.test(x.text.toLowerCase()))!;
    const i = f.text.toLowerCase().search(re);
    out.push({ check: "quid", status: minor || lists.some((x) => x.ocr) ? "unknown" : "problem", rule: "quid", title: minor ? `Couldn't tell if ${q(w)} needs a percentage` : `${q(w)} needs a percentage`, detail: `It's ${why === "name" ? "in the name of the food" : "pictured on the pack"}, so show how much is used, such as “${w} (12%)”.${minor ? " Small amounts used only for flavour don't need one." : ""}`, target: w, page: f.page, box: i >= 0 ? boxOf(f, i, i + s.length) : undefined });
  };
  for (const w of new Set(nameWords)) if (!NOT_FOOD.has(w) || (KEEP.has(w) && nameWords[0] === w)) ask(w, "name");
  for (const p of pack.pictured ?? []) { const w = p.toLowerCase().match(/[a-z]+/g)?.filter((x) => !NOT_FOOD.has(x)).pop(); if (w && !nameWords.map(stem).includes(stem(w))) ask(w, "picture"); }
  if (!pack.foodName) out.push({ check: "quid", status: "unknown", rule: "quid", title: "Couldn't check ingredient percentages", detail: "Type the name of the food above, and anything pictured on the pack." });
  else if (!pack.pictured?.length && label.pages.some((p) => p.images.length)) out.push({ check: "quid", status: "unknown", rule: "quid", title: "Couldn't check what the pictures show", detail: "If a picture shows an ingredient, that ingredient needs a percentage. List pictured ingredients above to check them." });
  return out;
}

/** Percentages in the list should fall as it goes, and additives need a job title. */
export function ingredientForm(lists: Flow[]): Finding[] {
  const out: Finding[] = [];
  for (const f of lists) {
    let depth = 0, last = 101, from = 0;
    const tops: { text: string; from: number }[] = [];
    [...f.text, ","].forEach((c, i) => { if (/[([]/.test(c)) depth++; if (/[)\]]/.test(c)) depth--; if (c === "," && depth <= 0) { tops.push({ text: f.text.slice(from, i), from }); from = i + 1; } });
    for (const t of tops) {
      // Only a figure beside the ingredient's own name counts, not one inside its bracketed recipe.
      const m = t.text.match(/^[^([]*?(\d+(?:[.,]\d+)?)\s*%|^[^([]*[([]\s*(\d+(?:[.,]\d+)?)\s*%\s*[)\]]/);
      if (!m) continue;
      const v = parseFloat((m[1] ?? m[2]).replace(",", "."));
      if (v > last + 0.01) out.push({ check: "ingredient-form", status: "problem", rule: "ingredients", title: `${q(t.text)} looks out of order`, detail: `Ingredients run from heaviest to lightest, but ${v}% comes after ${last}%.`, target: t.text.trim(), page: f.page, box: boxOf(f, t.from, t.from + t.text.length) });
      last = Math.min(last, v);
    }
    const CLASS = /(acid|acidity regulator|anti-?caking|anti-?foaming|antioxidant|bulking|colou?r|emulsifier|emulsifying|firming|flavour enhancer|flour treatment|foaming|gelling|glazing|humectant|modified starch|preservative|propellent|raising agent|sequestrant|stabili[sz]er|sweetener|thickener)s?\W/i;
    for (const m of f.text.matchAll(/\bE\s?\d{3}[a-z]?\b/g)) if (!CLASS.test(f.text.slice(Math.max(0, m.index - 70), m.index)))
      out.push({ check: "ingredient-form", status: "problem", rule: "additives", title: `${q(m[0])} doesn't say what it's for`, detail: "Put the job first, such as “preservative (E202)”.", target: m[0], page: f.page, box: boxOf(f, m.index, m.index + m[0].length) });
  }
  return out;
}

export function sweeteners(label: Label, lists: Flow[]): Finding[] {
  const out: Finding[] = [];
  const text = label.lines.map(low).join(" ");
  for (const f of lists) {
    const m = f.text.match(/\b(aspartame|acesulfame[ -]?k?|sucralose|saccharin|steviol glycosides|stevia|neotame|advantame|cyclamate|xylitol|erythritol|sorbitol|maltitol|isomalt|mannitol|lactitol|E9(5[0-79]|6[0-9])\w?)\b/i);
    if (!m) continue;
    const where = { target: m[0], page: f.page, box: boxOf(f, m.index!, m.index! + m[0].length) };
    if (!/with (sugars? and )?sweeteners?/.test(text)) out.push({ check: "sweetener", status: "problem", rule: "sweetener", title: "“With sweetener” is missing", detail: `The ingredients include ${m[0]}, so “with sweetener(s)” must sit beside the name of the food.`, ...where });
    if (/aspartame|E951|E962/i.test(f.text) && !/phenylalanine/.test(text)) out.push({ check: "sweetener", status: "problem", rule: "sweetener", title: "The aspartame warning is missing", detail: "Say “contains a source of phenylalanine”.", ...where });
  }
  return out;
}

export function typeSize(label: Label, lists: Flow[], pack: Pack): Finding[] {
  const out: Finding[] = [];
  const ratios = fontRatios(label);
  const face = pack.largestFaceCm2;
  const nutr = nutritionLines(label), listLines = new Set(lists.flatMap((f) => f.lines));
  const qty = findQuantity(label, new Set([...nutr, ...listLines]))?.line;
  const name = (pack.foodName ?? "").toLowerCase();
  const groups: [string, Line[]][] = [
    ["ingredients list", [...listLines]],
    ["nutrition table", [...nutr]],
    ["net quantity", qty ? [qty] : []],
    ["date mark", label.lines.filter((l) => DATE.test(l.text) && !listLines.has(l))],
    ["business address", label.lines.filter((l, i, a) => [l, a[i + 1], a[i + 2]].some((x) => x && x.page === l.page && Math.abs(x.vBase - l.vBase) < 5 * l.size && Math.min(x.uEnd, l.uEnd) > Math.max(x.u, l.u) && POSTCODE.test(x.text)) && !listLines.has(l) && !nutr.has(l))],
    ["storage instructions", label.lines.filter((l) => /\b(keep (?:in|refrig|froz|chill|cool)|store (?:in|at|below)|refrigerate)/i.test(l.text) && !listLines.has(l))],
    ["name of the food", name ? label.lines.filter((l) => low(l).includes(name)) : []],
  ];
  const min = face === undefined ? 1.2 : face < 80 ? 0.9 : 1.2;
  for (const [what, lines] of groups) {
    const live = lines.filter((l) => /\p{L}/u.test(l.text));
    const sized = live.map((l) => ({ l, x: xHeight(l, ratios) }));
    const known = sized.filter((s): s is { l: Line; x: number } => s.x !== null);
    const lost = live.length - known.length;
    if (lost && !known.length) { out.push({ check: "xheight", status: "unknown", rule: "xheight", title: `Couldn't measure the type in the ${what}`, detail: "It's in a picture, in outlined shapes, or all capitals.", ...at(live[0]) }); continue; }
    const small = known.filter((s) => s.x < min - 0.02);
    const edge = known.filter((s) => s.x >= min - 0.02 && s.x < min);
    if (small.length) {
      const x = Math.min(...small.map((s) => s.x));
      const open = face === undefined && x >= 0.9 - 0.02;
      const byPage = small.filter((s) => s.l.page === small[0].l.page).map((s) => s.l.box);
      out.push({ check: "xheight", status: open ? "unknown" : "problem", rule: "xheight", title: `Type in the ${what} is ${x.toFixed(2)} mm tall`, detail: open ? "Lowercase letters must be 1.2 mm tall, or 0.9 mm if the pack's largest face is under 80 cm². Fill in the face size above to settle it." : `Lowercase letters must be at least ${min} mm tall on this pack. This assumes the PDF is at print size.`, target: small[0].l.text, page: small[0].l.page, box: union(byPage) });
    } else if (edge.length) out.push({ check: "xheight", status: "unknown", rule: "xheight", title: `Type in the ${what} is right at the limit`, detail: `It measures about ${edge[0].x.toFixed(2)} mm against ${min} mm. Printing can shrink it.`, ...at(edge[0].l) });
  }
  return out;
}

export function scope(label: Label, lists: Flow[]): Finding[] {
  const out: Finding[] = [];
  const text = label.lines.map((l) => l.text).join("\n");
  const add = (title: string, detail: string, rule: string) => out.push({ check: "scope", status: "unknown", rule, title, detail });
  if (/\d\s?%\s?vol|\babv\b|\balc\b/i.test(text)) add("Alcoholic drinks aren't covered", "Alcoholic strength and the special rules for drinks over 1.2% weren't checked.", "alcohol");
  if (lists.some((f) => /\b(beef|pork|lamb|chicken|turkey|mutton|veal|venison|bacon|ham)\b/i.test(f.text))) add("Meat origin rules weren't checked", "This food contains meat. Origin, meat-content and added-water rules weren't checked.", "origin");
  const claim = label.lines.find((l) => /\b(high|rich|source|low|reduced|no added|fat[- ]free|sugar[- ]free|light|lite)\b.{0,15}\b(protein|fibre|fat|sugars?|salt|vitamin\w*|iron|calcium|energy)\b|immun|superfood|detox|healthy|probiotic/i.test(l.text) && !lists.some((f) => f.lines.includes(l)) && !nutritionLines(label).has(l));
  if (claim) out.push({ check: "scope", status: "unknown", rule: "nutrition", title: `Couldn't check the claim ${q(claim.text.slice(0, 60))}`, detail: "Nutrition and health claims have their own rules and weren't checked.", target: claim.text, ...at(claim) });
  if (/not for eu|\bnorthern ireland\b/i.test(text)) add("Northern Ireland rules weren't checked", "Only rules for Great Britain were checked.", "particulars");
  return out;
}

export function unreadable(label: Label): Finding[] {
  const out: Finding[] = [];
  const hidden = label.pages.map((p, i) => ({ p, i })).filter(({ p }) => p.hidden.length >= 3);
  for (const { p, i } of hidden) out.push({ check: "unreadable", status: "problem", rule: "particulars", title: "Some text in the file can't be seen", detail: `${p.hidden.length} letters are covered, invisible, off the page or the same colour as the background. They were ignored: “${p.hidden.join("").slice(0, 80)}”.`, page: i, box: p.hiddenBox });
  if (label.unread.needed) out.push({ check: "unreadable", status: "unknown", rule: "particulars",
    title: label.unread.words ? "Some words are in pictures or outlines" : "There may be words we can't read",
    detail: `The artwork has ${label.unread.reason}. ${!label.unread.ran ? "Nothing in them was read." : label.unread.words ? `We read ${label.unread.words} words from them by eye, which can go wrong, and can't judge their style or size. Export with live text, not outlines, for a fuller check.` : "We looked for words there and found none, but could have missed some."}` });
  return out;
}
