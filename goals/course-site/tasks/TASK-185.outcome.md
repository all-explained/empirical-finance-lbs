# TASK-185 outcome: portfolio choice under the predictive distribution, estimation risk and a real-time Bayesian investor

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/bayesPortfolio.test.ts` has 30 tests covering all 9 exported functions
  (`monthlyMarket`, `iidPredictive`, `horizonPredictive`, `myopicWeight`, `powerUtilityWeight`,
  `estimationRiskWeights`, `bayesianPredictiveRegression`, `realTimeInvestors`, `seededSampleLength`) and the three
  exported constants through them. Each test states its reference value: hand computations from the source rows,
  seeded Monte Carlo within three standard errors, closed forms, a Riemann-sum argmax, `expandingForecasts`, and
  pinned values on the committed data. `npm test`: 108 files, 1312 tests passed, `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports 0 errors and 0 warnings over 304 files, and the build completes. Its one hint, an unused `Matrix` import in `src/lib/finance/news.ts`, predates this task.
- [x] The outcome sets our CE yields at $\gamma = 4$ and one month next to JKP's Table 1 (pdf p. 23), marked as
  theirs, and says why they may differ. Evidence: the section "CE yields next to JKP's Table 1" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the
  clash it avoids. Evidence: eight rows after the $t_\nu$ row of the Part XIV table; the section "New symbols"
  below.
- [x] `git status --short` shows only `src/lib/finance/bayesPortfolio.ts`, its test, `docs/STYLE_GUIDE.md` and this
  file (before the commit; clean after it).

## CE yields next to JKP's Table 1

$\gamma = 4$, one-month horizon, monthly rebalancing, weights capped at $-2$ and $+3$, predictor `dp` (the log
dividend yield). CE yields in % a year; Sharpe ratios monthly. The JKP columns are **theirs**, copied from Table 1
of Johannes, Korteweg & Polson (working paper of 10 January 2012, pdf p. 23, dividend-yield data, column "1m",
$\gamma = 4$). "Ours, power" uses their definition, the riskless return with the same realised power utility;
"ours, m–v" is the mean–variance yield built on `certaintyEquivalentGain`.

| Investor | JKP CE (theirs) | Ours, power, 1930–2007 | Ours, m–v, 1930–2007 | Ours, power, 1930–2025 | JKP Sharpe (theirs) | Our Sharpe, 1930–2007 | Our Sharpe, 1930–2025 |
|---|---|---|---|---|---|---|---|
| CV (Bayesian, with predictability) | −7.04 | 3.27 | 3.53 | 3.41 | 0.025 | 0.040 | 0.058 |
| CV-OLS (plug-in OLS) | −8.60 | 1.18 | 2.69 | 1.71 | 0.005 | 0.029 | 0.045 |
| CV-CM (Bayesian, no predictability) | 4.77 | 4.98 | 5.03 | 5.09 | 0.089 | 0.097 | 0.119 |

The full-precision values are pinned in the tests (m–v 1930–2025: 3.62, 2.95, 5.13).

The ranking is JKP's: the investor without predictability beats both predictability investors, and the Bayesian
CV investor beats the plug-in CV-OLS investor, because the predictive t is wider than the plug-in normal. The
benchmark CV-CM row is close to theirs (4.98% against 4.77%, Sharpe 0.097 against 0.089). The two predictability
rows are far less bad than theirs. Our weights never reach the caps (CV-OLS weights range from −1.31 to 1.84), while
JKP say the OLS weights hit them (pdf p. 11). Reasons they may differ:

1. **The dividend yield.** Ours is `dp` = log D12 − log Index of `goyal-welch-monthly`: S&P 500 dividends over the
   S&P 500 index. JKP use twelve months of CRSP dividends on the NYSE–AMEX–NASDAQ index (pdf p. 12). The posterior
   slope on our `dp` is small: 0.0061 at the end of 2007, with a 99% interval of −0.0041 to 0.0162 (0.0032, −0.0049
   to 0.0114 at the end of 2025). A weaker and smoother slope gives forecasts, and so weights, that move less, and
   the predictability investors lose less.
