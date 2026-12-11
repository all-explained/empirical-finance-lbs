# TASK-149 outcome: Orchestrator reads Part XI and signs it off

Verified revision: the Verify commands ran on `52658b2`, an `origin/main` that contains the merges of TASK-146, TASK-147
and TASK-148 and the Gaussian affine library (TASK-159). An earlier full run on `7caec07` gave the same results. The only
site files that differ between `7caec07` and `fe7b85a` are the new FRED series, in `src/data/series`,
`src/lib/data/series.ts` and `scripts/data/fetch.py`, none of which Part XI reads. The commits from `52658b2` to `5ef4e54`
(the current `origin/main`) add only lines to `goals/course-site/decisions.jsonl`.

## Acceptance

- [x] `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` installed. `npm test`: 92 test files and 1070 tests passed. `npm run build`: `astro check` reported
  "Result (265 files): 0 errors, 0 warnings, 1 hint", and the static build wrote 43 pages.
- [x] `npm run screenshots` and `npm run clickthrough` pass for `40-yields-forwards-and-bond-returns`,
  `41-testing-the-expectations-hypothesis`, `42-level-slope-curvature-and-bond-risk-premia`,
  `09-time-varying-expected-returns` and `06-principal-components`.
  Evidence: all ten commands exited 0. Each `npm run screenshots -- <chapter>` wrote the light and dark pages at desktop and
  phone size. Each `npm run clickthrough -- <chapter>` passed at 1280px and 360px: Chapter 40 (9 and 6 actions on its two
  widgets), Chapter 41 (8 and 6), Chapter 42 (21 on `PCAExplorer`, 5 on `TentFactor`), Chapter 9 (9 and 5) and
  Chapter 6 (21 on `PCAExplorer`).
- [x] The outcome holds the four judgements and a `## Sign-off` section.
  Evidence: the sections "Voice", "Widgets", "Shared code and notation" and "Links across Parts", then `## Sign-off`.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: after the commit, `git diff --name-only origin/main` prints only
  `goals/course-site/tasks/TASK-149.outcome.md`.

## Summary

I read Chapters 40 to 42 (about 9,100 words with the maths) in the source and as built pages. A Playwright probe, kept in
`/tmp` and not committed, set every widget to the state that each "Try this" prompt describes and read the readout. It also
took element screenshots of all six widgets at 1280px and 360px in both themes, and I read them. The click-through script
drove every control. I also ran the click-through for Chapters 14, 37, 28 and 31, where the shared widgets that Part XI
extended are used: all four pass. I spot-checked paper numbers against `source/papers/`: Cochrane & Piazzesi (2005) give
the weights −2.14, 0.81, 3.00, 0.80 and −2.08, $R^2$ 0.35, loadings 1.24 and 1.43, the shares 98.6, 1.4, 0.03 and 0.02%,
and 24.3% for the fourth component (Tables 1 and 4 and the text beside them). Campbell & Shiller (1991) give −1.034 (0.620)
and −2.022 (1.205), with the simulated shares 0.047 and 0.024 (Table 1a). I did not check every page number.
I changed no chapter, widget, library or doc.

### Voice

The voice works for a reader who starts from zero, at the Part's ●● level. Each chapter opens on a number the reader can check
and ends the Hook on a question. Chapter 40 shows a safe bond that lost 17.16% in 2021. Chapter 41 shows that after a steep
curve the 10-year yield fell by 0.53 points when the hypothesis says it should rise. Chapter 42 shows that one signal still
forecasts every bond, but the famous tent is gone. Terms are defined where they first appear (yield curve, forward rate, par yield,
roll-down, shift, perfect-foresight spread, return-forecasting factor), the long derivations go in numbered steps or in
`<details>`, and every estimate comes with its standard error, sample and source. The chapters say what the data cannot
show: Chapter 40 calls the comparison with the short rates that followed "hindsight, not a test", Chapter 41 reads its
simulated shares "as a check of size, not as exact $p$-values", and Chapter 42 says "we cannot show" that the tent is unstable.
Each chapter puts the paper's numbers beside ours, marked "Theirs", and explains where the notation departs from the paper.

