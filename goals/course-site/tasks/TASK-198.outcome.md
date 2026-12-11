# TASK-198 outcome: Library for benchmarked demand and prices, index weights at a size cut-off, and sharp and fuzzy RD

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: after merging `origin/main`, `npm test` gives 118 files and 1,508 tests passed, with
  `tests/notation.test.ts` included. The two new test files hold 29 tests. Each exported function and its reference:
  - `benchmarkedDemand`: with $c_B = 0$ it equals $(37, 27)/105$, worked out by hand from $\Sigma^{-1}$, to 1e-12.
    Its direction equals `tangencyWeights`. At the optimum the objective equals
    $c_Bw_B'\mu + \mu'\Sigma^{-1}\mu/(2\gamma)$, and five perturbations each lower it.
  - `benchmarkEquilibrium`: holdings clear every market to 1e-10 for $\omega_B \in \{0, 0.3, 0.7, 1\}$ and
    $c_B \in \{0, 0.5, 1\}$. With $\omega_B = 0$, prices equal $(m - \tfrac\gamma W Vs)/(1 + R^f)$ by hand, the
    market weights equal `tangencyWeights` to 1e-12, and $\mu_i = \beta_i\mu_m$ holds to 1e-12 (the CAPM of
    Chapter 7). Both benchmark assets' prices rise at each step of $\omega_B$ from 0 to 1.
  - `priceEffectOfInclusion`: it is exactly zero with $\omega_B = 0$ or $c_B = 0$. The pinned values are listed
    under "Pinned values" below.
  - `indexWeights`: caps 3, 5, 1, 4, 2 with a cut-off at rank 2 give the hand weights 5/9, 4/9 and 3/6, 2/6, 1/6.
    Each index sums to one to 1e-12 on the default size curve, and its jump is pinned.
  - `simulateIndexCutoff`: the same seed gives the same sample. The sample share and the first stage are within
    three standard errors of 0.31 and 0.785. The banded switch rank, 1361, is checked against the 2.5% rule. The
    500-seed check and the pinned RD estimates are below.
  - `localPolynomial`: with order 1 and a uniform kernel it equals `ols` (White) on each side to 1e-12. With order 2
    and a triangular kernel it equals weighted least squares and its HC0 sandwich, built by hand with
    `src/lib/math/linalg.ts`, to 1e-10.
  - `sharpRD`: on an exactly linear trend with a planted jump of 0.05 it recovers 0.05 to 1e-10, for both orders and
    both kernels. Its estimate and SE equal the side-indicator coefficient of one pooled, fully interacted `ols`
    (White) to 1e-12.
  - `fuzzyRD`: it equals 2SLS by hand, with the side indicator as the instrument, in estimate and HC0 SE to 1e-10.
    This holds for order 1 with a uniform kernel and for order 2 with a triangular kernel. With a first stage of one
    it equals `sharpRD` in estimate and SE to 1e-12.
  - `bandwidthPath`: at each bandwidth it equals `fuzzyRD` (with a treatment) or `sharpRD` (without one), and its
    estimates on the default seed are pinned.
  - `binnedMeans` and `binnedCounts`: hand-computed bins with the cut-off as a bin edge.
