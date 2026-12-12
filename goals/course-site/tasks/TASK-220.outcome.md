# TASK-220 outcome: Chapter 62, Subjective risk premia

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: after `npm ci` (exit 0), `npm test` exits 0 with "Test Files 144 passed (144)" and
  "Tests 2018 passed (2018)", `tests/chapter62-numbers.test.ts` (24 tests) and `tests/notation.test.ts` among them.
  `npm run build` exits 0 with "Result (395 files): 0 errors, 0 warnings, 2 hints" and "67 page(s) built". The two hints are the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88) and the unused
  `N` in `src/lib/finance/zeroBeta.ts` (issue #238), which this task does not touch.
- [x] `npm run screenshots -- 62-subjective-risk-premia` passes in both themes at desktop and phone size, and I
  inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`. I cut the phone image into 2,000-pixel slices with `sips` and read
  every slice with display math, a table or a widget, and I read element screenshots of the three widget copies and
  the three tables in both themes at 1280 and 360 px. A Playwright check at 360 and 375 px finds no `.katex-display`
  wider than its box, no table wider than its box and no readout line that wraps. What I fixed after looking: the
  five-column slope table was 7 px too wide at 360 px, so it is now two three-column tables; the Premia legend wrapped
  at 360 px, so it is now two short lines.
- [x] `npm run clickthrough -- 62-subjective-risk-premia` passes and reports every widget of the chapter. Evidence:
  exit 0 and three ✓ lines. Each of the three copies of `FadingMemory` (Intuition twice, Playground once) reports "13 actions at
  1280px, 13 actions at 360px" over the segmented "View" (Beliefs, Premia), the slider "Memory ν, a quarter", the
  select "Predictor of the objective premium" (seven options) and the button "Reset". Every control stays mounted and
  enabled in both views. A separate Playwright check pressed Home and Shift+ArrowRight six times on the survey picker
  (readout "Survey Jun 1982", survey premium 4.18%, in-sample premium 13.97%, the hook's numbers), set ν to 0.9
  (half-life 1.6 years, real-time slope ratio −0.25), chose DEFAULT (survey ratio 1.50), pressed Reset (ν back to
  "0.982, Nagel & Xu", D/P, the last survey) and moved the quarter picker in Beliefs with End and ArrowLeft
  (2023 Q1); no console errors.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 23 Hook,
  41 Intuition, 74 Formalisation, 286 Playground, 301 Check yourself and 327 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command lists `FadingMemory.tsx` and the
  chapter and prints "no hex colours". The same grep on `subjectivePremiaSample.ts` and the numbers test finds nothing.
- [x] `FadingMemory` and the prose numbers compute through `subjectivePremia.ts`. Evidence: the widget and
  `tests/chapter62-numbers.test.ts` call `livingstonExpectedReturn`, `oneYearYield`, `oneYearExcessReturns`,
  `predictorPanel`, `objectivePremia`, `subjectiveSlopes`, `realTimeForecasts`, `cyclicalityRatios`,
  `fadingMemoryBelief`, `realDividendGrowth` and `expd`, directly or through `subjectivePremiaSample.ts`. The sample
  module adds three things the library does not return: the intercept of the in-sample regression (refitted with
  `ols` on the rows of `objectivePremia`; a test pins its slope to the library's to 1e-12 for all seven predictors),
  the belief's weights summed by calendar year, and the mean growth of each calendar year for the plot.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,967 words from
  `awk 'NR>8' src/content/chapters/62-subjective-risk-premia.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199, TASK-201, TASK-209 and TASK-221; it counts quiz strings and table cells and drops display
  math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Five files:
- `src/content/chapters/62-subjective-risk-premia.mdx`: the chapter, with frontmatter `part: 17`, `chapter: 62`,
  `difficulty: 3`, `prerequisites: [10, 54]`. It links Chapters 9, 10, 12, 13, 14, 50 and 54, Chapter 61 (merged during
  this task, linked in the recap) and Chapter 63 in "Recap & next up" only.
- `src/components/plots/FadingMemory.tsx`: the widget, on `PlotFrame`, `WidgetFrame`, `Segmented`, `Slider`,
  `Select` and `Button`, coloured with CSS variables only, `client:visible`.
- `src/components/plots/subjectivePremiaSample.ts`: runs the library once per page on the six series loaded with
  `useSeriesData`, caches the real-time forecasts by ν, and builds the widget's views.
- `tests/chapter62-numbers.test.ts`: 24 tests, every number in the prose and quizzes.
- `docs/STYLE_GUIDE.md`: one row in the Part XVII table of §3 for the shrinkage share $s_t$ (see Notation).

**How.** I read Nagel & Xu (2023), working paper of April 5, 2023, at
`/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/NagelXu2023.pdf`, pdf pp. 1–3, 8–12, 14,
17–22, 36–38 and 42–48, with `pdftotext -layout`, and cite pdf pages (printed page = pdf page − 1). Facts taken from
it: the three surveys and the Livingston construction (pdf pp. 8 and 11, footnote 3 with 1.064), eq. (1) (pdf p. 11),
Table 1 (pdf p. 9), the predictors (pdf pp. 14 and 17), standardised predictors (pdf p. 18), Tables 3 and 4 and their
reading (pdf pp. 19–21), eqs. (7)–(8) (pdf p. 37), Table 9's stock-market row (pdf p. 42), eqs. (9)–(15), the ten-year
burn-in and CAY's look-ahead (pdf pp. 43–46), the 0.16, 0.46 and 0.25 and λ = 0.982 with its two readings (pdf pp.
46–47). Nagel & Xu (2022) is named only through what the 2023 paper says about it (EXPD and the weight 0.982) and is
listed under further reading. I derived the return decomposition, the recursion of the belief, the memory and the
half-life myself.

