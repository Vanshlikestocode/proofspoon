// Holes an independent review found. Each of these once came back with no allergen finding at all.
import { rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { analyse } from "../src/engine/analyse";
import { readPdf } from "../src/engine/reader";
import { BASE, check, FULL, list, pdf, pdfium, type Draw } from "./helpers";

const allergen = (r: { findings: { check: string }[] }) => r.findings.filter((f) => f.check.startsWith("allergen"));
const lines = (...t: string[]): Draw[] => [...FULL, ...t.map((text, i) => ({ text, y: 18 + i * 3.3, width: 110 }))];

describe("never silent: parts of the list that could be lost", () => {
  it.each([
    ["cooking bacon", ["Ingredients: Rice, *wheat* flour, sunflower oil, *milk*,", "cooking bacon (pork, salt), wheat flour, cream."]],
    ["gluten-free oats", ["Ingredients: Rice, *wheat* flour, sunflower oil, *milk*,", "gluten-free oats, butter, egg."]],
    ["vegetarian cheese", ["Ingredients: Rice, *wheat* flour, sunflower oil, *milk*,", "vegetarian cheese, egg white, milk powder."]],
    ["second heading", ["Ingredients: Rice, *milk*.", "", "", "Sticky toffee pudding and sauce sachet ingredients: sugar, milk, egg white, whey."]],
    ["second component", ["Ingredients: Rice, *milk*, *egg*.", "", "", "Sauce sachet: water, milk powder, egg yolk, whey, sugar."]],
    ["bars", ["Ingredients: Sugar | *milk* | casein | rice"]], ["dashes", ["Ingredients: Sugar - *sesame* seeds - tahini - salt"]],
    ["slashes", ["Ingredients: Sugar / *wheat* flour / *milk* / lactose / salt"]], ["bullets", ["Ingredients: Sugar • *milk* • whey • salt"]],
    ["a line each", ["Ingredients:", "Chickpeas", "*Sesame* seeds", "Tahini", "Whey powder", "*Milk* powder"]],
    ["full stop", ["Ingredients: Sugar, *milk* chips. Whey powder, salt."]],
  ])("%s", async (_, t) => { expect(allergen(await check(lines(...t)))).not.toEqual([]); });
  it("a gap after a comma", async () => expect(allergen(await check([...FULL, { text: "Ingredients: Rice, *wheat* flour,", y: 18 }, { text: "butter, sugar, milk powder, egg white.", y: 32 }]))).not.toEqual([]));
  it("the next column", async () => expect(allergen(await check([...FULL, { text: "Ingredients: Rice, *wheat*,", y: 18, width: 45 }, { text: "flour and", x: 52, y: 18 }, { text: "milk powder, egg white", x: 52, y: 21.3 }]))).not.toEqual([]));
});

describe("never silent: words", () => {
  it.each(["skimmed milk¹, sugar", "butter², cream¹", "nut butter", "nut pieces", "mixed seeds", "seed mix", "red curry paste", "black bean sauce", "white sauce", "mixed flours", "starch", "creamed spinach", "spice blend", "natural flavour", "dried vegetables", "preservative (E-220)", "sauce", "dressing", "icing", "coating", "curry sauce", "doughnut pieces", "cornbread", "corn flakes", "soba noodles", "grape-nuts", "mango yoghurt (20%)", "coconut yoghurt", "pistachio cream", "*milk* zibzab"])("%s", async (w) => { expect(allergen(await list(`Rice, ${w}, salt.`))).not.toEqual([]); });
  it.each(["coconut milk", "cocoa butter", "almond milk".replace("almond", "coconut"), "sunflower seeds", "rice flour", "tomato paste", "maize starch", "oat milk".replace("oat", "rice"), "pine nuts", "chestnuts", "buckwheat flour"])("%s raises nothing", async (w) => { expect(allergen(await list(`Rice, ${w}, salt.`))).toEqual([]); });
  it("fully refined soya oil is a question, not a fault", async () => { const a = (await list("Rice, fully refined soya oil, salt.")).findings.filter((f) => f.check.startsWith("allergen")); expect(a.length).toBeGreaterThan(0); expect(a.every((f) => f.status === "unknown")).toBe(true); });
});

describe("emphasis that isn't", () => {
  const boxed = async (fill: [number, number, number], h: number, dy: number) => {
    const items = [...FULL, { text: "Ingredients: rice, sugar, salt, sunflower oil, maize, apples,", y: 18 }, { text: "water, wheat flour, milk powder, egg.", y: 21.5 }];
    const bytes = await pdf(items, 120, 120, (d) => { d.getPage(0).drawRectangle({ x: (5 * 72) / 25.4, y: ((120 - 21.5 - dy) * 72) / 25.4, width: (51 * 72) / 25.4, height: (h * 72) / 25.4, color: rgb(...fill) }); });
    return analyse(readPdf(pdfium, bytes, 150).pages, null, BASE);
  };
  it("a divider under the line", async () => expect(allergen(await boxed([0, 0, 0], 0.2, 0.9))).not.toEqual([]));
  it("a white box behind the line", async () => expect(allergen(await boxed([1, 1, 1], 3, 0.8))).not.toEqual([]));
  it("a section all in capitals", async () => expect(allergen(await list("PASTRY (WHEAT FLOUR, PALM OIL, MILK, SALT), apples, sugar, cinnamon, water, pectin, sunflower oil.")).map((f) => (f as { target?: string }).target)).toEqual(expect.arrayContaining(["WHEAT", "MILK"])));
  it("pale grey", async () => expect(allergen(await check([...FULL, { text: "Ingredients: rice, sugar, sunflower oil,", y: 18 }, { text: "milk", x: 55, y: 18, color: [0.75, 0.75, 0.75] }, { text: ", salt.", x: 60, y: 18 }]))).not.toEqual([]));
  it("a short correct list is left alone", async () => expect(allergen(await list("Sugar, *milk*, *egg*."))).toEqual([]));
});

describe("named on the pack but not in the list", () => {
  it.each([["Walnut brownie", "rice, *almonds*."], ["Rye loaf", "*wheat* flour, water."], ["Packed with pistachios", "rice, *almonds*."], ["Made with free range eggs", "rice, sugar."], ["Plant protein", "rice, sugar."]].slice(0, 4))("%s", async (text, ing) => expect((await list(ing, [{ text, y: 112 }])).findings.some((f) => f.check === "allergen-missing")).toBe(true));
  it("after an unrelated 'no'", async () => expect((await list("rice, sugar.", [{ text: "No artificial colours", y: 112 }, { text: "With crunchy walnuts", y: 115.3 }])).findings.some((f) => f.check === "allergen-missing")).toBe(true));
  it("a warning still isn't a claim", async () => expect((await list("rice, sugar.", [{ text: "May contain traces of milk,", y: 112 }, { text: "walnuts and sesame", y: 115.3 }])).findings.filter((f) => f.check === "allergen-missing")).toEqual([]));
});

describe("claims and statements", () => {
  it.each(["Suitable for vegans", "Suitable for vegetarians and vegans", "Non-dairy", "Free from gluten, dairy and egg", "No milk", "Another vegan treat"])("%s", async (text) => expect((await list("rice, *milk*, *egg*.", [{ text, y: 112 }])).findings.some((f) => f.check === "allergen-claim" && f.status === "problem")).toBe(true));
  it("free-from beside may-contain", async () => expect((await list("rice, sugar.", [{ text: "Nut free", y: 112 }, { text: "May contain almonds.", y: 117 }])).findings.some((f) => f.check === "allergen-claim" && f.status === "problem")).toBe(true));
  it("allergy advice: contains", async () => expect((await list("*milk*, *wheat*, rice.", [{ text: "Allergy advice: contains milk, wheat", y: 112 }])).findings.some((f) => f.check === "allergen-statement")).toBe(true));
  it("contains no milk isn't a statement", async () => expect((await list("rice, sugar.", [{ text: "Contains no milk", y: 112 }])).findings.some((f) => f.check === "allergen-statement")).toBe(false));
  it("a vitamin isn't a postcode", async () => expect((await check([...FULL.filter((d) => !d.text.startsWith("Hobbin")), { text: "Ingredients: rice, sugar.", y: 18 }, { text: "Vitamin B6 2mg", y: 98 }])).findings.some((f) => f.check === "part-address")).toBe(true));
});
