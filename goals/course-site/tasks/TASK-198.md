---
id: TASK-198
title: 'Library: benchmarked demand and prices, index weights at a size cut-off, and sharp and fuzzy regression discontinuity'
milestone: M-17
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-17. Chapter 57 shows how paying managers against a benchmark tilts their demand towards benchmark stocks and raises those stocks' prices, and then measures the price effect of index inclusion with a regression discontinuity at the Russell 1000/2000 cut-off, as Chang, Hong & Liskovich (2015) do. That needs a benchmarked demand and an equilibrium price, the jump in index weights at the cut-off, a seeded cross-section of stocks around it, and local-polynomial RD estimators, sharp and fuzzy. Russell membership data is licensed and not supplied, so the chapter uses the seeded cross-section. `src/lib` has OLS and mean–variance weights but no RD. Needs no data task, so it starts at once.

## Scope


Add `src/lib/finance/benchmarking.ts`, `src/lib/stats/rd.ts` and their test files. Read first: the entries of chapters 3, 7, 55 and 57 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the SDF table, the Part XV table if a parallel library task has added it, and the Probability and statistics table), `src/lib/finance/portfolio.ts` (`tangencyWeights`, `sampleCovariance`), `src/lib/stats/ols.ts` (White standard errors), `src/lib/math/linalg.ts`, `src/lib/math/normal.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/ChangHongLiskovich2015.pdf` (NBER working paper 19290, August 2013, revised October 2013; cite the 2015 *Review of Financial Studies* article and name working-paper pdf pages; printed page = pdf page − 2) with `pdftotext -layout` and cite pages in doc comments for anything you take from it: the reconstitution rule and the end-of-May ranking, pdf pp. 8–9; banding, pdf p. 9; the index weights on either side of the 1000 cut-off and their ten- to fifteen-fold jump, Figures 3 and 4, pdf pp. 11–12; the money benchmarked to the two indices and the back-of-the-envelope 7% price effect, pdf pp. 14–15; the fuzzy RD, its first and second stages with linear and quadratic terms on each side, and the bandwidth of 100 ranks, pdf pp. 18–19; the first-stage coefficients (0.785 for additions, 0.705 for deletions), pdf pp. 19–20; the addition effect on June returns (0.05 at bandwidth 100 and $p = 1$; 0.11 at $p = 2$; and the other bandwidths), Table 4, pdf pp. 20–21; no effect in May, pdf p. 21; the deletion effect (0.054), Table 5, pdf pp. 22–23. The introduction (pdf p. 6) quotes 5.6% with $t = 2.65$ for additions while the text of Table 4 says 0.05; say so in a doc comment and use the table's text.

Missing readings. The benchmarked demand $\theta = \tfrac{1}{\gamma}\Sigma^{-1}\mu + c\,w_B$ of the curriculum comes from models (Brennan 1993; Basak & Pavlova 2013) that are not in `source/papers/`; Chang, Hong & Liskovich name such theories only in passing (pdf p. 7). Derive the demand yourself as a textbook result: a manager who maximises $\mathbb{E}[\theta'R] - \tfrac{\gamma}{2}\operatorname{Var}((\theta - c\,w_B)'R)$ holds it. State no fact from the missing papers. The rule-of-thumb bandwidth of Lee & Lemieux (2010) is also not supplied: implement no bandwidth rule; give estimates across a grid of bandwidths instead.

