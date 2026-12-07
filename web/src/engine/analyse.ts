import { allergenChecks } from "./checks-allergen";
import { ingredientForm, particulars, quid, scope, sweeteners, typeSize, unreadable } from "./checks-label";
import { buildLabel, ingredientLists } from "./layout";
import type { CheckId, Finding, OcrWord, Pack, RawPage } from "./types";

/** Nothing the tool reports is ever better than this. */
export const NOTHING_FOUND = "Nothing found by these checks; a competent person must still review";
export const CAVEAT = "This looks only at the artwork. It can't see your recipe, so it can't tell whether an allergen is missing from both. You, the producer, stay legally responsible for the label.";

export interface Report { verdict: "problems" | "unknown" | "nothing-found"; headline: string; findings: Finding[]; words: number; ingredients: string[] }

const RANK = (f: Finding) => (f.check.startsWith("allergen") ? 0 : f.check === "unreadable" || f.check === "part-ingredients" ? 1 : 2) + (f.status === "problem" ? 0 : 10);
const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

export function analyse(pages: RawPage[], ocr: OcrWord[] | null, pack: Pack): Report {
  const label = buildLabel(pages, ocr);
  const lists = ingredientLists(label);
  const raw = [
    ...allergenChecks(label, lists, pack.foodName ?? "", pack.pictured ?? []),
    ...unreadable(label), ...particulars(label, lists, pack), ...quid(label, lists, pack), ...ingredientForm(lists), ...sweeteners(label, lists), ...typeSize(label, lists, pack), ...scope(label, lists),
  ];
  const keys = new Set<string>();
  const findings = raw.filter((f) => { const k = [f.check, f.title, f.page, f.box && Math.round(f.box.x), f.box && Math.round(f.box.y)].join("|"); return keys.has(k) ? false : keys.add(k); }).sort((a, b) => RANK(a) - RANK(b));
  const words = label.lines.reduce((s, l) => s + l.words.length, 0);
  if (words < 5) findings.unshift({ check: "unreadable", status: "unknown", rule: "particulars", title: "Couldn't read this label", detail: "There's almost no text in the file that can be read. Export the artwork with live text and try again." });
  const problems = findings.filter((f) => f.status === "problem").length, unknown = findings.length - problems;
  const verdict = words < 5 ? "unknown" : problems ? "problems" : unknown ? "unknown" : "nothing-found";
  const headline = words < 5 ? "Couldn't check this label"
    : problems ? `${n(problems, "problem", "problems")} found` + (unknown ? `, ${n(unknown, "thing", "things")} we couldn't check` : "")
    : unknown ? `Couldn't check ${n(unknown, "thing", "things")}` : NOTHING_FOUND;
  return { verdict, headline, findings, words, ingredients: lists.map((l) => l.text) };
}

export const CHECK_NAMES: Record<CheckId, string> = {
  "allergen-emphasis": "Allergen emphasised", "allergen-reference": "Allergen named", "allergen-missing": "Allergen left out of the list", "allergen-statement": "Separate allergen list", "allergen-claim": "Free-from claims", "allergen-unknown": "Ingredients to confirm",
  "part-name": "Name of the food", "part-ingredients": "Ingredients list", "part-quantity": "Net quantity", "part-date": "Date mark", "part-address": "UK address", "part-nutrition": "Nutrition table", "part-lot": "Lot mark",
  quid: "Ingredient percentage", xheight: "Type size", "qty-height": "Quantity figure height", "date-wording": "Date wording", storage: "Storage instructions",
  "nutr-order": "Nutrition order", "nutr-units": "Nutrition units", "nutr-missing-row": "Nutrition rows", "nutr-arith": "Nutrition arithmetic",
  "ingredient-form": "Ingredients format", sweetener: "Sweetener wording", scope: "Outside these checks", unreadable: "Unreadable artwork",
};
