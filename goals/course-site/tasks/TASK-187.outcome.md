# TASK-187 outcome: Bayesian pricing with many predictors, R² as J/N rises, and the ridge panel on portfolios

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/bigDataLearning.test.ts` has 29 tests covering all 9 exported functions
  (`martinNagelEconomy`, `shrinkageMatrix`, `inSampleTest`, `outOfSampleTest`, `asymptoticR2`, `r2Curve`,
  `oosRiskPremiumEstimate`, `crossValidatedPenalty`, `portfolioPanel`); each test states its reference value and band.
  `npm test`: 110 files, 1389 tests passed, `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports "Result (308 files): 0 errors", and the build completes.
- [x] The outcome sets our simulated in-sample and out-of-sample R² curves next to Martin & Nagel's Figure 3 (journal
  p. 166), marked as theirs, and states the measured time of one `r2Curve` call. Evidence: the sections "Next to
  Figure 3" and "Time of one r2Curve call" below.
- [x] The outcome states the portfolio-panel R² at J = 1, 12, 60, 120, in and out of sample. Evidence: the section
  "Portfolio panel" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the clash
  it avoids. Evidence: 17 rows from $X$ to $\xi$ in the Part XIV table, between the Chapter 51 and Chapter 54 rows
  of main, which are all kept; the section "New symbols" below.
- [x] `git status --short` shows only `src/lib/finance/bigDataLearning.ts`, its test, `docs/STYLE_GUIDE.md` and this
  file. Evidence: `git diff --name-only origin/main...HEAD` lists exactly these four files.

## Summary

### What

`src/lib/finance/bigDataLearning.ts` implements Martin & Nagel (2022, JFE 145), citing journal pages:

- `martinNagelEconomy(seed, { N, J, theta, periods, priorScale })`: $X$ scaled to $\operatorname{tr}X'X = NJ$ (eq. 1),
  $g$ drawn from the prior, $\Delta y_s = Xg + e_s$, the posterior after $t$ periods through
  `normalRegressionPosterior` (eq. 2), prices, the realised return of every period, and the three parts of
  $r_{t+1}$ (eq. 8).
- `shrinkageMatrix(economy)`: $\Psi_t$ of eq. (7) from the eigendecomposition of eq. (4).
- `inSampleTest` and `outOfSampleTest`: OLS of $r_{t+1}$ on $X$ (eq. 9), $R^2_{\text{IS}}$, adjusted $R^2$, the
  $F$-test (`fSurvival`), $T_{\text{re}}$ (eq. 12), $r_{\text{IS}}$, and the forward $r_{\text{OOS}}$ of eq. (19)
  with $R^2_{\text{OOS}}$.
- `asymptoticR2(psi, theta, t, { N, size })`: $\mu_\zeta$ and $\sigma^2_\zeta$ (eqs. 17–18), the $R^2$ limits, the
  rejection rate of eq. (16), and the rejection probability of the normal approximation (15).
- `r2Curve(seed, { N, theta, periods }, jGrid, priorScale)`: $R^2_{\text{IS}}$, adjusted, and $R^2_{\text{OOS}}$
  against $J$, pooled over `r2CurveDraws` = 40 seeded draws. It works in the eigenbasis of eq. (4). Because
  $e \sim N(0, I)$ and the prior is proportional to $I$, the statistics depend on $X$ only through its eigenvalues.
  One Jacobi eigendecomposition per $(seed, N, J)$ serves every prior, $\theta_g$ and $t$, with no inverse. The doc
  comment names the limit: the shortcut needs $\Sigma_e = I$ and an isotropic prior (Assumption 4).
- `oosRiskPremiumEstimate(economy, lambda)` (eqs. 20–21) and `crossValidatedPenalty(economy, lambda?)`
  (eqs. 22–26).
- `portfolioPanel(ff25, J, options)`: the paper's empirical design (pp. 171–172), scaled down to the 25 size–value
  portfolios. Its doc comment says that the paper uses CRSP stocks, and it names the limit of $N = 25$.

It reuses `normalRegressionPosterior`, `fSurvival`, `solve`, `matMul`, `transpose`, `identity`, `symmetricEigen`,
`cdf`, `invCdf`, `normalRng` and `ff25Returns`. The tests also use `ols`, `inverse` and `loadSeries`. The header
cites `ridgeSdf` and `crossValidatedR2` for the link to Chapter 30, without copying them.

The closed forms are checked three ways:
1. Eqs. (17)–(18) match a 200,000-node Marchenko–Pastur quadrature to 1e-9.
2. The adjusted $R^2$ matches the values read off Figure 3a.
3. The rejection rate passes the paper's statement that it exceeds 0.015 for $\psi > 0.4$ (p. 162).

