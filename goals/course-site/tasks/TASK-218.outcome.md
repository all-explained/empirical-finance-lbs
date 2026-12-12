# TASK-218 outcome: Library for the zero-beta rate

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: `src/lib/finance/zeroBeta.test.ts` has 20 tests, and the file runs in about 8 s (limit 30 s).
  Reference values:
  - `shrinkCovariance`: a four-month, two-asset example worked by hand: intensity 17/18 and Σ* = diag(29/24, 31/24).
  - `zeroBetaWeights`: eq. (15) by hand with Σ = I and β = (1, 2, 3)′, which gives w = (4/3, 1/3, −2/3). On a
    seeded 10-asset case, the weights sum to 1 and w′β = 0 to 1e-10. They also have less variance than each of 200
    seeded feasible zero-beta portfolios.
  - `crossSectionalZeroBeta`: recovers the planted mean R⁰ within three Shanken standard errors. Its Shanken
    standard error equals the closed form (1/T)[(X′X)⁻¹X′Σ_εX(X′X)⁻¹]₀₀(1 + λ′Σ_f⁻¹λ).
  - `conditionalZeroBeta`: recovers the planted ϑ within three GMM standard errors. Every moment of the full system
    holds to 1e-8 at the fixed point (largest: 6e-17 on real data). With a constant as the only instrument, the
    estimate equals the mean return of the unconditional zero-beta portfolio to 1e-12.
  - `smlWithIntercept`: on an exact CAPM world, the free intercept equals the bill rate and the slope equals the
    market premium.
  - `simulateZeroBetaEconomy`: the planted path is R⁰ = ϑ′x, month by month, and the same seed gives the same panel.
  - `zeroBetaPanel`: the March 1973 cells match the raw source cells.
  - Full suite, with the KaTeX macro check (`tests/notation.test.ts`): "Test Files 135 passed (135)", "Tests 1803
    passed (1803)", 144.87 s.
- [x] `npm run build` passes: `astro check` gives "Result (373 files): 0 errors", and the build has 61 pages.
- [x] The estimates sit beside Di Tella et al.'s Table 1 and pdf pp. 22–24 below, and each substitution of test assets,
  factors, instruments and covariance estimator is named.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVII has a row for each new symbol (list below).
- [x] `git status --short` shows only `src/lib/finance/zeroBeta.ts`, `src/lib/finance/zeroBeta.test.ts`,
  `docs/STYLE_GUIDE.md` and this file.

## Replication beside Di Tella et al. (2024)

Our sample is the paper's: return months March 1973 to December 2020, 574 months. Units follow the paper's footnote
18 (pdf p. 24). The bill yield and inflation are per month. The term spread and the EBP are annual. Unemployment is a
fraction. So the slopes read like Table 1 as printed, and the constant is in percent a month.

| ϑ (Table 1 row) | Ours: GMM (se) [OLS White se] | **Theirs**, Table 1 col. (1) (se) [col. (2) se], pdf p. 23 |
| --- | --- | --- |
| Bill yield ("RF") | 2.450 (0.798) [0.585] | **2.747** (0.706) [0.686] |
| Unemployment ("UMP") | 0.0518 (0.133) [0.090] | **0.0629** (0.0820) [0.0818] |
| Excess bond premium ("EBP") | −0.511 (0.324) [0.209] | **−0.993** (0.256) [0.238] |
| Term spread ("TSP") | 0.0782 (0.139) [0.105] | **0.297** (0.0966) [0.0958] |
| 12-month inflation ("CPI_Rolling") | −2.277 (1.045) [0.761] | **−2.196** (0.909) [0.875] |
| Constant, % a month | 1.071 (0.130) [0.114] | **1.002** (0.112) [0.111] |
| Wald test, all slopes zero | 13.14, p = 0.022 | **35.74**, p = 1.1e-06 |

