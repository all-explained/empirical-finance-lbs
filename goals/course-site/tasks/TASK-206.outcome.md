# TASK-206 outcome: Library for liquidity spirals and slow-moving capital

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: `npm test` exit 0, "Test Files 124 passed (124)", "Tests 1597 passed (1597)", with
  `tests/notation.test.ts` (4 tests) green. `src/lib/finance/liquiditySpirals.test.ts` has 21 tests and
  `src/lib/finance/slowCapital.test.ts` 12; together they run in under 1 second. The reference values:
  `varMargin` against 2.326(5 + 0.3|ΔP_1|) to 1e-3 and against eqs. (20)–(21) by hand; `customerDemand` against
  eq. (12) by hand; `speculatorDemand` against W_1/m by hand; `equilibria` against Figure 2 (86.527 and 120 at
  η_1 = 0, a unique 78.605 at η_1 = −150); `priceCorrespondence` against the closed-form jump point
  η_1 = 40·m(120) − 750; `spiralDecomposition` against a central finite difference to 1e-6, long and short;
  `slowCapitalPath` against the available mass 0.225, market clearing to 1e-10, the steady state by hand and the
  all-frequent benchmark −20; `recoveryRate` against an exact envelope 5e^{−0.02t} (κ = 0.02 to 1e-12).
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, "Result (345 files): 0 errors,
  0 warnings, 1 hint". The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), not in
  this task's files.
- [x] The outcome sets the equilibria of the numerical example beside Brunnermeier & Pedersen's Figure 2 and the
  path's drop and overshoot beside Duffie's Figures 5 and 6, marked as theirs, says which reading of σ_2 reproduces
  Figure 2, and states the derivation of the linear system. Evidence: the sections "Brunnermeier & Pedersen:
  ours beside theirs", "Duffie: ours beside theirs" and "Derivation of the linear system" below.
- [x] `docs/STYLE_GUIDE.md` §3 has a Part XVI table with rows for the new symbols, and the outcome lists each with
  the clash it avoids. Evidence: the table "Part XVI: intermediaries and frictions (Chapters 58–60)" sits after
  the Part XV table, with 21 rows; the section "Notation" below lists them.
- [x] `git status --short` shows only the task's files. Evidence: before the commit it listed
  `docs/STYLE_GUIDE.md`, `src/lib/finance/liquiditySpirals.ts`, `src/lib/finance/liquiditySpirals.test.ts`,
  `src/lib/finance/slowCapital.ts`, `src/lib/finance/slowCapital.test.ts`, and this file. After the commit it is
  empty.

## Summary

**What.** Two library modules for Chapter 59 and their tests.

`src/lib/finance/liquiditySpirals.ts` runs Brunnermeier & Pedersen's time-1 market with one asset:
- `varMargin(p, market)`: informed margins, eqs. (20)–(21), or uninformed margins, eq. (22), using `invCdf`
  from `normal.ts`.
- `customerDemand(p, market)`: eq. (12), summed over the two customers present.
- `speculatorDemand(p, market)`: the optimal position as a range, which is a single number except at P_1 = v_1.
  Wealth is W_1 = W_0 + (P_1 − P_0)x_0 + η_1, so an existing position creates the loss effect.
- `equilibria(market, scan?)`: every equilibrium price. Each is marked stable or unstable as the paper defines it
  (pdf p. 23). Each also gives Λ_1, x_1 and the shadow cost φ_1 of eq. (14).
- `priceCorrespondence(market, 'eta1' | 'dv1', grid)`: the equilibrium prices over a grid of one shock, as
  Figure 3 draws them.
- `spiralDecomposition(market, p)`: the slope ∂P_1/∂η_1 of eqs. (23)–(24), split into four parts: the direct
  effect, the margin spiral, the loss spiral and their interaction. It also returns the loops of Figure 4.
- `spiralExample`: the numerical example of pdf p. 23.

`src/lib/finance/slowCapital.ts` runs Duffie's market:
- `slowCapitalPath(params, horizon)`: the price, the gap to the steady state, each cohort's position and the
  available mass, after a surprise supply shock at date 1.
- `recoveryRate(path)`: the decay rate κ and its half-life. The half-life comes from `halfLife` in `var.ts`.
- `duffieExample`: the parameters of pdf p. 16.

