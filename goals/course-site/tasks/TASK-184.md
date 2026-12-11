---
id: TASK-184
title: 'Library: normal–normal updating, conjugate Bayesian regression, the Student t predictive distribution and the Kalman filter'
milestone: M-16
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-16. Every chapter of Part XIV updates a belief with Bayes' rule. Chapter 50 updates a belief about the mean return and tracks a drifting mean with the Kalman filter; chapter 51 needs the predictive distribution of a Bayesian regression; chapter 52 learns the mean and persistence of consumption growth with the same regression; chapter 53 prices with the posterior mean of a regression with a normal prior (a ridge estimator); chapter 54 builds rational and diagnostic forecasters on the Kalman filter. `src/lib` has OLS, the AR(1) and VAR helpers, `logGamma` and `regularizedBeta`, but no posterior, no Student t and no filter. One shared library keeps the updating formulas in one place. Needs no data task, so it starts at once.

## Scope


Add `src/lib/stats/bayes.ts` and `src/lib/stats/bayes.test.ts`, and the Student t distribution in `src/lib/math/distributions.ts` with its tests in `src/lib/math/distributions.test.ts`. Read first: the entries of chapters 50 to 54 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Probability and statistics table, the Part III, Part X and Part XIII tables), the `ff3-monthly` row of `docs/DATA.md`, `src/lib/math/distributions.ts` (`logGamma`, `regularizedBeta`), `src/lib/math/linalg.ts`, `src/lib/math/rng.ts`, `src/lib/stats/ols.ts`, `src/lib/stats/var.ts` (`simulateAR1`, `fitAR1` lives in `src/lib/finance/predictive.ts`) and `src/lib/stats/moments.ts`.

Readings. Open with `pdftotext -layout` and cite pages in doc comments for anything you take from them:
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesKortewegPolson2014.pdf` (working paper of 10 January 2012; cite the 2014 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page): the predictive distribution as an average over the posterior, eqs. (12)–(13), and why it has fatter tails and a larger variance than the plug-in distribution, pdf p. 11; conjugate priors trained on 1927–1929, pdf p. 13.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper 29977, April 2022; cite the 2023 *Handbook of Economic Expectations* chapter and name working-paper pdf pages; printed page = pdf page − 2): learning the mean of i.i.d. growth, eq. (27), and why a random-walk mean makes the posterior mean an exponentially weighted average with fixed weights, pdf pp. 29–30.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2020.pdf` (NBER working paper 24932, August 2018; cite the 2020 *American Economic Review* article and name working-paper pdf pages; printed page = pdf page − 1): the Kalman filter for an AR(1) state seen through a noisy signal, eq. (5), and its steady-state variance, eq. (9), pdf pp. 21–22. The diagnostic distortion of eq. (8) belongs to the expectations library, not here.
Ideas not taken from these readings (the conjugate normal–inverse-gamma algebra, the t distribution) are textbook results: derive them in a doc comment instead of citing a reading.

