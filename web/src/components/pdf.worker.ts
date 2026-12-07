import { init } from "@embedpdf/pdfium";
import { PdfProblem, readPdf } from "@/engine/reader";

const scope = self as unknown as { onmessage: (e: MessageEvent<ArrayBuffer>) => void; postMessage: (m: unknown, t?: Transferable[]) => void };
scope.onmessage = async (e) => {
  try {
    const wasm = await fetch("/vendor/pdfium.wasm");
    if (!wasm.ok) throw new PdfProblem("The PDF reader didn't load. Check your connection and try again.");
    const m = await init({ wasmBinary: await wasm.arrayBuffer() });
    m.PDFiumExt_Init();
    const r = readPdf(m, new Uint8Array(e.data));
    scope.postMessage({ ok: r }, r.pictures.map((p) => p.rgba.buffer as ArrayBuffer));
  } catch (err) {
    scope.postMessage({ error: err instanceof PdfProblem ? err.message : "That PDF couldn't be read. Export it again from your design software." });
  }
};