**How.** I read `BrunnermeierPedersen2009.pdf` and `Duffie2010.pdf` with `pdftotext -layout`. I also rendered the
figure pages to images to read Figures 2, 3, 5 and 6, which are not in the text layer. The equilibria come from
scanning a grid on each side of v_1 and bisecting each sign change with `bisection` from `rootFind.ts`. Perfect
liquidity is tested in closed form. The price path solves one linear system with `solve` from `linalg.ts`. The fit
of κ uses `ols` from `stats/ols.ts`. Every doc comment cites pdf pages, not printed pages: Brunnermeier &
Pedersen's printed page is the pdf page − 2, and Duffie's journal page is the pdf page + 1236.

**Deviations from the spec.**
1. Notation. Chapter 59 uses both papers, so the spec's list would have given one letter two meanings in the same
   chapter. I made these changes, and the style-guide rows record them:
   - Both prices are written §3's P_t. Brunnermeier & Pedersen write p_t, a log price in §3; Duffie writes S_t.
   - Duffie's dividends are written §3's D_t; he writes X_t. His demands D_t and K_t become positions
     x^in_t and x^fr_t.
   - Duffie's risk aversions θ and φ become γ_in and γ_fr. Brunnermeier & Pedersen's θ (the ARCH loading) and φ_1
     (the shadow cost) appear in the same chapter.
   - Duffie's gross rate r becomes 1 + R^f.
   - Proposition 4's k and l become the loop gains g_m and g_x. The paper's k would clash with Duffie's k.

   The library follows the same names: `gammaInattentive`, `gammaFrequent` and `riskFree` (net, 0.01), and
   `marginGain` and `lossGain`.
2. `recoveryRate` takes only the path, as the spec says. The path carries its `params`, so the function can drop
   the last 2k dates, where the horizon cut distorts the path.
3. Figure 3, Panel A: the text says it holds Δv_1 = −5 (pdf p. 25). The panel draws the perfect-liquidity branch at
   120, which needs Δv_1 = −20 (v_1 = 120). I followed the panel. A doc comment records the mismatch.
4. Our Duffie path matches his gaps, but not the level his Figure 5 prints. See below.

**Limits named in code comments:**
- The scan of `equilibria` covers v_1 ± 200 in 0.1 steps. It misses roots closer than one step, and roots where
  excess demand touches zero without crossing.
- The loop list is capped at 10,000 terms.
- The dense O(horizon³) solve is fine up to a few hundred dates.
- The path is forced onto P_∞ after the horizon. A horizon of 10k matches 20k to 1e-9 on the first 4k dates, and a
  test checks this.
- The κ fit drops peaks within 2k dates of the horizon and needs three peaks.

