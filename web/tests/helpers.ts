import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { loadPdfium } from "../src/engine/pdfium-node";
import { readPdf } from "../src/engine/reader";
import { analyse } from "../src/engine/analyse";
import type { Pack } from "../src/engine/types";

const MM = 72 / 25.4;
export const pdfium = await loadPdfium();
export interface Draw { text: string; x?: number; y: number; size?: number; color?: [number, number, number]; rotate?: number; width?: number }

/** Builds a one-page PDF. `*word*` is bold. Positions in mm from the top left. */
export async function pdf(items: Draw[], w = 120, h = 120, before?: (doc: PDFDocument) => Promise<void> | void, after?: (doc: PDFDocument) => Promise<void> | void): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([w * MM, h * MM]);
  await before?.(doc);
  const regular = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const it of items) {
    const size = it.size ?? 7.5;
    let x = (it.x ?? 5) * MM, y = (h - it.y) * MM;
    const left = x, max = left + (it.width ?? w - 10) * MM;
    for (const part of it.text.split(/(\*[^*]+\*)/)) {
      const isBold = part.startsWith("*") && part.length > 2, font = isBold ? bold : regular;
      for (const token of (isBold ? part.slice(1, -1) : part).split(/(?<= )/)) {
        const tw = font.widthOfTextAtSize(token, size);
        if (!it.rotate && x + tw > max && x > left) { x = left; y -= size * 1.25; }
        page.drawText(token, { x, y, size, font, color: rgb(...(it.color ?? [0, 0, 0])), rotate: degrees(it.rotate ?? 0) });
        if (it.rotate === 90) y += tw; else x += tw;
      }
    }
  }
  await after?.(doc);
  return doc.save();
}

export const FULL: Draw[] = [
  { text: "Fruit bar", y: 10, size: 16 },
  { text: "240g", x: 80, y: 10, size: 18 },
  { text: "Nutrition per 100g", y: 50 }, { text: "Energy", y: 54 }, { text: "1452kJ / 346kcal", x: 40, y: 54 },
  { text: "Fat", y: 58 }, { text: "12.4g", x: 40, y: 58 }, { text: "of which saturates", y: 62 }, { text: "3.1g", x: 40, y: 62 },
  { text: "Carbohydrate", y: 66 }, { text: "48.2g", x: 40, y: 66 }, { text: "of which sugars", y: 70 }, { text: "21.5g", x: 40, y: 70 },
  { text: "Fibre", y: 74 }, { text: "4.1g", x: 40, y: 74 }, { text: "Protein", y: 78 }, { text: "8.3g", x: 40, y: 78 }, { text: "Salt", y: 82 }, { text: "0.6g", x: 40, y: 82 },
  { text: "Best before: see lid. Store in a cool, dry place.", y: 92 },
  { text: "Hobbin & Fell, 4 Tannery Yard, Kirkby, CA9 4ZZ", y: 98 }, { text: "Batch: see lid", y: 104 },
];
export const BASE: Pack = { foodName: "Fruit bar", largestFaceCm2: 144 };

export async function check(items: Draw[], pack: Pack = BASE) {
  const { pages } = readPdf(pdfium, await pdf(items), 150);
  return analyse(pages, null, pack);
}
/** A full, otherwise correct label with this ingredients list. */
export const list = (text: string, extra: Draw[] = [], pack?: Pack) => check([...FULL, { text: `Ingredients: ${text}`, y: 18, width: 100 }, ...extra], pack);
/** The full label with one line changed (or removed, with null). */
export const swap = (find: string, to: string | null, ing = "*Wheat* flour, sugar.") => check([...FULL.flatMap((d) => (d.text.startsWith(find) ? (to === null ? [] : [{ ...d, text: to }]) : [d])), { text: `Ingredients: ${ing}`, y: 18 }]);
