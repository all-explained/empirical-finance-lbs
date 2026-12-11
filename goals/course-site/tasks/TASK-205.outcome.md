# TASK-205 outcome: the broker-dealer leverage factor, the capital ratio factor and their two-pass tests

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: `npm test` exited 0, "Test Files 128 passed (128)", "Tests 1670 passed (1670)", with
  `tests/notation.test.ts` among them. `intermediaryFactors.test.ts` has 26 tests. The reference values:
  `brokerDealerLeverage` is checked by hand on three raw rows to 1e-12; `leverageFactor` removes a planted seasonal
  pattern to 1e-10, and its real-time value at the last date equals the full-sample value to 1e-12;
  `capitalRatioFactor` has AR(1) coefficient 0.945 (HKM: 0.94) and correlation 0.99998 with the published factor;
  `hkmQuarterly` matches raw cells; `quarterlyPanel` matches a compounded quarter and a Treasury zero priced by hand
  from `svenssonYield` to 1e-12; `intermediaryTest` recovers a planted price of risk within three Shanken standard
  errors and replicates HKM Tables 5 and 8 (below); `sdfFromPriceOfRisk` solves a 2 × 2 case by hand to 1e-14;
  `factorMimicking` recovers a planted variance ratio of 6 within 0.4.
- [x] `npm run build` passes. Evidence: exit 0, `astro check` "0 errors, 0 warnings", "58 page(s) built",
  "Complete!".
- [x] The outcome sets the replicated prices of risk and $R^2$ beside HKM Tables 5 and 8 and AEM Table V, marked as
  theirs, and reports the correlation of the rebuilt leverage factor with the published one. Evidence: the
  Replication section below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVI table has rows for the new symbols. Evidence: the table, which TASK-204 and
  TASK-206 created while this task ran, now opens with nine Chapter 58 rows and an introductory paragraph; every
  earlier row is kept. The Notation section below lists each symbol with the clash it avoids.
- [x] `git status --short` shows only the four named files. Evidence: before the commit it listed
  `M docs/STYLE_GUIDE.md`, `?? src/lib/finance/intermediaryFactors.test.ts`,
  `?? src/lib/finance/intermediaryFactors.ts`, and this outcome file.

## Replication

Quarterly, the published factors from `hkm-capital-quarterly`, the 25 size and book-to-market portfolios compounded
from French's monthly returns. Theirs are in the columns marked HKM or AEM. t-FM is the Fama–MacBeth t-statistic;
the second t-statistic is Shanken's here, GMM's in HKM's tables and Shanken's in AEM's.

HKM Table 5, FF25 (pdf p. 53), capital factor and market with an intercept, 1970Q1–2012Q4, 172 quarters, per quarter:

| | Ours | t-FM | t-Shanken | HKM | t-FM | t-GMM |
|---|---|---|---|---|---|---|
| Capital $\lambda_\eta$ | 0.0498 | 1.80 | 1.61 | 0.07 | 2.14 | 2.16 |
| Market $\lambda_W$ | 0.0068 | 0.49 | — | 0.01 | 0.81 | 0.78 |
| Intercept | 0.0110 | 0.91 | 0.80 | 0.00 | 0.37 | 0.36 |
| $R^2$ | 0.445 | | | 0.53 | | |
| MAPE, % | 0.37 | | | 0.34 | | |
| RRA, $b = \lambda_\eta/\sigma^2$ | 3.07 | | | 4.21 | | |

The price of capital risk misses the spec's tolerance (0.02) by 0.0002; $R^2$ is within 0.10. Compounding is not the
cause: summed monthly returns give 0.040, further away. The likely cause is the vintage of French's portfolios, which
French revises as CRSP and Compustat data change; HKM built theirs by 2016. Without an intercept the price is 0.0696. The test asserts the gap
(within 0.021) and pins 0.0498, as the spec asks, rather than tuning.

HKM Table 8, FF25 (pdf p. 56), published AEM factor and market with an intercept, same sample, per quarter:

| | Ours | t-FM | t-Shanken | HKM | t-FM | t-GMM |
|---|---|---|---|---|---|---|
| AEM factor | 0.1275 | 2.90 | 2.25 | 0.14 | 3.11 | 2.54 |
| Market | 0.0088 | 0.64 | — | 0.01 | 0.66 | 0.57 |
| Intercept | 0.0082 | 0.69 | 0.53 | 0.01 | 0.69 | 0.56 |
| $R^2$ | 0.625 | | | 0.70 | | |
| MAPE, % | 0.29 | | | 0.27 | | |
| RRA, $b$ | 5.50 | | | 5.88 | | |

AEM Table V, 25 size and book-to-market portfolios (pdf p. 50), percent a year (400 × quarterly). Ours run on
1970Q1–2009Q4 (160 quarters) because the published factor starts in 1970Q1; AEM's sample is 1968Q1–2009Q4:

