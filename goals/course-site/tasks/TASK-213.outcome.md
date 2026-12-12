# TASK-213 outcome: Library for characteristics-based demand, demand elasticities, market clearing, the investment-universe instrument and price impact on a seeded economy

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: after `npm ci` (exit 0), `npm test` exits 0 with "Test Files 133 passed (133)" and "Tests 1777 passed (1777)", including `tests/notation.test.ts`. `src/lib/finance/demandSystem.test.ts` holds 33 tests and runs in about
  1.5 s. Each exported function and its reference:
  - `demandWeights`: eqs. (10)–(12) by hand on two assets, $w = (1, 2e)/(2 + 2e)$ and $w(0) = 1/(2 + 2e)$, to 1e-14;
    weights plus the outside weight sum to 1 to 1e-12 for every investor of the default economy, with zeros outside
    the universe and at zero latent demand; the index fund of eq. (13) holds $\mathit{ME}(n)/(e^{-\beta_K} + \sum\mathit{ME})$
    to 1e-12.
  - `demandElasticity`: eq. (14) equals a central-difference $-\partial q_i/\partial p'$ to 1e-6 for a narrow and a
    broad investor and the index fund; its diagonal is $1 - \beta_0(1 - w(n))$, and $w(n)$ for the index fund.
  - `aggregateElasticity`: eq. (15) equals a central-difference $-\partial q/\partial p'$ to 1e-6; its diagonal is
    positive on an economy where every $\beta_0 < 1$ (drawn up to 0.99). The demo's diagonal is pinned (below).
  - `clearMarket`: eq. (17) met to 1e-10 from three starting prices, which agree to 1e-10; 72 diagonal steps on the
    default economy (fewer than 100, the paper's claim, pdf p. 57), 5 full Newton steps, and the two agree to 1e-8
    (2.3e-12 measured); it throws, naming Assumption 2, on a one-asset market with $\beta_0 = 3$ that has no
    equilibrium, and without that note when `maxIter` runs out under Assumption 2. In an economy of index funds only,
    prices are $\log(M/5) - s(n)$ with $M$ solved by hand from $60/(0.5 + M) + 40/(1 + M) = 1$, and a supply shock
    moves only its own price, one for one, to 1e-10.
  - `coliquidity`: eq. (23) for each of the demo's three investors, and eq. (24), equal a central-difference
    derivative of clearing prices in log latent demand to 1e-6; eq. (24) equals the sum of eq. (23) to 1e-12; the
    demo's diagonal of eq. (24) is pinned.
  - `simulateDemandEconomy`: the same seed gives the same economy; the stated defaults (40 assets, 2 characteristics,
    universes of 10, 10, 10, 10, 40, 40 and 40 assets, wealth summing to 100, an index fund of 20 with $\beta_0 = 1$,
    $\beta_k = 0$, $\epsilon = 1$, active $\beta_0 \in [0.2, 0.7]$); each intercept gives an inside weight of 2/3 at
    the start prices to 1e-12; latent demand has mean one within three standard errors over 4,000 draws.
  - `supplyShock`: a shock of 1e-4 moves prices by $-\mathcal{E}^{-1}e_n\cdot$shock to 1e-7; with every
    $\beta_0 = 0$ the shocked price falls by exactly the shock and no other price moves (1e-12); the demo's prices
    before and after the default shock at three elasticities are pinned (below).
  - `threeInvestorDemo`: its universes, wealth and $\beta_0$ are as documented; $\beta_0 \ge 1$ throws.
  - `instrument`: eq. (19) by hand on the demo, $\log(40/9)$, $\log(30/6 + 40/9)$ and $\log(30/6)$ to 1e-14, and
    $-\infty$ where no other investor may hold the asset.
  - `estimateDemand`: on the estimation sample, GMM recovers the planted $\beta_0 = 0.686308$ within three standard
    errors; nonlinear least squares is biased upward by more than five of its own standard errors; the first-stage
    $t$ is 35.71 > 4.05; the index-fund check of eq. (21) returns 1 on $\mathit{me}$ and 0 on the rest within 0.05
    (within 1e-13 measured), by both methods. The estimates are pinned.
  - `simulateDemandPanel`: date $t$ equals `simulateDemandEconomy(DEFAULT_SEED)`, the panel is reproducible, the
    universes and the index fund stay put, and every $\beta_0 \le 1$.
  - `varianceDecomposition`: the shares add to 1 to 1e-10, the five steps add to the returns to 1e-12, and
    $\Delta p(s) = -\Delta s$ to 1e-10 (shares outstanding never move market equity, see Deviations); the shares on
    the default seed are pinned.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0. `astro check` prints "Result (369 files): 0 errors, 0 warnings, 1 hint", and the build reports "61 page(s) built". The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not touch. An earlier hint in `demandSystem.ts` (an unused argument) is fixed.
- [x] The outcome states the market-clearing method and its limits, the iteration counts, and the bias of the naive
  estimator against the GMM estimate on the default seed. Evidence: the sections "Market clearing" and "Estimation"
  below.
- [x] `docs/STYLE_GUIDE.md` §3 has the Part XVII table with a row for each new symbol, and the outcome lists each
  with the clash it avoids. Evidence: the new section "Part XVII: frontier topics (Chapters 61–66)" sits after the
  Part XVI table with 14 rows; `origin/main` had no Part XVII table when I rebased onto it at `b3fffc1` (TASK-212, which does not touch the style guide). All 152 inline
  formulas of the section render with KaTeX in `strict: 'error'` mode (a scratch script in `/tmp`). See "Notation".
- [x] `git status --short` shows only `src/lib/finance/demandSystem.ts`, its test, `docs/STYLE_GUIDE.md` and this
  task's outcome file. Evidence: before the commit it printed exactly `M docs/STYLE_GUIDE.md`,
  `?? goals/course-site/tasks/TASK-213.outcome.md`, `?? src/lib/finance/demandSystem.test.ts` and
  `?? src/lib/finance/demandSystem.ts`; after the commit it prints nothing.

## Summary

### What

`src/lib/finance/demandSystem.ts` exports:
- `demandWeights` (eqs. (10)–(12)), `demandElasticity` (eq. (14), over the assets held) and `aggregateElasticity`
  (eq. (15)), each returning the matrix and its diagonal;
- `clearMarket` (eq. (17) by the diagonal step of Appendix C, or full Newton as a check), with the iterations and the
  residual;
- `coliquidity` (eq. (23) for one investor, eq. (24) without one);
- `simulateDemandEconomy`, `threeInvestorDemo` and `supplyShock` for the widget;
- `instrument` (eq. (19)) and `estimateDemand` (NLS under eq. (18) or GMM under eq. (20), through `gmm.ts`, with the
  first-stage $t$ and the index-fund check of eq. (21));
- `simulateDemandPanel` and `varianceDecomposition` (eqs. (22) and (25));
- the constants `DEFAULT_SEED` (61), `TOTAL_WEALTH`, `DEMO_BETA0`, `DEMO_SHOCK`, `ESTIMATION_OPTIONS` and
  `ESTIMATION_INVESTOR`.

It reuses `gmm`, `ols`, `minimize`, `solve`, `inverse`, `matMul`, `mulberry32` and `normalRng`; nothing is copied.
Units: wealth and market equity in one money unit (total wealth 100), log prices in log money per share, log shares
outstanding in units of a reference count, elasticities and coliquidities unitless. Every page cited is a pdf page of
NBER working paper 21749 (printed page = pdf page − 1), read with `pdftotext -layout`.

### Market clearing

Method: Appendix C (pdf pp. 56–57). Newton's step is $p \leftarrow p + (I - \partial f/\partial p')^{-1}(f(p) - p)$,
and $I - \partial f/\partial p'$ is the aggregate elasticity (15). The default keeps only the diagonal of
$\partial f/\partial p'$, capped at zero as the paper prints it, $d(n) = \min(\sum_i\beta_{0,i}A_iw_i(n)(1 - w_i(n))/\sum_iA_iw_i(n), 0)$,
and steps $p(n) \leftarrow p(n) + (f(p)(n) - p(n))/(1 - d(n))$. It stops at $\max_n|f(p)(n) - p(n)| \le 10^{-12}$.
The default start is the price at which every investor holds its universe equally weighted. `method: 'full'` takes
full Newton steps, solving an $N \times N$ system each time.

