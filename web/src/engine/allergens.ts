/**
 * The 14 Annex II allergens, the words that mean them, and the words that only look like them.
 *  name   - the word itself counts as a clear reference and must be emphasised
 *  hidden - made from the allergen; the label must also say which allergen
 *  maybe  - often contains it; only the recipe can say
 */
export type Allergen = "gluten" | "crustaceans" | "eggs" | "fish" | "peanuts" | "soya" | "milk" | "nuts" | "celery" | "mustard" | "sesame" | "sulphites" | "lupin" | "molluscs";
export interface Term { allergen: Allergen; kind: "name" | "hidden" | "maybe"; re: RegExp; rule: string; say: string }

export const LABELS: Record<Allergen, string> = { gluten: "a cereal containing gluten", crustaceans: "crustaceans", eggs: "egg", fish: "fish", peanuts: "peanut", soya: "soya", milk: "milk", nuts: "nuts", celery: "celery", mustard: "mustard", sesame: "sesame", sulphites: "sulphites", lupin: "lupin", molluscs: "molluscs" };
const RULE: Record<Allergen, string> = { gluten: "cereal", crustaceans: "fish", eggs: "reference", fish: "fish", peanuts: "peanut", soya: "soya", milk: "reference", nuts: "nuts", celery: "reference", mustard: "reference", sesame: "sesame", sulphites: "sulphites", lupin: "reference", molluscs: "fish" };

// Words that can be glued to others ("wheatflour", "skimmedmilk") leave a side open.
const NAME: Record<Allergen, string> = {
  gluten: "wheat(?=s?\\b|[a-z]*(flour|meal|germ|bran|starch|en|sheaf|feed|gluten|fibre|protein)\\b)|\\brye(?=\\b|flour|meal|bread)|\\bbarley(?=\\b|malt|flour)|\\boat(?=s?\\b|meal|flour|bran|cake|flake|en\\b)",
  crustaceans: "\\bcrustaceans?\\b",
  eggs: "\\beggs?(?=\\b|white|yolk|powder)",
  fish: "\\bfish(?=\\b|meal|es\\b)",
  peanuts: "\\bpeanuts?\\b|\\bpea-nuts?\\b",
  soya: "\\bsoya?(?=\\b|beans?\\b|flour|milk|protein|lecithin)",
  milk: "milk(?=s?\\b|powder|fat|solids|protein)",
  nuts: "\\balmonds?\\b|\\bhazelnuts?\\b|\\bhazel nuts?\\b|\\bwalnuts?\\b|\\bcashews?\\b|\\bpecans?\\b|\\bbrazil nuts?\\b|\\bbrazils\\b|\\bpistachios?\\b|\\bmacadamias?\\b|\\bqueensland nuts?\\b",
  celery: "\\bceler(y|iac)\\b",
  mustard: "\\bmustards?(?=\\b|seed|flour)",
  sesame: "\\bsesame\\b",
  sulphites: "sul(ph|f)(ite|ur dioxide)s?\\b",
  lupin: "\\blupin(e|s|i)?\\b",
  molluscs: "\\bmollus[ck]s?\\b",
};
// Accepted by paragraph 41 as already saying "milk".
const DAIRY_NAMES = "\\b(?:butter|cream|yog(?:h)?o?urts?|cheeses?)(?=\\b|fat\\b|milk\\b)";

