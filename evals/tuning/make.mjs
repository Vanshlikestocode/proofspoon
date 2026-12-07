// Tuning labels (used while writing the checks) and the demo samples. Run: node make.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
const here = new URL(".", import.meta.url).pathname, web = here + "../../web/";
const r = createRequire(web + "package.json");
const { chromium } = r("@playwright/test");
const face = (n, w) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`${web}node_modules/@fontsource/${n}/files/${n}-latin-${w}-normal.woff2`).toString("base64")})}`;
const FONTS = face("karla", 400) + face("karla", 700) + face("bitter", 400) + face("bitter", 700) + face("young-serif", 400);

const nutr = (o = {}) => { const v = { fat: 12.4, sat: 3.1, carb: 48.2, sug: 21.5, fib: 4.1, pro: 8.3, salt: 0.6, ...o };
  const kj = v.kj ?? Math.round(37 * v.fat + 17 * v.carb + 17 * v.pro + 8 * (v.fib || 0)), kc = v.kc ?? Math.round(9 * v.fat + 4 * v.carb + 4 * v.pro + 2 * (v.fib || 0));
  return [["Energy", v.energy ?? `${kj}kJ / ${kc}kcal`], ["Fat", v.fat + "g"], ["of which saturates", v.sat + "g"], ["Carbohydrate", v.carb + "g"], ["of which sugars", v.sug + "g"], ...(v.fib ? [["Fibre", v.fib + "g"]] : []), ["Protein", v.pro + "g"], ["Salt", v.salt + "g"]]; };

const base = { font: "karla", ink: "#23201c", paper: "#fff", band: "#c9472b", on: "#fff", art: "", w: 150, h: 95, pt: 7.4, brand: "Hobbin & Fell", qty: "240g", date: "Best before: see lid", store: "Store in a cool, dry place.", addr: "Hobbin & Fell Ltd, 4 Tannery Yard, Kirkby, CA9 4ZZ", advice: "For allergens, see ingredients in <b>bold</b>.", per: "Per 100g", table: nutr(), blurb: "", css: "", faults: [], pictured: [] };
const html = (s) => `<!doctype html><style>${FONTS}@page{size:${s.w}mm ${s.h}mm;margin:0}*{box-sizing:border-box;margin:0}body{width:${s.w}mm;height:${s.h}mm;font-family:${s.font};color:${s.ink};background:${s.paper};font-size:${s.pt}pt;line-height:1.28;display:grid;grid-template-columns:44% 1fr;-webkit-print-color-adjust:exact}
.f{background:${s.band};color:${s.on};padding:8mm 6mm 6mm;display:flex;flex-direction:column}.f .b{font-weight:700;font-size:10pt}.f h1{font:400 ${s.big ?? 25}pt/1.02 young-serif;margin:3mm 0}.f .n{font-weight:700;font-size:10pt}.f .q{margin-top:auto;font-weight:700;font-size:20pt}.f svg{width:100%;flex:1;min-height:0;margin:2mm 0}
.r{padding:6mm;display:flex;flex-direction:column;gap:2mm}table{border-collapse:collapse;width:62%}td{border-bottom:.2mm solid currentColor;padding:.25mm 0}td+td{text-align:right}${s.css}</style>
<div class=f><div class=b>${s.brand}</div><h1>${s.title}</h1><div class=n>${s.name}</div>${s.art}${s.blurb ? `<p>${s.blurb}</p>` : ""}<div class=q>${s.qty}</div></div>
<div class=r>${s.ing ? `<p class=i>${s.ing}</p>` : ""}${s.extra ?? ""}${s.advice ? `<p>${s.advice}</p>` : ""}${s.table ? `<table><tr><td><b>Typical values</b><td>${s.per}</tr>${s.table.map(([a, b]) => `<tr><td>${a}<td>${b}`).join("")}</table>` : ""}<p>${s.store}</p><p>${s.date}</p><p>${s.addr}</p></div>`;

const I = (x) => `<b>Ingredients:</b> ${x}`;
const oats = { title: "Maple & Pecan", name: "Maple and pecan granola", qty: "350g", ing: I("<b>Oats</b> (52%), maple syrup (14%), <b>pecan nuts</b> (11%), sunflower oil, pumpkin seeds, coconut oil, sea salt, cinnamon.") };
const dip = { title: "Beetroot Houmous", name: "Chickpea and beetroot dip", qty: "180g", band: "#7d1f4b", date: "Use by: see lid", store: "Keep refrigerated below 5°C. Eat within 2 days of opening.", ing: I("Chickpeas (48%), beetroot (22%), rapeseed oil, tahini (<b>sesame</b>), lemon juice, garlic, salt, cumin."), table: nutr({ fat: 14.1, sat: 1.4, carb: 11.2, sug: 2.6, fib: 4.8, pro: 5.6, salt: 0.8 }) };
const bisc = { title: "Cheddar Oatcakes", name: "Cheddar cheese oatcakes", qty: "150g", band: "#27496b", ing: I("<b>Oatmeal</b> (61%), Cheddar cheese (<b>milk</b>) (15%), <b>wheat</b> flour, palm oil, raising agent: sodium bicarbonate, salt.") };
const curry = { title: "Red Lentil Dal", name: "Red lentil dal with coconut milk", qty: "400g", band: "#d08a1d", on: "#22170a", ing: I("Water, red lentils (24%), coconut milk (18%), tomatoes, onion, rapeseed oil, ginger, garlic, <b>mustard</b> seeds, turmeric, cumin, salt."), table: nutr({ fat: 5.4, sat: 3, carb: 14.2, sug: 2.4, fib: 3.3, pro: 5.9, salt: 0.7 }) };
const buck = { title: "Buckwheat & Cocoa", name: "Buckwheat and cocoa butter crispbread", qty: "120g", band: "#4d3b2f", ing: I("Buckwheat flour (71%), cocoa butter (9%), chestnut flour, butternut squash powder, nutmeg, cream of tartar, sea salt.") };
const fish = { title: "Smoked Mackerel Pâté", name: "Smoked mackerel pâté", qty: "130g", band: "#1f5a5e", date: "Use by: see lid", store: "Keep refrigerated below 5°C.", ing: I("Smoked mackerel (<b>fish</b>) (58%), full fat soft cheese (<b>milk</b>), butter (<b>milk</b>), lemon juice, horseradish, black pepper."), table: nutr({ fat: 31, sat: 12, carb: 1.2, sug: 1.1, fib: 0, pro: 14, salt: 1.2 }) };
const F = (check, target, note = "") => ({ check, target, note });
const T = (t, f) => t.map(f);

const specs = [
  ["t01", oats], ["t02", dip], ["t03", bisc], ["t04", curry], ["t05", buck], ["t06", fish],
  ["t07", oats, { ing: I("Oats (52%), maple syrup (14%), <b>pecan nuts</b> (11%), sunflower oil, pumpkin seeds."), faults: [F("allergen-emphasis", "Oats")] }],
  ["t08", dip, { ing: I("Chickpeas (48%), beetroot (22%), rapeseed oil, tahini, lemon juice, garlic, salt, cumin."), faults: [F("allergen-reference", "tahini")] }],
  ["t09", bisc, { ing: I("<b>Oatmeal</b> (61%), Cheddar cheese (<b>milk</b>) (15%), <b>wheat</b> flour, whey powder, palm oil, salt."), faults: [F("allergen-reference", "whey")] }],
  ["t10", bisc, { advice: "Contains: oats, milk and wheat.", faults: [F("allergen-statement", "Contains")] }],
  ["t11", curry, { name: "Vegan red lentil dal with ghee", ing: I("Water, red lentils (24%), ghee (<b>milk</b>) (6%), tomatoes, onion, <b>mustard</b> seeds, salt."), faults: [F("allergen-claim", "vegan")] }],
  ["t12", fish, { ing: I("Smoked mackerel (58%), full fat soft cheese (<b>milk</b>), butter (<b>milk</b>), lemon juice, black pepper."), faults: [F("allergen-reference", "mackerel")] }],
  ["t13", oats, { pt: 5.6, faults: [F("xheight", "")] }],
  ["t14", oats, { css: ".f .q{font-size:8pt}", faults: [F("qty-height", "350g")] }],
  ["t15", oats, { ing: I("<b>Oats</b>, maple syrup, <b>pecan nuts</b>, sunflower oil."), faults: [F("quid", "pecan"), F("quid", "maple")] }],
  ["t16", dip, { date: "Sell by: see lid", faults: [F("date-wording", "Sell by")] }],
  ["t17", oats, { date: "Best before end: 12 March 2027", faults: [F("date-wording", "end")] }],
  ["t18", oats, { date: "Best before: March 2028", faults: [F("date-wording", "Best before")] }],
  ["t19", dip, { store: "Serve with warm flatbread.", faults: [F("storage", "")] }],
  ["t20", oats, { table: T(nutr(), (x) => x).reverse(), faults: [F("nutr-order", "")] }],
  ["t21", oats, { table: nutr({ energy: "450kcal" }), faults: [F("nutr-units", "kJ"), F("nutr-arith", "energy")].slice(0, 1) }],
  ["t22", oats, { table: nutr({ kj: 1900, kc: 300 }), faults: [F("nutr-arith", "")] }],
  ["t23", oats, { table: nutr({ sat: 15 }), faults: [F("nutr-arith", "saturates")] }],
  ["t24", oats, { table: nutr().filter((x) => x[0] !== "Protein"), faults: [F("nutr-missing-row", "protein")] }],
  ["t25", oats, { table: null, faults: [F("part-nutrition", "")] }],
  ["t26", oats, { addr: "www.hobbinandfell.example", faults: [F("part-address", "")] }],
  ["t27", oats, { qty: "12 oz", faults: [F("part-quantity", "")] }],
  ["t28", oats, { date: "", faults: [F("part-date", "")] }],
  ["t29", oats, { ing: "", faults: [F("part-ingredients", "")] }],
  ["t30", oats, { ing: I("<b>Oats (52%), maple syrup (14%), pecan nuts (11%), sunflower oil, sea salt.</b>"), faults: [F("allergen-emphasis", "")] }],
  ["t31", oats, { ing: "<b>Ingredients:</b> <u>Oats</u> (52%), maple syrup (14%), <u>pecan nuts</u> (11%), sunflower oil.", advice: "For allergens, see underlined ingredients." }],
  ["t32", oats, { ing: "Ingredients: OATS (52%), maple syrup (14%), PECAN NUTS (11%), sunflower oil.", advice: "For allergens, see ingredients in CAPITALS." }],
  ["t33", oats, { css: ".f{grid-column:2;grid-row:1}.r{grid-column:1;grid-row:1}", paper: "#17233a", ink: "#f4e9d0", font: "bitter", pt: 7 }],
  ["t34", oats, { title: "Walnut & Maple", name: "Walnut and maple granola", ing: I("<b>Oats</b> (52%), maple syrup (14%), sunflower oil, sea salt."), faults: [F("allergen-missing", "walnut")] }],
  ["t35", curry, { ing: I("Water, red lentils (24%), coconut milk (18%), soy sauce (water, soya beans, wheat, salt), celeriac, onion, <b>mustard</b> seeds."), faults: [F("allergen-emphasis", "soy"), F("allergen-emphasis", "wheat"), F("allergen-emphasis", "celeriac")] }],
  ["t36", oats, { hide: true, css: ".i{position:relative}.i:after{content:'';position:absolute;inset:0;background:#fff}", faults: [F("unreadable", "")] }],
  ["t37", oats, { raster: true, faults: [F("unreadable", "")] }],
  ["t38", bisc, { ing: I("<b>Oatmeal</b> (61%), Cheddar cheese (<b>milk</b>) (15%), <b>wheat</b> flour, colour: E160b, E202, salt."), faults: [] }],
];
// The three demo labels on the site.
const sprig = `<svg viewBox="0 0 120 70" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 62C34 40 70 30 112 8"/><path d="M34 45c-4-14 2-22 10-28 4 12 0 20-10 28ZM34 45c12 8 22 6 30 0-8-8-18-8-30 0ZM62 31c-3-12 3-20 11-25 3 11-1 19-11 25ZM62 31c11 7 20 5 28-1-8-7-17-6-28 1Z" fill="currentColor" fill-opacity=".22"/></svg>`;
const samples = {
  granola: { ...base, ...oats, art: sprig, ing: I("<b>Oats</b> (52%), maple syrup (14%), pecan nuts (11%), whey crisps (rice flour, whey powder), sunflower oil, coconut oil, sea salt."), table: nutr({ kj: 1720 }), addr: "Hobbin & Fell Ltd, 4 Tannery Yard, Kirkby, CA9 4ZZ" },
  houmous: { ...base, ...dip, art: sprig, pt: 5.9, ing: I("Chickpeas (48%), beetroot, rapeseed oil, tahini, lemon juice, garlic, salt, cumin."), advice: "Contains: sesame.", date: "Expiry: see lid" },
  oatcakes: { ...base, ...bisc, art: sprig },
};