Limits (all in code comments):
- With every $\beta_0 \ge 0$ the cap makes the diagonal step the plain fixed-point step $p \leftarrow f(p)$. It
  converges linearly at a rate near the largest uncapped $d(n)$, so inelastic economies need many steps: the demo
  with every $\beta_0 = 0.8$ takes 122.
- The step ignores cross-price effects, which are small only when each weight is small, as in the paper's thousands
  of stocks.
- With some $\beta_{0,i} > 1$ the steps can diverge; `clearMarket` then throws and names Assumption 2.
- Proposition 2's uniqueness needs every asset to have an investor with $\beta_0 \in (-1, 1)$. The seeded economies
  meet it because broad investors hold every asset. An economy of index funds only does not: clearing pins only
  total market equity.

Iteration counts (tested): 72 diagonal steps and 5 full Newton steps on the default economy (40 assets, 7
investors); 53 and 4 on the demo; 98 diagonal steps on the 1,500-asset estimation sample. The paper reports fewer
than 100 (pdf p. 57). The default economy clears in about 3 ms on this MacBook (mean of 20 solves, warm-up included),
well under a 16 ms frame, and the demo in about 0.3 ms.

### Estimation

Sample: `simulateDemandEconomy(DEFAULT_SEED, ESTIMATION_OPTIONS)`, with 1,500 assets, 12 narrow investors (375 assets
each), 2 broad investors (every asset) and the index fund. Half the variance of log latent demand is a factor common
to every active investor, so latent demand moves prices and correlates with $\mathit{me}$. The estimated investor is
the first broad one, `ESTIMATION_INVESTOR` = 12, with planted $\beta_0 = 0.686308$.

