# TASK-147 outcome: Chapter 41, testing the expectations hypothesis

## Acceptance

Verified revision: `42559c1` (the chapter commit and one widget-layout fix, rebased on `origin/main` `a188fff`).
The outcome commit adds only this file. Every check ran on the MacBook: the chapter reads only the committed
`src/data/series/gsw-zero-coupon.json` and seeded simulations, and each check took seconds to minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 90 passed (90)`, `Tests 1038 passed (1038)`, including
  `tests/notation.test.ts` and the new `tests/chapter41-numbers.test.ts` (10 tests). `npm run build` exit 0,
  `42 page(s) built`; `npx astro check` on the same revision prints `Result (260 files): 0 errors, 0 warnings`.
- [x] `npm run screenshots` passes for `41-testing-the-expectations-hypothesis`, `09-time-varying-expected-returns`,
  `14-consumption-wealth-ratio` and `37-internal-and-external-habits` in both themes at desktop and phone size, and
  I inspected the images.
  Evidence: each run exits 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`. For
  chapter 41 I read the light desktop page from the Hook to the quizzes in crops, and both widgets in the dark and
  light phone pages: the plots stay inside their frames, the display maths is broken into lines that fit at 375px,
  and the tables and quizzes render. A Playwright check at 360px pressed the band button in both regressions and
  found one-line legends; it led to the fix in `42559c1` (the button label and the legend entry wrapped before). For
  chapters 9, 14 and 37 I read the `PredictiveRegression` and `HorizonCurve` widgets at 1280px and 360px: they look
  as on `main`.
