---
id: TASK-205
title: 'Library: the broker-dealer leverage factor, the capital ratio factor, and their two-pass tests on equity and Treasury portfolios'
milestone: M-18
state: approved
depends_on: [TASK-203]
delivery: pr
---

## Why


SC-7 and M-18. Chapter 58 builds Adrian, Etula & Muir's leverage factor (seasonally adjusted log changes of broker-dealer leverage, with the SDF $M = 1 - b\,\mathit{LevFac}$) and He, Kelly & Manela's capital ratio factor (AR(1) innovations over the lagged ratio), and tests both in the cross-section. The two-pass machinery exists in `crossSection.ts` and the R² interval of Lewellen, Nagel & Shanken in `skeptical.ts`; what is missing is the factor construction, the quarterly test panels and the pricing summaries both papers report. It reads the three datasets of the data task, so it waits for it.

## Scope


Add `src/lib/finance/intermediaryFactors.ts` and `src/lib/finance/intermediaryFactors.test.ts`. Read first: the entries of chapters 17, 18, 26, 28 and 58 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the SDF table, the Bonds and the term structure table, the Part XVI table if the intermediary-model library has added it, and the Probability and statistics table), `docs/DATA.md` (the rows the data task added), `src/lib/finance/crossSection.ts` (`famaMacBeth`, `shankenCorrection`, `crossSectionalRegression`), `src/lib/finance/timeSeriesTests.ts`, `src/lib/finance/skeptical.ts` (`r2ConfidenceInterval`), `src/lib/finance/mimicking.ts`, `src/lib/finance/bonds.ts` (`gswMonthlyCurve`, `logPrices`), `src/lib/stats/ols.ts`, `src/lib/data/series.ts` and `src/components/plots/capmSample.ts` (how the 25 portfolios are read).

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdrianEtulaMuir2014.pdf` (New York Fed Staff Report 464, July 2010, revised September 2013; cite the 2014 *Journal of Finance* article and name staff-report pdf pages; printed page = pdf page − 2) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/HeKellyManela2018.pdf` (NBER working paper 21920, January 2016; cite the 2017 *Journal of Financial Economics* article, keyed HeKellyManela2018 as `docs/READINGS.md` explains; printed page = pdf page − 2) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments. AEM: leverage, eq. (4), pdf p. 10; the 1968 start, the factor as seasonally adjusted log changes with quarterly dummies estimated in real time on an expanding window, eq. (5), pdf p. 12; the SDF and the two-pass test, eqs. (6)–(9), pdf pp. 14–15; returns in percent a year (quarterly times 4) and the sample 1968Q1–2009Q4, pdf p. 17; the 41-asset results (intercept 12 basis points, adjusted R² 77%), pdf pp. 18–19, and Table III, pdf p. 48; the price of risk of 62% a year and why noise in a non-traded factor inflates it (the variance ratio of about 6 and a traded price near 10%), pdf p. 20; the 25 size and book-to-market portfolios (price of risk 56%, adjusted R² 74%), pdf p. 21, and Table V, pdf p. 50; Treasury portfolios, Table VI, pdf p. 51. HKM: the capital ratio, eq. (1), the marginal value of wealth, eq. (2), and the two-factor model, eq. (3), pdf pp. 10–12; the primary-dealer capital ratio, eq. (6), and the factor $\eta^\Delta_t = u_t/\eta_{t-1}$ with AR(1) coefficient 0.94, pdf p. 15; the time-series and cross-sectional regressions, eqs. (7)–(8), pdf p. 19; Table 5 (FF25: price of capital risk 0.07 a quarter, $R^2$ 0.53; all portfolios 0.09), pdf p. 53, and the risk-premium arithmetic, pdf p. 20; the AEM factor in the same test, Table 8 (FF25: 0.14, $R^2$ 0.70), pdf p. 56; the sign contrast with AEM, pdf p. 6.