2. **The market return.** Ours is the CRSP value-weighted S&P 500 return (`CRSP_SPvw`) minus the T-bill return
   (`Rfree`); JKP use the CRSP NYSE–AMEX–NASDAQ index and the Ibbotson T-bill (eq. 14). The test against
   `ff3-monthly` (whose Mkt-RF + RF is that CRSP index) shows a correlation of 0.9916 over 1927–2007 and mean log
   excess returns of 0.4995% and 0.4944% a month, so this matters less than the predictor.
3. **The sample.** Same windows (training 1927–1929, forecasts 1930–2007), but a later data vintage: CRSP and
   Goyal's file have been revised since 2012.
4. **The prior.** We use the training prior JKP describe (the flat prior updated on 1927–1929, pdf p. 13). Their
   exact conjugate prior is in an online appendix we do not have, so its widening is unknown.
5. **The models left out.** The SV, SV-CM, SV-DC and CV-DC models (particle filters) and CV-rolling OLS are not
   built. They do not enter the three rows above, but Table 1's comparisons with them cannot be reproduced.
6. **The integral and the CE.** We take the expectation by 20-node Gauss–Hermite quadrature and require positive
   wealth at every node; JKP average over simulation draws. Their annualisation of the CE yield is not stated; we
   multiply the monthly yield by 12.

## New symbols

All rows are in the Part XIV table of `docs/STYLE_GUIDE.md` §3.

| Symbol | JKP's symbol | Clash it avoids |
|---|---|---|
| $w_t$, the weight on the market, capped at $-2 \le w_t \le 3$ | $\omega$ | $\omega$ is the asset-wealth share of Chapter 14 and a rotation angle in Chapter 6; §3's weight is $w$ |
| $a$, $b$; $\boldsymbol b = (a, b)'$ | $\alpha$, $\beta$ | $\alpha$ is a pricing error and $\beta$ an exposure; Part III writes the predictive regression with $a$, $b$ |
| $k$, the horizon; $r^e_{t \to t+k}$ | $T$ | $T$ is the sample size in §3; $k$ is the horizon of $R_{t \to t+k}$ |
| $(\boldsymbol b, \sigma^2)$, the parameters written out | $\theta$ | $\theta$ is the GMM parameter vector (Part VI) and the cointegrating weight (Chapter 14) |
| $W_{t+k}$, terminal wealth per dollar | $W_{t+T}$ | Always dated, so not the GMM weighting matrix $W$; total wealth $W_t$ is Chapter 14 only |
| $U(W)$, power utility | $U$ | Always written with its argument, so not the value $U_t$ of Chapter 48; $\bar u$ stays Chapter 13's mean–variance utility |
| $\gamma$, relative risk aversion | $\gamma$ | None: the same $\gamma$ as §3 |
| $\mathit{CE}$, the certainty-equivalent yield | CE | Italic like $\mathit{CSED}$, so not a product; not $K$, the log certainty equivalent of Chapter 48. The gross return is $1 + R_{t+1}$, not $G$ (Chapters 28 and 49) |

## Summary

### What

`src/lib/finance/bayesPortfolio.ts`, monthly log excess returns throughout:

- `monthlyMarket`: the one conversion of `goyal-welch-monthly`. It reuses `goyalWelchPredictors` for
  $r_t = \log(1 + \texttt{CRSP\_SPvw}_t) - \log(1 + \texttt{Rfree}_t)$ (eq. 14) and `dp`, and adds
  $r^f_t = \log(1 + \texttt{Rfree}_t)$.
- `iidPredictive`: the conjugate regression on a constant and its predictive $t_{\nu_T}(\boldsymbol b_T,
  s_T^2(1 + V_T))$, with the Bayesian and plug-in beliefs. The variance exceeds the plug-in $s_T^2$ by
  $(1 + V_T)\nu_T/(\nu_T - 2)$.
- `horizonPredictive`: the $k$-month sum is $t_{\nu_T}(k\boldsymbol b_T, s_T^2k(1 + kV_T))$, derived in the doc comment.
  The variance per month rises linearly in $k$; the plug-in $N(k\boldsymbol b_T, ks_T^2)$ keeps $s_T^2$.