### Next to Figure 3

Martin & Nagel's Figure 3a (p. 166, $N = 1000$, $\theta = 1$) plots the adjusted in-sample $R^2$ against $J$ for
$T = 1, \dots, 4$ periods of learning. The rows marked **theirs** are read off that figure by pixel (about ±0.005);
it has no out-of-sample curve. **Ours, simulated** is `r2Curve` at $N = 200$ with $J = 200\,\psi$. It is the mean of
10 seeds × 40 draws = 400 draws; its standard error is at most 0.004, and 0.011–0.017 at $J/N = 0.9$, where
$N - J = 20$ amplifies the noise tenfold. **Ours, closed form** is `asymptoticR2`.

Adjusted in-sample $R^2$, by $J$ at $N = 1000$ (that is, $\psi = J/1000$):

| $T$ | Source | 100 | 200 | 300 | 500 | 700 | 900 |
|---|---|---|---|---|---|---|---|
| 1 | Martin & Nagel, Fig. 3a (**theirs**) | 0.084 | 0.140 | 0.179 | 0.227 | 0.254 | 0.270 |
| 1 | Ours, simulated | 0.082 | 0.139 | 0.173 | 0.215 | 0.248 | 0.277 |
| 1 | Ours, closed form | 0.083 | 0.139 | 0.178 | 0.227 | 0.254 | 0.270 |
| 2 | Martin & Nagel, Fig. 3a (**theirs**) | 0.045 | 0.082 | 0.110 | 0.151 | 0.176 | 0.193 |
| 2 | Ours, simulated | 0.043 | 0.080 | 0.106 | 0.144 | 0.181 | 0.203 |
| 2 | Ours, closed form | 0.045 | 0.082 | 0.111 | 0.152 | 0.178 | 0.194 |
| 3 | Martin & Nagel, Fig. 3a (**theirs**) | 0.032 | 0.059 | 0.081 | 0.115 | 0.139 | 0.154 |
| 3 | Ours, simulated | 0.029 | 0.056 | 0.076 | 0.106 | 0.141 | 0.162 |
| 3 | Ours, closed form | 0.031 | 0.058 | 0.081 | 0.116 | 0.139 | 0.153 |
| 4 | Martin & Nagel, Fig. 3a (**theirs**) | 0.025 | 0.046 | 0.064 | 0.093 | 0.113 | 0.126 |
| 4 | Ours, simulated | 0.022 | 0.043 | 0.059 | 0.084 | 0.117 | 0.136 |
| 4 | Ours, closed form | 0.024 | 0.045 | 0.064 | 0.093 | 0.114 | 0.127 |

Our simulated in-sample and out-of-sample $R^2$ (same 400 draws, $N = 200$). Figure 3 has no out-of-sample panel:

| $T$ | | 100 | 200 | 300 | 500 | 700 | 900 |
|---|---|---|---|---|---|---|---|
| 1 | $R^2_{\text{IS}}$ | 0.174 | 0.311 | 0.421 | 0.607 | 0.774 | 0.928 |
| 1 | $R^2_{\text{OOS}}$ | 0.002 | 0.002 | 0.001 | −0.003 | −0.004 | −0.006 |
| 2 | $R^2_{\text{IS}}$ | 0.139 | 0.264 | 0.374 | 0.572 | 0.754 | 0.920 |
| 2 | $R^2_{\text{OOS}}$ | −0.001 | −0.003 | −0.003 | −0.002 | −0.003 | −0.003 |
| 4 | $R^2_{\text{IS}}$ | 0.120 | 0.234 | 0.341 | 0.542 | 0.735 | 0.914 |
| 4 | $R^2_{\text{OOS}}$ | −0.001 | −0.002 | −0.002 | −0.002 | −0.002 | −0.003 |

The standard error of $R^2_{\text{OOS}}$ is at most 0.005, so every entry is zero within it, as Proposition 6 says.
The literal economy at $N = 1000$ agrees with the closed forms within three standard errors of its draws at
$J/N = 0.1, 0.5, 0.9$; that is the test. Its $F$-test rejects in every draw at $J/N = 0.5$, with $p < 10^{-6}$. At
$J/N = 0.9$, one draw has $p = 0.065$, because the $F$-test estimates the variance from only $N - J = 100$
residuals (footnote 5). So the Proposition 4 check at $J/N \ge 0.5$ uses $T_{\text{re}}$, which exceeds 5 in every
draw. At $N = 1000$, $J = 100$, $T = 4$, the $F$-test rejects in 43% of 60 draws. The normal approximation gives
52%, and Figure 3b reads about 50%.

### Time of one r2Curve call

Measured on the MacBook, with other agents running, for $N = 100$, `jGrid` = 5, 10, …, 95 (19 values) and
`periods` = 1:

