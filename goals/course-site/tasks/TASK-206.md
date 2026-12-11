---
id: TASK-206
title: 'Library: margin-constrained speculators and liquidity spirals, and the price path of a supply shock when capital moves slowly'
milestone: M-18
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-18. Chapter 59 has two widgets. `LiquiditySpiral` needs Brunnermeier & Pedersen's (2009) market: speculators whose positions must fit inside a margin budget, margins set by a value-at-risk rule that rise with price moves when financiers cannot tell liquidity shocks from news, several equilibria, and the margin and loss spirals of their Proposition 4. `SlowCapital` needs Duffie's (2010) market where most investors trade only every $k$ periods, so a supply shock is first absorbed by a few and the price recovers, with overshooting ripples, as capital arrives. Nothing in `src/lib` has either. Needs no data, so it starts at once.

## Scope


Add `src/lib/finance/liquiditySpirals.ts`, `src/lib/finance/slowCapital.ts` and their test files. Read first: the entries of chapters 7 and 59 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Part XVI table if a parallel library task has added it, and the Probability and statistics table), `src/lib/math/rootFind.ts`, `src/lib/math/linalg.ts`, `src/lib/math/normal.ts` (the inverse normal CDF), `src/lib/stats/var.ts` (`halfLife`) and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BrunnermeierPedersen2009.pdf` (NBER working paper 12939, February 2007; cite the 2009 *Review of Financial Studies* article and name working-paper pdf pages; printed page = pdf page − 2) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/Duffie2010.pdf` (the published *Journal of Finance* article; journal page = pdf page + 1236) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments. Brunnermeier & Pedersen: the funding constraint $x^+m^+ + x^-m^- \le W$, eq. (1), pdf pp. 11 and 16; the fundamental with ARCH volatility, eqs. (2)–(3), pdf pp. 15–16; customers' arrival and wealth, eq. (4), pdf p. 16; speculators' wealth with the shock $\eta$, eq. (5), and the value-at-risk margins, eqs. (6)–(7), pdf p. 17; illiquidity $\Lambda = p - v$, eq. (8), and the equilibrium, pdf p. 18; customer demand, eqs. (11)–(12), and the speculator's shadow cost, eq. (14), pdf pp. 18–19; informed margins, eqs. (16)–(21), Proposition 1, pdf pp. 20–21; uninformed margins, eq. (22), Proposition 2, pdf p. 22; fragility, Proposition 3, and the numerical example ($\sigma = 5$, $\theta = 0.3$, $p_0 = 130$, $Z_1 = 40$, $\gamma = 0.025$, $x_0 = 0$, $W_1 = 750$, $\pi = 1\%$, $m = 2.326(5 + 0.3|\Delta p_1|)$, $v_1 = 120$), pdf p. 23; Figure 2 (two stable equilibria, the illiquid one near 86.5; with $\eta_1 = -150$ a unique illiquid one), pdf pp. 24–25; Figure 3, the price correspondence over $\eta_1$ (with $\Delta v_1 = -5$) and over $\Delta v_1$, pdf pp. 25–26; Proposition 4 and eqs. (23)–(24), the spirals as a geometric series, pdf pp. 27–29. Duffie: the inattentive-investor model, eqs. (1)–(4), pdf pp. 13–15; the surprise supply shock and its parameters ($q = 0.8$, $k = 32$, $\theta = \phi = 1$, interest 1% a period, dividend variance 0.1, shock size 2, available mass $1 - q + q/k = 0.225$), pdf p. 16; Figures 5 and 6 and the overshooting, pdf pp. 16–18; the anticipated shock, pdf pp. 18–19.

A planner's check of the numerical example: with two customers present at time 1 and $\sigma_2 = \sigma + \theta|\Delta v_1|$, the illiquid equilibrium is near 86.5 only if $\sigma_2 = 11$ ($|\Delta v_1| = 20$); $v_1 = 120$ against $p_0 = 130$ suggests $|\Delta v_1| = 10$, which gives $\sigma_2 = 8$ and different prices. Check this, state in a doc comment which reading reproduces Figure 2, and pin both.

