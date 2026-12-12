---
id: TASK-215
title: 'Library: overreacting long-term growth forecasts, the prices they set, the forecast-error and return regressions, and excess volatility'
milestone: M-19
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-19. Chapter 63 links the overreaction of long-term earnings-growth forecasts to excess volatility and return predictability. Bordalo, Gennaioli, La Porta & Shleifer (2024) price the market with the Campbell–Shiller identity under measured beliefs, model beliefs as rational forecasts plus a persistent distortion that grows with news, and show that upward revisions predict both disappointing earnings and low returns. The chapter's `OverreactionSim` widget draws seeded fundamentals, diagnostic forecasts and the price path they create. Analyst forecasts (I/B/E/S) are licensed and not supplied, so the forecasts are seeded; Shiller's data give the real excess-volatility benchmark. `presentValue.ts` has the Campbell–Shiller constants and `expectations.ts` chapter 54's diagnostic forecasters, but nothing prices assets under distorted long-term beliefs. Needs no new data.

## Scope


Add `src/lib/finance/beliefOverreaction.ts` and `src/lib/finance/beliefOverreaction.test.ts`. Read first: the entries of chapters 10, 11, 54 and 63 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Predictability and the Campbell–Shiller decomposition table, the Part XIV table, the Part XVII table if a parallel library has added it, and the Probability and statistics table), `src/lib/finance/presentValue.ts`, `src/lib/finance/news.ts`, `src/lib/finance/expectations.ts` (`diagnosticForecasters`, `cgRegression`), `src/lib/stats/ols.ts` (Newey–West), `src/lib/math/rng.ts` and `src/lib/data/series.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2024.pdf` (NBER working paper 27283, May 2020, revised August 2022; cite the 2024 *Journal of Political Economy* article; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments: the market-level long-term growth forecast, eq. (5) and Figure 1, pdf p. 7; the Campbell–Shiller return, eq. (1), the price under constant required returns and possibly non-rational beliefs, eqs. (2)–(3), the empirical price index, eq. (4), with $\alpha = 0.9774$, $r = 8.48\%$ and $\tilde k = 0.0927$, pdf p. 8; growth beyond ten years at 6.35% and Shiller's rational price with $g = 5.81\%$, footnotes 7–8, pdf p. 9; Table 1 (standard deviation of one-year changes: 14.8% for the price, 0.7% for the rational benchmark, 14.6% for the expectations index, 1982–2020), pdf p. 10; Table 2 (one-, three- and five-year returns on standardised LTG: −0.24, −0.40, −0.43; adjusted R² 9%, 24%, 25%), pdf p. 11, and the Stambaugh-bias check of footnote 11; the model, eqs. (6)–(7), the AR(1) distortion with $\rho < \mu$ and the overreaction parameter $\theta$, pdf pp. 16–17; Proposition 1 and the error regression, eq. (8), Proposition 2 and the return, eq. (9), pdf p. 18; Table 5 (forecast error on ΔLTG −0.84 and lagged LTG −0.22; five-year return on them −0.64 and −0.53; adjusted R² 25% and 31%), pdf pp. 19–20, and the magnitudes 0.13 and 0.17 of five-year log return, pdf p. 21. The firm-level and cross-sectional sections (pdf p. 21 on) are out of scope.

Data. `shiller-monthly` (price, dividend, earnings, CPI), through the series loaders; write no new loading code.

Functions. Rates are decimals a year; say the unit of each output.
- `campbellShillerPrice(beliefs, params)`: eq. (3) for a given path of believed growth rates over a finite horizon and a constant growth after it, with $\alpha$ from `linearisationConstants` of `presentValue.ts` (do not repeat the formula).
- `simulateOverreaction(seed, params, years)`: a seeded annual path of eq. (6) fundamentals, rational forecasts, the distortion $\epsilon_t$ with persistence $\rho$ and shocks $\theta$ times the rational revision (eq. (7)), the long-term forecast, the price of eq. (3) under the distorted and the rational beliefs, and realised returns through eq. (1); defaults chosen and stated so that $\rho < \mu$ and $\theta > -1$ hold, and a check that throws otherwise.
- `errorRegression(path, horizon)` and `returnRegression(path, horizon)`: eq. (8) and the five-year return on the revision and the lagged forecast, as in Table 5, with Newey–West errors through `ols`; `impliedCoefficients(params)`: the population signs and sizes that Propositions 1 and 2 imply, to check the simulation against.
- `excessVolatility(path)`: the standard deviation of one-year price changes under distorted, rational and constant-growth beliefs, as Table 1 sets them; `shillerRationalPrice(shiller, options)`: Shiller's ex-post rational price computed backwards from the last price with actual dividends at a constant discount rate (footnote 8), on `shiller-monthly` annual data, with the volatility of its one-year log changes beside the actual price's.
Reuse `linearisationConstants`, `ols` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the finite forecast horizon, annual steps, the terminal price of the rational benchmark and S&P 500 dividends standing in for earnings forecasts).

Notation. Add rows to the Part XVII table of §3 (create it after the Part XVI table if no Part XVII library has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the long-term growth forecast $\mathit{LTG}_t$ and its revision; the Campbell–Shiller constants (the paper's $\alpha$ and $k$ are §3's $\rho$ and $\kappa$: use §3's and say so), dividend growth $g_{t+1}$ (§3's $\Delta d_{t+1}$), the persistence of fundamentals $\mu$ (§3's mean $\mu$; §3's persistence is $\phi$), the distortion $\epsilon_t$ (§3's residual $\varepsilon$), its persistence $\rho$ (the Campbell–Shiller $\rho$), the overreaction parameter $\theta$ (Chapter 54's $\theta_{\text{DE}}$: say how the two relate), the shocks $v_t$, $u_t$, $\tau_t$, $\eta_t$ and $\omega_t$ (§3's $u_t$, $v_t$; Part XVI's $\eta_t$), and the subjective expectation $\tilde{\mathbb{E}}_t$ (shared with chapter 62; reuse its row if the subjective-premia library has added it). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `campbellShillerPrice` with rational beliefs on a constant-growth path equals the Gordon-growth log price–dividend ratio of the linearised model to 1e-10; with $\theta = 0$ the simulated distortion is zero and the error regression's slopes are zero within three standard errors on a long seeded path; with $\theta > 0$ both regressions' slopes on the revision are negative, matching the signs of `impliedCoefficients` and of Table 5, and with $\theta < 0$ the revision slope turns positive (Prediction 1, pdf p. 19); the distorted price is more volatile than the rational one, and the ratio rises with $\theta$; `shillerRationalPrice` on 1871–2020 is far less volatile than the price, with one-year log-change standard deviations stated in the outcome beside Table 1's 14.8% and 0.7% (marked as theirs: their sample and method differ). Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use: on the default seed and parameters, the regression slopes and $R^2$, the volatility ratio, and the price path's first and last values; on Shiller's data, the two volatilities and the sample. Out of scope: chapters, widgets, firm-level and cross-sectional results, licensed forecast data, and edits to files other than those named.

Where jobs run: unit tests on a committed aggregate series and seeded simulations, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the simulated regression signs and the Shiller volatilities beside Bordalo et al.'s Tables 1 and 5 (pdf pp. 10 and 19–20), marked as theirs, and states the default parameters and why they meet the paper's restrictions.
- `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/beliefOverreaction.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
