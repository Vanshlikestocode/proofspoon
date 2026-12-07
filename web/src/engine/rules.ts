export interface Rule { id: string; title: string; says: string; quote: string; source: string; cite: string; url: string; checked: string; basis: "GB guidance" | "EU text of the same article" }

const TG = "https://www.gov.uk/government/publications/food-allergen-labelling-and-information-requirements-technical-guidance/food-allergen-labelling-and-information-requirements-technical-guidance";
const GOV = "https://www.gov.uk/guidance/food-labelling-giving-food-information-to-consumers";
const EU = "https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20250401";
const NUT = "https://www.gov.uk/government/publications/technical-guidance-on-nutrition-labelling";
const D = "7 December 2026";
const tg = (id: string, title: string, says: string, quote: string, para: string): Rule => ({ id, title, says, quote, source: "FSA technical guidance, updated 3 November 2026", cite: `Paragraph ${para}`, url: TG, checked: D, basis: "GB guidance" });
const gov = (id: string, title: string, says: string, quote: string, cite = "Food labelling guidance"): Rule => ({ id, title, says, quote, source: "GOV.UK", cite, url: GOV, checked: D, basis: "GB guidance" });
const eu = (id: string, title: string, says: string, quote: string, cite: string): Rule => ({ id, title, says, quote, source: "Regulation 1169/2011", cite, url: EU, checked: D, basis: "EU text of the same article" });

