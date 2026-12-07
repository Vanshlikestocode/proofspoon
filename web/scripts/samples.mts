// Draws the demo labels and records what the real checks say about them, for the landing page. Run: npx tsx scripts/samples.mts
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { loadPdfium } from "../src/engine/pdfium-node";
import { readPdf } from "../src/engine/reader";
import { analyse } from "../src/engine/analyse";
import { buildLabel, fontRatios, xHeight } from "../src/engine/layout";
import { SAMPLES } from "../src/lib/samples";

const m = await loadPdfium(), out: Record<string, unknown> = {};
for (const s of SAMPLES) {
  const r = readPdf(m, readFileSync(`public/samples/${s.id}.pdf`)), p = r.pictures[0];
  await sharp(Buffer.from(p.rgba.buffer), { raw: { width: p.width, height: p.height, channels: 4 } }).webp({ quality: 88 }).toFile(`public/samples/${s.id}.webp`);
  const rep = analyse(r.pages, [], s.pack);
  out[s.id] = { width: r.pages[0].width, height: r.pages[0].height, headline: rep.headline, findings: rep.findings };
  if (s.id === "honey") {
    // Where the 3D scene's measuring beams go: the real baseline and lowercase height of the line with "ghee".
    const label = buildLabel(r.pages, []), line = label.lines.find((l) => l.text.includes("ghee"))!;
    out.ink = { base: line.vBase, xHeight: xHeight(line, fontRatios(label)) };
  }
  console.log(s.id, rep.headline, rep.findings.map((f) => `\n  ${f.status} ${f.title}`).join(""));
}
writeFileSync("src/data/samples.json", JSON.stringify(out));
