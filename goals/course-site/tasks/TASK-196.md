---
id: TASK-196
title: 'Library: the Berk–Green fund economy, learning about skill, fund size, flows and survival'
milestone: M-17
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-17. Chapter 55 explains why a skilled manager need not beat the market net of fees: investors learn skill from past returns, money flows in until the expected net excess return is zero, and decreasing returns to scale eat the skill. Chapter 56 then measures skill on a seeded panel of funds from the same economy, so the economy must live in one library. `src/lib/stats/bayes.ts` already has normal–normal updating, which is exactly how Berk & Green's investors learn; nothing in `src/lib` has fund size, costs, flows or survival. Needs no data task, so it starts at once.

## Scope


Add `src/lib/finance/fundFlows.ts` and `src/lib/finance/fundFlows.test.ts`. Read first: the entries of chapters 50, 55 and 56 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the Part XIV table and the Probability and statistics table), `src/lib/stats/bayes.ts` (`normalNormalUpdate`, `normalNormalPath`), `src/lib/math/normal.ts`, `src/lib/math/quadrature.ts`, `src/lib/math/rootFind.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BerkGreen2004.pdf` (NBER working paper 9275, October 2002; cite the 2004 *Journal of Political Economy* article and name working-paper pdf pages; printed page = pdf page − 2) with `pdftotext -layout` and cite pages in doc comments for anything you take from it: the active return $R_t = \alpha + \epsilon_t$, the fee, the fixed cost and the convex variable cost $C(q)$, pdf p. 10; the investor's return and unit cost, eqs. (1)–(2), and the competitive-flow condition, eq. (3), pdf p. 11; the prior on skill and the posterior mean $\phi_t$, eq. (4), pdf pp. 11–12; the manager's problem, eqs. (5)–(9), pdf pp. 12–13; Proposition 1, eqs. (20)–(21), pdf p. 15; Proposition 2, eqs. (25)–(27), and the Bayesian recursion, eq. (28), pdf pp. 17–18; survival, Propositions 3 and 4, eqs. (29)–(30), pdf pp. 18–20; the quadratic cost $C(q) = aq^2$ and its closed forms, eqs. (33)–(43), pdf pp. 21–23; the liquidation return, eq. (44), and the flow of new money, pdf pp. 23–24; the expected flow by age, eq. (47), and Figure 1, pdf pp. 25–26; the volatility of investor returns, eq. (50), pdf p. 27; the calibration, Table 1, pdf pp. 27–28; the share of managers whose skill beats the fee and the start and minimum sizes ($q_0/\bar q = 4.7$, $\bar q$ = \$5 million, $F$ = \$75,000), pdf pp. 30–31; the constrained case, eqs. (51)–(63), pdf pp. 33–34. Figure 1's caption (pdf p. 26) and Figure 4's caption (pdf p. 31) swap or misname $\phi_0$ and $\bar\phi$; Table 1 is right. Say so in a doc comment and use Table 1.

Functions. Periods are years, as in the paper; returns are decimal excess returns over the passive benchmark, which earns zero; sizes are in \$ millions. Say so in each doc comment.
- `bgParams`: Table 1's calibration ($f = 0.015$, $\sigma = 0.20$, prior mean $0.065$, prior standard deviation $0.06$), the quadratic cost coefficient $a$ implied by $\bar\phi = 2f$ and $\bar q$ = \$5 million (state the algebra), and the fixed cost $F = f\bar q$.
- `activeAmount(q, params)`, `indexedAmount(q, params)`, `activeShare(q, params)` ($h(q)$, eq. (22)) and `unitCost(q, params)` (eq. (23)), for any $q$, in both the constrained ($q < q^c$) and the interior case; `sizeFromBelief(phi, params)` (eq. (37) and the constrained case, eq. (53)), `beliefFromSize(q, params)`, `criticalSize(params)` ($q^c$, eq. (19)) and `minimumSize(params)` ($\bar q = F/f$).
- `posteriorSkill(prior, returns, sigma)`: Berk & Green's eq. (28), computed by calling `normalNormalPath` (do not write the update again; show in a doc comment that eq. (28) is normal–normal updating with prior precision $1/\eta^2$ and data precision $1/\sigma^2$).
- `flowOfFunds(phiPrev, r, age, params)`: the percentage change in assets, eq. (43) and its constrained cases (eqs. (61)–(63)), and −1 below the liquidation return of eq. (44); `newMoneyFlow(...)`: the flow of new money as the paper defines it (pdf p. 24), with the paper's convention of −1 at liquidation; `liquidationReturn(phiPrev, age, params)` (eq. (44)).
- `survivalCurve(params, years, gridSize)`: the unconditional survival probabilities $P_t$ of Propositions 3 and 4, by the recursion of eq. (29) on a grid of beliefs with `quadrature.ts`, and the density $F_t(\phi)$ of beliefs among survivors; `expectedFlowByAge(params, age, r)`: eq. (47), from that density, to redraw Figure 1's four curves (ages 2, 5, 10, 20).
- `simulateFund(seed, params, years, alpha?)` and `simulateCohort(seed, params, funds, years)`: seeded funds whose true $\alpha$ is drawn from the prior (or given), with each year's active return, posterior mean, size, active and indexed amounts, gross return before fees, net return to investors, fees in dollars and the closing year. The output must be what chapter 55's `BerkGreen` widget plots and what the skill library (the next task) needs to build a monthly panel: say in a doc comment how a monthly panel follows from the annual parameters, or expose a `periodsPerYear` option with the conversion of $f$, $\sigma$ and the prior stated.
- `netAlphaAtFixedSize(alpha, q, params)`: the expected net excess return if the fund's size were frozen, so the widget can contrast it with zero under competitive flows.
Reuse `normalNormalPath`, the normal CDF, the quadrature, the root finder and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the grid range and size of `survivalCurve`).