/** Every check cites one of these. Quotes were read on the date shown; see docs/RULES.md for what still needs a human check. */
export const RULES: Rule[] = [
  tg("emphasis", "Allergens must stand out", "Each of the 14 allergens must look different from the rest of the ingredients list, every time it appears.", "by means of contrasting font, size, style or background colour", "58"),
  tg("reference", "Name the allergen plainly", "An ingredient made from an allergen must name that allergen.", "must be declared with a clear reference to milk", "42"),
  tg("cereal", "Name the cereal", "Wheat, rye, barley and oats are named one by one.", "using the specific name of the cereal", "29"),
  tg("nuts", "Name the nut; don't emphasise lookalikes", "Only eight nuts count. Chestnut, pine nut and coconut must not be emphasised.", "must not be emphasised within the ingredients", "43"),
  tg("sesame", "Tahini is sesame", "Products made from sesame must say sesame.", "must be clearly labelled with a reference to sesame", "47"),
  tg("soya", "Tofu and edamame are soya", "Less familiar soya foods must say soya.", "less common terms such as tofu or edamame may not be recognised", "39"),
  tg("fish", "Name fish, crustaceans and molluscs", "A species name needs its group beside it, such as cod (fish).", "cod (fish)", "35-36, 32-33, 52-53"),
  tg("peanut", "Say peanut", "Groundnut and monkey nut don't replace it.", "the term peanuts must be used", "37"),
  tg("sulphites", "Declare sulphites", "Needed above 10 mg per kg or litre. The artwork can't show the level.", "a clear declaration of sulphites and/or sulphur dioxide is always required", "49"),
  tg("statement", "No second allergen list", "When there's an ingredients list, a separate 'Contains' line isn't allowed.", "does not permit the voluntary use of allergen advisory statements", "71"),
  tg("gluten-free", "Gluten-free claims", "The food must have no more than 20 mg of gluten per kg.", "no more than 20 mg/Kg", "31"),
  tg("free-from", "Free-from and may-contain don't mix", "A free-from claim can't sit beside a may-contain for the same allergen.", "should not be used in conjunction with a 'free from' statement for the same allergen", "67"),
  tg("pal", "May-contain must be specific", "Name the allergen.", "should make specific reference to one or more of the 14 regulated allergens", "65"),
  eu("responsible", "The producer is responsible", "The business whose name is on the food answers for the label.", "the operator under whose name or business name the food is marketed", "Article 8(1)"),
  gov("particulars", "What every label must carry", "Name, ingredients, quantity, date, business name and address, and more.", "You must display the following information (mandatory information)"),
  gov("ingredients", "Ingredients list", "Headed 'ingredients', heaviest first.", "You must list the ingredients by weight"),
  gov("quid", "Show the percentage (QUID)", "Needed for an ingredient in the name, or shown in words or pictures.", "You must show a QUID if the ingredient: is in the name of the food"),
  gov("xheight", "Smallest type", "Lowercase letters at least 1.2 mm tall, or 0.9 mm if the largest face is under 80 cm².", "using a font with a minimum x-height of 1.2 millimetres"),
  { id: "quantity", title: "Metric quantity", says: "Net quantity in g, kg, ml or litres.", quote: "You must use metric measurements", source: "GOV.UK", cite: "Weights and measures", url: "https://www.gov.uk/weights-measures-and-packaging-the-law", checked: D, basis: "GB guidance" },
  { id: "qty-height", title: "Quantity figure height", says: "2 mm under 50 g or ml, 3 mm to 200, 4 mm to 1,000, 6 mm above. Packs labelled only under food rules may use the smaller type limit.", quote: "Minimum height of figures", source: "GOV.UK", cite: "Packaged Goods Regulations 2006 guidance, section 8", url: "https://www.gov.uk/government/publications/packaged-goods-regulations-2006", checked: D, basis: "GB guidance" },
  { id: "address", title: "UK address", says: "A postal address in the UK, Channel Islands or Isle of Man.", quote: "must include a UK address for the FBO", source: "GOV.UK", cite: "Food labelling guidance", url: GOV, checked: D, basis: "GB guidance" },
  eu("date", "Date wording", "'Best before' with a day, 'best before end' without one, or 'use by'.", "Best before end …", "Annex X"),
  eu("storage", "Use by needs storage advice", "A use-by date is followed by how to store the food.", "a description of the storage conditions which must be observed", "Annex X(2)"),
  { id: "lot", title: "Lot mark", says: "Most prepacked food carries a lot mark, or a day-and-month date that does the same job.", quote: "must carry lot or batch marking", source: "Business Companion (CTSI)", cite: "Date and lot marking, July 2026", url: "https://www.businesscompanion.info/en/quick-guides/food-and-drink/date-and-lot-marking-of-prepacked-food", checked: D, basis: "GB guidance" },
  { id: "nutrition", title: "Nutrition table", says: "Energy, fat, saturates, carbohydrate, sugars, protein and salt, in that order, per 100 g or 100 ml.", quote: "You must present the information in the following order", source: "Department of Health", cite: "Technical guidance on nutrition labelling, 2017", url: NUT, checked: D, basis: "GB guidance" },
  { id: "nutrition-exempt", title: "Small-producer exemption", says: "Fewer than 10 staff, small turnover, and selling direct or to local shops.", quote: "less than 10 employees and a turnover/balance sheet total of less than €2m", source: "Department of Health", cite: "Technical guidance on nutrition labelling, 2017", url: NUT, checked: D, basis: "GB guidance" },
  eu("energy", "Energy arithmetic", "Fat 37 kJ, carbohydrate 17, protein 17 and fibre 8 per gram.", "The energy value to be declared shall be calculated using the following conversion factors", "Annex XIV"),
  eu("additives", "Additives need a job title", "An additive is named by what it does, then its name or E number.", "designated by the name of that category", "Annex VII Part C"),
  eu("sweetener", "Sweetener wording", "'With sweetener(s)' beside the name, and a phenylalanine note for aspartame.", "with sweetener(s)", "Annex III"),
  eu("origin", "Origin", "Origin rules for meat, and wherever the pack could mislead. Not checked here.", "might mislead the consumer", "Article 26"),
  eu("alcohol", "Alcoholic strength", "Drinks over 1.2% have their own rules. Not checked here.", "% vol.", "Article 28, Annex XII"),
];
export const rule = (id: string): Rule => { const r = RULES.find((x) => x.id === id); if (!r) throw new Error(`No rule ${id}`); return r; };