The widget has two views:
1. "Beliefs": real S&P dividend growth from `shiller-monthly` (thin, `--c-data`, the mean of each calendar year's
   four quarters) and the fading-memory belief on quarterly growth for the chosen ν (thick, `--c-model`), with the
   belief's weights on each past year as bars (`--c-prob`) below. A keyboard-focusable picker chooses the quarter.
2. "Premia": the Livingston subjective premium at each of the 143 surveys from June 1952 to June 2023 (dots,
   `--c-data`) against the objective premium of the chosen predictor, fitted in sample (dashed, `--c-model`) and
   forecast in real time with weights ν (solid, `--c-model`). Dots, dashes and solid lines separate the three, so
   colour is never the only cue; the legend names them.

The readout gives, one per row: the quarter or survey, the belief, the half-life in years, the survey premium, the
in-sample premium, the real-time premium, and the survey's and the real-time forecasts' slope on the predictor divided
by the in-sample slope $\hat b_k$. Each premium is the latest known at the date, with the objective premia taken in the
month before each survey, as `subjectiveSlopes` pairs them. The slider runs from 0.900 to 0.995 in steps of 0.001; its
value reads "0.982, Nagel & Xu" at the paper's weight. The real-time forecasts take about 0.3 s per ν, so they follow
the slider through `useDeferredValue` and are cached by ν. There is no animation, so `prefers-reduced-motion` and issue
#120 do not arise. Quiz strings write every symbol as KaTeX; the `options` strings hold no backslash. The chapter has
no collapsible block, so issue #83 does not arise.

**Notation.** The replacements, each stated in the Formalisation's first paragraph:

| Paper | Chapter (§3) | Why |
|---|---|---|
| λ (memory) | ν | λ is a risk premium in §3; the curriculum's symbol |
| β_k, β̃_k, β^OOS_k | b_k, b̃_k, b^OOS_k | β is only an exposure; predictive slopes are b |
| M_1, M_2, M_1*, M_2* | Cyc_1, Cyc_2, Cyc*_1, Cyc*_2 | M is the SDF |
| predictor index i | k | i indexes assets (and investors in Part XVII) |
| α̂_{i,t}, β̂_{i,t} | â_{k,t}, b̂_{k,t} | §3's predictive-regression letters |
| R_{f,t} | R^f_t | §3's risk-free rate |
| s_{i,t} | s_t | new row in the Part XVII table; it never reads as Chapter 37's log surplus ratio $s_t$ (Part X) |

Every other symbol ($\nu$, $\tilde{\mathbb{E}}_t[\Delta d_{t+1}]$, $\tilde{\mathbb{E}}_t R^e_{t+1}$,
$\tilde{\mathbb{E}}_t(D_{t+1}/D_t) = 1.064$, $\hat{\mathbb{E}}_{k,t}R^e_{t+1}$, $b_k$, $\tilde b_k$, $b^{\mathrm{OOS}}_k$,
the Cyc ratios) already has its row from TASK-214. The chapter writes $\hat b_k$ for the OLS slope and $b_k$ for the
bias-adjusted one, as §3's hat convention and the $b_k$ row say. I rebased on origin/main (after TASK-219, TASK-224 and
TASK-222) and kept every row.

**Deviations from the spec.**
1. "A slider for ν (with the paper's 0.982 a quarter marked)": the shared `Slider` has no tick marks and shared code is
   out of scope, so the mark is in the slider's value text ("0.982, Nagel & Xu"), and Reset returns to it.
2. The readout's "ratio of their slopes" divides by the in-sample OLS slope $\hat b_k$, the slope of the dashed line,
   not by the bias-adjusted $b_k$ of the Cyc ratios. For D/P the first-order bias adjustment is large (4.47 to 2.62,
   TASK-214), and a ratio to a slope the reader cannot see in the plot would confuse. The Formalisation's Cyc ratios use
   the bias-adjusted $b_k$, as the paper does.