Functions. Quarterly returns are compounded from monthly decimals; name the frequency and unit of each output in its doc comment.
- `brokerDealerLeverage(series)`: eq. (4) from `fred-broker-dealer-quarterly`; `leverageFactor(leverage, dates, options)`: eq. (5), log changes adjusted with quarterly dummies on an expanding window ("real time"), and the full-sample variant; say in a doc comment that the current Financial Accounts vintage differs from the authors' (their 1970Q1 leverage is 16.6, today's file gives 13.3; a planner's check found a correlation of 0.55 between raw log changes and the published factor over 1970–2012), so the rebuilt factor is a teaching reconstruction and the published one is used for replication.
- `capitalRatioFactor(ratio, options)`: the AR(1) by `ols` and $u_t/\eta_{t-1}$, with the option to fix the AR(1) coefficients (the readme in the data says the published extension keeps the paper's).
- `quarterlyPanel(...)`: quarterly excess returns of the 25 size and book-to-market portfolios (`ff25-size-bm-monthly` and `ff3-monthly`), the market excess return, and the quarterly holding-period excess returns of zero-coupon Treasuries of maturities 1 to 10 years from `gsw-svensson-parameters` through `gswMonthlyCurve`, aligned with a factor on a common sample; state the sample each asset class covers.
- `intermediaryTest(panel, factor, options)`: the two-pass test of AEM eqs. (8)–(9) and HKM eqs. (7)–(8), through `famaMacBeth` and `shankenCorrection` (do not write the regressions again): prices of risk with Fama–MacBeth and Shanken $t$-statistics, the intercept, the cross-sectional $R^2$ and adjusted $R^2$, MAPE, and the $R^2$ interval from `r2ConfidenceInterval`; with or without the market; with or without the intercept; by asset class and pooled. `sdfFromPriceOfRisk(...)`: the $b$ of $M = 1 - b f$ implied by a price of risk.
- `factorMimicking(...)`: the projection of a non-traded factor on the test returns (through `mimickingPortfolio` of `mimicking.ts`), the variance ratio of the factor to its mimicking portfolio, and the traded price of risk, to show AEM's pdf p. 20 point.
Reuse `famaMacBeth`, `shankenCorrection`, `r2ConfidenceInterval`, `ols`, `gswMonthlyCurve` and the series loaders; do not copy them. Name every shortcut's limit in a code comment (for example the quarterly compounding of monthly risk-free rates and the zero-coupon bonds standing in for CRSP's maturity portfolios).

Notation. Add rows to the Part XVI table of §3 (create it after the Part XV table if the intermediary-model library has not added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: broker-dealer leverage and the leverage factor (AEM write $\text{Leverage}^{BD}_t$ and $\mathit{LevFac}_t$; the curriculum writes $\Delta\log\text{Lev}_{t+1}$), the capital ratio $\eta_t$ and its factor $\eta^\Delta_t$ (Chapter 22's SDF intercept $\eta_t$ and Chapter 38's shock $\eta_{t+1}$), the AR(1) coefficient (HKM's $\rho$; the Campbell–Shiller $\rho$), the innovation $u_t$ (Chapter 38's dividend shock $u_{t+1}$), the marginal value of wealth $\Lambda_t$ (Chapter 37's $\Lambda(s_t)$ and Part XII's $\Lambda_0$, $\Lambda_1$), the prices of risk $\lambda_\eta$, $\lambda_W$ and the betas $\beta_\eta$, $\beta_W$ (§3's $\lambda$ and $\beta$, which may fit; say so), and aggregate wealth $W_t$ (the GMM weighting matrix $W$; Chapter 14's and Chapter 51's $W_t$). The curriculum writes the SDF as $m_{t+1} = a - b\,\Delta\log\text{Lev}_{t+1}$, but §3 reserves $m$ for the log SDF and writes linear SDFs as $M_{t+1} = 1 - b'(f_{t+1} - \mathbb{E}f)$; use §3 and report the mismatch in the outcome. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `brokerDealerLeverage` equals eq. (4) by hand on three raw rows to 1e-12; `leverageFactor` with dummies on a series with a planted seasonal pattern removes it to 1e-10, and the real-time variant at the last date equals the full-sample variant to 1e-12; `capitalRatioFactor` on `hkm-capital-quarterly` over 1970–2012 has an AR(1) coefficient within 0.02 of 0.94 (HKM pdf p. 15) and a correlation above 0.99 with the published factor; `intermediaryTest` on a seeded one-factor economy recovers the planted price of risk within three standard errors, and with the published capital factor on the quarterly 25 portfolios over 1970Q1–2012Q4 gives a price of capital risk within 0.02 of 0.07 a quarter and an $R^2$ within 0.10 of 0.53 (HKM Table 5, pdf p. 53), and with the published AEM factor a price within 0.04 of 0.14 and an $R^2$ within 0.10 of 0.70 (HKM Table 8, pdf p. 56); if a replication misses its tolerance, report the gap and its likely cause (French data vintage, compounding) rather than tune. Pin the results the chapter will use, each on a named sample: both factors' prices of risk, $t$-statistics, $R^2$ and its interval on the 25 portfolios and on the Treasury portfolios, and the betas of the 25 portfolios on the capital factor (the `SMLPlot` preset). Out of scope: chapters, widgets, the He–Krishnamurthy model, new datasets, and edits to files other than those named.

Where jobs run: unit tests on committed aggregate series and small seeded panels, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the replicated prices of risk and $R^2$ beside HKM Tables 5 and 8 (pdf pp. 53 and 56) and AEM Table V (pdf p. 50), marked as theirs, and reports the correlation of the rebuilt leverage factor with the published one.
- `docs/STYLE_GUIDE.md` §3 Part XVI table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/intermediaryFactors.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
