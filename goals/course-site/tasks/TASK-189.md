---
id: TASK-189
title: 'Library: experience-weighted returns, forecast-error regressions on survey data, and rational and diagnostic forecasters'
milestone: M-16
state: approved
depends_on: [TASK-184, TASK-188]
delivery: pr
---

## Why


SC-7 and M-16. Chapter 54 shows how lived experience shapes beliefs about returns, tests whether forecasters over- or under-react, and explains why the consensus can under-react while each forecaster over-reacts. That needs Malmendier & Nagel's experience weights applied to Shiller's history, the Coibion–Gorodnichenko forecast-error regression at the consensus and individual level on the SPF data, and the diagnostic Kalman filter of Bordalo et al. on seeded forecasters. The filter comes from the Bayes library and the survey data from the data task, so this task waits for both.

## Scope


Add `src/lib/finance/expectations.ts` and its test file, and two-way clustered standard errors to `src/lib/stats/ols.ts`. Read first: the entries of chapters 3, 54 and 62 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Probability and statistics table and the Part XIV table the Bayes library added), the `shiller-monthly`, `fred-treasury-monthly` and `spf-rates-quarterly` rows and notes of `docs/DATA.md`, `src/lib/stats/bayes.ts` (`kalmanLocalLevel`, `steadyStateVariance`), `src/lib/data/spf.ts` (both from the tasks this task depends on), `src/lib/stats/ols.ts`, `src/components/plots/persistenceSample.ts` (`shillerValuation`) and `src/lib/math/rng.ts`.

Readings. Open with `pdftotext -layout` and cite pages in doc comments for anything you take from them:
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/MalmendierNagel2011.pdf` (NBER working paper 14813, March 2009; cite the 2011 *Quarterly Journal of Economics* article and name working-paper pdf pages; printed page = pdf page − 2): the experience-weighted average and the weights $w_{it}(k,\lambda) = ((\text{age}_{it} - k)/\text{age}_{it})^\lambda$, eq. (1), pdf p. 13; the shapes of the weights and Figure 2, pdf p. 14; Shiller's annual real S&P returns from 1871, pdf p. 9; the estimate $\lambda = 1.466$ (s.e. 0.303), pdf p. 20. The curriculum writes the weights as $w_t(k) \propto (t-k)^\lambda$: use the paper's form and report the mismatch in a doc comment.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2020.pdf` (NBER working paper 24932, August 2018; cite the 2020 *American Economic Review* article; printed page = pdf page − 1): the CG regression, eq. (1), and its reading, pdf p. 13; consensus estimates with Newey–West errors, pdf p. 14; Table 3 and the pooled individual regression, eq. (2), with errors clustered by forecaster and time, pdf pp. 15–16; the noisy-signal model, eqs. (5)–(7), pdf pp. 21–22; Proposition 1 and eqs. (8)–(9), pdf p. 22; the consensus forecast and Proposition 2, eq. (10), pdf p. 23 (and Appendix A for its proof); the SMM estimates of Table 8 (3-month rate, SPF: $\theta = 0.18$, $\sigma_\epsilon/\sigma_u = 1.11$; 10-year rate, SPF: $\theta = 0.59$, $\sigma_\epsilon/\sigma_u = 2.91$), pdf p. 38.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper 29977; printed page = pdf page − 2): return expectations and experience, pdf pp. 17–18; diagnostic expectations among learning biases, pdf p. 34.