- [x] `npm run build` passes, and `astro check` reports 0 errors. Evidence: exit 0. The check prints "Result (329
  files): 0 errors, 0 warnings, 1 hint" and the build reports "54 page(s) built". The hint is the unused `Matrix`
  import in `src/lib/finance/news.ts` (issue #88), which this PR does not touch.
- [x] The outcome sets the seeded RD estimates by bandwidth and order next to Chang, Hong & Liskovich's Table 4
  (pdf pp. 20–21), marked as theirs, and states the derivation of the benchmarked demand. Evidence: see the sections
  "Seeded RD estimates next to Table 4" and "Derivation of the benchmarked demand" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XV table, "Part XV: asset management (Chapters 55–57)", has rows for the new
  symbols. The outcome lists each symbol with the clash it avoids. Evidence: TASK-196 (#201) added the table first,
  and the merge of `origin/main` at `754dc97` keeps one table: its 14 Chapter 55–56 rows, then this task's 10
  Chapter 57 rows. No symbol appears twice. Four of this task's rows now also name the Chapter 55 symbols they must
  not be read as: $c(q)$, $\tau_0$ and $\tau_t$, $p_t(\hat\alpha)$, and the $B$ of $R^B_t$. See "Notation" below.
  Every inline formula of the merged Part XV section renders with KaTeX in `strict: 'error'` mode.
- [x] `git status --short` shows only `src/lib/finance/benchmarking.ts`, `src/lib/stats/rd.ts`, their tests,
  `docs/STYLE_GUIDE.md` and this outcome. Evidence: before the commit, `git status --short` printed exactly these
  six paths: `M docs/STYLE_GUIDE.md`, `?? goals/course-site/tasks/TASK-198.outcome.md`,
  `?? src/lib/finance/benchmarking.test.ts`, `?? src/lib/finance/benchmarking.ts`, `?? src/lib/stats/rd.test.ts` and
  `?? src/lib/stats/rd.ts`. After the commit it prints nothing.

## Summary

### What

- `src/lib/finance/benchmarking.ts` holds:
  - `benchmarkedDemand`, which returns the demand and its two parts;
  - `benchmarkEquilibrium`, a one-period CARA–normal market solved in closed form;
  - `priceEffectOfInclusion`;
  - `indexWeights`;
  - `simulateIndexCutoff`, with its defaults `indexCutoffDefaults`;
  - `benchmarkExample`, the three-stock economy behind the chapter's price effect.
- `src/lib/stats/rd.ts` holds `localPolynomial`, `sharpRD`, `fuzzyRD`, `bandwidthPath`, `binnedMeans` and
  `binnedCounts`.
- The code reuses `ols` (White errors, applied to rows scaled by $\sqrt{k}$ for kernel weights), `solve`,
  `mulberry32` and `normalRng`. The tests use `tangencyWeights` and the linear algebra helpers as references.

### Derivation of the benchmarked demand

The curriculum's demand $\theta = \tfrac1\gamma\Sigma^{-1}\mu + c\,w_B$ comes from models that are not in
`source/papers/`. Chang, Hong & Liskovich name such theories only in passing (pdf p. 7). The library therefore derives
the demand as a textbook result and states no fact from the missing papers.

1. A manager chooses dollar holdings $\theta$ per dollar managed, with the rest in the risk-free asset. They maximise
   $\mathbb{E}[\theta'R^e] - \tfrac\gamma2\operatorname{Var}((\theta - c_Bw_B)'R^e)$, where $\mu$ and $\Sigma$ are the
   mean and covariance of excess returns per period. So risk is measured against $c_B$ times the benchmark.
2. The first-order condition is $\mu - \gamma\Sigma(\theta - c_Bw_B) = 0$. This gives
   $\theta_B = \tfrac1\gamma\Sigma^{-1}\mu + c_Bw_B$.
3. The Hessian $-\gamma\Sigma$ is negative definite, so this is the maximum. At the maximum the objective is
   $c_Bw_B'\mu + \mu'\Sigma^{-1}\mu/(2\gamma)$, which the test checks.
4. The first part is the mean–variance demand, a multiple of the tangency portfolio, and does not depend on $c_B$.
   The second part is the benchmark hedge.

In the market, $\gamma/W$ acts as absolute risk aversion, so in shares demand is
$(W/\gamma)V^{-1}(m - (1 + R^f)P) + k\,s_B$. Here $k = c_B\omega_BW/(P's_B)$ is the fraction of the benchmark's
shares that the hedge buys. Clearing gives $(1 + R^f)P = m - \tfrac\gamma W V(s - k\,s_B)$, with $k$ the positive root
of a quadratic, written in the stable form $2C/(B + \sqrt{B^2 + 4AC})$. The holdings that the library returns are
evaluated from `benchmarkedDemand` at these prices. That is why the clearing test is a real check.

### Seeded RD estimates next to Table 4

The seeded sample is `simulateIndexCutoff(57)` with the defaults. It has 17 years, the cut-off at rank 1000, a first
stage of 0.785, a planted June effect of 0.05, a linear trend in rank, a monthly volatility of 0.12 and no banding.
The estimator is `fuzzyRD` with a uniform kernel and White HC0 errors. Our June estimate is on the left of each cell,
**Chang, Hong & Liskovich's (theirs)** is on the right, and $t$-statistics are in parentheses. Theirs come from
Table 4 on pdf p. 48, with the text on pdf pp. 20–21.

| Bandwidth | p | June, seeded | June, theirs | May, seeded | May, theirs | N seeded / theirs (June) |
|---|---|---|---|---|---|---|
| 50 | 1 | 0.0551 (2.18) | 0.110 (3.13) | −0.0198 (−0.85) | −0.010 (−0.27) | 522 / 533 |
| 50 | 2 | 0.0440 (1.26) | 0.061 (0.60) | −0.0248 (−0.80) | 0.005 (0.04) | 522 / 533 |
| 100 | 1 | 0.0464 (2.52) | 0.050 (2.65) | −0.0061 (−0.35) | −0.003 (−0.14) | 1047 / 1057 |
| 100 | 2 | 0.0583 (2.16) | 0.110 (2.73) | −0.0142 (−0.57) | −0.029 (−0.68) | 1047 / 1057 |
| 200 | 1 | 0.0519 (4.06) | 0.022 (1.84) | −0.0188 (−1.49) | −0.012 (−0.92) | 2095 / 2255 |
| 200 | 2 | 0.0410 (2.16) | 0.060 (2.86) | −0.0111 (−0.62) | −0.011 (−0.47) | 2095 / 2255 |
| 300 | 1 | 0.0512 (4.83) | 0.009 (0.91) | −0.0094 (−0.90) | −0.002 (−0.18) | 3158 / 3534 |
| 300 | 2 | 0.0442 (2.81) | 0.036 (2.23) | −0.0200 (−1.32) | −0.007 (−0.38) | 3158 / 3534 |

How to read the table:
- At their preferred cell (bandwidth 100, $\mathrm{p} = 1$) the seeded standard error is 0.0184. Theirs is about
  0.019 (0.050/2.65). The seeded sample therefore has about the same precision.
- The seeded effect is the same for every stock and the trend is linear, so the seeded estimates stay near 5% at
  every bandwidth. Theirs fall to 0.009 at bandwidth 300 with $\mathrm{p} = 1$. A homogeneous effect on a linear
  trend cannot produce that. Curvature in rank or an effect that differs across stocks could. This is a limit of the
  seeded design that the chapter should name.
- The seeded sample keeps a constant 31% of ranks. Their sample share rises from 31% to 35% with the bandwidth, so
  our N falls behind theirs at 200 and 300.
- The seeded May placebo is insignificant at every cell, as theirs is.
- The introduction (pdf p. 6) quotes 5.6% with $t = 2.65$ for additions. The text of Table 4 and the table say 0.05
  (0.050, $t = 2.65$). The library follows the table and says so in a doc comment.

Over 500 seeds at bandwidth 100 with $\mathrm{p} = 1$:
- The mean June estimate is 0.05043, with a standard deviation of 0.01938, so the simulation standard error is
  0.00087. The mean is within three simulation standard errors of 0.05.
- The May test rejects at the 5% level for 27 of the 500 seeds (5.4%). The test bound is
  $0.05 + 3\sqrt{0.05 \cdot 0.95/500} = 7.9\%$.
- This check takes about 2.5 s.

### Pinned values for Chapter 57

- Weight jump at the cut-off on the default size curve, where $\text{cap} = 1.4\,(\mathit{rank}/1000)^{-1.1}$ in
  \$ billion:
  - rank 1000 has 0.0090% of the top index and rank 1001 has 0.0960% of the bottom index;
  - the jump is 0.0870 percentage points and the ratio is 10.68;
  - Chang, Hong & Liskovich report about 0.01% rising to 0.1–0.15%, ten- to fifteen-fold (pdf p. 11).
- Price effect of inclusion in `benchmarkExample` (stock 2 entering a benchmark of stocks 0 and 1, $c_B = 1$):
  - +0.672% in price and −0.710 percentage points in expected return at $\omega_B = 0.25$;
  - +1.318% in price and −1.373 percentage points at $\omega_B = 0.5$.
- RD estimates at bandwidths 50, 100, 200 and 300 for $\mathrm{p} = 1, 2$ on seed 57: the table above. The test pins
  them, with the May estimates and the N, to 1e-12.
- Banded switch rank: 1361.

### Notation

Rows added to the Part XV table of `docs/STYLE_GUIDE.md` §3, after the rows of TASK-196. Each symbol and the clash
it avoids:

| Symbol | Meaning | Clash avoided | Curriculum / paper |
|---|---|---|---|
| $\theta_B$ | benchmarked manager's holding | bare $\theta$ is the GMM parameter vector; $\theta_{\text{DE}}$ (Chapter 54), $\theta_g$, $\theta_{\text{EZ}}$ | curriculum $\theta$; paper none |
| $c_B$ | benchmark tilt | $c_t$ log consumption; $c(q)$, the cost per dollar of Chapter 55; the RD cut-off (now $\mathit{cut}$) | curriculum $c$; paper none |
| $w_B$ | benchmark weights | none; it is §3's $w$ (portfolio weights) for the benchmark | paper: "index weights" |
| $\omega_B$ | share of wealth benchmarked | $\lambda$ (risk premium); Chapter 14's $\omega$, $\omega_j$ (Chapter 48), $\omega_{it}(k)$ (Chapter 54) | paper: dollars benchmarked, no symbol |
| $\tau_{\mathrm{RD}}$ | RD effect | option life $\tau$, the prior and posterior $\tau_0$, $\tau_T$, $\tau_t$ of Part XIV and Chapter 55; the paper's $\tau_{it}$ (side indicator, now $\mathbf{1}\{\mathit{rank}_{it} > \mathit{cut}\}$) | curriculum $\tau$; paper $\beta_{0r}$ |
| $\mathit{rank}_{it}$ | running variable (end-of-May size rank) | $x$ (a predictor in §3); $r$ (a log return in §3) | curriculum $x$; paper $r_{it}$ |
| $\mathit{cut}$ | cut-off rank | $c_t$ log consumption; $c_B$ | curriculum and paper $c$ |
| $\mathit{member}_{it}$ | bottom-index membership | $D_t$ dividend; $D$ the GMM Jacobian | paper $D_{it}$ |
| $\mathit{bw}$ | bandwidth in ranks | $h$, Chapter 54's horizon and Chapter 37's habit weight | paper: "bandwidth" |
| $\mathrm{p}$ | polynomial order on each side | $p_t$, the log price; $p_t(\hat\alpha)$, the density of Chapter 55 | paper $p$ |

### Deviations and shortcuts, each named in a code comment

1. **Fuzzy second stage.** It interacts the slopes with the side indicator. Chang, Hong & Liskovich interact them
   with membership (pdf p. 18). Our form makes the estimate exactly the ratio of jumps, which is the spec's
   definition, and it equals 2SLS with the side indicator as the instrument.
2. **Standard errors.** They are White HC0 with no small-sample factor, and they ignore clustering by year. No
   bandwidth is optimal. `bandwidthPath` reports a grid because Lee & Lemieux (2010) is not among our readings.
3. **Seeded design.**
   - Ranking errors move stocks across the cut-off both ways equally, so membership has probability
     $(1 \pm 0.785)/2$.
   - Sizes follow one deterministic curve each year, with exponent 1.1 (our choice).
   - The trend is linear and the effect is the same for every stock.
   - Banding uses the 2.5% cumulative-cap rule over the 3,000 ranked stocks, not the Russell 3000E.
   - The design is for additions only.
4. **`benchmarkEquilibrium`.** It uses one $\gamma$ for both groups, and $W$ enters only through $\gamma/W$ and
   the dollars benchmarked, $\omega_BW$.
5. **Page numbers.** Table 4 itself is on pdf p. 48. The spec's pdf pp. 20–21 are the pages of text about it. The
   doc comments cite both, and do the same for Table 3 (pdf p. 47) and Table 5 (pdf p. 49).
6. **Extra arguments and exports.** `binnedMeans` and `binnedCounts` take an optional `origin` (the cut-off), so
   that no bin straddles it. `bandwidthPath` takes the treatment, or `null` for a sharp design.
   `indexCutoffDefaults` and `benchmarkExample` are exported, so that the chapter uses the same values the tests
   pin.

### Where each job ran

All of it ran on the MacBook: `npm ci`, `npm test` (the 500-seed check takes about 2.5 s), `npm run build` and a
KaTeX parse of the new rows. Nothing reads CRSP, option or tick data, and nothing went to the cluster or the CEMFI
PC.

### Verified revision

The verified revision is the commit on `goal/course-site/task-198` that contains this file. The Verify commands
(`npm ci`, `npm test`, `npm run build`, `git status --short`) were run on that tree.

### Proposed follow-ups

- The Chapter 57 task should say in the prose that the seeded effect is homogeneous, which is why its estimates do
  not fall with the bandwidth the way Table 4's do.
- An RD widget might want a kernel toggle. `localPolynomial` already supports the triangular kernel.