| Estimator | $\hat\beta_0$ | SE | $\hat\beta_0 - \beta_0$ |
|---|---|---|---|
| NLS under eq. (18) | 1.000925 | 0.045269 | +0.314617 (6.9 SE) |
| GMM under eq. (20), instrument (19) | 0.700869 | 0.006760 | +0.014561 (2.2 SE) |

The naive estimator's bias, +0.315, is 22 times the GMM estimate's error: NLS reads the endogenous price as a taste
for large stocks and lands on the index fund's $\beta_0 = 1$. The first-stage $t$ is 35.71. The index-fund check of
eq. (21) returns $\beta_0 = 1$ and zeros to 1e-13 by both methods. A scratch run over seeds 1–10 (not committed) found
the GMM error between −1.2 and 2.3 standard errors for three investors on every seed. The NLS bias was between 0.11
and 0.41 on every seed.

### Notation

Each row of the new Part XVII table, with the paper's symbol and the clash it avoids:
- $n$; $\mathcal{N}_i$, $\lvert\mathcal{N}_i\rvert$: asset index and universe (paper: $n$, $\mathcal{N}_i$). The
  asset index sits in parentheses, so it is not Part XI's maturity $n$, Chapter 60's horizon $n$ or Part VII's
  count $n$. $N$ still counts assets. $\mathcal{N}_i$ always carries $i$ and never an argument, so it is not the
  normal $\mathcal{N}(\cdot,\cdot)$. Membership uses Part VII's $\mathbf{1}\{\cdot\}$.
