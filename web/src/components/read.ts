import type { OcrWord } from "@/engine/types";
import type { ReadResult } from "@/engine/reader";
import { needsOcr } from "@/engine/layout";

export interface Reading extends ReadResult { ocr: OcrWord[] | null; urls: string[] }

/** Reads a PDF in a worker that is killed if it hangs. */
function inWorker(bytes: ArrayBuffer, signal: AbortSignal): Promise<ReadResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" });
    const end = (f: () => void) => { clearTimeout(t); w.terminate(); f(); };
    const t = setTimeout(() => end(() => reject(new Error("That PDF took too long to read. Try a simpler export."))), 60_000);
    signal.addEventListener("abort", () => end(() => reject(new Error("Stopped."))), { once: true });
    w.onmessage = (e: MessageEvent<{ ok?: ReadResult; error?: string }>) => end(() => (e.data.ok ? resolve(e.data.ok) : reject(new Error(e.data.error))));
    w.onerror = () => end(() => reject(new Error("The PDF reader stopped. Try again, or export the artwork again.")));
    w.postMessage(bytes, [bytes]);
  });
}

const toCanvas = (p: ReadResult["pictures"][number]) => {
  const c = document.createElement("canvas");
  c.width = p.width; c.height = p.height;
  c.getContext("2d")!.putImageData(new ImageData(p.rgba as Uint8ClampedArray<ArrayBuffer>, p.width, p.height), 0, 0);
  return c;
};

async function ocrPages(canvases: HTMLCanvasElement[], r: ReadResult, signal: AbortSignal): Promise<OcrWord[] | null> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, { workerPath: "/vendor/worker.min.js", corePath: "/vendor", langPath: "/vendor", workerBlobURL: false, cacheMethod: "none" });
  signal.addEventListener("abort", () => void worker.terminate(), { once: true });
  if (signal.aborted) void worker.terminate();
  try {
    const out: OcrWord[] = [];
    for (let i = 0; i < canvases.length; i++) {
      if (!needsOcr(r.pages[i])) continue;
      const { data } = await worker.recognize(canvases[i], {}, { blocks: true });
      const k = r.pages[i].width / canvases[i].width;
      for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words)
        out.push({ text: w.text, confidence: w.confidence, page: i, box: { x: w.bbox.x0 * k, y: w.bbox.y0 * k, w: (w.bbox.x1 - w.bbox.x0) * k, h: (w.bbox.y1 - w.bbox.y0) * k } });
    }
    return out;
  } finally { await worker.terminate(); }
}

export async function readLabel(bytes: ArrayBuffer, say: (s: string) => void, signal: AbortSignal): Promise<Reading> {
  say("Reading the artwork");
  if (signal.aborted) throw new Error("Stopped.");
  const r = await inWorker(bytes, signal);
  const canvases = r.pictures.map(toCanvas);
  let ocr: OcrWord[] | null = [];
  if (r.pages.some((p) => needsOcr(p))) {
    say("Reading words inside pictures and outlines");
    // If OCR fails, null tells the checks that those parts went unread.
    const ctl = new AbortController(), kill = () => ctl.abort();
    const t = setTimeout(kill, 90_000);
    signal.addEventListener("abort", kill, { once: true });
    ocr = await Promise.race([ocrPages(canvases, r, ctl.signal).catch(() => null), new Promise<null>((ok) => ctl.signal.addEventListener("abort", () => ok(null)))]);
    clearTimeout(t);
    if (signal.aborted) throw new Error("Stopped.");
  }
  const urls = await Promise.all(canvases.map((c) => new Promise<string>((ok, no) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no(new Error("That page couldn't be drawn."))), "image/jpeg", 0.9))));
  return { pages: r.pages, pictures: [], ocr, urls };
}
