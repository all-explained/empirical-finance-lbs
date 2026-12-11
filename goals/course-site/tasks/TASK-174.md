---
id: TASK-174
title: "Library: dividend strip prices and returns, put–call parity, the Lucas benchmark and Gormsen's two-factor equity term structure"
milestone: M-15
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-15. Chapter 49 splits the index into claims to single dividends, shows how options give the price of the near ones, and asks how expected returns change with maturity and over the cycle. Strip prices from options are licensed exchange data that the course does not have, so the chapter uses seeded simulations: a Lucas economy where strip prices have a closed form, a seeded option chain from which put–call parity recovers a planted strip price, and Gormsen's two-factor model, whose strips have exponential-affine prices and whose term premium turns with the cycle. `src/lib` has Black–Scholes prices (`optionBound.ts`) and the log dividend–price ratio from Shiller (`persistenceSample.ts`), but no strip pricing. Needs no data task, so it starts at once.

## Scope


Add `src/lib/finance/dividendStrips.ts` and its test file. Read first: the entry of chapter 49 in `docs/CURRICULUM.md` and its row in the "Data wanted later" table, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Part III table with $K$, $\mathrm{call}_t(K)$ and $\mathrm{put}_t(K)$, the predictability table with $dp_t$, the "Bonds and the term structure" table and the Part XIII table the entropy library adds), the `shiller-monthly` row of `docs/DATA.md`, `src/lib/finance/optionBound.ts` (`blackScholes`, `seededSmile`), `src/lib/finance/affine.ts` (how Part XII wrote exponential-affine recursions), `src/components/plots/persistenceSample.ts` (`shillerValuation`), `src/lib/math/linalg.ts` and `src/lib/math/rng.ts`.

