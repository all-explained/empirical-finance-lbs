# TASK-160 outcome: the Adrian–Crump–Moench three-step estimator on GSW

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check.
  Evidence: `src/lib/finance/bonds.test.ts` adds 4 tests: `svenssonYield` against a value computed in Python and
  its short-end limit $(\beta_0 + \beta_1)/100$, and against every committed `SVENY01`–`SVENY30`; `gswMonthlyCurve`
  against `svenssonYield` on the committed parameters of 2000-12-29 and against `SVENY10` of that day; `monthNumber`
  (now exported for `acm.ts`) against hand values. `src/lib/finance/acm.test.ts` has 17 tests: `acmInputs` against
  the short rate and 10-year excess return of December 2000 computed from the Svensson formula, and the counts and
  moments of the samples; `acmEstimate` on a seeded 6000-month `simulateAffine` path (exact recovery of
  $\beta^{(n)} = B_{n-1}$ and $\Phi - \Lambda_1$, bands for $\Phi$, $\Lambda_0$, $\Lambda_1$, $\sigma^2_{\mathit{pe}}$
  and eq. 20's standard errors), step 1 against `fitVAR1`, step 3 against eq. 18 computed directly (to 1e-10), and
  pinned $\hat\Lambda_0$ and diagonal of $\hat\Lambda_1$ for both samples; `acmStepRegressions` against the full
  estimate when $K = 1$ (where the slopes must agree) and pinned views with $K = 5$; `acmFit` against the simulated
  yields (to 1e-7), against `affineYields` and `affineLoadings`, with pinned yield pricing errors at 2 and 10 years
  and 10-year term premia at three named months for both samples, the gap of $\hat\beta^{(n)}$ to $B_{n-1}$, and the
  time of one estimate and fit. `npm test` after the rebase on `origin/main`: see "Verified revision" below
  (`tests/notation.test.ts`, the KaTeX macro check, passes).
- [x] `npm run build` passes (`astro check` reports 0 errors).
  Evidence: see "Verified revision" below.
- [x] The outcome compares, on the paper's sample preset, our yield pricing errors with Table 2 (pdf p. 20) and our
  $\hat\lambda_0$ and $\hat\lambda_1$ with Table 3 (pdf p. 21), marked as theirs, and says why they may differ.
  Evidence: section "Comparison with the paper" below.
- [x] The outcome states the largest gap between `svenssonYield` and the committed GSW yields, and the measured time
  of one estimate and fit.
  Evidence: section "Svensson rebuild and timing" below.
- [x] `docs/STYLE_GUIDE.md` §3 "Bonds and the term structure" has rows for the new symbols, and the outcome lists
  each with the clash it avoids.
  Evidence: four rows added after the $\mathit{pe}^{(n)}_{t+1}$ row; listed in "New symbols" below.
- [x] `git status --short` shows only `src/lib/finance/acm.ts`, its test, `src/lib/finance/bonds.ts`, its test,
  `docs/STYLE_GUIDE.md` and this task's outcome file.
  Evidence: before the first commit, `git status --short` listed `M docs/STYLE_GUIDE.md`,
  `M src/lib/finance/bonds.test.ts`, `M src/lib/finance/bonds.ts`, `?? src/lib/finance/acm.test.ts` and
  `?? src/lib/finance/acm.ts`; this file was added in the second commit. Nothing else changed.

## Comparison with the paper

Paper's sample preset (`acmInputs(params)`, 1987-01 to 2011-12), five components. Rows marked "theirs" are from
Adrian, Crump & Moench (2013), Staff Report 340, working-paper pdf pp. 20–21 (Tables 2 and 3, printed in its
appendix at pdf p. 55). Their Table 2 is in percent; it is converted to basis points here.

Yield pricing errors, observed minus fitted yield, in basis points per year:

| | 12 m | 24 m | 36 m | 60 m | 84 m | 120 m |
|---|---|---|---|---|---|---|
| mean, ours | −0.06 | −0.05 | −0.10 | −0.25 | −0.26 | −0.34 |
| mean, theirs | −0.1 | 0.0 | −0.1 | −0.3 | −0.3 | −0.4 |
| standard deviation, ours | 0.46 | 0.52 | 0.48 | 0.44 | 0.45 | 0.77 |
| standard deviation, theirs | 0.4 | 0.6 | 0.6 | 0.4 | 0.4 | 0.8 |

Prices of risk. Our components 2 and 4 have the opposite sign of theirs. `pca` makes each component's largest
loading positive, and the paper's components 1, 3 and 5 match ours. In the "ours" rows below, those two components
are flipped to their sign: row $i$ and column $j$ of $\hat\Lambda_1$ are multiplied by $s_is_j$, and entry $i$ of
$\hat\Lambda_0$ by $s_i$, with $s = (1, -1, 1, -1, 1)$. The raw values are pinned in `acm.test.ts`.

| | $\hat\Lambda_0$ | $\hat\Lambda_{1,\cdot1}$ | $\hat\Lambda_{1,\cdot2}$ | $\hat\Lambda_{1,\cdot3}$ | $\hat\Lambda_{1,\cdot4}$ | $\hat\Lambda_{1,\cdot5}$ |
|---|---|---|---|---|---|---|
| PC1, ours | −0.019 | −0.003 | −0.014 | −0.005 | 0.011 | 0.027 |
| PC1, theirs | −0.019 | −0.003 | −0.016 | −0.005 | 0.012 | 0.030 |
| PC2, ours | 0.012 | 0.023 | −0.005 | 0.000 | −0.014 | 0.007 |
| PC2, theirs | 0.013 | 0.027 | −0.011 | −0.003 | −0.011 | 0.015 |
| PC3, ours | −0.030 | −0.075 | −0.001 | −0.097 | −0.137 | −0.046 |
| PC3, theirs | −0.030 | −0.077 | −0.001 | −0.093 | −0.132 | −0.056 |
| PC4, ours | 0.040 | 0.063 | −0.006 | 0.009 | −0.053 | −0.085 |
| PC4, theirs | 0.042 | 0.064 | −0.007 | 0.015 | −0.058 | −0.086 |
| PC5, ours | 0.013 | −0.099 | 0.010 | −0.003 | −0.069 | −0.333 |
| PC5, theirs | 0.005 | −0.105 | 0.012 | −0.004 | −0.073 | −0.324 |

The largest gap is 0.010, in the last column of the PC3 row; next come 0.008 in the last column of PC2 and in the
$\hat\Lambda_0$ entry of PC5. The
paper writes $\lambda_0$ and $\lambda_1$; these are our $\Lambda_0$ and $\Lambda_1$ (see "New symbols" in
TASK-159).

Why they may differ:

1. GSW vintage. GSW is a staff research product, subject to revision (`docs/DATA.md`). Our parameters were
   retrieved on 2026-11-20; the paper used a download made before its April 2013 revision. Today's `svenssonYield` reproduces the
   committed yields exactly (below), but neither file says what the 2012 file held.
2. Our rebuild of the curve. We use the parameters of each month's final trading day, as `docs/DATA.md` builds the
   committed files. These skip eight months inside 1987–2011 (1991-03, 1992-12, 1993-04, 1993-05, 1999-05, 2002-03,
   2004-05, 2010-05), so we have 292 of the paper's $T = 300$ months and 284 pairs of consecutive months for steps 1
   and 2, where the paper has 299. The paper says neither which day of the month it uses nor how it fills gaps.
3. Sign and scale of the principal components. The paper states neither. Signs: see above. Scale: we use components
   with unit variance over the sample. Two facts in the paper fit this scale: the 10-year exposure to the first
   component in its Fig. 4 is about −0.17 (ours −0.169), and its reading of Table 3 (pdf p. 21) is that 0.03 moves
   the 10-year bond's annualised expected excess return by about 6% per standard deviation of the fifth component.
   Under another scale, $\hat\Lambda_0$ and the off-diagonal entries of $\hat\Lambda_1$ change; the diagonal does not.
4. The maturity list. The paper lists the return maturities as "6, 18, 24, …, 60, 84 and 120" months and says
   $N = 12$. That list has 12 entries only if it also includes 12 months, so `acmReturnMonths` includes it.

## Svensson rebuild and timing

- `svenssonYield` against the committed `SVENY01`–`SVENY30` (479 months × 30 maturities): the largest gap is
  4.99994e-7 per year (0.005 bp), on 2020-11-30 at 2 years (published 1.5435%, rebuilt 1.54345000058%). The
  published yields are rounded to four decimals of a percent, so any gap up to 5e-7 is rounding. GSW have not
  revised the curve since the committed extract.
- One `acmEstimate` plus `acmFit` on the paper's sample: 73–97 ms on an Apple M2 Pro (five runs under `vite-node`;
  the test asserts under 1 s). Building the inputs with `acmInputs` takes another 160–220 ms, most of it in the
  principal components of 118 maturities. Together, about 0.3 s: fast enough to run in a widget on load.

