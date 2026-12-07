"use client";
/* eslint-disable @next/next/no-img-element */
import { ArrowDown, Hand, Lightbulb } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { JarScene } from "@/scene/JarScene";
import type { Finding } from "@/engine/types";
import data from "@/data/samples.json";

export interface Show { peel: (a: { src: string; w: number; h: number }, swap: boolean) => Promise<DOMRect | null> }
const honey = data.honey as unknown as { width: number; height: number; headline: string; findings: Finding[] };
const problems = honey.findings.filter((f) => f.status === "problem" && f.box);
const by = (re: RegExp) => problems.find((f) => re.test(f.title))!;
// The four to hunt for, spread round the jar.
const HUNT = [by(/pecan/), by(/ghee/), by(/^Energy/), by(/address/)];
const ghee = HUNT[1].box!, energyBox = HUNT[2].box!, ink = (data as unknown as { ink: { base: number; xHeight: number } }).ink;
const [made, says] = HUNT[2].detail.match(/\d{3,}/g)!.map(Number);
const PARTS = [{ kJ: 31 * 37, mm: 13.7, color: "#ffae1a" }, { kJ: 52 * 17, mm: 20.5, color: "#fff3d6" }, { kJ: 3.2 * 17, mm: 30.8, color: "#5cc8e8" }, { kJ: 2.6 * 8, mm: 27.3, color: "#c9b8ff" }];
const STAGES = 5;
const HONEY = { src: "/samples/honey.webp", w: honey.width, h: honey.height, spots: HUNT.map((f) => f.box!) };
const ready = () => typeof window !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches;

const LINES = [
  { at: 1, title: "Look closer.", text: "A label is dots of ink. So are its mistakes." },
  { at: 2, title: `${ink.xHeight.toFixed(2)} mm`, text: "Too small. On a jar this size, an x has to be 1.2 mm tall." },
  { at: 3, title: "Ghee is milk.", text: "This label never says so. Missing that can kill someone." },
  { at: 4, title: `${(says - made).toLocaleString("en-GB")} kJ too many.`, text: `The table claims ${says.toLocaleString("en-GB")}. Its own rows make ${made.toLocaleString("en-GB")}.` },
];

