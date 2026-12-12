---
id: TASK-218
title: 'Library: the zero-beta rate, from the cross-sectional intercept to the minimum-variance zero-beta portfolio and its conditional GMM estimate'
milestone: M-19
state: approved
depends_on: [TASK-212]
delivery: pr
---

## Why


SC-7 and M-19. Chapter 66 estimates the return of a portfolio with zero beta to the SDF and shows that it is far above the T-bill rate and moves with the bill yield. The unconditional version is the free intercept of the chapter 17 cross-sectional regression; Di Tella, Hébert, Kurlat & Wang (2024) make it conditional: the zero-beta rate is linear in instruments, and an exactly identified GMM estimates the betas, the minimum-variance zero-beta portfolio and the coefficients together. `crossSection.ts` has the two-pass machinery and `gmm.ts` a generic GMM, but nothing builds a zero-beta portfolio or a conditional zero-beta rate. It reads the size and beta portfolios and instruments of the data task, so it waits for it.

## Scope


Add `src/lib/finance/zeroBeta.ts` and `src/lib/finance/zeroBeta.test.ts`. Read first: the entries of chapters 7, 16, 17, 18, 24, 26, 46 and 66 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the SDF table, the Part VI table, the Bonds and the term structure table, the Part XVII table if a parallel library has added it, and the Probability and statistics table), `docs/DATA.md` (the rows the data task added, and the `ff25-size-bm-monthly`, `ff5-monthly`, `ff30-industry-monthly` and `goyal-welch-monthly` rows), `src/lib/finance/crossSection.ts`, `src/lib/finance/portfolio.ts` (`sampleCovariance`, `minVarianceWeights`, `betas`), `src/lib/finance/timeSeriesTests.ts`, `src/lib/stats/gmm.ts`, `src/lib/stats/ols.ts`, `src/lib/math/linalg.ts`, `src/lib/finance/convenience.ts` (chapter 46's convenience yield, which chapter 66 links to) and `src/lib/data/series.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/DiTellaEtAl2024.pdf` (NBER working paper 31596, August 2023; cite the 2026 *Journal of Political Economy* article, keyed DiTellaEtAl2024 as `docs/READINGS.md` explains, and name working-paper pdf pages; printed page = pdf page − 2) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments: the Euler equation, eq. (1), and the 7.6% spread over bills, pdf pp. 3–4; the SDF and the factor model with the zero-beta rate in place of the bill rate, eqs. (9)–(11), pdf pp. 13–14; the zero-beta rate linear in centred instruments, eq. (12), pdf p. 14; the infeasible three-step procedure and eq. (13), pdf p. 15; the residuals, eq. (14), and the projection $H(\theta) = I - \beta\beta^+$, pdf p. 16; the moments, the minimum-variance unit-investment zero-beta portfolio, eq. (15), the weighting matrix and exact identification, and Ledoit–Wolf shrinkage, pdf p. 17; the betas conditional on $\gamma$, pdf p. 18; test assets (beta-sorted portfolios and why; why FF25 alone loads on poorly estimated residuals), factors (the five Fama–French factors and the two bond factors), pdf pp. 18–20; instruments and sample (March 1973 to December 2020, 574 months), pdf pp. 20–22; Table 1 (bill yield 2.747, unemployment 0.0629, EBP −0.993, term spread 0.297, inflation −2.196, constant 1.002% a month), pdf p. 23; the real zero-beta rate of 8.3% a year (12.0% nominal, 3.7% inflation), its standard deviation of 9.3% and the spread of 7.6%, pdf p. 22; the Sharpe ratio of about 0.8 and the reading of the coefficients, pdf p. 24. The monetary-shock responses (pdf p. 34 on) and the consumption Euler-equation tests are out of scope.

Data. Test assets: `ff25-size-beta-monthly`, `ff25-size-bm-monthly` and `ff30-industry-monthly` (the paper uses 81 CRSP–Compustat sorts and 49 industries; name the substitution). Factors: `ff5-monthly`, and the two bond factors from `goyal-welch-monthly` (`ltr` minus `Rfree`, and `corpr` minus `ltr`). Instruments: the bill yield (`tbl`), twelve-month inflation (from `infl`), the term spread (`lty` minus `tbl`) of `goyal-welch-monthly`, `fed-ebp-monthly` (`ebp`) and `fred-unrate-monthly`. Load through the series loaders; write no new loading code.

Functions. Returns and rates are decimals per month; annualise only in named outputs.
- `crossSectionalZeroBeta(excessOrRaw, factors, options)`: the unconditional zero-beta rate as the free intercept of the second pass on raw returns, $\mathbb{E}[R_i] = R^0 + \beta_i'\lambda$, with Fama–MacBeth and Shanken standard errors through `crossSectionalRegression`, `famaMacBeth` and `shankenCorrection` (do not write the regressions again), and the spread $R^0 - R^f$ over the same months.
- `zeroBetaWeights(beta, Sigma)`: eq. (15), the minimum-variance unit-investment portfolio with zero beta to every factor, with checks that $\iota$ is not in the span of $\beta$; `shrinkCovariance(returns, options)`: a linear shrinkage of the sample covariance toward a scaled identity with the Ledoit–Wolf (2004) intensity (the paper uses their 2017 nonlinear estimator; name the shortcut).
- `conditionalZeroBeta(panel, options)`: the exactly identified estimate of eqs. (12)–(15): iterate the time-series regressions of eq. (14) given $\gamma$, the zero-beta portfolio given the betas, and the OLS of eq. (13) given the portfolio, to a fixed point, then GMM standard errors for $\gamma$ through `gmm.ts` with the moments of pdf pp. 16–17 (or the delta method; say which); report $\gamma$, the Wald test that all slopes are zero, the fitted path $R_{0,t}$, its mean and standard deviation (nominal and real), the spread over the bill, and the zero-beta portfolio's Sharpe ratio over bills.
- `simulateZeroBetaEconomy(seed, options)`: a seeded panel with a planted $R_{0,t} = \gamma'Z_t$ above the bill rate, factor-model returns and a beta spread, to test recovery.
- `smlWithIntercept(...)`: the inputs of the chapter's `SMLPlot` preset: mean returns of the test assets against their market betas, the fitted line with a free intercept, and the average bill rate.
Reuse `crossSectionalRegression`, `famaMacBeth`, `shankenCorrection`, `sampleCovariance`, `betas`, `gmm`, `ols` and `solve`; do not copy them. Name every shortcut's limit in a code comment (for example the public portfolios standing in for the paper's CRSP–Compustat sorts, the linear covariance shrinkage, and the bond factors rebuilt from Goyal–Welch returns).

