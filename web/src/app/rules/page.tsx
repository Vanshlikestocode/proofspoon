import type { Metadata } from "next";
import { RULES } from "@/engine/rules";
export const metadata: Metadata = { title: "The rules we check" };
export default function Rules() {
  const eu = RULES.filter((r) => r.basis !== "GB guidance").length;
  return (
    <div className="wrap pb-12 pt-28">
      <h1 className="text-[clamp(2.4rem,5vw,4rem)]">The rules we check</h1>
      <p className="mt-5 max-w-[65ch] text-lg text-muted">Every finding points to one of these {RULES.length} entries. They cover prepacked food sold in Great Britain. Northern Ireland, loose food, food packed for direct sale, health claims, alcoholic drinks and meat origin aren&rsquo;t covered.</p>
      <p className="mt-4 max-w-[65ch] rounded-md border border-edge bg-surface p-4"><strong className="font-semibold">Still to be checked by a person.</strong> legislation.gov.uk blocks automated reading, so {eu} entries quote the European text of the same article and are marked. Great Britain&rsquo;s version can differ. The UK and EU have signed an agreement on food rules that will apply from 1 March 2028, so these may change.</p>
      <ul className="mt-10 border-t border-line">
        {RULES.map((r) => (
          <li key={r.id} className="grid gap-x-8 gap-y-2 border-b border-line py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)]">
            <h2 className="text-lg leading-snug">{r.title}</h2>
            <p>{r.says}</p>
            <p className="text-sm text-muted">&ldquo;{r.quote}&rdquo;<br /><a className="link" href={r.url}>{r.source}, {r.cite}</a><br />Read {r.checked}{r.basis !== "GB guidance" && <span className="text-query">. EU text of the same article</span>}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
