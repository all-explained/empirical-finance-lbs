# TASK-174 outcome: dividend strips library

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
  Evidence: `src/lib/finance/dividendStrips.test.ts` has 26 tests, one or more for each export: `lucasStrips` (sum of
  12,000 strips = $G/(1-G)$ to 1e-10; eq. 9 closed form; Monte Carlo of $\mathbb{E}_t[M_{t,t+n}D_{t+n}]/D_t$ at
  $n$ = 1, 12, 60 within 3 SE; premium $\gamma\sigma_c^2$ to 1e-15), `shortTermAsset` and `shortTermAssetFromFutures`
  (same price on a consistent chain to 1e-12), `steepener` (planted months 13–24 to 1e-10), `stripStrategyReturns`
  (both returns $= G^{-1}D_{t+1}/D_t - 1$ in the Lucas economy to 1e-12), `seededOptionChain` and `stripFromChain`
  (planted price to 1e-10 without noise; within 0.1 with quote noise of 0.05, 20 seeds), `gormsenModel`/`gormsenDefaults`
  (Table X values), `gormsenVariant`, `gormsenLogSdf` ($\mathbb{E}_t[M_{t+1}] = e^{-r^f}$ by 30³-point Gauss–Hermite to
  1e-12), `gormsenLoadings` (eq. 22 to 1e-12; Monte Carlo of eq. 17 at $n$ = 1, 3, 6 within 3 SE; the one-month step
  of eq. 17 by quadrature to 1e-12 at $n$ up to 120; the signs of pdf pp. 32–33), `gormsenStrips` and `INDEX_TRUNCATION`
  (index = plain sum to 40,000 months to 1e-9; eqs. 18, 25, 27; eq. 4 = eq. 27 along a path to 1e-12; premia = mean
  simulated one-month excess returns within 3 SE), `simulateGormsen`, `termPremiumRegression` and
  `yieldSpreadRegression` (planted slopes to 1e-12; the long path inside Table X, Panel B), `shillerCycle` (pinned
  percentiles 21.46, 42.11, 69.82 on `shiller-monthly`). `npm test`: 100 files, 1189 tests passed, including
  `tests/notation.test.ts`.
- [x] `npm run build` passes (`astro check` reports 0 errors).
  Evidence: `npm ci` exits 0; `npm run build` exits 0, `astro check` reports "Result (285 files): 0 errors, 0 warnings,
  1 hint" (an unused import in `src/lib/finance/news.ts`, not touched here), and 46 pages are built.
- [x] The outcome compares our figures with Gormsen's Table X, Panel B, and explains any gap. Evidence: the table below.
- [x] The outcome states the time of one `gormsenStrips` call and the truncation of the index sum. Evidence: the
  Timing and truncation section below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIII table has rows for the new symbols. Evidence: nine rows, listed below.
- [x] `git status --short` shows only the four files. Evidence: before the commit it lists
  `M docs/STYLE_GUIDE.md`, `?? goals/course-site/tasks/TASK-174.outcome.md`, `?? src/lib/finance/dividendStrips.test.ts`
  and `?? src/lib/finance/dividendStrips.ts`.

## Comparison with Gormsen's Table X, Panel B (pdf p. 31)

Defaults: Table X, Panel A, with $\sigma_{d,1} = 0.10/\sqrt{12}$, $x_d = 0.1$ and $r^f = 4.5\%$ a year. "One long path"
is one seeded path of 120,000 months (seed 49), the path the tests use. "Ours, 100-year samples" repeats Gormsen's
design: 1,000 seeded paths of 1,200 months (seeds 1000–1999), with the median and the 2.5–97.5% range. The columns
marked "Gormsen" are his numbers, not ours. Strip maturities are 24 months (his 2-year claim), 60 and 12 months.

| Statistic | One long path | Ours, 100-year samples | Gormsen, simulated | Gormsen, empirical |
|---|---|---|---|---|
| $\mathbb{E}[R^{\text{mkt}}_{t\to t+12} - R^{D,(24)}_{t\to t+12}]$ | −0.001 | 0.000 [−0.012; 0.013] | 0.00 [−0.013; 0.013] | −0.037 |
| $b_{\Delta R}$, market less 24 months [$\beta^{\text{Mkt},2}_1$] | 0.240 | 0.258 [0.132; 0.389] | 0.29 [0.15; 0.45] | 0.16 |
| $b_{\Delta\mathit{ey}}$, 60 and 12 months [$\gamma^{5,1}_1$] | 1.040 | 1.098 [0.636; 1.652] | 1.10 [0.58; 1.76] | 1.6 |
| $b_{\mathit{ys}}$, 60 and 12 months [$\varphi^{5,1}_1$] | −0.201 | −0.199 [−0.227; −0.170] | −0.15 [−0.18; −0.11] | −0.33 |
| $\mathbb{E}[R^{\text{mkt}}_{t\to t+12}]$, excess | 0.015 | 0.017 [−0.009; 0.043] | 0.03 [0.01; 0.06] | 0.02 |
| $\sigma(R^{\text{mkt}}_{t\to t+12})$ | 0.202 | 0.200 [0.178; 0.226] | 0.27 [0.26; 0.28] | 0.27 |

