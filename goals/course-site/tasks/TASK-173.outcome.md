# TASK-173 outcome: entropy across horizons, horizon dependence in the data, and the model presets

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/horizonDependence.test.ts` has 14 tests covering all 11 exported functions
  (`maSdf`, `arma11Coefficients`, `vasicekCalibration`, `powerUtilitySdf`, `recursiveSdf`, `ratioHabitSdf`,
  `differenceHabitSdf`, `campbellCochraneHorizon`, `jumpHorizon`, `dataHorizonDependence`, and the methods each
  profile returns). Each test states its reference value. `npm test`: 102 files, 1213 tests passed,
  `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports `Result (289 files): 0 errors`; the build completes.
- [x] The outcome has a table of every model preset next to Backus, Chernov & Zin's Tables 2–4, and explains each
  gap and the ratio-habit inconsistency. Evidence: "Model presets against Tables 2–4" below.
- [x] The outcome states $H(n)$ at 12, 60 and 120 months on our data for both presets, against the ±0.001 band.
  Evidence: "Horizon dependence in the data" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIII table has rows for the new symbols. Evidence: 11 rows after the
  $\pi_{\mathrm{J}}$ row; "New symbols" below lists each with the clash it avoids.
- [x] `git status --short` before the commit showed only `src/lib/finance/horizonDependence.ts`, its test,
  `docs/STYLE_GUIDE.md` and this file.

## Summary

### What

`src/lib/finance/horizonDependence.ts` adds:

- `maSdf(weights)`: one-period entropy $\omega_0^2/2$ (through `lognormalEntropy`), multiperiod entropy, $I(n)$,
  $H(n)$, mean log excess bond returns and mean yield spreads of a moving-average log SDF, eqs. (12)–(14).
- `arma11Coefficients` and `vasicekCalibration`, which solves $\omega_0$ in closed form (the spread is linear in it).
- Model presets, each with one persistence for a slider: power utility ($\phi_x$), recursive preferences
  ($\phi_x$, with $\rho_U$ by the fixed point of Appendix A.9), ratio and difference habits ($\phi_X$),
  Campbell–Cochrane ($\phi_s$, $H \equiv 0$) and jumps with a moving intensity ($\phi_{\mathrm{J}}$; entropy through
  `jumpEntropy` plus the intensity term, $H(n)$ by Appendix A.8, re-derived in the doc comment).
- `dataHorizonDependence`: $H(n) = -\mathbb{E}[y^{(n)}_t - y^{(1)}_t]$ per month from `gswMonthlyCurve`, with
  Newey–West errors from `serialCovariance` (36 lags, since spreads are persistent), on two samples, and the band
  `horizonDependenceBand`. Code comments name the two limits (the one-month GSW yield is an extrapolation; nominal
  yields against real models).

All parameters are in Backus, Chernov & Zin's monthly units; doc comments map them to `bkyParameters`,
`campbellCochraneParameters` and Chapter 37's $\bar S$, and say why Chapter 39's disasters do not map.
The paper's working-paper name "time dependence", $\mathcal{T}(n)$, is reported in the file header.
`entropyBoundEstimate` was not needed by any function here, so it is not imported.

### Model presets against Tables 2–4 (pdf pp. 45–47)

Columns marked **BCZ** are Backus, Chernov & Zin's printed values, not ours. All per month.

| Preset | Source | Our entropy | **BCZ** entropy | Our $H(60)$ | **BCZ** $\mathcal{T}(60)$ |
|---|---|---|---|---|---|
| Vasicek (`vasicekCalibration`) | pdf p. 10 | $\omega_0 = 0.1950$ | $a_0 = 0.1953$ | −0.0010 | −0.001 (target) |
| Power utility | Table 2, col. 1 | 0.0026 | 0.0026 | 0.0304 | 0.0305 |
| Recursive, Bansal–Yaron 1 | Table 2, col. 2 | 0.0629 | 0.0631 | 0.0041 | 0.0042 |
| Ratio habit | Table 3, col. 2 | 0.0091 | 0.0091 | −0.0086 | −0.0086 |
| Difference habit | Table 3, col. 3 | 0.0365 | 0.0365 | −0.0258 | −0.0258 |
| Campbell–Cochrane | Table 3, col. 4 | 0.0115 | 0.0231 | 0 | 0 |
| Power utility, no jump | Table 4, col. 1 | 0.0023 | 0.0023 | 0 | 0 |
| Power utility, i.i.d. jump | Table 4, col. 2 | 0.0040 | 0.0051 | 0 | 0 |
| Persistent jump risk | Table 4, col. 3 | 0.8380 | 0.5193 | 0.2366 | −0.0002 |

