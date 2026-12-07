import { describe, expect, it } from "vitest";
import { degrees, rgb } from "pdf-lib";
import { analyse, NOTHING_FOUND } from "../src/engine/analyse";
import { RULES } from "../src/engine/rules";
import { PdfProblem, readPdf } from "../src/engine/reader";
import { ingredientLists, buildLabel, needsOcr } from "../src/engine/layout";
import { BASE, check, FULL, list, pdf, pdfium, swap } from "./helpers";

const has = (r: Awaited<ReturnType<typeof list>>, id: string, status = "problem") => r.findings.some((f) => f.check === id && f.status === status);
const ids = (r: Awaited<ReturnType<typeof list>>) => r.findings.filter((f) => f.status === "problem").map((f) => `${f.check}: ${f.title}`);

describe("a sound label", () => {
  it("raises no problem, and is never given the all-clear", async () => {
    const r = await swap("zzz", "");
    expect(ids(r)).toEqual([]);
    expect(r.headline).not.toMatch(/compliant|\bsafe\b|\bpass/i);
  });
  it("the best possible verdict still asks for a person", () => expect(NOTHING_FOUND).toMatch(/competent person must still review/));
});

describe("required particulars", () => {
  it.each([["240g", null, "part-quantity"], ["240g", "8 oz", "part-quantity"], ["Best before", "Store in a cool, dry place.", "part-date"], ["Hobbin", "www.hobbin.example", "part-address"], ["Hobbin", "Hobbin, 12 Rue Verte, 75001 Paris", "part-address"]])("%s -> %s", async (a, b, id) => expect(has(await swap(a, b), id)).toBe(true));
  it("no ingredients list", async () => { const r = await check(FULL); expect(has(r, "part-ingredients")).toBe(true); });
  it("no nutrition table, unless exempt", async () => {
    const bare = [...FULL.filter((d) => d.y < 50 || d.y > 84), { text: "Ingredients: sugar, rice.", y: 18 }];
    expect(has(await check(bare), "part-nutrition")).toBe(true);
    expect(has(await check(bare, { ...BASE, nutritionExempt: true }), "part-nutrition", "unknown")).toBe(true);
  });
  it("name of the food", async () => {
    expect(has(await list("Sugar.", [], { ...BASE, foodName: "Pickled beet" }), "part-name")).toBe(true);
    expect(has(await list("Sugar.", [], {}), "part-name", "unknown")).toBe(true);
  });
  it("a postcode that wraps still counts", async () => expect(has(await check([...FULL.filter((d) => !d.text.startsWith("Hobbin")), { text: "Hobbin, 4 Yard, Kirkby, CA9", y: 98 }, { text: "4ZZ", y: 101 }, { text: "Ingredients: sugar.", y: 18 }]), "part-address")).toBe(false));
});

describe("dates", () => {
  it.each(["Expiry: see lid", "Sell by: see lid", "BBE: see lid", "Best by: see lid", "Best before: 2028", "Best before: March 2028", "Best before end: 12 March 2027", "Use by: March 2027. Keep refrigerated"])("%s is wrong", async (t) => expect(has(await swap("Best before", t), "date-wording")).toBe(true));
  it.each(["Best before: 12 March 2027", "Best before end: March 2028", "Best before: see lid", "Use by: 12 March. Keep refrigerated", "Best before end: see base"])("%s is fine", async (t) => expect(has(await swap("Best before", t), "date-wording")).toBe(false));
  it("use by needs storage advice", async () => {
    expect(has(await swap("Best before", "Use by: see lid"), "storage")).toBe(true);
    expect(has(await swap("Best before", "Use by: see lid. Keep below 5°C"), "storage")).toBe(false);
  });
});

describe("nutrition", () => {
  it.each([["1452kJ", "346kcal", "nutr-units"], ["1452kJ", "1452kJ", "nutr-units"], ["Nutrition per", "Nutrition per bar", "nutr-units"], ["1452kJ", "1452kJ / 500kcal", "nutr-arith"], ["1452kJ", "2500kJ / 598kcal", "nutr-arith"], ["3.1g", "13.1g", "nutr-arith"], ["21.5g", "61.5g", "nutr-arith"], ["Salt", "Sodium", "nutr-units"], ["Protein", null, "nutr-missing-row"], ["of which saturates", null, "nutr-missing-row"]])("%s -> %s", async (a, b, id) => expect(has(await swap(a, b), id), JSON.stringify(ids(await swap(a, b)))).toBe(true));
  it("order", async () => {
    const swapY = FULL.map((d) => (d.y === 78 ? { ...d, y: 82 } : d.y === 82 ? { ...d, y: 78 } : d));
    expect(has(await check([...swapY, { text: "Ingredients: sugar.", y: 18 }]), "nutr-order")).toBe(true);
  });
  it("run-on form", async () => {
    const line = (t: string) => check([...FULL.filter((d) => d.y < 50 || d.y > 84), { text: "Ingredients: sugar, rice.", y: 18 }, { text: t, y: 50 }]);
    expect(ids(await line("Nutrition per 100g: Energy 1452kJ/346kcal, Fat 12.4g, of which saturates 3.1g, Carbohydrate 48.2g, of which sugars 21.5g, Fibre 4.1g, Protein 8.3g, Salt 0.6g."))).toEqual([]);
    expect(has(await line("Nutrition per 100g: Energy 1452kJ/346kcal, Fat 12.4g, of which saturates 3.1g, Carbohydrate 48.2g, of which sugars 21.5g, Protein 8.3g."), "nutr-missing-row")).toBe(true);
  });
});

