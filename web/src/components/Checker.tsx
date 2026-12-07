"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyse, CAVEAT, CHECK_NAMES, NOTHING_FOUND } from "@/engine/analyse";
import { rule } from "@/engine/rules";
import type { Finding, Pack } from "@/engine/types";
import { SAMPLES } from "@/lib/samples";
import { JarPreview } from "./JarPreview";
import { Journey, type Show } from "./Journey";
import { Proof } from "./Proof";
import { readLabel, type Reading } from "./read";
import { reportHtml } from "./report";

type State = { at: "start" } | { at: "busy"; say: string; name: string } | { at: "error"; message: string } | { at: "done"; name: string; reading: Reading; from: DOMRect | null };

export function Checker() {
  const [state, setState] = useState<State>({ at: "start" });
  const [pack, setPack] = useState<Pack>({});
  const [over, setOver] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const show = useRef<Show>(null);
  const job = useRef(0);
  const stop = useRef<AbortController>(null);
  const reading = state.at === "done" ? state.reading : null;
  useEffect(() => () => reading?.urls.forEach((u) => URL.revokeObjectURL(u)), [reading]);

  const run = useCallback(async (name: string, load: () => Promise<ArrayBuffer>, p: Pack) => {
    const mine = ++job.current;
    stop.current?.abort();
    const ctl = (stop.current = new AbortController());
    setPack(p);
    setState({ at: "busy", say: "Opening the file", name });
    try {
      const r = await readLabel(await load(), (say) => mine === job.current && setState({ at: "busy", say, name }), ctl.signal);
      if (mine !== job.current) r.urls.forEach((u) => URL.revokeObjectURL(u));
      else {
        setState({ at: "busy", say: "Laying it flat", name });
        const p = r.pages[0], from = r.pages.length ? (await show.current?.peel({ src: r.urls[0], w: p.width, h: p.height }, name !== "Pecan honey sample").catch(() => null)) ?? null : null;
        if (mine !== job.current) r.urls.forEach((u) => URL.revokeObjectURL(u));
        else { scrollTo({ top: 0, behavior: "instant" }); setState({ at: "done", name, reading: r, from }); }
      }
    } catch (e) {
      if (mine === job.current) setState({ at: "error", message: e instanceof Error ? e.message : "That file couldn't be read." });
    }
  }, []);
  const openFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 40 * 1024 * 1024) { job.current++; setState({ at: "error", message: "That file is over 40 MB. Export a smaller PDF and try again." }); return; }
    void run(f.name, () => f.arrayBuffer(), {});
  };
  const openSample = (id: string) => {
    const s = SAMPLES.find((x) => x.id === id)!;
    void run(`${s.title} sample`, async () => { const r = await fetch(`/samples/${id}.pdf`); if (!r.ok) throw new Error("The sample didn't load. Check your connection and try again."); return r.arrayBuffer(); }, s.pack);
  };
  const reset = () => { job.current++; stop.current?.abort(); setPack({}); setState({ at: "start" }); };
  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); openFile(e.dataTransfer.files[0]); },
  };

  return (
    <MotionConfig reducedMotion="user">
      <div ref={top} {...drop} className="relative scroll-mt-4">
        <p role="status" className="sr-only">{state.at === "busy" ? state.say : ""}</p>
        {over && <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-xl border-2 border-dashed border-mark bg-raised text-3xl font-semibold">Drop the label here</div>}
        {state.at === "done" ? <Result name={state.name} reading={state.reading} from={state.from} pack={pack} setPack={setPack} reset={reset} /> : (
          <>
            <Journey ref={show} busy={state.at === "busy" ? state.say : null}>
              <h1 className="text-[clamp(2.7rem,6.4vw,5.8rem)] leading-[0.96] tracking-[-0.015em] text-mark">Find the mistake before the printer does.</h1>
              <p className="mt-4 max-w-[38ch] text-lg lg:mt-6">Drop in your food label. See what&rsquo;s wrong with it before you print ten thousand.</p>
              {state.at === "error" && <div role="alert" className="mt-4 max-w-md rounded-md border-l-4 border-mark bg-surface p-4"><p className="font-semibold">Couldn&rsquo;t check that file</p><p className="mt-1 text-muted">{state.message}</p></div>}
              <div className="mt-5 flex flex-wrap gap-2 *:max-sm:px-3.5 sm:gap-3 lg:mt-8">
                <Pick open={openFile} />
                <button type="button" className="btn btn-quiet bg-raised" onClick={() => openSample("honey")}>Check this jar</button>
              </div>
            </Journey>
            {state.at === "busy" ? <button type="button" className="btn btn-quiet fixed bottom-6 right-6 z-30 bg-raised" onClick={reset}>Stop</button> : (
              <section id="check" aria-labelledby="yours" className="scroll-mt-0 overflow-clip pb-28 pt-24">
                <div className="wrap">
                  <div className="flex flex-wrap items-end justify-between gap-6">
                    <div><h2 id="yours" className="text-[clamp(3.4rem,11vw,10rem)] leading-[0.9] text-mark">Now yours.</h2><p className="mt-5 max-w-[46ch] text-lg">Drop a PDF anywhere on this page. It&rsquo;s read in this browser and never uploaded.</p></div>
                    <Pick open={openFile} />
                  </div>
                  <p className="mt-16 text-lg font-semibold">Or check one of ours</p>
                  <ul className="mt-6 grid items-center gap-8 sm:grid-cols-3">
                    {SAMPLES.map((s, i) => <li key={s.id}><motion.button type="button" onClick={() => openSample(s.id)} className="block w-full cursor-pointer text-left" initial={{ opacity: 0, y: 80, rotate: 0 }} whileInView={{ opacity: 1, y: 0, rotate: [-4, 2.5, -2][i] }} viewport={{ once: true, amount: 0.2 }} whileHover={{ rotate: 0, scale: 1.06, y: -10 }} whileTap={{ scale: 0.97 }} transition={{ type: "spring", stiffness: 160, damping: 17 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/samples/${s.id}.webp`} alt="" loading="lazy" className="w-full rounded-proof shadow-[0_30px_50px_-18px_#3b0a1e]" /><span className="mt-4 block text-xl font-semibold leading-tight">{s.title}</span><span className="block text-muted">{s.note}</span></motion.button></li>)}
                  </ul>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </MotionConfig>
  );
}

const Pick = ({ open }: { open: (f: File | undefined) => void }) => <label className="btn btn-main has-focus-visible:outline-2 has-focus-visible:outline-fg">Choose a label PDF<input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} /></label>;

function Result({ name, reading, from, pack, setPack, reset }: { name: string; reading: Reading; from: DOMRect | null; pack: Pack; setPack: (p: Pack) => void; reset: () => void }) {
  const report = useMemo(() => analyse(reading.pages, reading.ocr, pack), [reading, pack]);
  const [active, setActive] = useState<number | null>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  // Editing the pack details renumbers findings, so let go of the open one.
  const edit = (p: Partial<Pack>) => { setActive(null); setFly(false); setPack({ ...pack, ...p }); };
  const [jar, setJar] = useState(false);
  const [fly, setFly] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  // The sheet arrives from where the jar's label was laid flat.
  useEffect(() => {
    const art = sheet.current?.querySelector(".crops");
    if (!from || !art || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = art.getBoundingClientRect();
    art.animate([{ transform: `translate(${from.x + from.width / 2 - r.x - r.width / 2}px, ${from.y + from.height / 2 - r.y - r.height / 2}px) scale(${from.width / r.width})`, zIndex: 30 }, { transform: "none", zIndex: 30 }], { duration: 750, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [from]);
  const step = (d: number) => { const n = report.findings.length; if (n) pick(active === null ? (d > 0 ? 0 : n - 1) : (active + d + n) % n); };
  const pick = (i: number) => { setActive(i); setFly(true); requestAnimationFrame(() => document.getElementById(`finding-${i}`)?.scrollIntoView({ block: "nearest" })); };

  async function download() {
    const images = await Promise.all(reading.urls.map(async (u) => {
      const b = await createImageBitmap(await blobOf(u)), c = document.createElement("canvas"), k = Math.min(1, 1800 / b.width);
      c.width = b.width * k; c.height = b.height * k; c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.85);
    }));
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([reportHtml(name, report, reading.pages, images, new Date())], { type: "text/html" }));
    a.href = url; a.download = `${name.replace(/\.pdf$/i, "").replace(/[^\w-]+/g, "-").slice(0, 60) || "label"}-report.html`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <section aria-labelledby="verdict" className="min-h-svh"><div className="wrap pb-16 pt-22">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 id="verdict" ref={head} tabIndex={-1} className={`max-w-none text-[clamp(2.2rem,4.2vw,4rem)] leading-[1] outline-none ${report.verdict === "problems" ? "text-mark" : report.verdict === "unknown" ? "text-query" : "text-plain"}`}>{report.headline}</h1>
          <p className="mt-2 break-words text-muted">{name}</p>
        </div>
        <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => void download()}>Download report</button><button type="button" className="btn btn-quiet" onClick={reset}>Check another</button></div>
      </div>
      <p className="mt-4 border-l-4 border-query pl-4"><strong className="font-semibold">A competent person must still review this label.</strong> {CAVEAT}</p>

      <div className="mt-5 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 max-lg:contents"><div className="lg:sticky lg:top-4 max-lg:contents">
          <div className="max-lg:sticky max-lg:top-0 max-lg:z-20 max-lg:-mx-4 max-lg:bg-surface max-lg:pb-3">
            <div ref={sheet} className="max-h-[36svh] lg:max-h-[80vh] overflow-y-auto overflow-x-clip">{reading.pages.map((p, i) => <Proof key={i} src={reading.urls[i]} page={i} width={p.width} height={p.height} findings={report.findings} active={active} fly={fly} onPick={pick} alt={`Your label artwork, page ${i + 1}`} />)}</div>
            <div className="mx-[18px] flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-quiet" onClick={() => step(-1)} aria-label="Previous finding">&larr;</button>
              <button type="button" className="btn btn-quiet" onClick={() => step(1)} aria-label="Next finding">&rarr;</button>
              <span className="px-2 tabular-nums text-muted">{active === null ? `${report.findings.length} findings` : `${active + 1} of ${report.findings.length}`}</span>
              {fly && active !== null && <button type="button" className="btn btn-quiet" onClick={() => setFly(false)}>Whole label</button>}
              <button type="button" className="btn btn-quiet ml-auto" onClick={() => setJar(true)}>See it on a jar</button>
            </div>
          </div>
            <p className="mx-[18px] mt-4 text-sm text-muted">This page is <span className="font-mono">{reading.pages.map((p) => `${Math.round(p.width)} × ${Math.round(p.height)} mm`).join(", ")}</span>. Type sizes are only right if that&rsquo;s the print size. <a className="link whitespace-nowrap" href="#pack">Add pack details</a> to check more.</p>
          </div>
        </div>
        <div className="min-w-0">
          <p role="status" className="sr-only">{report.headline}</p>
          {(["problem", "unknown"] as const).map((status) => {
            const list = report.findings.map((f, i) => ({ f, i })).filter((x) => x.f.status === status);
            return list.length > 0 && (
              <div key={status} className="mb-8">
                <h2 className={`text-2xl ${status === "problem" ? "text-mark" : "text-query"}`}>{status === "problem" ? "Problems found" : "Couldn’t check"}</h2>
                <ol className="mt-3 border-t border-line">{list.map(({ f, i }) => <Row key={`${f.check}${f.title}${i}`} f={f} i={i} open={active === i} toggle={() => (active === i ? setActive(null) : pick(i))} />)}</ol>
              </div>
            );
          })}
          <p className="mt-8 text-muted">{report.verdict === "problems" ? `For everything else: nothing${NOTHING_FOUND.slice(7)}.` : report.verdict === "unknown" ? "Some things weren't checked. A competent person must still review this label." : `${NOTHING_FOUND}.`}</p>
          <form id="pack" className="mt-10 scroll-mt-4 rounded-xl border border-line bg-surface p-5" onSubmit={(e) => e.preventDefault()}>
            <h2 className="text-xl">About this pack</h2>
            <p className="mt-1 text-muted">The more you fill in, the more gets checked.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">Name of the food<input className="field mt-1" value={pack.foodName ?? ""} maxLength={120} onChange={(e) => edit({ foodName: e.target.value })} /></label>
              <label className="block">Largest face of the pack<select className="field mt-1" value={pack.largestFaceCm2 === undefined ? "" : pack.largestFaceCm2 < 80 ? "s" : "l"} onChange={(e) => edit({ largestFaceCm2: e.target.value === "" ? undefined : e.target.value === "s" ? 79 : 80 })}><option value="">Not sure</option><option value="s">Under 80 cm²</option><option value="l">80 cm² or more</option></select></label>
              <label className="block sm:col-span-2">Ingredients shown in pictures<input className="field mt-1" defaultValue={pack.pictured?.join(", ") ?? ""} maxLength={200} aria-describedby="pic-hint" onChange={(e) => edit({ pictured: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /><span id="pic-hint" className="text-sm text-muted">Separate with commas</span></label>
              <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" className="mt-1 size-5 accent-mark" checked={!!pack.nutritionExempt} onChange={(e) => edit({ nutritionExempt: e.target.checked })} />We&rsquo;re a very small producer selling direct or locally, so we don&rsquo;t need a nutrition table</label>
            </div>
          </form>
        </div>
      </div>
      {jar && <JarPreview src={reading.urls[0]} w={reading.pages[0].width} h={reading.pages[0].height} close={() => setJar(false)} />}
    </div></section>
  );
}

const blobOf = (url: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

function Row({ f, i, open, toggle }: { f: Finding; i: number; open: boolean; toggle: () => void }) {
  const r = rule(f.rule);
  return (
    <li id={`finding-${i}`} className="scroll-mt-[52svh] border-b border-line lg:scroll-mt-4">
      <h3 className="text-base font-semibold tracking-normal">
        <button type="button" aria-expanded={open} aria-controls={`detail-${i}`} onClick={toggle} className="flex w-full cursor-pointer gap-3 py-4 text-left leading-snug hover:bg-surface">
          <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${f.status === "problem" ? "bg-mark text-mark-fg" : "bg-query text-query-fg"}`}>{i + 1}</span>
          <span className="min-w-0 flex-1 break-words">{f.title}<span className="block text-sm font-normal text-muted">{CHECK_NAMES[f.check]}</span></span>
          <span aria-hidden="true" className="text-xl leading-none text-muted">{open ? "−" : "+"}</span>
        </button>
      </h3>
      <div id={`detail-${i}`}>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
              <div className="pb-5 pl-9">
                <p className="break-words">{f.detail}</p>
                <blockquote className="mt-3 border-l-2 border-edge pl-3 text-sm text-muted">&ldquo;{r.quote}&rdquo;<br /><a className="link" href={r.url} target="_blank" rel="noreferrer">{r.source}, {r.cite}</a>, read {r.checked}{r.basis !== "GB guidance" && " (EU text of the same article)"}</blockquote>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
}
