---
id: TASK-187
title: 'Library: Bayesian pricing with many predictors, in-sample and out-of-sample predictability as J/N rises, and the ridge panel on portfolios'
milestone: M-16
state: approved
depends_on: [TASK-184]
delivery: pr
---

## Why


SC-7 and M-16. Chapter 53 shows that when investors must learn how many characteristics predict cash flows, returns look predictable in sample even though investors use their information well, while out-of-sample tests keep their meaning. That needs Martin & Nagel's economy (the posterior mean, the realised returns, and in-sample and out-of-sample $R^2$ as $J/N$ rises), its link to cross-validated ridge regression, and a small version of their test on data. The posterior with a normal prior comes from the Bayes library, so this task waits for it; `src/lib/finance/shrinkage.ts` has the shrinkage SDF of Chapter 30, which this library cites but does not fork.

## Scope


Add `src/lib/finance/bigDataLearning.ts` and its test file. Read first: the entries of chapters 30 and 53 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Factor models table, the Part VII and Part VIII tables, and the Part XIV table the Bayes library added), the `ff25-size-bm-monthly` and `ff3-monthly` rows of `docs/DATA.md`, `src/lib/stats/bayes.ts` (`normalRegressionPosterior`, from the library task this task depends on), `src/lib/finance/shrinkage.ts` (`ridgeSdf`, `crossValidatedR2`, and how Chapter 30 cross-validates), `src/lib/stats/pca.ts`, `src/lib/math/linalg.ts` and `src/lib/math/rng.ts`.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/MartinNagel2021.pdf` (the published 2022 *Journal of Financial Economics* article behind an LSE cover page; journal page = pdf page + 152) with `pdftotext -layout`, and cite journal pages in doc comments for anything you take from it: Assumptions 1–4 and the normalisation $\mathrm{tr}\,X'X = NJ$, eq. (1), pdf pp. 5–6; the posterior mean as a ridge estimator, Proposition 1 and eq. (2), pdf p. 6; the eigendecomposition and the shrinkage matrix, eqs. (4)–(7), pdf pp. 6–7; realised returns, Proposition 2 and eq. (8), pdf p. 7; in-sample tests as $J/N \to \psi$, Propositions 3–5 and eqs. (11)–(19), pdf pp. 8–10; out-of-sample tests, Proposition 6, pdf p. 11; risk premia from out-of-sample moments, eqs. (20)–(21), and cross-validated penalised regression, eqs. (22)–(26), pdf pp. 12–13; the simulation design ($N = 1000$, $\theta = 1$, $X$ standard normal), pdf p. 13, and Figure 3, pdf p. 14; the empirical design (past simple and squared returns as predictors, demeaned and standardised each month, leave-one-year-out cross-validation), pdf p. 19. Their data are CRSP stocks: this library uses the 25 size–value portfolios instead; say so in a doc comment.

Functions:
- `martinNagelEconomy(seed, { N, J, theta, periods })`: a seeded economy under Assumptions 1–4: $X$ normalised as eq. (1), $g$ drawn from the prior, cash-flow growth, the investors' posterior mean $\tilde g_t$ (eq. (2), through `normalRegressionPosterior`), prices and realised returns, eq. (8), with its three parts (under-reaction, noise, the new shock) reported separately.
- `inSampleTest(economy)` and `outOfSampleTest(economy)`: the econometrician's OLS regression of $r_{t+1}$ on $X$, its $R^2$ and adjusted $R^2$, the $F$-test (reuse `fSurvival`), the in-sample portfolio return, and the out-of-sample portfolio return of eq. (19); and `asymptoticR2(psi, theta, t)`: the closed forms of Propositions 3–6 for the same quantities.
- `r2Curve(seed, { N, theta, periods }, jGrid, priorScale)`: in-sample and out-of-sample $R^2$ against $J$, averaged over a stated number of seeded draws, with a prior-tightness parameter for the widget slider; keep one call fast enough to redraw on a slider move (state the time; use the eigendecomposition of eq. (4) so a new $J$ or prior needs no new matrix inverse, and name that shortcut's limit).
- `oosRiskPremiumEstimate(economy, gamma)`: the risk-premium component recovered from out-of-sample returns, eqs. (20)–(21), and `crossValidatedPenalty(economy)`: the penalty $\xi$ of eq. (22) chosen by leave-one-period-out cross-validation, with the check of eq. (26).
- `portfolioPanel(ff25, J, options)`: a small version of the paper's empirical test on `ff25-size-bm-monthly`: for each portfolio and month, the predictors are its simple (and, by option, squared) returns at lags 2 to $J+1$, demeaned and standardised across portfolios each month; a pooled ridge panel regression with leave-one-year-out cross-validation; and in-sample against out-of-sample (rolling) $R^2$ as $J$ grows. With $N = 25$ the panel is far from the paper's $N$: name the limit in a code comment.
Reuse `normalRegressionPosterior`, `fSurvival`, the eigendecomposition of `src/lib/math/linalg.ts`, the PCA helpers and the RNG helpers; cite `ridgeSdf` and `crossValidatedR2` in a doc comment for the link to Chapter 30, without copying them.

Notation. Add rows to the Part XIV table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: their $X$ (the $N \times J$ characteristics; §3 has the payoff $X_{t+1}$, the habit $X_t$ and Part VIII's block $X$), $J$ (the GMM $J$ statistic), $g$ and $\tilde g_t$ (the moment function $g_T(\theta)$), $\theta$ (the GMM parameter vector), $\psi = J/N$ (§3's $\psi$ is the elasticity of intertemporal substitution), $\lambda_j$ (eigenvalues; §3 writes $\ell_k$), $\Psi_t$, $\xi$ (Part VIII's slopes $\hat\xi_{t+1}$), $\gamma$ (risk premia here; §3's $\gamma$ is risk aversion only), $y_t$ and $e_t$. Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: the posterior mean equals the ridge solve with penalty $J/(\theta t)$ (eq. (6)) to 1e-10, and the eigen form of eq. (7) equals the direct form to 1e-10; expected realised returns are zero across seeded draws of $g$ within three standard errors (Proposition 2); at $N = 1000$, `inSampleTest` and `outOfSampleTest` averaged over seeded draws match `asymptoticR2` within a stated band at $J/N = 0.1, 0.5, 0.9$; the in-sample $F$-test rejects at the rates of Proposition 4 within a stated band; out-of-sample $R^2$ averages zero; `crossValidatedPenalty` satisfies eq. (26) within a stated band; and pinned values of in-sample and out-of-sample $R^2$ on `ff25-size-bm-monthly` at $J = 1, 12, 60, 120$. Out of scope: chapters, widgets, sparsity and excess-shrinkage extensions (Sections 5–6 of the paper), CRSP data, and edits to files other than those named.

Where jobs run: unit tests on seeded simulations and the committed `ff25-size-bm-monthly`, seconds, on the MacBook. If the $N = 1000$ tests take more than a minute, shrink the number of seeded draws, not $N$, and state the band that results. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets our simulated in-sample and out-of-sample $R^2$ curves next to Martin & Nagel's Figure 3 (journal p. 166), marked as theirs, and states the measured time of one `r2Curve` call.
- The outcome states the portfolio-panel $R^2$ at $J = 1, 12, 60, 120$, in and out of sample.
- `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/bigDataLearning.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
