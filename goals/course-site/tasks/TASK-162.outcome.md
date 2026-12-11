# TASK-162 outcome: corporate–Treasury spread, debt-to-GDP regression and safe-asset demand library

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check.
  Evidence: `src/lib/finance/convenience.test.ts` (23 tests) checks each export against a reference.
  `convenienceSample`: its 1939 and 2025 rows match the source values, and the presets keep 1939–2005 (67 years) and
  1939–2025 (87). Its check correlations are pinned at 0.2139 and 0.7914 (paper years) and 0.2810 and 0.8282 (ours).
  `convenienceRegression`: it recovers $b_{\mathit{cs}} = -0.008$ within 0.0006 on 2,000 seeded years with AR(1)
  errors. Its Newey–West standard error with 1 lag matches a hand formula written in the test on six points
  (0.000192574955, to 1e-14). Its slope, $t$ and $R^2$ are pinned for both presets, with no control, the Baa–Aaa
  spread, and both controls. `exponentialDemand`: it recovers the parameters of Table VII column (1) within stated
  bands on seeded data; its fit and convenience yield are pinned for both presets. `convenienceYield`: it gives the
  paper's $2.48e^{-3.19 \times 0.37} = 0.76$ and $2.73e^{-3.61 \times 0.37} = 0.72$ points; it is positive, falls
  with debt and tends to 0. `demandCurve` slopes down in both forms. `equilibriumSpread` lies on the demand curve at
  the supply and falls as supply rises. It gives $-1.76$ and $-3.73$ basis points per point for the paper's
  $b_{\mathit{cs}} = -0.66\%$ and $-1.40\%$. The shifter $\xi = 2$ doubles the debt needed for each spread.
  `npm test`: 93 files, 1093 tests passed. `tests/notation.test.ts` (the KaTeX macro check) passes.
