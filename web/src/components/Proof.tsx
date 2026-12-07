"use client";
/* eslint-disable @next/next/no-img-element -- the artwork is a local blob */
import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import type { Finding } from "@/engine/types";

interface Props { src: string; page: number; width: number; height: number; findings: Finding[]; active?: number | null; onPick?: (i: number) => void; alt: string }

/** The artwork with a numbered pin on each finding. */
export function Proof({ src, page, width, height, findings, active = null, onPick, alt }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(600);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setShown(el.clientWidth || 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dx = 2600 / shown, dy = (dx * width) / height; // one pin, as a % of the artwork
  const count = findings.filter((f) => f.page === page && f.box).length;
  useEffect(() => {
    if (!root.current || !count || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = animate(root.current.querySelectorAll("[data-pin]"), { scale: [0, 1], duration: 420, delay: stagger(70), ease: "outBack" });
    return () => { a.revert(); };
  }, [src, count]);
  const at = active !== null ? findings[active] : null;
  const pct = (v: number, of: number) => `${Math.max(0, Math.min(100, (v / of) * 100))}%`;
  // Pins that would sit on top of each other step sideways.
  const placed: { x: number; y: number }[] = [];
  return (
    <div ref={root} className="crops">
      <div className="relative bg-proof" style={{ aspectRatio: `${width} / ${height}` }}>
        <img src={src} alt={alt} className="absolute inset-0 size-full rounded-proof" />
        {at?.box && at.page === page && <div aria-hidden="true" className={`absolute rounded-[3px] outline-2 outline-offset-2 ${at.status === "problem" ? "outline-[#c2185b]" : "outline-[#0b6f92]"}`} style={{ left: pct(at.box.x, width), top: pct(at.box.y, height), width: pct(at.box.w, width), height: pct(at.box.h, height), outlineStyle: at.status === "problem" ? "solid" : "dashed" }} />}
        {findings.map((f, i) => {
          if (f.page !== page || !f.box) return null;
          let x = (f.box.x / width) * 100;
          let y = (f.box.y / height) * 100;
          const start = Math.max(0, Math.min(x, 96));
          x = start;
          for (let n = 0; n < 60 && placed.some((p) => Math.abs(p.x - x) < dx && Math.abs(p.y - y) < dy); n++) { x += dx; if (x > 99) { x = start; y += dy; } }
          placed.push({ x, y });
          const cls = `absolute -ml-5 -mt-5 grid size-6 place-items-center rounded-full border-2 border-ink text-xs font-bold tabular-nums ${f.status === "problem" ? "bg-mark text-mark-fg" : "bg-query text-query-fg"} ${active === i ? "z-10 ring-3 ring-ink" : ""}`;
          const style = { left: `${x}%`, top: `${y}%` };
          return onPick
            ? <button key={i} data-pin type="button" className={`${cls} cursor-pointer`} style={style} aria-label={`Finding ${i + 1}: ${f.title}`} onClick={() => onPick(i)}>{i + 1}</button>
            : <span key={i} data-pin aria-hidden="true" className={cls} style={style}>{i + 1}</span>;
        })}
      </div>
    </div>
  );
}