Notation. Add rows to the Part XVII table of §3 (create it after the Part XVI table if no Part XVII library has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the zero-beta rate $R^0$ and $R_{0,t}$ (the curriculum writes $R^0$; §3's $R^f_t$ is the bill rate), the instrument coefficients $\gamma$ (§3 keeps $\gamma$ for risk aversion only: rename them and say so), the instruments $Z_t$, the risk prices $\omega_{j,t}$, the SDF shock $\zeta_{t+1}$ (§3's Shanken $\zeta$), the projection $H(\theta)$ (the demand-system library's $H$, if added), the vector of ones $\iota$, the factors $F_{j,t}$ (§3's $f_t$: use §3's), the bill rate $R_{b,t}$ (§3's $R^f_t$), the SDF $\Lambda_t$ (Part XVI's $\Lambda_t$), and the parameters $\theta = (\alpha, \beta, \gamma)$ (§3's $\alpha$ is a pricing error; the paper's $\alpha_i$ are §3's first-pass intercepts $a_i$). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `zeroBetaWeights` sums to 1 and has $w'\beta = 0$ to 1e-10, and has the smallest variance among a seeded set of feasible zero-beta portfolios; `crossSectionalZeroBeta` on a seeded economy recovers the planted $R^0$ within three standard errors; `conditionalZeroBeta` recovers a planted $\gamma$ within three standard errors on a seeded economy, its fixed point satisfies the moments to 1e-8, and with $Z_t$ only a constant it collapses to an unconditional zero-beta portfolio's mean return; on real data over 1973-03 to 2020-12 the bill-yield coefficient is above 1, the EBP coefficient negative, and the mean spread over the bill positive, as Table 1 and pdf p. 22 find, with each estimate set beside Table 1's in the outcome. If a replication misses, report the gap and its likely cause (test assets, factors, covariance estimator) rather than tune. Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use, each on a named sample: the unconditional $R^0$ and its standard error, $\gamma$ and its standard errors, the mean and standard deviation of $R_{0,t}$ and of the spread, the Sharpe ratio, and the `smlWithIntercept` line on the 25 size and beta portfolios. Out of scope: chapters, widgets, monetary-policy shocks, consumption tests, new datasets, and edits to files other than those named.

Where jobs run: unit tests on committed aggregate series and seeded panels, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the estimated coefficients, the mean zero-beta rate and spread, and the Sharpe ratio beside Di Tella et al.'s Table 1 and pdf pp. 22–24, marked as theirs, and names each substitution of test assets, factors and covariance estimator.
- `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/zeroBeta.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
