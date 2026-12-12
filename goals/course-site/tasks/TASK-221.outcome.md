# TASK-221 outcome: Chapter 63, Belief overreaction and the stock market

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: `npm ci` exit 0;
  `npm test` exit 0, "Test Files 135 passed (135)", "Tests 1798 passed (1798)", with `tests/chapter63-numbers.test.ts`
  (15 tests) and `tests/notation.test.ts`. `npm run build` exit 0, "Result (374 files): 0 errors, 0 warnings,
  1 hint". The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not
  touch.
- [x] `npm run screenshots -- 63-belief-overreaction-and-the-stock-market` passes in both themes at desktop and phone
  size, and I inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and
  `light-phone`. I cut each full-page image into slices and read every slice with a widget, a table or display math.
  A Playwright check at 360 and 375 px finds no `.katex-display` wider than its box, no table wider than its box and
  no readout cell that wraps. What I fixed after looking: the Paths view drew all 200 years, which hid the gap between
  the two forecasts, so it now shows 50 years centred on the marked year; the uppercase table header turned $b_1$ into
  "B₁", so the table now names its rows in words and has three columns; two display formulas overflowed at 360 px and
  are split over more lines; the readout row "needs 5 more years" wrapped at 375 px and now reads "not yet known"; the
  $p^*_t$ label sat on the price line and now sits above the dashed line at 1960.
- [x] `npm run clickthrough -- 63-belief-overreaction-and-the-stock-market` passes and reports every widget of the
  chapter. Evidence: exit 0 and three ✓ lines, one per copy of `OverreactionSim` (Hook, Intuition, Playground), each
  "14 actions at 1280px, 14 actions at 360px" over the segmented "View" (Shiller data, Paths, Regressions), the
  sliders "Overreaction θ_DE", "Persistence φ_ε < φ_d" and "Year", and the buttons "▶ Play" and "New seed". Every
  control stays mounted and enabled in every view.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 22 Hook,
  43 Intuition, 71 Formalisation, 341 Playground, 354 Check yourself and 380 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command lists `OverreactionSim.tsx` and the
  chapter and prints "no hex colours". The same grep on `overreactionSample.ts` and the numbers test finds nothing.
