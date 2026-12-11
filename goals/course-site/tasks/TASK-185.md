---
id: TASK-185
title: 'Library: portfolio choice under the predictive distribution, estimation risk across horizons, and a real-time Bayesian investor'
milestone: M-16
state: approved
depends_on: [TASK-184]
delivery: pr
---

## Why


SC-7 and M-16. Chapter 51 asks how a portfolio changes when the investor does not know the mean and the predictability of returns. It compares weights from the predictive distribution with plug-in weights, shows how estimation risk grows with the horizon, and runs a Bayesian investor in real time against the plug-in investor of Chapter 13. `src/lib/finance/outOfSample.ts` has expanding-window forecasts, the mean–variance weight and certainty-equivalent gains; the Bayesian posterior and predictive distribution come from the Bayes library, so this task waits for it.

## Scope


Add `src/lib/finance/bayesPortfolio.ts` and its test file. Read first: the entries of chapters 13 and 51 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Part III table and the Part XIV table the Bayes library added), the `goyal-welch-monthly` and `ff3-monthly` rows of `docs/DATA.md`, `src/lib/stats/bayes.ts` (from the library task this task depends on), `src/lib/finance/outOfSample.ts` (`goyalWelchPredictors`, `expandingForecasts`, `oosR2`, `cumulativeSquaredErrorDifference`, `meanVarianceWeight`, `certaintyEquivalentGain`), `src/components/plots/oosSample.ts` (how chapter 13 runs the race), `src/lib/math/quadrature.ts` and `src/lib/math/rng.ts`.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesKortewegPolson2014.pdf` (working paper of 10 January 2012; cite the 2014 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page) with `pdftotext -layout`, and cite pages in doc comments for anything you take from it: the predictive regression, eq. (1), pdf p. 5; why plug-in estimates understate uncertainty, pdf p. 6; the models (the CV, CV-OLS and CV-CM cases are the ones this library builds), pdf p. 8; the investor's problem, eqs. (8)–(11), pdf pp. 10–11, with the weight caps −2 and +3 and annual rebalancing, pdf p. 11; the predictive distribution, eqs. (12)–(13), pdf p. 11; certainty-equivalent yields and Sharpe ratios, pdf pp. 11–12; the data, 1927–2007, eq. (14), pdf p. 12; the training-sample prior, pdf p. 13; predictive kurtosis and predictive volatility across horizons, pdf p. 17; the CE yields of Table 1 and their discussion, pdf pp. 22–23 (for example CE yields of about 4.75% to 5% for the CV-CM model and −7% for the CV model at one month, with $\gamma = 4$, pdf p. 22). The paper's stochastic-volatility and drifting-coefficient models need particle filters: leave them out and say so in a doc comment.

Units. One period is one month; returns are monthly log excess returns of the market, as in eq. (14), from `goyal-welch-monthly` (state its columns and the construction, and convert once, through one helper); CE yields are annualised, in percent.

Functions:
- `iidPredictive(prior, returns)`: the Student t predictive distribution of next month's excess return under i.i.d. normal returns with unknown mean and variance, and `horizonPredictive(prior, returns, k)`: the mean and variance of the $k$-month cumulative excess return under the posterior, showing that the variance per month rises with $k$ because the unknown mean is common to every month (derive the closed form in a doc comment and give the plug-in counterpart).
- `myopicWeight(predictive, gamma)`: $w = \mathbb{E}[R^e]/(\gamma\,\mathrm{Var}(R^e))$ under a given distribution; `powerUtilityWeight(predictive, gamma, horizon, bounds)`: the weight that maximises expected power utility of terminal wealth, eqs. (8)–(11), by quadrature over the predictive distribution, with the caps of pdf p. 11 as defaults; and `estimationRiskWeights(prior, returns, gamma, horizons, sampleLengths)`: the optimal weight with and without estimation risk on a grid of horizons and sample lengths, for chapter 51's widget.
- `bayesianPredictiveRegression(prior, rows, predictor, options)`: the CV model of JKP in real time: at each month the conjugate posterior of eq. (1) from data known then (`sequentialConjugateRegression`), the predictive t distribution of next month's return, the plug-in OLS forecast (CV-OLS) and the no-predictability forecast (CV-CM), with a training-sample prior as on pdf p. 13 (state the training window). Output the forecasts in the shape that `oosSample.ts` and `cumulativeSquaredErrorDifference` already use, so `OOSRace` can show the Bayesian investor as one more racer.
- `realTimeInvestors(run, gamma, options)`: monthly weights and portfolio returns of the three investors (Bayesian with predictability, plug-in OLS, Bayesian without predictability), their CE yields and Sharpe ratios on two named presets: JKP's sample (1930–2007, after the 1927–1929 training years) and the full committed sample; reuse `certaintyEquivalentGain` for the CE arithmetic.
- `seededSampleLength(seed, params, T)`: a seeded i.i.d. world in which the true mean is known, to show how the Bayesian and the plug-in weights converge as the sample grows.
Reuse `conjugateRegression`, `sequentialConjugateRegression`, the t distribution, `expandingForecasts`, `meanVarianceWeight`, `certaintyEquivalentGain`, the quadrature and the RNG helpers; do not copy them.

Notation. Add rows to the Part XIV table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: JKP's $\omega$ for the weight (§3's weight is $w$), $\alpha$, $\beta$ for the regression (§3's $\alpha$ is a pricing error and $\beta$ an exposure; Part III already writes the predictive regression: use its symbols), $T$ for the horizon (§3's $T$ is the sample size; for example $k$ for the horizon, and say so), $\theta$ (the GMM parameter vector), $W$, $U$, $\gamma$, and the CE yield. Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `iidPredictive` matches a seeded Monte Carlo over the posterior within three standard errors, and its variance exceeds the plug-in variance by the closed-form factor; `horizonPredictive` matches a seeded Monte Carlo of $k$-month sums at $k = 1, 12, 120$; `powerUtilityWeight` equals the myopic weight to 1e-3 for a normal distribution with small variance and $\gamma = 1$ case handled as log utility, and respects the caps; with a flat prior and a long sample the Bayesian weight tends to the plug-in weight; `bayesianPredictiveRegression`'s forecast with a near-flat prior equals the expanding OLS forecast of `expandingForecasts` to 1e-6; and pinned values on the committed data for both presets: the CE yields and Sharpe ratios of the three investors at $\gamma = 4$ and one month, and the posterior mean and 99% interval of the slope at the end of each preset. Out of scope: chapters, widgets, the stochastic-volatility and drifting-coefficient models, and edits to files other than those named.

Where jobs run: unit tests on seeded simulations and the committed `goyal-welch-monthly` and `ff3-monthly`, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets our CE yields at $\gamma = 4$ and one month next to JKP's Table 1 (pdf p. 23), marked as theirs, and says why they may differ (dividend yield from `goyal-welch-monthly` against CRSP, sample, prior, the models left out).
- `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/bayesPortfolio.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