Readings. Open with `pdftotext -layout` and cite pages in doc comments for anything you take from them:
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/VanBinsbergenBrandtKoijen2012.pdf` (NBER working paper 16455, October 2010; cite the 2012 *American Economic Review* article and name working-paper pdf pages; printed page = pdf page − 2): the index as the sum of strips and the short-term asset, pdf p. 4; put–call parity and the cost-of-carry formula, eqs. (1)–(4), pdf p. 7; the Lucas economy and its strip prices, eqs. (5)–(9), pdf pp. 8–9; the median across matched strikes, pdf p. 10; the dividend steepener, eq. (10), pdf p. 10; the two strategy returns, eqs. (11)–(12), pdf p. 11; Table 1 (1996:2 to 2009:10), pdf p. 29; what the habit, long-run-risk and disaster models imply for strips, pdf pp. 19–21.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/Gormsen2021.pdf` (the published *Journal of Finance* article; journal page = pdf page + 1958): the term premium and the predictive regression on $d_t - p_t$, eq. (2), pdf p. 6; equity yields and the yield spread, eqs. (4)–(5), pdf p. 7; Table I, pdf p. 4; the model, eqs. (11)–(16), pdf pp. 28–29; prices, eqs. (17)–(22), pdf p. 29; expected returns, eqs. (23)–(25), and the measurement equation (27), pdf p. 30; Table X and the fixed values ($x_d$, the risk-free rate, the market's long-run return), pdf p. 31; the signs of $A_n$, $B^z_n$, $B^x_n$ and of the two premia, pdf pp. 32–33.

Units. One period is one month; strip maturities are in months; rates are decimal log rates per month, annualised by 12 on output; say so in each doc comment.

Functions:
- `lucasStrips(params, maxN)`: with i.i.d. consumption growth and $D_t = C_t$, the price of each strip over today's dividend and of the first $k$ strips, eq. (9); the price–dividend ratio of the index as their sum, with its closed form and the condition for it to be finite; and each strip's expected log excess return (equal across maturities here: derive why in a doc comment).
- `shortTermAsset(put, call, S, K, r, T)`: eq. (3); `shortTermAssetFromFutures(S, F, r, T)`: eq. (4); `steepener(...)`: eq. (10); `stripStrategyReturns(...)`: eqs. (11)–(12).
- `seededOptionChain(seed, spec)`: puts and calls on a dividend-paying index at several strikes and two maturities, priced with `blackScholes` on the index less the present value of a planted dividend stream (name that pricing assumption in a doc comment), with optional seeded quote noise; and `stripFromChain(chain)`: the strip price from put–call parity at each strike and their median, as van Binsbergen, Brandt & Koijen do (pdf p. 10).
- `gormsenModel(params)` with the Table X estimates and the fixed values of pdf p. 31 as defaults; `gormsenLoadings(model, maxN)`: $A_n$, $B^z_n$, $B^x_n$ from eqs. (20)–(22); `gormsenStrips(model, state, maturities)`: each strip's price over today's dividend, eq. (18), the index price–dividend ratio as their sum (state where you truncate it and why), each strip's expected excess return split into the dividend-risk and discount-rate-risk premia of eq. (25), and the equity yields of eqs. (4) and (27) (check that the two agree, and say how); `simulateGormsen(seed, model, months)`: a seeded path of $z_t$ and $x_t$ with the index $d_t - p_t$, strip prices and one-year returns at chosen maturities; `termPremiumRegression(path, n, m)`: eq. (2) on the simulated path, with the good-times and bad-times averages of Figure 1 (bad times: $d_t - p_t$ in its top quintile).
- Single-factor variants for the widget's model selector: dividend risk only (price of discount-rate risk set to zero) and discount-rate risk only ($x_d = 0$), with a doc comment that ties each to its row of Table I.
- `shillerCycle(valuation, model)`: maps the model's $x_t$ to the percentile of its index $d_t - p_t$ within Shiller's monthly history from `shillerValuation`, for a cycle slider.
Reuse `blackScholes`, `shillerValuation`, the linear algebra and the RNG helpers; do not copy them.

Notation. Add rows to the Part XIII table of §3 for the new symbols, each with the clash it avoids and the paper's symbol. Clashes to resolve: the curriculum writes a strip price $P^{(n)}_t$ and a strip yield $e^{(n)}_t$, but §3's $P^{(n)}_t$ is a zero-coupon bond and $e$ a residual (for example $P^{D,(n)}_t$ and $\mathit{ey}^{(n)}_t$, with the curriculum's symbols named in the row); van Binsbergen, Brandt & Koijen's strike $X$ and short-term asset $P_{t,T}$ ($X_{t+1}$ is a payoff, and §3 writes the strike $K$); Gormsen's $x_t$, $z_t$ (a predictor and a conditional state in §3; $x_t$ is also the Part XII bond state), $A_n$, $B^z_n$, $B^x_n$ (the bond loadings of Part XII), $\sigma_d$, $\sigma_z$, $\sigma_x$ (row vectors here; §3's $\sigma$ is a standard deviation), $x_d$, $\lambda_d$, $\lambda_{x,t}$ (factor risk premia in §3), $\mu_g$ and $\varepsilon_{t+1}$. Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `lucasStrips`' sum of strips equals the closed-form price–dividend ratio to 1e-10, and each strip price matches a seeded Monte Carlo of $\mathbb{E}_t[M_{t,t+n}D_{t+n}]/D_t$ within three standard errors; `shortTermAsset` and `shortTermAssetFromFutures` give the same price on a consistent chain to 1e-12; `stripFromChain` recovers the planted strip price to 1e-10 without noise and within a stated band with noise; `gormsenLoadings` satisfies eq. (22)'s closed form for $B^z_n$ to 1e-12 and the recursion matches a seeded Monte Carlo of eq. (17) within three standard errors; $\mathbb{E}_t[M_{t+1}] = e^{-r^f}$, eq. (16), to 1e-12; the premia of eq. (25) match the simulated mean one-month excess returns within a stated band; at the defaults, the signs of $A_n$, $B^z_n$, $B^x_n$ and of the two premia are those stated on pdf pp. 32–33, the average term premium is negative and the regression slope of eq. (2) is positive (countercyclical), as the paper reports; and pinned values of `shillerCycle` on the committed data. State the time one `gormsenStrips` call over 1 to 120 months takes on the test machine; it must be low enough to redraw a widget on every slider move. Out of scope: chapters, widgets, the habit and long-run-risk strip curves (the chapter cites them from the paper), and edits to files other than those named.

Where jobs run: unit tests on seeded simulations and the committed `shiller-monthly`, seconds, on the MacBook. Nothing reads CRSP, option or tick data.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome compares, on a long seeded simulation at the defaults, our average market excess return, regression slope and yield-spread figures with Gormsen's Table X, Panel B (pdf p. 31), marked as his, and explains any gap.
- The outcome states the measured time of one `gormsenStrips` call and the truncation of the index sum.
- `docs/STYLE_GUIDE.md` §3 Part XIII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/dividendStrips.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
