# TASK-217 outcome: Library for the post-sample decay of published predictors, data-mined signals and shrinkage

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: `npm ci` exit 0; `npm test` exit 0, "Test Files 133 passed (133)", "Tests 1764 passed (1764)" on the branch rebased onto b3fffc1,
  with `tests/notation.test.ts` (4 tests) green. `src/lib/finance/peerReview.test.ts` has 20 tests and runs in about
  1.3 seconds (issue #104 allows 30). The reference values, each stated in the test:
  `publishedDecay` against a hand-made panel (raw retention 1.2/3 = 0.4, CAPM by window 0.2/1 = 0.2, CAPM with
  in-sample betas −0.8), against an independent month-clustered variance, against the filter counts and against the
  paper's "about 50%" (raw retention in 0.3–0.8) and 60% (CAPM gap reported); `eventTimePath` exactly 100 bps before
  month 0 and 40 bps at month 60 on a hand-made panel, and within 5 bps of 100 on average before month 0 on the
  committed data; `meanNoise` against (0.15/√12)/√T; `simulateMinedSignals` against eqs. (3)–(4) signal by signal;
  `selectAndNormalise` with no true means (share 2Φ(−2), retention 0 within three standard errors, and the same null
  share as `discoveryCounts(simulateStrategySearch(...))`) and with no noise (retention 1 to 1e-12);
  `matchToPublished` against each predictor's σ_e; `shrinkMean` against the closed form to 1e-12, the estimate when
  σ_e = 0 and the prior mean when σ_μ = 0; `impliedDecay` against σ_μ²/(σ_μ² + σ_e²) when μ̄ = 0, and against the
  measured retention of a matched universe with Δμ_i = 0 within three standard errors, for μ̄ = 0 and μ̄ = 0.002.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, "Result (369 files): 0 errors,
  0 warnings".
- [x] The outcome sets the measured published retention (raw, CAPM, FF3 plus momentum) beside Chen, Lopez-Lira &
  Zimmermann's (pdf pp. 2 and 13), marked as theirs, and states which of their filters the committed data cannot
  apply. Evidence: the sections "Published retention: ours beside theirs" and "Filters" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash
  it avoids. Evidence: no Part XVII table was on `origin/main` (checked after `git fetch` at b3fffc1), so I created
  "Part XVII: frontier topics (Chapters 61–66)" after the Part XVI table, the title TASK-213 names, with 7 rows; the
  section "Notation" below lists them.
- [x] `git status --short` shows only `src/lib/finance/peerReview.ts`, its test, `docs/STYLE_GUIDE.md` and this task's
  outcome file. Evidence: before the first commit it listed ` M docs/STYLE_GUIDE.md`,
  `?? src/lib/finance/peerReview.test.ts` and `?? src/lib/finance/peerReview.ts`; this file came next. After the
  commits it is empty.

## Published retention: ours beside theirs

Retention is the post-sample mean over the in-sample mean, R̄^PS_i / R̄^IS_i, averaged over the kept predictors, each
weighted equally. The standard error is clustered by calendar month. The CLZ columns are **theirs**: pdf p. 2 ("decays
to about 50%"), pdf p. 13 (CAPM: "60% … compared to 52% for data-mined"), and Table 4, Overall row, pdf p. 19
(post-sample bps on the 100-bps scale, standard errors in parentheses).

| Measure | Ours: retention (s.e.) | Kept | Theirs (CLZ) | Gap, ours − theirs |
|---|---|---|---|---|
| Raw long–short return | 0.503 (0.070) | 132 | about 50% (p. 2); 56 (3) bps (p. 19) | −0.057 to Table 4, under one s.e. |
| CAPM abnormal return | 0.571 (0.054) | 129 | 60% (p. 13); 60 (3) bps (p. 19) | −0.029, under one s.e. |
| FF3 + momentum abnormal return | 0.608 (0.044) | 117 | 68 (3) bps (p. 19) | −0.072, 1.6 s.e. |

These use eq. (2) as the paper does, with betas from each period: the in-sample betas in sample, the post-sample
betas after it. With the in-sample betas in both periods, the FF3 + momentum retention is 0.646 and the CAPM retention
0.572. The event-time path of Figure 1 (raw) is 112 bps at month 0 and 67 bps at month 60. Over the months before 0 it
averages 98.6 bps; 131 of the 132 predictors enter at month 0 (AnalystRevision has only 58 in-sample months).

Likely causes of the gaps. I did not tune anything to close them.
1. Universe: 165 committed "1_clear" predictors against CLZ's 212. The 47 "2_likely" predictors are not committed.
2. Release: OSAP October 2025, data to 2024-12, against CLZ's October 2024 release.
3. Weighting and errors: an equal-weight mean of predictor retentions with month clusters. CLZ cluster by month and
   predictor, and do not state their weights in the text I read. This is also why our standard errors (0.04–0.07)
   are larger than theirs (0.03).
4. Paper identity: OSAP's authors and year, a proxy for CLZ's paper identity.

## Filters

Filters of pdf p. 12 and p. 13, in the order applied:
1. Fewer than nine years (108 months) of post-sample returns: **applied**. It drops 3 of 165 (CLZ drop 5 of 212).
2. At most two predictors per paper, keeping the two with the largest in-sample t: **applied**, with OSAP's authors
   and publication year as the paper key and the raw in-sample t as the ranking. It drops 24 (CLZ drop 29). Heston &
   Sadka (2008), with nine predictors, keeps two.
3. t > 2 in the original sample on the measure's own return, raw or abnormal (pdf p. 13): **applied**. It drops 6 for
   raw, 9 for CAPM and 21 for FF3 + momentum.

Filters the committed data **cannot** apply:
- CLZ's 212-predictor universe: only the 165 "1_clear" predictors are committed (`docs/DATA.md`).
- CLZ's October 2024 release: the repo holds October 2025 (v2.0.0).
- The matched benchmark's stock weights: the seeded data-mined universe has no stocks. It matches sample lengths only.
- The 29,000 accounting ratios themselves: they are replaced by the seeded model of Appendix A.

## Notation

The new Part XVII table in `docs/STYLE_GUIDE.md` §3. Each row with the clash it avoids:

| Row | Paper's symbol | Clash avoided |
|---|---|---|
| $\bar R^{\text{IS}}_i$, $\bar R^{\text{PS}}_i$ | $\bar r^{\text{IS}}_i$, $\bar r^{\text{PS}}_i$ | Lower-case $r$ is a log return in §3, and long–short returns are simple, so they use §3's $\bar R_i$. **Replacement reported:** the curriculum's $\hat\mu^{\text{IS}}$ and $\mu^{\text{OOS}}$ become this pair. In Part XIV a hat is a posterior mean, and OOS labels the out-of-sample $R^2$ of Chapters 13 and 53. |
| $\mu_i$, $\Delta\mu_i$ | same | §3's mean $\mu$, which here carries a signal index; Part XIV's drifting mean $\mu_t$ carries a date instead. |
| $\bar\varepsilon^{\text{IS}}_i$, $\bar\varepsilon^{\text{PS}}_i$ | same | §3's shock $\varepsilon$; the bar marks a time average. |
| $d$ | in words ("decay") | §3's log dividend $d_t$. The decay never carries a date. |
| $\bar\mu$, $\sigma_\mu$; $\sigma_e$ | curriculum's | Part XIV's $\mu_0$, $\tau_0$: shrinkage is Chapter 50's update with $\mu_0 = \bar\mu$, $\tau_0 = \sigma_\mu$ and one observation with noise $\sigma_e = \sigma/\sqrt T$. Also Chapter 50's long-run mean $\bar\mu$, and Part XIV's regression error $e$; the $e$ here is a label. |
| $\mathcal{P}$, $\mathcal{D}$ | $P$, $D$ | The price $P_t$, the dividend $D_t$ and the measure $\mathbb{P}$; Chapter 39's $\mathcal{D}_0$, $\mathcal{D}_i$ always carry a subscript. |
| $R^a_{i,t}$; $\hat\beta^{\text{IS}}_i$, $\hat\beta^{\text{PS}}_i$ | $r^a_{i,t}$; $\hat\beta^{(s)}_i$ | Lower-case $r$ (log return); a superscript in parentheses is a bond maturity $^{(n)}$, and $s$ is a share or a state. The superscript $a$ is not the intercept $a_i$. |

No new macro, so the KaTeX macro check stays as it was and passes.

## Summary

**What.** `src/lib/finance/peerReview.ts` and its test, for Chapter 65.
- `publishedDecay(returns, signals, options)`: for each kept predictor, the in-sample mean and t, the post-sample
  mean, the post-sample mean in bps on the 100-bps scale, and the retention. It also gives the equal-weight mean
  retention, its month-clustered standard error, and the count each filter drops. Options: `model` is `'raw'`,
  `'capm'` (with `ff3`) or `'ff3-mom'` (with `ff3` and `mom`); `betas` is `'by-window'` (eq. 2, the default) or
  `'original'`.
- `eventTimePath(returns, signals, options)`: the trailing 60-month normalised mean in event months −360 to +300,
  averaged across predictors, with the number of predictors in each month (Figure 1).
- `simulateMinedSignals(seed, options)`: eqs. (3)–(4). μ_i comes from N(μ̄, σ_μ²), Δμ_i = −lostShare × μ_i, and the
  noise uses the volatility `strategyVolatility` of `multipleTesting.ts`.
- `selectAndNormalise(signals, cutoff)`: keeps |t| > 2, signs and scales each signal to 100 bps, and reports the
  retention, its standard error, the share selected and `discoveryCounts`.
- `matchToPublished(seed, predictors, options)`: draws `perPredictor` signals with each published predictor's
  in-sample and post-sample lengths.
- `shrinkMean(estimate, prior, noise)`: the posterior mean through `normalNormalUpdate`.
- `impliedDecay(prior, noise, measuredRetention)`: the decay shrinkage alone implies after selection on |t| > 2, by
  Simpson's rule, beside the measured decay, and the part left for Δμ.
- `meanNoise(months)`: σ_e.
- Constants: the filter settings, `defaultPrior`, `defaultLostShare` and `defaultSeed` (65).

**Values the chapter will use (pinned in the test).**
- Published retention, with standard error: raw 0.5027 (0.0697), CAPM 0.5712 (0.0542), FF3 + momentum 0.6077 (0.0442).
- Predictors kept: raw 132, CAPM 129, FF3 + momentum 117.
- Seeded data-mined universe, default seed 65 (29,000 signals, 336 in-sample months, 276 post-sample months): it
  selects 20.8%, and the selected signals retain 0.5146 (s.e. 0.0064).
- Shrinkage-implied decay at the published predictors' in-sample lengths, under `defaultPrior`: 0.393. The measured
  raw decay is 0.497, so 0.104 is left for Δμ.

**How.** I read the paper with `pdftotext -layout`, and every doc comment cites pdf pages. Windows and window means come
from `signalSummaries`. For abnormal returns, the library builds a series shaped like `osap-ls-monthly` and passes it
back through `signalSummaries`. Betas come from `ols`. The month-clustered standard error comes from a weighted `ols`
on a constant, with the weight 1/T^PS_i, so the mean of the retentions is its coefficient. The RNG is `normalRng`.

**Deviations from the spec.**
1. Notation: I chose $\bar R^{\text{IS}}_i$, $\bar R^{\text{PS}}_i$ (capital $R$), not the paper's lower-case pair and
   not the curriculum's pair. The reasons are in "Notation" above. I used $R^a_{i,t}$ for the same reason.
2. Betas: the spec says "betas from the original sample as eq. (2) does". Eq. (2) and Table 4 use the betas of each
   period (pdf pp. 13 and 19), so that is the default. The `betas: 'original'` option gives the other reading, and
   both are reported above.
3. Published predictors pass on t > 2 in their paper's direction, as pdf p. 12 says. OSAP already signs them, so they
   need no flip. Mined signals pass on |t| > 2 and are then flipped (Figure 1's legend).
4. `simulateStrategySearch` returns t-statistics, not means, and gives all its true strategies one Sharpe ratio. So the
   library does not call it. The test uses it to check the known-σ t of the seeded universe: both select the same
   share of nulls. `discoveryCounts` is used in `selectAndNormalise`.
5. Calibration: the default prior and lost share come from CLZ's numbers, so the seeded data-mined retention of about
   51% checks the calibration; it is not a finding.
   - μ̄ = 0, because the sign of a mined ratio is arbitrary.
   - σ_μ makes |t| > 2 keep 6,000 of 29,000 signals (pdf p. 13) at the published predictors' median in-sample length.
   - `defaultLostShare` (0.152) puts the rest of CLZ's data-mined retention, 51 bps (Table 4: 56 − 5, pdf p. 19), on Δμ.
6. `eventTimePath` uses only months from the start of the original sample. The months before it are not part of
   either window.

**Limits named in code comments.**
- The seeded universe stands in for the 29,000 ratios.
- The published side uses OSAP's committed original-paper construction only, with 165 predictors.
- Windows are calendar years of different lengths for each predictor, and the original sample is cut to 1963-01.
- The paper key is OSAP's authors and year.
- Δμ_i is a fixed share of μ_i.
- The t of the seeded signals uses the known σ.
- The t of an abnormal return ignores the error in β̂.
- Month clusters only.

**Where jobs ran.** Everything ran on the MacBook: `npm ci`, `npm test`, `npm run build`, and short vitest runs of the
new test. Nothing reads CRSP, option or tick data, and nothing went to the cluster or the CEMFI PC. I did not run
`npm run screenshots`: no page or widget changed.

**Verified revision.** `npm test` and `npm run build` passed on the tree of commit e6e37d1 (library, test and style
guide), rebased onto `origin/main` at b3fffc1. This file adds no code.

**Proposed follow-ups.**
- The chapter's `MultipleTesting` preset can feed `matchToPublished(defaultSeed, publishedDecay(...).predictors)` to
  `selectAndNormalise` for the mined line, and `eventTimePath` for the published line.
- If CLZ's 212-predictor list or the "2_likely" predictors are ever committed, rerun the comparison above.
