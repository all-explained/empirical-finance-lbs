# TASK-161 outcome: spanning regressions and the Bauer–Hamilton bootstrap

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check.
  Evidence: `src/lib/finance/spanning.test.ts` (14 tests). `macroPredictors` matches CFNAI and CPI values read off
  `fred-macro-monthly` by hand to 1e-14. `spanningInputs` matches the returns of 2000-12 computed by hand from the
  GSW yields, and $\mathit{PC}_t = Q'(y_t - \bar y)$, to 1e-14, and pins the sample of both presets.
  `spanningRegression` matches a hand computation (normal equations and the Hansen–Hodrick sum written out) of the
  slopes, the Wald statistic, its $p$-value and both $R^2$ on a 20-month fixture, and pins $R^2_{\mathit{PC}}$,
  $R^2_{\mathit{PC},\mathit{mac}}$, both adjusted, the Wald statistic and its $p$-value for both presets at
  $n$ = 2, 10 and the average. `spanningBootstrap` pins the bootstrap $p$-values and the asymptotic size for both
  presets at $n$ = 2 and 10, is reproducible from its seed, and passes the size and power test below.
  `simulatedSpanning` with an independent $\mathit{mac}_t$ gives $T\,\Delta R^2$ a mean near 1 (the $\chi^2_1$
  mean), pins the 95th percentile at four persistences and is reproducible from its seed. `hiddenFactorDemo`
  recovers all three factors to 1e-10 without measurement error and pins the error and missed share with it.
  `DEFAULT_BOOTSTRAP_SAMPLES` is checked to be 1000. `npm test`: 95 files, 1128 tests passed in 50 s, including
  the KaTeX macro check (`tests/notation.test.ts`).
- [x] `npm run build` passes (`astro check` reports 0 errors).
  Evidence: `astro check` reports 271 files, 0 errors and 0 warnings; `astro build` completes.
- [x] The outcome sets our $R^2$ with and without macro, and our asymptotic and bootstrap $p$-values, next to
  Bauer & Hamilton's Table 2, marked as theirs, and says why they differ.
  Evidence: "Comparison with Bauer & Hamilton" below.
- [x] The outcome states the default number of bootstrap samples and the measured time of `spanningBootstrap` and
  of `simulatedSpanning`.
  Evidence: "Samples and timing" below.
- [x] `docs/STYLE_GUIDE.md` §3 "Bonds and the term structure" has rows for the new symbols, and the outcome lists
  each with the clash it avoids.
  Evidence: five rows after the $\mathcal{A}$, $\mathcal{B}$, $Q$ row; listed in "New symbols" below.
- [x] `git status --short` shows only `src/lib/finance/spanning.ts`, its test, `docs/STYLE_GUIDE.md` and this
  task's outcome file.
  Evidence: before the commit, `git status --short` listed `M docs/STYLE_GUIDE.md`,
  `?? goals/course-site/tasks/TASK-161.outcome.md`, `?? src/lib/finance/spanning.test.ts` and
  `?? src/lib/finance/spanning.ts`, and nothing else.

## Comparison with Bauer & Hamilton

The excess return is $rx^{\text{avg}}_{t+1}$, the mean over the 2- to 10-year bonds, as in their Table 2. "Shared"
is our preset for the months we share with their sample (1985-11 to 2007-12, 252 months); "full" runs to 2025-09
(455 months). Our default errors are Hansen–Hodrick with 12 lags; theirs are Newey–West with 18 lags, which we
also report. Bootstrap: seed 1, 1000 samples, Wald statistic with Hansen–Hodrick errors.

| | $\bar R^2$ without macro | $\bar R^2$ with macro | gain | Wald | asymptotic $p$ | bootstrap $p$ (Wald) | asymptotic size at 5% |
|---|---|---|---|---|---|---|---|
| **Theirs**, JPS data, 1985–2008 (Table 2, pdf p. 39; Table 3, pdf p. 40) | 0.19 | 0.38 | 0.19 | 25.15 (NW 18) | 0.000 | 0.038 | 0.356 |
| Ours, shared, Hansen–Hodrick 12 | 0.079 | 0.138 | 0.059 | 8.60 | 0.014 | 0.199 | 0.316 |
| Ours, shared, Newey–West 18 | 0.079 | 0.138 | 0.059 | 8.35 | 0.015 | — | — |
| **Theirs**, 1985–2016 (Tables 2 and 3) | 0.17 | 0.21 | 0.04 | 3.35 (NW 18) | 0.187 | 0.504 | — |
| Ours, full, Hansen–Hodrick 12 | 0.140 | 0.168 | 0.028 | 2.71 | 0.258 | 0.513 | 0.258 |

Unadjusted, ours are $R^2_{\mathit{PC}}$ = 0.090 and $R^2_{\mathit{PC},\mathit{mac}}$ = 0.155 (shared), and 0.146
and 0.177 (full); the bootstrap $p$-value of $\Delta R^2$ is 0.263 (shared) and 0.282 (full). Their bootstrap puts
the adjusted gain at 0.06 on average, with a 95% interval of (0.00, 0.20) (Table 2); our bootstrap's 95th percentile
of $\Delta R^2$ is 0.140 (shared).

