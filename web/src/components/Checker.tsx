"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyse, CAVEAT, CHECK_NAMES, NOTHING_FOUND } from "@/engine/analyse";
import { rule } from "@/engine/rules";
import type { Finding, Pack } from "@/engine/types";
import { SAMPLES } from "@/lib/samples";
import samples from "@/data/samples.json";
import { Proof } from "./Proof";
import { readLabel, type Reading } from "./read";
import { reportHtml } from "./report";

type State = { at: "start" } | { at: "busy"; say: string; name: string } | { at: "error"; message: string } | { at: "done"; name: string; reading: Reading };
const demo = samples.granola as unknown as { width: number; height: number; findings: Finding[] };

export function Checker() {
  const [state, setState] = useState<State>({ at: "start" });
  const [pack, setPack] = useState<Pack>({});
  const [over, setOver] = useState(false);
  const top = useRef<HTMLDivElement>(null);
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
    top.current?.scrollIntoView({ block: "start" });
    try {
      const r = await readLabel(await load(), (say) => mine === job.current && setState({ at: "busy", say, name }), ctl.signal);
      if (mine !== job.current) r.urls.forEach((u) => URL.revokeObjectURL(u));
      else setState({ at: "done", name, reading: r });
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
        {over && <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-xl border-2 border-dashed border-mark bg-bg/90 text-3xl font-semibold">Drop the label here</div>}
        {state.at === "done" ? <Result name={state.name} reading={state.reading} pack={pack} setPack={setPack} reset={reset} /> : (
          <div className="relative isolate overflow-x-clip">
            <div aria-hidden="true" className="absolute inset-x-0 -top-24 bottom-0 -z-10 bg-[linear-gradient(90deg,#0e0f10_0%,#0e0f10f2_34%,#0e0f1000_62%),linear-gradient(0deg,#0e0f10_0%,#0e0f1000_22%),linear-gradient(180deg,#0e0f10f2_0%,#0e0f1000_18%),url(/ribbon.webp)] bg-cover bg-[position:62%_40%] bg-no-repeat max-lg:bg-[linear-gradient(#0e0f10e8,#0e0f10e8_60%,#0e0f1066),url(/ribbon.webp)]" />
            <div className="wrap grid items-center gap-x-12 gap-y-10 pb-20 pt-8 lg:min-h-[46rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              <div className="min-w-0">
                <h1 className="text-[clamp(2.6rem,6vw,4.6rem)]">Find the mistake before the printer <em className="font-serif font-normal">does.</em></h1>
                <p className="mt-6 max-w-[46ch] text-lg text-fg">Drop in your finished label artwork. See likely problems against Great Britain&rsquo;s food labelling rules, pinned to the spot.</p>
                {state.at === "busy" ? (
                  <div className="mt-8 max-w-md rounded-xl border border-line bg-surface p-5">
                    <p className="font-semibold">{state.say}&hellip;</p>
                    <p className="mt-1 break-words text-muted">{state.name}</p>
                    <div className="mt-4 h-1 overflow-hidden rounded bg-raised"><motion.div className="h-full w-1/3 bg-mark" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }} /></div>
                    <button type="button" className="btn btn-quiet mt-4" onClick={reset}>Stop</button>
                  </div>
                ) : (
                  <>
                    {state.at === "error" && <div role="alert" className="mt-8 max-w-md rounded-md border-l-4 border-mark bg-surface p-4"><p className="font-semibold">Couldn&rsquo;t check that file</p><p className="mt-1 text-muted">{state.message}</p></div>}
                    <div className="mt-8 flex flex-wrap items-center gap-4">
                      <label className="btn btn-main has-focus-visible:outline-2 has-focus-visible:outline-fg">Choose a label PDF<input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
                      <p className="max-w-[26ch] text-sm leading-snug text-fg">It&rsquo;s read in this browser and never uploaded.</p>
                    </div>
                    <p className="mt-8 font-semibold">Or try one of ours</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {SAMPLES.map((s) => <li key={s.id}><button type="button" onClick={() => openSample(s.id)} className="cursor-pointer rounded-md border border-edge bg-surface px-4 py-2.5 text-left transition-colors hover:bg-raised"><span className="block font-semibold leading-tight">{s.title}</span><span className="block text-sm text-muted">{s.note}</span></button></li>)}
                    </ul>
                  </>
                )}
              </div>
              <figure className="min-w-0">
                <Proof src="/samples/granola.webp" page={0} width={demo.width} height={demo.height} findings={demo.findings.filter((f) => f.status === "problem")} alt="A granola label from our made-up brand, Hobbin & Fell, with numbered pins on four problems" />
                <figcaption className="mx-[18px] mt-3 rounded-md bg-surface px-4 py-3">
                  <ol className="space-y-1 text-sm">{demo.findings.filter((f) => f.status === "problem").map((f, i) => <li key={i} className="flex gap-2"><span className="w-4 font-bold text-mark">{i + 1}</span>{f.title}</li>)}</ol>
                </figcaption>
              </figure>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

function Result({ name, reading, pack, setPack, reset }: { name: string; reading: Reading; pack: Pack; setPack: (p: Pack) => void; reset: () => void }) {
  const report = useMemo(() => analyse(reading.pages, reading.ocr, pack), [reading, pack]);
  const [active, setActive] = useState<number | null>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  // Editing the pack details renumbers findings, so let go of the open one.
  const edit = (p: Partial<Pack>) => { setActive(null); setPack({ ...pack, ...p }); };
  const pick = (i: number) => { setActive(i); requestAnimationFrame(() => document.getElementById(`finding-${i}`)?.scrollIntoView({ block: "nearest" })); };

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
    <section aria-labelledby="verdict" className="wrap pb-16 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div className="min-w-0">
          <h1 id="verdict" ref={head} tabIndex={-1} className={`text-[clamp(2rem,4.5vw,3.4rem)] outline-none ${report.verdict === "problems" ? "text-mark" : report.verdict === "unknown" ? "text-query" : "text-plain"}`}>{report.headline}</h1>
          <p className="mt-2 break-words text-muted">{name}</p>
        </div>
        <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={() => void download()}>Download report</button><button type="button" className="btn btn-quiet" onClick={reset}>Check another</button></div>
      </div>
      <p className="mt-5 max-w-[85ch] rounded-md border border-edge bg-surface p-4"><strong className="font-semibold">A competent person must still review this label.</strong> {CAVEAT}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <div className="space-y-4 lg:sticky lg:top-4">
            <div className="max-h-[80vh] overflow-y-auto">{reading.pages.map((p, i) => <Proof key={i} src={reading.urls[i]} page={i} width={p.width} height={p.height} findings={report.findings} active={active} onPick={pick} alt={`Your label artwork, page ${i + 1}`} />)}</div>
            <p className="mx-[18px] text-sm text-muted">This page is <span className="font-mono">{reading.pages.map((p) => `${Math.round(p.width)} × ${Math.round(p.height)} mm`).join(", ")}</span>. Type sizes are only right if that&rsquo;s the print size. <a className="link whitespace-nowrap" href="#pack">Add pack details</a> to check more.</p>
          </div>
        </div>
        <div className="min-w-0">
          <p role="status" className="sr-only">{report.headline}</p>
          {(["problem", "unknown"] as const).map((status) => {
            const list = report.findings.map((f, i) => ({ f, i })).filter((x) => x.f.status === status);
            return list.length > 0 && (
              <div key={status} className="mb-8">
                <h2 className={`text-2xl ${status === "problem" ? "text-mark" : "text-query"}`}>{status === "problem" ? "Problems found" : "Couldn’t check"}</h2>
                <ol className="mt-3 border-t border-line">{list.map(({ f, i }) => <Row key={`${f.check}${f.title}${i}`} f={f} i={i} open={active === i} toggle={() => setActive(active === i ? null : i)} />)}</ol>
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
    </section>
  );
}

const blobOf = (url: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

function Row({ f, i, open, toggle }: { f: Finding; i: number; open: boolean; toggle: () => void }) {
  const r = rule(f.rule);
  return (
    <li id={`finding-${i}`} className="border-b border-line">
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