Defects, all small:
- Chapter 40, Hook: "zero-coupon yield" is used in the first sentence and defined only in the Intuition (change 3).
- Chapter 41, line 156: "Newey–West errors of 18 lags for each year the left-hand side spans" is hard to parse, and it never
  gives the lags it produces (18, 72 and 162 at 2, 5 and 10 years) (change 3).
- Chapter 41, Try this (line 54) says the simulated world has "a sample of the same length", but the readout shows 467 months
  against 455 for the data: the simulated curve has all 479 months, and the data lose 24 (change 3).
- Chapter 42 gives the standard errors as "Hansen–Hodrick with 12 lags", where Chapters 40 and 41 say eleven. The paper uses 12,
  but the chapter does not say that this is the paper's choice and one more than the overlap (change 4).
- Chapter 42, Intuition: the text gives the curvature's share as 0.03%, but the scree view of `PCAExplorer` prints "0.0%" on
  its third bar, and its readout lists only components 1 and 2. A reader cannot find the 0.03% (change 4).
- Chapter 42's three quiz questions write $b^{(n)}$, $R^2$ and $f^{(4)}$ as Unicode (`b⁽ⁿ⁾`, `R²`, `f⁽⁴⁾`). Chapters 9, 28
  and 38 put such symbols in `$…$` (change 4).

## Widgets

Each widget teaches what its caption says, and each prose number I compared with a readout matched.

- `YieldCurveMovie` (40): 1985-11 gives 7.79% and 9.79%; 2021-04 gives 0.07%; 2023-06 gives 5.38%, 3.83% and −1.55 points,
  flagged "inverted". At 2026-09 the forward view shows 5.84% at 10 years and 4.90% at 30, and the par view 5.31% at 10 years
  with the FRED rings. Play steps one month at a time (1986-11 after 1.5 seconds).
- `BondReturnCalc` (40): 10 years bought in 2021-12 reads +1.59, +0.41, −20.82, −18.82, −0.42, −19.24 and −17.16%.
  At 30 years: 2.06, 0.35, −58.06, −55.64 and −42.67%. At 10 years in 2023-10: 4.96, 0.41, +5.81, 11.17 and 11.82%.
- `PredictiveRegression` `predictor="spread"` (41): the data give −1.25 (0.70), $t$ against 1 of −3.20, $R^2$ 3.5%, 455 months;
  at 2 years 0.47 (0.68). The seeded world gives 2.45 with the true slope 1.00; with the moving premium −0.18 and −0.68 at 10 years,
  and the true slope −0.77, −0.76 and −0.58 at 2, 5 and 20 years. "Re-roll" changes the seed and the dots.
- `HorizonCurve` `predictor="spread"` (41): yield change, band at 10 years 0.43 to 7.15, median 2.64, 0.2% of 500 at or below the
  data; excess return 1.40 (0.51), $t$ 2.75, band −3.44 to 0.32, median −0.92, 0.0% above the data.
- `PCAExplorer` preset `gsw-levels` (42): 98.8% and 1.2%, 479 months, 1985-11 to 2026-09. The loadings at the end points
  match the Try this (the numbers test pins 0.69, −0.56, 0.52 and −0.48).
- `TentFactor` (42): range "all" gives 0.135, 0.042, 0.103, 0.134 and loadings 0.44, 0.83, 1.19, 1.54; 1985–2003 gives 0.138,
  0.010, 0.078, 0.085; 2004–2025 gives 0.217, 0.007, 0.081, 0.212. The mean loading is 1.00 in every range.
- Layout: at 360px in both themes there is no horizontal overflow, no KaTeX error, no clipped readout and no console error.
  The thick line of `TentFactor` on "all" looks flat because the bars of ±2 standard errors set the axis to ±50. The chapter
  says so ("so wide that a flat line at zero passes through every one of them"), so this teaches what the text says.