Notation. Add a new §3 table, "Part XV: asset management (Chapters 55–57)", after the Part XIV table, with a row for each new symbol, the clash it avoids and the paper's symbol. If a parallel Part XV library task has already added the table on `origin/main`, add rows to it instead; rebase before you finish and keep every row. Clashes to resolve: fund size $q_t$ ($q$ is a significance level and $q_k$ an eigenvector in §3; the curriculum uses $q_t$, so either keep it with a reuse row or pick another letter); Berk & Green's prior precision $\gamma$ (§3's $\gamma$ is risk aversion and is used for nothing else) and data precision $\omega$ (Chapter 54's experience weight); their posterior mean $\phi_t$ ($\phi$ is the persistence of Part XIV; Part XIV's convention, a hat for the posterior and a subscript 0 for the prior, may fit: $\hat\alpha_t$, $\alpha_0$, $\tau_0$); the fee $f$ ($f_t$ is a factor); the fixed cost $F$ (the forward price of Part III and the F distribution); the variable cost $C(q)$ and unit cost $c(q)$ ($C_t$, $c_t$ are consumption); the cost coefficient $a$ (an intercept); the active share $h(q)$ (Chapter 54's horizon $h$); the investor's net excess return $r_t$ ($r$ is a log return in §3: use one superscript scheme for gross, net and benchmark returns that the skill library can share, such as Berk & van Binsbergen's $R^g$, $R^n$ and $R^B$); and the skill $\alpha$ (§3's pricing error: say how the two meanings relate). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `bgParams` gives $q_0/\bar q$ within 0.05 of 4.7 and $F$ within \$1,000 of \$75,000 (pdf p. 31); the share of the prior above the fee, $\Phi((0.065 - 0.015)/0.06)$, is within 0.01 of the paper's "about 80%" (pdf pp. 30–31); `sizeFromBelief` and `beliefFromSize` invert each other to 1e-12 in both cases; the investor's expected net excess return is zero to 1e-12 at every size (eq. (3)); `flowOfFunds` is zero at $r = 0$, matches eq. (43) computed by hand at three points, and equals the change in `sizeFromBelief` after one `posteriorSkill` step to 1e-12; `posteriorSkill` equals eq. (28) written out by hand to 1e-14; `survivalCurve` matches a seeded Monte Carlo of `simulateCohort` with 200,000 funds within three standard errors for years 1 to 10; and the volatility of investor returns matches eq. (50). Out of scope: chapters, widgets, value added, benchmarks and persistence (the skill library), and edits to files other than those named.

Where jobs run: unit tests on small made-up data and seeded simulations, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome lists the Table 1 calibration, the implied $a$, $q^c$, $\bar q$, $q_0$ and $F$, and the survival probabilities for years 1 to 5 next to the paper's Figure 2 (pdf p. 29), marked as theirs.
- `docs/STYLE_GUIDE.md` §3 has the Part XV table with a row for each new symbol, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/fundFlows.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
