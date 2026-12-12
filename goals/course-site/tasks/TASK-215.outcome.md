# TASK-215 outcome: Library for overreacting long-term growth forecasts, the prices they set, the forecast-error and return regressions, and excess volatility

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence: on the tree rebased on `origin/main` at b3fffc1, `npm test` exit 0, "Test Files 133 passed (133)",
  "Tests 1763 passed (1763)", with `tests/notation.test.ts` green. One earlier run under a load average of 125 on
  12 cores timed out in `tests/chapter32-numbers.test.ts` and `src/lib/finance/crossSection.test.ts`. This task
  does not touch them. Run alone, they passed in 16 s, and the full rerun above passed. `src/lib/finance/beliefOverreaction.test.ts` has 19 tests and runs in under
  1 second. The reference values: `campbellShillerPrice` against the Gordon ratio (κ − r + g)/(1 − ρ) =
  3.2385962620127966 to 1e-10 for H = 0, 1, 10 and 100, against meanPd at the steady growth 6.194…%, and against
  ρ² for a belief three years out; `simulateOverreaction` against eq. (9) to 1e-5 in every year, with the news
  recovered from the path, against zero distortion at θ_DE = 0, and against the pinned path; `impliedCoefficients`
  against a case solved by hand (φ_d = 0.5, φ_ε = 0, θ_DE = 1: slopes −0.49761 and −0.36364) and against the eq. (9)
  loadings −2.62440, 14.88860 and 15.43178; `errorRegression` and `returnRegression` against zero at θ_DE = 0 (within
  three standard errors), against `impliedCoefficients` on 20,000-year paths (within four), and against the pinned
  default path; `excessVolatility` against a ratio of exactly 1 at θ_DE = 0, a ratio rising in θ_DE, sd(Δd) for the
  constant-growth price, and the pinned path; `shillerRationalPrice` against the terminal Gordon price and the
  footnote's sum, recomputed independently to 1e-9, and against the pinned samples.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, "Result (369 files): 0 errors,
  0 warnings, 1 hint". The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), not in this
  task's files.
- [x] The outcome sets the simulated regression signs and the Shiller volatilities beside Bordalo et al.'s Tables 1
  and 5 (pdf pp. 10 and 19–20), marked as theirs, and states the default parameters and why they meet the paper's
  restrictions. Evidence: the sections "Table 5: ours beside theirs", "Table 1: ours beside theirs" and "Default
  parameters" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash
  it avoids. Evidence: the table "Part XVII: frontier topics (Chapters 61–66)" sits after the Part XVI table, with
  13 rows. No Part XVII library had added the table before this task, so this task creates it. The section
  "Notation" below lists the rows.
- [x] `git status --short` shows only `src/lib/finance/beliefOverreaction.ts`, its test, `docs/STYLE_GUIDE.md` and
  this task's outcome file. Evidence: before the first commit it listed ` M docs/STYLE_GUIDE.md`,
  `?? src/lib/finance/beliefOverreaction.test.ts` and `?? src/lib/finance/beliefOverreaction.ts`. This file follows
  in the second commit. After both commits it is empty.

## Summary

**What.** `src/lib/finance/beliefOverreaction.ts` and its test. The library follows Bordalo, Gennaioli, La Porta &
Shleifer (2024), NBER working paper 27283:
- `campbellShillerPrice(beliefs, params)`: the log price–dividend ratio of eq. (3). It takes a path of believed growth
  over H years and a constant growth after them. ρ and κ come from `linearisationConstants` (`presentValue.ts`).