- $W_i$: wealth (paper: $A_i$; avoids the VAR matrix $A$ and Part XII's $A_n$; the subscript keeps it apart from
  the GMM weighting $W$).
- $w_i(n)$, $w_i(0)$: weights on asset $n$ and the outside asset (paper's symbols, §3's $w$).
- $\mathit{ME}(n)$, $\mathit{me}(n)$: market equity and its log (paper's symbols, in italics, so not the log SDF
  $m$ times $e$).
- $p(n)$; $\mathit{so}(n)$: log price and log shares outstanding (paper: $s$; avoids Chapter 52's state $s_t$,
  Chapter 60's $s_t$ and Part VII's share $s$).
- $\mathit{sh}_i(n)$, $\mathit{sh}(n)$: log shares held (paper: $q_i$, $q$; avoids the significance level $q$,
  Part XV's $q_t$ and Chapter 59's $q$).
- $z(n)$, $\dim z$: characteristics, constant first as in Chapter 32 (paper: $x(n)$, constant last; avoids
  §3's predictor $x_t$ and Chapter 53's $X$).
- $\xi_{0,i}$; $\xi_i$: demand coefficients (paper: $\beta_{0,i}$, $\beta_{k,i}$, $\beta_{K,i}$; §3 keeps $\beta$
  for exposures, and Part VIII writes slopes on characteristics as $\xi$; the investor subscript keeps them apart from
  $\hat\xi_{t+1}$, Chapter 53's $\xi$ and Part XII's $\xi^{(n)}$).
- $\mathit{ld}_i(n)$: latent demand (paper: $\epsilon_i(n)$; avoids §3's residual $\varepsilon$, a glyph too
  close to share a page).
