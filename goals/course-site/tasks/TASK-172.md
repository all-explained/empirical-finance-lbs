---
id: TASK-172
title: 'Library: SDF entropy, the entropy bound from mean log excess returns and the Alvarez–Jermann permanent-component bound'
milestone: M-15
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-15. Chapter 47 measures how dispersed the SDF must be with entropy instead of a standard deviation, bounds it below by the largest mean log excess return, and splits the SDF into a permanent and a transitory part whose sizes long bonds reveal. Chapter 48 draws the same entropy bound as a line under its horizon curves. `src/lib` has the entropy of a finite distribution (`entropy` in `optionBound.ts`), the Hansen–Jagannathan bound (`hjBoundSharpe` in `sdf.ts`) and the Svensson curve (`gswMonthlyCurve` in `bonds.ts`), but no entropy bound and no permanent-component bound. Needs no data task, so it starts at once.

## Scope


Add `src/lib/finance/entropy.ts` and `src/lib/finance/entropy.test.ts`. Read first: the entries of chapters 47 and 48 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the SDF table, the Part III table with $L(X)$, the Part X table and the "Bonds and the term structure" table), the `ff3-monthly`, `ff25-size-bm-monthly`, `gsw-zero-coupon` and `gsw-svensson-parameters` rows and notes of `docs/DATA.md`, `src/lib/finance/optionBound.ts` (`entropy`), `src/lib/finance/sdf.ts` (`hjBoundSharpe`, `hjRegion`), `src/lib/finance/bonds.ts` (`svenssonYield`, `gswMonthlyCurve`, `holdingReturns`), `src/lib/stats/moments.ts`, `src/lib/stats/ols.ts` (Newey–West errors), `src/lib/math/quadrature.ts` and `src/lib/math/rng.ts`.

