// Makes the demo honey jar's label: the PDF the checks read, and a close-up of its ingredients for the 3D scene.
// Run from web/: node scripts/hero/label.mjs && npx tsx scripts/samples.mts
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import sharp from "sharp";
const face = (n, w) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${n}/files/${n}-latin-${w}-normal.woff2`).toString("base64")})}`;
const W = 132, H = 60;
// The seal: a pecan engraved in lines, inside rays.
const rays = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, r1 = 31, r2 = i % 2 ? 37 : 43; return `M${50 + Math.cos(a) * r1} ${50 + Math.sin(a) * r1}L${50 + Math.cos(a) * r2} ${50 + Math.sin(a) * r2}`; });
const grain = Array.from({ length: 9 }, (_, i) => { const k = (i - 4) / 4.6; return `M50 25C${50 + k * 24} 34 ${50 + k * 24} 66 50 75`; });
const seal = `<svg viewBox="5 5 90 90"><g fill="none" stroke="#ffc93d" stroke-linecap="round">${rays.map((d) => `<path stroke-width="1.5" d="${d}"/>`).join("")}<circle cx="50" cy="50" r="28.5" fill="#ffb21c" stroke="none"/><path d="M50 25C68 32 68 68 50 75C32 68 32 32 50 25Z" fill="#8a3414" stroke="none"/>${grain.map((d) => `<path stroke="#ffd98a" stroke-width="1" d="${d}"/>`).join("")}</g></svg>`;
const rows = [["Energy", "2500kJ / 597kcal"], ["Fat", "31.0g"], ["of which saturates", "9.1g"], ["Carbohydrate", "52.0g"], ["of which sugars", "50.0g"], ["Fibre", "2.6g"], ["Protein", "3.2g"], ["Salt", "0.4g"]];
const html = `<!doctype html><style>${face("karla", 400)}${face("karla", 700)}${face("young-serif", 400)}@page{size:${W}mm ${H}mm;margin:0}*{box-sizing:border-box;margin:0}body{width:${W}mm;height:${H}mm;background:#fbf1da;color:#1c1410;font:5.5pt/1.36 karla;display:grid;grid-template-columns:40mm 1fr 40mm;-webkit-print-color-adjust:exact}
.s{padding:5mm 4mm 4mm;display:flex;flex-direction:column;gap:2mm}.m{background:#1e2c9c;color:#fbf1da;display:flex;flex-direction:column;align-items:center;text-align:center;padding:4mm 3mm 3.4mm}.m .b{font:700 8pt karla}.m svg{height:27mm;margin:1.2mm 0 .8mm}.m h1{font:400 16pt/1 young-serif}.m .n{font:700 7.2pt karla;margin-top:1.1mm}.m .q{font:700 18pt karla;margin-top:auto}
table{border-collapse:collapse;width:100%}td{border-bottom:.15mm solid #1c1410;padding:.28mm 0}td+td{text-align:right}</style>
<div class=s><p class=i><b>Ingredients:</b> Honey (58%), pecan nuts (27%), ghee, sunflower oil, sea salt.</p><p>For allergens, see ingredients in <b>bold</b>.</p><p>Store in a cool, dry place.</p><p>Best before end: see lid</p><p style="margin-top:auto">Hobbin &amp; Fell Ltd, 4 Tannery Yard, Kirkby, CA9 4ZZ</p></div>
<div class=m><div class=b>Hobbin &amp; Fell</div>${seal}<h1>Pecan Honey</h1><div class=n>Honey and pecan spread</div><div class=q>340g</div></div>
<div class=s><table><tr><td><b>Typical values</b><td><b>per 100g</b></tr>${rows.map(([a, b]) => `<tr><td>${a}<td>${b}`).join("")}</table></div>`;
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 600, height: 400 }, deviceScaleFactor: 26 });
await p.setContent(html); await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: "public/samples/honey.pdf", width: W + "mm", height: H + "mm", printBackground: true, pageRanges: "1" });
const k = 96 / 25.4, clip = { x: 2.5 * k, y: 4 * k, width: 37 * k, height: 9.25 * k };
await sharp(await p.screenshot({ clip })).resize(4096, 1024, { fit: "fill" }).greyscale().webp({ quality: 88 }).toFile("public/scene/ink.webp");
await b.close();
