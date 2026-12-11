---
id: TASK-197
title: 'Library: value added, gross and net alpha, tradable benchmarks with unequal lives, and persistence sorts on a seeded fund panel'
milestone: M-17
state: approved
depends_on: [TASK-196]
delivery: pr
---

## Why


SC-7 and M-17. Chapter 56 measures skill as dollar value added, compares benchmarks, and tests whether skill persists. Berk & van Binsbergen's measures need fund size, gross returns and a benchmark built from funds that investors could buy at the time, and their persistence test sorts funds on a skill ratio. Mutual fund data (the CRSP Mutual Fund Database) is licensed and not supplied, so the chapter runs these measures on a seeded panel drawn from the Berk–Green economy of the previous library: there skill is known, net alpha is zero, and value added should be positive and persistent. The panel comes from `fundFlows.ts`, so this task waits for it.

## Scope


Add `src/lib/finance/skill.ts` and `src/lib/finance/skill.test.ts`. Read first: the entries of chapters 16, 55 and 56 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table and the Part XV table the fund-flows library added), `src/lib/finance/fundFlows.ts` (from the task this one depends on), `src/lib/stats/ols.ts`, `src/lib/finance/timeSeriesTests.ts` (`timeSeriesRegressions`), `src/lib/finance/factors.ts` (`modelPanel`), `src/lib/stats/moments.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BerkVanBinsbergen2015.pdf` (NBER working paper 18184, "Measuring Managerial Skill in the Mutual Fund Industry", June 2012, revised August 2012; cite the 2015 *Journal of Financial Economics* article "Measuring Skill in the Mutual Fund Industry" and name working-paper pdf pages; printed page = pdf page − 2) with `pdftotext -layout` and cite pages in doc comments for anything you take from it: net and gross alpha, eqs. (1)–(4), pdf pp. 6–7; value added $V_{it} = q_{i,t-1}(R^g_{it} - R^B_{it})$, eq. (5), and skill as its expectation, eqs. (6)–(7), pdf p. 7; the ex-ante and ex-post (time-weighted) averages, eqs. (8)–(9), pdf pp. 7–8; the hypotheses, eqs. (10)–(15), pdf pp. 8–9; the Vanguard benchmark as a projection on index funds, eq. (16), and the factor benchmark, pdf p. 11; the index funds and their start dates, Table 1, and the orthogonal basis for funds with unequal lives, pdf p. 12, with Appendix A, eqs. (18)–(20) and its Proposition 1, pdf pp. 33–35; the factor portfolios' alphas against index funds, Table 2, pdf p. 13; value added, Table 3, pdf pp. 17–18; the skill ratio, eq. (17), and the persistence sort with sorting period, measurement horizon and the $m$ dropped months, pdf pp. 18–19; Figure 2 and Table 4, pdf pp. 20–21; net alpha, Table 5, and the deciles of Table 6, pdf pp. 22–23.

Functions. Returns are monthly decimal excess returns; sizes are in \$ millions; value added is in \$ millions a month. Say so in each doc comment.
- `valueAdded(sizePrev, grossExcess, benchmarkExcess)`: eq. (5) per month; `skillEstimate(...)`: eq. (7) with its standard error; `averageSkill(funds, weighting)`: eqs. (8) and (9); `grossAlpha` and `netAlpha` (eqs. (2) and (4)) against a given benchmark.
- `benchmarkReturns(fundGross, indexFunds)`: the benchmark of eq. (16) when index funds start on different dates (missing before their start), by the orthogonal, augmented basis of Appendix A and one OLS regression, as Proposition 1 says (pdf pp. 33–35); `factorBenchmark(fundGross, factors)`: the factor-model benchmark through `ols`.
- `skillRatio(valueAddedSoFar)`: eq. (17); `persistenceSort(panel, options)`: at each sort date, deciles on the skill ratio over the fund's whole history (at least 24 months, as the paper requires), then each decile's average value added over the next measurement horizon (3 to 10 years), with the first $m$ months of each fund dropped and betas re-estimated only on the measurement window, as pdf p. 19 says; per decile the mean of the monthly average and its standard error; and the share of months the top decile beats the bottom one, as Table 4 reports. The same sort on net alpha, for the contrast.
- `simulateFundPanel(seed, params, options)`: a seeded monthly panel from the Berk–Green economy of `fundFlows.ts` (funds open in staggered years, learn, grow, close), with each fund's size, gross and net excess returns, fees, true $\alpha$, a benchmark exposure on seeded index funds that start on different dates (as in Table 1), and the true value added. Build it by calling `simulateCohort` or its monthly form; do not write the economy again.
Reuse `ols`, `timeSeriesRegressions`, the moments helpers and the RNG; do not copy them. Name every shortcut's limit in a code comment (for example the minimum history and the treatment of funds that close inside a measurement window).

Notation. Add rows to the Part XV table of §3 for the new symbols, each with the clash it avoids and the paper's symbol: value added $V_{it}$ (Part XIV's filter variance $V_{t\mid t-1}$ and the prior covariance $V_0$), skill $S_i$ (the long-run covariance $S$ of GMM), the skill ratio, the gross, net and benchmark returns (use the superscripts the fund-flows library chose), the fee $f_{it}$, the residual $\epsilon_{it}$, the projection coefficients on index funds (§3's $\beta$ is an exposure, so it may fit; say so). Rebase on `origin/main` before you finish and keep every row. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `valueAdded` equals size times fee plus size times net alpha (eqs. (3) and (5)) to 1e-12; `benchmarkReturns` with one index fund equals a direct projection to 1e-10, and with two funds of unequal lives reproduces eq. (18) on the first subsample and eq. (19) on the second to 1e-10 (Proposition 1); `factorBenchmark` with the true factors and loadings recovers the planted value added within three standard errors; on `simulateFundPanel` with 2,000 funds, the average net alpha is within three standard errors of zero, the average value added is positive and within three standard errors of the average fee income, the top decile of `persistenceSort` has positive out-of-sample value added at every horizon from 3 to 10 years, and the net-alpha sort shows no spread between the top and bottom decile beyond three standard errors; `skillRatio` equals a hand-computed $t$-statistic on a short series. Pin the seeded panel's results for the chapter: the cross-sectional mean and time-weighted mean of value added, the share of funds with negative value added, and the top-decile value added at horizons of 3, 5 and 10 years. Out of scope: chapters, widgets, changes to `AlphaBars`, real mutual fund data, and edits to files other than those named.

Where jobs run: unit tests on seeded simulations, seconds, on the MacBook (keep the panel small enough that every test file runs in under 30 seconds; issue #104 shows what a slow simulation test does under load). Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the seeded panel's mean value added, share of funds below zero and top-decile value added by horizon next to Berk & van Binsbergen's Tables 3 and 4 (pdf pp. 18 and 21), marked as theirs, and says why a seeded Berk–Green panel cannot match them.
- `docs/STYLE_GUIDE.md` §3 Part XV table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/skill.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