const HIDDEN: Record<Allergen, string> = {
  gluten: "dough-?nuts?|grape-?nuts|corn ?bread|soba|semolina|cous ?cous|bulg(u|h)?u?r|seitan|freekeh|farro|spelt|kamut|khorasan|einkorn|emmer|durum|farina|triticale|panko|bread ?crumbs?|rusks?|bread|toast|croutons?|filo|phyllo|puff pastry|shortcrust|pastry|pasta|spaghetti|macaroni|penne|lasagne|noodles?|udon|orzo|vermicelli|pitta|naan|chapatti|tortillas?|ciabatta|brioche|croissants?|biscuits?|cookies?|crackers?|wafers?|sponge|cake|digestives?|matzo|malt(?!odextrin)(ed)?( extract| vinegar| flour| syrup)?|beer|ale|lager|stout|muesli|granola|weetabix|couscous|batter|flour tortilla|gluten|graham|atta|maida|plain flour|self-raising flour|bread flour|fortified flour|wholemeal( flour)?|wholegrain flour|porridge|bran|shoyu|farine|yorkshire puddings?|stuffing|dumplings?|gnocchi|pretzels?",
  crustaceans: "prawns?|shrimps?|crabs?( ?meat)?|lobsters?|crayfish|crawfish|langoustines?|scampi|krill|belacan|shellfish",
  eggs: "albumen|albumin|ovalbumin|lysozyme|e1105|mayonnaise|mayo|meringues?|aioli|hollandaise|advocaat|ovomucoid|vitellin|globulin|egg-free noodles",
  fish: "anchov(y|ies)|cod|haddock|salmon|tuna|mackerel|sardines?|pilchards?|herrings?|kippers?|trout|sea ?bass|bass|bream|plaice|sole|halibut|hake|pollock|pollack|tilapia|basa|monkfish|whiting|sprats?|eels?|sturgeon|caviar|roe|surimi|isinglass|bonito|katsuobushi|dashi|nam pla|garum|colatura|worcester(shire)?( sauce)?|turbot|swordfish|carp|taramasalata|whitebait|coley|snapper|mullet|skate|omega-3 oil|gentleman's relish|bouillabaisse",
  peanuts: "groundnuts?|ground nuts?|monkey nuts?|arachis( oil)?|arachide|satay|beer nuts?|goobers?",
  soya: "tofu|edamame|miso|tempeh|natto|tamari|shoyu|okara|yuba|tvp|textured vegetable protein|bean curd|beancurd|teriyaki( sauce)?|hoisin( sauce)?|gochujang|doenjang|e426",
  milk: "wheys?|caseins?|caseinates?|lactose|lactalbumin|lactoglobulin|ghee|paneer|quark|curds?|kefir|skyr|fromage frais|creme fraiche|mascarpone|ricotta|mozzarella|parmesan|parmigiano(?: reggiano)?|cheddar|feta|halloumi|brie|camembert|gouda|edam|emmental|gruyere|stilton|manchego|pecorino|cantal|gorgonzola|roquefort|raclette|red leicester|wensleydale|double gloucester|caerphilly|lancashire|grana padano|provolone|comte|havarti|labneh|dulce de leche|lassi|bechamel|custard|fudge|toffee|buttercream|ice cream|gelato|whip(ped)? topping|white chocolate|dairy|junket|clotted|galactose|recaldent|rennet casein|milkfat|malai|khoya|mawa",
  nuts: "(?<!monkey |ground |beer |pea |pea-)nuts?|marzipan|praline|frangipane|nougat|gianduja|gianduia|amaretti|filberts?|cobnuts?|noisettes?|baklava|macaroons?|macarons?|mixed nuts?|nut (paste|butter|oil|flour|meal)|tree nuts?|nutella|amaretto|bakewell|turron|florentines?",
  celery: "celeri|apium",
  mustard: "dijon|piccalilli|wholegrain mustard|e724|colman'?s",
  sesame: "tahini|tahina|gingelly|gingelly oil|halva|halvah|hummus|houmous|humous|benne|til oil|gomasio|za'?atar|zaatar|dukkah|sesamol|simsim|furikake",
  sulphites: "e[ -]?22[0-8]\\w?|metabi?sul(ph|f)ite",
  lupin: "lupinus|tarwi|termis",
  molluscs: "mussels?|oysters?|squid( ink)?|calamari|octopus|clams?|scallops?|cockles?|whelks?|winkles?|snails?|escargots?|cuttlefish|abalone|periwinkles?|limpets?|razor ?clams?|nero di seppia|oyster sauce",
};
const MAYBE: [Allergen, string, string][] = [
  ["soya", "lecithins?(?! *\\()|e ?322", "Lecithin is usually soya, sunflower or egg."],
  ["soya", "hydroly[sz]ed vegetable protein|hvp|vegetable protein|textured protein", "Vegetable protein is often soya or wheat."],
  ["soya", "vegetable oils?(?! *\\()|mixed tocopherols", "The oil's source isn't named."],
  ["gluten", "(?<!· |rice |gram |maize |corn |chickpea |potato |tapioca |buckwheat |coconut |almond |lupin |soya |soy |teff |sorghum |cassava |rye |oat |barley |wheat |pea |lentil |chestnut |millet |quinoa |carob |flax |mustard |spelt |banana |hazelnut |besan |urid |urad |bean )\\bflour", "The label says flour but not which cereal."],
  ["gluten", "modified starch|(?<!maize |corn |potato |tapioca |rice )starch(?= *[,)]|$)|cereals?|breadcrumb coating|soy(a)? sauce(?! *\\()|soy sauce powder|seasoning|yeast extract(?! *\\()", "Often made with wheat or barley."],
  ["gluten", "corn ?flakes?|(rice|corn) crackers?", "Often made with wheat flour or barley malt."],
  ["gluten", "vinegar(?= *[,).]|$)|spirit vinegar", "Malt vinegar is made from barley."],
  ["sulphites", "wine|wine vinegar|cider(?! vinegar)|dried (apricots?|fruit|apples?|mango)|sultanas?|raisins?|glac[ea] cherr(y|ies)|glucose syrup|desiccated coconut|gelatine?|dried potato|candied|mixed peel|lemon juice|lime juice|horseradish|grape must|balsamic( vinegar)?|sausage meat|molasses", "Often carries sulphites."],
  ["celery", "vegetable (stock|bouillon)|stock( cube| powder)?|bouillon|mixed vegetables|vegetable powder|spices?(?= *[,).]|$)|mixed spices?|curry powder|garam masala|seasoning", "Stock, spice and seasoning mixes often contain celery or mustard."],
  ["milk", "milk chocolate(?= *[,).%]|$)|chocolate(?! *\\()|caramel(?! *\\()(?! colour)|flavourings?(?= *[,).]|$)|natural flavourings?|margarine|lactobacillus|live cultures?|cultures?", "May contain milk."],
  ["nuts", "pesto(?! *\\()", "Pesto often contains cashew."],
  ["fish", "gelatine?|omega-?3|fish gelatine", "The source isn't named."],
  ["gluten", "sausages?(?! *\\()|meatballs?(?! *\\()|burgers?(?! *\\()|stock", "Often contains wheat."],
];

