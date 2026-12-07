import { describe, expect, it } from "vitest";
import { list } from "./helpers";
import { findAllergens, unknownIngredients, type Allergen } from "../src/engine/allergens";

const allergenProblems = async (text: string) => (await list(text)).findings.filter((f) => f.check.startsWith("allergen") && f.status === "problem").map((f) => f.target?.toLowerCase());

const PLAIN: [Allergen, string][] = [["gluten", "wheat flour"], ["gluten", "rye"], ["gluten", "barley"], ["gluten", "oats"], ["gluten", "oatmeal"], ["crustaceans", "prawns (crustaceans)"], ["eggs", "egg"], ["eggs", "eggs"], ["fish", "cod (fish)"], ["peanuts", "peanuts"], ["soya", "soya"], ["soya", "soybeans"], ["milk", "milk"], ["milk", "skimmed milk powder"], ["milk", "butter"], ["nuts", "almonds"], ["nuts", "hazelnuts"], ["nuts", "walnuts"], ["nuts", "cashews"], ["nuts", "pecans"], ["nuts", "brazil nuts"], ["nuts", "pistachios"], ["nuts", "macadamias"], ["celery", "celery"], ["celery", "celeriac"], ["mustard", "mustard seeds"], ["sesame", "sesame seeds"], ["sulphites", "sodium metabisulphite"], ["sulphites", "sulphur dioxide"], ["lupin", "lupin flour"], ["molluscs", "squid (mollusc)"], ["gluten", "wheatflour"], ["milk", "skimmedmilk"], ["gluten", "Wheat"], ["soya", "soyabeans"]];
describe("each allergen, not emphasised, is a problem", () => {
  it.each(PLAIN)("%s: %s", async (a, word) => {
    const r = await list(`Sugar, rice, ${word}, salt, apples, dates.`);
    expect(r.findings.some((f) => f.check === "allergen-emphasis" && f.status === "problem"), JSON.stringify(r.findings.map((f) => f.title))).toBe(true);
    expect(findAllergens(word).some((h) => h.term.allergen === a)).toBe(true);
  });
});

const HIDDEN = ["whey powder", "casein", "sodium caseinate", "lactose", "ghee", "paneer", "quark", "mozzarella", "tahini", "semolina", "couscous", "bulgur", "seitan", "spelt flour", "kamut", "malt extract", "breadcrumbs", "tofu", "miso", "edamame", "tempeh", "albumen", "lysozyme", "mayonnaise", "anchovies", "cod", "mackerel", "surimi", "Worcester sauce", "prawns", "crab", "mussels", "squid", "oyster sauce", "groundnut oil", "monkey nuts", "marzipan", "praline", "gingelly oil", "halva", "E223", "dijon"];
describe("a food made from an allergen must say so", () => {
  it.each(HIDDEN)("%s", async (word) => {
    for (const w of [word, `*${word}*`]) {
      const r = await list(`Sugar, rice, ${w}, salt, apples, dates.`);
      expect(r.findings.some((f) => f.check === "allergen-reference" && f.status === "problem"), w + JSON.stringify(r.findings.map((f) => f.title))).toBe(true);
    }
  });
  it.each(["tahini (*sesame*)", "whey powder (*milk*)", "durum *wheat* semolina", "casein (from *milk*)", "cod (*fish*)", "*fish* (cod)", "tofu (*soya* beans, water)", "prawns (*crustaceans*)", "couscous (*wheat*)", "spelt (*wheat*) flour", "*barley* malt extract", "butter (*milk*)", "marzipan (sugar, *almonds*)", "Worcester sauce (water, anchovies (*fish*), sugar)", "*egg* mayonnaise"])("accepts %s", async (w) => {
    expect(await allergenProblems(`Sugar, rice, ${w}, salt, apples.`)).toEqual([]);
  });
  it("a reference that isn't emphasised is still a problem", async () => expect(await allergenProblems("Sugar, tahini (sesame), salt, rice.")).toEqual(["sesame"]));
  it("a reference in another ingredient doesn't count", async () => expect(await allergenProblems("Sugar, *milk* powder, rice, whey powder, salt.")).toEqual(["whey"]));
  it("emphasising the wrong word is a problem", async () => expect(await allergenProblems("Sugar, wheat *flour*, salt, rice, apples.")).toEqual(["wheat"]));
  it("every mention counts", async () => expect(await allergenProblems("Sugar, *wheat* flour, rice (contains wheat), salt.")).toEqual(["wheat"]));
  it("an all-bold list isn't emphasis", async () => expect((await allergenProblems("*Sugar, wheat flour, rice, milk powder, salt.*")).length).toBeGreaterThan(0));
  it("an all-capitals list isn't emphasis", async () => expect((await allergenProblems("SUGAR, WHEAT FLOUR, RICE, MILK POWDER, SALT.")).length).toBeGreaterThan(0));
  it("capitals in a lowercase list are emphasis", async () => expect(await allergenProblems("Sugar, WHEAT flour, rice, MILK powder, salt.")).toEqual([]));
  it("mends words split across lines", async () => {
    const r = await list("Sugar, rice, sunflower oil, dates, apples, hazel-", [{ text: "nuts, salt.", y: 21.2 }]);
    expect(r.findings.some((f) => f.check === "allergen-emphasis" && f.target === "hazelnuts")).toBe(true);
  });
});