- Two limits that are not defects. `PCAExplorer` in Chapter 42 keeps the rotation slider and the data selector of Chapter 6,
  so a reader can leave the yield data. The Try this holds at ω = 0°, the opening state. The sticky header covers the top of a
  widget only in my element shots, not on the page.

## Shared code and notation

The chapters reuse the shared widgets and libraries without forking them.

- Yield, forward and return arithmetic lives only in `src/lib/finance/bonds.ts`. `expectationsHypothesis.ts` and
  `bondRiskPremia.ts` import `forwardRates`, `holdingReturns` and `perfectForesightYield` from it, and the three widget
  files of Part XI call `holdingReturns` and `returnDecomposition`. No Part XI file computes a yield, a forward rate or a
  return inline.
- There is one bond-loading hook. `useBondView` in `bondSample.ts` loads `gsw-zero-coupon` and `fred-treasury-monthly` once
  through `useSeriesData`. `YieldCurveMovie`, `BondReturnCalc` and `TentFactor` call it, and `useExpectationsCurve` in
  `expectationsSample.ts` (used by both spread views) calls it too. `OVERLAP_LAGS` is defined once, in `bondSample.ts`.
- The `spread` views leave Chapters 9, 14 and 37 as they were. `PredictiveRegression` and `HorizonCurve` now route
  `predictor="spread"` to a new function and every other value to the old one (`ReturnRegression`). The click-through
  passes for Chapters 9, 14 and 37 with the same controls and action counts as before.
- The `gsw-levels` preset leaves Chapters 6, 28 and 31 as they were. `isYields` replaces the `preset === 'gsw'` tests so both
  yield presets share the yield paths; the `ff25`, `ff25-1963` and `gsw` branches are unchanged. The click-through passes
  for Chapters 6, 28 and 31.
- Outside Part XI, not a change for this Part: `usePcaData` in `pcaSample.ts` loads `ff25-size-bm-monthly` and
  `gsw-zero-coupon` with its own `Promise.all` and `useEffect`, as about twenty widget samplers do. It predates Part XI.
  Part XI adds no such loader.

The Bonds block of `docs/STYLE_GUIDE.md` §3 covers nearly every symbol: $y^{(n)}_t$, $f^{(n)}_t$, $rx^{(n)}_{t+1}$,
$\mathit{sp}^{(n)}_t$, $\mathit{pfs}^{(n)}_t$, the four slopes $b_{\Delta y}$, $b_{\mathit{pfs}}$, $b_{\mathit{rx}}$ and
$b_{\Delta y^{(1)}}$, $\mathbf{f}_t$, $\vartheta$, $\mathit{cp}_t$ and $b^{(n)}$. The three chapters follow it. The symbols
you asked about hold one meaning each. $\gamma$ appears only in Chapter 42's sentence that renames the paper's $\gamma$ to
$\vartheta$. The paper's $f_t$ becomes $\mathbf{f}_t$, and $f^{(n)}_t$ always carries its maturity. $b$ never appears bare: it
is $b_{\Delta y}$ and its siblings in Chapter 41 and $b^{(n)}$ in Chapter 42. $s$ and $S$ do not appear in the chapters,
and the table says why (the paper's $S^{(n,m)}_t$ becomes $\mathit{sp}^{(n)}_t$). The only bar is $\bar z$ in Chapter 42, a mean
over time, as in §3. Two gaps remain (change 2):
- Chapter 40 writes the number of coupon dates a year as $k$ (lines 138–147). In §3, $k$ is a horizon (Chapter 1 and 9) and a
  component or factor index (Chapters 6 and 42), and no row lists the coupon meaning.
- Chapter 40 writes the constant term premium $\mathit{tp}^{(n)}$ (lines 229–241), but the §3 row for the undated symbol says
  it is "in the seeded world of Chapter 41".

## Links across Parts

Part XI leads to the affine models of Part XII, and every sentence about another chapter is true of the merged site. Every
link in the three chapters points to a chapter that exists (Chapters 1, 4, 6, 8, 9, 12, 35 and 40).

- From Part X: Chapter 39's Next up links Chapter 40 by title and says Part XI turns to bond prices and risk premia, then
  Part XII builds the models. Chapter 40 links Chapter 35, whose risk-free rate puzzle it names.
- Inside Part XI: Chapter 41 links Chapters 40, 4, 9 and 12, and each claim holds: Chapter 4 says that flat weights can give a
  negative variance, and Chapter 12 says $\hat\phi$ is biased down. Chapter 42 links Chapters 6, 40, 4 and 9. Chapter 42's claim
  that Chapter 6 found level, slope and curvature in 30 yield changes is true (Chapter 6, lines 38 and 228–231).
- Places that name an earlier or later Part XI chapter by its title in plain text, not as a link (change 1): Chapter 40's Next up
  ("Testing the expectations hypothesis", line 363), Chapter 41's Next up ("Level, slope, curvature and bond risk premia",
  line 394), and Chapter 42's prerequisite Callout (Chapter 41, line 19). Chapter 42 does not link Chapter 41 anywhere, though
  its frontmatter lists Chapter 41 as a prerequisite. Chapter 42 also writes Chapter 40's name and number in plain text in the
  Hook (line 26) and in the Formalisation (line 125); that is the style of Chapter 41 too, so I do not list it.