describe("percentages", () => {
  const pack = (foodName: string, pictured: string[] = []) => ({ ...BASE, foodName, pictured });
  const run = (ing: string, name: string, pictured: string[] = []) => list(ing, [{ text: name, y: 44, size: 12 }], pack(name, pictured));
  it("needed for a named ingredient", async () => expect(has(await run("Sugar, raspberries, pectin.", "Raspberry jam"), "quid")).toBe(true));
  it.each(["Sugar, raspberries (45%), pectin.", "Sugar, 45% raspberries, pectin.", "Sugar, raspberry puree (45%), pectin.", "Filling (raspberries 45%, sugar), pectin."])("satisfied by %s", async (t) => expect(has(await run(t, "Raspberry jam"), "quid")).toBe(false));
  it("another ingredient's figure doesn't count", async () => expect(has(await run("Sugar (50%), raspberries, pectin.", "Raspberry jam"), "quid")).toBe(true));
  it("small flavourings are only queried", async () => expect(has(await run("Sugar, rice, vanilla.", "Vanilla rice"), "quid", "unknown")).toBe(true));
  it("needed for a pictured ingredient", async () => expect(has(await run("Sugar, rice (40%), figs.", "Rice pot", ["figs"]), "quid")).toBe(true));
  it("out of order", async () => expect(has(await list("Sugar (10%), rice (40%), salt."), "ingredient-form")).toBe(true));
  it("an E number with no job", async () => {
    expect(has(await list("Sugar, rice, E202."), "ingredient-form")).toBe(true);
    expect(has(await list("Sugar, rice, preservative (E202)."), "ingredient-form")).toBe(false);
  });
  it("sweeteners", async () => expect(has(await list("Water, sweetener (aspartame)."), "sweetener")).toBe(true));
});

describe("type size, measured from the file", () => {
  // Helvetica's x-height is 0.523 of its size.
  const at = (pt: number, face?: number) => check([...FULL, { text: "Ingredients: sugar, rice, oranges, raisins.", y: 18, size: pt }], { ...BASE, largestFaceCm2: face });
  it("6 pt is under 1.2 mm", async () => expect(has(await at(6, 144), "xheight")).toBe(true));
  it("7 pt is over 1.2 mm", async () => expect(has(await at(7, 144), "xheight")).toBe(false));
  it("6 pt is enough on a small face", async () => expect(has(await at(6, 60), "xheight")).toBe(false));
  it("with no face size it asks", async () => expect(has(await at(6, undefined), "xheight", "unknown")).toBe(true));
  it("4 pt is never enough", async () => expect(has(await at(4, 60), "xheight")).toBe(true));
  it("quantity figures", async () => {
    const r = await check([...FULL.map((d) => (d.text === "240g" ? { ...d, size: 7 } : d)), { text: "Ingredients: sugar.", y: 18 }]);
    expect(has(r, "qty-height")).toBe(true);
  });
  it("measures sideways text", async () => {
    const { pages } = readPdf(pdfium, await pdf([...FULL, { text: "Ingredients: sugar, rice, oranges, raisins, xx.", x: 110, y: 110, size: 5, rotate: 90 }]), 150);
    const r = analyse(pages, null, BASE);
    expect(r.ingredients.length).toBe(1);
    expect(has(r, "xheight")).toBe(true);
  });
});