- The first call with a given seed and $N$ takes **922 ms**: one Jacobi eigendecomposition per $J$, kept in memory.
- A call that changes only `priorScale` (a slider move) takes **10 ms**. One that changes `periods` and the prior
  takes 24 ms.

A widget can draw on mount and redraw on every slider move. The cold cost grows like $J^3$: 0.1 s at $J = 100$ and
1 s at $J = 200$. So the doc comment advises keeping $N$ near 100.

### Portfolio panel

`portfolioPanel` on `ff25-size-bm-monthly` sliced at 2026-08:

- The predictors are the simple returns at lags 2 to $J+1$, each demeaned and scaled to unit standard deviation
  across the 25 portfolios each month. The dependent return is demeaned the same way.
- Every $J$ predicts the same months, 1936-08 to 2026-08 (27,025 portfolio-months).
- The rolling out-of-sample return starts 1956-08, after the first 240-month OLS window.
- $R^2_{\text{OOS}} = \sum r_{t+1}'X_{t+1}h_t / \sum r_{t+1}'r_{t+1}$: the out-of-sample portfolio of eq. (19) as a
  share of the cross-sectional mean square.
- The ridge penalty is a multiple of the mean diagonal of the training $X'X$, chosen by leave-one-year-out
  cross-validation (footnote 10).

| $J$ | $R^2_{\text{IS}}$ (pooled OLS) | $R^2_{\text{OOS}}$ (rolling OLS) | Ridge penalty | Cross-validated $R^2$ | Ridge in-sample share ($r_{\text{CV}}$) |
|---|---|---|---|---|---|
| 1 | 0.163% | 0.180% | 0.316 | 0.132% | 0.124% |
| 12 | 0.550% | 0.474% | 0.562 | 0.381% | 0.371% |
| 60 | 1.717% | 0.523% | 1.778 | 0.474% | 0.655% |
| 120 | 3.077% | 1.100% | 1.778 | 0.797% | 1.202% |

The in-sample $R^2$ rises almost linearly with $J$. The out-of-sample $R^2$ rises far less, from 0.18% to 1.10%, so
the wedge grows from nothing at $J = 1$ to 2 points at $J = 120$. At $J = 120$ the cross-validated ridge share
(1.20%) is close to the out-of-sample share (1.10%), the data's version of eq. (26). The paper reports the same on
CRSP stocks (p. 172). The tests pin $R^2_{\text{IS}}$, $R^2_{\text{OOS}}$ and the penalty to 1e-10.

### New symbols

All rows are in the Part XIV table of `docs/STYLE_GUIDE.md` §3.