Functions:
- `experienceWeights(age, lambda)`: eq. (1)'s normalised weights over lags $1, \dots, \text{age} - 1$; `annualRealReturns(shiller)`: annual real total returns of the S&P index from `shiller-monthly` (price, dividend and CPI; state the timing convention and why it matches Malmendier & Nagel's use of Shiller's data); `experiencedReturn(returns, birthYear, year, lambda)`; and `cohortExperience(returns, year, birthYears, lambda)`: the experienced return of each birth cohort in a given year, for chapter 54's widget.
- `cgRegression(panel, variable, h, level)`: the forecast-error-on-revision regression at horizon $h = 3$ quarters, at the consensus level (consensus as the mean of individual forecasts, revisions and errors averaged as Bordalo et al. do, pdf p. 10; Newey–West errors with a stated lag rule) and at the individual level (pooled, eq. (2), with standard errors clustered by forecaster and by time); with actuals as quarterly means of `TB3MS` or `GS10` from `fred-treasury-monthly`; on two presets: Bordalo et al.'s window (to 2014:Q4) and the full committed sample.
- `diagnosticForecasters(seed, params, quarters, forecasters)`: an AR(1) state with persistence $\rho$ and shock s.d. $\sigma_u$, private signals with noise $\sigma_\epsilon$, rational forecasts from the steady-state Kalman filter (`steadyStateVariance`) and diagnostic forecasts with eq. (8)'s factor $1+\theta$; each forecaster's and the consensus forecasts, revisions and errors at horizon $h$; `cgCoefficients(params, h)`: the closed-form consensus and individual coefficients of Proposition 2, eq. (10); presets from Table 8 for the 3-month and 10-year rates (state the AR(1) parameters you fit to the actual rates, and whether Table 6 calls either series AR(2)).
- In `ols.ts`: an option for standard errors clustered by one or two dimensions (Cameron–Gelbach–Miller), with the small-sample correction stated in a doc comment; the existing outputs must not change.
Reuse `kalmanLocalLevel`, `steadyStateVariance`, `ols` and its Newey–West code, `shillerValuation`'s parsing if it fits, and the RNG helpers; do not copy them.

Notation. Add rows to the Part XIV table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: Malmendier & Nagel's $\lambda$ (a risk premium in §3), $w_{it}(k,\lambda)$ ($w$ is a portfolio weight) and $A_{it}(\lambda)$ ($A_n$ is a bond intercept); Bordalo et al.'s forecast $x_{t+h|t}$ and the curriculum's $F_t x_{t+h}$ ($F_t$ is the forward price of Part III), the revision $FR_{t,h}$, the coefficients $\beta_0$, $\beta_1$, $\beta^p_1$ (§3's $\beta$ is an exposure), the diagnostic parameter $\theta$ (the GMM parameter vector), the signal $s^i_t$ (a state of the world in §3), $\rho$ (the Campbell–Shiller constant), $\sigma_u$, $\sigma_\epsilon$, $\Sigma$ (the return covariance), and the curriculum's $a$, $b$, $e$ in its regression. Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `experienceWeights` sums to one, is flat at $\lambda = 0$ and linear at $\lambda = 1$, as pdf p. 14 says; `experiencedReturn` at $\lambda = 0$ equals the plain average since birth; `annualRealReturns` matches three years computed by hand from the raw rows; the clustered errors equal White errors when every cluster has one observation, and match a hand-computed two-way example to 1e-10; `diagnosticForecasters` at $\theta = 0$ gives an individual coefficient of zero and a positive consensus coefficient, and at the Table 8 presets the simulated coefficients match `cgCoefficients` within three simulation standard errors; and pinned values on the committed data for both presets: the consensus and individual coefficients, errors and $p$-values for both rates, and the experienced returns in 2008 of cohorts born in 1930, 1950 and 1980 at $\lambda = 1.466$. Out of scope: chapters, widgets, the AR(2) version, SMM estimation, other SPF variables, and edits to files other than those named.

Where jobs run: unit tests on seeded simulations and the committed `shiller-monthly`, `fred-treasury-monthly` and `spf-rates-quarterly`, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check and the unchanged `ols` tests.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets our consensus and individual CG coefficients for both rates next to Bordalo et al.'s Table 3 (pdf p. 15), marked as theirs, and says why they may differ (sample, actuals, consensus construction).
- `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/expectations.ts`, its test, `src/lib/stats/ols.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
