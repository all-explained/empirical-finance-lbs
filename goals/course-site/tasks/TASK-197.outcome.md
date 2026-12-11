# TASK-197 outcome: value added, gross and net alpha, tradable benchmarks with unequal lives, and persistence sorts

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/skill.test.ts` has 20 tests. They cover all 11 exports: `valueAdded`,
  `skillEstimate`, `skillRatio`, `averageSkill`, `grossAlpha`, `netAlpha`, `benchmarkReturns`, `factorBenchmark`,
  `simulateFundPanel`, `panelValueAdded` and `persistenceSort`. Each test states its reference: eqs. (3) and (5) to
  1e-12; numbers worked out by hand for eqs. (7), (8), (9) and (17); a direct projection to 1e-10; eqs. (18) and (19)
  by OLS on each subsample to 1e-10 (Proposition 1); the planted value added of a factor model within three standard
  errors; the paths of `simulateCohort`; and the procedure of pdf p. 19 written out with `ols` on a small panel.
  `npm test` after `npm ci`: 120 files and 1,536 tests passed, `tests/notation.test.ts` included. The skill test file
  runs in about 10 s.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, "55 page(s) built", and
  `astro check` prints "Result (334 files): 0 errors, 0 warnings, 1 hint". The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] The outcome sets the seeded panel's mean value added, share of funds below zero and top-decile value added by
  horizon next to Berk & van Binsbergen's Tables 3 and 4, marked as theirs, and says why a seeded Berk–Green panel
  cannot match them. Evidence: the sections "Value added next to Table 3", "Persistence next to Table 4" and "Why the
  panel cannot match the paper" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XV table has rows for the new symbols, and the outcome lists each with the clash it
  avoids. Evidence: 10 new rows in the table "Part XV: asset management (Chapters 55–57)", before the Chapter 57 rows
  of TASK-198, which the rebase kept. See "New symbols" below. A temporary test rendered all 263 formulas of the Part
  XV section with KaTeX and the site's macros (`throwOnError`), and none failed. That test is not committed.
- [x] `git status --short` shows only `src/lib/finance/skill.ts`, its test, `docs/STYLE_GUIDE.md` and this file.
  Evidence: before the first commit it printed `M  docs/STYLE_GUIDE.md`, `A  src/lib/finance/skill.test.ts` and
  `A  src/lib/finance/skill.ts`. This file came in the second commit. After the commits it prints nothing.

## Value added next to Table 3

The **theirs** column is Berk & van Binsbergen's Table 3 (pdf p. 18), Vanguard benchmark, in Y2000 \$ millions a
month. **Ours** is `simulateFundPanel(1, bgParams({ periodsPerYear: 12 }))`: 2,000 funds over 35 years. For each fund
it uses `panelValueAdded` (the benchmark of `benchmarkReturns` over the fund's life) and then `averageSkill`. Ours is
in \$ millions a month. 1,952 funds have the 12 months that a benchmark needs.

| Quantity | Theirs | Ours |
|---|---|---|
| Funds | 5,974 | 1,952 |
| Cross-sectional mean $\bar S_{\mathrm{ew}}$ (s.e., $t$) | 0.14 (0.03, 4.57) | 0.0087 (0.0031, 2.83) |
| Time-weighted mean $\bar S_{\mathrm{tw}}$ (s.e., $t$) | 0.27 (0.05, 5.74) | 0.0571 (0.0025, 23.3) |
| Percent with $\hat S_i < 0$ | 57.01% | 47.28% (923 funds) |
| 1st, 50th and 99th percentiles of $\hat S_i$ | −3.60, −0.02, 7.82 | −0.35, 0.007, 0.38 |

The test pins the two means and the share. The percentiles are nearest-rank values from a one-off probe and are not
pinned. Fee income $q_{i,t-1}f$ is 0.0550 time-weighted and 0.0421 equal-weighted. The time-weighted net alpha is
0.33 bp a month ($t$ = 0.68). The equal-weighted net alpha is −23.3 bp a month ($t$ = −15.9).

## Persistence next to Table 4

The **theirs** columns are Table 4, Panel A, Vanguard benchmark (pdf p. 21): the top decile's value added in
\$ millions a month, and how often the top decile beats the bottom one. **Ours** is `persistenceSort(panel, { horizon:
12 · years })` on the same panel: deciles on the skill ratio, at least 24 months of history, $T^{\mathrm{drop}}$ = 18,
equal weights, and \$ millions a month. The test pins 3, 5 and 10 years and checks that the top decile is positive at
every horizon.

| Horizon (years) | Top decile, theirs | Top decile, ours (s.e.) | Top beats bottom, theirs | Top beats bottom, ours |
|---|---|---|---|---|
| 3 | 1.19 | 0.120 (0.016) | 56.32% | 63.1% |
| 4 | 1.10 | 0.135 (0.014) | 57.14% | 69.6% |
| 5 | 2.32 | 0.121 (0.012) | 55.81% | 65.1% |
| 6 | 1.72 | 0.106 (0.012) | 57.09% | 59.6% |
| 7 | 2.47 | 0.114 (0.011) | 61.57% | 67.4% |
| 8 | 3.44 | 0.129 (0.013) | 58.23% | 69.6% |
| 9 | 2.42 | 0.121 (0.011) | 54.21% | 64.4% |
| 10 | 2.38 | 0.095 (0.012) | 54.69% | 58.2% |

The same sort on net alpha (`sortOn: 'netAlpha'`) shows no persistence. At 3 to 10 years the top-minus-bottom spread
is −0.76, 0.32, −0.28, −1.67, −0.13, 2.78, 0.25 and −0.29 standard errors. The test checks 3, 5 and 10 years. The
other five horizons come from a one-off probe; adding them to the test would double its run time.

## Why the panel cannot match the paper

- **Scale.** Berk & Green's calibration (Table 1 of their paper) opens funds at \$23.5 million with a 1.5% fee, so a
  new fund earns about \$29,000 a month in fees. The paper's deciles hold \$234 to \$760 million on average (Table 6,
  pdf p. 23). The fund sizes of CRSP have a long right tail, and that tail makes the 99th percentile \$7.82 million.
  Our sizes come only from beliefs about skill, so they stay near the calibration.
- **What "below zero" means.** In the Berk–Green economy net alpha is zero, so every fund's expected value added is its
  fee income, which is positive. A negative $\hat S_i$ here is only bad luck in a fund's returns. Our 47% below zero
  comes from that noise. The paper's 57% also includes managers who destroy value.
- **Survivorship and weighting.** Funds in this economy close after bad returns. So the short histories are bad, and
  the equal-weighted mean (eq. 8) falls far below fee income: 0.0087 against 0.0421. The time-weighted mean (eq. 9)
  does not have this bias, and it equals fee income within three standard errors. The paper's gap between 0.14 and
  0.27 points the same way.
- **Data.** The paper uses real funds, Y2000 dollars, real Vanguard index funds and their fees, 411 months and almost
  6,000 funds. Our index funds are seeded with made-up round moments, and each fund's exposure is constant and planted.
  So our benchmarks fit better, and our $t$-statistics are larger than any real panel would give.

## New symbols

Every row is in the Part XV table of `docs/STYLE_GUIDE.md` §3, with the paper's symbol.

| Symbol | Meaning | Paper | Clash it avoids |
|---|---|---|---|
| $R^g_{i,t}$, $R^n_{i,t}$, $R^B_{i,t}$; $\alpha^g_i$, $\alpha^n_i$ | gross, net and benchmark returns of fund $i$, now over the risk-free rate; gross and net alpha | same | none new: the superscripts chosen by TASK-196; the chapter must say that returns are no longer in excess of the benchmark |
| $f_{i,t}$ | fee of fund $i$ in month $t$ | $f_{i,t}$ | the factor $f_{k,t}$: Chapter 56 writes factors as $f_t$ or by name, never $f_{k,t}$ |
| $\varepsilon^n_{i,t}$ | net abnormal return $R^n_{i,t} - R^B_{i,t}$ | $\varepsilon_{it}$ | Berk & Green's active-return shock $\varepsilon_t$ in the same Part |
| $V_{i,t}$ | value added | $V_{it}$ | the Kalman variance $V_{t\mid t-1}$ and the prior covariance $V_0$ of Part XIV |
| $S_i$, $\hat S_i$; $T_i$ | skill, its estimate; months of fund $i$ | same | the GMM $S$ and $\hat S$ (bare) and the surplus ratio $S_t$ (dated) |
| $\bar S_{\mathrm{ew}}$, $\bar S_{\mathrm{tw}}$ | equal- and time-weighted average skill | $\bar S$, $\bar S_W$ | the steady-state surplus ratio $\bar S$ of Chapter 37, and a bar alone, which means a mean over time |
| $\mathit{SKR}_{i,t}$; $\hat S_{i,t}$, $\sigma(\hat S_{i,t})$ | skill ratio at sort date $t$ | $\mathit{SKR}^\tau_i$ | $\tau_t$, the posterior standard deviation of Chapter 55, and the Sharpe ratio $SR$ |
| $h$; $T^{\mathrm{drop}}$ | measurement horizon; months dropped | $h$; $m$ | $m$ is the log SDF and the market's subscript; $h$ keeps the horizon meaning of Chapter 54 |
| $R^{\mathrm{idx}}_{j,t}$, $\beta_{i,j}$ | index fund return; projection coefficient | $R^j_t$, $\beta^j_i$, $n(t)$ | $n$ is a bond maturity; $\beta$ fits, since §3 makes it an exposure |
| $R^{\perp}_{j,t}$, $\beta^{\perp}_{i,j}$ | orthogonal basis; coefficients on it | $X^O$, $R^{BO}$, $\zeta$, $\theta$ | the Shanken factor $\zeta$ and the GMM parameter $\theta$ |

## Summary

**What.** `src/lib/finance/skill.ts` holds Berk & van Binsbergen's measures for Chapter 56. It has value added
(eq. 5), skill and its standard error (eqs. 6, 7 and 17), the ex-ante and ex-post averages (eqs. 8 and 9), and gross
and net alpha (eqs. 1–4). It builds the tradable benchmark for index funds of unequal lives (eq. 16, Appendix A) and
the factor benchmark. It has the skill ratio and the persistence sort (pdf pp. 18–19), and a seeded monthly panel from
the Berk–Green economy. Every doc comment cites working-paper pdf pages and states the units: monthly decimal excess
returns, sizes in \$ millions, value added in \$ millions a month.

**How.**
- `benchmarkReturns` follows Appendix A for any number of index funds. It orders the funds by start date. It regresses
  each fund, with `ols`, on the basis funds before it, over the months it exists. It fills the augmented basis with
  the mean before each fund starts. Then it runs one `ols` of $R^g$ on a constant and the augmented basis
  (Proposition 1). It also returns the coefficients on the raw index funds for each month.
- In a sample, Proposition 1 holds exactly for the full-sample slope on the first fund (eq. 18) and for $\gamma_2$.
  The coefficient on the first fund after the second opens is $\beta - \theta\gamma_2$. That equals eq. (19)'s
  $\gamma_1$ in population but not in a finite sample. The doc comment says so. One test checks the exact identities
  on any sample. A second test plants a fund whose subsample projections agree, and checks eqs. (18) and (19) to
  1e-10.
- `factorBenchmark` runs `timeSeriesRegressions`, which runs `ols`. The standard errors use `meanStandardError`, and
  the means use `arithmeticMean`.
- `simulateFundPanel` calls `simulateCohort` once over the whole panel. Fund $k$ opens in year
  $\lfloor k \cdot \text{years}/\text{funds}\rfloor$ and lives the first periods of its path. The index funds use
  Table 1's start years from 1976 (0, 11, 14, 16, 18), seeded with `normalRng` on a stream of their own.
- `persistenceSort` caches the index basis for each sample window. Funds that open in the same year share it, which
  keeps the 2,000-fund sorts at about 1 s each.
- Limits named in comments: an index fund needs 12 months in a sample to enter the basis, and index funds may be
  missing only before they start. Funds that close inside a measurement window count while open, and funds that open
  inside one are not sorted. Months are treated as independent for standard errors. The panel's fee is constant and
  its exposures are fixed.

**Deviations from the spec.**
- One extra export, `panelValueAdded(panel)`. It is the Table 3 measure on a panel (each fund's value added and net
  abnormal return against its own estimated benchmark), and the test and Chapter 56 both need it. It leaves out funds
  with fewer than 12 months.
- The spec's tests "average net alpha within three standard errors of zero" and "average value added within three
  standard errors of fee income" use the time-weighted average (eq. 9), because that average is unbiased here. In a
  Berk–Green panel $q_{t-1}R^n_t$ and $R^n_t$ are martingale differences up to closing, so their pooled sum has mean
  zero. The equal-weighted mean (eq. 8) gives a short, bad history the same weight as a long one, so it is biased down
  (−23 bp a month, $t$ = −16). The test also asserts that sign.
- `persistenceSort` takes `sortOn: 'valueAdded' | 'netAlpha'`. The net-alpha sort ranks funds on the $t$-statistic of
  $\varepsilon^n_{i,t}$ and measures its mean out of sample. The paper weights that mean (pdf p. 21); we weight funds
  equally. The result reports the top-minus-bottom spread with its standard error, and the share of months in which
  the top beats the bottom (Table 4).
- `skillEstimate` returns eq. (17)'s $\sigma(\hat S_i)$, which uses the divisor $T_i$, so that `skillRatio` is its
  ratio. A test checks that it is `meanStandardError` times $\sqrt{(T_i - 1)/T_i}$.
- The panel option is `indexStartYears`. By default it uses the Table 1 years that fall inside the panel.

**Verified revision.** 850a281 (the code and the style guide), rebased on `origin/main` at 2cfb108. This file was added
in the next commit.

**Where jobs ran.** Everything ran on the MacBook: `npm ci`, `npm test`, `npm run build`, a temporary KaTeX render
test, and short probes for the tables above (seconds each). Nothing reads CRSP, option or tick data, and nothing went
to the cluster or the CEMFI PC.

**Proposed follow-ups.** None blocking.
- TASK-200 (Chapter 56) can take the numbers above from the pinned tests, and should say where $R^B_{i,t}$ first
  appears that returns are now in excess of the risk-free rate. It should write factors as $f_t$ or by name
  ($\text{MKT}_t$, …), because $f_{i,t}$ is the fee.
- The ex-ante against ex-post gap is a good teaching point for the chapter: in this panel net alpha is zero at every
  date, yet the equal-weighted average is negative.