Gaps:

1. **Vasicek.** Their 0.1953 is our formula at a 60-month spread of 0.0010018, which rounds to their 0.001.
   $|\omega_1| = 8.78 \times 10^{-4}$ and $\omega_1/\omega_0 = -0.0045$ match.
2. **Power utility and Bansal–Yaron 1.** Within 1–2 units of the last printed digit: $\rho_U = 0.9954$ matches,
   $\omega_c(\rho_U) = 5.2062$ against 5.2054. The printed inputs ($\gamma_1 = 0.1246$, $v^{1/2} = 0.0072$) are
   rounded; the small gaps are consistent with that.
3. **Ratio habit.** Our $H(60) = -0.0086$ is Table 3's value with $\chi_0 = 1 - \phi_x = 0.25$. The text (pdf p. 19)
   says −0.0025 for the same $\chi_0$; that needs $\chi_0 \approx 0.043$ (tested). The table's
   $\theta = -0.2250$ is right; the text's $\theta = \rho\chi_0/(\rho - 1)$ drops the sign.
4. **Difference habit.** Matches. The text (pdf p. 20) says entropy rises "to 0.0104", which no parameter gives.
5. **Campbell–Cochrane.** The paper prints $\mathbb{E}L_t = (1-\rho)(1-\phi_s) - b/2$ (pdf pp. 20–21), but its own
   line above gives $(\rho-1)^2[1+\lambda]^2v/2 = [(1-\rho)(1-\phi_s) - b]/2$. We use the second: it equals half
   the conditional variance of `habitLogSdf` at the steady state of `campbellCochraneParameters` to 1e-12 (the
   test the spec asks for). Table 3's 0.0231 is exactly twice ours. $H(n) = 0$ at every $\phi_s$: the risk-free
   rate is constant by construction ($b = 0$), so the mean yield curve is flat.
6. **i.i.d. jump.** As found in TASK-172: the printed 0.0051 uses the total variance of consumption growth in the
   normal term.
7. **Persistent jump risk.** Two gaps. (a) With $\rho = 0$ (IES 1), eq. (21) makes $b_1 = \beta = 0.999$ exactly,
   so $\eta(b_1) = 0.43$; the table's $\eta(b_1) = 0.3419$ and entropy 0.5193 hold at $b_1 = 0.997$, Table 2's
   $\beta$ (tested to 0.002). (b) Their $\mathcal{T}(60) \approx 0$ holds only if the intensity's jump term in the
   bond recursion uses $k(\alpha)$ instead of $k(\alpha - 1)$, the SDF's own jump loading on pdf p. 23. With
   $\alpha - 1$, the short rate falls when the intensity rises, and $H(60) = +0.24$. We re-derived Appendix A.8's
   formula and keep the model's loading; the preset uses the printed parameters. The test pins ours and checks
   $H(2)$ by hand.
8. **Table 2, columns 3–4 (stochastic volatility) are left out.** Appendix A.7 (square-root volatility) gives
   only the value function, with no entropy or $\mathcal{T}(n)$ to check. The table uses the linear-volatility formulas
   of Appendices A.6 and A.8 instead.

### Horizon dependence in the data

$H(n) = -\mathbb{E}[y^{(n)}_t - y^{(1)}_t]$ per month from the GSW Svensson parameters, Newey–West standard errors
with 36 lags in brackets. Band (pdf p. 8): $|H(60)| \le 0.001$.

| Sample | Months | $H(12)$ | $H(60)$ | $H(120)$ | Inside ±0.001 at 60? |
|---|---|---|---|---|---|
| `all`, 1985-11 to 2026-09 | 479 | −0.00016 (0.00007) | −0.00074 (0.00017) | −0.00124 (0.00023) | yes |
| `bcz`, 1985-11 to 2011-12 | 306 | −0.00026 (0.00008) | −0.00100 (0.00018) | −0.00155 (0.00025) | yes, at the edge (−0.000998) |

