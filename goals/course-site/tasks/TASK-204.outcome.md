# TASK-204 outcome: Library for the He–Krishnamurthy intermediary economy

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `npm test` prints "Test Files 127 passed (127)" and "Tests 1644 passed (1644)",
  `tests/notation.test.ts` included. `src/lib/math/ode.test.ts` (12 tests) checks `rk4` and `dormandPrince`
  against $e^x$ and $(\sin x, \cos x)$ to 1e-10 on $[0, 1]$, plus fourth-order convergence, backward runs, dense
  output and early stops at singular points. `src/lib/finance/intermediaryModel.test.ts` (29 tests) covers
  `hkParams`, `hkRestriction`, `solveHk`, `riskPremiumApprox`, `simulateHk`, `stationaryDistribution` and
  `capitalShockPath`. Each test states its reference: an equation or table of the paper with its pdf page, a hand
  computation, or a pinned value. The economy's test file runs in about 1 s.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, "Result (352 files): 0 errors, 0 warnings". Its one hint
  is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] The outcome sets the solved cut-off, return volatility and Table 3 averages beside He & Krishnamurthy's
  (pdf pp. 22–29), marked as theirs, and states the ODE method and its limits. Evidence: the sections "Results
  beside the paper" and "ODE method and its limits" below.
- [x] `docs/STYLE_GUIDE.md` §3 has the Part XVI table with a row for each new symbol, and the outcome lists each
  with the clash it avoids. Evidence: TASK-206 had already put the Part XVI table on `origin/main`. I rebased and
  added 20 rows for Chapter 58 to it, ahead of its Chapter 59 rows. `git diff origin/main -- docs/STYLE_GUIDE.md`
  shows only added lines, so every TASK-206 row is kept. The section "Notation" below lists each row.
- [x] `git status --short` shows only the files this task may touch. Evidence: before the commit it showed
  `M docs/STYLE_GUIDE.md` and `?? ` for `src/lib/finance/intermediaryModel.ts`, `src/lib/finance/intermediaryModel.test.ts`,
  `src/lib/math/ode.ts` and `src/lib/math/ode.test.ts`; this outcome file is the sixth. After the commit it prints
  nothing.

## Summary

**What.** `src/lib/math/ode.ts` adds `rk4` (classical fixed-step Runge–Kutta) and `dormandPrince`, an adaptive
Dormand–Prince 5(4) solver with step-size control, Hairer's fourth-order dense output on a grid, forward and backward
runs, and an early stop (`completed: false`, with `xEnd`) when the step falls below `minStep` or the right-hand side
stops being finite. The step-size limit of explicit methods is named in a comment. `src/lib/finance/intermediaryModel.ts`
adds the economy: `hkParams` (Table 2), `hkRestriction` (the left side of (28)), `solveHk`, `riskPremiumApprox`,
`simulateHk`, `stationaryDistribution` and `capitalShockPath`. It reuses `bisection` from `rootFind.ts` and
`normalRng` from `rng.ts`. `minimize` is not used, because the shooting has one unknown, which bisection brackets
safely. Time is in years; rates, premia and volatilities are decimals a year, as every doc comment says.