## New symbols

Each row is in `docs/STYLE_GUIDE.md` §3, "Bonds and the term structure". The other step-2 and step-3 symbols are
the rows TASK-159 added: $x_t$, $\mu_x$, $\Phi$, $\Sigma_v$, $\Lambda_0$, $\Lambda_1$, $B_n$, $\mathit{pe}^{(n)}_{t+1}$
and $\sigma^2_{\mathit{pe}}$ (the paper's $e^{(n-1)}_{t+1}$ and $\sigma^2$).

| Symbol | Paper | Clash it avoids |
|---|---|---|
| $\beta^{(n)}$, $\beta$ (Part XII) | $\beta^{(n-1)}$, $\beta$ | Kept as a $\beta$, because it is a factor exposure. The superscript is the maturity at purchase, as in $rx^{(n)}_{t+1}$, so the paper's $\beta^{(n)} = B_n$ is $\beta^{(n+1)}$ here. The $K \times N$ matrix stays $\beta$: the $N \times K$ beta matrix $B$ would read as the price loadings $B_n$. Not $b^{(n)}$, Chapter 42's loading on $\mathit{cp}_t$ |
| $a^{(n)}$, $\xi^{(n)}$ | $a$, $c$ | $a$ is an intercept, as everywhere. For $c$: $c$ is log consumption, $b$ an SDF loading or a predictive slope, $\kappa$ a Campbell–Shiller constant |
| $B^\star$ | $B^\star$ | Written with `\star`, not the asterisk of risk-neutral quantities such as $\pi^*(s)$; the star separates it from the beta matrix $B$ and from $B_n$ |
| $\mathbf{1}_N$, $\mathbf{1}_T$ | $\iota_N$, $\iota_T$ | §3's vector of ones $\mathbf{1}$, with its length; one symbol for the vector of ones |

## Summary

What. `bonds.ts` gains `svenssonYield` (the Svensson formula, decimal per year), `gswMonthlyCurve` (the curve at
any maturities in months on the dates of `gsw-svensson-parameters`) and the exported `monthNumber`. The new
`acm.ts` has `acmInputs` (yields at 3 to 120 months, their first $K$ principal components with unit variance as
the state, the one-month yield as the short rate, and the monthly log excess returns at the paper's 12
maturities, on the presets `paper` and `all`), `acmEstimate` (the three steps, $\hat\delta_0$ and $\hat\delta_1$,
eq. 20's standard errors of $\hat\beta$, and the `AffineModel` they define), `acmStepRegressions` (one regressor
per step, for a `RegressionLab` view) and `acmFit` (fitted and risk-neutral yields, term premia, yield pricing
errors as Table 2, and $\hat\beta^{(n)}$ against $B_{n-1}$ as Fig. 4). The paper's $\hat\Lambda$ standard errors
(its Appendix) are not computed, as the doc comment says.

How. `acm.ts` reuses `gswMonthlyCurve`, `pca`, `scores`, `ols`, `solve`, `inverse`, and `affineLoadings`,
`affineYields`, `riskNeutralYields` and `termPremium` from `affine.ts`. It copies none of them. Each regression is
fitted by `ols` over the pairs of consecutive months, because the committed files skip months. `fitVAR1` needs an
unbroken series; on one, step 1 equals it (tested).

Deviations and choices:

1. Step 1 has no intercept when the state is demeaned. The paper sets $\mu = 0$ because its components come from
   demeaned yields (pdf p. 20). A first draft estimated the VAR with an intercept and then set $\mu_x = 0$ only in
   the model. The intercept absorbed the drift of 1987–2011, as yields fell, and step 3 priced that drift into
   $\hat\Lambda_0$. The recursions with $\mu_x = 0$ then missed the mean 10-year yield by 106 bp. Imposing
   $\mu_x = 0$ in step 1 leaves the drift in $\hat v_{t+1}$, where the return regressions' constant removes it. This
   gives the Table 2 fit above. With an observed, non-demeaned state (the simulation test) step 1 keeps its
   intercept and $\mu_x = \hat\mu_x$.
2. The paper's $c$ is $\xi^{(n)}$, not $\kappa^{(n)}$, because §3 keeps $\kappa$ for the Campbell–Shiller constant
   (Chapter 30's row avoids it for the same reason).
3. Returns are labelled by the maturity at purchase, as in §3, so $\beta^{(n)} = B_{n-1}$ where the paper writes
   $\beta^{(n-1)} = B_{n-1}$.
4. The component scale and the 12-month return maturity are inferred, as stated under "Why they may differ".
5. On our data $\hat\beta^{(n)}$ is within 0.0011 (paper's sample) and 0.0013 (all months) of $B_{n-1}$. Both
   largest gaps are the 10-year bond's exposure to the first component: under 1% of it, though 10 and 15 of eq. 20's
   standard errors, which are small because $\hat\sigma^2_{\mathit{pe}}$ is (2.7e-8 a month).

Where jobs ran: everything ran on the MacBook, on the committed files. Nothing went to the cluster or the CEMFI PC.

Verified revision: code commit `c6cc03c`, rebased on `origin/main` at `af8de80`. On it, on the MacBook: `npm ci`
installed the locked dependencies; `npm test` passed 93 files and 1091 tests (the three touched test files,
`acm.test.ts`, `bonds.test.ts` and `tests/notation.test.ts`, 46 tests); `npm run build` completed, and `astro check`
reported 0 errors, 0 warnings and 1 hint; `git status --short` was empty.

Proposed follow-ups: none needed for Chapter 44. A widget that wants every maturity's term premium could compute
`affineLoadings` once rather than once per month and function, as `acmFit` now does through `affineYields`. That
would cut the 90 ms if a later widget needs it.
