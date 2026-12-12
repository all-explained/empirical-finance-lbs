---
id: TASK-213
title: 'Library: characteristics-based demand, demand elasticities, market clearing, the investment-universe instrument and price impact on a seeded economy'
milestone: M-19
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-19. Chapter 61's `DemandSystem` widget gives three seeded investors a demand curve in characteristics and price, hits the market with a supply shock and shows how far prices move at different elasticities. That is Koijen & Yogo's (2019) demand system: portfolio weights exponential-linear in log market equity and characteristics, market clearing as a fixed point in log prices, and an instrument built from other investors' investment universes. Nothing in `src/lib` solves for prices from demand or estimates a demand curve with an instrument. Institutional holdings (13F) are licensed and not supplied, so the chapter and this library use a seeded economy. Needs no data, so it starts at once.

## Scope


Add `src/lib/finance/demandSystem.ts` and `src/lib/finance/demandSystem.test.ts`. Read first: the entries of chapters 7, 57 and 61 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the Part VI table, the Part VIII table, the Part XV table and the Probability and statistics table), `src/lib/finance/benchmarking.ts` (chapter 57's benchmarked demand and prices, which chapter 61 builds on), `src/lib/stats/gmm.ts`, `src/lib/stats/ols.ts`, `src/lib/math/optimize.ts`, `src/lib/math/linalg.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/KoijenYogo2019.pdf` (NBER working paper 21749, November 2015, revised July 2019; cite the 2019 *Journal of Political Economy* article and name working-paper pdf pages; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments for anything you take from it: the investment universe, the outside asset and the budget constraint, eqs. (1)–(3), pdf p. 7; Assumption 1 and Proposition 1, pdf p. 10; characteristics-based demand, eq. (10), Corollary 1, pdf p. 11; the weights and the outside asset, eqs. (11)–(12), the normalisation of latent demand and the index fund, eq. (13), pdf p. 12; individual and aggregate demand elasticities, eqs. (14)–(15), Assumption 2, market clearing, eq. (16), pdf p. 13; the fixed point, eq. (17), and Proposition 2, pdf p. 14; the moment condition (18), pdf p. 18; the instrument, eq. (19), and the moment condition (20), pdf pp. 19–20; the weak-instrument check, pdf p. 22; the hypothetical index fund that must recover a coefficient of one on log market equity, eq. (21), pdf pp. 22–23; prices as a function of supply, characteristics, wealth, coefficients and latent demand, eq. (22), pdf p. 24; the coliquidity matrix, eq. (23), and the fall in price impact from 0.64 to 0.22 percent, pdf p. 25; the aggregate coliquidity matrix, eq. (24), pdf p. 26; the variance decomposition, Table 3, pdf p. 40; the diagonal Newton algorithm of Appendix C, pdf pp. 56–57.

Functions. Prices are logs of market equity per share with shares outstanding normalised as the paper does; say the unit of each output in its doc comment.
- `demandWeights(investor, logMe, characteristics, latent, universe)`: eqs. (10)–(12), the weights on the assets in the universe and on the outside asset.
- `demandElasticity(...)` and `aggregateElasticity(...)`: eqs. (14) and (15), the matrices and their diagonals.
- `clearMarket(economy, options)`: the log price vector that solves eq. (17) by the diagonal Newton step of Appendix C (pdf pp. 56–57), with a full-Jacobian Newton step as a check on small economies; report the iterations and the residual, and throw when Assumption 2 fails for an investor and the solver does not converge.
- `coliquidity(economy, prices, investor?)`: eq. (23) for one investor and eq. (24) summed over investors.
- `simulateDemandEconomy(seed, options)`: a seeded cross-section of assets with characteristics and supply, and investors with wealth, investment universes (some narrow, some broad, one index fund with $\beta_0 = 1$ in the paper's symbols) and latent demand with mean one, as eq. (20) normalises it; state every default in a doc comment and keep the default small enough for the widget to clear the market in well under a frame.
- `supplyShock(economy, asset, shock)`: the new prices after a change in shares outstanding of one asset, the price change of each asset, and the change implied by the aggregate elasticity alone, to show cross-effects; `threeInvestorDemo(...)`: the widget's economy of three investors with chosen elasticities.
- `instrument(economy, investor)`: eq. (19); `estimateDemand(sample, investor, method)`: the coefficients of eq. (10) by nonlinear least squares under eq. (18) and by GMM under eq. (20) with the instrument (through `gmm.ts`; do not write a new GMM), the first-stage $t$-statistic, and the index-fund check of eq. (21).
- `varianceDecomposition(...)`: the counterfactual price vectors of the paper's decomposition on a seeded panel of two dates (supply, characteristics, wealth, coefficients, latent demand), each through `clearMarket`, with the shares adding to one; say in a doc comment which of Table 3's lines the seeded version keeps.
Reuse `gmm`, `ols`, `minimize`, `solve` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the diagonal Jacobian, zero holdings and the size of the seeded economy).

Notation. Open a new §3 table, "Part XVII: frontier topics (Chapters 61–66)", after the Part XVI table, with a row for each new symbol, the clash it avoids and the paper's symbol. If a parallel Part XVII library task has already added the table on `origin/main`, add rows to it instead; rebase before you finish and keep every row. Clashes to resolve: Koijen & Yogo's coefficients $\beta_{0,i}$, $\beta_{k,i}$ (§3 keeps $\beta$ for exposures only, and Part VIII writes slopes on characteristics as $\xi$), latent demand $\epsilon_i(n)$ (§3's residual $\varepsilon$), wealth $A_i$ (the VAR matrix $A$), characteristics $x(n)$ (§3's predictor $x_t$; Chapter 53's matrix $X$), log market equity $me(n)$ and $ME(n)$, log shares held $q_i$ (§3's significance level $q$), log shares outstanding $s$ (Chapter 52's state $s_t$), the matrices $G_i$ and $H$, the multipliers $\Lambda_i$, $\lambda_i$ (Part XVI's $\Lambda_t$; §3's premia $\lambda$), and the asset index $n$ (§3's $N$ counts assets). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `demandWeights` sums with the outside weight to 1 to 1e-12, and the index fund of eq. (13) holds market weights to 1e-12; `aggregateElasticity` equals a finite-difference derivative of aggregate demand to 1e-6, and its diagonal is positive when every $\beta_0 < 1$; `clearMarket` meets eq. (17) to 1e-10 from three different starting prices, converges in fewer than 100 steps on the default economy (the paper's claim for its data, pdf p. 57), and agrees with the full-Jacobian solve to 1e-8; in an economy of index funds only, prices equal supply and a supply shock moves only its own price one for one; `coliquidity` equals a finite-difference derivative of prices with respect to latent demand to 1e-6; on a seeded economy where latent demand correlates with price, nonlinear least squares under eq. (18) is biased and GMM with the instrument recovers the planted $\beta_0$ within three standard errors, and the index-fund check recovers 1 within 0.05; the variance shares add to 1 to 1e-10. Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use: the three-investor demo's prices before and after the default supply shock at three elasticities, the aggregate elasticity of each asset, and the bias of the naive estimator on the default seed. Out of scope: chapters, widgets, real holdings data, asset embeddings, and edits to files other than those named.

Where jobs run: unit tests on seeded economies, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome states the market-clearing method and its limits, the iteration counts, and the bias of the naive estimator against the GMM estimate on the default seed.
- `docs/STYLE_GUIDE.md` §3 has the Part XVII table with a row for each new symbol, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/demandSystem.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