export function Journey({ ref, busy, children }: { ref: Ref<Show>; busy: string | null; children: React.ReactNode }) {
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<JarScene | null>(null), proofSlot = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null), lines = useRef<(HTMLDivElement | null)[]>([]), end = useRef<HTMLDivElement>(null), skip = useRef<HTMLAnchorElement>(null), tips = useRef<(HTMLSpanElement | null)[]>([]), gauge = useRef<HTMLSpanElement>(null), chips = useRef<(HTMLLIElement | null)[]>([]), pins = useRef<(HTMLSpanElement | null)[]>([]);
  const [live, setLive] = useState(false), [still, setStill] = useState(false), [found, setFound] = useState<boolean[]>(HUNT.map(() => false));
  const ui = useRef({ busy: false, last: -1, pointer: null as { x: number; y: number } | null });
  const swapped = useRef(false);
  const working = !!busy;
  useEffect(() => {
    ui.current.busy = working;
    if (working) { scrollTo({ top: 0, behavior: "instant" }); if (scene.current) scene.current.shift = [0, 0]; return; }
    const s = scene.current;
    // Stopped or failed: put our own label back on the jar.
    if (s) { s.peelTo = null; if (swapped.current) { swapped.current = false; void s.setArtwork(HONEY).catch(() => {}); } dispatchEvent(new Event("resize")); }
  }, [working]);

  useEffect(() => {
    if (!ready()) { const t = setTimeout(() => setStill(true)); return () => clearTimeout(t); }
    const el = canvas.current!, root = track.current!;
    let s: JarScene | null = null, gone = false, seen = true;
    const size = () => {
      if (gone || !proofSlot.current) return;
      if (!s) return;
      const w = el.clientWidth, h = el.clientHeight, tall = w < h;
      s.zoomOut = w >= 768 && tall ? 1.1 : 1; s.shift = ui.current.busy ? [0, 0] : tall ? [0, -0.145] : [0.21, 0]; s.resize(w, h);
      const r = proofSlot.current!.getBoundingClientRect(), o = el.getBoundingClientRect();
      s.flat = { cx: r.left - o.left + r.width / 2, cy: r.top - o.top + r.height / 2, w: r.width };
    };
    const scroll = () => { if (!s) return; const r = root.getBoundingClientRect(), span = r.height - innerHeight; s.stage = ui.current.busy || span < 10 ? 0 : Math.max(0, Math.min(1, -r.top / span)) * STAGES; };
    const run = () => { if (s) { if (seen && !document.hidden) s.start(); else s.stop(); } };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
    const ro = new ResizeObserver(size);
    const fade = (n: HTMLElement | null, o: number, y = 0) => { if (!n) return; n.style.opacity = o.toFixed(3); n.style.transform = y ? `translateY(${y.toFixed(1)}px)` : ""; n.style.visibility = o < 0.02 ? "hidden" : "visible"; };
    const b = (a: number, c: number, d: number, e: number, v: number) => Math.max(0, Math.min(1, Math.min((v - a) / (c - a), (e - v) / (e - d))));
    const frame = (mm: number) => {
      if (!s) return;
      const S = s.stage;
      fade(hero.current, ui.current.busy ? 0 : b(-1, -0.5, 0.06, 0.26, S), -S * 160);
      LINES.forEach((l, i) => fade(lines.current[i], b(l.at - 0.22, l.at - 0.08, l.at + 0.2, l.at + 0.36, S), (l.at - S) * 120));
      fade(skip.current, el.clientWidth < 1024 ? b(0.1, 0.25, 9, 10, S) : 1);
      if (gauge.current) fade(gauge.current.parentElement, b(-1, -0.5, 4.5, 4.8, S));
      if (S > 3 && S < 5) s.tips().forEach((q, i) => { const n = tips.current[i]; if (n) { n.style.opacity = b(3.8, 3.96, 4.15, 4.3, S).toFixed(2); n.style.transform = `translate(calc(${Math.max(130, q.x - 14).toFixed(1)}px - 100%), calc(${q.y.toFixed(1)}px - 50%))`; } }); else tips.current.forEach((n) => n && (n.style.opacity = "0"));
      fade(end.current, b(4.8, 4.96, 9, 10, S));
      if (gauge.current) gauge.current.textContent = mm > 20 ? `${Math.round(mm)} mm` : `${mm.toFixed(mm > 3 ? 1 : 2)} mm`;
      const p = ui.current.pointer;
      HUNT.forEach((f, i) => {
        const c = chips.current[i]; if (!c) return;
        const q = s!.project(f.box!.x + f.box!.w / 2, f.box!.y + f.box!.h / 2), front = q.facing > 0.18 && S < 0.2 && !ui.current.busy;
        if (front && q.facing > 0.4 && p && Math.hypot(p.x - q.x, p.y - q.y) < 62 && ui.current.last !== i) { ui.current.last = i; s!.lit[i] = true; setFound((x) => x.map((v, k) => v || k === i)); }
        c.style.opacity = ui.current.last === i && front ? "1" : "0";
        const wide = Math.min(250, el.clientWidth * 0.6);
        c.style.transform = `translate(${Math.max(8, Math.min(el.clientWidth - wide - 8, q.x + 14))}px, ${q.y - 46}px)`;
      });
      const used: { x: number; y: number }[] = [];
      problems.forEach((f, i) => { const n = pins.current[i]; if (!n) return; const q = s!.project(f.box!.x, f.box!.y); while (used.some((u) => Math.hypot(u.x - q.x, u.y - q.y) < 30)) q.x += 8; used.push(q); const o = b(4.8 + i * 0.016, 4.86 + i * 0.016, 9, 10, S); n.style.transform = `translate(${q.x - 24}px, ${q.y - 24}px) scale(${0.2 + 0.8 * o})`; n.style.opacity = String(o); });
    };
    void import("@/scene/JarScene").then(async ({ JarScene }) => {
      if (gone) return;
      try { s = new JarScene(el); } catch { setStill(true); return; }
      scene.current = s; size(); scroll();
      await Promise.all([
        s.setArtwork(HONEY),
        s.setMacro({ src: "/scene/ink.webp", box: [2.5, 4, 37, 9.25], word: ghee, base: ink.base, xHeight: ink.xHeight, need: 1.2 }, { parts: PARTS, claimed: says, at: { x: energyBox.x + energyBox.w * 0.42, y: energyBox.y + energyBox.h / 2 } }),
      ]);
      if (gone) return;
      s.onFrame = frame; s.jump(); ro.observe(el); io.observe(el); run(); setLive(true);
      if (location.search === "?shots") (window as unknown as { jar: unknown }).jar = s;
    }).catch(() => setStill(true));
    addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", size); document.addEventListener("visibilitychange", run);

    let down: { x: number; y: number; id: number } | null = null;
    const at = (e: PointerEvent) => { const o = el.getBoundingClientRect(); ui.current.pointer = { x: e.clientX - o.left, y: e.clientY - o.top }; s?.pointer(ui.current.pointer.x, ui.current.pointer.y); };
    const move = (e: PointerEvent) => { if (e.clientY - el.getBoundingClientRect().bottom < 0) at(e); if (down && e.pointerId === down.id && s && s.stage < 0.3) { s.drag(e.clientX - down.x); down.x = e.clientX; } };
    const press = (e: PointerEvent) => { at(e); down = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.style.cursor = "grabbing"; };
    const free = () => { down = null; el.style.cursor = ""; };
    el.addEventListener("pointerdown", press); addEventListener("pointermove", move); addEventListener("pointerup", free); addEventListener("pointercancel", free);
    return () => { gone = true; s?.dispose(); scene.current = null; ro.disconnect(); io.disconnect(); removeEventListener("scroll", scroll); removeEventListener("resize", size); document.removeEventListener("visibilitychange", run); el.removeEventListener("pointerdown", press); removeEventListener("pointermove", move); removeEventListener("pointerup", free); removeEventListener("pointercancel", free); };
  }, []);

  useImperativeHandle(ref, () => ({
    async peel(a, swap) {
      const s = scene.current, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
      if (!s) return null;
      const o = canvas.current!.getBoundingClientRect(), w = Math.min(o.width * 0.9, 760, (o.height * 0.7 * a.w) / a.h);
      s.flat = { cx: o.width / 2, cy: o.height / 2, w };
      if (swap) { s.peelTo = 1; await wait(500); swapped.current = true; await s.setArtwork(a); s.peelTo = 0; s.spin = -0.9; s.face(a.w / 2); await wait(2100); } else { s.face(a.w / 2); await wait(250); }
      s.peelTo = 1; await wait(2000);
      const h = (w * a.h) / a.w;
      return new DOMRect(o.left + o.width / 2 - w / 2, o.top + o.height / 2 - h / 2, w, h);
    },
  }), []);

  const left = HUNT.length - found.filter(Boolean).length;
  const next = () => { const i = found.findIndex((v) => !v), s = scene.current; if (i < 0 || !s) return; s.face(HUNT[i].box!.x + HUNT[i].box!.w / 2); setTimeout(() => { ui.current.last = i; s.lit[i] = true; setFound((x) => x.map((v, k) => v || k === i)); }, 700); };

  return (
    <section ref={track} aria-label="Inside a label" className="relative" style={{ height: still || busy ? "100svh" : "780svh" }}>
      <div className="sticky top-0 h-svh min-h-[34rem] overflow-clip bg-wall">
        <img src="/scene/poster.webp" alt="" className={`absolute inset-0 hidden size-full object-cover transition-opacity duration-700 sm:block ${live ? "opacity-0" : ""}`} />
        <img src="/scene/poster-phone.webp" alt="" className={`absolute inset-0 size-full object-cover transition-opacity duration-700 sm:hidden ${live ? "opacity-0" : ""}`} />
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 size-full cursor-grab touch-pan-y transition-opacity duration-700 ${live ? "" : "opacity-0"}`} />

        <div ref={hero} className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end lg:justify-center">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-wall via-wall/90 to-transparent lg:hidden" />
          <div className="wrap relative pb-6 lg:pb-0">
            <div className="max-w-[38rem] *:pointer-events-auto">{children}</div>
          </div>
        </div>
        {live && !busy && (
          <>
            <ul aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
              {HUNT.map((f, i) => <li key={i} ref={(n) => { chips.current[i] = n; }} className="absolute left-0 top-0 w-fit max-w-[60vw] rounded-md bg-mark px-3 py-1.5 text-sm font-semibold text-mark-fg opacity-0 transition-opacity">{f.title}</li>)}
            </ul>
            <Hunt left={left} next={next} track={track} />
          </>
        )}

        {!busy && <a ref={skip} href="#check" className="btn btn-quiet invisible absolute bottom-5 left-[clamp(1rem,8vw,7rem)] z-30 bg-raised text-sm opacity-0">Skip to the checker</a>}
        {[made, says].map((n, i) => <span key={n} aria-hidden="true" ref={(e) => { tips.current[i] = e; }} className={`absolute left-0 top-0 z-10 whitespace-nowrap rounded-md px-2 py-1 text-lg font-semibold opacity-0 ${i ? "bg-mark text-mark-fg" : "bg-raised text-fg"}`}>{n.toLocaleString("en-GB")} kJ</span>)}
        {LINES.map((l, i) => (
          <div key={l.at} ref={(n) => { lines.current[i] = n; }} className="pointer-events-none invisible absolute inset-x-0 bottom-24 z-10 opacity-0">
            <div className="wrap"><div className="sticker max-w-full"><h2 className="text-[clamp(2.6rem,8vw,7.5rem)] leading-[0.95]">{l.title}</h2><p className="mt-3 max-w-[42ch] text-lg sm:text-xl">{l.text}</p></div></div>
          </div>
        ))}

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4"><div ref={proofSlot} className="w-full max-w-[min(56rem,120svh)]" style={{ aspectRatio: `${honey.width} / ${honey.height}` }} /></div>
        <div ref={end} className="pointer-events-none invisible absolute inset-0 z-10 opacity-0">
          <h2 className="absolute inset-x-0 top-[12%] px-4 text-center text-[clamp(2rem,5.5vw,4.6rem)] text-mark">{honey.headline.split(",")[0]}</h2>
          <p className="absolute inset-x-0 bottom-[12%] mx-auto max-w-[46ch] px-4 text-center text-lg">On a label that looked finished. A competent person must still review it: we can miss things.</p>
          <div aria-hidden="true">{problems.map((_, i) => <span key={i} ref={(n) => { pins.current[i] = n; }} className="absolute left-0 top-0 grid size-7 place-items-center rounded-full border-2 border-ink bg-mark text-sm font-bold text-mark-fg">{i + 1}</span>)}</div>
        </div>

        {busy && <div className="pointer-events-none absolute inset-x-0 bottom-[8%] z-20 px-4 text-center"><p className="sticker font-display text-3xl">{busy}&hellip;</p></div>}
        {live && !busy && <p aria-hidden="true" className="pointer-events-none absolute right-[clamp(1rem,4vw,3rem)] bottom-5 z-10 rounded-md bg-raised px-3 py-1.5 font-mono text-sm max-lg:hidden" style={{ bottom: "5.5rem" }}>In view <span ref={gauge} className="text-lg" /></p>}
      </div>
      {still && !busy && <div className="sr-only">{LINES.map((l) => <p key={l.at}>{l.title} {l.text}</p>)}</div>}
    </section>
  );
}

function Hunt({ left, next, track }: { left: number; next: () => void; track: React.RefObject<HTMLElement | null> }) {
  const [on, setOn] = useState(true);
  useEffect(() => { const f = () => setOn(scrollY < innerHeight * 0.3); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  if (!on) return null;
  return (
    <div className="absolute right-[clamp(1rem,4vw,3rem)] top-[4.5rem] z-20 flex flex-col items-end gap-2 lg:bottom-8 lg:top-auto lg:flex-row lg:items-center lg:gap-4">
      <p className="hidden min-h-11 items-center gap-2 rounded-md bg-raised px-4 lg:flex"><Hand aria-hidden="true" className="size-4" />{left ? `Spin the jar. ${left} ${left === 1 ? "mistake" : "mistakes"} to find.` : "All four. There are more."}</p>
      {left > 0 ? <button type="button" onClick={next} className="btn btn-quiet bg-raised text-sm"><Lightbulb aria-hidden="true" className="mr-2 size-4" />{left < 4 ? `Show another (${left})` : "Show me one"}</button>
        : <button type="button" onClick={() => scrollTo({ top: (track.current?.offsetTop ?? 0) + innerHeight * 1.4, behavior: "smooth" })} className="btn btn-quiet bg-raised text-sm"><ArrowDown aria-hidden="true" className="mr-2 size-4" />Look closer</button>}
    </div>
  );
}
