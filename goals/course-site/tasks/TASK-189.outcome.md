# TASK-189 outcome: experience-weighted returns, CG regressions on SPF rates, and rational and diagnostic forecasters

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check and the unchanged `ols` tests. Evidence: `src/lib/finance/expectations.test.ts` has 44 tests covering
  every export of `expectations.ts`: `experienceWeights` (sums to one, flat at λ = 0, linear at λ = 1, pdf p. 14),
  `annualRealReturns` (1881, 1931 and 2008 computed by hand from the raw rows), `experiencedReturn` (the plain
  average at λ = 0), `cohortExperience` (pinned 2008 values), `quarterlyActuals` (three quarters averaged by hand),
  `cgRegression` (a hand-built panel and pinned values on the committed data), `cgCoefficients` (a hand-derived case,
  the b = 0 edge at θ = σ_ε²/V̄, and the one-forecaster limit), `diagnosticPresets` (refit from the data) and
  `diagnosticForecasters` (θ = 0 and the Table 8 presets against `cgCoefficients`). `src/lib/stats/ols.test.ts`
  adds 4 tests for the new `errors: 'cluster'` option: it equals White HC1 when every cluster holds one observation,
  and it matches a one-way and a two-way example computed by hand in exact rational arithmetic to 1e-10. The old
  `ols` tests are unchanged and pass. `npm test`: 109 files, 1360 tests passed (after merging origin/main with TASK-185), `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports `Result (306 files): 0 errors`, and the build
  completes.
- [x] The outcome sets our consensus and individual CG coefficients for both rates next to Bordalo et al.'s
  Table 3 (pdf p. 15) and says why they may differ. Evidence: the section "CG coefficients next to Table 3" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the
  clash it avoids. Evidence: eight new rows at the end of the table "Part XIV: learning (Chapters 50–54)". The
  section "New symbols" below lists them.
- [x] `git status --short` shows only `src/lib/finance/expectations.ts`, its test, `src/lib/stats/ols.ts`, its
  test, `docs/STYLE_GUIDE.md` and this file. Evidence: `git diff --name-only origin/main...HEAD` lists exactly
  these six files, and `git status --short` is empty after the commit.

## Summary

### What

`src/lib/stats/ols.ts` gains `errors: 'cluster'` with `clusters`: one or two arrays of labels, one per observation.
One dimension gives $\sum_g S_gS_g'$ sandwiched by $(X'X)^{-1}$, with $S_g$ the sum of the scores in cluster $g$.
Two dimensions give $V_1 + V_2 - V_{12}$ (Cameron, Gelbach and Miller), where $V_{12}$ clusters on the cells that
share both labels. Each term takes its own small-sample factor $G/(G-1)\cdot(T-1)/(T-K)$, Stata's convention, as
the doc comment states. A negative two-way variance gives a NaN standard error, as Hansen–Hodrick already does.
The other estimators are untouched.

`src/lib/finance/expectations.ts` adds:

- `experienceWeights(age, lambda)`: eq. (1) of Malmendier and Nagel, $((\text{age} - k)/\text{age})^\lambda$,
  normalised over lags $1, \dots, \text{age} - 1$. The doc comment reports the curriculum's
  $w_t(k) \propto (t - k)^\lambda$. It matches the paper only if $t$ is the age, because $1/\text{age}^\lambda$
  cancels when the weights are normalised.
- `annualRealReturns(shiller)`: January-to-January real total returns,
  $(P_{\text{Jan},y+1} + \sum_m D_m/12)/P_{\text{Jan},y} \cdot \text{CPI}_{\text{Jan},y}/\text{CPI}_{\text{Jan},y+1} - 1$.
  This is the timing of Shiller's annual data, which price each year in January and add the year's dividends.
  Malmendier and Nagel take their annual returns from those data (pdf p. 9). Eq. (1) dates a return by the
  calendar year in which it is earned.
- `experiencedReturn(returns, birthYear, year, lambda)` and `cohortExperience(returns, year, birthYears, lambda)`.
- `quarterlyActuals(treasury, variable)`: the mean of the three monthly `TB3MS` or `GS10` values of each quarter,
  as `docs/DATA.md` prescribes.
- `cgRegression(panel, variable, h, level, sample)`: the error-on-revision regression on the SPF. At the consensus
  level, it follows Bordalo et al. (pdf p. 10): the mean forecast and error over every forecaster with a forecast in
  $t$, and the mean revision over those with forecasts in both $t$ and $t-1$. The errors are Newey–West with
  $L = \max(h, \lfloor 4(T/100)^{2/9}\rfloor)$ lags. At the individual level, it pools forecaster-quarters, eq. (2),
  with errors clustered by forecaster ID and survey quarter. The samples are `'bordalo'` (survey quarters to
  2014:Q4) and `'full'`.
- `diagnosticForecasters(seed, params, quarters, forecasters, h = 3)`: an AR(1) state, private signals, and one
  `kalmanLocalLevel` per forecaster, started at `steadyStateVariance` so that the gain is the steady-state
  $\mathcal{K}$. The diagnostic nowcast is eq. (8). The function returns each forecaster's and the consensus
  forecasts, revisions and errors at horizon $h$.
- `cgCoefficients(params, h, forecasters = Infinity)`: Proposition 2 in the closed form of its proof (Appendix A,
  pdf pp. 49–50) for the consensus, and eq. (11) for the individual coefficient.
- `diagnosticPresets`: Table 8's θ and σ_ε/σ_u with our AR(1) fits (below).

The code reuses `ols` and its Newey–West code, `kalmanLocalLevel`, `steadyStateVariance`, `normalRng`, `cdf`,
`getColumn` and the SPF types. `shillerValuation` is not reused. It returns log dividend–price and earnings–price
ratios without the CPI, and it lives in `src/components/`, which a library must not import.

### CG coefficients next to Table 3

We use horizon $h = 3$ and Bordalo et al.'s window, survey quarters to 2014:Q4. Their Table 3 values are on pdf
p. 15, columns (1)–(6): consensus and individual without fixed effects.

| Series | Level | Ours: $b$ (s.e., $p$) | **Theirs**, Table 3: $\beta_1$ / $\beta_1^p$ (s.e., $p$) | Our $N$ |
|---|---|---|---|---|
| 3-month rate (TBILL) | consensus | 0.711 (0.193, 0.000) | **0.71 (0.26, 0.01)** | 106 quarters, 4 lags |
| 3-month rate (TBILL) | individual | 0.250 (0.105, 0.017) | **0.24 (0.09, 0.01)** | 2,932; 184 forecasters × 106 quarters |
| 10-year rate (TBOND) | consensus | −0.035 (0.190, 0.853) | **−0.01 (0.28, 0.97)** | 88 quarters, 3 lags |
| 10-year rate (TBOND) | individual | −0.193 (0.100, 0.054) | **−0.18 (0.10, 0.06)** | 2,542; 134 forecasters × 88 quarters |

On the full committed sample (survey quarters to 2025:Q4), the 3-month rate gives a consensus slope of 0.924
(s.e. 0.223) and an individual slope of 0.399 (0.108). The 10-year rate gives 0.153 (0.145) and −0.089 (0.084).

The point estimates are close. They and the standard errors may still differ, for these reasons:

- **Sample.** `fred-treasury-monthly` has no rows from 1987-01 to 1993-09, so quarters whose target falls there
  have no actual. In the Bordalo window this drops 27 of 133 consensus quarters for the 3-month rate (1986:Q2 to
  1992:Q4 as survey quarters) and 3 for the 10-year rate (1992:Q2 to 1992:Q4). Their sample keeps those quarters.
  Our SPF file was also retrieved in 2026, and the Bank may have revised IDs or cells since their download.
- **Actuals.** We average the three monthly FRED means of each quarter (`docs/DATA.md`). They use FRED data without
  saying how they average daily rates (pdf p. 10). The SPF forecasts the quarterly average of daily rates, so a mean
  of monthly means weights days unequally.
- **Consensus construction.** We follow their description (pdf p. 10, footnote 5): the forecast and the error
  average all forecasters in $t$, and the revision averages only those present in both $t$ and $t-1$. Their
  footnote says results are robust to using only forecasters with both, so small differences can come from
  that choice.
- **Standard errors.** Their consensus errors use Newey and West's (1994) automatic bandwidth. Ours use a stated
  rule (4 and 3 lags here). Their Appendix C Table C.1 reports lags 0 to 8 and finds similar results. Our
  $p$-values are two-sided normal; they do not say which distribution theirs use. Our clustered errors take
  Stata's small-sample factor, which they do not state.

### Model presets and the closed form

`diagnosticPresets` takes θ and σ_ε/σ_u from Table 8 (pdf p. 38): θ = 0.18 and σ_ε/σ_u = 1.11 for the 3-month
rate, and θ = 0.59 and σ_ε/σ_u = 2.91 for the 10-year rate. The AR(1) fits of `quarterlyActuals` use OLS with an
intercept, over Table 1's survey quarters, on adjacent-quarter pairs only:

| Series | Window | $\phi$ | $\sigma_u$ (pp a quarter) | Pairs | Table 6 (pdf p. 33) |
|---|---|---|---|---|---|
| 3-month rate | 1981:Q3–2014:Q4 | 0.9361 | 0.6032 | 105 | AR(2) preferred (ΔBIC −8.62) |
| 10-year rate | 1992:Q1–2014:Q4 | 0.9777 | 0.3862 | 84 | AR(1) preferred (ΔBIC +0.25) |

Table 8 estimates the 3-month rate with the AR(2) model, so its θ = 0.18 is applied here to an AR(1) that the
paper does not use. The AR(2) version is out of scope.

At these presets, the continuum closed form gives a consensus $b$ of 0.516 and an individual $b^p$ of −0.149 for
the 3-month rate. For the 10-year rate it gives 1.530 and −0.328. The individual values match the sign of Table 3
for the 10-year rate but not for the 3-month rate, where Table 3 shows +0.24. A chapter that shows these presets
next to the data should say so.

### Deviations from the spec

- `cgCoefficients` has a third, optional argument `forecasters` (default `Infinity`, Proposition 2 itself). With a
  finite panel, the mean noise $\bar\varepsilon_t$, of variance $\sigma_\varepsilon^2/I$, does not average away.
  It lowers the consensus slope, for example from 1.530 to 0.860 at the 10-year preset with 20 forecasters. The
  spec's test compares the simulation with `cgCoefficients` within three simulation standard errors, so it needs
  the value for the simulated panel. The doc comment derives it with the algebra of Corollary 1 (eqs. A.1–A.2,
  pdf p. 50), with $K_2 = \mathcal{K}$ and $\sigma_v^2 = \sigma_\varepsilon^2/I$. Two tests check it: with one
  forecaster it equals the individual coefficient, and with $10^9$ forecasters it equals eq. (10).
- `diagnosticForecasters` takes the horizon as an optional fifth argument, `h = 3`. `cgRegression` takes the
  sample as an optional fifth argument, `sample = 'full'`.
- The simulation drops a burn-in of $n$ quarters, with $((1 - \mathcal{K})|\phi|)^n \le 10^{-9}$, because the start
  is not the joint steady state. Burn-in shocks come from a second stream, so one seed keeps the same shocks in
  the kept quarters for every parameter value.
- `annualRealReturns` starts in 1881, not 1871. The `shiller-monthly` extract keeps only complete rows, and the
  CAPE needs ten years of earnings. Every cohort in the tests (born 1930 or later) is covered.

### Pinned experienced returns

With λ = 1.466 (Malmendier and Nagel, pdf p. 20), the experienced annual real S&P returns in 2008 are 7.715% for
the cohort born in 1930, 7.502% for 1950 and 7.196% for 1980.

### New symbols

These are the rows added to the Part XIV table of `docs/STYLE_GUIDE.md`, each with the paper's symbol and the
clash it avoids:

| Ours | Paper or curriculum | Clash avoided |
|---|---|---|
| $\lambda_{\text{MN}}$ | Malmendier and Nagel's $\lambda$ | $\lambda$ is a risk premium |
| $\omega_{it}(k)$, $\text{age}_{it}$ | $w_{it}(k, \lambda)$; curriculum $w_t(k)$ | $w$ is a portfolio weight; the argument $(k)$ separates it from $\omega_j$ (Chapter 48) and the share $\omega$ (Chapter 14) |
| $\bar R^\omega_{it}$ | $A_{it}(\lambda)$ | $A_n$ is a bond-price intercept |
| $y_t$; $\hat y_{t+h\mid t}$, $\hat y^i_{t+h\mid t}$ | Bordalo et al.'s $x_t$, $x_{t+h\mid t}$; curriculum $F_t x_{t+h}$ | $x_t$ is a predictor and $F_t$ the forward price of Part III |
| $\mathit{FR}_{t,h}$, $\mathit{FR}^i_{t,h}$ | $FR_{t,h}$ | In italic letters, so it never reads as a forward price $F$ times a return $R$ |
| $a^p$, $b^p$; $e_{t,t+h}$ (with $a$, $b$ of the row added by TASK-185) | $\beta_0$, $\beta_1$, $\beta_1^p$, $\epsilon_{t,t+h}$; curriculum $a$, $b$, $e$ | $\beta$ is only an exposure; $e_{t,t+h}$ carries both dates, so it never reads as the residual vector $e$ |
| $\theta_{\text{DE}}$ | $\theta$ | $\theta$ is the GMM parameter vector |
| $\phi$, $u_t$, $\sigma_u$; $\tilde y^i_t$, $\varepsilon^i_t$, $\sigma_\varepsilon$ | $\rho$, $u_t$, $\sigma_u$; $s^i_t$, $\epsilon^i_t$, $\sigma_\epsilon$; $\Sigma$ for $\bar V$ | $\rho$ is the Campbell–Shiller constant; $s$ is a state of the world; $\Sigma$ is the return covariance; $\sigma$ alone is a return volatility |

The existing hidden-mean row now says that Chapter 54 calls its state $y_t$. Every row from TASK-184 and TASK-185 is kept. TASK-185 added a row for the intercept $a$ and slope $b$ of Chapter 51's predictive regression; the CG regression uses the same $a$ and $b$, so its row names only $a^p$, $b^p$ and $e_{t,t+h}$. TASK-185's $k$ is an investment horizon in months; Malmendier and Nagel's lag $k$ counts years back and always appears inside $\omega_{it}(k)$.

### Where the jobs ran

Everything ran on the MacBook: `npm ci`, `npm test` (78 s for the whole suite; the new tests take about 3 s,
mostly the seeded simulations), `npm run build`, and the probes that produced the pinned values. Nothing reads
CRSP, option or tick data, and nothing went to the cluster or the CEMFI PC. No page changed, so no screenshots
were needed.

### Verified revision

`npm test` and `npm run build` pass after merging `origin/main` (`a6e5277`, with TASK-185) into the branch. This file is
committed after it.

### Proposed follow-ups

- Fill the 1987-01 to 1993-09 gap of `TB3MS` and `GS10` in the actuals. The extract drops those rows only because
  FRED has no `GS20` then. A separate monthly series of `TB3MS` and `GS10`, or keeping rows whose `GS20` is null,
  would restore 27 quarters of the 3-month CG sample.
- The AR(2) version of the diagnostic filter, for the 3-month rate (Table 6 and Table 8).
