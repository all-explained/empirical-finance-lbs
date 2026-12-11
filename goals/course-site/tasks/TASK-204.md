---
id: TASK-204
title: 'Library: the He–Krishnamurthy intermediary economy, its price–dividend ODE, state-dependent risk premia and seeded capital shocks'
milestone: M-18
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-18. Chapter 58's `IntermediaryModel` widget hits intermediary equity with a seeded shock and shows the risk premium it implies. That is He & Krishnamurthy's (2013) economy: households reach the risky asset only through intermediaries, will put in at most $m$ times the specialists' own wealth, and once that constraint binds the specialists' exposure, and with it the risk premium, rises steeply as their capital falls. The economy is solved by a second-order ODE for the price–dividend ratio with two singular boundaries, then simulated. `src/lib` has a root finder, quadrature and the habit model's numerical solution, but no ODE integrator and nothing of this economy. Needs no data, so it starts at once.

## Scope


Add `src/lib/finance/intermediaryModel.ts`, `src/lib/math/ode.ts` and their test files. Read first: the entries of chapters 8, 37 and 58 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the SDF table, the Part X table and the Probability and statistics table), `src/lib/finance/habit.ts` (how `priceConsumptionRatio` solves and tests a numerical asset-pricing model), `src/lib/math/rootFind.ts`, `src/lib/math/optimize.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/HeKrishnamurthy2013.pdf` (NBER working paper 14517, December 2008, revised July 2010; cite the 2013 *American Economic Review* article and name working-paper pdf pages; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments for anything you take from it: dividends, eq. (1), and the return, eq. (2), pdf p. 7; the specialists' objective, eq. (3), pdf p. 8; the intermediary's return, eq. (4), and the equity constraint $H_t \le m w_t$, eq. (5), pdf p. 9; the specialist's problem, eq. (6), and the households, eqs. (7)–(10), pdf pp. 12–14; equilibrium, eqs. (11)–(12) and $w_t + w^h_t = P_t$, pdf pp. 14–15; the worked example with $m = 1$, pdf pp. 15–16; $P_t = D_t F(y_t)$, specialist consumption, eqs. (13)–(14), and the Euler equation and interest rate, eqs. (15)–(16), pdf pp. 16–17; the constrained and unconstrained exposures, eqs. (17)–(19), and the cut-off $y^c$, pdf pp. 17–18; the upper boundary $y^b = (1 + l)/\rho$ and $F(y^b) = y^b$, eq. (20), pdf pp. 18–19; Table 2's parameters, pdf p. 23; the risk premium and Sharpe ratio against $w/P$ with the cut-off at 9.1%, and the approximation $\gamma(\alpha^I_t)^2\operatorname{Var}_t(dR_t)$, pdf pp. 24–26; Table 3, pdf p. 29; Appendix A: $\mu_y$ and $\sigma_y$, eqs. (21)–(25), the ODE (26), the holdings $\theta_s$, $\hat\theta_b$ in each region, the lower boundary $F(0)$, eq. (27), and the restriction (28), pdf pp. 47–49; the numerical method, pdf p. 50. Table 3 puts the economy in the unconstrained region 64.45% of the time while the text below it (pdf p. 29) says 66.45%: say so in a doc comment and test against the table.

Functions in `ode.ts`: a fixed-step fourth-order Runge–Kutta and an adaptive Runge–Kutta (Dormand–Prince or Cash–Karp) for systems $u' = f(x, u)$, with dense output on a grid; name the step-size limit in a code comment. Generic, so later chapters can reuse it.

Functions in `intermediaryModel.ts`. Time is in years; rates and premia are decimals a year. Say so in each doc comment.
- `hkParams`: Table 2 ($m = 4$, $\lambda = 0.6$, $g = 0.0184$, $\sigma = 0.09$, $\rho = 0.05$, $\gamma = 2$, $l = 1.3$), with a check of restriction (28).
- `solveHk(params, options)`: the price–dividend ratio $F(y)$ on $[0, y^b]$ from the ODE (26) with both boundary conditions (eqs. (20) and (27)); the region-dependent $\theta_s$, $\hat\theta_b$ and exposures $\alpha^I$, $\alpha^h$ (eqs. (17)–(19)); $y^c$; and, as functions of the state, $\mu_y$, $\sigma_y$, the interest rate, the risk premium $\mathbb{E}_t[dR_t]/dt - r_t$, the return volatility, the Sharpe ratio and the capital share $w/P = (F(y) - y)/F(y)$. Treat the singular ends as the paper's numerical method does (pdf p. 50) or by shooting from a point near $y^b$ with $F(y^b) = y^b$ and $F'(y^b) = 1$ (pdf pp. 48–49); state the method and its limits in a code comment.
- `riskPremiumApprox(state, solution)`: $\gamma(\alpha^I)^2\sigma_R^2$ beside the exact premium, for the chapter's intuition.
- `simulateHk(seed, params, options)`: a seeded monthly path of $y_t$ by an Euler step of $dy = \mu_y dt + \sigma_y dZ$ kept inside $(0, y^b)$, with $w/P$, the risk premium, the Sharpe ratio, the interest rate and a flag for the constrained region each month; `stationaryDistribution(params, options)`: the long-run distribution of $w/P$ from one long seeded path (or the Kolmogorov forward equation; say which), and the region averages of Table 3, Panel A.
- `capitalShockPath(params, startShare, shock, years, seed?)`: a path that starts at a given capital share, applies a one-time loss to intermediary equity (a given fall in $w/P$, or a given negative dividend shock $dZ$), then runs with zero shocks (or seeded shocks), so the widget can show the jump in the premium and its slow recovery.
Reuse the root finder, `minimize` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the grid, the boundary offset and the Euler step).