3. The thin line of "Beliefs" is the mean of each year's quarterly growth. Quarterly growth reaches −19.7% (1938 Q4),
   which would flatten the belief into a line; the belief itself is computed on quarterly growth, and the caption and
   aria-label say so.
4. "Premia" plots every survey to June 2023; the slopes use the surveys of June 1952 to December 2020, as the caption
   says.

**Curriculum.** One mismatch, not edited: chapter 62's **Data:** line in `docs/CURRICULUM.md` lists
`shiller-monthly` and `livingston-sp500-semiannual`, while the chapter (as the spec asks) also uses
`goyal-welch-monthly`, `fred-treasury-monthly`, `fred-macro-monthly` and `fred-cay-quarterly`. The Key math and widget
line match the chapter.

**Replication beside the paper, as the chapter states it.** Every realised slope has the paper's sign. Our Cyc_1 is
0.32 against their 0.16 (three surveys, nine predictors), because the Livingston survey's N-IP and DEFAULT slopes are
large. Real-time forecasts are less cyclical than the in-sample fit in both (ours 0.27 equal weights, −0.02 at
ν = 0.982; theirs 0.46 and 0.25). Ours overshoot the survey; the chapter says so.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots,
click-through, the Playwright checks and short library calls (seconds, one core) on the committed aggregate series in
`src/data/series/`. Nothing read CRSP, option or tick data. Nothing went to the cluster or the CEMFI PC.

**Verified revision.** d5cab09 on `goal/course-site/task-220`, rebased on origin/main at 76f4024 (TASK-222); the Verify commands
above ran on that tree. This outcome file is the only later change.

**Proposed follow-ups.**
1. Return the intercept from `objectivePremia` in `subjectivePremia.ts`, so `subjectivePremiaSample.ts` can drop its
   refit.
2. A `marks` option on the shared `Slider`, for widgets that must mark a paper's value on the track.

## Voice review

| Rule of `docs/STYLE_GUIDE.md` §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Intuition shows both premia and the belief's weights before any formula: "The dots are the forecasters' premium … The dashed line is the regression's fitted premium." |
| Data before theory, where we can | "In May 1982 the S&P 500's dividends were 5.82% of its price … the Livingston Survey … implied a premium of only 4.18%." |
| One idea per section | Hook: the gap at two dates and on 138 surveys. Intuition: in-sample against real time, and fading memory. Formalisation: one subsection each for the survey premium, the objective premium, the gap, fading memory and real-time learning. Playground: memory and predictors. |
| Start with a question the reader has | "If high dividend yields predict high returns, why don't the people who forecast the market for a living expect high returns when yields are high?" |
| Write to one reader, as "you" | "Then look at the whole picture: the dashed line follows the dividend yield over decades, while the dots jump from survey to survey without following it." |
| Give the honest version | "In their data the fading-memory forecasts come close to the surveys; in ours they overshoot, moving with the predictors even less than the Livingston forecasters." |
| Say what the evidence can and cannot show | "The realised slopes' Newey–West $t$-statistics run from 1.92 to 2.19 in absolute value, except DEFAULT's 1.01: a century of overlapping one-year returns supports each slope only modestly." |
| Don't skip steps in derivations | The return split into price growth and the dividend term, its expectation, the belief's recursion line by line, and the memory and half-life each derived from the weights. |
| Graduate rigour comes in gradually | Part XVII is ●●●: weighted least squares, shrinkage and summary ratios, each read in words ("$\mathit{Cyc}_1 = 1$ if the survey premium moves with the predictors as much as the objective premium, 0 if it does not move"). |
| Papers in our own words | "A forecaster who forgets fits the slope on the last few decades, where it is noisier and drifts, and trusts it less." No text, figure or table is copied; the paper's numbers are named as theirs. |

## Numbers in the prose

All tests are in `tests/chapter62-numbers.test.ts`, in the describe blocks "the hook" (H), "the widget copies in the
Intuition" (I), "from a forecast to a premium" (F), "the slope table and its gaps" (T), "cyclicality, fading memory and
real time" (C), "playground" (P) and "quiz numbers" (Q). Nagel & Xu's values that the library keeps in `nagelXu2023`
(4.09%, 5.86%, Table 3 and Table 4 Panel C slopes, 6.40, 0.16, 0.46, 0.25) are checked against it; 3.56 and 0.96
(Table 9), 1.064 as their footnote's figure, dates of their samples, page, equation, table and chapter numbers are
citations. Settings (ν = 0.982, 0.900, 0.950, 0.995; the samples 1926–2020 and 1952–2020; ten years of burn-in) are
checked where the code holds them.

