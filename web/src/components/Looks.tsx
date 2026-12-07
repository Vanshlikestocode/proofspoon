"use client";
import SmoothTab from "./vendor/SmoothTab";

const Panel = ({ title, children, ask }: { title: string; children: React.ReactNode; ask: string }) => (
  <div className="grid items-center gap-8 md:grid-cols-2">
    <div><h3 className="text-2xl">{title}</h3><p className="mt-3 max-w-[48ch] text-muted">{ask}</p></div>
    <div className="rounded-proof bg-proof p-6 text-ink">{children}</div>
  </div>
);
const Bad = ({ children }: { children: React.ReactNode }) => <span className="rounded-[2px] outline-2 outline-offset-2 outline-[#c2185b]">{children}</span>;

export function Looks() {
  return (
    <SmoothTab label="What it looks at" items={[
      { id: "allergens", title: "Allergens", content: <Panel title="Butter isn’t enough. It has to say milk." ask="It reads the ingredients for the 14 allergens, their derivatives and lookalikes, and checks that each one stands out. Coconut isn’t a nut; ghee is milk."><p className="text-lg leading-relaxed"><b>Ingredients:</b> <b>Oat</b> flakes, <Bad>ghee</Bad>, sugar, coconut, <Bad>almonds</Bad> (4%), salt.</p></Panel> },
      { id: "type", title: "Type size", content: <Panel title="Measured on your artwork, in millimetres" ask="Lowercase letters must be at least 1.2 mm tall, or 0.9 mm on the smallest packs. It measures the letter shapes in the PDF."><p className="flex items-center gap-5"><span className="border-y border-[#c2185b] text-7xl leading-[0.48]">x</span><span className="font-mono text-lg">0.94 mm<br />needs 1.20</span></p></Panel> },
      { id: "nutrition", title: "Nutrition", content: <Panel title="The table has to add up" ask="Rows in the right order, the right units, and energy that matches the fat, carbohydrate and protein."><dl className="grid grid-cols-2 gap-y-1 tabular-nums"><dt>Energy</dt><dd className="text-right"><Bad>1204 kJ</Bad></dd><dt>Fat</dt><dd className="text-right">21 g</dd><dt className="pl-3">of which saturates</dt><dd className="text-right">2.4 g</dd><dt>Carbohydrate</dt><dd className="text-right">58 g</dd></dl></Panel> },
      { id: "rest", title: "The rest", content: <Panel title="The small things that cause a reprint" ask="Quantity, date wording, a UK address, percentages for named ingredients, storage advice."><p className="text-lg"><Bad>Expires:</Bad> see lid<br />Maple and <Bad>pecan</Bad> granola</p></Panel> },
    ]} />
  );
}