const word = (s: string) => new RegExp(`(?<![a-z])(?:${s})(?![a-z])`, "gi");
export const TERMS: Term[] = [
  ...(Object.keys(NAME) as Allergen[]).map((a): Term => ({ allergen: a, kind: "name", re: new RegExp(NAME[a], "gi"), rule: RULE[a], say: LABELS[a] })),
  { allergen: "milk", kind: "name", re: new RegExp(DAIRY_NAMES, "gi"), rule: "reference", say: "milk" },
  ...(Object.keys(HIDDEN) as Allergen[]).map((a): Term => ({ allergen: a, kind: "hidden", re: word(HIDDEN[a]), rule: RULE[a], say: LABELS[a] })),
  ...MAYBE.map(([a, s, why]): Term => ({ allergen: a, kind: "maybe", re: word(s), rule: RULE[a], say: why })),
];

/** Looks like an allergen, isn't one. The captured part is blanked before matching; any real allergen outside it still counts. */
const PLANT = "coconut|almond|oats?|soya?|rice|hemp|cashew|pea|vegan|plant|dairy-free|dairy free|tiger ?nut";
const after = (who: string, what: string) => new RegExp(`(?<=(?<![a-z])(?:${who})[ -]+(?:based )?)(?:${what})(?![a-z])`, "gi");
const LOOKALIKES: RegExp[] = [
  // The space must be there: "coconutmilk" can't hide anything else, but "coconut, milk" is two ingredients.
  after(`${PLANT}|hazelnut|walnut|pistachio`, "milks?"), after(PLANT, "cream"),
  after(`${PLANT}|hazelnut|walnut|pistachio|peanut|cocoa|shea|apple|pumpkin|mango|kokum|sal|illipe`, "butter"),
  after(`${PLANT}`, "cheese|yog(?:h)?o?urts?"),
  /\bcoconutmilk\b|\bcreamed (?=coconut)|\bcream of (tartar|coconut)\b|\bcream soda\b|\bcream sherry\b|\bmilk thistle\b/gi,
  /\bbutter ?beans?\b|\bbutternut( squash)?\b|\bbutterscotch flavour\w*\b|\bbuttercup squash\b|\bbutterfly pea\b|\bbutterhead\b|\bbutter lettuce\b/gi,
  /\bbuckwheat\b|\bbuck wheat\b|\bwheatgrass-free\b/gi,
  /\bnutmeg\b|\bcoco-?nuts?\b|\bchestnuts?\b|\bwater ?chestnuts?\b|\bpine ?nuts?\b|\bpine kernels?\b|\btiger ?nuts?\b|\bnutritional yeast\b|\bcola nuts?\b|\bkola nuts?\b|\bbetel nuts?\b|\bsoap nuts?\b/gi,
  /\begg ?plants?\b|\begg ?fruit\b|\bvegan egg\b|\begg replacer\b|\begg-free\b/gi,
  /\boyster mushrooms?\b|\bking oyster\b|\bcrab ?apples?\b|\bvegan (prawn|fish|tuna|salmon)\w*\b|\bprawn cocktail flavour\w*\b|\boyster plant\b/gi,
  /\blactic acid\b|\blactates?\b|\bcalcium lactate\b|\bsodium lactate\b|\blactitol\b|\blactylates?\b/gi,
  /\b(wheat[- ])?glucose syrups?( \((from )?wheat\))?|\b(wheat )?dextrose\b|\b(wheat )?maltodextrin\b|\bmaltitol\b|\bmaltose\b|\bisomalt\b|\bmalt-free\b|\bcalcium malt\w*\b/gi,
  /\b(corn|maize|rice|buckwheat|glass|sweet potato|konjac|mung bean|chickpea|lentil) (tortillas?|noodles?|pasta|cakes?|bran|vermicelli|semolina|biscuits?)\b|\brice paper\b|\brice cakes?\b|\bfish-?less\b|\bcake decorations?\b|\bsole\b(?= (trader|use))/gi,
  /\bcod ?liver-free\b|\bbass ?ale-free\b|\bcarpet\b|\bskate ?board\b|\bginger (beer|ale)\b|\broot beer\b|\bbeer ?root\b/gi,
  /\bsul(ph|f)(ate|ide)s?\b|\bcream colou?r\b|\bmuscle\b|\bshellfish-free\b|\blupin-free\b|\bmustard greens?-free\b/gi,
  /\brice bran\b|\bmilled\b|\bmilkweed\b|\bmalted? ?(rice|maize|corn)\b|\bspelta\b|\bsemolina \((maize|corn|rice)\)/gi,
];
/** These must not be emphasised as if they were allergens (paragraph 43). */
export const NOT_TO_EMPHASISE = /\b(coconuts?|chestnuts?|pine ?nuts?)\b/gi;