- To Part XII: Chapter 42's Next up names "Affine term structure models" and says it builds yields from a few factors and a price
  of risk. That is Chapter 43 of `docs/CURRICULUM.md` (not on the site yet, so plain text is right). It writes the title in
  quotes where the other chapters use italics (change 1). The §3 table already lists the Part XII symbols that the chapters
  to come will use.
- Sources: `docs/READINGS.md` lists Campbell & Shiller (1991) as a working paper. Chapters 40 and 41 give "working paper, pdf p."
  for each page, as the first-page rule of §7 asks.

## Sign-off

Four changes. Each becomes an M-13 task for claude opus high, and this PR is merged after they are.

1. **Part XI links: Chapters 40, 41 and 42.** In Chapter 40's Next up (line 363) and Chapter 41's Next up (line 394), link the
   next chapter by its title in italics, as Chapter 39 does for Chapter 40. In Chapter 42's prerequisite Callout (line 19) link
   Chapter 41 and put its title in italics. In Chapter 42's Next up (line 253) write *Affine term structure models* in italics.
2. **`docs/STYLE_GUIDE.md` §3, Bonds block.** Add to the $\mathit{par}^{(n)}_t$ row: "$k$ is the number of coupon dates a year
   (Chapter 40), local to that section; elsewhere $k$ is a horizon or an index." In the row for the undated $\mathit{tp}^{(n)}$,
   say that Chapter 40 introduces it in the expectations hypothesis, before the seeded world of Chapter 41.
3. **Chapters 40 and 41 prose.** Chapter 40, Hook (line 23): after "10-year zero-coupon yield" add "(the yield of a bond that pays
   1 dollar on a single date, defined below)". Chapter 41, lines 156–158: replace the sentence about 18 lags with "…with
   Newey–West errors. Cochrane & Piazzesi (2005, p. 143) use 18 lags for a one-year return, so we use 18 for each year the
   left-hand side spans: 18, 72 and 162 lags at 2, 5 and 10 years". Chapter 41, line 54 (Try this): replace "in this sample of the
   same length" with "in a seeded path of the same 479 months, 467 of which have a return a year later". Make line 298 say the same.
4. **Chapter 42, `src/content/chapters/42-level-slope-curvature-and-bond-risk-premia.mdx`.** Lines 87–88: after "12 lags" say
   "the paper's choice, one more than the eleven months that returns share". Lines 50–52: after "0.03%" add "(the scree labels
   it 0.0%)". In the three quiz questions and their options (lines 219–238), write $b^{(n)}$, $R^2$ and $f^{(4)}$ as math, as
   Chapters 9, 28 and 38 do.

Part XI reads well, apart from the four changes above.
