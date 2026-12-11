# TASK-184 outcome: normal–normal updating, conjugate Bayesian regression, the Student t and the Kalman filter

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/math/distributions.test.ts` adds 7 tests for `studentTPdf`, `studentTCdf` and
  `studentTQuantile`. `src/lib/stats/bayes.test.ts` has 25 tests covering all 14 exported functions of `bayes.ts`
  (`normalNormalUpdate`, `normalNormalPath`, `conjugateRegression`, `sequentialConjugateRegression`,
  `coefficientMarginal`, `varianceMarginal`, `predictiveDistribution`, `trainingPrior`, `normalRegressionPosterior`,
  `kalmanLocalLevel`, `steadyStateVariance`, `steadyStateGain`, `exponentialWeights`, `simulateDriftingMean`). Each
  test states its reference value. `npm test`: 106 files, 1271 tests passed, `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports 0 errors and 0 warnings, and the build completes.
- [x] The outcome lists the tabled t values used and the pinned posterior of the market excess return, with the
  prior. Evidence: the sections "Tabled t values" and "Pinned posterior of the market excess return" below.
- [x] `docs/STYLE_GUIDE.md` §3 has the new Part XIV table, with a row for each new symbol. Evidence: the table
  "Part XIV: learning (Chapters 50–54)" after the Part XIII table. The section "New symbols" below lists each
  symbol with the clash it avoids.
- [x] `git status --short` shows only `src/lib/stats/bayes.ts`, its test, `src/lib/math/distributions.ts`, its
  test, `docs/STYLE_GUIDE.md` and this file.

## Summary

### What

`src/lib/math/distributions.ts` adds the Student t with location and scale: `studentTPdf`, `studentTCdf` (through
`regularizedBeta`, with the lower tail computed directly so far tails keep their digits) and `studentTQuantile`
(bisection from `rootFind.ts` on a doubling bracket, with a relative tolerance).

`src/lib/stats/bayes.ts` adds the following, all in monthly decimal units:

- `normalNormalUpdate` and `normalNormalPath`: the posterior of a mean return with known $\sigma$, in one batch and
  after each month, with the 95% interval and the weight on the prior.
- `conjugateRegression` and `sequentialConjugateRegression`: the normal–inverse-gamma posterior of a regression, in
  one batch and by the recursive one-step forecast-error update. The doc comment derives the algebra.
- `coefficientMarginal` (multivariate t), `varianceMarginal` (inverse gamma with its mean and variance) and
  `predictiveDistribution` (Student t location, scale and degrees of freedom).
- `trainingPrior`: the exact posterior of the flat prior $p(\boldsymbol b, \sigma^2) \propto 1/\sigma^2$ on a
  training sample, with a factor `widen` that divides the coefficient precision.
- `normalRegressionPosterior`: the known-variance case. Its doc comment states that prior mean zero and precision
  $\kappa I$ give ridge with penalty $\kappa\sigma^2$.
- `kalmanLocalLevel`, `steadyStateVariance` (eq. (9) of Bordalo et al., in a cancellation-free form),
  `steadyStateGain`, `exponentialWeights` and `simulateDriftingMean`, for a random-walk or AR(1) hidden mean.

The code reuses `logGamma`, `regularizedBeta`, `bisection`, `solve`, `inverse`, `matMul`, `transpose`, `ols`,
`invCdf` and `normalRng`. The tests also use `normalExpectation`, `symmetricPower`, `sampleAutocorrelation`,
`fitAR1`, `arithmeticMean`, `sampleVariance` and `loadSeries`.

### Tabled t values

All are checked to 1e-8 or better.

| Value | Reference |
|---|---|
| $t_{0.975}$, $\nu = 1$ | $\tan(0.475\pi) = 12.706204736174696$ (closed form) |
| $t_{0.975}$, $\nu = 2$ | $0.95/\sqrt{2 \cdot 0.975 \cdot 0.025} = 4.302652729749462$ (closed form) |
| $t_{0.975}$, $\nu = 5$ | 2.570581835636314 (scipy 1.13.1; table 2.571) |
| $t_{0.975}$, $\nu = 30$ | 2.0422724563012373 (scipy; table 2.042) |
| $t_{0.995}$, $\nu = 10$ | 3.16927267261695 (scipy; table 3.169) |
| $t_{0.05}$, $\nu = 4$ | −2.13184678632665 (scipy; table −2.132) |
| $t_{10^{-10}}$, $\nu = 3$ | −2225.769284683084 (scipy), to relative 1e-10 |
| CDF at $0, \pm1, \pm2$, $\nu = 1$ | $\tfrac12 + \arctan(x)/\pi$ (closed form): 0.1476, 0.25, 0.5, 0.75, 0.8524 |
| CDF at $-2, -1, 0, 1, 2$, $\nu = 3$ | 0.069663, 0.195501, 0.5, 0.804499, 0.930337 (scipy) |
| CDF at $-2, -1, 0, 1, 2$, $\nu = 5$ | 0.050970, 0.181609, 0.5, 0.818391, 0.949030 (scipy) |
| CDF at $-2, -1, 0, 1, 2$, $\nu = 30$ | 0.027313, 0.162654, 0.5, 0.837346, 0.972687 (scipy) |

