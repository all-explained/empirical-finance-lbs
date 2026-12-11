---
id: TASK-186
title: 'Library: learning the mean and persistence of consumption growth, a regime benchmark, and Epstein–Zin prices under learned beliefs'
milestone: M-16
state: approved
depends_on: [TASK-184]
delivery: pr
---

## Why


SC-7 and M-16. Chapter 52 lets investors learn the parameters of consumption growth and shows that their belief revisions move prices like long-run risk. That needs a real-time learner on quarterly consumption, a fixed-parameter benchmark that learns only the state, a regression of stock returns on belief revisions, and Epstein–Zin prices under the beliefs of each date. `src/lib` has the quarterly consumption sample (`quarterlySample`), quarterly excess returns, and the Epstein–Zin and long-run-risk solutions of Chapter 38; the conjugate regression comes from the Bayes library, so this task waits for it.

## Scope


Add `src/lib/finance/consumptionLearning.ts` and its test file. Read first: the entries of chapters 35, 36, 38 and 52 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the SDF table, the Part IX and Part X tables and the Part XIV table the Bayes library added), the `fred-cay-quarterly`, `fred-consumption-annual`, `fred-consumption-quarterly` and `goyal-welch-monthly` rows of `docs/DATA.md`, open issue #112 (`fred-consumption-quarterly` starts in 2007), `src/lib/stats/bayes.ts` (from the library task this task depends on), `src/lib/finance/consumptionPuzzle.ts` (`quarterlySample`, `annualSample`), `src/lib/finance/cay.ts` (`cayInputs`, `quarterlyExcessReturns`), `src/lib/finance/longRunRisk.ts` (`byParameters`, `epsteinZinTheta`, `solveLongRunRisk`), `src/lib/stats/ols.ts` (Newey–West errors), `src/lib/math/quadrature.ts` and `src/lib/math/rng.ts`.