| Summary, % a year (×12, the paper's footnote 17) | Ours | **Theirs**, pdf pp. 22 and 24 |
| --- | --- | --- |
| Mean nominal zero-beta rate | 12.85 | **12.0** |
| Mean inflation | 3.79 | **3.7** |
| Mean real zero-beta rate | 9.07 | **8.3** |
| Standard deviation of the real rate | 6.84 | **9.3** |
| Mean spread over the bill | 8.41 | **≈ 7.6** |
| Standard deviation of the nominal rate; of the spread | 6.57; 5.85 | not reported |
| Sharpe ratio of the zero-beta portfolio over bills (×√12) | 0.87 | **≈ 0.8** |

The signs the spec asks for all hold: the bill slope is above 1 (2.45), the EBP slope is negative, and the mean spread
is positive. Each slope is within two of our standard errors of theirs; the test checks this. The gaps are these:
- Our EBP and term-spread slopes are half or less of theirs.
- Our Wald statistic is smaller, so the instruments predict less.
- Our real rate moves less: a standard deviation of 6.8% against their 9.3%.

The likely causes, in the order I would rank them:

1. **Test assets.** We use French's 25 size–beta, 25 size–B/M and 30 industry portfolios (80 in all). The paper uses
   81 CRSP–Compustat sorts on beta and size, crossed with value, investment or profitability, plus 49 industries
   (130). Only 25 of ours are sorted on beta, so the betas spread less. The zero-beta portfolio then rests more on
   noisy residuals. The paper warns that FF25 alone does this (pdf pp. 18–19). The larger GMM standard errors fit
   this cause.
2. **Covariance estimator.** We shrink linearly toward a scaled identity, with the Ledoit–Wolf (2004) intensity. On
   this panel the intensity is 0.011, so the covariance is nearly the sample covariance. The paper uses Ledoit and
   Wolf's (2017) nonlinear shrinkage (pdf p. 17), which damps the smallest eigenvalues much more. Those eigenvalues
   are the ones a minimum-variance portfolio leans on.
3. **Factors.** The five Fama–French factors are the paper's. The two bond factors are rebuilt from Goyal–Welch
   returns: the long-term government bond return `ltr` minus the bill `Rfree`, and corporate `corpr` minus `ltr`.
   The paper uses a 6–10 year Treasury portfolio for the term factor (pdf p. 19).
4. **Instruments.** Unemployment is U-3 (`UNRATE`); the paper names U-6, which starts only in 1994. The bill yield
   is Goyal–Welch's 3-month `tbl` / 12. The term spread is `lty` − `tbl`, where `lty` is a long government yield,
   not the 10-year yield. Inflation is the twelve-month mean of simple CPI changes, not log changes, and it ignores
   the release lag.

I did not tune anything to close these gaps.

Unconditional values pinned for Chapter 66. The model is the CAPM on the 25 size–beta portfolios, with the second
pass on raw returns, over the same 574 months. All values are per month.
- `crossSectionalZeroBeta`: R̂⁰ = 1.0925%, with Fama–MacBeth se 0.1840% and Shanken se 0.1841%. The spread over the
  mean bill is 0.7221% (8.7% a year), and λ̂_m = 0.0687% (se 0.269%). The security market line is flat.
- `smlWithIntercept` (betas from excess returns): intercept 1.0921%, slope 0.0687%, mean bill 0.3704%. The betas run
  from 0.648 to 1.525.

## Notation added to §3, Part XVII, with the clash each avoids

| Symbol | Paper's symbol | Clash avoided |
| --- | --- | --- |
| $R^0$, $R^0_t$ | $R_{0,t}$ | $R_{i,t}$ is asset $i$'s return, so $R_{0,t}$ would read as the return of an asset 0. The curriculum writes $R^0$; on excess returns the intercept is Chapter 17's $\lambda_0 = R^0 - R^f$ |
| $R^f_t$ | $R_{b,t}$ | §3's bill rate |
| $\vartheta$ | $\gamma$ | $\gamma$ is risk aversion in §3. Chapter 42 already writes $\vartheta$ for forecasting weights |
| $x_t$ | $Z_t$ | $Z_t$ is Chapter 32's characteristics matrix and Chapter 59's supply. §3's predictor $x_t$, here a vector |
| $f_{k,t+1}$ | $F_{j,t+1}$ | §3's factors |
| $M_{t+1}$ | $\Lambda_{t+1}/\Lambda_t$ | $\Lambda_t$ is Chapter 58's marginal value of wealth and Chapter 59's illiquidity |
| $b_t$ | $\omega_{j,t}$ (opposite sign) | $\omega$ is a wealth share (Chapter 14), a lag weight (Chapter 48) and Chapter 63's news in the return |
| $\varepsilon^M_{t+1}$ | $\zeta_{t+1}$ | $\zeta$ is the Shanken factor |
| $\mathbf{1}$ | $\iota$ | $\iota$ is labour income in Chapter 58 |
| $\Pi_\beta$ | $H(\theta)$ | $H$ is a rotation (Chapters 31, 34), horizon dependence $H(n)$ (Chapter 48) and households' money $H_t$ (Chapter 58) |
| $w^0$ | $w(\theta)$, $R_{p,t+1}$ | none; the superscript ties the portfolio to $R^0$ |
| $\theta = (a, \beta, \vartheta)$ | $(\alpha, \beta, \gamma)$ | $\alpha$ is a pricing error, so the first-pass intercepts are §3's $a_i$; $\gamma$ is risk aversion |
| $\delta_{\mathrm{LW}}$ | (Ledoit–Wolf intensity) | $\delta$ is the time-discount factor and $\rho$ the Campbell–Shiller constant |

## Summary

**What.** `src/lib/finance/zeroBeta.ts` exports these functions:
- `zeroBetaPanel`: the paper's panel rebuilt from seven committed series, read through `getColumn`. It adds no new
  loading code.
- `shrinkCovariance` and `zeroBetaWeights` (eq. 15).
- `crossSectionalZeroBeta`: the free intercept, built from `timeSeriesRegressions`, `crossSectionalRegression`,
  `famaMacBeth` and `shankenCorrection`.
- `conditionalZeroBeta`: eqs. (12)–(15).
- `simulateZeroBetaEconomy` and `smlWithIntercept`. The second uses `betas` and `securityMarketLine`.

It also exports the constants `DI_TELLA_SAMPLE`, `DI_TELLA_TABLE_1` and `INSTRUMENTS`. Every doc comment cites pdf
pages of NBER WP 31596.

**How the conditional estimate works.**
1. A fixed-point loop repeats three steps until ϑ stops moving:
   - Given ϑ, run the OLS of eq. (14), with the market factor taken over R⁰.
   - Build the zero-beta portfolio from the shrunk covariance of R − 𝟏R⁰.
   - Run the OLS of eq. (13) to get the next ϑ.
   On real data it converges in 24 iterations, to a tolerance of 1e-12.
2. Standard errors come from `gmm.ts`, used as follows (one-step, identity weighting, linear step):
   - It runs on the (L+1) zero-beta moments.
   - Each moment adds the influence of the first-pass estimates: ψ_t = g_ϑ,t − D_ϑb D_bb⁻¹ g_b,t. Here D_bb = −I ⊗
     E[FF′] in closed form, and D_ϑb is found by central differences of w⁰ in β.
   - This is the ϑ block of the full exactly identified covariance (1/T)D⁻¹ŜD⁻¹′. It is robust to heteroskedasticity
     and to the error in the estimated betas, as in Table 1.
   - Running `gmm.ts` on all 646 parameters gives the same matrix, but it ran past two minutes on this MacBook, so I
     stopped it. The doc comment explains the partition and names this limit.
   - Our GMM standard errors exceed the OLS ones, as in Table 1. The gap is larger than theirs, which fits cause 1.

**Shortcuts named in code comments:** the public portfolios in place of the CRSP–Compustat sorts, the linear
covariance shrinkage, the bond factors rebuilt from Goyal–Welch returns, U-3 in place of U-6, and the inflation and
term-spread definitions.

**Deviation in `docs/STYLE_GUIDE.md`.** After my rebase, `main` had two "Part XVII" sections with the same heading,
one from TASK-215 (Chapter 63) and one from TASK-217 (Chapter 65). I merged them into one section. It has the three
chapter paragraphs and one table, and keeps every row of both.

**Verified revision.** The branch, rebased on `origin/main` at 78fb227.

**Where jobs ran:** everything ran on the MacBook: `npm ci`, the tests, the build, and probes of a few seconds. No
CRSP, option or tick data was read. Nothing went to the cluster or the CEMFI PC. The full `npm test` suite (the
spec's Verify command) takes more than two minutes on this machine.

**Proposed follow-ups**
- Chapter 66 can use the pinned values and `smlWithIntercept` for its `SMLPlot` preset.
- A nonlinear Ledoit–Wolf (2017) estimator, and the paper's beta-sorted CRSP–Compustat portfolios, would test causes
  1 and 2. Both need new code or new data, which are outside this task.