- [x] `npm run clickthrough` passes for the four chapters and reports every widget of each.
  Evidence: each run exits 0. Chapter 41: `WHEN THE CURVE IS STEEP, DO LONG YIELDS RISE? · 8 actions at 1280px, 8
  actions at 360px` (slider "Maturity n"; segmented "Data" gsw-zero-coupon / simulated (seeded); segmented "Term
  premium (simulation)" constant / constant + moving; button "Re-roll simulation") and `THE SLOPE AT EVERY MATURITY
  · 6 actions at 1280px, 6 actions at 360px` (segmented "Regression" yield change / excess return; slider "Maturity
  n for the band"; button "Draw samples under the hypothesis"). Chapter 9: two widgets (9 and 5 actions). Chapter
  14: three widgets (4, 9 and 3 actions). Chapter 37: two widgets (10 and 9 actions).
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 23 Hook, 40 Intuition, 66 Formalisation, 337 Playground,
  356 Check yourself, 382 Recap & next up.
- [x] No hex colour in the chapter or its widgets.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] The spread views use the committed `gsw-zero-coupon` and seeded simulations from `src/lib/math/rng.ts`; the
  default views of `PredictiveRegression` and `HorizonCurve` are unchanged.
  Evidence: both views read the curve through `useExpectationsCurve` of the new
  `src/components/plots/expectationsSample.ts`, which calls `useBondView` of chapter 40's `bondSample.ts` (built on
  `useSeriesData`). The simulations call `simulateExpectationsWorld` and `slopeDistribution` of
  `src/lib/finance/expectationsHypothesis.ts`, which draw from `src/lib/math/rng.ts` with the seed passed in
  (`DEFAULT_SEED` of `predictiveSample.ts`, then +1 per re-roll). `git diff origin/main` of the two components
  removes only their signature lines: each default export now forwards to the unchanged body (`ReturnRegression`,
  `ReturnHorizonCurve`) unless `predictor="spread"`.
- [x] The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a
  table of every number in the prose with its test. Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,980 words. Command (the one of chapters 9, 16, 36 and 40):
  `awk 'NR>8' src/content/chapters/41-testing-the-expectations-hypothesis.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition's scatter ("Plot that forecast against what happened, one dot per month, and the dots should scatter around a line of slope 1") comes before the Formalisation writes the regression. |
| Data before theory | The Hook opens on September 1992: "the 10-year zero-coupon yield sat 3.79 percentage points above the 1-year yield … A year later the bond's yield had fallen by 1.46 points." |
| One idea per section | Each `###` carries one idea: "The identity behind the tests", "Why the hypothesis gives a slope of 1", "The perfect-foresight regression", "The forward-spread regression", "Eleven months of overlap", "The tests on our data", "How far can chance move the slope?", "What makes long yields move the wrong way". |
| A question the reader has | "Does the data reject the hypothesis, or did we meet an unlucky stretch of history? And if it fails, what does that tell you about the returns that bonds pay?" |
| Write to "you", short sentences, link back | "Read it the way Chapter 40 taught you." The chapter links Chapters 4, 9, 12 and 40. |
| The honest version | "This world is deliberately simple: one factor drives every yield. So read the shares as a check of size, not as exact $p$-values." |
| What the evidence can and cannot show | "Dates $t$ run from 1985-11 to 2025-09, 455 months, with Hansen–Hodrick errors in parentheses", and the $t$-statistics against 1 and 0 follow each table. |
| No skipped steps | The identity adds and subtracts $(n-1)\,y^{(n)}_t$ in a written step, and a `<details>` box derives the 2-year sample slope line by line. |
| Graduate rigour, with a plain reading | "Why must the long yield rise? Think of the capital loss … a falling price is a rising yield." next to $b_{\Delta y} = 1$. |
| Papers in our own words | "Campbell & Shiller use the same argument for a generic error added to the spread (pdf p. 23)." No text, figure or table is copied; their numbers sit in a column marked "theirs" with the page. |

## Numbers in the prose

Every number from our data or the seeded worlds is recomputed in `tests/chapter41-numbers.test.ts` (10 tests, all
pass) through `yieldChangeRegression`, `perfectForesightRegression`, `forwardSpreadRegression`, `slopesByMaturity`,
`populationSlope` and `slopeDistribution` of `src/lib/finance/expectationsHypothesis.ts`, `gswCurve` and
`holdingReturns` of `src/lib/finance/bonds.ts`, and `expectationsWorld` and `simulatedCurve` of
`src/components/plots/expectationsSample.ts`, the functions the widgets use.

| Number in the prose | Where | Test |
|---|---|---|
| 1992-09, spread 3.79 points, the steepest; yield fell 1.46 points | Hook | `hook: the steepest month, and steep months against the rest` |
| 128 steep months, 327 others; predicted 0.23 more; fell 0.47 more; −0.53 vs −0.06; fell in 101 of 128 | Hook | `hook: …` |
| 10-year slope −1.25, $t$ against 1 −3.20; simulated 2.45; moving 2.45 → −0.18; true slope 1 and −0.68 | Intuition (Try this) | `intuition: the 10-year scatter in the data and in the seeded worlds` |
| Perfect foresight 0.73 (0.30), 1.09 (0.32), 1.04 (0.06), Newey–West 18 lags per year spanned | Formalisation, Recap | `formalisation: perfect foresight, with Newey–West errors` |
| 10-year perfect foresight: 107 shared months, 306 months 1985-11 to 2017-09, Hansen–Hodrick with 108 lags negative | Formalisation | `formalisation: perfect foresight…` (`standardError` is `NaN`) |
| 2-year forward-spread slopes 0.27 and 0.73, sum 1 | Formalisation | `formalisation: the 2-year forward-spread slopes add up to 1` |
| 455 months 1985-11 to 2025-09, 11 lags, about 38 years | Formalisation | `formalisation: overlap and the tables` |
| $b_{\Delta y}$ 0.47 (0.68), −0.32 (0.70), −1.25 (0.70), −2.09 (1.02); $t$ −0.79, −1.89, −3.20, −3.03 | Formalisation, Playground, Recap | `formalisation: overlap and the tables` |
| $b_{\mathit{rx}}$ 0.27 (0.34), 0.75 (0.39), 1.40 (0.51), 2.13 (0.95); $t$ 0.79, 1.95, 2.75, 2.24 | Formalisation, Playground, Quiz, Recap | `formalisation: overlap and the tables`, `quiz: …` |
| All yield-change slopes below 1, negative from 4 years; forward-spread slopes above 0 and rising | Formalisation, Recap | `formalisation: signs and order across maturities 2 to 20` |
| $\phi_y^{12} = 0.914$, multiplier 23.2 | Formalisation | `formalisation: how far chance moves the slope` |
| 500 samples of 479 months; 2-year median 2.83, 90% band 0.36 to 7.88; shares 6.6%, 1.4%, 0.2% | Formalisation, Recap | `formalisation: how far chance moves the slope` |
| Excess-return slope 2.25 at 10 years, equal to 1 − (−1.25) | Formalisation | `formalisation: the identity, and the world with a moving premium` |
| Moving premium persistence 0.95; true slopes −0.77, −0.76, −0.68 | Formalisation | `formalisation: the identity…` |
| 10-year bands: 0.43 to 7.15, median 2.64, 0.2%; excess return −3.44 to 0.32, none above 1.40 | Playground | `playground: slopes by maturity and the bands at 10 years` |
| Quiz: 2/4 = 0.5 points | Check yourself | `quiz: the predicted change and the forward-spread t-statistic` |

Numbers from the papers, each read from the page image (`pdftoppm -png`) or the page text and marked as theirs:
Campbell & Shiller (1991), working paper, Table 1a at $m = 12$: −1.034 (0.620) and Monte Carlo share 0.047 for
$n = 24$ months, −2.022 (1.205) and 0.024 for $n = 60$ (pdf pp. 28–29); the notes define the share as the fraction of
1,000 runs further from one in the same direction, and give the sample 1952:1–1987:2 (pdf p. 29). Cochrane &
Piazzesi (2005), Table 2, "Small T" errors: 0.99 (0.33) at 2 years and 1.27 (0.64) at 5 years (p. 145); monthly data
1964–2003 and Newey–West with 18 lags (p. 143). The other numbers are not data: 1, 0, the eleven lags and the
quiz's 2 points.

## Summary

**What.** `src/content/chapters/41-testing-the-expectations-hypothesis.mdx` (six template sections, 2,980 words,
three `Quiz` questions). The `predictor="spread"` views of `PredictiveRegression` (`SpreadRegression`) and
`HorizonCurve` (`SpreadHorizonCurve`). The shared helper `src/components/plots/expectationsSample.ts`
(`useExpectationsCurve`, `expectationsWorld`, `simulatedCurve`, `SPREAD_MATURITIES`, `SPREAD_OPTIONS`,
`MOVING_PREMIUM`), as `habitSample.ts` serves chapter 37. `tests/chapter41-numbers.test.ts`.

**How.**
- Data: chapter 40 has merged `bondSample.ts`, so this PR adds no hook there; `useExpectationsCurve` calls its
  `useBondView`. The chapter does not use `fred-treasury-monthly`, which the curriculum's data line names: its
  yields are monthly averages of par yields, not the end-of-month zero-coupon yields the identities need.
- `SpreadRegression`: maturity `Slider` (2–20 years) in place of the horizon; `Segmented` data source; a
  two-option `Segmented` that adds the moving term premium (choosing it switches to the simulation); readout of the
  slope, its Hansen–Hodrick error (11 lags), $t$ against 1, $R^2$, months and, for the simulation, the population
  slope (`populationSlope`) as "True slope here".
- `SpreadHorizonCurve`: slopes at maturities 2–20 with ±2 Hansen–Hodrick errors, the hypothesis line at 1 or 0, a
  `Segmented` between the yield-change and the forward-spread regression, and a `Button` that runs
  `slopeDistribution` (500 seeded samples as long as the data) at the chosen maturity and shades the middle 90%,
  with the median and the share of samples beyond the data on the data's side.
- Both views use `WidgetFrame`, `PlotFrame`, the shared controls, CSS colour variables and `aria-label`s, and
  hydrate with `client:visible`. `useTweened` drives only the axis bounds, so the first-frame dip of issue #120
  cannot reach a function with a restricted domain, and no guard is needed. Reduced motion jumps straight to the
  target through `useTweened`.
- The moving premium (φ = 0.95, σ = 0.0015 a month) is illustrative, not fitted; the chapter and the code comment
  say so.
- Readings: Campbell & Shiller (1991), NBER working paper 3153, cited with pdf pages (eq. 2 and the capital-loss
  reading on p. 8, eq. 3 on pp. 8–9, the Monte Carlo on pp. 20–22, the generic-error reading on p. 23, Table 1a on
  pp. 28–29); Cochrane & Piazzesi (2005), journal pages (pp. 143, 145). Fama & Bliss (1987) is named only as
  Cochrane & Piazzesi describe it (p. 145). Campbell, Lo & MacKinlay (1997), Ch. 10, is listed under further
  reading only.

**Notation.** Every symbol the chapter uses is already in the "Bonds and the term structure" table of
`docs/STYLE_GUIDE.md` §3 (added by the library task), so this PR does not change the style guide. Replacements of
the curriculum's Key math:
- The yield-change regression's generic $b$ is $b_{\Delta y}$, and its spread $y^{(n)}_t - y^{(1)}_t$ is
  $\mathit{sp}^{(n)}_t$ (macro `\Signal`).
- The forward-spread regression's generic $b$ is $b_{\mathit{rx}}$; the forward spread stays written out,
  $f^{(n)}_t - y^{(1)}_t$, as §3 does.
- The perfect-foresight regression, not in the Key math, uses $\mathit{pfs}^{(n)}_t$ and $b_{\mathit{pfs}}$.
- The intercept stays $a$, as in the predictability table of §3.

**Deviations and mismatches.**
- The curriculum's widget line puts "the slope for each maturity against the hypothesis line" in a
  `PredictiveRegression` preset. As the spec asks, that picture is the `HorizonCurve` spread view, and the
  `PredictiveRegression` spread view shows one maturity's scatter.
- The curriculum's readings omit Cochrane & Piazzesi (2005), which the spec adds; its data line names
  `fred-treasury-monthly`, which the chapter does not use (see above).
- Chapter 42, "Level, slope, curvature and bond risk premia", is named by title only in "Recap & next up".
  Chapter 40 is merged and linked.

**Verified revision.** `42559c1`, with every check above run on the MacBook.

**Follow-ups.** None.