Readings. Open with `pdftotext -layout` and cite pages in doc comments for anything you take from them:
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BackusChernovZin2014.pdf` (working paper of 11 July 2011; cite the 2014 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page − 1): the 1% a month benchmark for mean excess returns, pdf p. 4; conditional entropy, eq. (2), and the lognormal case $\kappa_2/2$, pdf p. 5; entropy as a sum of cumulants, eq. (3), and the entropy bound, eq. (4), with its proof, eq. (5), pdf p. 6; entropy with a Poisson mixture of normal jumps, pdf p. 22, and the parameters of Table 4, pdf p. 47; the comparison of the entropy and Hansen–Jagannathan bounds through the cumulant-generating function, Appendix A.2, pdf pp. 28–30.
- `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AlvarezJermann2005.pdf` (the published *Econometrica* article behind a JSTOR cover sheet; journal page = pdf page + 1975; the scan cuts off the right margin of many lines, so state only what you can read whole, and derive the rest in a doc comment): the decomposition $M = M^P M^T$ with $M^T$ a scaled long-term bond, Proposition 1, pdf pp. 8–9; the bounds (4) and (5), Proposition 2, pdf p. 9; the estimator (7) and Table I (sample 1946:12 to 1999:12, Newey–West with 36 lags), pdf pp. 14 and 17.

Units. One period is one month; returns are monthly gross returns and their logs; say so in each doc comment. `ff3-monthly` stores percent net returns: convert once, through one helper.

Functions:
- `lognormalEntropy(sigmaLogM)`, $\sigma^2/2$, and `lognormalMaxSharpe(sigmaLogM)`, $\sqrt{e^{\sigma^2} - 1}$, the Hansen–Jagannathan bound of the same SDF; `lognormalSdfCurve(sigmaGrid)`: the points ($\sigma(\log M)$, entropy, maximum Sharpe ratio) that chapter 47's widget draws.
- `entropyFromCumulants(kappas)`: eq. (3), with a doc comment on why only the variance term remains when $\log M$ is normal.
- `jumpEntropy(params)`: the entropy of a power-utility SDF when log consumption growth adds a Poisson mixture of normal jumps (pdf p. 22), split into its normal and jump terms.
- `logExcessReturns(rows, column)`: monthly log excess returns $\log R_{t+1} - \log R^f_{t+1}$ from `ff3-monthly` (the market) or from one `ff25-size-bm-monthly` portfolio, against `ff3-monthly`'s `RF`.
- `entropyBoundEstimate(series, options)`: the mean log excess return with a Newey–West standard error (state the lag rule), on two named date presets: all months, and the months of `gsw-zero-coupon` (1985-11 on); and the largest mean across the market and the 25 portfolios, with its portfolio. Picking the largest of 26 sample means biases it up: name that limit in a code comment.
- `longBondReturns(params, maturityMonths)`: the monthly log holding return of the $n$-month zero-coupon bond, $p^{(n-1)}_{t+1} - p^{(n)}_t$, and its yield, from `gswMonthlyCurve` on `gsw-svensson-parameters`. Skip every pair of months that straddles one of the 11 missing GSW months (issue #139) and report how many were skipped.
- `permanentBound(equity, longBond, shortRate, options)`: the lower bound on $L(M^P)/L(M)$ of eq. (7), with its three parts (the mean log excess return of the risky asset, the mean log excess return of the long bond, and $L(1/R^f)$), delta-method standard errors with Newey–West weights (default 36 lags, as Alvarez & Jermann), and the probability that the numerator is negative, as in Table I's column (6). An option chooses the long bond's term premium as Table I does: from holding returns (Panel B) or from yields (Panels C and D); maturities 25 and 29 years by default, as Table I.
Reuse `entropy`, `svenssonYield`, `gswMonthlyCurve`, the Newey–West code of `ols.ts`, `meanStandardError`, the quadrature and the RNG helpers; do not copy them.

Notation. §3 already defines $L(X)$, $L_t$ and $M_{t+1}$, $m_{t+1}$. Add a new §3 table, "Part XIII: entropy, horizons and dividend strips (Chapters 47–49)", after "Bonds and the term structure", with a row for each new symbol, the clash it avoids and the paper's symbol. Clashes to resolve: Backus, Chernov & Zin write the SDF $m$ and gross returns $r$ (§3: $m$ is $\log M$ and $r$ a log return); Alvarez & Jermann write $R_{t+1,\infty}$ for the return on the bond of infinite maturity and $M^P$, $M^T$ for the two parts ($T$ is the sample size in §3; for example $M^{\mathrm{P}}$, $M^{\mathrm{T}}$ upright, or $M^{\text{perm}}$, $M^{\text{tr}}$, and $R^{(\infty)}_{t+1}$ as the curriculum writes it); $L$ is also the Newey–West lag count and the eigenvalue matrix (§3 says how each is told apart: keep it so); the jump parameters $h$, $\theta$, $\delta$ (habit $h$, the parameter vector $\theta$ and the time-discount factor $\delta$). The other Part XIII library tasks add rows to the same table; rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `lognormalEntropy` equals `entropy` of a Gauss–Hermite discretisation of a lognormal SDF to 1e-10; `entropyFromCumulants` equals the directly summed entropy of a Poisson mixture of normals to 1e-12; `jumpEntropy` reproduces Table 4's entropies 0.0023 (column 1) and 0.0051 (column 2) within the table's rounding; in a seeded lognormal economy the return $1/M$ attains the entropy bound and every other return falls below it (eq. (5)); `lognormalMaxSharpe` agrees with `hjBoundSharpe` for the same SDF; `permanentBound` returns 1 when the long bond's log return equals the short rate every month, and its delta-method standard error matches a seeded simulation within a stated band; and pinned values on the committed data for both presets: the market's mean log excess return, the largest portfolio mean with its name, and the ratio bound at 25 and 29 years from holding returns and from yields. Out of scope: chapters, widgets, the horizon-dependence models (the next library task), and edits to files other than those named.

Where jobs run: unit tests on small made-up data and the committed `ff3-monthly`, `ff25-size-bm-monthly` and GSW files, seconds, on the MacBook. Nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets our ratio bound next to Alvarez & Jermann's Table I (pdf p. 14), marked as theirs, and says why they may differ (sample 1985–2026 against 1946–1999, GSW curves against their zero-coupon data, maturities).
- The outcome states the market's mean log excess return on both presets and the largest portfolio mean, against Backus, Chernov & Zin's 1% a month benchmark (pdf p. 4).
- `docs/STYLE_GUIDE.md` §3 has the new Part XIII table with a row for each new symbol, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/entropy.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