**Verified revision.** `a6136cf` (branch `goal/course-site/task-206`, rebased onto `origin/main` at `e6edc0a`),
plus a test-name typo fix (P_0 for p_0) in the commit that adds this file. I ran `npm ci`, `npm test` and
`npm run build` on `a6136cf`. After the typo fix, I ran the two test files and the notation test again: 37 passed.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test`, `npm run build`, and the scratch
checks (small closed forms and linear systems, seconds). Nothing reads CRSP, option or tick data, so nothing went to
the cluster or the CEMFI PC.

**Proposed follow-ups.** None needed for the library. The chapter task should plot Duffie's gap P_t − P_∞, not
the level, when it sets the widget beside his figures.

## Brunnermeier & Pedersen: ours beside theirs

**Which σ_2 reproduces Figure 2.** Customers know the fundamental, so σ_2 = σ + θ|Δv_1|. The example gives
v_1 = 120 and p_0 = 130 but not v_0 (pdf p. 23). There are two readings:
- v_0 = p_0 = 130. Then Δv_1 = −10 and σ_2 = 8. The illiquid equilibria are 116.480 (stable) and 118.186
  (unstable), nowhere near 86.5.
- v_0 = 140. Then Δv_1 = −20 and σ_2 = 11. The stable illiquid equilibrium is 86.527, the paper's "about 86.5".

Figure 3, Panel B, settles it: its perfect-liquidity branch passes 140 at Δv = 0 and 120 at Δv = −20
(pdf p. 26), so v_0 = 140, and the time-0 price is 10 below the fundamental. `spiralExample` uses this
reading. The tests pin both readings.

| Quantity | Theirs (pdf page) | Ours |
|---|---|---|
| Figure 2, Panel A, η_1 = 0: equilibria | perfect liquidity at 120; an illiquid one at "about 86.5"; an unstable one between them (p. 25) | 120 stable; 86.5272 stable; 119.6395 unstable |
| Figure 2, Panel B, η_1 = −150 | a unique, illiquid equilibrium, "highly illiquid" (p. 25) | 78.6051, unique and stable |
| Margin at π = 1% | 2.326(5 + 0.3\|Δp_1\|) (p. 23) | Φ⁻¹(0.99)(5 + 0.3\|ΔP_1\|), Φ⁻¹(0.99) = 2.32635 |
| Figure 3, Panel A: where perfect liquidity starts | near η_1 = 0, as read off the figure (p. 26) | η_1 = 40·m(120) − 750 = −5.57 |
| Figure 3, Panel A: end of the illiquid branch | about η_1 = 130, at a price of about 102 (read) | between η_1 = 120 (99.3 stable, 106.8 unstable) and 130 |
| Figure 3, Panel A: η_1 = −700 | about 60 (read) | 60.76 |
| Figure 3, Panel B: perfect-liquidity branch | from Δv ≈ −20 (price 120) to a kink at Δv = 0 (price 140) (read) | Δv in [−20.20, 0.20] |
| Figure 3, Panel B: Δv = −30 and +30 | about 36 and about 148 (read) | 35.73 and 147.98 |
| Figure 3, Panel B: end of the illiquid branch | about Δv = −16.5, at a price of about 110 (read) | between Δv = −18 (97.4) and −16.6 |

**Spiral terms at the illiquid equilibrium of Figure 2** (86.527; x_1 = 17.87 shares; x_0 = 0):
- ∂P_1/∂η_1 = 0.065450.
- The direct effect is 0.036036.
- The margin spiral adds 0.029414 (g_m = 0.4494).
- The loss spiral and the interaction are 0.
- φ_1 = 1.7975.

With x_0 = 5, both spirals are positive, and their interaction is positive too (pdf p. 29); a test checks this.

## Duffie: ours beside theirs

Duffie's figures carry no numbers in the text, and Figure 6 has no tick labels. I read Figure 5 off a 300 dpi
render. For Figure 6, I fixed the vertical scale so that the k = 32 curve has Figure 5's date-1 gap. All "theirs"
values below are readings, so they are approximate.

| Quantity | Theirs (Figures 5–6, pdf pp. 16–17) | Ours |
|---|---|---|
| Available mass at date 1 | 0.225 (p. 16) | 0.225 |
| Date-1 gap P_1 − P_∞, k = 32, q = 0.8 | ≈ −7.2 (Figure 5: −11.4 against a long-run −4.2) | −6.636 |
| Overshoot above P_∞, k = 32, q = 0.8 | ≈ +0.85, at date ≈ 29 | +0.755, at date 26 |
| Next dip below P_∞ | ≈ −0.2, at date ≈ 46 | −0.215, at date 42 |
| Date-1 gap, k = 24, q = 0.6 | ≈ −2.1 (Figure 6) | −2.283 |
| Date-1 gap, k = 16, q = 0.4 | ≈ −0.6 (Figure 6) | −0.765 |
| Order of the date-1 drops in Figure 6 | k = 32, q = 0.8 deepest; k = 16, q = 0.4 shallowest | the same |
| Level: date-1 price, and long-run price P_∞ | −11.4 and −4.2 (Figure 5) | −29.440 and −22.803 |

The gaps agree to about 10% and the timing to about 3 periods, and the shape matches: a drop, a recovery that
overshoots, then damped ripples. The levels do not agree. With these demands, a market where every investor
trades every period settles at −Zγ_frσ_D²/R^f = −20, and a test checks this. Inattentive investors carry risk for
k periods, which pushes the level lower, to −22.8. So with eqs. (2)–(4) and the stated parameters, a long-run drop
of only 4.2 cannot happen. The two figures also disagree with each other:
- In Figure 6, the k = 32 curve settles about 2.6 times its date-1 gap below its start.
- In Figure 5, it settles 0.56 times its date-1 gap below its start.

So the figures do not share a vertical scale. The article does not print the appendix that would explain this. The
library therefore reports the gap, and the chapter should plot the gap.

**κ for the chapter** (q = 0.8, horizon 10k), from a least-squares fit at the peaks of |gap|:

| k | κ | half-life (periods) |
|---|---|---|
| 8 | 0.29637 | 2.34 |
| 16 | 0.14893 | 4.65 |
| 32 | 0.07445 | 9.31 |

κ rises with the arrival rate 1/k, and κ·k ≈ 2.4 in all three cases.

## Derivation of the linear system

This derivation is ours. It is stated in the doc comment of `slowCapitalPath`, and the clearing test checks it.
1. From date 1 on, supply is Z for ever and everyone knows it. Dividends D_t are i.i.d. with mean 0 and variance
   σ_D². So investors learn nothing new, and the price path P_1, P_2, … is deterministic. The only risk is
   dividends.
2. Write R = 1 + R^f. A cohort that buys at t holds until t + k. It receives P_{t+k} + Σ_{i=1}^{k} R^{k−i}D_{t+i}
   (pdf p. 14). Its mean payoff in excess of financing is P_{t+k} − R^kP_t, and the variance is
   V_k = σ_D²Σ_{j<k} R^{2j}.
3. A frequent investor faces P_{t+1} − RP_t and σ_D².
4. The CARA demands of pdf p. 15 are then:
   - x^in_t = (q/k)(P_{t+k} − R^kP_t)/(γ_inV_k), for the cohort that trades at t;
   - x^fr_t = (1 − q)(P_{t+1} − RP_t)/(γ_frσ_D²), for the frequent investors.
5. Eqs. (2)–(3) keep the k − 1 earlier cohorts' x^in_{t−1}, …, x^in_{t−k+1} off the market. So clearing, eq. (4),
   is x^in_t + x^fr_t + Σ_{j=1}^{k−1} x^in_{t−j} = Z for t ≥ 1, with x^in_s = 0 for s ≤ 0 (his H_0 = 0).
6. Each equation is linear in P_{t−k+1}, …, P_{t+k}. So the path solves one banded system.
7. The end condition is P_t = P_∞ for t beyond the horizon. P_∞ solves the same equation with a constant price:
   P_∞ = −Z/(R^f(1 − q)/(γ_frσ_D²) + (R^k − 1)q/(γ_inV_k)).

One reading is ours: Duffie's μ_{t,t+k} is the mean payoff in excess of financing. This is what makes demand zero
at zero supply, and the article does not print the appendix where it is defined.

## Notation

Each new row of the Part XVI table, and the clash it avoids:

| Symbol | Paper's symbol | Clash avoided |
|---|---|---|
| P_t, ΔP_t | p_t (B&P), S_t (Duffie) | §3's log price p_t; GMM's S, Part XV's S_i, Chapter 37's S_t |
| x^±_t; x_t | the same | §3's predictor x_t (Chapter 59 has none and says so) |
| x^in_t, x^fr_t | D_t, K_t | §3's dividend D_t; K, the number of factors |
| m^±_t | the same | the log SDF m_{t+1} (unsigned, dated t + 1) |
| W_t | the same | the GMM weighting matrix W (bare) |
| Z_t | the same, in both papers | Chapter 32's characteristics matrix Z_t |
| Λ_t | the same | Chapter 37's Λ(s_t); Part XII's prices of risk Λ_0, Λ_1 |
| v_t, Δv_t | the same | §3's AR(1) shock v_{t+1} |
| σ, θ; σ_t | the same | θ, the GMM parameter (bare θ in Chapter 59 is the ARCH loading) |
| π | the same | none in meaning: a probability, as π(s) is; no argument or date |
| η_t | the same | Chapter 22's SDF intercept η_t, Chapter 38's shock η_{t+1}, Chapter 58's capital ratio η_t |
| φ_1 | the same | the AR(1) persistence φ (undated) |
| a | the same | a regression intercept |
| g_m, g_x | k, l | Duffie's k in the same chapter; the GMM moments g(x_t, θ), g_T(θ) |
| q | the same | Part VII's significance level q; Part XV's fund size q_t |
| k | the same | a factor index (here k is a horizon in periods, as in §3's R_{t→t+k}) |
| γ_in, γ_fr | θ, φ | B&P's θ and φ_1 in the same chapter |
| 1 + R^f | r | §3's log return r |
| D_t, σ_D² | X_t | Chapter 37's habit X_t and the payoff X_{t+1} |
| P_∞ | (none) | a star marks a chosen value, and a bar marks a mean |
| κ | the curriculum's κ | the Campbell–Shiller constant κ |