| | Ours LevFac | AEM LevFac | Ours LevMkt | AEM LevMkt |
|---|---|---|---|---|
| Intercept (t-FM, t-Shanken) | 1.35 (0.33, 0.24) | 1.00 (0.25, 0.18) | 2.55 (0.53, 0.39) | 0.27 (0.06, 0.04) |
| LevFac (t-FM, t-Shanken) | 57.25 (3.10, 2.33) | 55.78 (3.30, 2.34) | 55.51 (2.95, 2.25) | 56.80 (3.27, 2.29) |
| Market (t-FM) | — | — | 3.67 (0.65) | 5.20 (0.95) |
| Adjusted $R^2$ | 0.647 | 0.74 | 0.636 | 0.75 |
| $R^2$ interval | [0.05, 0.78] | [0.70, 1] | [0.14, 0.83] | [0.64, 1] |
| MAPE of the 25 assets | 1.14 | — | 1.13 | — |

The intervals differ in kind: ours is the percentile bootstrap of `r2ConfidenceInterval`, centred on the sample $R^2$;
AEM's is Lewellen, Nagel & Shanken's interval for the true $R^2$ (pdf p. 15). AEM's "Total" MAPE (2.09) counts the
intercept as a pricing error (pdf p. 18), so only our asset MAPE is shown.

AEM's traded price of risk (pdf p. 20): on the 25 portfolios, 1970Q1–2009Q4, the variance ratio of the published
factor to its mimicking portfolio is 4.18 (AEM: about 6, on 41 assets), so the traded price is 57.25/4.18 = 13.7% a
year (AEM: about 10%); the mimicking portfolio's own mean is 10.4% a year.