The average term premium, the slope of eq. 2 and the yield share match his medians. Three figures do not:

1. **Average market excess return, 1.7% against his 3%.** The model's own premium for the market is close to his: the
   far-strip premium at $\bar x$ is 2.8% a year (he imposes 3%), and the mean one-month market excess return × 12 on
   the long path is 2.5%. The one-year return compounds 12 monthly returns. A rise in $x^D_t$ lowers this month's
   return and raises the expected returns of the following months, so the monthly returns are negatively correlated,
   and that cuts the mean one-year return by about 1 point.
2. **Volatility of the market return, 0.20 against his 0.27.** The same mean reversion: the monthly standard deviation
   × √12 is 0.24 on the long path, but the one-year return's is 0.20. His 0.27 is closer to the annualised monthly
   figure. He may have annualised monthly returns, but the paper does not say how it aggregates the market return.
3. **Cyclicality of the yield spread, −0.20 against his −0.15** (our range [−0.23; −0.17] overlaps his [−0.18; −0.11]).
   The slope divides by $\mathrm{Var}(dp_t)$. Our $dp_t$ comes from the full sum of monthly strips, a third of whose
   value lies beyond 100 years, and has a standard deviation of 0.18. If his index $dp_t$ is about 30% more volatile,
   for example because he builds it some other way, the slope falls to −0.15. The paper does not say how he builds
   the index in simulation, so this explanation is not confirmed.

His data are claims to a year's dividends; ours are claims to one month's dividend, as in his model and his
measurement equation (27). The figures above were computed on the MacBook in about 5 seconds, from a scratch script
in `/tmp` that is not committed.

## Timing and truncation

One `gormsenStrips` call over maturities 1 to 120 months takes 0.046 ms (mean of 1,000 calls after 200 warm-up calls,
Apple M2 Pro, Node through Vitest; an earlier run gave 0.064 ms). That is far below one 16 ms frame, so a widget can redraw on every slider move.

The index sum runs explicitly to `INDEX_TRUNCATION` = 1,200 months (100 years). The rest is a geometric series in
closed form: beyond that point the loadings have converged, so each further strip is worth $e^{\Delta A^D_\infty}$
times the one before, with $\Delta A^D_\infty = -0.00089$ a month at the defaults. A plain truncation would be wrong:
strips beyond 100 years hold 33.5% of the index ($P/D$ = 1,050 monthly dividends at $\bar x$). $B^{D,x}_n$ converges
at the rate $\phi_x + \lVert\boldsymbol\sigma_x\rVert = 0.979$ a month, so the error left at 1,200 months is about 1e-11. A test
checks the index against a plain sum over 40,000 months to 1e-9.

## Notation added to §3, Part XIII

| Symbol | Paper's symbol | Clash it avoids |
|---|---|---|
| $P^{D,(n)}_t$, $R^{D,(n)}_{t+1}$ | curriculum $P^{(n)}_t$; Gormsen $P^n_t$ | $P^{(n)}_t$ is a zero-coupon bond |
| $P^{D,(1:n)}_t$, strike $K$ | vBBK $P_{t,T}$, strike $X$ | a subscript pair reads as two dates; $X_{t+1}$ is a payoff; §3 writes the strike $K$ |
| $\mathit{ey}^{(n)}_t$, $\mathit{ys}^{(n,m)}_t$ | curriculum $e^{(n)}_t$; Gormsen $e^n_t$, $s^{n,m}_t$ | $e_{t+1}$ is a residual or shock; $s$ is a state or share; $\mathit{sp}^{(n)}_t$ is the Treasury spread |
| $z^D_t$, $\phi^D_z$, $\mu_d$ | $z_t$, $\varphi_z$, $\mu_g$ | $z_t$ is the conditional state of Chapters 22–23; $\varphi$ is the NIPA filter weight; $g$ is the GMM moment |
| $x^D_t$, $\bar x^D$, $\phi^D_x$, $x^D_d$ | $x_t$, $\bar x$, $\varphi_x$, $x_d$ | $x_t$ is a predictor, Chapter 38's long-run risk and the Part XII bond state |
| $\boldsymbol\sigma_d$, $\boldsymbol\sigma_z$, $\boldsymbol\sigma_x$, $\boldsymbol\varepsilon_{t+1}$, $\boldsymbol\sigma^{D,(n)}$ | $\sigma_d$, $\sigma_z$, $\sigma_x$, $\varepsilon_{t+1}$, $V^{n-1}$ | $\sigma$ is a standard deviation; $\varepsilon_{t+1}$ a scalar residual; $V$ a variance |
| $A^D_n$, $B^{D,z}_n$, $B^{D,x}_n$, $\Delta A^D_\infty$ | $A_n$, $B^z_n$, $B^x_n$ | the bond loadings $A_n$, $B_n$ of Part XII |
| $\lambda^{D,(n)}_d$, $\lambda^{D,(n)}_{x,t}$ | $\lambda_d$, $\lambda_{x,t}$ | $\lambda_k$ is a factor risk premium; $\lambda_t$ the conditional market premium |
| $b_{\Delta R}$, $b_{\mathit{ys}}$, $b_{\Delta\mathit{ey}}$ | $\beta^{n,m}_1$, $\varphi^{n,m}_1$, $\gamma^{n,m}_1$ | $\beta$ is an exposure; $\varphi$ the NIPA filter weight; $\gamma$ risk aversion |