Functions in `liquiditySpirals.ts`. Prices and wealth are in the paper's units; say so in each doc comment.
- `varMargin(...)`: informed margins, eqs. (20)–(21), and uninformed margins, eq. (22), from $\pi$ through the inverse normal CDF; `customerDemand(...)`: eq. (12) summed over the customers present; `speculatorDemand(p, state)`: the risk-neutral speculator's position inside the funding constraint, with wealth $W_1 = W_0 + (p_1 - p_0)x_0 + \eta_1$ so that existing positions make the loss effect.
- `equilibria(state)`: every equilibrium price at time 1 (perfect liquidity where it exists, and each illiquid one), each marked stable or unstable as the paper defines it (pdf p. 23), by scanning excess demand and bisection; `priceCorrespondence(state, shock, grid)`: the equilibrium prices over a grid of $\eta_1$ or $\Delta v_1$, as Figure 3 shows.
- `spiralDecomposition(state, p)`: the sensitivity $\partial p_1/\partial\eta_1$ of eqs. (23)–(24) at a stable illiquid equilibrium, split into the direct effect, the margin spiral and the loss spiral, and the same sum as the series of loops the paper describes.
Functions in `slowCapital.ts`:
- `slowCapitalPath(params, horizon)`: Duffie's market after a surprise permanent supply shock at date 1, with $H_0 = 0$. After the shock, supply is known and dividends are i.i.d., so the price path is deterministic and each investor's payoff variance comes from dividends only; then market clearing at every date is linear in the path, and the path solves one banded linear system with the post-shock steady state as its end condition (planner's derivation; verify it against eqs. (2)–(4) and say so in a doc comment). Return the price, the gap to the post-shock steady state, the holdings of each cohort, and the available mass $1 - q + q/k$. Prices are relative to zero expected dividends; say how to read them.
- `recoveryRate(path)`: the decay rate $\kappa$ of the gap, fitted to its envelope as $e^{-\kappa t}$, and the half-life (reuse `halfLife` where it fits); the curriculum's "price gap that decays like $e^{-\kappa t}$" is this fit, with $\kappa$ rising with the arrival rate $1/k$: say so.
Reuse the root finder, the linear algebra and the inverse normal CDF; do not copy them. Name every shortcut's limit in a code comment (for example the scan grid of `equilibria` and the horizon at which the path is cut).

Notation. Add rows to the Part XVI table of §3 (create it after the Part XV table if no parallel library task has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: positions $x^\pm_t$ (§3's predictor $x_t$), margins $m^\pm_t$ (the log SDF $m_{t+1}$), speculator capital $W_t$ (the GMM weighting matrix), customers' shock $Z_t$ (Chapter 32's characteristics), illiquidity $\Lambda_t$ (Chapter 37's $\Lambda(s_t)$ and Part XII's prices of risk), the fundamental $v_t$, the ARCH parameters $\sigma$, $\theta$ (a GMM parameter), the VaR probability $\pi$, the wealth shock $\eta_t$ (the capital ratio of Chapter 58 if that row exists), the shadow cost $\phi_1$ (AR(1) persistence), the arrival probability $a$ (an intercept); and Duffie's share of inattentive investors $q$ (Part XV's fund size $q_t$ and the significance level), the inattention period $k$ (an index), the risk aversions $\theta$, $\phi$, the gross interest $r$ (a log return in §3), supply $Z_t$, dividends $X_t$, the price $S_t$ (the long-run covariance $S$ and Part XV's skill $S_i$) and the decay rate $\kappa$ (the Campbell–Shiller constant). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `varMargin` gives $2.326(5 + 0.3|\Delta p_1|)$ at $\pi = 1\%$ to 1e-3 (pdf p. 23); with $\eta_1 = 0$ `equilibria` finds perfect liquidity at 120 and an illiquid stable equilibrium near 86.5 under the reading that reproduces Figure 2, and with $\eta_1 = -150$ only an illiquid one (pdf pp. 24–25); `priceCorrespondence` over $\eta_1$ jumps where the perfect-liquidity equilibrium vanishes; with informed margins illiquidity lowers the long margin (Proposition 1); `spiralDecomposition` equals a finite-difference derivative of the equilibrium price to 1e-6, its margin term is zero when $\theta = 0$ and its loss term is zero when $x_0 = 0$, and the loop series sums to the closed form; `slowCapitalPath` clears the market at every date to 1e-10, has available mass 0.225 at Duffie's parameters, drops on date 1, rises above its steady state before converging (pdf p. 17), and drops less with a smaller $q$ or $k$ (Figure 6). Pin the values the chapter will use: the two equilibria at $\eta_1 = 0$, the jump point in $\eta_1$, the spiral terms at the illiquid equilibrium, and the date-1 drop, the overshoot and $\kappa$ for $k = 8, 16, 32$. Out of scope: chapters, widgets, CIP and balance-sheet costs (another library), and edits to files other than those named.

Where jobs run: unit tests on closed forms and small linear systems, seconds, on the MacBook (keep the path horizon small enough that each test file runs in under 30 seconds). Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the equilibria of the numerical example beside Brunnermeier & Pedersen's Figure 2 (pdf pp. 24–25) and the path's drop and overshoot beside Duffie's Figures 5 and 6 (pdf pp. 16–18), marked as theirs, says which reading of $\sigma_2$ reproduces Figure 2, and states the derivation of the linear system.
- `docs/STYLE_GUIDE.md` §3 Part XVI table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/liquiditySpirals.ts`, `src/lib/finance/slowCapital.ts`, their tests, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
