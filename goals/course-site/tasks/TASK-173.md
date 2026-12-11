---
id: TASK-173
title: 'Library: entropy across horizons for loglinear SDFs, horizon dependence in the data, and the habit, long-run-risk and jump models'
milestone: M-15
state: approved
depends_on: [TASK-172]
delivery: pr
---

## Why


SC-7 and M-15. Chapter 48 compares how entropy per period grows with the horizon in the data, where it is pinned by the small average slope of the yield curve, with what habit, long-run-risk and jump models imply, and lets the reader move each model's persistence. That needs closed forms for a loglinear SDF written as a moving average, each model mapped into that form, and the average yield spreads of our data. It reuses the entropy bound and the jump entropy of the entropy library, so it waits for it.

## Scope


Add `src/lib/finance/horizonDependence.ts` and its test file. Read first: the entries of chapters 37, 38, 39, 47 and 48 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the SDF table, the Part X table, the "Bonds and the term structure" table and the Part XIII table the entropy library added), the `gsw-svensson-parameters` row of `docs/DATA.md`, `src/lib/finance/entropy.ts` (from the library task this task depends on), `src/lib/finance/habit.ts` (`campbellCochraneParameters`, `sensitivity`, `habitLogSdf`), `src/lib/finance/longRunRisk.ts` (`byParameters`, `epsteinZinTheta`), `src/lib/finance/disasters.ts`, `src/lib/finance/bonds.ts` (`gswMonthlyCurve`), `src/lib/stats/var.ts` and `src/lib/math/rng.ts`.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BackusChernovZin2014.pdf` (working paper of 11 July 2011; cite the 2014 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page − 1) with `pdftotext -layout`, and cite pages in doc comments for anything you take from it: multiperiod entropy, eq. (8), and its definition of the horizon measure, eq. (9), pdf p. 7; its link to mean yield spreads, eq. (10), pdf p. 8; the moving-average SDF, eq. (11), pdf p. 8; the short rate, mean excess returns, mean yield spreads, entropy and the horizon measure of that SDF, eqs. (12)–(14), pdf p. 9; the ARMA(1,1) calibration ($\varphi = 0.85$, $|a_1| = 8.78 \times 10^{-4}$, $a_0 = 0.1953$ for a 60-month spread of 0.001), pdf p. 10; power utility, eqs. (15)–(16), pdf pp. 11–12; recursive preferences, eq. (23), pdf p. 14, with $b_1$ and $\gamma(b_1)$ from Appendices A.5–A.6, pdf pp. 31–34; ratio habit, eqs. (28)–(29), pdf pp. 18–19; difference habit and Campbell–Cochrane, pdf pp. 19–21; iid jumps, pdf p. 22, and persistent jump risk, pdf pp. 23–24; Tables 2–4, pdf pp. 45–47, and Figure 8, pdf p. 55. This version calls the horizon measure "time dependence" and writes $\mathcal{T}(n)$; the curriculum and the published article call it "horizon dependence", $H(n)$: use the curriculum's name and report the mismatch in a doc comment. The working paper also states two values for the ratio habit's $T(60)$ (−0.0025 in the text on pdf p. 19, −0.0086 in Table 3, column 2, with the same $\chi_0 = 1 - \varphi_x$): say which your formula gives and report the other.

Functions (one period is one month):
- `maSdf(a)` for a log SDF $\log M_t = \log\bar M + \sum_j a_j w_{t-j}$ with a truncated coefficient vector: its one-period entropy $a_0^2/2$, multiperiod entropy $\sum_{j \le n} A_{j-1}^2/2$, entropy per period $I(n)$, horizon dependence $H(n) = I(n) - I(1)$, mean log excess bond returns and mean yield spreads, eqs. (12)–(14); `arma11Coefficients(a0, a1, phi, maxJ)`; and `vasicekCalibration(target)` that reproduces the pdf p. 10 values.
- Model presets, each returning its moving-average coefficients (or, where jumps make the SDF non-normal, its entropy and horizon dependence directly) and each with one persistence parameter for a slider: power utility with persistent consumption growth (persistence $\varphi_g$); Bansal–Yaron recursive preferences, Table 2 columns 1 and 2 (persistence $\varphi_g$; columns 3 and 4 add stochastic volatility: include them only if Appendix A.7 gives a closed form you can check, and say which you did); ratio habit, Table 3 column 2 (persistence $\varphi_x$); the loglinear difference habit, Table 3 column 3; Campbell–Cochrane, whose entropy is $(1-\rho)(1-\varphi_s) - b/2$ and whose horizon dependence is zero by construction (pdf p. 21; persistence $\varphi_s$, and a doc comment on why $H$ stays at zero as it moves); jumps, Table 4 columns 1–3 (persistence $\varphi_h$ of the jump intensity). Write each model's parameters in Backus, Chernov & Zin's monthly units, and where Chapters 37–39 use the same model, give the mapping to the parameters of `habit.ts`, `longRunRisk.ts` or `disasters.ts` in a doc comment.
- `dataHorizonDependence(params, maturities, preset)`: $H(n) = -\mathbb{E}[y^{(n)}_t - y^{(1)}_t]$ in monthly units at $n = 1, \dots, 120$ months, from `gswMonthlyCurve` on `gsw-svensson-parameters`, with Newey–West standard errors, on the presets "all months" and "1985-11 to 2011-12"; and the paper's band of ±0.001 at 60 months (pdf p. 8). Name two limits in code comments: GSW fit coupon bonds, so the one-month yield is the least reliable point (as `bonds.ts` says); and these are nominal yields, while the models price real bonds (pdf p. 4).
Reuse `lognormalEntropy`, `jumpEntropy` and `entropyBoundEstimate` from `entropy.ts`, `gswMonthlyCurve`, the Newey–West code of `ols.ts` and the RNG helpers; do not copy them.

Notation. Add rows to the Part XIII table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: $I(n)$ and $H(n)$ ($I$ is the identity matrix); the moving-average coefficients $a_j$ and their partial sums $A_j$ ($a$ is a regression intercept, and $A_n$ is the affine bond intercept of Part XII); the lag operator $B$ (the beta matrix $B$ and the bond loadings $B_n$; for example write $L$ only if §3's uses of $L$ allow it, or avoid the operator in prose); the paper's $\rho$ (utility curvature; §3's $\rho$ is the Campbell–Shiller constant), $\alpha$ (risk aversion; §3's $\alpha$ is a pricing error), $\beta$ (time discount; §3's $\beta$ is only an exposure), $\theta = a_1/a_0$ (the parameter vector $\theta$), $v$, $w_t$, $\chi_j$, $\varphi_x$, $\varphi_s$, $\varphi_h$ and $b_1$. Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: an iid SDF has $H(n) = 0$ and multiperiod entropy $n$ times the one-period value; for a seeded ARMA(1,1) SDF, bond prices from the pricing recursion $q^{(n)}_t = \mathbb{E}_t[M_{t+1}q^{(n-1)}_{t+1}]$ (computed in the test from the conditional normal) give mean yield spreads with $H(n) = -\mathbb{E}[y^{(n)} - y^{(1)}]$, eq. (10), to 1e-10; `vasicekCalibration` reproduces $a_0$ and $a_1$ of pdf p. 10 within their printed digits; each preset reproduces its entropy and 60-month horizon dependence in Tables 2–4 within the tables' rounding (state any you cannot reach, with the reason); Campbell–Cochrane's entropy equals half the conditional variance of `habitLogSdf` at the steady state of `campbellCochraneParameters`, converted to monthly units, to a stated tolerance; and pinned values of $H(n)$ at 12, 60 and 120 months on the committed data for both presets. Out of scope: chapters, widgets, and edits to files other than those named.

Where jobs run: unit tests on small made-up data and the committed GSW file, seconds, on the MacBook. Nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome has a table of every model preset with our entropy and 60-month horizon dependence next to Backus, Chernov & Zin's Tables 2–4 (pdf pp. 45–47), marked as theirs, and explains each gap and the ratio-habit inconsistency.
- The outcome states $H(n)$ at 12, 60 and 120 months on our data for both presets, against the paper's ±0.001 band.
- `docs/STYLE_GUIDE.md` §3 Part XIII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/horizonDependence.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
