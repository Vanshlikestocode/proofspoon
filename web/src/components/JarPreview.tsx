"use client";
import { useEffect, useRef } from "react";
import type { JarScene } from "@/scene/JarScene";

/** The artwork wrapped round a jar: only a preview, so nothing is measured or marked on it. */
export function JarPreview({ src, w, h, close }: { src: string; w: number; h: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<JarScene | null>(null), note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const d = dialog.current!, el = canvas.current!;
    if (!d.open) d.showModal();
    let s: JarScene | null = null, gone = false;
    const size = () => s?.resize(el.clientWidth, el.clientHeight), ro = new ResizeObserver(size);
    import("@/scene/JarScene").then(async ({ JarScene }) => {
      if (gone) return;
      s = scene.current = new JarScene(el);
      size(); await s.setArtwork({ src, w, h });
      if (gone) return;
      s.spin = -1.4; s.face(w / 2); ro.observe(el);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { s.spin = 0; s.still = true; }
      s.start();
    }).catch(() => { if (note.current) note.current.textContent = "This browser can't draw the jar."; });
    return () => { gone = true; ro.disconnect(); s?.dispose(); };
  }, [src, w, h]);
  const held = useRef<number | null>(null);
  const turn = (d: number) => { const s = scene.current; if (s) { s.spinGoal = (s.spinGoal ?? s.spin) + d; s.settle(); } };
  return (
    <dialog ref={dialog} onClose={close} aria-label="Your label on a jar" className="fixed inset-0 m-0 size-full max-h-none max-w-none bg-bg text-fg">
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => { held.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { scene.current?.pointer(e.clientX, e.clientY); if (held.current !== null) { scene.current?.drag(e.clientX - held.current); held.current = e.clientX; } }}
        onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }} />
      <div className="absolute inset-x-4 top-4 flex justify-between gap-3">
        <p ref={note} className="rounded-md bg-raised px-4 py-2.5">Only a preview, on our jar</p>
        <button type="button" className="btn btn-main" onClick={() => dialog.current?.close()}>Back to the findings</button>
      </div>
      <div className="absolute inset-x-0 bottom-6 flex justify-center gap-2"><button type="button" className="btn btn-quiet bg-raised" onClick={() => turn(0.7)} aria-label="Turn left">&larr;</button><button type="button" className="btn btn-quiet bg-raised" onClick={() => turn(-0.7)} aria-label="Turn right">&rarr;</button></div>
    </dialog>
  );
}