Functions in `benchmarking.ts`. Returns and payoffs are per period; say so in each doc comment.
- `benchmarkedDemand(mu, Sigma, gamma, c, wB)`: the demand above, with its two parts (the mean–variance part through the existing helpers, and the benchmark hedge).
- `benchmarkEquilibrium(params)`: a one-period CARA–normal market of $N$ risky assets in fixed supply, with direct investors and a share of wealth run by benchmarked managers; the market-clearing prices, expected returns and each group's holdings, in closed form; `priceEffectOfInclusion(params, asset)`: the change in an asset's price and expected return when it enters the benchmark, as the benchmarked share rises.
- `indexWeights(caps, cutoff)`: value weights in a top index (ranks 1 to the cut-off) and a bottom index (the next ranks), and the jump in weight at the cut-off; `simulateIndexCutoff(seed, params)`: a seeded cross-section of stocks over several years, ranked by end-of-May size, with membership that switches at the cut-off with a stated first-stage probability (a preset at 0.785), June returns with a planted jump at the cut-off and a smooth trend in rank, May returns with no jump (the placebo), and optional banding. Name each parameter's unit.
Functions in `rd.ts`:
- `localPolynomial(x, y, cutoff, bandwidth, order, kernel)`: the limits from each side, by weighted least squares with a uniform or triangular kernel and order 1 or 2, as in the first and second stages of pdf pp. 18–19; `sharpRD(...)`: the jump with a heteroskedasticity-robust standard error; `fuzzyRD(...)`: the reduced-form jump over the first-stage jump, equal to the two-stage least squares estimate with the side indicator as the instrument, with its standard error (state the formula); `bandwidthPath(...)`: the estimate and standard error across a grid of bandwidths; `binnedMeans(x, y, binWidth)` and `binnedCounts(...)` for the RD plot and a density check.
Reuse `ols`, the linear algebra, `tangencyWeights` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example that the standard errors ignore clustering by year and that no bandwidth is optimal).

Notation. Add rows to the Part XV table of §3 (create it after the Part XIV table if no parallel Part XV library task has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the manager's holding $\theta$ (the GMM parameter and Chapter 54's $\theta_{\text{DE}}$), the benchmark tilt $c$ (log consumption, and the cut-off $c$ of the RD), the benchmark weights $w_B$, the share of benchmarked money (not $\lambda$, a risk premium), the RD effect $\tau$ (Part XIV's $\tau_0$ and the life of an option), the running variable (the curriculum's $x$, a predictor in §3; Chang, Hong & Liskovich's rank $r$, a log return in §3), the cut-off, membership $D_{it}$ (a dividend), the bandwidth (Chapter 54's horizon $h$) and the polynomial order $p$ (a log price). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `benchmarkedDemand` with $c = 0$ equals the mean–variance weight to 1e-12 and maximises the stated objective (a perturbation lowers it); `benchmarkEquilibrium` clears every market to 1e-10, reduces to the CAPM pricing of Chapter 7 when the benchmarked share is zero, and raises the price of a benchmark asset as the share rises; `indexWeights` sums to one in each index; `localPolynomial` with order 1 and a uniform kernel equals `ols` on each side to 1e-12; `sharpRD` on data with an exactly linear trend and a planted jump recovers it to 1e-10; `fuzzyRD` equals a direct two-stage least squares computation to 1e-10, and with a first stage of one equals `sharpRD`; on `simulateIndexCutoff` with a planted 5% effect and first stage 0.785, `fuzzyRD` at bandwidth 100 and order 1 recovers 5% within three simulation standard errors over 500 seeds and finds no May effect at the 5% level more than about 5% of the time. Pin the seeded values the chapter will use: the weight jump at the cut-off, the price effect at two benchmarked shares, and the RD estimates at bandwidths 50, 100, 200 and 300 for orders 1 and 2 on the default seed. Out of scope: chapters, widgets, real Russell or CRSP data, an optimal-bandwidth rule, and edits to files other than those named.

Where jobs run: unit tests on small made-up data and seeded simulations, seconds, on the MacBook (keep the 500-seed check under 30 seconds). Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the seeded RD estimates by bandwidth and order next to Chang, Hong & Liskovich's Table 4 (pdf pp. 20–21), marked as theirs, and states the derivation of the benchmarked demand.
- `docs/STYLE_GUIDE.md` §3 Part XV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/benchmarking.ts`, `src/lib/stats/rd.ts`, their tests, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