- [x] `OverreactionSim` and the prose numbers compute through `beliefOverreaction.ts`, and every simulation is seeded
  through `src/lib/math/rng.ts`. Evidence: the widget and `tests/chapter63-numbers.test.ts` call
  `simulateOverreaction`, `errorRegression`, `returnRegression`, `excessVolatility`, `impliedCoefficients`,
  `campbellShillerPrice` and `shillerRationalPrice`, directly or through `overreactionSample.ts`.
  `simulateOverreaction` draws its shocks with `normalRng(seed)` from `rng.ts`; the widget starts at seed 63 and
  "New seed" adds one. `overreactionSample.ts` rebuilds two things the library computes inside its regressions but
  does not return: the scatter points and the forecast error of one year. Two tests check that OLS on them gives
  `returnRegression` and `errorRegression` to 1e-10.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,949 words from
  `awk 'NR>8' src/content/chapters/63-belief-overreaction-and-the-stock-market.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199, TASK-201 and TASK-209; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Four new files:
- `src/content/chapters/63-belief-overreaction-and-the-stock-market.mdx`: the chapter, with frontmatter `part: 17`,
  `chapter: 63`, `difficulty: 3`, `prerequisites: [10, 54]`. It links Chapters 4, 9, 10, 11 and 54. Chapter 62 is not
  merged, so the recap names it by title, without a link. Chapter 64 is named by title in "Recap & next up" only.
- `src/components/plots/OverreactionSim.tsx`: the widget, on `PlotFrame`, `WidgetFrame`, `Segmented`, `Slider` and
  `Button`, coloured with CSS variables only. Distorted beliefs are solid lines in `--c-signal`, rational beliefs
  dashed lines in `--c-model`, so line style also separates them, and the readout names both.
- `src/components/plots/overreactionSample.ts`: the widget's helpers (defaults, slider ranges, the 50-year window,
  the regression points, the per-year forecast error and one `overreactionView` per seed and parameter pair).
- `tests/chapter63-numbers.test.ts`: every number in the prose, plus the two checks that the helpers match the library.

**How.** I read Bordalo, Gennaioli, La Porta & Shleifer (2024), NBER working paper 27283, pdf pp. 1–21, with
`pdftotext -layout`, and cite pdf pages (printed page = pdf page − 1). The chapter cites the 2024 *Journal of
Political Economy* article in the short form. Facts taken from it: the two puzzles and the survey evidence (pdf p. 3),
I/B/E/S and the construction of $\mathit{LTG}_t$ (pdf pp. 6–7), eq. (3) with ρ = 0.9774 and r = 8.48% (pdf p. 8),
footnote 8 with g = 5.81% (pdf p. 9), Table 1 (pdf p. 10), Table 2 (pdf p. 11), Table 3 (pdf pp. 12–13), Table 4
(pdf pp. 13–15), the model (pdf pp. 16–17), Propositions 1–2 (pdf p. 18), Prediction 1 (pdf p. 19), Table 5 and the
consensus remark (pdf pp. 19–20). I derived the price under the model, the forecast-error split and eq. (9) myself and
checked each step against the library (`impliedCoefficients` and the eq. (9) test of TASK-215). Shiller (1981) and
LeRoy & Porter (1981) are named only as the paper's sources for the puzzle; I opened neither.

The widget has three views:
1. "Shiller data": the log S&P index and Shiller's ex-post rational price on `shiller-monthly`, 1881–2020, loaded with
   `useSeriesData`. The readout gives the year, both log prices, both standard deviations of one-year changes and
   their ratio.
2. "Paths": dividend growth, the rational and the distorted $\mathit{LTG}_t$, and the log price minus the log dividend
   under each belief, over 50 years centred on the marked year.
3. "Regressions": five-year returns against $\Delta\mathit{LTG}_t$ with the fitted line at the mean of
   $\mathit{LTG}_{t-1}$, and the marked year ringed.

In the model views the readout gives the year, the five-year forecast error at that year, the return slope $b_1$, its
Newey–West t, its R² and the price volatility over its rational level, one per row. Play sweeps the year; with
`prefers-reduced-motion` it becomes "⏭ Show all years" and jumps to the end. A model slider or "New seed" on the data
view switches to Paths, so no control is dead there. No `useTweened` animation is used, so issue #120 does not arise.
The quizzes write every symbol as KaTeX, and every backslash in `options` is doubled.

**Notation.** Every symbol is already in the Part XVII table of `docs/STYLE_GUIDE.md` §3 (TASK-215), so this PR does
not change the style guide. The replacements, each stated in the prose where the symbol first appears:

| Paper | Chapter (§3) | Why |
|---|---|---|
| α, k | ρ, κ | §3's Campbell–Shiller constants; α is a pricing error and k a horizon |
| g_{t+1} | Δd_{t+1} − μ_d | §3's dividend growth, measured from its mean |
| μ (persistence of growth) | φ_d | μ is a mean in §3 |
| ρ (persistence of the distortion) | φ_ε | would clash with the Campbell–Shiller ρ in eq. (9) |
| θ | θ_DE | Chapter 54's parameter; θ is the GMM vector in §3 |
| r | r̄ | r_{t+1} is a realised return in §3 |
| β_0, β_1, β_2 | a, b_1, b_2 | β is only an exposure in §3 |
| p^RE (Shiller's price) | p*_t | §3 keeps p^RE for the model's rational price |

The spec's widget line "a slider for the distortion's persistence ρ (kept below μ)" is therefore the slider
"Persistence φ_ε < φ_d", from 0 to 0.85 with φ_d = 0.9. The forecast error $p^*_t - \tilde p_t$ is written $e_t$, the
residual letter of Part XIV that the §3 row for $b_1$, $b_2$ names.

**Deviations from the spec.**
1. A third view, "Shiller data". The spec names two views, "Paths" and "Regressions", but also asks for
   `shiller-monthly` through `useSeriesData` and for Shiller's excess volatility on our data. The Hook opens on that
   view, so the chapter starts from data (§1).
2. A "Year" slider beside Play. The spec lists θ, φ_ε, Play and New seed; the readout names the year, and the slider
   lets a keyboard user pick one.
3. "Paths" plots the log price minus the log dividend, not the log price. Both prices share $d_t$, so the gap between
   them is the same, and the trend of $d_t$ would otherwise flatten it. In this model the ratio is a straight line in
   $\mathit{LTG}_t$, which the prose says.
4. Table 2. The library has no regression of returns on $\mathit{LTG}_t$ alone, so the prose sets Table 2's −0.4349
   beside our slope on $\mathit{LTG}_{t-1}$ (−0.265) and says the two regressions differ.
5. `overreactionSample.ts` rebuilds the regression points and the per-year forecast error from the path arrays, since
   the library returns only the fits. The two OLS tests pin them to the library.

**Curriculum.** No mismatch with chapter 63's entry in `docs/CURRICULUM.md`. Its widget line says "diagnostic
forecasts"; with θ_DE > 0 eq. (7) is the slow-moving diagnostic model of the paper's Appendix A (pdf p. 17), and the
prose says so.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots,
click-through, the Playwright checks and short library calls (seconds, one core) on the committed `shiller-monthly`
aggregate and seeded simulations. Nothing read CRSP, option or tick data. Nothing went to the cluster or the CEMFI PC.

**Verified revision.** 7c5b59c on `goal/course-site/task-221`, branched from origin/main at 78fb227 (no newer commits
on main at push time). The Verify commands above ran on that tree; this outcome file is the only later change.

**Issues.** #234 (`agent-reported`): `docs/STYLE_GUIDE.md` §3 has two `### Part XVII` headings, from TASK-215 and
TASK-217. Not fixed here, because this task changes only its own chapter files.

