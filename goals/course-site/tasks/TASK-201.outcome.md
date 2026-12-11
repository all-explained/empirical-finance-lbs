# TASK-201 outcome: Chapter 57, Agency, benchmarking and indexing

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: `npm ci` exit 0;
  `npm test`: "Test Files 122 passed (122)", "Tests 1552 passed (1552)", with `tests/chapter57-numbers.test.ts`
  (9 tests) and `tests/notation.test.ts`. `npm run build`: exit 0, "Result (341 files): 0 errors, 0 warnings". Its one
  hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] `npm run screenshots -- 57-agency-benchmarking-and-indexing` passes in both themes at desktop and phone size, and
  I inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and
  `light-phone`. I looked at crops of the phone and desktop pages and at element shots of all three widget copies in
  both themes at 1280 and 375 px. What I fixed after looking: the "jump" labels sat on the dots, so they now sit left
  of the jump at its middle; the return panel's axis title sat on the curves, so its range now reaches 8%; the
  "● stay in top / ○ join bottom" labels collided with the axis title, so that legend moved into the readout. A
  Playwright check at 375 px finds no `.katex-display` wider than its box and no readout cell that wraps.
- [x] `npm run clickthrough -- 57-agency-benchmarking-and-indexing` passes and reports every widget of the chapter.
  Evidence: exit 0 and three ✓ lines. `BenchmarkDemand`: "11 actions at 1280px, 11 actions at 360px" over the
  segmented "The stock is" ("In the benchmark", "Out of it") and the sliders "Share benchmarked ωB", "Tilt cB" and
  "Weight if in the benchmark". Each `RDPlot` copy: "10 actions at 1280px, 10 actions at 360px" over the slider
  "Bandwidth bw, ranks", the segmented "Order" (Linear, Quadratic), "Month" (June, May (placebo)) and "Design"
  (Sharp, Fuzzy), and the button "New seed".
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 23 Hook,
  40 Intuition, 75 Formalisation, 263 Playground, 276 Check yourself and 302 Recap & next up.
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command lists `BenchmarkDemand.tsx`,
  `RDPlot.tsx` and the chapter and prints "no hex colours". The same grep on `benchmarkingSample.ts` and the numbers
  test finds nothing.
- [x] `BenchmarkDemand`, `RDPlot` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` through
  `benchmarking.ts` and `rd.ts`. Evidence: both widgets compute only through `src/components/plots/benchmarkingSample.ts`,
  which calls `benchmarkEquilibrium`, `priceEffectOfInclusion`, `indexWeights` and `simulateIndexCutoff` of
  `benchmarking.ts` and `sharpRD`, `fuzzyRD`, `localPolynomial` and `binnedMeans` of `rd.ts`. `simulateIndexCutoff`
  draws with `mulberry32` and `normalRng` from `rng.ts`. The numbers test calls the same helpers on seed 7 and seeds
  1 to 100.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the
  sections "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,987 words from
  `awk 'NR>8' src/content/chapters/57-agency-benchmarking-and-indexing.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Chapter 57, `src/content/chapters/57-agency-benchmarking-and-indexing.mdx`, closes Part XV. It covers the