/** Blanked as lookalikes too, but the recipe has to settle them. */
const AMBIGUOUS: Term[] = [
  { allergen: "milk", kind: "maybe", re: after("coconut|almond|cashew|oats?|rice|hemp|pea|tiger ?nut", "cheese|yog(?:h)?o?urts?"), rule: "reference", say: "It may be a dairy product with a flavour." },
  { allergen: "soya", kind: "maybe", re: /\bfully refined soya?(?: ?beans?)? (?:oil|fat)\b/gi, rule: "soya", say: "Only fully refined soya oil is let off." },
];
LOOKALIKES.push(AMBIGUOUS[1].re);

export const blank = (s: string) => LOOKALIKES.reduce((t, re) => t.replace(re, (x) => "·".repeat(x.length)), s)
  // Footnote numbers: "milk1" is milk.
  .replace(/(?<=[a-z]{3})\d{1,2}(?![a-z\d])/gi, (x) => " ".repeat(x.length));

export interface Hit { term: Term; from: number; to: number; text: string }

/** All allergen words in a text. Offsets are into the text given. */
export function findAllergens(text: string): Hit[] {
  const masked = blank(text);
  const hits: Hit[] = [];
  for (const term of TERMS) for (const m of masked.matchAll(term.re)) {
    if (!m[0].trim()) continue;
    hits.push({ term, from: m.index, to: m.index + m[0].length, text: text.slice(m.index, m.index + m[0].length) });
  }
  for (const term of AMBIGUOUS) for (const m of text.matchAll(term.re)) hits.push({ term, from: m.index, to: m.index + m[0].length, text: m[0] });
  // "egg" inside "egg mayonnaise": keep both. Drop hidden or maybe hits that sit inside a longer hit for the same allergen.
  return hits.filter((h) => !hits.some((o) => o !== h && o.term.allergen === h.term.allergen && o.from <= h.from && o.to >= h.to && (o.to - o.from > h.to - h.from) && !(h.term.kind === "name")))
    .sort((a, b) => a.from - b.from);
}