Readings. Open with `pdftotext -layout` and cite pages in doc comments for anything you take from them:
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesLochstoerMou2016.pdf` (working paper of 9 February 2011; cite the 2016 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page − 1): the regime-switching model, eq. (1), pdf p. 8; the i.i.d. special case and the two- and three-state models, pdf p. 9; the data, real per-capita quarterly consumption growth 1947:Q1–2009:Q1, pdf p. 10; conjugate priors and the three priors (historical, trained on Shiller's annual data 1889–1946 with the variance prior cut to a quarter; look-ahead; fixed parameters), pdf pp. 11–12 and Table 5, pdf p. 58; what the agent learns, pdf pp. 4–5; the regressions of excess returns on revisions in expected consumption growth, with Newey–West errors (3 lags) and a 40-quarter burn-in, pdf p. 28 and Table 1, pdf p. 30; Epstein–Zin preferences and the SDF, eqs. (6)–(7), pdf p. 34; anticipated utility, pdf pp. 6 and 40; Table 3 (with $\gamma = 10$, $\delta = 0.994$, $\psi = 1.5$ and leverage 4.5, quarterly), pdf p. 42.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper 29977; printed page = pdf page − 2): learning about payouts, anticipated utility, and why Epstein–Zin investors who price their uncertainty about long-run growth demand a large premium, pdf pp. 29–30.

Data. Quarterly real per-capita consumption growth from `fred-cay-quarterly` through `cayInputs` and `quarterlySample` (1952 on), and quarterly excess market returns through `quarterlyExcessReturns`; annual growth from `fred-consumption-annual` (1930–1946) for the training prior, converted to quarterly units with the conversion stated in a doc comment. Do not use `fred-consumption-quarterly`: issue #112 shows it starts in 2007. JLM's sample starts in 1947 and their training sample in 1889; name both differences in doc comments.

Functions (one period is one quarter; say so in each doc comment):
- `ar1Learner(prior, dc)`: real-time conjugate learning of $\Delta c_{t+1} = a + \varphi\,\Delta c_t + \sigma\varepsilon_{t+1}$ through `sequentialConjugateRegression`: at each quarter the posterior of the mean growth $a/(1-\varphi)$ and of the persistence $\varphi$ (posterior mean and a 90% interval, from seeded posterior draws or a stated approximation), the perceived $\mathbb{E}_t[\Delta c_{t+1}]$ and $\mathbb{E}_t[\Delta c_{t+2}]$ with parameter uncertainty integrated out, and the revision $\mathbb{E}_{t+1}[\Delta c_{t+2}] - \mathbb{E}_t[\Delta c_{t+2}]$; priors: `historicalPrior` (training years 1930–1946, variance prior cut to a quarter as JLM do), `lookAheadPrior` (centred on full-sample estimates, wide) and `fixedParameters` (a point mass at the full-sample estimates).
- `regimeFilter(params, dc)`: the two-state version of eq. (1) with known parameters, filtered by the Hamilton filter: the state probabilities and the perceived $\mathbb{E}_t[\Delta c_{t+2}]$, as JLM's fixed-parameter benchmark that learns the state only; `regimeMle(dc)`: its full-sample maximum-likelihood estimates (state the optimiser from `src/lib/math/optimize.ts` and the restriction that orders the states, pdf p. 10 fn 16).
- `revisionRegression(learner, returns, options)`: excess returns on revisions in expected consumption growth, with current and lagged growth as controls and, optionally, the revisions of the fixed-parameter benchmark, Newey–West with 3 lags and a 40-quarter burn-in as JLM's Table 1; on two presets: JLM's window (to 2009:Q1) and the full committed sample.
- `anticipatedUtilityPrices(beliefs, preferences, leverage)`: at each quarter, the log-linear Epstein–Zin solution for the wealth–consumption ratio and the price–dividend ratio of a levered consumption claim, using that quarter's posterior means as if they were known forever (anticipated utility); realised returns between quarters (which include the revaluation when beliefs change), the ex-ante premium, and their sample means, as in Table 3 (ex post and ex ante). Derive the log-linear solution for the AR(1) growth model in a doc comment, and check it in a test against a numerical solution of the pricing equation.
- `pricedLearningPremium(params)`: a second, stated-as-ours derivation: when the agent learns a constant mean with a normal posterior and prices that uncertainty, the posterior mean moves like a long-run-risk state whose shock shrinks as data accumulate; give its log-linear premium on the consumption claim for $\psi > 1$ and $\gamma > 1$, and its limit as the posterior tightens. Cite Adam & Nagel pdf p. 30 only for the qualitative claim.
- `simulateLearningEconomy(seed, params, quarters)`: a seeded economy with fixed true parameters, an agent who learns them from a stated prior, and the path of posterior means, perceived growth, prices and realised returns, for chapter 52's widget; plus `realisedMinusExAnte(path)`.
Reuse `sequentialConjugateRegression`, `quarterlySample`, `cayInputs`, `quarterlyExcessReturns`, `epsteinZinTheta` and the Chapter 38 helpers where they fit, the Newey–West code of `ols.ts`, the optimiser, the quadrature and the RNG helpers; do not copy them.

Notation. Add rows to the Part XIV table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: JLM's state $s_t$ (§3's $s$ is a state of the world in $\pi(s)$), the state means and volatilities $\mu_{s}$, $\sigma_{s}$ (§3's $\mu$, $\sigma$ are moments of returns; Part IX writes $\mu_c$, $\sigma_c$), the transition probabilities $\pi_{ij}$ ($\pi(s)$ is a probability; check the clash), the persistence $\varphi$ (Part XIII has $\varphi_x$, $\varphi_s$), the leverage $\lambda$ (a risk premium in §3), $PC_t$ (a wealth–consumption ratio; $P$ is a price), and $\delta$, $\gamma$, $\psi$ (keep §3's meanings). Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `ar1Learner` with the fixed-parameter prior gives the known-parameter forecasts exactly; with a near-flat prior its last posterior mean equals OLS on the sample to 1e-6; in a seeded economy whose prior is the true distribution of the parameters, revisions have mean zero within three standard errors (they are martingale differences under the agent's beliefs); `regimeFilter` on a seeded two-state path recovers the planted states with a stated accuracy and its likelihood matches a direct enumeration on a short path to 1e-10; `anticipatedUtilityPrices` with i.i.d. growth equals the closed-form i.i.d. Epstein–Zin price–dividend ratio to a stated tolerance and, at fixed beliefs, its ex-post mean return equals the ex-ante premium in a long seeded simulation within three standard errors; `pricedLearningPremium` tends to the i.i.d. premium as the posterior variance goes to zero; and pinned values on the committed data for both presets: the posterior mean and interval of the mean and persistence at the last quarter, the revision coefficient and its Newey–West $t$-statistic, and the realised and ex-ante premia. Out of scope: chapters, widgets, the three-state and i.i.d.-mixture models, GDP as a second signal, and edits to files other than those named.

Where jobs run: unit tests on seeded simulations and the committed `fred-cay-quarterly`, `fred-consumption-annual` and `goyal-welch-monthly`, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets our revision coefficient next to JLM's Table 1 (pdf p. 30) and our realised and ex-ante premia next to their Table 3 (pdf p. 42), marked as theirs, and says why they differ (AR(1) against regime switching, sample from 1952, priors trained on 1930–1946).
- `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/consumptionLearning.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
