---
id: TASK-217
title: 'Library: post-sample decay of published predictors, a seeded universe of data-mined signals, and shrinkage of in-sample means'
milestone: M-19
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-19. Chapter 65 asks whether peer review helps predict returns. Chen, Lopez-Lira & Zimmermann (2024) find that published predictors and accounting ratios data-mined for $t > 2$ both keep about half of their in-sample mean after the sample ends. The repo already holds the published side: `osap-ls-monthly` and `osap-signals` give each predictor's long–short returns and original sample, and `zoo.ts` splits them into the original and later windows. The 29,000 data-mined strategies are not posted in a form we can commit, so the data-mined side is seeded from the paper's model of in-sample and post-sample means (its Appendix A). The chapter's `MultipleTesting` preset sets published against mined signals. Needs no new data.

## Scope


Add `src/lib/finance/peerReview.ts` and `src/lib/finance/peerReview.test.ts`. Read first: the entries of chapters 21, 29, 30 and 65 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the Part VII table, the Part XIV table, the Part XVII table if a parallel library has added it, and the Probability and statistics table), `docs/DATA.md` (the OSAP rows and notes), `src/lib/finance/zoo.ts` (`signalSummaries`), `src/lib/data/osap-signals.ts`, `src/lib/stats/multipleTesting.ts` (`simulateStrategySearch`, `discoveryCounts`), `src/lib/stats/bayes.ts` (`normalNormalUpdate`), `src/lib/finance/timeSeriesTests.ts`, `src/lib/stats/ols.ts` and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/ChenLopezLiraZimmermann2024.pdf` (arXiv 2212.10317v7, December 2025; cite it as Chen, Lopez-Lira & Zimmermann (2024), the outline's year, as `docs/READINGS.md` explains; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments: the question, eq. (1), the 29,000 ratios, and the decay to about 50% for both kinds, pdf p. 2; Figure 1 (trailing five-year returns in event time, normalised to 100 bps in the original sample), pdf p. 3; the four categories and agnostic research's extra 31 percentage points, pdf p. 4; data mining's out-of-sample returns, Table 1, Panel (a) (equal-weighted bin 1: −59.0 bps in sample, $t = -4.20$, −47.3 bps out of sample, decay 19.8%), pdf pp. 8–9; the Chen–Zimmermann dataset and the filters (212 predictors; five dropped for short post-samples; at most two per paper), pdf p. 12; the matched benchmark (same sample, weights and $t > 2$ filter, about 6,000 data-mined strategies per published predictor) and the CAPM-adjusted retention of 60% against 52%, pdf p. 13, with eq. (2); the theory categories, Table 4, pdf p. 19; the model of Appendix A, eqs. (3)–(7), pdf pp. 28–29. McLean & Pontiff (2016) and Harvey, Liu & Zhu (2016) are cited by the paper; McLean & Pontiff is not in `source/papers/`, so state no fact from it beyond what this paper says.

Data. `osap-ls-monthly`, `osap-signals`, `ff3-monthly` (CAPM adjustment) and `mom-monthly` (FF3 plus momentum adjustment), through the series loaders and `signalSummaries`; write no new loading code.

Functions. Returns are decimals per month unless named otherwise; say the unit of each output.
- `publishedDecay(returns, signals, options)`: for each published predictor with $t > 2$ in its original sample, its mean signed and normalised to 100 bps in the original sample, the post-sample mean on the same scale, the retention ratio and its average with a standard error clustered by month (reuse `signalSummaries`; do not recompute windows); raw, CAPM-adjusted and FF3-plus-momentum-adjusted, with betas from the original sample as eq. (2) does; the filters of pdf p. 12 that the committed data allow, and the ones it does not (say which).
- `eventTimePath(returns, signals, options)`: the trailing five-year mean return in event time, months −360 to +300 around the end of each original sample, averaged across predictors, as Figure 1 draws it.
- `simulateMinedSignals(seed, options)`: a universe of signals from eqs. (3)–(4): stable means $\mu_i$ drawn from a prior, an unstable change $\Delta\mu_i$ after the sample, and sampling noise with the volatility of `multipleTesting.ts` (reuse `strategyVolatility`); `selectAndNormalise(...)`: keep $|t| > 2$, sign and scale to 100 bps, and report the post-sample retention; `matchToPublished(...)`: draw data-mined signals with the published predictors' in-sample lengths so that the two sets are comparable.
- `shrinkMean(estimate, prior, noise)`: the posterior mean $\bar\mu + (1 - \tfrac{\sigma_e^2}{\sigma_e^2 + \sigma_\mu^2})(\hat\mu - \bar\mu)$ through `normalNormalUpdate` (do not repeat the formula), and `impliedDecay(...)`: the decay $d$ that shrinkage alone implies for signals selected on $t > 2$, to set beside the measured one, and the part left for $\Delta\mu$.
Reuse `signalSummaries`, `simulateStrategySearch`, `discoveryCounts`, `normalNormalUpdate`, `ols` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the seeded data-mined universe standing in for the 29,000 ratios, OSAP's committed construction only, and calendar months of different lengths per predictor).

Notation. Add rows to the Part XVII table of §3 (create it after the Part XVI table if no Part XVII library has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the in-sample and post-sample means $\bar r^{\text{IS}}_i$, $\bar r^{\text{PS}}_i$ (the curriculum writes $\hat\mu^{\text{IS}}$ and $\mu^{\text{OOS}}$; pick one pair and report the replacement), the stable and unstable components $\mu_i$, $\Delta\mu_i$ (§3's mean $\mu$), the noise $\bar\varepsilon_i$, the decay $d$ (§3's $d_t$, the log dividend), the prior mean and spreads $\bar\mu$, $\sigma_\mu$, $\sigma_e$ (Part XIV's $\mu_0$, $\tau_0$: say how they relate), the sets $\mathcal{P}$ and $\mathcal{D}$, and the abnormal return $r^a_{i,t}$. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `selectAndNormalise` with no true means retains about 0% after the sample and with no noise retains 100% (to stated tolerances on a seeded universe); with $\Delta\mu_i = 0$ the measured retention equals `impliedDecay`'s within three standard errors; `shrinkMean` equals the closed form to 1e-12 and equals the estimate when $\sigma_e = 0$; `publishedDecay` on the committed OSAP data gives a raw retention between 0.3 and 0.8, beside the paper's "about 50%" (pdf p. 2), and a CAPM-adjusted retention whose gap to the paper's 60% (pdf p. 13) is reported; `eventTimePath` is 100 bps on average before month 0 by construction. If a replication misses its tolerance, report the gap and its likely cause (release, filters, construction) rather than tune. Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use: the published retention (raw, CAPM, FF3 plus momentum) and its standard error, the number of predictors kept, the seeded data-mined retention on the default seed, and the shrinkage-implied decay. Out of scope: chapters, widgets, mining real accounting ratios, new datasets, and edits to files other than those named.

Where jobs run: unit tests on committed aggregate series and seeded panels, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the measured published retention (raw, CAPM, FF3 plus momentum) beside Chen, Lopez-Lira & Zimmermann's (pdf pp. 2 and 13), marked as theirs, and states which of their filters the committed data cannot apply.
- `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/peerReview.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