Notation. Add a new §3 table, "Part XVI: intermediaries and frictions (Chapters 58–60)", after the Part XV table, with a row for each new symbol, the clash it avoids and the paper's symbol. If a parallel Part XVI library task has already added the table on `origin/main`, add rows to it instead; rebase before you finish and keep every row. Clashes to resolve: the multiplier $m$ (§3's $m_{t+1}$ is the log SDF), the share of debt-only households $\lambda$ (a risk premium), the time-discount rate $\rho$ (the Campbell–Shiller constant), dividend growth $g$ (the moment function $g_T$), labour income $l$, scaled household wealth $y_t$ (a log yield $y^{(n)}_t$), the price–dividend ratio $F(y)$ (the forward price $F_t$), specialist wealth $w_t$ (a portfolio weight $w$; the GMM weighting matrix $W$), the exposures $\alpha^I_t$ and $\alpha^h_t$ (a pricing error $\alpha$), the household's holdings $\theta_s$, $\hat\theta_b$ (a GMM parameter $\theta$), and the capital share $w/P$, which chapter 58 will set beside He, Kelly & Manela's capital ratio $\eta_t$ (Chapter 22's SDF intercept $\eta_t$ and Chapter 38's shock $\eta_{t+1}$). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `ode.ts` solves $u' = u$ and the harmonic oscillator to 1e-10 on $[0, 1]$; `solveHk` meets $F(y^b) = y^b$ and $F(0)$ of eq. (27) to 1e-6, gives $y^c = \tfrac{m}{1 + m - \lambda}F(y^c)$ to 1e-8, gives $\alpha^I$ by eq. (18) below $y^c$ and eq. (19) above it, puts the cut-off at $w/P$ within 0.005 of 0.091 (pdf p. 24), and gives a return volatility within 0.005 of 9.2% (pdf p. 22); on a seeded path long enough for every test file to run in under 30 seconds (issue #104), the unconditional and region averages of the risk premium, Sharpe ratio and interest rate and the share of time unconstrained are within stated tolerances of Table 3, Panel A ($m = 4$: 3.41%, 3.14% and 3.99%; 0.62%; 64.45%), and the share of months with a premium above 6% is of the order of Table 3, Panel B's 1.58%; the approximate premium is within 0.5 percentage points of the exact one in the unconstrained region; with $m$ raised to 8 the cut-off moves left as Table 3's $m = 8$ case implies. If the solution misses the cut-off or the Table 3 averages by more than the stated tolerances, do not tune parameters: report the gaps in the outcome. Pin the values the chapter will use: $y^c$, the cut-off share, the premium at $w/P$ of 0.05, 0.091 and 0.15, and the path of `capitalShockPath` on its default inputs. Out of scope: chapters, widgets, the intermediary factors and their tests, and edits to files other than those named.

Where jobs run: unit tests on a numerical ODE solution and seeded simulations, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the solved cut-off, return volatility and Table 3 averages beside He & Krishnamurthy's (pdf pp. 22–29), marked as theirs, and states the ODE method and its limits.
- `docs/STYLE_GUIDE.md` §3 has the Part XVI table with a row for each new symbol, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/intermediaryModel.ts`, `src/lib/math/ode.ts`, their tests, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
