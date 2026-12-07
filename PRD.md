# Label checker (working name): PRD

Written 2026-12-07, before any code. The working name is neutral; the user picks the public one at ship time.

## Problem
A small UK food producer signs off label artwork, prints thousands, then learns that an allergen was not
emphasised or the type was too small. The fix is a reprint at best and a recall or a death at worst. A human check
costs £250 a label ex VAT at [SALSA](https://www.salsafood.co.uk/services/label-check), so short runs and recipe
changes often go unchecked.

## Who it is for
| User | Job | Today |
|---|---|---|
| Founder or technical lead at a 1-20 person food maker | "Before I press print, tell me what's likely wrong and where" | Reads guidance, asks a friend, or pays £250 |
| Label designer or small print shop | "Don't let me send a client's 1.0 mm type to plate" | Eyeballs it, or measures by hand in Illustrator |
| Co-packer or retailer buyer with many tiny suppliers | "Screen labels before our technical person reads them" | Reads every one by hand |

There are 12,130 UK food and drink manufacturers (FDF, no year given). How many are small is unsourced.

## What it does
PDF artwork in, findings out. Each finding is pinned to the spot on the artwork with the rule behind it. The file is
read inside the browser and is never uploaded.

**In v1:** prepacked food sold in Great Britain. Required particulars, allergens and emphasis, QUID, x-height, date
marks, nutrition table, report download, sample labels, a published miss rate per check.

**Out of v1:** Northern Ireland, loose food and food packed for direct sale, health and nutrition claims, alcoholic
drinks, meat and fish origin rules, supplements, infant and medical foods, recipe matching. Where the label looks like
one of these, the report says "couldn't check".

## The one safety rule
A missed allergen can kill someone. There is no pass. A result is one of:
1. **Problem found**
2. **Couldn't check**
3. **Nothing found by these checks; a competent person must still review**

The words "compliant", "safe" and "pass" never describe a label. A test fails the build if they appear in a report.
The tool sees only the artwork: it cannot know whether the ingredients list matches the recipe, and every report says so.
The producer stays legally responsible (Reg. 1169/2011 Art. 8).

## Price
£29 a label, first label free. No payment flow in v1. **Before charging anyone:** professional indemnity and product
liability insurance, terms capping liability, and a solicitor's read of both. Serving cost is about nil (static site).

## Rivals, checked 2026-12-07
| Rival | Price | What it lacks | Where it beats us |
|---|---|---|---|
| SALSA label check | £250/label ex VAT | Speed, price | A human specialist who sees the recipe |
| [LabelGuard](https://www.foodlabelallergencheck.com/pricing) **(missed by our research)** | $9 to unlock a report, $29 a check, $79/mo for 50 | No x-height measurement mentioned; "pass/fail" wording; "99.7% accuracy" with no method on the page read | Cheaper, five markets, already live |
| [ArtworkIQ](https://artworkiq.co.uk/pricing) **(missed by our research)** | £375/mo, annual | Price; sends artwork to an AI provider | Compares artwork with the approved copy |
| GoVisually | Free check is US rules only; UK sits in an unpriced suite | UK depth | Approval workflow |
| Food Label Maker | from $49/mo | Builds labels; doesn't audit finished artwork | Recipe database |

**The edge, restated.** "No cheap UK checker exists" is no longer true, so it isn't the pitch. What none of the pages
we read claim:
1. **Print geometry:** x-height measured in millimetres from the vector file.
2. **The file never leaves your computer.** Unreleased artwork is confidential.
3. **A published miss rate with its method**, and "couldn't check" instead of a guess.
4. Same input, same answer: fixed rules with citations, not a chat model.

Edge strength: **medium**, down from "medium-strong". LabelGuard could add any of these.

## Metrics
| Stage | Measure | Target |
|---|---|---|
| Activation | Visitors who open a sample or their own PDF | 40% |
| Value | Own-PDF checks that reach a report | 85% |
| Trust | Silent allergen misses reported by users | 0; any one pauses the product |
| Revenue | Paid checks | 300 by month 6 |

v1 ships no analytics, so these need a privacy-friendly counter before launch marketing.

## Month-6 kill line
Fewer than 40 paying producers, or fewer than 300 paid checks, by month 6: stop. The clock starts when charging starts.

## Risks
- **Liability** for a missed allergen: insurance and terms first; wording tests; every ingredient the dictionary doesn't know is shown, never ignored.
- **The law moves.** The UK-EU SPS agreement was signed on 20 November 2026 and will apply from 1 March 2028. GOV.UK says rules may change. That is upkeep work and also the reason to keep paying.
- **Our test labels are invented.** Real artwork is messier. See `docs/EVALUATION.md`.

## Years 2-5
Northern Ireland, packed-for-direct-sale labels, recipe-to-label matching, re-check of saved labels when law changes, batch checks for print shops.
