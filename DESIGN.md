# Design

## The 10 questions
1. **Product:** "Drop in my label and show me what's wrong before I print it."
2. **Users:** a small food maker or designer, at a desk, a few times a month, nervous about a print bill; sometimes on a phone to read a report.
3. **Industry:** food packaging and print. They trust proofs, printers' marks, rulers and loupes.
4. **Personality:** exact, plain-spoken, on your side. NOT a legal portal and NOT an AI assistant.
5. **Colour:** a jam jar in daylight. Pistachio wall while you play, honey once the label comes off, raspberry for problems and for our own misses, blue for "couldn't check". Pistachio is never behind a result: there is no pass.
6. **Type:** Caprasimo for headings, Figtree for everything else, Spline Sans Mono for measurements only. All SIL Open Font Licence, self-hosted by next/font.
7. **References:** doomscalise.com (one dive, one line per scene, a saved-up payoff); a press proof with crop marks; a loupe; printed stickers.
8. **Components:** drop zone, sample picker, pack-details form, proof viewer with pins, finding row, verdict banner, x-height gauge, rules table, miss-rate chart, report.
9. **Information:** Home (tool first), Rules, Miss rates. A result leads with the verdict, allergens first.
10. **Signature:** a real-time jar whose label you dive into until the ink dots look like planets, then peel off flat into the real proof.

## Modes
Home above the fold: Persuade, with the tool working. Result: Operate. Rules and miss rates: Read.

## Directions considered
Pistachio wall with Caprasimo, raspberry wall with Shrikhand, honey wall with Bagel Fat One. Honey vanished against honey,
and raspberry made the raspberry marks useless, so **pistachio with Caprasimo**.

## Tokens
In `web/src/app/globals.css`: bg #FFD160, surface #FFE39A, raised #FFF0C4, fg #3B0A1E, muted #662038, wall #C9DC8A,
mark #A80840 (problem, primary action), query #0F4F8A (couldn't check).

Spacing 4/8/12/16/24/32/48/64/96. Radii: 2 (proof), 6 (controls), 12 (panels). Motion 120/200/320 ms, ease-out.

## Screens
```
HOME   sticky full-screen jar; scroll is the camera: jar, ink dots, type size, "ghee" opens to "milk", energy, peeled flat
       then: Now yours (drop a PDF, samples), miss rates, price, limits
CHECK  your artwork wraps the jar, peels off and lands as the proof
RESULT verdict and warning; proof with pins (sticky), findings beside it. On phones the proof sticks above the list
```

## Motion
Scroll drives the camera; choosing a finding flies across the artwork; pins drop in once. Reduced motion or no WebGL gets a
still jar and the same tool.

## Wording rule
Never "compliant", "safe", "pass", a tick, or a green result.