S&P 500 addition puzzle and the news critique (as Chang, Hong & Liskovich sum it up), the agency problem and why pay
is tied to a benchmark, the benchmarked manager's demand derived in three steps from the stated objective (with the
second-order condition), market clearing with a benchmarked share $\omega_B$ and the covariance form
$\mu_i = \gamma\operatorname{Cov}(R_i, \theta_{\mathrm{mkt}}'R) - \gamma c_B\omega_B\operatorname{Cov}(R_i, R^B)$, why
the Russell reconstitution gives a clean cut-off, the jump in index weights and the back-of-the-envelope price effect,
the sharp and fuzzy RD effect with the first stage and local-polynomial estimation, bandwidth as bias against noise,
and the May placebo. Widgets: `src/components/plots/BenchmarkDemand.tsx` and `src/components/plots/RDPlot.tsx`,
with pure helpers in `src/components/plots/benchmarkingSample.ts`, as chapter 55 has `berkGreenSample.ts`.

**The widgets.**
- `BenchmarkDemand` (Intuition): two panels against $\omega_B$ from 0 to 1, the price (neutral text colour) and the
  expected return (`--c-return`, with the risk-free rate dashed in `--c-rf`), each with the stock in the benchmark
  (solid, labelled "in") and out of it (dashed, "out"); the chosen state is thick. The market is ten copies of the
  library's `benchmarkExample` stock, so the asset's benchmark weight is exactly 1/members; the weight slider runs
  from 10% to 50% by changing how many stocks share the benchmark. The readout has one quantity per row: share,
  benchmark weight, price, expected return, the managers' holding in % of shares, and the price gap in vs out.
- `RDPlot` (Formalisation, and a Playground copy that opens at a bandwidth of 300): bin means of ten ranks against
  end-of-May rank from 700 to 1300, filled dots left of the cut-off and open dots right of it, solid and dashed local
  fits inside the bandwidth (bins outside it faded, the bandwidth marked by dashed verticals), and the jump drawn and
  labelled. A second panel shows the share of each bin in the bottom index with its own fits, the first stage.
  Readout: bandwidth, stock-years inside, the sharp or fuzzy $\tau_{\mathrm{RD}}$, its standard error, the first
  stage ("not used (sharp)" in the sharp design) and the seed.
- Both use `WidgetFrame`, `PlotFrame` with `Label`, the shared `Segmented`, `Slider` and `Button`, CSS variables
  only, `client:visible`, an `aria-label` that states the current numbers, and line style, marker shape and labels so
  colour is never the only cue. Nothing animates, so `prefers-reduced-motion` has nothing to stop and `useTweened` is
  not used. Every control stays mounted and enabled, and the button comes last (issue #166).

**Checks with Playwright, beyond the Verify list** (at 360 px). The readouts show the prose numbers after each "Try
this" action: share 0% gives \$102.53 and 5.33% in and out; 25% gives \$103.79, 4.05%, 61% of shares and +0.39% in,
\$103.39, 4.46% and 25% out; 100% gives +1.47%; weights 50% and 10% give +0.97% and +0.19%. `RDPlot` gives 1,042
stock-years, +5.7%, 1.8%, 0.826; Sharp +4.7% (1.5%); May +0.1% (1.9%). The Playground copy gives 3,134, +6.3%
(1.1%); at 50 ranks 503, +7.7% (2.8%); quadratic at 300 +5.8% (1.6%); "New seed" moves to seed 8. An arrow key moves
the focused tilt slider from 1.00 to 0.95. The page logs no console error.

**Choices.**
1. The seed. Seed 7 is the chapter's sample because its June estimate (5.7%) is close to the planted 5% and its May
   placebo is near zero. The chapter says the simulation plants the paper's effect and first stage, so the match is
   by construction, and it gives the spread across seeds 1 to 100 (2.0% at a bandwidth of 100) so one seed is not
   read as the truth.
2. Bias in the bandwidth trade-off. The library's June return trend is a straight line in rank, so wider windows
   cost no bias in the simulation. The chapter says so, shows the noise side with seeds 1 to 100, and shows the bias
   side with the paper's estimates, which fall from 0.11 to 0.009 as the bandwidth widens (Table 4).
3. The market for `BenchmarkDemand` has ten stocks rather than `benchmarkExample`'s three, so the weight can take
   nine values. Each stock, $R^f$, $\gamma$ and wealth per stock are read from `benchmarkExample`. At weights of 33%
   and 50% with much benchmarked money the hedge buys more shares than exist; the readout then shows more than 100%,
   and the caption says direct investors are short.
4. The prose derives market clearing in return form and says that $\mu$ and $\Sigma$ are at equilibrium prices, so it
   is a condition, not yet a price formula; the library's closed form in payoffs is not written out, which keeps the
   payoff symbols ($m$, $V$, $s$, $k$ in the library) out of the chapter.

**Symbols** (`docs/STYLE_GUIDE.md` §3, Part XV). Two rows added: $\theta_{\mathrm{mkt}}$, the supply per dollar of
total wealth (a label, not $\theta_M$, which would read as the SDF, nor bare $\theta$, the GMM parameter), and $R^B$
for the benchmark return of Chapter 57's one-period market, undated. Every other symbol was already in the table.

**Curriculum mismatches** (`docs/CURRICULUM.md` is not edited). Symbols replaced, following §3: the curriculum's
$\theta = \tfrac1\gamma\Sigma^{-1}\mu + c\,w_B$ is $\theta_B = \tfrac1\gamma\Sigma^{-1}\mu + c_Bw_B$; its
$\tau = \lim_{x \downarrow c}\mathbb{E}[y \mid x] - \lim_{x \uparrow c}\mathbb{E}[y \mid x]$ is
$\tau_{\mathrm{RD}} = \lim_{\mathit{rank} \downarrow \mathit{cut}}\mathbb{E}[R_{it} \mid \mathit{rank}_{it}] - \lim_{\mathit{rank} \uparrow \mathit{cut}}\mathbb{E}[R_{it} \mid \mathit{rank}_{it}]$
($x \to \mathit{rank}_{it}$, the cut-off $c \to \mathit{cut}$, $y \to R_{it}$, the June return). The curriculum's
widget line names only a bandwidth slider for `RDPlot`; the task's controls (order, month, design, seed) are built.

**Reading.** I opened `ChangHongLiskovich2015.pdf` (NBER working paper 19290) at pdf pp. 1–23 and the tables at
pdf pp. 47–48. The chapter names the pdf page of each fact it takes: the S&P 500 addition effect and the news
critique (p. 3), the end-of-May ranking and one-year lock-in (p. 4), the index ranks and June reconstitution (p. 8),
banding from 2007 (pp. 8–9), weights near 0.01% and the ten- to fifteen-fold jump (p. 11), the \$100 billion, \$1.4
billion and 7% upper bound (pp. 13–15), the ranks rebuilt from public data (p. 17), two-stage least squares and the
rule-of-thumb bandwidth (pp. 17–18), the June effect of 5% with $t$ = 2.65 and no May effect (p. 21), the deletion
effect of 5.4% (p. 22), the first stage of 0.785 (Table 3, p. 47) and the estimates by bandwidth with 1,057
stock-years over 1996–2012 (Table 4, p. 48). The benchmarked demand is derived in the chapter, and no fact is taken
from Brennan (1993), Basak & Pavlova (2013) or Lee & Lemieux (2010). Further reading lists Chang, Hong & Liskovich
(2015) only.

**Cross-chapter sentences.** Chapters 3, 7 and 55 are linked. Chapter 56 is not merged, so the Part XV bridge names
it by title (*Measuring skill*) and says only what Chapter 55's own "Next up" says about it. Chapter 58 is named by
title only.

**Verified revision.** `6a4585a` (branch `goal/course-site/task-201`, rebased onto `origin/main` at `116d94e`). Every
Verify command ran on it, after a fresh `npm ci`. The only later change is this paragraph.

**Where jobs ran.** All on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots, click-through and the
Playwright checks. They use seeded simulations only; nothing reads CRSP, option or tick data, so nothing went to the
cluster or the CEMFI PC.

## Numbers in the prose

Every test is in `tests/chapter57-numbers.test.ts`. "The market" is `stockEconomy` of `benchmarkingSample.ts`
(ten stocks, five in the benchmark with the asset, $c_B = 1$); "seed 7" is `simulateIndexCutoff(7)` with the
library's defaults.

| Number in the prose | Where | Test |
|---|---|---|
| ten stocks; 25% benchmarked; risk-free rate 1% | Intuition; Formalisation | the market of BenchmarkDemand |
| \$102.53 and 5.33% at 0%, in or out | Intuition, Try this | Intuition, Try this |
| \$103.79, 4.05% in; \$103.39, 4.46% out (also in Formalisation) | Intuition, Try this | Intuition, Try this |
| +0.39% gap; 61% and 25% of shares | Intuition, Try this | Intuition, Try this |
| +1.47% at 100%; +0.97% at a weight of 50%; +0.19% at 10% | Intuition, Try this | Intuition, Try this |
| 0.0090% at rank 1000, 0.0960% at 1001, 10.7 times (also "about tenfold" in the Recap) | Russell cut-off | index weights |
| 0.087 percentage points, \$87 million, 6.2%; \$1.4 billion at the cut-off | back of the envelope | index weights |
| planted effect 5%, first stage 0.785, cut-off 1000, ten ranks a bin | the jump at the cut-off | the simulation plants |
| jump 4.7%; membership 0.09 to 0.92 | RD Try this | seed 7 |
| 1,042 stock-years; first stage 0.826; sharp 4.7% (1.5%); fuzzy 5.7% (1.8%) | Formalisation | seed 7 |
| 4.7% / 0.826 ≈ 5.7%; distractors 3.9% and 4.7% | quiz 2 | quiz 2 and seed 7 |
| means 5.1%, 5.0%, 5.1% and SDs 2.6%, 2.0%, 1.2% at 50, 100, 300; quadratic 2.8%; seeds 1 to 100 | bandwidth; "two points" in the Playground | bandwidth |
| May 0.1% (1.9%) | May placebo | May placebo |
| 3,134 stock-years, 6.3% (1.1%); 503, 7.7%, 2.8%; quadratic 5.8% (1.6%) | Playground | playground |

Numbers that are the paper's and not recomputed: five to seven percent (pdf p. 3); 0.01% and ten- to fifteen-fold
(p. 11); \$100 billion, \$100 million, 0.1% and 7% (pp. 13–15); 2007 (pp. 8–9); 0.785 (Table 3); 5%, $t$ = 2.65,
1,057 stock-years, 1996–2012, and 0.11, 0.05, 0.022, 0.009 (Table 4); 5.4% (p. 22); ranks 1–1000 and 1001–3000 and
the bandwidth of 100 (pp. 8 and 18). The simulation's 0.785, 5% and \$1.4 billion are the library's defaults taken
from the paper; the test checks them as defaults. Page numbers are citations.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition tells the story and shows `BenchmarkDemand` before any formula: "Benchmark stocks have extra buyers who do not ask about their price." The RD section shows `RDPlot` before the limits: "look at the two fitted lines at the cut-off. They jump by 4.7%." |
| Data before theory, where we can | No data can be shown, and the Hook says why: "Russell's membership data are licensed, and this site does not have them. So every number below comes from a seeded simulation, and the paper's estimates are named as theirs." The Hook opens with the S&P 500 fact instead. |
| One idea per section | Each `###` of the Formalisation has one step: the demand, market clearing, why inclusion is hard to measure, the jump at the cut-off, bandwidth, the placebo. |
| Start with a question the reader has | "Why does a stock's price rise when it joins an index?" |
| Write to one reader, as "you" | "Suppose you hand your savings to a manager. You cannot watch the manager work, and you do not know their skill." |
| Give the honest version | "We take this objective as given; deriving it from a pay contract is beyond this chapter." and "so our numbers match theirs by construction; the point is to watch the estimator work." |
| Say what the evidence can and cannot show | "In the simulation, returns are independent across stocks and years. In real data, stocks in one June share shocks, and standard errors that ignore this are too small." Every estimate carries its standard error, and the paper's carries its $t$-statistic, sample and table. |
| Don't skip steps in derivations | The demand: the objective, the variance as $(\theta_B - c_Bw_B)'\Sigma(\theta_B - c_Bw_B)$, the gradient, the solution and the second derivative; market clearing: total demand, supply, the solved $\mu$ and its row $i$. |
| Graduate rigour comes in gradually | Part XV is ●●: vectors and matrices ($\Sigma^{-1}\mu$, $w_B'R$), one regression per side, and each result read in words ("The hedge does not depend on $\mu$ at all."). |
| Papers in our own words | "Chang, Hong & Liskovich rebuild the ranks from public prices and shares, which differ a little from Russell's own numbers (pdf p. 17)." No text, figure or table is copied. |