**Proposed follow-ups.**
1. Export the regression sample (dates, $\Delta\mathit{LTG}_t$, $\mathit{LTG}_{t-1}$ and both dependent variables) from
   `beliefOverreaction.ts`, so `overreactionSample.ts` can drop its two rebuilt helpers.
2. Merge the two Part XVII tables of the style guide (issue #234).

## Voice review

| Rule of `docs/STYLE_GUIDE.md` §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Hook shows the price against $p^*_t$ before the variance bound; the Intuition shows the two forecasts before eq. (7): "The solid line is the same forecast made by investors who move it further than the news justifies." |
| Data before theory, where we can | "On `shiller-monthly`, from 1881 to 2020, the log price changes by 18.00% a year … The rational price changes by 1.51%, about 12 times less." |
| One idea per section | Hook: the excess-volatility fact. Intuition: over-reaction moves prices. Formalisation: one subsection per step (price, benchmark, beliefs, Proposition 1, Proposition 2, results, comparisons). Playground: the return regression. |
| Start with a question the reader has | "If a stock is worth its future dividends, why does its price swing about twelve times as much as the value of the dividends that were actually paid, and why does a high price predict low returns?" |
| Write to one reader, as "you" | "Suppose that in 1881 you knew every dividend the S&P composite index would pay up to 2020." |
| Give the honest version | "The terminal price is a guess that pins $p^*_t$ just before 2020, so read 1999 with care; and the hook, like the paper's Table 1, compares one-year changes, not levels." |
| Say what the evidence can and cannot show | "One seed is one draw: on seeds 64, 65 and 66 the return slope $b_1$ is −4.389, −6.000 and −4.760 … The simulation shows that the mechanism gives the signs of Table 5, not that it explains the data." |
| Don't skip steps in derivations | The three steps from the identity to eq. (3), the rational revision $\phi_d\tau_t + \eta_t$ derived line by line, and eq. (9) term by term, with the news term in a `<details>` block. |
| Graduate rigour comes in gradually | Part XVII is ●●●: subjective expectations, an AR(1) state and population projections, each read in words ("a revision up of one point of growth predicts a five-year log return about 4 points lower"). |
| Papers in our own words | "Intangible news $\eta_t$, such as a new technology, is learned at $t$ and pays off at $t+1$." No text, figure or table is copied; the paper's numbers are bold and named as theirs. |

## Numbers in the prose

All tests are in `tests/chapter63-numbers.test.ts`, in the describe blocks "Shiller data" (S), "the model, seed 63"
(M) and "playground" (P). Numbers quoted from the paper (14.8%, 0.7%, ρ = 0.9774, r̄ = 8.48%, 5.81%, the Table 2,
3 and 5 values, 397 and 60) are citations, as are page, equation, table and chapter numbers; they are not recomputed.
The inputs θ_DE = 0, −0.5, 1.5, φ_ε = 0, seeds 64–66 and ε_t = 0.01 are settings, used by the tests.

| Number in the prose | Where | Test |
|---|---|---|
| 7.26, 6.36, about 2.5 times (1999); 0.41 times (1941) | Hook, try this | S: "1999: log price 7.26, rational 6.36, about 2.5 times; 1941: 0.41 times, the widest gaps" |
| 1881 to 2020, 18.00%, 1.51%, about 12 times | Hook, Recap | S: "1881 to 2020: 18.00% against 1.51%, about 12 times; mean log ratio 3.277 and ρ = 0.9636" |
| 39 years, 15.71%, 0.28% (1982–2020) | Hook | S: "1982 to 2020, 39 years: 15.71% against 0.28%" |
| ρ = 0.9636, mean log ratio 3.277 | Shiller's benchmark | S: same test as 18.00% |
| 200 years, 50 in view, seed 63, φ_d = 0.9, φ_ε = 0.7, θ_DE = 0.9, ρ = 0.9774 | Intuition, results | M: "defaults: 200 years, 50 in view on Paths, φ_d = 0.9, φ_ε = 0.7, θ_DE = 0.9, ρ = 0.9774" |
| Year 12: 10.66%, 12.86%, 4.44, 4.22, 1.30 points | Intuition, try this | M: "year 12: LTG 12.86% against 10.66%, log ratios 4.44 and 4.22, error −1.30 points a year" |
| 1.84 times; ratio 1 at θ_DE = 0; 0.59 at −0.5; 2.42 at 1.5 | Intuition, Playground | M: "price volatility: 1.84 times the rational price; exactly 1 at θ_DE = 0; 0.59 at −0.5; 2.42 at 1.5" |
| 0.0831, about 8.3% | The price, Recap | M: "a distortion of 0.01 raises the log price by 0.0831, about 8.3%" |
| −0.4645, −0.3186 | Proposition 1 | M: "population slopes: error −0.4645 and −0.3186, return −4.0065 and −2.7475; the loading 2.624" |
| 2.624; −4.0065, −2.7475; about 4 points | Proposition 2, Chapter 11 note | M: same test |
| 194 observations, 5 lags; −0.786 (−9.06), −0.526 (−4.92), 34.7% | Results table | M: "error regression: −0.786 (t −9.06) and −0.526 (t −4.92); adj. R² 34.7%" |
| −0.400 (−3.52), −0.265 (−2.12), 8.1% | Results table, Table 2 note | M: "return regression: −0.400 (t −3.52) and −0.265 (t −2.12); adj. R² 8.1%" |
| −4.389, −6.000, −4.760 (seeds 64–66) | Results | M: "seeds 64, 65 and 66: return slopes −4.389, −6.000 and −4.760" |
| −4.18, t −3.52 | Playground | P: "defaults: slope −4.18, t −3.52" |
| −0.13 (t −0.08); 9.78 (t 3.54); −5.25; −4.51 | Playground | P: "θ_DE = 0: −0.13 (t −0.08); −0.5: 9.78 (t 3.54); 1.5: −5.25; φ_ε = 0: −4.51" |
