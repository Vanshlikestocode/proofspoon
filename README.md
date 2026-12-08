# Proofspoon

**[Try it live](https://proofspoon.vercel.app)**: no sign-up needed.

[![Proofspoon home page](docs/images/home.jpg)](https://proofspoon.vercel.app)

![Proofspoon in use](docs/images/in-use.jpg)

Finds likely mistakes on UK food labels before they're printed. Drop in a PDF of the artwork and see problems pinned to the spot, each with the rule it comes from.

- **Private.** The PDF is read in the browser and never uploaded. No accounts, tracking or keys.
- **Never says a label is fine.** Every result is "problems found", "couldn't check" or "nothing found by these checks; a competent person must still review".
- **Publishes its misses.** In the last blind test it silently missed 1 of 78 allergen faults, on made-up labels. The test before that, 13 of 76. [How it was tested](docs/EVALUATION.md).

It covers prepacked food sold in Great Britain. It isn't legal advice, and the producer stays responsible for the label.

## What it checks

Allergens and whether they stand out, required information, ingredient percentages, type height in millimetres, date wording, and the nutrition table's order, units and arithmetic. [The rules and their sources](docs/RULES.md).

## Run it

```bash
cd web && npm ci && npm run dev
```

Tests: `npm test`, `npm run lint`, `npm run typecheck`, then `npm run build && npm run e2e` (needs Google Chrome).

## Not done

- A person must check eight rules against legislation.gov.uk, which blocks automated reading.
- No food labelling specialist has reviewed the rules, and no real packs have been tested.
- It isn't on sale. Insurance and terms of service come first.

MIT licence. PDFium and Tesseract keep their own licences.
