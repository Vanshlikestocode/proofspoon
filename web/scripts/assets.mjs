// Copies the PDF reader and OCR files into public/ so the site serves them itself.
import { cpSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const r = createRequire(import.meta.url), out = new URL("../public/vendor/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
cpSync(r.resolve("@embedpdf/pdfium/pdfium.wasm"), join(out, "pdfium.wasm"));
cpSync(join(dirname(r.resolve("tesseract.js/package.json")), "dist/worker.min.js"), join(out, "worker.min.js"));
const core = dirname(r.resolve("tesseract.js-core/package.json"));
for (const k of ["", "-simd", "-relaxedsimd"]) cpSync(join(core, `tesseract-core${k}-lstm.wasm.js`), join(out, `tesseract-core${k}-lstm.wasm.js`));
cpSync(join(dirname(r.resolve("@tesseract.js-data/eng/package.json")), "4.0.0_best_int/eng.traineddata.gz"), join(out, "eng.traineddata.gz"));
// The licences of what's copied above travel with it.
import { readFileSync, writeFileSync } from "node:fs";
writeFileSync("public/vendor/LICENSES.txt", ["@embedpdf/pdfium/LICENSE", "@embedpdf/pdfium/LICENSE.pdfium", "tesseract.js/LICENSE.md", "tesseract.js-core/LICENSE"].map((f) => `${f}\n\n${readFileSync(`node_modules/${f}`, "utf8")}`).join("\n\n----\n\n"));