**How the ODE is written.** The paper's eq. (26) is not typed out: its text extraction is garbled. At each
$(y, F, F')$ the code solves the three equations that (26) combines. All three are linear in $(F'', \mu_y, r)$:
the drift of $y$ (A.1, pdf p. 48), the interest rate (16) and the Euler equation (15). The tests check this against
the paper's printed forms. The solution satisfies eq. (22) and the formulas for $\mu_y$ and $\sigma_y$ to 1e-9. It
matches the closed form for $r$ on pdf p. 49 (which involves $F''$ through $G'$) to 1e-12. Its $F''$ matches a
central difference of the solved $F$ to 1e-5. At $y = 0$ the system gives eq. (27) exactly.

### ODE method and its limits

The paper's "forward shooting and line connecting" (pdf p. 50). For a trial $F(0)$, eq. (27) gives $F'(0)$, and $F$
is the line $F(0) + F'(0)y$ up to $\varepsilon = 0.1$. From there `dormandPrince` (tolerance 1e-10) carries
$(F, F')$ to $y^b - \eta$, with $\eta = 10^{-4}$ (the paper uses $10^{-3}$). Bisection on $F(0)$, bracketed from
$[y^b, 2y^b]$, sets $F(y^b - \eta) = y^b - \eta$ in place of $F(y^b) = y^b$. The values come out as the paper
requires: $F(y^b) - y^b = -3 \times 10^{-9}$, and $F'(y^b - \eta) = 0.99994$, close to the paper's $F'(y^b) = 1$
(pdf p. 49). Results: $F(0) = 61.2376$ and $F'(0) = -0.59125$. Changing $\varepsilon$ to 0.01, or $\eta$ to
$10^{-5}$ or $10^{-3}$, moved $F$ by at most $3 \times 10^{-7}$ on $[0.2, 45.99]$. Limits, as named in the code:
1. Below $\varepsilon$, $F$ is a line, not the ODE's solution. The stationary path never goes there: $w/P$ stayed
   below 0.6, and $y < \varepsilon$ means $w/P > 0.99$.
2. Above $y^b - \eta$, $F$ is a line, and paths stop at $y^b - \eta$. The paper shows the economy never reaches
   $y^b$ (pdf p. 19).
3. Between the 4001 grid points, $F$ and $F'$ are cubic Hermite interpolants. $F''$ comes from the ODE at the
   interpolated point, so it degrades as $1 + l - \rho y \to 0$.
4. The simulation uses monthly Euler steps, as the paper's simulation unit is monthly (pdf p. 24). Near $y^b$ the
   drift diverges like $-1/(1 + l - \rho y)$ (pdf p. 51). A step that would leave $(0, y^b - \eta)$ is split into
   halves, each with half the Brownian increment, recursively. Halving the increment is not a Brownian bridge.
   Before I added the split, seed 3 overshot and stuck at the upper edge. On 50 000 years, four or thirty sub-steps a
   month moved the region premia by less than 0.03 points.
5. `stationaryDistribution` uses one long seeded path (100 000 years after 1000 years of burn-in), not the
   Kolmogorov forward equation. The paper uses 5000 paths of 4000 years (pdf p. 24). Across seeds 1–3, the
   unconstrained share varies by about 0.7 points and the region premia by at most 0.02 points.

### Results beside the paper

He & Krishnamurthy's numbers are marked "theirs". Mine are from `solveHk()` and `stationaryDistribution()` (seed 1,
100 000 years), at Table 2's parameters unless the row says $m = 8$.

| Quantity | Mine | Theirs (pdf page) | Test tolerance |
|---|---|---|---|
| Cut-off $w/P$ | 0.0909 (= 0.4/4.4 exactly) | 0.091 (p. 24) | 0.005 |
| Cut-off $y^c$ | 41.4485 | not reported | pinned to 1e-4 |
| Cut-off $w/P$, $m = 8$ | 0.0476 (= 0.4/8.4) | left of 0.091 (Table 3, p. 29) | moves left |
| Return volatility, stationary mean of $\sigma_R$ | 9.28% | 9.2% (p. 22) | 0.5 points |
| Risk premium: avg / unc. / const. | 3.43 / 3.14 / 3.98% | 3.41 / 3.14 / 3.99% (Table 3, p. 29) | 0.1 points |
| Sharpe ratio: avg / unc. / const. | 36.95 / 33.82 / 43.06% | 36.95 / 33.79 / 43.19% | 1 point |
| Interest rate: avg / unc. / const. | 0.62 / 0.87 / 0.13% | 0.62 / 0.87 / 0.12% (also p. 23) | 0.1 points |
| Debt/assets: avg / unc. / const. | 55.42 / 50.35 / 65.30% | 55.29 / 50.26 / 65.24% | 1 point |
| Share of time unconstrained | 66.09% | 64.45% in Table 3; 66.45% in the text (p. 29) | 3 points from 64.45 |
| Months with premium > 3 / 6 / 9 / 12% | 94.74 / 1.47 / 0.21 / 0.06% | 93.93 / 1.58 / 0.26 / 0.08% (Panel B) | > 6%: within a factor 2 |
| $m = 8$: premium avg / unc. / const. | 3.44 / 3.28 / 4.05% | 3.43 / 3.28 / 4.07% | 0.1 points |
| $m = 8$: interest rate avg / unc. / const. | 0.59 / 0.73 / 0.02% | 0.58 / 0.72 / 0.00% | avg within 0.1 points |
| $m = 8$: debt/assets avg / unc. / const. | 55.12 / 52.12 / 67.07% | 54.86 / 51.89 / 67.08% | not tested |
| $m = 8$: share unconstrained | 79.94% | 80.39% | 3 points |

No tolerance is missed, and no parameter was tuned. Table 3 prints 64.45% unconstrained, and the text below it says
66.45%. The table's 64.45 and 33.55 sum to 98, not 100. With 66.45% as the weight, its region averages reproduce its
unconditional ones (debt/assets: $0.6645 \times 50.26 + 0.3355 \times 65.24 = 55.29$). So the text's figure looks
right. The doc comment says so, and the test compares with the table's figure, as the spec asks; mine is 1.6 points
from 64.45 and 0.4 points from 66.45. Panel B's row says "the probability that the economy will ever reach" the
premium; I report the share of months, which matches it to within 0.1 points.

Values pinned for Chapter 58: $y^c = 41.4485$; cut-off share 0.0909. Premium at $w/P$ = 0.05, 0.091 and 0.15:
4.756%, 3.126% and 3.204% a year. `capitalShockPath()` on its defaults (from $w/P = 0.15$, a loss of 0.10 to 0.05,
20 years, no further shocks):

| | $w/P$ | Premium |
|---|---|---|
| Just before | 0.150 | 3.204% |
| Just after | 0.050 | 4.756% |
| 1 year | 0.0530 | 4.567% |
| 5 years | 0.0618 | 4.094% |
| 10 years | 0.0689 | 3.793% |
| 20 years | 0.0766 | 3.521% |

### Deviations from the spec

1. **The premium approximation.** The spec, following pdf p. 25, asks for $\gamma(\alpha^I)^2\sigma_R^2$. The paper's
   own step is $\operatorname{Var}_t(dc/c) \approx (\alpha^I)^2\operatorname{Var}_t(dR)$. That gives
   $\operatorname{Cov}_t(dc/c, dR) \approx \alpha^I\operatorname{Var}_t(dR)$, so the premium is about
   $\gamma\alpha^I\sigma_R^2$; the printed square looks like a slip. As printed, the formula gives 7.2% at
   $w/P = 0.15$, where the exact premium is 3.2%, so it misses the spec's 0.5-point test by about 4 points.
   `riskPremiumApprox` returns $\gamma\alpha^I\sigma_R^2$, and its doc comment explains why. Even so, the 0.5-point
   test holds only for $w/P \ge 0.11$, the bulk of the stationary distribution (its median lies between 0.10 and 0.11). Just above the
   cut-off the gap reaches 0.63 points. The tests show both gaps. The function takes the state $y$ and the solution,
   `riskPremiumApprox(y, solution)`.
2. **Which region is which.** The spec's test reads "eq. (18) below $y^c$ and eq. (19) above it", as the text on
   pdf p. 18 says. But that text's own condition, $(1 - \lambda)w^h \ge m w$, holds for large $y$, and Appendix A
   (pdf p. 49) puts the unconstrained region at $0 < y \le y^c$. So the constraint binds above $y^c$, at low $w/P$.
   The code and the test use eq. (18) above $y^c$ and eq. (19) below it, and the doc comment names the typo.
3. **The capital shock** is a given fall in $w/P$, one of the two options in the spec, with defaults so that it has
   a "default path" to pin.
4. **Debt/assets and volatility averages** are added to the region averages. They match Table 3 closely and cost one
   line each. Table 3's income ratio is left out: no reading of its definition I tried (pdf p. 23) matched it.
5. **Brownian motion.** TASK-206 gave $Z_t$ to Chapter 59's supply, so the paper's $Z_t$ is written $dB_t$.

### Notation

Each new symbol in the Part XVI table, with the paper's letter and the clash it avoids:

| Symbol | Paper | Clash avoided |
|---|---|---|
| $\chi$ | $m$ | The log SDF $m_{t+1}$, which Chapter 58 itself uses (curriculum) |
| $\omega_{\text{bond}}$ | $\lambda$ | A risk premium $\lambda$ |
| $\omega^H_t$ | $\alpha^h_t$ | A pricing error $\alpha$ |
| $\mu_d$, $\sigma_d$ | $g$, $\sigma$ | The GMM moment $g_T$; bare $\sigma$ as a return's standard deviation |
| $dB_t$ | $dZ_t$ | Chapter 59's supply $Z_t$ and Chapter 32's characteristics $Z_t$ |
| $-\log\delta$ | $\rho$ | The Campbell–Shiller constant $\rho$ (written as Part IX writes a rate of time preference) |
| $\iota$ | $l$ | The characteristic index $l$ of Chapter 32 and the eigenvalue $\ell_k$ |
| $E_t$ | $w_t$ | A portfolio weight $w$ and the GMM weighting matrix $W$ |
| $W^H_t$ | $w^h_t$ | The GMM weighting matrix $W$, Chapter 14's total wealth $W_t$, Chapter 59's capital $W_t$ |
| $H_t$ | $H_t$ (kept) | The rotation $H$ of Chapters 31 and 34, which is never dated |
| $y^H_t$ | $y_t$ | The log yield $y^{(n)}_t$ and Chapter 14's log labour income $y_t$ |
| $y^H_{\mathrm{c}}$, $y^H_{\mathrm{b}}$ | $y^c$, $y^b$ | As $y^H_t$; upright subscripts so the c is not consumption |
| $\mathit{PD}(y^H)$ | $F(y)$ | The forward price $F_t$ |
| $E_t/P_t$ | $w/P$ | He, Kelly & Manela's capital ratio $\eta_t$, which Chapter 58 sets beside it; Chapter 22's $\eta_t$; Chapter 38's $\eta_{t+1}$ |
| $w^I_t$ | $\alpha^I_t$ | A pricing error $\alpha$ |
| $h^{\text{risky}}_t$, $h^{\text{bond}}_t$ | $\theta_s$, $\hat\theta_b$ | The GMM parameter $\theta$ |
| $\mu_y$, $\sigma_y$ | $\mu_y$, $\sigma_y$ (kept) | None: the subscript names the state |
| $C_t$, $C^H_t$ | $c_t$, $c^h_t$ | Log consumption $c_t$ |
| $r^f_t$ | $r_t$ | A log return $r_t$ |
| $\sigma_{R,t}$ | (none) | A return's standard deviation is otherwise bare $\sigma$ |

$\gamma$, $P_t$, $D_t$ and $SR$ keep their §3 meanings. The library's code and comments keep the paper's letters;
its header maps them to these symbols.

**Where jobs ran.** Everything ran on this MacBook: the build, the tests and the seeded simulations, each a few
seconds. Nothing reads CRSP, option or tick data, and nothing went to the cluster or the CEMFI PC.

**Verified revision.** Rebased on `origin/main` at `a171ea5` (TASK-206). The Verify commands passed on the code
commit `656a860` with this outcome added.

**Follow-ups.** Chapter 58 can use `solveHk().state`, `stationaryDistribution` and `capitalShockPath` directly. The
row for He, Kelly & Manela's capital ratio belongs with the intermediary-factor library or chapter task.