describe("artwork that can't be read", () => {
  const draw = (after: (d: import("pdf-lib").PDFDocument) => void | Promise<void>) => pdf([...FULL, { text: "Ingredients: sugar, rice.", y: 18 }], 120, 120, undefined, after);
  it("white on white isn't read", async () => {
    const { pages } = readPdf(pdfium, await pdf([...FULL, { text: "Ingredients: sugar, *wheat*.", y: 18, color: [1, 1, 1] }]), 150);
    const r = analyse(pages, null, BASE);
    expect(r.ingredients).toEqual([]);
    expect(has(r, "unreadable")).toBe(true);
  });
  it("covered text isn't read", async () => {
    const bytes = await draw((d) => { d.getPage(0).drawRectangle({ x: 0, y: 270, width: 300, height: 30, color: rgb(1, 0.9, 0.5) }); });
    expect(analyse(readPdf(pdfium, bytes, 150).pages, null, BASE).ingredients).toEqual([]);
  });
  it("a picture or outlined letters ask for OCR, and never clear", async () => {
    const bytes = await draw((d) => { for (let i = 0; i < 12; i++) d.getPage(0).drawSvgPath("M0 0 C1 3 2 3 4 0 L3 5 L1 5 Z", { x: 20 + i * 6, y: 100, color: rgb(0, 0, 0) }); });
    const { pages } = readPdf(pdfium, bytes, 150);
    expect(needsOcr(pages[0])).not.toBe("");
    expect(has(analyse(pages, [], BASE), "unreadable", "unknown")).toBe(true);
  });
  it("an empty page is 'couldn't check'", async () => {
    const r = analyse(readPdf(pdfium, await pdf([]), 100).pages, [], BASE);
    expect(r.verdict).toBe("unknown");
    expect(r.headline).toMatch(/Couldn't check/);
  });
  it("OCR words can't clear emphasis", async () => {
    const { pages } = readPdf(pdfium, await pdf(FULL), 150);
    const ocr = "Ingredients: sugar, wheat, rice.".split(" ").map((text, i) => ({ text, confidence: 95, page: 0, box: { x: 5 + i * 18, y: 20, w: 16, h: 2 } }));
    expect(has(analyse(pages, ocr, BASE), "allergen-emphasis", "unknown")).toBe(true);
  });
});

describe("hostile and broken files", () => {
  const bad = (b: Uint8Array) => expect(() => readPdf(pdfium, b, 72)).toThrow(PdfProblem);
  it("empty, text, zip and truncated files", async () => {
    bad(new Uint8Array()); bad(new TextEncoder().encode("hello")); bad(new Uint8Array([0x50, 0x4b, 3, 4]));
    bad(new TextEncoder().encode("%PDF-1.7\n")); bad(new TextEncoder().encode("%PDF-1.7\ntrailer<</Root 1 0 R>>"));
  });
  it("truncation at any point never crashes", async () => {
    const whole = await pdf(FULL);
    for (let k = 1; k < 20; k++) { try { readPdf(pdfium, whole.slice(0, Math.floor((whole.length * k) / 20)), 72); } catch (e) { expect(e).toBeInstanceOf(PdfProblem); } }
  });
  it("random damage never crashes", async () => {
    const whole = await pdf(FULL);
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let k = 0; k < 60; k++) {
      const b = whole.slice(); for (let i = 0; i < 40; i++) b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256);
      try { analyse(readPdf(pdfium, b, 72).pages, null, BASE); } catch (e) { expect(e).toBeInstanceOf(PdfProblem); }
    }
  });
  it("too many pages, huge pages", async () => {
    bad(await pdf([], 50, 50, undefined, (d) => { for (let i = 0; i < 13; i++) d.addPage(); }));
    bad(await pdf([], 9000, 100));
  });
  it("text that looks like HTML or a pattern stays text", async () => {
    const r = await list("<img src=x onerror=alert(1)>, ((((((((a+)+)+)+$, sugar, *wheat*" + ", aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa".repeat(6));
    expect(r.findings.length).toBeGreaterThan(0);
  });
  it("a rotated page reads the same", async () => {
    const turned = await pdf([...FULL, { text: "Ingredients: *wheat* flour, sugar.", y: 18 }], 120, 120, undefined, (d) => d.getPage(0).setRotation(degrees(90)));
    const p = readPdf(pdfium, turned, 100).pages;
    expect(ingredientLists(buildLabel(p, null)).map((f) => f.text)).toEqual(["wheat flour, sugar."]);
  });
  it("long lists finish quickly", async () => {
    const t = Date.now();
    await check([{ text: "Ingredients: " + "sugar (rice (salt, ".repeat(150), y: 10, size: 4 }]);
    expect(Date.now() - t).toBeLessThan(5000);
  });
  it("two columns stay apart", async () => {
    const r = await check([...FULL, { text: "Ingredients: sugar, *wheat*", y: 18 }, { text: "flour, salt.", y: 21.3 }, { text: "Our milk is fresh", x: 70, y: 18 }, { text: "from the cow", x: 70, y: 21.3 }]);
    expect(r.ingredients).toEqual(["sugar, wheat flour, salt."]);
  });
});

describe("every finding cites a real rule", () => {
  it("rules are complete", () => { for (const r of RULES) { expect(r.url).toMatch(/^https:/); expect(r.quote.length).toBeGreaterThan(2); expect(r.checked).toMatch(/^\d{1,2} \w+ \d{4}$/); } });
  it("no finding promises anything", async () => {
    for (const r of [await list("Sugar, whey, wheat, tahini, E202, flour."), await check([]), await swap("240g", null)]) for (const f of r.findings) {
      expect(RULES.some((x) => x.id === f.rule), f.rule).toBe(true);
      expect(f.title + f.detail + r.headline).not.toMatch(/\bcompliant\b|\bsafe\b|\bpass(ed|es)?\b|all clear|\bapproved\b/i);
    }
  });
});