Rebuilt leverage factor against the published one, 1970Q1–2012Q4 (172 quarters): correlation 0.668 for the real-time
factor (expanding window, AEM's construction), 0.599 for the full-sample adjustment, and 0.554 for the raw log changes.
Today's Financial Accounts vintage gives leverage 13.3 in 1970Q1, against AEM's 16.6. The rebuilt factor is a
teaching reconstruction; every replication uses the published factor.

Rebuilt capital factor: AR(1) coefficient 0.945 over 1970–2012 (HKM fn. 18, pdf p. 15: 0.94), correlation 0.99998
with the published factor over 1970Q2–2012Q4.

### Pinned for Chapter 58

| Sample | Factor | $\lambda$ per quarter | t-FM | t-Shanken | $R^2$ | $R^2$ interval |
|---|---|---|---|---|---|---|
| FF25, 1970Q1–2012Q4, with market and intercept | capital | 0.0498 | 1.80 | 1.61 | 0.445 | [0.041, 0.790] |
| FF25, same | AEM | 0.1275 | 2.90 | 2.25 | 0.625 | [0.131, 0.835] |
| 10 Treasury zeros, 1986Q1–2012Q4 (102 quarters), same | capital | −0.1216 | −2.13 | −1.56 | 0.9992 | [0.904, 1.000] |
| 10 Treasury zeros, same | AEM | −0.1163 | −0.91 | −0.58 | 0.9998 | [0.970, 1.000] |
| 10 Treasury zeros, 1986Q1–2009Q4, AEM Table VI spec (LevFac alone, no intercept) | AEM | 1.022 (408.8% a year) | 2.67 | 0.46 | adj. −0.35 | — |
| Pooled 35 assets, 1986Q1–2012Q4, with market and intercept | capital | 0.0229 | 1.25 | 1.24 | 0.439 | — |

The betas of the 25 portfolios on the capital factor (the `SMLPlot` preset) are pinned in the test; they rise with
book-to-market, from −0.16 (ME3-BM1) to 0.27 (ME5-BM5).

On the Treasury zeros the $R^2$ says little: three coefficients fit ten mean returns that lie almost on a line in
maturity. Both prices are negative on 1986–2012, unlike AEM's 52.90% a year on CRSP maturity portfolios over
1968–2009 (Table VI, pdf p. 51, adjusted $R^2$ 0.78). The samples and assets differ: GSW parameters start in 1985-11,
and zero-coupon bonds stand in for CRSP's portfolios. HKM's "US bonds" (0.08) are 20 Treasury and corporate
portfolios, so they are not comparable either.

## Notation

New rows in the §3 Part XVI table, each with the clash it avoids. Three symbols also have a Chapter 59 meaning in
the same table, so their rows are labelled "(Chapter 58)" and point to the Chapter 59 row:

- $\mathit{Lev}_t$, $\Delta\log\mathit{Lev}_{t+1}$ (AEM's $\text{Leverage}^{BD}_t$; the curriculum's $\text{Lev}$):
  italic letters, so not the lag count $L$ or the eigenvalue matrix $L$.
- $\mathit{LevFac}_{t+1}$ (AEM's symbol): the curriculum's $\Delta\log\text{Lev}_{t+1}$ names the raw change here,
  not the adjusted factor.
- $\eta_t$ (HKM's and the curriculum's): Chapter 22's SDF intercept $\eta_t$ does not appear in Part XVI, and Chapter
  58 must say so; Chapter 38's $\eta_{t+1}$ is an $N(0, 1)$ shock, always dated $t+1$; Chapter 59's $\eta_t$ is a
  wealth shock in dollars.
- $\eta^\Delta_{t+1}$ (HKM's): the plain change is written $\eta_{t+1} - \eta_t$, never $\Delta\eta_{t+1}$.
- $\mu_\eta$, $\phi_\eta$ (HKM's $\rho_0$, $\rho$): $\rho$ is the Campbell–Shiller constant; $\phi$ with a subscript
  is AR(1) persistence, as $\phi_x$.
- $u_{t+1}$ (HKM's): Chapter 38's standard normal dividend shock $u_{t+1}$ and the state shocks $u_t$ of Chapters 50
  and 54 do not appear in Part XVI.
- $\Lambda_t$ (HKM's): dated by a letter, so not Chapter 37's $\Lambda(s_t)$ or Part XII's $\Lambda_0$, $\Lambda_1$;
  HKM's $e^{-\rho t}$ is written $\delta^t$, keeping $\rho$ for Campbell–Shiller, as TASK-204's rows do; Chapter 59's
  $\Lambda_t$ is illiquidity, and each chapter says which it means.
- $W_t$ (HKM's): dated, so not the GMM weighting matrix $W$; Chapter 14's $W_t$ is the same idea; Chapter 51's
  $W_{t+k}$ does not appear in Part XVI; Chapter 59's $W_t$ is speculators' capital.
- $\lambda_\eta$, $\lambda_W$, $\lambda_{\mathit{Lev}}$ and $\beta_{i,\eta}$, $\beta_{i,W}$, $\beta_{i,\mathit{Lev}}$
  (the papers'): they fit §3's $\lambda_k$ and $\beta_{i,k}$; Chapter 38's $\lambda_\eta$ is a price per unit of
  variance, and Chapter 58 must say its own is a premium per unit of beta. The intercept is §3's $\lambda_0$, not
  AEM's $a$ (a predictive intercept) or HKM's $\gamma_k$ (risk aversion).

Mismatch with the curriculum: it writes the SDF as $m_{t+1} = a - b\,\Delta\log\text{Lev}_{t+1}$, but §3 reserves
$m$ for the log SDF. The table's introduction uses §3's $M_{t+1} = 1 - b(\mathit{LevFac}_{t+1} -
\mathbb{E}\,\mathit{LevFac})$. `docs/CURRICULUM.md` is outside this task's files, so it is left as is.

## Summary

- What: `src/lib/finance/intermediaryFactors.ts` with `brokerDealerLeverage`, `leverageFactor`, `capitalRatioFactor`,
  `hkmQuarterly`, `quarterlyPanel`, `intermediaryTest`, `sdfFromPriceOfRisk` and `factorMimicking`; its test file; the
  Part XVI table in `docs/STYLE_GUIDE.md`.
- How: the two-pass test calls `timeSeriesRegressions`, `famaMacBeth`, `crossSectionalRegression`,
  `shankenCorrection` and `r2ConfidenceInterval`; the AR(1) calls `ols`; the Treasury yields come from
  `gswMonthlyCurve`; the mimicking portfolio from `mimickingPortfolio`. No regression is written again. With an
  intercept, the Shanken correction runs on the betas centred across assets (Frisch–Waugh–Lovell, as `identification.ts`
  does), and the intercept's Shanken variance is its Fama–MacBeth variance times $1 + c$.
- Deviations from the spec:
  - `intermediaryTest(panel, options)` takes no separate factor: `quarterlyPanel` already aligns the factor with the
    returns and stores it in the panel, so a second argument could only disagree with it. A test by asset class or
    pooled is a panel built with `assets: ['equity']`, `['treasury']` or both.
  - One extra export, `hkmQuarterly`, reads a published column of `hkm-capital-quarterly` without its null rows.
  - The R² interval exists only with an intercept, because `r2ConfidenceInterval` always fits one.
  - The real-time leverage factor drops the first eight log changes (the first window), so it starts in 1970Q1.
- Limits named in code comments: the risk-free rate is the one-month bill compounded over the quarter; zero-coupon
  bonds stand in for CRSP's maturity portfolios; the 9-month yield of the 1-year bond comes from the GSW fit; GSW
  parameters start in 1985-11, and three missing quarter-end months drop six quarters in 1986–2012 (1991Q1–Q2,
  1992Q4–1993Q1, 2002Q1–Q2).
- Verified revision: the branch head of this PR, rebased on `origin/main` at `96b678d` (after TASK-204 and TASK-206).
- Proposed follow-ups: Chapter 58 should say where $\eta_t$ and $\lambda_\eta$ first appear that they are not
  Chapter 22's and Chapter 38's; `docs/CURRICULUM.md` could write the SDF with $M$ as §3 does.

## Where jobs ran

All on this MacBook: `npm ci`, `npm test` (83 s over the whole suite; this file's 26 tests take about 5 s),
`npm run build`, and the replications, which read only committed aggregate series. Nothing reads CRSP, option or tick
data, so nothing went to the cluster or the CEMFI PC.