const SAFE = new Set((
  "water sugar salt pepper black white sea rock cane demerara muscovado caster icing brown golden raw organic dried fresh frozen ground whole wholegrain chopped diced sliced crushed roasted toasted smoked cooked powder powdered flakes paste puree concentrate concentrated from juice extract oil oils syrup rapeseed sunflower olive extra virgin palm coconut vegetable avocado corn maize potato potatoes tapioca rice starch modified cornflour " +
  "tomato tomatoes onion onions shallot shallots garlic ginger chilli chillies chili carrot carrots leek leeks spinach kale cabbage cauliflower broccoli pea peas bean beans kidney haricot cannellini butterbean chickpea chickpeas lentil lentils pumpkin squash courgette aubergine cucumber beetroot turnip swede parsnip radish lettuce mushroom mushrooms pepper peppers jalapeno capers olives artichoke asparagus fennel sweetcorn sweet " +
  "apple apples pear pears plum plums damson damsons cherry cherries strawberry strawberries raspberry raspberries blackberry blackberries blueberry blueberries blackcurrant blackcurrants redcurrant redcurrants cranberry cranberries gooseberry gooseberries rhubarb orange oranges lemon lemons lime limes grapefruit mango mangoes pineapple banana bananas apricot apricots peach peaches fig figs date dates prune prunes raisin raisins sultana sultanas currant currants grape grapes elderflower elderberry passionfruit passion fruit pomegranate kiwi melon peel zest quince sloe " +
  "basil oregano thyme rosemary sage parsley coriander cumin turmeric paprika cinnamon clove cloves nutmeg mace cardamom allspice bay leaf leaves mint dill tarragon chive chives saffron star anise fenugreek marjoram caraway cayenne vanilla bean pod seed seeds herbs herb spice spices mixed curry " +
  "cocoa mass solids coffee tea honey molasses treacle maple agave date glucose fructose dextrose maltodextrin inulin chicory fibre psyllium husk poppy linseed flaxseed chia hemp quinoa millet buckwheat teff polenta cornmeal gram flour besan " +
  "vinegar cider wine balsamic spirit yeast bicarbonate soda sodium potassium calcium magnesium carbonate carbonates diphosphates phosphate raising agent agents baking cream tartar acid acids acidity regulator citric ascorbic malic tartaric lactic acetic citrate citrates pectin pectins gelling thickener stabiliser stabilisers xanthan guar gum locust agar carrageenan emulsifier emulsifiers mono and diglycerides of fatty preservative preservatives sorbate benzoate antioxidant antioxidants colour colours carotene carotenes curcumin annatto anthocyanins lecithin sunflower firming chloride anti caking " +
  "beef pork chicken turkey lamb duck bacon ham venison meat fat pigs liver sausage casing collagen nitrite nitrate stock gelatine gelatin nutritional iron niacin thiamin riboflavin vitamin b1 b2 b3 b12 c d e folic " +
  "in with a an the or as to for contains less than minimum natural naturally flavouring flavourings flavour flavored smoke sustainable fairtrade certified rainforest alliance uk british scottish welsh english free range skimmed semi powdered pasteurised unpasteurised rehydrated reconstituted varying proportions proportion adds trivial amount fortified blend mix filling topping icing sauce dressing marinade coating base glaze of which pine nuts chestnuts chestnut nut kernel kernels pieces chunks cubes whole half halves segments stoned pitted unsalted salted red green yellow purple white dark light mild hot strong mature plain refined unrefined cold pressed hydrogenated fully shea sal butter milk cocoa desiccated creamed matter solids"
).split(/\s+/));