The mean nominal curve slopes up, so $H(n) < 0$. On the paper's years the 60-month value sits right on their band,
a mean spread of 1.2% a year. Adding 2012–2026, years of flat or inverted curves, pulls it to −0.00074. At 120 months
both samples are outside ±0.001; the paper's band is stated only at 60 months.

### New symbols (`docs/STYLE_GUIDE.md` §3, Part XIII table)

| Symbol | Paper's symbol | Clash it avoids |
|---|---|---|
| $M_{t,t+n}$ | $m_{t,t+n}$ | $m$ is a log here |
| $I(n)$, $H(n)$ | $\mathcal{T}(n)$ (working paper), $H(n)$ (article) | Always with an argument: not the identity $I$, the indicator $I_{B,t-1}$ or the rotation $H$ |
| $\omega_j$, $\Omega_j$, $\bar m$; $\omega_1/\omega_0$ | $a_j$, $A_j$, $\log m$; $\theta$ | $a$ is an intercept; $A_n$ the affine intercept, $A_0$–$A_2$ Chapter 38's loadings, $A$ the VAR matrix; $\theta$ the GMM vector. Always indexed, so not the wealth share or angle $\omega$ |
| $\varepsilon_t$ (Ch. 48) | $w_t$ | Weights $w$, log wealth $w_t$, the volatility shock $w_{t+1}$ |
| none (sums instead) | lag operator $B$ | The beta matrix $B$ and loadings $B_n$; $L$ is the lag count, the entropy and the eigenvalue matrix |
| $\gamma$, $\psi$, $\delta$ | $\alpha = 1-\gamma$, $\rho = 1 - 1/\psi$, $\beta$ | $\alpha$ a pricing error, $\rho$ the Campbell–Shiller constant, $\beta$ an exposure |
| $\sigma_{\mathrm{N}}$ (Ch. 48) | $v^{1/2}$ | $v_{t+1}$ the Part XII state shock |
| $\omega_{c,j}$, $\omega_{X,j}$ | $\gamma_j$, $\chi_j$ | $\gamma$ risk aversion; $\chi_t$ Chapter 34's factor and $\chi^2$ |
| $\phi_x$, $\phi_X$, $\phi_s$, $\phi_{\mathrm{J}}$ | $\phi_g$, $\phi_x$, $\phi_s$, $\phi_h$ | Their $\phi_x$ is Chapter 38's $\phi_x$; $h$ is the habit weight |
| $\pi_{\mathrm{J},t}$, $\omega_{\mathrm{J},0}$, $\varepsilon_{\mathrm{J},t}$ | $h_t$, $\eta_0$, $w_{ht}$ | $h$ the habit weight, $\eta_{t+1}$ Chapter 38's shock |
| $\rho_U$ | $b_1$ | $b$ an SDF loading or slope, $b_D$ a disaster size |

### Other findings

- The recipe of Appendix A.9 applied to Bansal, Kiku & Yaron's $\phi_e = 0.038$ gives $\gamma_1 \approx 0.02$, not
  Table 2's 0.1246. So the paper's persistent component is larger than Chapter 38's. Noted in `powerUtilitySdf`.
- The preset sliders: power utility and recursive move $\phi_x$ at fixed $\gamma_1$ and $v$; the habits move $\phi_X$
  with $\chi_0 = 1 - \phi_X$ (Chan–Kogan weights that sum to one); jumps move $\phi_{\mathrm{J}}$ at fixed $\eta_0$.

### Verified revision and where jobs ran

Rebased on `origin/main` at `eac7b1e` (which brings TASK-174's Chapter 49 rows; the Chapter 48 rows sit before
them and every row is kept). `npm ci`, `npm test` (102 files, 1213 tests) and `npm run build` (0 errors) pass on
the branch head. All runs were on the MacBook: unit tests on made-up data and the committed
`gsw-svensson-parameters` file, seconds each. Nothing ran on the cluster or the CEMFI PC. No pages changed, so no
screenshots were needed.

### Proposed follow-ups

- Chapter 48 should cite Campbell–Cochrane's entropy as 0.0115 (or explain 0.0231), and the persistent-jump
  column with both gaps above.
- If the chapter wants Table 2's stochastic-volatility columns, a library task can add Appendix A.8's
  volatility terms with linear $v_t$.