- `myopicWeight`: $\mathbb{E}[R^e]/(\gamma\operatorname{Var}(R^e))$ through `meanVarianceWeight`, with JKP's caps.
- `powerUtilityWeight`: the argmax of expected power utility (log at $\gamma = 1$) of buy-and-hold wealth over $k$
  months, eqs. (8)–(11). The expectation uses Gauss–Hermite quadrature after the probability integral transform
  of the t (`gaussHermite`, `studentTQuantile`, `cdf`). The first-order condition is solved by `bisection`, inside
  the caps and the range where wealth stays positive at every node.
- `estimationRiskWeights`: the Bayesian and plug-in weights on a grid of horizons and sample lengths (the last
  $T$ months), for the `ParameterUncertainty` widget.
- `bayesianPredictiveRegression`: JKP's CV model in real time. It trains on 1927–1929 (`JKP_TRAINING`, 36 returns),
  updates with `sequentialConjugateRegression` and records the predictive t (`predictiveDistribution`). It also
  gives the CV-OLS forecast (`expandingForecasts`) and the CV-CM belief, plus the slope posterior with its central
  99% interval (`coefficientMarginal`, `studentTQuantile`). Its `dates`, `actual`, `forecast`, `benchmark` and
  `variance` have the shape of `Run` in `oosSample.ts`. A test runs `race(run, 1930, 'monthly')`: $R^2_{OS} =
  -2.42\%$ against the historical mean.
- `realTimeInvestors`: monthly weights, portfolio excess returns, both CE yields and Sharpe ratios of the three
  investors on `INVESTOR_SAMPLES.jkp` (1930–2007) or `.full` (1930–2025). The mean–variance yield reuses
  `certaintyEquivalentGain`.
- `seededSampleLength`: a seeded i.i.d. world with a known mean, and the Bayesian and plug-in weights after
  12, …, T months.

### Deviations from the spec

1. `powerUtilityWeight` takes a `ReturnBelief` (mean, scale, degrees and the mean's variance factor $V$), not a
   distribution: a $k$-month distribution cannot be built from a one-month t alone, because the unknown mean is
   common to all months. A plug-in belief has $V = 0$ and infinite degrees.
2. The long-horizon investor buys and holds; JKP rebalance once a year (pdf p. 11). Learning between the
   rebalancing dates would need dynamic programming. Chapter 51's real-time race is at one month, as in the CE
   table above.
3. `realTimeInvestors` reports two CE yields. The spec asks to reuse `certaintyEquivalentGain`, which gives
   mean–variance utility. JKP's Table 1 uses power utility. `ceYield` reuses `certaintyEquivalentGain`: the weights
   are passed as forecasts, with variance $1/\gamma$ and a zero benchmark. `powerCeYield` is JKP's definition.
4. Under the exact normal or t, any weight outside $[0, 1]$ risks negative wealth and so $\mathbb{E}[U] = -\infty$.
   The quadrature rule, like JKP's simulation draws, only needs positive wealth at its nodes (about ±7.6 standard
   deviations for a normal). The doc comment states this limit.
5. `monthlyMarket` is exported, as the one helper that converts the source; the spec asks for one helper.
6. The slope's 99% interval is central (0.5% to 99.5%); JKP's Figure 2 draws the 1%–99% band. The slope posterior
   on a date includes that month's return.

### Where jobs ran

Everything ran on the MacBook: unit tests on seeded simulations and on the committed `goyal-welch-monthly` and
`ff3-monthly` (the new test file takes about 3 s), `npm ci`, `npm test` and `npm run build`. Nothing read CRSP,
option or tick data, and nothing went to the cluster or the CEMFI PC.

### Verified revision

`b5f2972` (code, tests and style guide; this outcome commit changes only this file). Verify ran on it: `npm ci`, `npm test` (108 files, 1312 tests passed), `npm run build` (exit 0) and `git status --short` (only the four task files before the commit).

### Proposed follow-ups

- Chapter 51 and its widgets (`ParameterUncertainty`, the Bayesian racer in `OOSRace`) on top of this library.
- If the chapter wants JKP's long horizons, an annually rebalanced investor with learning between dates.
