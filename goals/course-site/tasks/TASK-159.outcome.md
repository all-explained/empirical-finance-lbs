# TASK-159 outcome: Gaussian affine term structure library

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check.
  Evidence: `src/lib/finance/affine.test.ts` (13 tests) checks each export against a reference:
  `affineLoadings`, `affineYields`, `riskNeutralYields` and `termPremium` against the closed form of a Gaussian
  AR(1) short rate (derived in the test) to 1e-12; with $\Lambda_0 = \Lambda_1 = 0$ and $\Sigma_v = 0$ every yield
  equals the average expected short rate and $\mathit{tp}^{(n)}_t = 0$; `riskNeutralYields` against the average of
  `forecastVAR1` short-rate forecasts less the Jensen term, to 1e-12; `modelFromShockPrices` (the curriculum's form)
  against the curriculum's recursion run in the test, to 1e-12, and the SDF identity; `expectedExcessReturn`
  against $\mathbb{E}_t p^{(n-1)}_{t+1} - p^{(n)}_t - y^{(1)}_t$ from the loadings, to 1e-12; `invertState`
  recovers a simulated date's state from principal-component weights to 1e-10, its condition number matches the
  2 × 2 closed form, and it returns null for singular weights; `simulateAffine` is reproducible from its seed,
  follows the `forecastVAR1` path when $\Sigma_v = 0$, and draws its measurement error from `normalRng(seed + 1)`;
  `oneFactorModel` and `twoFactorModel` map their parameters to hand-computed $\mu_x$, $\Phi$, $\Sigma_v$,
  $\Lambda_0$, $\Lambda_1$, and their defaults' average curves sit within 10 basis points of the GSW mean at 1, 5
  and 10 years. `npm test`: 90 files, 1041 tests; `tests/notation.test.ts` (the KaTeX macro check) passes.
- [x] `npm run build` passes (`astro check` reports 0 errors).
  Evidence: `astro check` reports 0 errors, 0 warnings and 1 hint; the build writes 41 pages.
- [x] The outcome states the derivation that maps the paper's prices of risk to the curriculum's, and the gap of
  the default parameters' average curve to the GSW mean at 1, 5 and 10 years.
  Evidence: sections "Prices of risk: paper and curriculum" and "Default parameters and the GSW fit" below.
- [x] `docs/STYLE_GUIDE.md` §3 "Bonds and the term structure" has a row for each new symbol, and the outcome lists
  each with the clash it avoids.
  Evidence: nine rows added at the end of the table; listed in "New symbols" below.
- [x] `git status --short` shows only `src/lib/finance/affine.ts`, its test, `docs/STYLE_GUIDE.md` and this task's
  outcome file.
  Evidence: before the commit, `git status --short` listed `M docs/STYLE_GUIDE.md`,
  `?? goals/course-site/tasks/TASK-159.outcome.md`, `?? src/lib/finance/affine.test.ts` and
  `?? src/lib/finance/affine.ts`, and nothing else.

## Prices of risk: paper and curriculum

Adrian, Crump & Moench (2013, JFE 110(1); Staff Report 340, pdf pp. 6–7 and 11) write
$x_{t+1} = \mu_x + \Phi x_t + v_{t+1}$ with $v_{t+1} \sim N(0, \Sigma_v)$, the SDF
$m_{t+1} = -y^{(1)}_t - \tfrac12(\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}(\Lambda_0 + \Lambda_1x_t) - (\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}v_{t+1}$
(their eqs. 4–5), and recursions with $\mu_x - \Lambda_0$, $\Phi - \Lambda_1$ and $\tfrac12 B_n'\Sigma_v B_n$.
The curriculum writes the shock as $\Sigma_v^{1/2}\varepsilon_{t+1}$, with $\varepsilon_{t+1} \sim N(0, I)$ and its
$\Sigma$ an invertible root, $\Sigma_v^{1/2}\Sigma_v^{1/2\prime} = \Sigma_v$; its prices
$\lambda_t = \lambda_0 + \lambda_1x_t$ are per unit of $\varepsilon$, and its recursions use
$\mu_x - \Sigma_v^{1/2}\lambda_0$, $\Phi - \Sigma_v^{1/2}\lambda_1$ and $\tfrac12 B_n'\Sigma_v^{1/2}\Sigma_v^{1/2\prime}B_n$.
Set $v_{t+1} = \Sigma_v^{1/2}\varepsilon_{t+1}$ and $\Lambda_i = \Sigma_v^{1/2}\lambda_i$, so
$\Lambda_0 + \Lambda_1x_t = \Sigma_v^{1/2}\lambda_t$. Then

1. the recursions agree term by term, because $\Sigma_v^{1/2}\Sigma_v^{1/2\prime} = \Sigma_v$;
2. the SDFs agree: $\Sigma_v^{-1} = (\Sigma_v^{1/2\prime})^{-1}(\Sigma_v^{1/2})^{-1}$ gives
   $(\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}v_{t+1} = \lambda_t'\Sigma_v^{1/2\prime}\Sigma_v^{-1}\Sigma_v^{1/2}\varepsilon_{t+1} = \lambda_t'\varepsilon_{t+1}$,
   and in the same way the quadratic term is $\lambda_t'\lambda_t$.

So the paper's prices of risk are the curriculum's premultiplied by the curriculum's $\Sigma$. Any root works; the
symmetric root of the paper's eq. 5 is one choice. `modelFromShockPrices` does this mapping, and the
module comment of `affine.ts` carries the derivation. The test runs the curriculum's recursion and the library's on
the same model and matches $A_n$, $B_n$ to 1e-12 for $n \le 120$, and checks the two SDF terms numerically.

## Default parameters and the GSW fit

Both models put the annualised short rate in the state ($x_t = 12\,y^{(1)}_t$). Persistence 0.99 and monthly
shock volatility 0.0025 round the monthly AR(1) of the GSW one-year yield over 1985-11 to 2026-09 (0.9925 and
0.00246, from `fitVAR1`). The mean and the constant and slope of the price of risk were fitted with
`src/lib/math/optimize.ts` (`minimize`) to the mean GSW curve on the annual grid 1–30 years (479 months), then
rounded. The average curve is the curve at the mean state, since yields are affine in the state.

| | mean | price of risk | slope | RMSE, 1–30 y | gap at 1 y | gap at 5 y | gap at 10 y |
|---|---|---|---|---|---|---|---|
| GSW mean | | | | | 3.500% | 4.201% | 4.799% |
| `oneFactorModel()` | 3.12% | −0.38 | 4.8 | 5.0 bp | −8.6 bp | +6.2 bp | −1.2 bp |
| `twoFactorModel()` | 3.21% | −0.40 | 5.3 | 6.9 bp | −7.5 bp | +2.7 bp | −5.0 bp |

Gaps are model minus GSW. The test asserts each gap to 0.1 bp and below 10 bp in absolute value. The two-factor
slope factor (persistence 0.9, volatility 0.003, correlation −0.3) is set by hand. At the mean state the one-factor
model's term premium is 0.29%, 1.16% and 1.72% at 1, 5 and 10 years.

## New symbols

Each row is in `docs/STYLE_GUIDE.md` §3, "Bonds and the term structure".

| Symbol | Paper | Clash it avoids |
|---|---|---|
| $x_t$ (Part XII) | $X_t$ | The payoff $X_{t+1}$. It is the vector form of the predictor $x_t$ |
| $\mu_x$ (Part XII) | $\mu$ | The mean return $\mu$ |
| $\Phi$ | $\Phi$ | Kept. The row says it is Chapter 5's VAR matrix $A$; $A$ would clash with $A_n$. Never written with an argument, unlike the normal CDF $\Phi(\cdot)$ |
| $\Sigma_v$, $\Sigma_v^{1/2}$ | $\Sigma$ | The return covariance $\Sigma$; the root is not $S$, the GMM long-run covariance |
| $\Lambda_0$, $\Lambda_1$ | $\lambda_0$, $\lambda_1$ | Factor risk premia $\lambda$, the conditional premium $\lambda_t$ (Chapters 22–23), the zero-beta rate $\lambda_0$ (Chapter 17); subscripted, so not $\Lambda(s_t)$ |
| $A_n$, $B_n$ | $A_n$, $B_n$; $\delta_0$, $\delta_1$ | $B_n$ always carries its subscript, so not the beta matrix $B$. The short rate is $-A_1 - B_1'x_t$, so $\delta_0$, $\delta_1$ (the time-discount factor $\delta$) take no letter |
| $A^{\mathrm{RF}}_n$, $B^{\mathrm{RF}}_n$ | $A^{RF}_n$, $B^{RF}_n$ | Not $\mathbb{Q}$, as they use real-world dynamics; not a star, the paper's $B^\star$ of Chapter 44 |
| $\mathit{pe}^{(n)}_{t+1}$, $\sigma^2_{\mathit{pe}}$ | $e^{(n-1)}_{t+1}$, $\sigma^2$ | The Chapter 19 residual $e_{t+1}$, Chapter 31's $\sigma^2_\varepsilon$, a standard deviation $\sigma$ |
| $\mathcal{A}$, $\mathcal{B}$, $Q$ | curriculum: $A$, $B$, $W$ | The VAR matrix $A$, the beta matrix $B$, the GMM weighting matrix $W$ |

## Summary

`src/lib/finance/affine.ts` adds the Gaussian affine model in the paper's form (`AffineModel`), the recursions
(`affineLoadings`), model and risk-neutral yields and the term premium (`affineYields`, `riskNeutralYields`,
`termPremium`), the one-month expected excess return with its convexity term (`expectedExcessReturn`), a seeded
simulation with optional measurement error (`simulateAffine`), the state implied by yields with its condition
number (`invertState`), the curriculum-to-paper mapping (`modelFromShockPrices`), and the readable one- and
two-factor models with fitted defaults (`oneFactorModel`, `twoFactorModel`, `oneFactorDefaults`,
`twoFactorDefaults`). Monthly units inside; yields annualised by 12. It reuses `solve`, `matMul`, `identity` and
`symmetricEigen` from `linalg.ts` and `normalRng` from `rng.ts`; the tests reuse `forecastVAR1`, `inverse`, `pca`
and `gswCurve`.

Deviations and choices:

- The recursion starts at $A_1 = -\delta_0$, $B_1 = -\delta_1$ and runs from $n = 2$. Starting it at
  $A_0 = B_0 = 0$ would add $\tfrac12\sigma^2_{\mathit{pe}}$ to $A_1$, although the one-month bond has no excess
  return and no pricing error. With $\sigma^2_{\mathit{pe}} = 0$ the two starts agree.
- The paper says the risk-neutral yield equals the average expected short rate (pdf p. 12). With
  $\Lambda_0 = \Lambda_1 = 0$ the recursion still keeps the Jensen term $\tfrac12 B'\Sigma_v B$, so the two differ by
  a few basis points. The doc comment derives the exact relation, and the test checks it against `forecastVAR1`.
  The term premium follows the paper: model yield minus risk-neutral yield.
- `expectedExcessReturn` returns a monthly rate (not annualised) for $n \ge 2$; the one-month bond's excess return
  is 0 by definition.
- `invertState` takes the weights as $K$ vectors, one per column of $Q$, the layout of `pca(...).loadings`.

The PDF was read with `pdftotext -layout` from the main checkout's `source/papers/`; nothing from it is committed.
Campbell, Lo & MacKinlay (1997) was not used. Everything ran on the MacBook: unit tests on made-up data and the
committed GSW file, and the fit of the defaults (seconds). Verified revision: the commit that adds this file, rebased
on `origin/main`.

Proposed follow-up: none.
