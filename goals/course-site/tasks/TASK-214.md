---
id: TASK-214
title: 'Library: fading-memory beliefs about dividend growth, survey-implied subjective risk premia, and the objective premia of predictive regressions'
milestone: M-19
state: approved
depends_on: [TASK-212]
delivery: pr
---

## Why


SC-7 and M-19. Chapter 62 sets the risk premium that investors report in surveys beside the premium that predictive regressions find. Nagel & Xu (2023) show that the regression premium moves strongly with valuation ratios and the business cycle while survey premia barely move, and that forecasts built in real time with fading memory close much of the gap. The chapter's `FadingMemory` widget draws belief paths for different memory on dividend data. `src/lib` has predictive regressions, out-of-sample forecasts and exponential weights, but no subjective premium and no fading-memory belief. It reads the Livingston dataset of the data task, so it waits for it.

## Scope


Add `src/lib/finance/subjectivePremia.ts` and `src/lib/finance/subjectivePremia.test.ts`. Read first: the entries of chapters 9, 10, 13, 54 and 62 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Predictability and the Campbell–Shiller decomposition table, the Part III table, the Part XIV table, the Part XVII table if a parallel library has added it, and the Probability and statistics table), `docs/DATA.md` (the `livingston-sp500-semiannual`, `shiller-monthly`, `goyal-welch-monthly`, `fred-treasury-monthly`, `fred-macro-monthly` and `fred-cay-quarterly` rows), `src/lib/finance/predictive.ts`, `src/lib/finance/outOfSample.ts`, `src/lib/finance/expectations.ts` (chapter 54's experience weights and `annualRealReturns`), `src/lib/stats/bayes.ts` (`exponentialWeights`), `src/lib/stats/ols.ts`, `src/lib/stats/stambaugh.ts` and `src/lib/data/series.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/NagelXu2023.pdf` (working paper of April 2023; cite the 2023 *Journal of Financial Economics* article; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments: the three stock-market surveys and the Livingston construction, pdf p. 8 and pdf p. 11 with footnote 3 (price growth plus the dividend yield times an expected dividend growth of 1.064, the post-war mean); the subjective premium over the one-year Treasury yield, eq. (1), pdf p. 11; Table 1 (Livingston mean 4.09%, standard deviation 5.86%, 1952Q2–2020Q4), pdf p. 9; the predictors, with EXPD as a long-run exponential average of past real dividend growth, pdf pp. 14 and 17; standardised predictors and the one-year compounded excess return, pdf p. 18; Table 3 (realised returns: D/P 6.40, bias-adjusted 6.01; EXPD −6.48 and −6.44; NTIS −5.23; TERM 4.13; DEFAULT 3.32; N-IP 1.74), pdf p. 19; Table 4, Panel C (Livingston: D/P 1.01, EXPD −0.37, NTIS −1.05, N-IP 5.62, TERM 1.06, DEFAULT 4.18, CAY −1.70, past return −2.70), pdf p. 21, and its reading, pdf pp. 20 and 22; the out-of-sample forecasts, the ratios $M_1^*$, $M_2^*$ of eq. (15), the combination forecast, eq. (16), and the exponential weights $\lambda = 0.982$ a quarter (its cube root a month), with the ratios 0.16, 0.46 and about 0.25, pdf pp. 46–48. Nagel & Xu's 2022 *Review of Financial Studies* paper "Asset Pricing with Fading Memory", where the fading-memory model comes from, is not in `source/papers/`: state no fact from it except what the 2023 paper says about it, and write the fading-memory belief in your own words as an exponentially weighted mean.

Data. `livingston-sp500-semiannual`, `shiller-monthly` (real dividends), `goyal-welch-monthly` (`CRSP_SPvw` for realised returns, `D12` and `Index` for D/P, `ntis`, `tbl`, `lty`, `BAA`, `AAA`, `infl`), `fred-treasury-monthly` (`GS1`), `fred-macro-monthly` (`INDPRO`) and `fred-cay-quarterly`, through the series loaders; write no new loading code.

Functions. Returns and premia are decimals a year; say the unit of each output.
- `fadingMemoryBelief(growth, nu, options)`: the belief about next period's growth, $(1 - \nu)\sum_{j \ge 0}\nu^j g_{t-j}$, truncated at the start of the data with the weights renormalised (say so), with the effective memory $1/(1 - \nu)$ and the half-life; reuse `exponentialWeights` of `bayes.ts`. `realDividendGrowth(shiller, frequency)`: annual or quarterly real dividend growth from `shiller-monthly` (total, not per capita: the repo has no population series; say so). `expd(...)`: the EXPD predictor with the paper's quarterly weight 0.982.
- `livingstonExpectedReturn(livingston, shiller, yields)`: the subjective expected return of footnote 3 at each survey (twelve-month over nowcast from June 1992, twelve-month over six-month annualised before), and the subjective premium of eq. (1) over the one-year yield (`GS1` from 1977-02; before that the three-month bill `tbl` of `goyal-welch-monthly`, which is a shortcut: name it); its mean and standard deviation beside Table 1's.
- `predictorPanel(...)`: monthly D/P, NTIS, TERM (`lty − tbl`), DEFAULT (`BAA − AAA`), N-IP (minus the twelve-month log change of `INDPRO`, lagged one month), CAY (quarterly) and EXPD, standardised over the full sample of the realised-return regression, as the paper does.
- `objectivePremia(panel, returns, options)`: the one-year compounded excess return regressed on each predictor alone and with the past one-year excess return, with HAC or bootstrap standard errors (reuse `ols` and the existing Stambaugh-bias tools; do not write new ones), as in Table 3; `subjectiveSlopes(panel, survey)`: the same regressions with the Livingston premium on the left, as in Table 4, Panel C.
- `realTimeForecasts(panel, returns, options)`: expanding-window forecasts from each predictor, with equal or exponential weights on the past, shrunk toward the historical mean as the paper's "Shrink" does, and the equal-weighted combination of eq. (16) (reuse `expandingForecasts` of `outOfSample.ts` where it fits); `cyclicalityRatios(...)`: $M_1^*$ and $M_2^*$ of eq. (15).
Reuse the loaders, `ols`, `exponentialWeights`, `expandingForecasts` and `annualRealReturns`; do not copy them. Name every shortcut's limit in a code comment (for example the S&P 500 from CRSP standing in for the CRSP value-weighted index, the three-month bill before 1977, total rather than per-capita dividends, and the predictors the repo lacks: F1, VIX² and the individual-investor and CFO surveys).

Notation. Add rows to the Part XVII table of §3 (create it after the Part XVI table if no Part XVII library has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the memory parameter $\nu$ (the curriculum's symbol; Part XIV's degrees of freedom $\nu_0$, $\nu_T$; Nagel & Xu's $\lambda$ clashes with §3's premia $\lambda$), the subjective expectation $\tilde{\mathbb{E}}_t$ (the paper's and the curriculum's), the subjective premium $\tilde{\mathbb{E}}_t R^e_{t+1}$, the expected dividend growth 1.064, and the cyclicality ratios $M_1^*$, $M_2^*$ (§3's SDF $M$; rename them and say so). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `fadingMemoryBelief` with $\nu = 0$ returns the last growth, its weights sum to 1 to 1e-12, and on a constant series it returns the constant; the half-life equals $\log 0.5/\log\nu$; `livingstonExpectedReturn` matches a hand computation on three surveys (one before 1992, one after) to 1e-10, and its mean and standard deviation over 1952–2020 are within stated tolerances of Table 1 (4.09%, 5.86%); `objectivePremia` with D/P on 1927–2020 gives a slope within 2.0 of Table 3's 6.40 (per standard deviation, in percent) and the expected sign for every predictor; `subjectiveSlopes` gives a D/P slope on the Livingston premium that is less than half the realised-return slope and a positive N-IP slope, as Table 4, Panel C finds; `cyclicalityRatios` on a seeded economy where the survey equals the true premium returns 1 to 1e-8, and on real data with exponential weights gives an $M_1^*$ below the equal-weight one, as pdf p. 47 finds. If a replication misses its tolerance, report the gap and its likely cause (index, yield, sample) rather than tune. Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use, each on a named sample: the Livingston premium's mean and standard deviation, the D/P, EXPD and N-IP slopes on realised returns and on the survey, the $M_1^*$ ratios, and the belief paths for $\nu$ of 0.5, 0.9 and 0.982 at three dates. Out of scope: chapters, widgets, new datasets, the CFO and individual-investor surveys, bonds, currencies and commodities, and edits to files other than those named.

Where jobs run: unit tests on committed aggregate series, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the replicated Livingston moments and the slopes on realised returns and on the survey beside Nagel & Xu's Tables 1, 3 and 4 (pdf pp. 9, 19 and 21), marked as theirs, with each gap explained.
- `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/subjectivePremia.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