Functions:
- `studentTPdf`, `studentTCdf` (through `regularizedBeta`) and `studentTQuantile` (by root finding with `src/lib/math/rootFind.ts`), with location and scale.
- `normalNormalUpdate(prior, data)`: the posterior mean and variance of a mean $\mu$ with known return variance, $\tfrac{\mu_0/\tau_0^2 + T\bar r/\sigma^2}{1/\tau_0^2 + T/\sigma^2}$ and $(1/\tau_0^2 + T/\sigma^2)^{-1}$; `normalNormalPath(prior, returns, sigma)`: the same, one observation at a time, with a 95% posterior interval at every date and the weight on the prior.
- `conjugateRegression(prior, X, y)` and `sequentialConjugateRegression(prior, X, y)`: the normal–inverse-gamma posterior of a linear regression (coefficient mean and precision, and the two inverse-gamma parameters), in one batch and as a recursion one row at a time; the marginal posterior of the coefficients (multivariate t) and of the variance; the one-step predictive distribution of $y$ for a new row (Student t: location, scale, degrees of freedom); and `trainingPrior(X, y, scale)`: a proper prior from a training sample, as Johannes, Korteweg & Polson do (pdf p. 13), with a factor that widens it. The known-variance special case, `normalRegressionPosterior(X, y, priorMean, priorPrecision, noiseVariance)`, returns the posterior mean and covariance; with prior mean zero and prior precision $\kappa I$ its mean is the ridge estimator with penalty $\kappa\sigma^2$ (state this in a doc comment).
- `kalmanLocalLevel(params, observations)`: the filter for a hidden mean that follows a random walk or an AR(1) (persistence, mean, state-noise and observation-noise variances), with the prior and posterior mean and variance and the gain $K_t$ at each date; `steadyStateGain(params)` and `steadyStateVariance(params)` in closed form (the Riccati fixed point, eq. (9) of Bordalo et al. for the AR(1) case); `exponentialWeights(gain, n)`: the weights that the steady-state filter puts on past observations, which sum to one in the random-walk case.
- `simulateDriftingMean(seed, params, n)`: a seeded path of a hidden mean (random walk or AR(1)) and the returns around it, for the widget of chapter 50.
Reuse `logGamma`, `regularizedBeta`, the linear algebra, `ols`, the root finder and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example, numerical limits of the t quantile far in the tails).

Units. Returns are monthly decimal returns unless a caller says otherwise; say so in each doc comment.

Notation. Add a new §3 table, "Part XIV: learning (Chapters 50–54)", after the Part XIII table, with a row for each new symbol, the clash it avoids and the paper's symbol. Clashes to resolve: the curriculum's Kalman gain $K_t$ ($K$ is the number of factors, and the strike in Chapter 15) and variance $P_{t|t-1}$ ($P_t$ is a price; for example $V_{t|t-1}$ or $\Sigma_{t|t-1}$, but §3's $\Sigma$ is the covariance of returns); the prior standard deviation $\tau_0$ ($\tau$ is the life of an option and an end date in Part III); $\mu_0$; the posterior mean and variance (for example $\mu_T$, $\tau_T^2$, or $\hat\mu_T$); the inverse-gamma parameters; the degrees of freedom $\nu$; Bordalo et al.'s steady-state variance $\Sigma$ and persistence $\rho$ ($\rho$ is the Campbell–Shiller constant). The other Part XIV library tasks add rows to the same table; they rebase on `origin/main` and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: the t CDF and quantile against at least six tabled values (for example $t_{0.975}$ with 1, 5, 30 degrees of freedom, and the CDF at 0, ±1, ±2), to 1e-8; the t pdf integrates to 1 by `src/lib/math/quadrature.ts`; `normalNormalUpdate` equals the batch formula and `normalNormalPath`'s last step to 1e-12, and tends to the sample mean as $\tau_0 \to \infty$; `sequentialConjugateRegression` equals `conjugateRegression` on the full sample to 1e-10, and its coefficient mean tends to OLS as the prior precision goes to zero; the predictive density matches a seeded Monte Carlo of draws from the posterior within three standard errors; `normalRegressionPosterior` with prior $\kappa I$ equals a direct ridge solve to 1e-10; `kalmanLocalLevel` with zero state noise reproduces `normalNormalPath` to 1e-12; its variance converges to `steadyStateVariance`; the random-walk gain matches the closed form of the local-level model; `exponentialWeights` sums to one; and on a seeded AR(1) state the filter's errors are serially uncorrelated within a stated band. Pin the posterior mean and 95% interval of the monthly market excess return of `ff3-monthly` after the full sample, from a stated prior. Out of scope: chapters, widgets, portfolio choice and pricing (the next library tasks), and edits to files other than those named.

Where jobs run: unit tests on small made-up data, seeded simulations and the committed `ff3-monthly`, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome lists the tabled t values used and the pinned posterior of the market excess return, with the prior.
- `docs/STYLE_GUIDE.md` §3 has the new Part XIV table with a row for each new symbol, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/stats/bayes.ts`, its test, `src/lib/math/distributions.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