| Number in the prose | Where | Test |
|---|---|---|
| 5.82%, 13.97%, 4.18% (1982) | Hook | H: "June 1982: dividend yield 5.82%, in-sample D/P premium 13.97%, survey 4.18%" |
| 1.76%, 1.79%, 17.43% (Dec 2002) | Hook, Formalisation | H: "December 2002: dividend yield 1.76%, in-sample premium 1.79%, survey 17.43%"; P: "the widget snapshot at the survey of December 2002 matches the hook" |
| 138 surveys, 4.47 (t 2.19), −0.39 (t −0.45), 1926 to 2020 | Hook | H: "D/P slopes: realised 4.47 (t 2.19) on 1926–2020, survey −0.39 (t −0.45) on 138 surveys" |
| −0.09, 0.19 | Intuition | I: "D/P at ν = 0.982: survey slope −0.09 and real-time slope 0.19 times the in-sample one" |
| 50.1%, 2013; 9.5 and 1.6 years at 0.982 and 0.900 | Intuition | I: "the belief of 2023 Q2 puts 50.1% on 2013 and before; half-lives 9.5 and 1.6 years" |
| 17.05%, 1.76%, 18.92%, 1.49%, 17.43%; 1.064 | Formalisation | F: "December 2002: price growth 17.05%, …, premium 17.43%" |
| 138 surveys, 4.22%, 5.87%; theirs 4.09%, 5.86% | Formalisation, Recap | F: "138 surveys from June 1952 to December 2020: mean 4.22%, s.d. 5.87% (theirs 4.09% and 5.86%)" |
| Realised table, ours (3.59 … 2.56) and survey table, ours (−1.07 … 4.21) | Formalisation | T: "bias-adjusted realised slopes and survey slopes, ours" |
| Realised and survey tables, theirs; 6.40 | Formalisation | T: "theirs: Table 3 bias-adjusted and Table 4, Panel C, as the library keeps them" |
| Signs: every realised slope has theirs; only EXPD and NTIS negative | Formalisation | T: "every realised slope has the paper's sign, and only EXPD and NTIS are negative" |
| 138, 106 (N-IP), 1968; 2.6 to 5.0; about 1 point; t 1.92 to 2.19, DEFAULT 1.01 | Formalisation, Recap | T: "138 surveys, 106 for N-IP from 1968; the valuation slopes and the realised t-statistics" |
| 4.47, 2.62 (D/P gaps) | Formalisation | H (4.47) and T (2.62) |
| Cyc_1 0.32, Cyc_2 0.45; theirs 0.16 | Formalisation, table, Recap | C: "Cyc₁ = 0.32 and Cyc₂ = 0.45 on our slopes; the paper's 0.16" |
| 55.6 quarters, 13.9 years; 38.2 quarters, 9.5 years; 1881 | Formalisation, Recap | C: "ν = 0.982: memory 55.6 quarters, 13.9 years; half-life 38.2 quarters, 9.5 years" |
| EXPD 0.84% a quarter, 2023 Q2 | Formalisation | C: "EXPD at 2023 Q2 is 0.84% a quarter" |
| Cyc*_1 0.27 and −0.02; theirs 0.46 and 0.25 | Formalisation, Recap | C: "Cyc₁*: 0.27 with equal weights and −0.02 at ν = 0.982; the paper's 0.46 and 0.25" |
| D/P real time 2.79, 0.83 against 4.47 | Formalisation | C: "D/P real-time slopes 2.79 with equal weights and 0.83 with fading memory, against 4.47 in sample" |
| EXPD 0.02, −0.46 | Playground | P: "EXPD: survey 0.02 and real time −0.46 times the in-sample slope" |
| D/P −0.25, 0.10, 0.42 at 0.900, 0.950, 0.995 | Playground | P: "D/P real-time ratio: −0.25 at ν = 0.900, 0.10 at 0.950, 0.42 at 0.995" |
| DEFAULT 1.50; 23.4% (end of 1950), 11.3% (end of 1960) | Playground | P: "DEFAULT: survey ratio 1.50; the 1930s carry 23.4% … and 11.3% …" |
| 9.5 years, 13.9 years, 38.2, 55.6 | Quiz 1 | Q: "half-life 9.5 years (38.2 quarters) and memory 13.9 years (55.6 quarters) at ν = 0.982" |
| 8.19%, 6.19% (options 3.0%, 5.0%, 6.2%, 8.2%) | Quiz 2 | Q: "price growth 5%, yield 3%, growth 1.064, R^f 2%: expected return 8.19%, premium 6.19%" |
| Cyc_1 = 0 | Quiz 3 | Q: "zero survey slopes give Cyc₁ = 0" |