- [x] `npm run build` passes (`astro check` reports 0 errors).
  Evidence: `astro check` reports 0 errors, 0 warnings and 1 hint (not in this task's files). The build ends with
  `[build] Complete!`.
- [x] The outcome sets our slopes, $R^2$ and convenience yield on the paper's years next to Table I (pdf p. 45),
  Table VII (pdf p. 51) and the 72 basis points (pdf p. 3), marked as theirs, and says why they differ (the long
  Treasury yield, the debt series, years).
  Evidence: section "Our numbers next to the paper's" below.
- [x] `docs/STYLE_GUIDE.md` §3 "Bonds and the term structure" has rows for the new symbols, and the outcome lists
  each with the clash it avoids.
  Evidence: six rows added at the end of the table; listed in "New symbols" below.
- [x] `git status --short` shows only `src/lib/finance/convenience.ts`, its test, `docs/STYLE_GUIDE.md` and this
  task's outcome file.
  Evidence: before the commit, `git status --short` listed `M docs/STYLE_GUIDE.md`,
  `?? goals/course-site/tasks/TASK-162.outcome.md`, `?? src/lib/finance/convenience.test.ts` and
  `?? src/lib/finance/convenience.ts`, and nothing else.

## Our numbers next to the paper's

Krishnamurthy & Vissing-Jorgensen (2012, JPE; working paper of 12 February 2008). Their numbers are in percent; ours
are converted from decimals to percent, so a slope of $-0.0040$ is shown as $-0.40$. Our "paper" preset keeps the
years to 2005; our debt series starts in 1939, so it covers 1939–2005 ($N = 67$). Newey–West $t$-statistics with
1 lag, as theirs; they print absolute values, ours keep the sign.

Table I, Panel A (OLS), spread $\mathit{cs}_t$ on $\log\mathit{dg}_t$:

| Column | Theirs: $b_{\mathit{cs}}$ ($t$) | Theirs: $R^2$, $N$ | Ours: $b_{\mathit{cs}}$ ($t$) | Ours: $R^2$, $N$ |
|---|---|---|---|---|
| (1) no control | −0.78 (7.33) | 0.52, 81 | −0.40 (−3.60) | 0.20, 67 |
| (2) Baa–Aaa | −0.75 (6.28); Baa–Aaa 0.09 (1.68) | 0.53, 81 | −0.24 (−1.88); Baa–Aaa 0.27 (3.18) | 0.30, 67 |
| (3) Baa–Aaa, slope | −0.80 (6.06); 0.03 (0.47); slope 0.06 (1.53) | 0.55, 81 | −0.24 (−1.88); 0.27 (3.27); slope 0.002 (0.09) | 0.30, 67 |

Table VII (exponential), $\mathit{cs}_t = \mathit{cs}_\infty + \mathit{cy}_0 e^{b_{\mathit{cy}}\mathit{dg}_t}$; their
$b_0$, $b_1$, $b_2$:

| | Theirs, (1) no control | Ours, no control | Theirs, (2) volatility, slope | Ours, Baa–Aaa, slope |
|---|---|---|---|---|
| $\mathit{cs}_\infty$ ($b_0$) | 0.06 (0.31) | 0.35 (4.04) | 0.10 (0.57) | 0.44 (4.59) |
| $\mathit{cy}_0$ ($b_1$) | 2.48 (7.51) | 2.16 (1.43) | 2.73 (6.49) | 1.48 (0.91) |
| $b_{\mathit{cy}}$ ($b_2$) | −3.19 (3.32) | −5.76 (−1.98) | −3.61 (3.79) | −5.91 (−1.32) |
| $R^2$ | 0.55 | 0.24 | 0.59 | 0.32 |
| $\mathit{cy}(0.37)$ | 0.76 (pdf p. 30) | 0.26 | **0.72**, the 72 basis points (pdf p. 3) | 0.17 |

We have no stock-volatility series, so our column (2) uses the Baa–Aaa spread as the default control. At the 2005
debt ratio (0.352) our convenience yield is 0.28 points.

On all years (1939–2025) the spread does not fall with debt: $b_{\mathit{cs}} = +0.04$ ($t = 0.34$, $R^2 = 0.002$)
alone and $+0.25$ ($t = 2.11$) with the Baa–Aaa spread. The exponential search ends on its bound $b_{\mathit{cy}} = -0.1$
with $\mathit{cy}_0 < 0$, so the fit reports `atBound: true`. The convenience yield at the 2025 debt ratio (0.978) is
then $-1.53$ points, which has no economic meaning. A one-point rise in debt at 0.37 lowers our spread by 0.63
basis points with our paper-years $b_{\mathit{cs}}$ from column (2), against their 1.7 to 3.6 (pdf p. 3). From their own slopes,
$-0.66$ and $-1.40$, the exact log difference gives 1.76 and 3.73 basis points. Their 3.6 is a little below 3.73.

Why ours differ:

1. **Years.** Their sample starts in 1925; ours starts in 1939, because `fred-debt-gdp-annual` does. Figure 1 (pdf p. 2)
   places 1925–1933 at low debt and spreads of about 0.9 to 1.35 points, the steep left part of the curve.
   Without them our curve is flatter, our $R^2$ lower and our $\mathit{cy}(0.37)$ smaller.
   After 2005, high debt with wide spreads (2008 on) reverses the sign over our full years.
2. **The long Treasury yield.** They take October values of the FRED average yield on Treasuries over 10 years,
   with the 20-year yield for 2000–2005 (pdf p. 11). We take the December value of Goyal–Welch `lty`. Checked
   against `fred-treasury-monthly`, `lty` is close to the December 20-year yield until 2017 and equals the December
   10-year yield from 2019. So $\mathit{cs}_t$ gains the 10–20-year term spread in those years. Our spread
   correlates 0.79 (1977–2005) and 0.83 (all years) with Aaa minus the December 20-year yield. It correlates only
   0.21 and 0.28 with Aaa minus the annual-average 20-year yield, because Goyal–Welch Aaa is a December value.
   `docs/DATA.md` notes that the source's long-bond series use Bloomberg indices from 2022. Our slope control is
   `lty` minus the bill, where theirs is the 10-year yield minus the 3-month bill.
3. **The debt series.** We use FRED `FYPUGDA188S`: debt held by the public at the end of the fiscal year (30 June
   until 1976, 30 September after) over calendar-year GDP. They use Bohn's series: the same face-value debt at the
   end of the third quarter over GDP of the four quarters before it, and over GNP before 1959 (pdf p. 11).

## New symbols

Six rows at the end of §3 "Bonds and the term structure" in `docs/STYLE_GUIDE.md`:

- $\mathit{cs}_t$, the corporate–Treasury spread. The paper writes $S_t$; we avoid $S$, which is the GMM long-run
  covariance and the surplus ratio. It is also not $\mathit{sp}^{(n)}_t$, the Treasury yield spread of Chapter 41.
- $\mathit{dg}_t$, the debt-to-GDP ratio. The paper writes $\Theta^T_t/\text{GDP}_t$; we avoid $\theta$, a GMM
  parameter vector, and $d_t$, the log dividend.
- $b_{\mathit{cs}}$, the semi-elasticity. The paper writes $B$ and the curriculum $b$. We avoid $B$ (the beta
  matrix), $B_n$ (the affine loadings) and $b$ alone (the SDF loadings). It is a slope named by its left-hand side,
  as $b_{\Delta y}$.
- $\mathit{cy}(\mathit{dg})$, the convenience yield. The paper writes $v_0(\cdot)$; we avoid $v_{t+1}$, the Part XII
  state shock.
- $\mathit{cs}_\infty$, $\mathit{cy}_0$, $b_{\mathit{cy}}$, the exponential parameters. The paper writes $b_0$,
  $b_1$, $b_2$; we avoid $b$ without a subscript, an SDF loading or a predictive slope.
- $\xi$, the demand shifter (strength of the demand for safe assets). The paper writes $X_t$; we avoid $X$, a payoff.
  $\xi$ is never hatted or dated, so it never reads as $\hat\xi_{t+1}$ of Chapter 33.

## Summary

- **What.** `src/lib/finance/convenience.ts` has seven exports. `convenienceSample` builds the annual sample (Aaa
  minus `lty`, Baa minus Aaa, `lty` minus the bill, $\mathit{dg}_t$ and its log) with the presets `paper` and `ours`,
  plus a check against the 20-year Treasury. `convenienceRegression` gives the Table I columns with Newey–West
  standard errors, the fitted line and the scatter points. `exponentialDemand` fits Table VII by nonlinear least
  squares and `convenienceYield` evaluates it. `demandCurve` and `equilibriumSpread` serve the widget: log or
  exponential demand, a shifter $\xi$, a vertical supply, and the change per point of GDP.
- **How.** It reuses `ols`, `minimize`, `getColumn`, `treasuryCurve` and `sampleCovariance`. Given $b_{\mathit{cy}}$
  the exponential model is linear, so OLS gives the other parameters and `minimize` searches over $b_{\mathit{cy}}$
  alone, from the paper's −3.19, inside `decayBounds` $= [-20, -0.1]$. Its standard errors come from `ols`: a
  Newey–West OLS of the residuals on the gradient of the fit has zero slopes at the optimum, and its covariance is
  the sandwich. Controls in the exponential fit are demeaned, as the paper does, so $\mathit{cs}_\infty$ is the
  limit at average controls.
- **Deviations.** (1) The check reports Aaa minus the December 20-year yield next to the spec's annual average.
  The Goyal–Welch annual rows are December values, so only the December spread is like for like (0.79 against
  0.21). (2) The exponential search is bounded and reports `atBound`. Without the bound the full-year fit breaks,
  because $e^{b_{\mathit{cy}}\mathit{dg}}$ becomes the constant. (3) The exponential fit takes the same controls as
  the regression (Baa–Aaa, slope), not the paper's stock volatility. (4) The shifter scales the debt investors want:
  demand at $\mathit{dg}$ with $\xi$ equals demand at $\mathit{dg}/\xi$ with $\xi = 1$. In the log form this is a
  level shift of $-b_{\mathit{cs}}\log\xi$. In the exponential form the convenience yield still tends to 0.
- **Where jobs ran.** Everything ran on the MacBook: unit tests on the committed annual files take seconds.
- **Verified revision.** `npm ci`, `npm test`, `npm run build` and `git status --short` on this branch, rebased on
  `origin/main` at `d531659`.
- **Follow-ups for Chapter 46.** Show the paper's years by default, and say why the full years flatten the curve
  (the 2019 switch of `lty` to the 10-year yield, and wide spreads with high debt after 2008). For the widget, prefer
  the exponential form with the paper's Table VII parameters, or our paper-years fit, over the all-years fit.