The Lucas benchmark uses the existing $\delta$, $\gamma$, $\mu_c$, $\sigma_c$ (van Binsbergen et al. write $\beta$, $g$,
$\sigma$) and adds no symbol.

## Summary

What: `src/lib/finance/dividendStrips.ts` contains:

- the Lucas strips (eqs. 5–9 of van Binsbergen, Brandt & Koijen), with a doc comment on why every strip earns $\gamma\sigma_c^2$;
- the short-term asset from options (eq. 3) and from futures (eq. 4);
- the steepener (eq. 10) and the two strategy returns (eqs. 11–12);
- a seeded option chain priced by `blackScholes` on the index less the present value of planted dividends (the
  escrowed-dividend model), and the median across strikes of the parity prices;
- Gormsen's model: defaults from Table X, loadings from eqs. 20–22, strip prices, premia and equity yields
  (eqs. 18, 25, 27), the index as the sum of all strips, a seeded path, the regressions of eqs. 2 and 8 and Table II;
- the two single-factor variants, each tied to its row of Table I;
- `shillerCycle`, for the chapter's cycle slider.

It reuses `blackScholes`, `seededSmile`, `smileVolatility`, `ols` (Newey–West), `matMul`/`transpose`, `normalRng` and
the `Valuation` type of `shillerValuation`.

Deviations:

1. **`shillerCycle` ranks deviations, not levels.** At $\bar x$ the model's index yields 1.1% a year. Shiller's history
   centres on 3.8%. So the level of the model's $dp_t$ would put the whole ±3 standard deviation grid in Shiller's
   bottom 4%, and a cycle slider would not move. The function compares the model's $dp_t$ less its value at
   $(0, \bar x)$ with Shiller's $dp_t$ less its sample mean. Then ±3 standard deviations of $x^D_t$ span the 21st to
   the 70th percentile. The doc comment names this limit.
2. **The dividend-risk premium is slightly negative past 53 months.** Gormsen imposes a positive dividend-risk
   premium at every maturity (pdf p. 31). That needs $\sigma_{z,1} \ge -(1-\phi_z)\sigma_{d,1} = -0.173/100$, and the
   printed value −0.18/100 is just past this bound. With the printed defaults, the premium is negative from $n$ = 54
   months, at most −0.14% a year at the long end. We keep the printed values, and the doc comment and a test record
   this. The signs that pp. 32–33 state all hold: $A_n$, $B^z_n$, $B^x_n$, the decreasing dividend-risk premium, and
   the positive, rising discount-rate premium.
3. **The multi-step Monte Carlo of eq. 17 stops at 6 months.** Beyond that, $M_{t,t+n}$ is lognormal with a
   log-variance above 1, so a sample mean is biased low and its standard error is unreliable. At 36 months, 200,000
   paths gave 0.79 against the exact 0.95. The recursion is checked instead by Gauss–Hermite quadrature of the
   one-month step of eq. 17 at every maturity up to 120 months, to 1e-12.

Where jobs ran: everything on the MacBook (seeded unit tests, the committed `shiller-monthly`, the static build).
Nothing reads CRSP, option or tick data.

Verified revision: the commit that adds this file. Proposed follow-ups: remove the unused `Matrix` import in
`src/lib/finance/news.ts`, the one `astro check` hint.