- $\mathit{me}^{\mathrm{IV}}_i(n)$: the instrument (paper: $\widehat{me}_i(n)$; a hat marks an estimate in §3).
- $\mathcal{G}_i$, $\mathcal{H}$: the matrices of eqs. (14)–(15) (paper: $G_i$, $H$; avoids Chapter 28's $G$,
  Chapter 49's $G$, Part VIII's rotation $H$ and Chapter 58's $H_t$).
- $\mathcal{E}_i$, $\mathcal{E}$: the elasticity matrices (the paper writes the derivatives out; calligraphic,
  not $\mathbb{E}$ or Chapter 58's $E_t$).
- $\Lambda^{\mathrm{ss}}_i$, $\lambda^{\mathrm{ss}}_i$: short-sale multipliers (paper: $\Lambda_{i,t}$,
  $\lambda_{i,t}$; avoids Part XVI's $\Lambda_t$, Part XII's $\Lambda_0$, $\Lambda_1$ and §3's premia $\lambda$).
- $\mathcal{F}(p)$; $\mathcal{P}(\cdot)$; $\Delta p(\cdot)$: the clearing map (17), the price function (22) and the
  decomposition steps (25) (paper: $f$, $g$; avoids the factor $f_t$ and the moment $g$).

The code and its comments keep the paper's letters, as Part XVI's libraries do; the section's opening paragraph says
so.

### Deviations from the spec, and choices worth knowing

1. **`supplyShock` shifts the float, not shares outstanding.** In the model, demand depends on price only through
   market equity, $me = p + s$ (pdf p. 12). A change in shares outstanding with nothing else moving therefore leaves
   every $me(n)$ unchanged, and the price per share falls one for one at any elasticity. The tests show this in the
   default economy, and it is the $\Delta p(s) = -\Delta s$ of the variance decomposition. A widget showing "how far
   prices move at different elasticities" would then always show the same 10%. So `supplyShock` raises the shares
   the investors must hold (the option `float` of `clearMarket`) and keeps the share count in market equity fixed: a
   holder outside the model (insiders after a lock-up, a central bank unwinding) sells shares that were already
   outstanding. The response is then $-\mathcal{E}^{-1}\Delta$ to first order (tested), so elasticities and cross-effects
   matter. The doc comment explains both.
2. **"Index funds only."** With $\beta_0 = 1$ for every investor, Proposition 2 does not apply, and clearing pins
   only total market equity. From the default start (equal market equity for every asset), prices come out as
   $\log(M/5) - s(n)$: they mirror supply. A supply shock then moves only its own price, one for one. The test checks
   exactly this, with $M$ solved by hand.
3. **NLS search.** The NLS first-order conditions also vanish as fitted demand goes to zero. On seed 3, gmm's simplex
   found that false root and the covariance was singular. So 'nls' first minimises the sum of squares with
   `minimize`, then starts `gmm` there for the sandwich standard errors. Both estimators scale $\delta$ to mean one
   before the search, which moves only the intercept.
4. **`simulateDemandPanel`** is a small extra export: the spec asks for a seeded two-date panel. It keeps the
   universes fixed, so the seeded decomposition has one latent-demand line. Table 3 lines kept: shares outstanding,
   characteristics, assets under management, coefficients and latent demand (all intensive margin). Dropped: the
   dividend yield (no dividends) and the extensive margin (zero). Shares on the default seed: supply 0.0042,
   characteristics 0.0439, wealth 0.0256, coefficients 0.0569, latent demand 0.8694. That latent demand dominates
   echoes the paper's 80.8% (23.3 + 57.5, pdf p. 40). The two numbers are not comparable, since the seeded changes
   are our choice.
5. **The intercept rule.** Each seeded intercept makes the inside weight 2/3 at the start prices with $\epsilon = 1$.
   It uses no latent draws, so it cannot leak latent demand into the instrument.

### Pinned values for Chapter 61 (tested)

`threeInvestorDemo` with `DEMO_SHOCK` (float of asset 0 up 0.1), log prices before → after:

| $\beta_0$ of the three investors | asset 0 | asset 1 | asset 7 | own-elasticity-only change of asset 0 | change of asset 0 |
|---|---|---|---|---|---|
| (0, 0, 0) | 1.840023 → 1.740023 | 2.045620 → 2.045620 | 1.933503 → 1.933503 | −0.100000 | −0.100000 |
| (0.3, 0.5, 0.7), the default | 1.440495 → 1.265497 | 1.664006 → 1.669559 | 1.672525 → 1.676513 | −0.173966 | −0.174998 |
| (0.8, 0.8, 0.8) | −0.293184 → −0.785329 | −0.224514 → −0.216405 | 1.178110 → 1.180207 | −0.480561 | −0.492145 |

All eight prices of each case and the aggregate elasticity of each asset are pinned in the test. On the default demo
the own elasticities run from 0.428 to 0.599, and the aggregate price impact (diagonal of eq. (24)) runs from 1.59 to
2.29. Bias of the naive estimator on the default seed: +0.314617 (NLS 1.000925 against GMM 0.700869, planted 0.686308).

### Verified revision

The commit that adds this file, rebased onto `origin/main` at `b3fffc1`. I ran `npm ci`, `npm test`, `npm run build` and `git status --short` on the final tree. One run of `npm test` before the rebase reported 2 failed files out of 133 while the machine was busy (217 s). The run on the rebased tree passed every file, and so did each later run of `demandSystem.test.ts` and `tests/notation.test.ts`.

### Where jobs ran

Everything ran on this MacBook: `npm ci`, `npm test`, `npm run build` and scratch probes (seeded economies, seconds
each). Nothing reads CRSP, option or tick data, so nothing went to the cluster or the CEMFI PC.

### Proposed follow-ups

- Chapter 61 should say that the widget's supply shock is a change in the float, and why a change in shares
  outstanding alone moves the price one for one (Deviation 1).
- `src/lib/math/optimize.ts` could offer a Gauss–Newton step for exactly identified nonlinear moments; Nelder–Mead is
  slow past four or five coefficients.