- `simulateOverreaction(seed, params, years)`: a seeded annual path of eqs. (6)–(7). It returns dividend growth, log
  dividends, the rational forecast, the distortion ε_t, LTG_t under distorted and under rational beliefs, both log
  prices, and both sets of realised returns through eq. (1) (`approxLogReturn`). It throws unless φ_ε < φ_d (the
  paper's ρ < μ) and θ_DE > −1.
- `errorRegression(path, horizon, lags)` and `returnRegression(path, horizon, lags)`: Table 5, columns (1) and (2).
  They return the slopes in natural units and in Table 5's standardised units, with Newey–West errors from `ols`.
- `impliedCoefficients(params, horizon)`: the population slopes of both regressions, computed exactly from the
  stationary moments of the state (the Lyapunov equation, solved with `solve` from `linalg.ts`). It also returns the
  eq. (9) loadings.
- `excessVolatility(path)`: the standard deviations of one-year changes of the log price under distorted, rational
  and constant-growth beliefs.
- `shillerRationalPrice(shiller, options)`: Shiller's ex-post rational price (footnote 8) on annual
  `shiller-monthly` data, with the volatility of its one-year log changes beside the price's.
- `DEFAULT_OVERREACTION_PARAMS`, `DEFAULT_OVERREACTION_SEED` (63) and `DEFAULT_OVERREACTION_YEARS` (200): the
  defaults the chapter will use.

`docs/STYLE_GUIDE.md`: a new Part XVII table with 13 rows, and a short paragraph above it on units and on the
paper's letters.

**How.** I read `BordaloEtAl2024.pdf` with `pdftotext -layout`. I rendered pdf pp. 8–9 and 16–19 to images, because
the text layer loses the equations. Doc comments cite pdf pages (printed page = pdf page − 1). The library reuses
`linearisationConstants` and `approxLogReturn` (`presentValue.ts`), `ols` (Newey–West), `normalRng`, `solve`,
`arithmeticMean` and `sampleVariance`. Each shortcut's limit is named in a comment: the H-year cut, annual steps,
the constant required return, dividends standing in for the earnings that LTG forecasts, LTG as mean log growth,
the terminal price of Shiller's benchmark, and the nominal discount rate.

**Where jobs ran.** Everything ran on the MacBook: `npm ci`, `npm test`, `npm run build`, and short exploratory
simulations (seconds, one core) on seeded data and the committed `shiller-monthly` aggregate. Nothing read CRSP,
option or tick data. Nothing went to the cluster or the CEMFI PC.

**Deviations from the spec.**
1. Shiller sample. The spec asks for 1871–2020. The committed `shiller-monthly` starts in January 1881
   (docs/DATA.md), so the default sample is 1881–2020 (140 years). I also pin the paper's window, December 1982 to
   December 2020.
2. Eq. (9). The paper prints the τ loading of ω_{t+1} as (1 + αθ)/(1 − αμ). With u_t = θ(μτ_t + η_t), as the paper
   defines u_t (pdf p. 16), the derivation gives (1 + αθμ)/(1 − αμ). The library uses the derived form. A test checks
   eq. (9) with it in every year of a 400-year path, to 1e-5. The style guide's ω row and the doc comment say so.
3. The regressions follow Table 5, not eq. (8) literally. Eq. (8) revises the forecast of the same date,
   Ẽ_t(g_{t+s}) − Ẽ_{t−1}(g_{t+s}). Table 5 uses the one-year change ΔLTG_t. `impliedCoefficients` projects on the same
   ΔLTG_t, so the simulation and the population values compare like with like.
4. Notation. I renamed several of the paper's letters to avoid clashes; see "Notation". The overreaction parameter
   reuses Chapter 54's θ_DE instead of a new symbol, because it is the same parameter: on impact the belief moves
   1 + θ_DE times as far as the rational one, and with φ_ε = 0 the two models coincide (Appendix A).
5. `DEFAULT_OVERREACTION_YEARS = 200` is an extra export. On the default seed a 40-year path, about the paper's
   sample, gives strong error slopes. Its return slopes, though, are not significant (t = −1.28 and −1.73). At
   200 years every slope has t < −2.
6. `shillerRationalPrice` uses the December price and the year's dividends, D_t = Σ_m D_m/12, as
   `annualRealReturns` reads the file. By default meanPd is the sample mean. The paper fixes α = 0.9774. On
   1982–2020 our ρ is 0.97841.

**Verified revision.** The library commit on this branch, rebased on `origin/main` at b3fffc1 (TASK-212). `npm test`
and `npm run build` above ran on that tree.

**Proposed follow-ups.** None for this library. Chapter 63 (TASK-221) can import the defaults directly.

## Default parameters

| Parameter | Default | Why |
|---|---|---|
| `meanPd` | log(0.9774/0.0226) = 3.76695 | Gives ρ = 0.9774 exactly, the paper's α (pdf p. 8) |
| `requiredReturn` r̄ | 0.0848 | The paper's r, 8.48% (pdf p. 8) |
| mean growth μ_d | 0.061941 (derived) | r̄ − log(1 + e^{−pd̄}), the growth at which the Gordon price equals meanPd, so prices sit where the identity is linearised; between the paper's 6.35% and 5.81% (pdf p. 9) |
| `phiD` φ_d (paper's μ) | 0.9 | Persistent fundamentals, inside the paper's μ ∈ [0, 1]. The library requires φ_d < 1 so that the stationary moments exist |
| `phiEpsilon` φ_ε (paper's ρ) | 0.7 | Meets ρ < μ (pdf p. 16): 0.7 < 0.9, so LTG revisions mean-revert against the lagged forecast; inside ρ ∈ [0, 1] |
| `theta` θ_DE (paper's θ) | 0.9 | Meets θ > −1 (pdf p. 16), and θ > 0 is overreaction: on impact beliefs move 1.9 times as far as the rational revision |
| `sigmaTau`, `sigmaEta` | 0.01, 0.005 | Put the distorted price's one-year volatility at 18.5%, near Table 1's 14.8%. The slopes in natural units do not depend on the scale of the shocks |
| `horizon` H | 100 | Makes the cut of eq. (3) negligible: (ρφ_d)^100 ≈ 3e−6 |
| `ltgHorizon` | 5 | Table 5 compares LTG_t with mean growth over five years |

The paper calibrates none of φ_d, φ_ε, θ or the shock sizes. These values are chosen to show the mechanism, and a
check throws if φ_ε ≥ φ_d or θ_DE ≤ −1.

## Table 5: ours beside theirs

Theirs: Table 5 of Bordalo et al. (pdf pp. 19–20), monthly 1982:12–2015:12, 397 observations, Newey–West with
60 lags; the dependent variables and LTG are standardised, and ΔLTG is in standard deviations of LTG. Ours: the
default seed and parameters, 200 simulated years, 194 annual observations, Newey–West with 5 lags (five years, as
their 60 months), in the same standardised units, with natural-unit slopes and t-statistics in brackets.

| Regression | Slope on ΔLTG_t: theirs | ours | Slope on LTG_{t−1}: theirs | ours | R²: theirs (adjusted) | ours (adjusted) |
|---|---|---|---|---|---|---|
| Forecast error, (1/5)Σ Δd_{t+s} − LTG_t | −0.8407 | −0.786 [−0.4715, t = −9.06] | −0.2157 (not significant) | −0.526 [−0.3154, t = −4.92] | 25% | 34.7% |
| Five-year return, Σ ρ^{j−1} r_{t+j} | −0.6403 | −0.400 [−4.175, t = −3.52] | −0.5252 | −0.265 [−2.767, t = −2.12] | 31% | 8.1% |

Every sign matches Table 5 and Prediction 1 (pdf p. 19). The population slopes of `impliedCoefficients` on the
defaults are −0.4645 and −0.3186 for the error, and −4.0065 and −2.7475 for the return. On 20,000-year paths the
simulated slopes stay within four Newey–West standard errors of them. At θ_DE = −0.5 the revision slopes turn
positive in both regressions (simulated 1.061 and 8.941; population 1.095 and 9.445), as Prediction 1 says for
underreaction. At θ_DE = 0 the error slopes are within three standard errors of zero. The model's return R² is lower
than theirs: every movement in the model's price comes from beliefs about dividends, and the persistent news of
eq. (9) is large next to the predictable part.

## Table 1: ours beside theirs

Standard deviation of one-year changes in the log price, decimals a year.

| Sample | Price | Rational benchmark | Source |
|---|---|---|---|
| Bordalo et al., Table 1 (theirs), 12/1982–12/2020 | 14.8% (Δp); 14.6% for their expectations index Δp̃ | 0.7% (Δp^RE) | pdf p. 10 |
| Ours, `shiller-monthly`, December 1982 to December 2020, 39 years | 15.71% | 0.28% | `shillerRationalPrice(shiller, { start: 1982 })`, ρ = 0.97841 |
| Ours, `shiller-monthly`, 1881–2020, 140 years | 18.00% | 1.51% | `shillerRationalPrice(shiller)`, meanPd = 3.27743, ρ = 0.96365 |
| Ours, model, seed 63, 200 years | 18.54% under distorted beliefs | 10.07% under rational beliefs; 2.64% under constant growth | `excessVolatility`; ratio 1.842 |

Their sample and method differ from ours. They use their own S&P 500 series and fix α = 0.9774. We take Shiller's
monthly averages each December and set ρ from the sample's mean log price–dividend ratio. Both data rows reproduce the puzzle: the ex-post rational price is at least ten times smoother than the
price. The model's rational price is ex ante rational. It moves with news about persistent growth, so it is not
Shiller's smooth benchmark. The model's distorted price is 1.84 times as volatile as the rational one, and the ratio
rises with θ_DE: 1 at θ_DE = 0, then 1.46, 1.84 and 2.42 at θ_DE = 0.5, 0.9 and 1.5 on 20,000-year paths.

The chapter's pinned values (seed 63, defaults, 200 years): log price 3.78149 in the first year and 14.85832 in the
last (log dividends start at 0).

## Notation

Rows of the new Part XVII table, each with the clash it avoids:

| Symbol | Paper's symbol | Clash avoided |
|---|---|---|
| LTG_t, ΔLTG_t | the same | Italic letters, as FR_{t,h}, so LTG never reads as a product L·T·G |
| ρ, κ (Chapter 63) | α, k (k̃ in eq. 4) | α is a pricing error and k a horizon in §3, so §3's Campbell–Shiller letters stay |
| Δd_{t+1}, μ_d | g_{t+1} (growth from its mean) | g_T is a GMM moment and g Chapter 53's vector; μ_d is the mean, as in Chapters 38 and 58 |
| φ_d | μ | μ is a mean in §3, and an AR(1) persistence is φ with the series as subscript, as φ_c in Chapter 52 |
| v_{t+1}; τ_{t+1}, η_t; σ_τ, σ_η | the same | v_{t+1} is an AR(1) shock, as in §3. τ is always dated, so it is not the option life τ (Chapter 15) or τ_0, τ_t (Chapters 50, 55). η_t is a shock, as in Chapter 38, not Chapter 58's capital ratio |
| ε_t (lunate), φ_ε | ε_t, ρ | The paper's ρ would be the Campbell–Shiller ρ, and both appear in eq. (9). The lunate ε is not §3's residual ε (varepsilon), which Chapter 63 does not use; its residuals are e |
| u_t | the same | A second equation's shock, as §3 names u_t |
| θ_DE (Chapter 63) | θ | θ is the GMM parameter vector in §3. It reuses Chapter 54's θ_DE: same impact (1 + θ_DE times the rational revision), and the same model when φ_ε = 0 |
| ω_{t+1} | the same | One time subscript, so it is not Chapter 54's weight ω_{it}(k) or the lag weights ω_j |
| r̄ (Chapter 63) | r | r_{t+1} is a realised log return in §3; r̄ is the constant required return, which equals the mean return in the model, as r̄ is a mean return in Chapters 13 and 50 |
| Ẽ_t | the same | E_t stays the rational expectation. The row is shared with Chapter 62, which no library had added yet |
| p̃_t; p^RE_t; p*_t | p̃_t; p^RE_t for Shiller's price | Shiller's ex-post price takes his own p*, so p^RE_t is the model's price under rational expectations and the two rational prices never share a symbol |
| b_1, b_2 | β_0, β_1, β_2, z_{t+s} | β is only an exposure in §3; a, b, e are the regression letters of Part XIV |