By maturity (theirs: Joslin, Priebsch & Singleton's adjusted $R^2$ as Bauer & Hamilton report it, pdf p. 20):

| | $n$ = 2: $\bar R^2$ without → with | $n$ = 10: $\bar R^2$ without → with |
|---|---|---|
| **Theirs**, JPS, 1985–2008 | 0.14 → 0.48 | 0.20 → 0.37 |
| Ours, shared | 0.043 → 0.282 (Wald 57.6, $p$ < 1e-12; bootstrap $p$ 0.003) | 0.111 → 0.133 (Wald 2.04, $p$ = 0.361; bootstrap $p$ 0.635) |
| Ours, full | 0.130 → 0.215 (Wald 5.18, $p$ = 0.075; bootstrap $p$ 0.300) | 0.161 → 0.176 (Wald 1.07, $p$ = 0.586; bootstrap $p$ 0.736) |

The pattern is theirs: the asymptotic test rejects far more often than 5% under the null (our size 0.26–0.32, theirs
0.36), the bootstrap $p$-values are much larger than the asymptotic ones, and the macro gain shrinks in the longer
sample. Our gain on the shared months is a third of theirs, and our Wald statistic does not reject at 5% under the
bootstrap where theirs does (0.038). Why they differ:

1. **Predictors.** Their inflation is the Blue Chip survey forecast of CPI inflation over the next year, which is
   not public; ours is realised twelve-month CPI inflation. The survey forecast is smooth and tracks the level of
   yields; realised inflation is noisier. It is their strongest predictor (Table 3: $t$ = −4.27 on inflation, −2.48
   on growth). Growth is the same three-month mean of CFNAI, but from today's revised vintage.
2. **Sample.** Their months run from 1985-01 to 2007-12 (276 returns, pdf p. 20); ours start in 1985-11, when the
   GSW file starts, and lose the 14 returns that start or end in a month the GSW file skips, so 252 returns.
3. **Yields.** They use unsmoothed Fama–Bliss yields from Anh Le (pdf p. 20, footnote 30); we use the smoothed
   Svensson curve of Gürkaynak, Sack & Wright at 1 to 10 years. Different yields give different principal
   components and different returns.
4. **Errors and draws.** Our default errors are Hansen–Hodrick with 12 lags (Newey–West 18 is an option, shown
   above); we draw 1000 bootstrap samples, they draw 5000, and we build only their simple bootstrap, not the
   bias-corrected one.

## Samples and timing

- `DEFAULT_BOOTSTRAP_SAMPLES` = 1000; Bauer & Hamilton draw 5000 (pdf p. 17). With 1000 the Monte Carlo standard
  error of a bootstrap $p$-value near 0.05 is below 0.007.
- `spanningBootstrap`, 1000 samples, one call, Apple-silicon MacBook, one core: 1.86–1.96 s on the full sample
  and 0.92–0.96 s on the shared one, over the six calls at $n$ = 2, 10 and the average.
- `simulatedSpanning`, 200 samples (its default) as long as the data, one call after a warm-up: 36–46 ms on the full
  sample and 20–21 ms on the shared one, at $\phi_{\mathit{mac}}$ = 0, 0.9, 0.98 and 0.995. Fast enough to redraw
  on a slider move.
- The whole test file runs in 32 s on one core (the size-and-power test is most of it). Everything ran on the
  MacBook, on the committed data; nothing went to the cluster or the CEMFI PC.

Both samplers get the $R^2$ gain from the Frisch–Waugh–Lovell identity (two small normal-equation solves) and call
`ols` only for the robust Wald statistic. The first draft called `ols` twice per sample: 5–7 s per bootstrap call
and 0.4 s per `simulatedSpanning` call. The tests check that the identity gives the regression's $\Delta R^2$ to
1e-12.

## Size and power under the null

100 seeded worlds of 300 months: yields from the default `twoFactorModel` with 5 basis points of measurement error,
and two macro predictors that are AR(1)s with persistence 0.98 and 0.99, independent of the yields; returns overlap
(annual on monthly). With 99 bootstrap samples per world, the asymptotic Wald test rejects in 37 of 100 (band: above
0.15) and the bootstrap in 8 of 100 (band: 0 to 0.12, 5% plus three binomial standard errors). Under the alternative,
which adds $\operatorname{sd}(rx^{\text{avg}})/\operatorname{sd}(\mathit{gro})$ times $\mathit{gro}_t$ to the return,
the bootstrap rejects in 35 of the first 40 worlds (band: above 0.7). Bauer & Hamilton find a bootstrap size of
0.059–0.063 and an asymptotic size of 0.19–0.36 in their design (Table 3).

## New symbols

All in `docs/STYLE_GUIDE.md` §3 "Bonds and the term structure".

| Symbol | Meaning | Clash it avoids | Papers' symbol |
|---|---|---|---|
| $\mathit{PC}_t$, $\mathit{PC}_{k,t}$ | First three principal components of yield levels | $x_t$, a predictor and the affine state; plain $PC_t$ reads as $P$ times $C_t$ | Bauer & Hamilton $x_{1t}$; curriculum $PC_t$ |
| $\mathit{mac}_t$; $\mathit{gro}_t$, $\mathit{infl}_t$; $\phi_{\mathit{mac}}$ | Macro predictors, growth and inflation; persistence of the seeded macro variable | $z_t$, the state variable of Chapters 22–23 and the human-capital gap of Chapter 14 | Bauer & Hamilton $x_{2t}$, $\mathit{GRO}$, $\mathit{INF}$; curriculum $z_t$ |
| $b_{\mathit{PC}}$, $b_{\mathit{mac}}$ | Slopes of the spanning regression; null $b_{\mathit{mac}} = 0$ | $b$, the SDF loadings; $b_1$, $b_2$, the horizon slopes $b_k$ of Chapter 12; $\beta$, exposures | Bauer & Hamilton $\beta_1$, $\beta_2$; curriculum $b_1$, $b_2$ |
| $R^2_{\mathit{PC}}$, $R^2_{\mathit{PC},\mathit{mac}}$; $\Delta R^2$, $\Delta R^2_{\text{adj}}$ | $R^2$ without and with macro, and the gain, plain and adjusted | a bar, which is a sample mean; number subscripts, which read as horizons | Bauer & Hamilton $\bar R^2_1$, $\bar R^2_2$ |
| $\widetilde{\mathit{PC}}_t$, $\widetilde{\mathit{mac}}_t$, $\widetilde{rx}^{(n)}_{t+1}$; $\Delta\tilde R^2_i$ | One bootstrap sample, and its $R^2$ gain | a star, which marks risk-neutral quantities such as $\pi^*(s)$; the tilde follows the bootstrap draw $\tilde\varepsilon^Z_{t+1}$ of Chapter 32 | Bauer & Hamilton $x^*_{1\tau}$ |

The hidden factor of `hiddenFactorDemo` is the third entry $x_{3,t}$ of the affine state $x_t$, so it needs no new
letter (not $h_t$, which is log human capital).

## Summary

**What.** `src/lib/finance/spanning.ts` adds `macroPredictors`, `spanningInputs` (with the presets
`spanningRanges`), `spanningRegression`, `spanningBootstrap` (with `DEFAULT_BOOTSTRAP_SAMPLES`),
`simulatedSpanning` and `hiddenFactorDemo`, with 14 tests. It reuses `holdingReturns`, `pca`, `scores`, `ols`,
`fitVAR1`, `quantile`, `simulateAffine`, `invertState`, `expectedExcessReturn`, `twoFactorModel` and the RNG
helpers.

**How.** Growth is the three-month mean of CFNAI (the data task kept it, so the industrial-production fallback is
not needed) and inflation is realised twelve-month CPI inflation. The components are `pca` scores of $y^{(1)}$ to
$y^{(10)}$ over every curve month from the first $t$ to twelve months after the last, the yields the returns use.
The bootstrap fits a VAR(1) to $\mathit{PC}_t$ and one to $\mathit{mac}_t$, draws the residual pair of one month
jointly, rebuilds yields from $\widetilde{\mathit{PC}}_t$ plus normal errors at the pooled fitting-error standard
deviation (1.65 basis points on the full sample), and computes returns from them, as Bauer & Hamilton's pdf
pp. 17–18 describe. `simulatedSpanning` sums monthly returns that are the duration times the yield change implied by
the components' VAR shocks, so the returns overlap; its macro variable is an independent AR(1) whose shocks do not
depend on $\phi_{\mathit{mac}}$, so a slider move reshapes the same samples. `hiddenFactorDemo` adds to
`twoFactorModel` a third factor that raises the expected level while the price of risk offsets it, so with
visibility 0.02 its yield loading is 1/50 of the visible case; with 5 basis points of measurement error its
recovered value is noise (error 183 times its standard deviation) and the three components miss 17.2% of the
variance of the 10-year expected excess return, against 0.35% when the factor is made visible.

**Deviations.**
1. Table 2 is on pdf p. 39 (pdf pp. 20–21 discuss it), and the Wald statistics and $p$-values are in Table 3,
   pdf p. 40; the comparison cites both.
2. The macro predictors are $\mathit{mac}_t$, not $z_t$, to avoid the two existing meanings of $z_t$.
3. The $R^2$ gain is computed by the Frisch–Waugh–Lovell identity instead of a second `ols` call per sample, for
   speed; tests check it against `ols`.
4. The bootstrap $p$-value of the gain uses the plain $\Delta R^2$; for a fixed sample it ranks samples almost as
   the adjusted gain does. `spanningRegression` reports both gains.
5. Without measurement error `hiddenFactorDemo` recovers all three factors, not only the two visible ones, to
   1e-10, because a small but nonzero loading still inverts exactly.
6. The bias-corrected bootstrap is not built.

**Verified revision.** The PR head, rebased on `origin/main` at efa492b; Verify ran on the MacBook.

**Proposed follow-ups.** None needed for Chapter 45. If the chapter wants Bauer & Hamilton's bias-corrected
bootstrap, it is one more option on `spanningBootstrap`.