describe("lookalikes aren't allergens", () => {
  it.each(["coconut milk", "coconut cream", "cocoa butter", "shea butter", "buckwheat flour", "butter beans", "butternut squash", "nutmeg", "pine nuts", "chestnuts", "water chestnuts", "cream of tartar", "lactic acid", "sodium lactate", "dextrose", "wheat glucose syrup", "maltodextrin", "rice flour", "gram flour", "oyster mushrooms", "eggplant", "milk thistle", "rice noodles", "maltitol", "ginger beer", "coconut yoghurt", "lactitol"])("%s", async (w) => {
    expect(await allergenProblems(`Sugar, rice, ${w}, salt, apples, dates.`)).toEqual([]);
  });
  it.each([["almond milk", "nuts"], ["oat milk", "gluten"], ["soya cream", "soya"], ["peanut butter", "peanuts"], ["cashew cheese", "nuts"]])("%s still counts as %s", (w, a) => {
    expect(findAllergens(w).filter((h) => h.term.kind !== "maybe").map((h) => h.term.allergen)).toEqual([a]);
  });
  it("a lookalike doesn't hide the allergen beside it", () => {
    for (const s of ["coconut, milk", "cocoa, butter", "coconut milk (milk)", "coconut (milk)"]) expect(findAllergens(s).some((h) => h.term.allergen === "milk"), s).toBe(true);
  });
  it("coconut in bold is a problem", async () => expect(await allergenProblems("Sugar, *coconut*, salt, rice, dates.")).toEqual(["coconut"]));
});

describe("nothing is skipped silently", () => {
  it("lists ingredients it doesn't know", () => {
    expect(unknownIngredients("Sugar, frobnicated zib, salt")).toEqual(["frobnicated zib"]);
    expect(unknownIngredients("Sugar, sunflower oil, salt, coconut milk")).toEqual([]);
  });
  it("asks about flour with no cereal, lecithin and plain chocolate", async () => {
    for (const w of ["flour", "lecithin", "chocolate", "soy sauce"]) expect((await list(`Sugar, ${w}, salt, rice.`)).findings.some((f) => f.check.startsWith("allergen")), w).toBe(true);
  });
  it("flags unbalanced brackets", async () => expect((await list("Sugar, rice (salt, dates.")).findings.some((f) => /read to the end/.test(f.title))).toBe(true));
});

describe("statements and claims", () => {
  const ing = "Sugar, *wheat* flour, *milk* powder, rice, salt.";
  it.each(["Contains: wheat and milk.", "Allergens: wheat, milk", "CONTAINS WHEAT, MILK"])("%s isn't allowed beside a list", async (t) => expect((await list(ing, [{ text: t, y: 44 }])).findings.some((f) => f.check === "allergen-statement" && f.status === "problem")).toBe(true));
  it.each(["For allergens, see ingredients in bold.", "May contain nuts.", "Contains naturally occurring sugars."])("%s is fine", async (t) => expect((await list(ing, [{ text: t, y: 44 }])).findings.some((f) => f.check === "allergen-statement")).toBe(false));
  it.each(["Gluten free", "Dairy-free", "Suitable for vegans: 100% vegan"])("%s clashes", async (t) => expect((await list(ing, [{ text: t, y: 44 }])).findings.some((f) => f.check === "allergen-claim" && f.status === "problem")).toBe(true));
  it("a claim that nothing contradicts is never cleared", async () => expect((await list("Sugar, rice, salt.", [{ text: "Gluten free", y: 44 }])).findings.find((f) => f.check === "allergen-claim")?.status).toBe("unknown"));
  it("an allergen in the name but not the list", async () => expect((await list("Sugar, rice, salt.", [{ text: "With crunchy walnuts", y: 44, size: 14 }])).findings.some((f) => f.check === "allergen-missing" && f.target === "walnuts")).toBe(true));
});
