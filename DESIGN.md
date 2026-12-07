# Design

## The 10 questions
1. **Product:** "Drop in my label and show me what's wrong before I print it."
2. **Users:** a small food maker or designer, at a desk, a few times a month, nervous about a print bill; sometimes on a phone to read a report.
3. **Industry:** food packaging and print. They trust proofs, printers' marks, rulers and loupes.
4. **Personality:** exact, plain-spoken, on your side. NOT a legal portal and NOT an AI assistant.
5. **Colour:** a dark press room with the white proof as the brightest thing. Accent = dieline pink, the colour cutters draw in; it means "look here". Cyan (process C) means "couldn't check". Nothing is ever green: there is no pass.
6. **Type:** Bricolage Grotesque for headings and interface; Newsreader italic for one word in the headline; Spline Sans Mono for measurements only.
7. **References:** a press proof with crop and registration marks (frame of the artwork); a loupe (zoomed finding); a correction slip stapled to a proof (findings list); the user's "Relay" reference (near-black, one accent, a real rendered ribbon, the live product first).
8. **Components:** drop zone, sample picker, pack-details form, proof viewer with pins, finding row, verdict banner, x-height gauge, rules table, miss-rate chart, report.
9. **Information:** Home (tool first), Rules, Miss rates. A result leads with the verdict, allergens first.
10. **Signature:** numbered pins on the real artwork, with printers' marks around the sheet and a web of labels running behind it.

## Modes
Home above the fold: Persuade, with the tool working. Result: Operate. Rules and miss rates: Read.

## Directions considered
- *Light viewing booth* (neutral grey, white proofs): honest, but flat beside the user's reference.
- *Kitchen-label kraft paper*: looks like a farm shop and undersells the precision.
- **Press room at night** (chosen): the proof glows, so the eye goes to the artwork and its pins.

## Tokens
| Role | Hex | Use |
|---|---|---|
| bg | #0E0F10 | page |
| surface | #17191B | panels |
| raised | #212427 | inputs, hover |
| line | #35393D | rules |
| fg | #F3F1EC | text |
| muted | #B4B6B5 | secondary text |
| proof | #FFFFFF | artwork sheet |
| mark | #FF5C9A | problem, primary action |
| mark-fg | #1B060E | text on mark |
| query | #5CC8E8 | couldn't check |
| plain | #D9D5CA | nothing found |

Spacing 4/8/12/16/24/32/48/64/96. Radii: 2 (proof), 6 (controls), 12 (panels). Motion 120/200/320 ms, ease-out.

## Screens
```
HOME   [name]                     Rules  Miss rates  Price
       Headline (2 lines)        +--- proof with crop marks ---+
       one sentence              |  real sample label, pins    |
       [Choose a PDF] [samples]  +-----------------------------+
       --- web of labels, rendered, behind ---
RESULT verdict banner: "3 problems found. 4 things we couldn't check."
       proof + pins (left, sticky)  |  findings, allergens first (right); on phones proof above list
```

## Motion
Pins drop in once, in order, when a result lands (anime.js). Choosing a finding moves the proof to its pin. Chart draws
once. Reduced motion: everything simply appears.

## Wording rule
Never "compliant", "safe", "pass", a tick, or green.