const cached = homedir() + "/Library/Caches/ms-playwright/chromium-1228";
let browser; try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: "chrome" }); } void cached; void existsSync;
const page = await browser.newPage({ deviceScaleFactor: 6 });
const print = async (s, path) => {
  await page.setContent(html(s)); await page.evaluate(() => document.fonts.ready);
  if (s.raster) { const el = page.locator(".i"); const png = (await el.screenshot()).toString("base64"); const b = await el.boundingBox(); await el.evaluate((e, [png, w]) => { e.innerHTML = `<img src="data:image/png;base64,${png}" style="width:${w}px;display:block">`; }, [png, b.width]); }
  await page.pdf({ path, width: s.w + "mm", height: s.h + "mm", printBackground: true, pageRanges: "1" });
};
const truth = [];
for (const [id, a, b = {}] of specs) { const s = { ...base, ...a, ...b }; await print(s, `${here}pdf/${id}.pdf`); truth.push({ id, pdf: `pdf/${id}.pdf`, pack: { foodName: s.name, largestFaceCm2: (s.w * s.h) / 100, pictured: s.pictured }, faults: s.faults }); }
for (const [k, s] of Object.entries(samples)) await print(s, `${web}public/samples/${k}.pdf`);
writeFileSync(here + "truth.json", JSON.stringify(truth, null, 1));
await browser.close();
