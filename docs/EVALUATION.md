# How often it misses things

The number that matters is silent misses: faults where the checker raised neither a problem nor a "couldn't check".

| | Allergen faults | Silent | Couldn't check | Caught |
|---|---|---|---|---|
| Blind set 2 (70 labels), the published score | 78 | **1 (1%)** | 3 | 74 |
| Blind set 1 (64 labels), before its fixes | 76 | **13 (17%)** | 4 | 59 |

Across every check, blind set 2 had 158 faults: 144 caught, 8 couldn't check, 6 silent. One of its 16 clean labels got a false alarm, and there were 6 false alarms in all. Scores for each check are on the site's miss-rates page and in `evals/heldout2-first-run.json`.

With 78 faults, a 95% interval puts the true allergen miss rate on labels like these anywhere up to 7%.

## What was missed

- A "Contains milk, soya & wheat" panel, set in large type and split over several lines.
- Five of six missing percentages. In four, the ingredient was an allergen left off the list altogether, which the allergen check caught. The fifth was in a list that couldn't be read, which was reported.

## Method

1. `evals/tuning` was used while building.
2. `evals/heldout` was written by a separate AI agent that hadn't seen the checker. It was scored once (`evals/heldout-first-run.json`), then used for tuning, so it's no longer blind.
3. An independent code review found more allergen gaps. They were fixed and tested.
4. The checker was frozen (commit "Fix the independent review's findings; freeze the engine before blind set 2").
5. `evals/heldout2`, by another agent that hadn't seen the checker, was scored once (`evals/heldout2-first-run.json`). Nothing in the checker has been tuned on it.

Between the two sets the scorer was made stricter: a general "couldn't check" no longer excuses a missed allergen statement or claim.

## Limits

- Every label is invented. No real packs were used, because retailers' photos can't be reused commercially.
- AI agents wrote the labels and the answers. No food labelling specialist has checked either, and an agent may share the checker's blind spots.
- Most checks have only five faults, so "0 missed" says little.
- OCR was scored in Node. Browser OCR uses the same engine and was only spot-checked.

Run it: `cd web && npx tsx ../evals/score.mts heldout2 -v`