| Symbol (paper's) | Clash it avoids |
|---|---|
| $X$ ($X$) | No date, so not the payoff $X_{t+1}$ or the habit $X_t$. Chapter 31's blocks come with $K_X$, $K_Y$. The Bayesian regression's $X$ has one row per month; this one has one row per asset. |
| $J$ ($J$) | The GMM statistic $J$ of Part VI does not appear in Chapter 53, which says so in words. Upright $\mathrm{J}$ marks jumps. |
| $y_t$, $\Delta y_t$, $\overline{\Delta y}_t$ ($y_t$, $\Delta y_t$, $\overline{\Delta y}_t$) | A vector, so not log labour income $y_t$ (Chapter 14) or the forecast rate $y_t$ (Chapter 54). Not a yield $y^{(n)}_t$, which carries a maturity. |
| $e_t$, $\bar e_t$ ($e_t$, $\bar e_t$) | The noise $e$ of the Part XIV regression rows; not the fitted residual $\varepsilon$. Not Chapter 19's 2×3 residual; Chapter 54's $e_{t,t+h}$ has two dates. |
| $g$; $\tilde g_t$, $V_t$ ($g$, $\tilde g_t$, $D_t$) | No subscript or a tilde, so not the GMM moments $g_T(\theta)$, $g_t$. $V_t$ is Part XIV's $V_T$ with $\sigma^2 = 1$. |
| $\theta_g$ ($\theta$) | $\theta$ is the GMM parameter vector, so it keeps its subscript, as $\theta_{\text{EZ}}$ does. |
| $\psi$ ($\psi$) | The EIS $\psi$ of Part X does not appear in Chapter 53, which says so. Not $\Psi_t$, which is dated. |
| $\ell_j$; $Q$, $L$ ($\lambda_j$, $\Lambda$) | $\lambda$ is a risk premium; eigenvalues are $\ell$ with $Q$, $L$, as in Chapter 6. |
| $\Psi_t$ ($\Gamma_t$) | $\Gamma_\beta$, $\Gamma_\alpha$ are the IPCA maps of Chapter 32. Dated, so not Chapter 31's $\Psi$. |
| $P_t$; $r_{t+1}$ ($p_t$; $r_{t+1}$) | $p_t$ is a log price, so prices are $P_t$. $r_{t+1}$ is a log return in §3; Chapter 53 says its $r_{t+1}$ is a price change. |
| $h_{t+1}$ ($h_{t+1}$) | A dated $J$-vector, so not the habit weight $h$ (Chapter 37) or log human capital $h_t$ (Chapter 14). |
| $\zeta_{j,t}$; $\mu_\zeta$, $\sigma^2_\zeta$ ($\zeta_{i,t}$; $\mu$, $\sigma^2$) | Two subscripts, so not the Shanken $\zeta$. $\mu$, $\sigma$ are a return's mean and standard deviation, so they take the subscript $\zeta$. |
| $T_{\text{re}}$ ($T_{re}$) | The upright label separates it from the sample size $T$. |
| $r_{\text{IS},t+1}$, $r_{\text{OOS},t+1}$, $r_{\text{CV},t+1}$ (same) | Upright labels name the slopes, as $e$ and $f$ do in $R^e$ and $R^f$. |
| $R^2_{\text{IS}}$, $R^2_{\text{OOS}}$ (none) | Not $R^2_{OS}$, Chapter 13's forecast $R^2$, nor $R^2_{CV}$ of Chapter 30. |
| $\lambda$, premia ($\gamma$) | $\gamma$ is risk aversion only; $X$ plays the role of betas, so the premium is $\lambda$, as in §3. |
| $\xi$, $\xi^*$ ($\xi$, $\xi^*$) | Bare, with no hat and no date, so not Part VIII's slopes $\hat\xi_{t+1}$. Not $\nu_2$, the ridge penalty on $b'b$ of Chapter 30. |

### Deviations

- `asymptoticR2(psi, theta, t, { N = 1000, size = 0.05 })` takes an optional fourth argument for the rejection
  probability at $J = \psi N$. Its $R^2$ limits are ratios of the limits of $\mathbb{E}\,h'X'Xh$ and
  $\mathbb{E}\,r'r$, which I derived from Propositions 2, 3 and 5; the paper does not state the ratio.
- The second argument of `oosRiskPremiumEstimate` is named `lambda`, after the style-guide symbol $\lambda$ (the
  paper's $\gamma$). `crossValidatedPenalty` takes the same optional `lambda`, so it can be checked with premia in
  returns. `theta` keeps the spec's name and is $\theta_g$ in the notation.
- Extra exports: `shrinkageMatrix` (eq. 7, tested against the direct form), `r2CurveDraws` (the stated number of
  draws) and `panelPenalties` (the default grid). The economy takes an optional `priorScale`, so the literal
  economy can be checked against `r2Curve` with the wrong prior.
- $R^2_{\text{OOS}}$ is the out-of-sample portfolio return as a share of $r'r$. It is the same form as
  $R^2_{\text{IS}}$, which equals the uncentered OLS $R^2$. It is not Chapter 13's forecast $R^2$, which the noise in
  $h_s$ drives far below zero. `r2Curve` pools numerator and denominator over its draws, as the panel pools months:
  a mean of per-draw ratios is biased below zero at small $N$.
- `crossValidatedPenalty` predicts each left-out period with the slopes of each other single period, as eq. (24)
  does. In the sample, its first-order condition makes $r_{\text{CV}}$ equal $r_{\text{OOS}}$ exactly, and the test
  checks this to 1e-12. The meaningful check is that both recover $\lambda'X'X\lambda/N$ on average over 300 draws
  (eq. 21), within three standard errors. Pooling the other periods' returns would break eq. (26): averaging lowers
  the noise in the slopes, so it would pick too little shrinkage.
- The economy gets $\tilde g_t$ from `normalRegressionPosterior`. For the earlier periods it uses the ridge form of
  eq. (6) with `solve`, which the test shows is identical, to avoid one $J \times J$ inverse per period.
- `portfolioPanel` uses simple returns by default; squared returns are an option. Every $J$ predicts the months
  after 121 lags (`maxJ` = 120), so the $R^2$ values are comparable across $J$.

### Where jobs ran

All jobs ran on the MacBook, on one core:
- unit tests on seeded simulations and the committed `ff25-size-bm-monthly`;
- the Figure 3 table, 13 s;
- the timing runs.

The $N = 1000$ tests take about 36 s within the 50 s test file. Nothing read CRSP, option or tick data, and
nothing went to the cluster or the CEMFI PC.

### Verified revision

`npm ci`, `npm test` and `npm run build` exit 0 on the branch head of this PR, rebased on `origin/main` at
`ece04c5` (TASK-189).

### Proposed follow-ups

None.
