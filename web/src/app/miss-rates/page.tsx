import type { Metadata } from "next";
import { Chart } from "@/components/Chart";
import { BLIND, FIRST, pct, worst } from "@/lib/scores";
export const metadata: Metadata = { title: "Miss rates" };
export default function MissRates() {
  const a = BLIND.allergens;
  const chart = BLIND.rows.map(({ name, caught, couldnt, silent }) => ({ name, caught, couldnt, silent }));
  return (
    <div className="wrap pb-12 pt-28">
      <h1 className="max-w-[18ch] text-[clamp(2.4rem,5vw,4rem)]">It missed {a.silent} of {a.n} allergen faults</h1>
      <p className="mt-5 max-w-[65ch] text-lg">That&rsquo;s {pct(a.silent / a.n)} missed without a word, on {BLIND.labels} made-up labels. The set is small: the true rate on labels like these could be as high as {pct(worst(a.silent, a.n))}. Real labels are messier, so expect more misses. Don&rsquo;t rely on this to find allergens.</p>
      <section aria-labelledby="by-check" className="mt-12">
        <h2 id="by-check" className="text-3xl">Every check, allergens first</h2>
        <div className="mt-6"><Chart rows={chart} /></div>
        <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Miss rates table">
          <table className="w-full min-w-[36rem] border-collapse text-left tabular-nums">
            <thead><tr className="border-b border-edge">{["Check", "Missed silently", "Miss rate", "Faults", "Caught", "Couldn’t check"].map((h) => <th key={h} scope="col" className="py-3 pr-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {[{ id: "a", name: "All allergen checks", ...a }, ...BLIND.rows, { id: "all", name: "Everything", ...BLIND.all }].map((r) => (
                <tr key={r.id} className={`border-b border-line ${r.id === "a" || r.id === "all" ? "font-semibold" : ""}`}><th scope="row" className="py-2.5 pr-4 font-[inherit]">{r.name}</th><td className={r.silent ? "text-mark" : ""}>{r.silent}</td><td>{pct(r.silent / r.n)}</td><td>{r.n}</td><td>{r.caught}</td><td>{r.couldnt}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-5 max-w-[65ch] text-muted">False alarms: {BLIND.cleanAlarmed} of the {BLIND.clean} labels with no planted fault got at least one. There were {BLIND.falseAlarms} in all.</p>
      </section>
      <section aria-labelledby="how" className="mt-14 grid gap-x-12 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <h2 id="how" className="text-3xl">How we tested</h2>
        <div className="max-w-[65ch] space-y-4">
          <p>The labels were written with known faults by a separate AI agent that hadn&rsquo;t seen the checker&rsquo;s rules. The checker was frozen, then scored on them once, on {new Date(BLIND.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. Other labels were used for tuning.</p>
          <p>&ldquo;Missed silently&rdquo; means it raised neither a problem nor a &ldquo;couldn&rsquo;t check&rdquo; at the fault.</p>
          <p>Five of the six missing percentages were missed. In four of those, the ingredient was an allergen left off the list altogether, and the allergen check caught it.</p>
          <p>An earlier blind set of {FIRST.labels} labels went worse. It missed {FIRST.allergens.silent} of {FIRST.allergens.n} allergen faults ({pct(FIRST.allergens.silent / FIRST.allergens.n)}), and {FIRST.cleanAlarmed} of {FIRST.clean} clean labels got a false alarm. We fixed what it showed us, so that set no longer counts as a test.</p>
          <p>No real packs have been tested, and no food labelling specialist has checked the answers yet.</p>
        </div>
      </section>
    </div>
  );
}
