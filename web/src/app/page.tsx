import Link from "next/link";
import { Checker } from "@/components/Checker";
import CountUp from "@/components/vendor/CountUp";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/vendor/accordion";
import { BLIND, FIRST } from "@/lib/scores";

const LIMITS: [string, string][] = [
  ["Can it tell me a label is fine?", "No. The best it can say is that these checks found nothing. It can miss things, so a competent person must review every label, and you stay legally responsible for it."],
  ["Does it know my recipe?", "No. It only sees the artwork. If an allergen is in the food but left off the label altogether, it usually can’t know."],
  ["What if my text is outlined or an image?", "It tries to read it, but reading pictures is less reliable. Text read that way can raise a problem, but never clears one. Anything it can’t read is listed as “couldn’t check”."],
  ["Which foods does it cover?", "Prepacked food sold in England, Scotland and Wales. It doesn’t cover Northern Ireland, loose food, food packed on the premises for direct sale, health claims, alcoholic drinks or the origin of meat."],
  ["Where does my file go?", "Nowhere. The PDF is read inside your browser. There’s no upload, account or tracking, and the page can’t send files to other sites."],
];

export default function Home() {
  return (
    <>
      <Checker />
      <section aria-labelledby="misses" className="bg-mark py-24 text-mark-fg">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div>
            <p className="text-[clamp(6rem,17vw,13rem)] font-display leading-[0.85]" aria-hidden="true"><CountUp from={BLIND.allergens.n} to={BLIND.allergens.silent} duration={1.2} /><span className="text-[0.4em] tracking-normal"> of {BLIND.allergens.n}</span></p>
            {/* One jar for every allergen fault. */}
            <div aria-hidden="true" className="mt-8 grid grid-cols-[repeat(13,auto)] justify-start gap-1.5">{Array.from({ length: BLIND.allergens.n }, (_, i) => <svg key={i} viewBox="0 0 14 18" className={`w-[clamp(0.9rem,1.5vw,1.35rem)] ${i < BLIND.allergens.silent ? "text-[#ffd160]" : i < BLIND.allergens.silent + BLIND.allergens.couldnt ? "text-[#9fd0ff]" : "text-mark-fg/30"}`}><path fill="currentColor" d="M2 0h10v3H2zM1.5 4h11Q14 5 14 7v8q0 3-3 3H3q-3 0-3-3V7q0-2 1.5-3z" /></svg>)}</div>
            <p className="mt-3 text-sm font-semibold"><span className="text-[#ffd160]">{BLIND.allergens.silent} missed</span>, <span className="text-[#b5dbff]">{BLIND.allergens.couldnt} couldn&rsquo;t check</span>, {BLIND.allergens.caught} caught</p>
          </div>
          <div>
            <h2 id="misses" className="text-[clamp(1.8rem,3.4vw,2.8rem)]">Allergen faults it missed in our last test</h2>
            <p className="mt-4 max-w-[55ch] text-lg">{BLIND.allergens.silent} of {BLIND.allergens.n}, on {BLIND.labels} made-up labels it hadn&rsquo;t seen. The test before that, it missed {FIRST.allergens.silent} of {FIRST.allergens.n}, and real labels are messier. A missed allergen can kill someone, so we publish the misses for every check. Treat this as a second pair of eyes.</p>
            <Link className="mt-5 inline-flex min-h-11 items-center font-semibold underline underline-offset-4" href="/miss-rates">See every miss rate</Link>
          </div>
        </div>
      </section>
      <section id="price" aria-labelledby="price-h" className="wrap grid gap-x-16 gap-y-8 py-24 lg:grid-cols-2">
        <div>
          <h2 id="price-h" className="text-[clamp(2rem,4vw,3.2rem)]">£29 a label. The first is free.</h2>
          <p className="mt-4 max-w-[50ch] text-lg text-muted">Re-check the same label as often as you like while you fix it. A reprint usually costs far more.</p>
        </div>
        <div className="self-end rounded-xl border border-edge p-6">
          <p className="font-semibold">Not on sale yet</p>
          <p className="mt-2 max-w-[55ch] text-muted">Before we charge anyone, we need professional indemnity insurance, terms of service, and a labelling specialist&rsquo;s review of the rules. Until then, every check on this page is free.</p>
        </div>
      </section>
      <section aria-labelledby="limits" className="wrap grid gap-x-16 gap-y-6 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <h2 id="limits" className="text-[clamp(2rem,4vw,3.2rem)]">What it can&rsquo;t do</h2>
        <Accordion type="single" collapsible className="border-t border-line">{LIMITS.map(([q, a]) => <AccordionItem key={q} value={q}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}</AccordionContent></AccordionItem>)}</Accordion>
      </section>
    </>
  );
}
