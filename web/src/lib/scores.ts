import { CHECK_NAMES } from "@/engine/analyse";
import type { CheckId } from "@/engine/types";
import first from "@/data/first.json";
import blind from "@/data/blind.json";

export interface Tally { n: number; caught: number; couldnt: number; silent: number }
interface Run { date: string; labels: number; by: Record<string, Tally>; clean: number; cleanAlarmed: number; falseAlarms: number }
const isAllergen = (c: string) => c.startsWith("allergen-");
const total = (ts: Tally[]): Tally => ts.reduce((a, t) => ({ n: a.n + t.n, caught: a.caught + t.caught, couldnt: a.couldnt + t.couldnt, silent: a.silent + t.silent }), { n: 0, caught: 0, couldnt: 0, silent: 0 });
/** The top of the 95% Wilson interval: how bad the true miss rate could plausibly be. */
export const worst = (k: number, n: number) => { const z = 1.96, p = k / n; return (p + (z * z) / (2 * n) + z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n); };
export const pct = (v: number) => `${Math.round(v * 100)}%`;
const shape = (r: Run) => {
  const rows = Object.entries(r.by).map(([id, t]) => ({ id, name: CHECK_NAMES[id as CheckId], ...t })).sort((a, b) => Number(isAllergen(b.id)) - Number(isAllergen(a.id)) || b.silent / b.n - a.silent / a.n || a.name.localeCompare(b.name));
  return { ...r, rows, allergens: total(rows.filter((x) => isAllergen(x.id))), all: total(rows) };
};
export const BLIND = shape(blind as unknown as Run);
export const FIRST = shape(first as unknown as Run);
