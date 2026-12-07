# Architecture

One static Next.js site. No server code, database, accounts, analytics or keys. The browser does all the work.

```
PDF bytes
  -> reader   PDFium (WASM, in a Web Worker): each character's box, font, weight, colour, angle; images; shapes; a picture of the page
  -> sight    drops characters nobody can see (hidden, off the page, same colour as the background)
  -> OCR      Tesseract (WASM, self-hosted), only when pictures or outlined shapes could hold words
  -> layout   characters -> words -> lines -> blocks -> one Label model (millimetres)
  -> checks   pure functions: Label + pack details -> Finding[]
  -> report   pins on the artwork, list, downloadable HTML
```

| Part | Where | Depends on |
|---|---|---|
| Reader | `web/src/engine/reader.ts` | PDFium |
| Layout | `web/src/engine/layout.ts` | nothing |
| Rules table (citation, quote, date) | `web/src/engine/rules.ts` | nothing |
| Allergen dictionary | `web/src/engine/allergens.ts` | nothing |
| Checks | `web/src/engine/checks/*.ts` | layout, rules |
| Verdict + report | `web/src/engine/report.ts` | checks |
| Pages | `web/src/app` | engine |

## Decisions
1. **PDFium, not pdf.js.** x-height needs true glyph boxes and emphasis needs font weight and colour. PDFium gives both, and the same WASM runs in Node for tests. MIT wrapper over BSD code.
2. **Rules, not a language model.** Repeatable, free, private, citable.
3. **"Couldn't check" is a first-class result.** Every check returns `problem`, `unknown` or `clear`, and `clear` is only ever shown as "nothing found".
4. **Unknown ingredients are shown.** An ingredient in neither dictionary becomes `unknown`, so a gap in our list is visible.
5. **OCR text can raise a problem but never clear one.** Anything that rests on OCR is at best `unknown`.

## Limits and hostile files
40 MB, 12 pages, 60,000 characters, 60 s, in a Worker that can be killed. Password-protected, broken or non-PDF files
get a plain message. All PDF text is rendered as text, never HTML. CSP allows same-origin only, so artwork cannot be sent out.

## Tests
Vitest for layout and every rule; hostile PDFs through the real reader; a scored test set (`docs/EVALUATION.md`);
Playwright + axe against the production build at 375 and 1440 px.
