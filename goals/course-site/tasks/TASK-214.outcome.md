# TASK-214 outcome: Library for fading-memory beliefs, survey-implied subjective premia and objective premia

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: after `npm ci`, `npm test` prints "Test Files 140 passed (140)" and "Tests 1953 passed (1953)",
  with `tests/notation.test.ts` among them. `src/lib/finance/subjectivePremia.test.ts` has 59 tests and runs in about
  3 seconds (limit 30, issue #104). Reference values by function:

  | Function | Reference value |
  | --- | --- |
  | `fadingMemoryBelief` | ν = 0 returns the last growth; weights sum to 1 to 1e-12; a constant 0.02 returns 0.02; hand computation 0.425/1.75; half-life log 0.5/log ν, and ν = 0.982 gives 9.54 years |
  | `realDividendGrowth` | hand computations of 2000Q1 over 1999Q4 and 1990 over 1989 from the Shiller rows, to 1e-14 |
  | `expd` | equals `fadingMemoryBelief` at ν = 0.982 on quarterly growth; 0.008362 a quarter at 2023Q2 |
  | `oneYearYield` | `GS1` of 5.47% in 1977-02; `tbl` in 1977-01 and 1952-05 |
  | `oneYearExcessReturns` | hand computation of the twelve months after 1926-12; past at 1927-12 equals future at 1926-12 |
  | `livingstonExpectedReturn` | hand computations in 1952-06, 1991-12 and 1992-06 to 1e-10; mean and s.d. within 0.5 percentage point of Table 1 |
  | `predictorPanel` | each column has mean 0 and s.d. 1 over the realised sample to 1e-12; N-IP and D/P rebuilt by hand |
  | `objectivePremia` | D/P slope within 2.0 of Table 3's 6.40; Table 3's sign for every predictor; CAY slope equals `ols` |
  | `subjectiveSlopes` | D/P slope below half the realised slope; positive N-IP slope; Table 4's sign for every past-return slope |
  | `realTimeForecasts` | recovers 0.05 + 0.02x to 1e-10 in a seeded economy where x predicts exactly, with both weightings |
  | `cyclicalityRatios` | hand computation (−0.1 and 0.3); 1 to 1e-8 when the survey equals the true premium; exponential below equal on real data |

- [x] `npm run build` passes, and `astro check` reports 0 errors. Evidence: "Result (384 files): 0 errors, 0 warnings,
  2 hints" and "63 page(s) built". The hints are the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88)
  and the unused `N` in `src/lib/finance/zeroBeta.ts` (issue #238), which this task does not touch.
- [x] The outcome sets the replicated Livingston moments and the slopes on realised returns and on the survey beside
  Nagel & Xu's Tables 1, 3 and 4 (pdf pp. 9, 19 and 21), marks their values, and explains each gap. Evidence: the
  section "Replication beside Nagel & Xu" below.
- [x] The Part XVII table in `docs/STYLE_GUIDE.md` §3 has rows for the new symbols, and the outcome lists each with the
  clash it avoids. Evidence: the section "Notation" below.
- [x] `git status --short` shows only the task's files. Evidence: before the outcome commit, `git status --short` is
  empty and `git diff --name-only origin/main...HEAD` lists `docs/STYLE_GUIDE.md`,
  `src/lib/finance/subjectivePremia.test.ts` and `src/lib/finance/subjectivePremia.ts`; this file is the fourth.

Where jobs ran: every command (`npm ci`, `npm test`, `npm run build`) ran on the MacBook. Nothing reads CRSP, option or
tick data; the tests read the committed aggregate series in `src/data/series/`. Nothing ran on the cluster or the
CEMFI PC.

## Replication beside Nagel & Xu

Values marked **NX** are Nagel & Xu's (2023, working paper of April 2023). Slopes are percent a year per standard
deviation of the predictor (100 × the library's decimals), as their tables print them.

### Table 1: the Livingston premium, 1952-06 to 2020-12 (pdf p. 9)

| | Surveys | Mean | S.d. |
| --- | --- | --- | --- |
| Ours | 138 | 4.22% | 5.87% |
| **NX** Table 1 | 1952Q2–2020Q4 | 4.09% | 5.86% |

Gap: the mean is 0.13 percentage point higher. Before 1977-02 the repo has no one-year yield, so the three-month bill
`tbl` stands in for it. The bill yield is lower than the one-year yield, which raises the premium of the early surveys.
Our D/P is Shiller's dividend over price in the month before the survey; the paper takes it from the CRSP S&P 500.

### Table 3: one-year realised excess returns, predictor months 1926-12 to 2019-12 (pdf p. 19)

| Predictor | Ours: OLS | Ours: bias-adjusted | Ours: N | **NX**: OLS | **NX**: bias-adjusted | **NX**: N | Ours: past return | **NX**: past return |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAY | 3.52 | 3.59 | 272 | 4.78 | 3.24 | 272 | −2.48 | −3.52 |
| D/P | 4.47 | 2.62 | 1117 | 6.40 | 6.01 | 1117 | −0.01 | 0.87 |
| EXPD | −3.73 | −3.63 | 373 | −6.48 | −6.44 | 377 | −2.06 | −3.51 |
| NTIS | −4.97 | −5.01 | 1117 | −5.23 | −4.87 | 1117 | −0.71 | −1.25 |
| N-IP | 3.02 | 2.97 | 621 | 1.74 | 1.55 | 1129 | 0.40 | −0.70 |
| TERM | 3.30 | 3.31 | 1117 | 4.13 | 4.40 | 1129 | −0.68 | −1.28 |
| DEFAULT | 2.80 | 2.56 | 1117 | 3.32 | 2.84 | 1129 | 0.13 | −0.24 |

The "past return" columns give the slope on the past one-year excess return when it enters beside the predictor.
Every predictor has the paper's sign, so objective premia are countercyclical in our data too. The realised excess
return has a mean of 8.37% and an s.d. of 21.28% over these 1117 months (**NX** Table 1: 8.15% and 21.15%, 1926-12 to
2020-12).

Gaps:
- **D/P, 4.47 against 6.40 (within the test's 2.0).** Our D/P is the plain log D12/Index of the S&P 500. The paper's is
  repurchase-adjusted. Since the 1980s firms pay out more through repurchases, so plain D/P drifts down and fits returns
  less well. Returns are on the S&P 500 from CRSP (`CRSP_SPvw`), not the CRSP value-weighted index.
- **Bias adjustment of D/P, 2.62 against 6.01.** The paper bootstraps the bias. The library reuses the first-order
  Stambaugh correction of `stambaugh.ts` on the one-month regression (φ̂ ≈ 0.99, T = 1117) and scales it to a year
  with `impliedHorizonSlope`. Kendall's term evaluated at φ̂ close to one is large, and scaling it by
  1 + φ + … + φ¹¹ ≈ 11.4 gives a bias of 1.85, against the paper's 0.39. The doc comment names this limit. For the
  other predictors the two corrections are small, as in the paper.
- **EXPD, −3.73 against −6.48.** Our EXPD uses Shiller's S&P dividends per index unit. The paper uses per-capita
  aggregate dividends; the repo has no population series. The weight 0.982 a quarter is the paper's.
- **CAY, 3.52 against 4.78.** Our CAY is `fullSampleCay` of `cay.ts` on the public FRED inputs (no shoes and clothing
  removed, pre-tax income), not Lettau & Ludvigson's series. The number of quarters (272) matches.
- **N-IP, 3.02 against 1.74.** `INDPRO` in `fred-macro-monthly` starts in 1967-03, so N-IP runs from 1968-04: 621
  months against 1129. Over 1968–2019 the standard deviation of N-IP is 4.5%. The paper's sample includes the large
  swings of the 1930s and 1940s, so its standard deviation is likely larger and one standard deviation a larger move.
- **TERM, DEFAULT, NTIS** are within one percentage point. The paper's long rate is Shiller's; ours is Goyal–Welch's
  `lty`. The paper's N for TERM and DEFAULT starts in 1925-12; we start every monthly predictor in 1926-12.

### Table 4, Panel C: the Livingston premium, surveys 1952-06 to 2020-12 (pdf p. 21)

| Predictor | Ours: alone | Ours: N | **NX**: alone | **NX**: N | Ours: past return | **NX**: past return |
| --- | --- | --- | --- | --- | --- | --- |
| CAY | −1.07 | 138 | −1.70 | 138 | −3.09 | −2.70 |
| D/P | −0.39 | 138 | 1.01 | 138 | −3.40 | −2.78 |
| EXPD | −0.08 | 138 | −0.37 | 138 | −3.28 | −2.94 |
| NTIS | −0.91 | 138 | −1.05 | 138 | −3.24 | −2.83 |
| N-IP | 2.76 | 106 | 5.62 | 138 | −2.55 | −2.28 |
| TERM | 1.16 | 138 | 1.06 | 138 | −3.23 | −2.87 |
| DEFAULT | 4.21 | 138 | 4.18 | 138 | −2.18 | −1.79 |

The paper's reading holds (pdf pp. 20 and 22). The survey slopes on the valuation predictors are small: the D/P slope
is −0.39 against 4.47 on realised returns, so less than half. The cyclical N-IP and DEFAULT slopes are large and
positive. The past return enters with a negative sign beside every predictor, the contrarian pattern the paper
finds for professional forecasters.

Gaps:
- **D/P, −0.39 against 1.01.** Both slopes are small; the paper's has p = 0.48. Our D/P is not repurchase-adjusted, and
  the survey's dividend yield comes from Shiller rather than CRSP.
- **N-IP, 2.76 against 5.62.** N-IP starts in 1968-04, so only the 106 surveys from 1968-06 enter, and its standard
  deviation comes from 1968–2019 (see Table 3 above).
- **CAY, EXPD, NTIS, TERM, DEFAULT** are within 0.7 percentage point.
- **Past return.** Our past-return slopes are 0.3 to 0.6 percentage point more negative than the paper's, with the same
  sign. The return index (`CRSP_SPvw`) and the bill rate before 1977 are the likely causes; I did not trace the gap
  further.

### Cyclicality ratios (eqs. 7–8 and 15, pdf pp. 37 and 46–48)

Denominators are our bias-adjusted Table 3 slopes. The paper's ratios average three surveys and include F1 and VIX²;
ours use the Livingston survey and the seven predictors above.

| Ratio | Ours | **NX** (stock market) |
| --- | --- | --- |
| Baseline, survey slopes: Cyc₁, Cyc₂ | 0.32, 0.45 | 0.16 (Cyc₁, three surveys) |
| Cyc₁*, shrunk, equal weights | 0.27 | 0.46 |
| Cyc₁*, shrunk, exponential weights ν = 0.982 | −0.02 | 0.25 |
| Cyc₁*, combination, equal weights | 0.25 | close to the baseline (Figure 8) |
| Cyc₁*, combination, exponential weights | −0.11 | close to the baseline (Figure 8) |

As on pdf p. 47, exponential weights lower Cyc₁* (−0.02 against 0.27). Our Cyc₁* values are lower than the paper's. The
D/P denominator is the large bias adjustment above (2.62), and our D/P forecast slopes are smaller: 2.79 with equal
weights and 0.83 with exponential weights, against Table D.1's 5.56 and 3.70 (pdf p. 64). The baseline is higher
because the Livingston survey's N-IP and DEFAULT slopes are large and there are only seven predictors.

## Notation

`docs/STYLE_GUIDE.md` §3 now has one Part XVII section: one heading, one paragraph per library (Chapters 61 to 66)
and one table. Merging `origin/main` (after TASK-213, TASK-216 and TASK-218) kept all 61 rows of main and added
Chapter 62's six after Chapter 61's rows; the $\tilde{\mathbb{E}}_t$ row moved up to open Chapter 62's rows. No symbol
has two rows. Three rows gained a clause: Chapter 61's $\mathcal{P}(\cdot)$ row says it never reads as Chapter 65's bare
set $\mathcal{P}$; Chapter 62's $\nu$ row says it never reads as Chapter 64's demand shifter $\nu_{ia}$; and Chapter
62's $\hat{\mathbb{E}}_{k,t}$ row says that in Part XVII $i$ also indexes investors and signals.

| Symbol | Meaning | Clash it avoids |
| --- | --- | --- |
| $\nu$ | Memory of the fading-memory belief, 0.982 a quarter | Nagel & Xu write $\lambda$, a risk premium in §3. Bare $\nu$ never reads as Part XIV's $\nu_0$, $\nu_T$ or Chapter 30's $\nu_1$, $\nu_2$ |
| $\tilde{\mathbb{E}}_t[\cdot]$ | Subjective expectation | Already defined for Chapters 62–63 by TASK-215's row, which keeps $\mathbb{E}_t$ for the rational expectation; no second row was added |
| $\tilde{\mathbb{E}}_t R^e_{t+1}$ | Subjective premium of eq. (1) over the one-year yield | The objective premium $\mathbb{E}_t R^e_{t+1}$ has no tilde, and a fitted value has a hat |
| $\tilde{\mathbb{E}}_t(D_{t+1}/D_t) = 1.064$ | Expected gross dividend growth of footnote 3 | A gross ratio of levels, so it never reads as the log growth $\Delta d_{t+1}$ |
| $\hat{\mathbb{E}}_{k,t}R^e_{t+1}$ | Real-time forecast from predictor $k$ | The paper indexes predictors by $i$, which is an asset in §3 |
| $b_k$, $\tilde b_k$, $b^{\mathrm{OOS}}_k$ | Slopes on realised returns, the survey and real-time forecasts | The paper writes $\beta$, which §3 keeps for exposures |
| $\mathit{Cyc}_1$, $\mathit{Cyc}_2$, $\mathit{Cyc}^*_1$, $\mathit{Cyc}^*_2$ | Cyclicality ratios of eqs. (7)–(8) and (15) | The paper's $M_1$, $M_2$, $M_1^*$, $M_2^*$, renamed because $M$ is the SDF |

The code follows the same names: the memory option of `realTimeForecasts` is `nu`, and `cyclicalityRatios` returns
`signed` (Cyc₁) and `absolute` (Cyc₂).

## Pinned values for Chapter 62

Each value is pinned in `subjectivePremia.test.ts`, on the named sample.

- Livingston premium, 138 surveys 1952-06 to 2020-12: mean 4.2226%, s.d. 5.8725%.
- Slopes on realised returns, predictor months 1926-12 to 2019-12 (N-IP from 1968-04): D/P 4.4666 (bias-adjusted
  2.6242), EXPD −3.7300, N-IP 3.0226.
- Slopes on the Livingston premium, surveys 1952-06 to 2020-12 (N-IP from 1968-06): D/P −0.3866, EXPD −0.0763,
  N-IP 2.7599; the past return beside D/P −3.4025.
- Cyclicality, forecast quarters 1952-06 to 2020-12: baseline Cyc₁ 0.323368 and Cyc₂ 0.446012; Cyc₁* 0.270834
  (shrunk, equal), −0.021908 (shrunk, exponential), 0.253552 (combination, equal), −0.114965 (combination,
  exponential).
- Belief paths on quarterly real S&P dividend growth, log per quarter, at the ends of 1932Q4, 1974Q4 and 2009Q2:
  ν = 0.5: −0.100207, −0.013091, −0.037210; ν = 0.9: −0.024716, −0.007253, 0.001992; ν = 0.982: −0.000343,
  0.001077, 0.004885. Half-lives: 0.25, 1.64 and 9.54 years.

## Summary

**What.** `src/lib/finance/subjectivePremia.ts` exports `fadingMemoryBelief`, `realDividendGrowth`, `expd`,
`oneYearYield`, `oneYearExcessReturns`, `livingstonExpectedReturn`, `predictorPanel`, `objectivePremia`,
`subjectiveSlopes`, `realTimeForecasts` and `cyclicalityRatios`. It also exports the constants `quarterlyMemory`
(0.982), `expectedDividendGrowth` (1.064), `predictorNames`, `quarterlyPredictors`, and `nagelXu2023`, the paper's
reported values for setting ours beside theirs.

**How.** Monthly predictors use every month, and CAY and EXPD use quarter-end months, as the paper's N shows (272 and
377). A quarterly value is carried through the next two months, so the survey can use it. The survey regressions take
every predictor in the month before the survey. Real-time forecasts run once a quarter. The investor learns only from
one-year returns already realised, and the shrinkage share is clipped to [0, 1]. The combination averages the
unshrunk forecasts of the predictors past their ten-year burn-in.

**Reuse.** The library uses `getColumn`, `ols` (weighted least squares through rows scaled by √w), `exponentialWeights`,
`predictiveSystem`, `biasCorrectedSlope`, `impliedHorizonSlope`, `cayInputs`, `fullSampleCay`, `arithmeticMean` and
`sampleVariance`. Two functions the spec names did not fit:
- `expandingForecasts` pairs $x_s$ with the next one-period return and has no weights. The paper's forecasts need
  weights and one-year returns, which are realised only four quarters later.
- `annualRealReturns` returns price returns, not dividends. `realDividendGrowth` sums Shiller's monthly dividends the
  way that function does, $D_m/12$, but deflates each month by its own CPI.

**Deviations.**
- Errors are Newey–West: 12 lags for monthly regressions, 4 for quarterly ones and 2 for the semiannual survey.
  The paper uses a block bootstrap and EWC p-values; the spec allows HAC.
- The bias adjustment is first order (see the D/P gap above).
- The realised and the past one-year excess returns are over the one-year yield, as in the paper. Before 1977-02 the
  three-month bill stands in for that yield.
- Shortcuts are named in code comments: `CRSP_SPvw` for the CRSP value-weighted index; plain D/P; the bill before
  1977; Shiller dividends per index unit, not per capita; N-IP from 1968; CAY from public FRED inputs. F1, VIX² and the
  individual-investor and CFO surveys are left out.

**Verified revision.** `npm test`, `npm run build` and `git status --short` passed again after merging `origin/main`
at `9f619ff` into the branch (the last merge commit of this PR).

**Follow-ups.**
- A longer industrial production series (FRED `INDPRO` runs from 1919) would let N-IP cover the paper's sample.
  Adding it is a data task.
- A bootstrap bias adjustment would replace the first-order correction for D/P. That needs a new tool, which this
  task does not write.