The tests hold the full scipy digits. The pdf integrates to one to 1e-8 by 40-node Gauss–Hermite quadrature, after
the substitution $x = z(1 + (z^2 + 1)/(4\nu))$ from Fisher's expansion. Without it, the t tails make the
integrand grow like $e^{z^2/2}$ and the rule breaks down.

### Pinned posterior of the market excess return

`ff3-monthly`, Mkt-RF, 1926-07 to 2026-08: 1,202 months, mean 0.6956% a month. Prior
$\mu \sim N(0.5\%, (0.5\%)^2)$ a month, that is 6% a year with a standard deviation of 6% a year. $\sigma$ is fixed
at the sample standard deviation, 5.3016% a month. The test slices the series at 2026-08, so a later data refresh
that only adds months leaves the pin intact.

| | Monthly | Annualised (×12) |
|---|---|---|
| Posterior mean $\hat\mu_T$ | 0.6789% | 8.15% |
| 95% interval | 0.3923% to 0.9655% | 4.71% to 11.59% |
| Posterior standard deviation $\tau_T$ | 0.1462% | — |
| Weight on the prior mean | 8.55% | — |

### New symbols

| Symbol | Clash it avoids |
|---|---|
| $\mu_0$, $\tau_0$ | The curriculum's symbols. $\tau$ always carries a subscript, so it is not the life $\tau$ of an option (Chapter 15) or the end date of $\mathit{CSED}_\tau$ (Chapter 13). |
| $\hat\mu_T$, $\tau_T$ | The hat keeps the posterior mean apart from $\mu_t$, the drifting mean at date $t$. |
| $\mu_t$, $\bar\mu$, $\phi$; $u_t$, $\sigma_u$ | Bordalo et al.'s $x_t$ is a predictor and their $\rho$ the Campbell–Shiller constant; $\phi$ is §3's AR(1) persistence, and $u_t$ is §3's shock of a second equation. |
| $\hat\mu_{t\mid t-1}$, $V_{t\mid t-1}$; $\hat\mu_{t\mid t}$, $V_{t\mid t}$ | The curriculum's $P_{t\mid t-1}$ reads as a price, and $\Sigma$ is the covariance of returns. |
| $\mathcal{K}_t$, $\mathcal{K}$ | The curriculum's $K_t$: $K$ is the number of factors and the strike of Chapter 15. |
| $\bar V$ | Bordalo et al.'s steady-state $\Sigma$, the covariance of returns here. |
| $\boldsymbol{b}$, $\boldsymbol{b}_0$, $\boldsymbol{b}_T$; $V_0$, $V_T$ | Bold, so not a single slope $b$ or an SDF loading $b$; $\beta$ stays an exposure. |
| $\nu_0$, $\nu_T$; $s_0^2$, $s_T^2$ | $\nu$ never carries 1 or 2, the shrinkage penalties $\nu_1$, $\nu_2$ of Chapter 30; $s^2$ is always squared and subscripted, so not a share or a state $s$. |
| $t_\nu(\cdot, \cdot)$; $\mathrm{IG}(\cdot, \cdot)$ | Always with $\nu$ and its arguments, so $t$ is not a date or a $t$-statistic. |

### Deviations

- `exponentialWeights(gain, n, persistence = 1)` takes an optional persistence, so the same weights serve the AR(1)
  case of Chapter 54. With the default it is the spec's `exponentialWeights(gain, n)`. The $n$ weights sum to
  $1 - (1 - \mathcal{K})^n$: the remaining $(1 - \mathcal{K})^n$ falls on the estimate $n$ months back, so they
  sum to one as $n$ grows. The test checks both and also rebuilds the steady-state filter from the weights.
- `steadyStateVariance` returns the steady-state prior variance $\bar V$ (Bordalo et al.'s $\Sigma$). The posterior
  variance is $\mathcal{K}\sigma^2$, which the doc comment and the style guide state.
- The test of serially uncorrelated filter errors uses the one-step forecast errors $r_t - \hat\mu_{t\mid t-1}$
  on 3,000 seeded months, with the band $|\hat\rho_\ell| < 3/\sqrt{n}$ for lags 1 to 5.
- `sequentialConjugateRegression` needs a proper prior (positive-definite precision). `trainingPrior` supplies one.

### Where jobs ran

All jobs ran on the MacBook (small work: unit tests on made-up and seeded data, and the committed `ff3-monthly`).
Nothing read CRSP, option or tick data, and nothing went to the cluster or the CEMFI PC.

### Verified revision

`npm ci`, `npm test` and `npm run build` exit 0 on the branch head of this PR.

### Proposed follow-ups

None.