/** Mixtures that can hold any allergen, when the label doesn't say what's in them. */
const VAGUE = /\b(sauces?|pastes?|dressing|icing|coating|topping|filling|marinade|glaze|base|mix|blend|curry|flours?|starch(es)?|seeds?|seed mix|vegetables|creamed \w+|natural flavou?rs?|flavou?rs?|nuts? (pieces|kernels?))\s*$/i;
const CLEAR = /\b(tomato|garlic|ginger|chill?i|onion|date|vanilla|cocoa|olive|fruit|apple|lemon|beetroot|tamarind|fig) (pastes?|sauces?)\s*$|\b(poppy|sunflower|pumpkin|chia|hemp|linseed|flax|cumin|coriander|fennel|caraway|nigella|cardamom|pomegranate|onion|fenugreek|vanilla) seeds?\s*$|\b(rice|corn|maize|gram|potato|tapioca|buckwheat|chickpea|cassava|millet|quinoa|teff|sorghum|coconut|chestnut|besan|pea|lentil) (flour|starch)\s*$|\bcreamed coconut\s*$/i;
/** Ingredients neither dictionary knows. A gap in our list must be visible, never silent. */
export function unknownIngredients(text: string): string[] {
  const masked = blank(text);
  const out = new Set<string>();
  let at = 0;
  for (const part of text.split(/[,;()[\]:.]|\band\b|&/i)) {
    const from = text.indexOf(part, at); at = from + part.length;
    const m = masked.slice(from, at);
    // One known word mustn't hide an unknown one beside it.
    const rest = TERMS.reduce((t, { re }) => t.replace(re, (x) => " ".repeat(x.length)), m);
    const clean = rest.replace(/\d+([.,]\d+)?\s*%?|[%*†‡<>·"'°]/g, " ").trim();
    const odd = clean.toLowerCase().split(/[\s/-]+/).filter((w) => w.length > 1 && /[a-z]/.test(w) && !SAFE.has(w) && !SAFE.has(w.replace(/s$/, "")) && !SAFE.has(w + "s") && !/^e\d{3}/.test(w));
    const vague = rest === m && !/^\s*[([]/.test(text.slice(at)) && VAGUE.test(clean) && !CLEAR.test(part.trim());
    if (odd.length || vague) out.add(part.trim().replace(/\s+/g, " "));
  }
  return [...out];
}
