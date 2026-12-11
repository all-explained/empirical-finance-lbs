# TASK-194 outcome: Chapter 54, Experience, expectations and overreaction

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exits 0. `npm test` gives 112 files and 1,402 tests passed, with `tests/notation.test.ts` and
  `tests/chapter54-numbers.test.ts` (10 tests) included. `npm run build` exits 0. `astro check` prints
  "Result (316 files): 0 errors, 0 warnings, 1 hint". The hint is the unused import in `src/lib/finance/news.ts`
  (issue #88), which this PR does not touch.
- [x] `npm run screenshots -- 54-experience-expectations-and-overreaction` passes in both themes at desktop and
  phone size, and I inspected the images. Evidence: four ✓ lines (dark and light, desktop and phone). I cut the
  full-page images into slices and read every slice of the dark desktop and light phone pages, and the derivation
  slices of the dark phone page. Fixed on the way:
  - Three display formulas were wider than a 375px phone, so they are split now.
  - The readout row "not significant at 5%" wrapped at 360px. The row is now "Reading at 5%" with the value
    "not significant".
  - The playground's cohort view opened on the 1932 cohort, so it now opens on the 25-year-old of the hook.
- [x] `npm run clickthrough -- 54-experience-expectations-and-overreaction` passes and reports every widget of the
  chapter. Evidence: exit 0, with four ✓ lines, one for each widget copy at 1280px and 360px.
  - `ExperienceWeights`: 8 actions, covering both "View" options, the "Shape λMN" slider and the "Year" slider.
  - `ForecastErrorRegression`: 6 actions, covering both "Forecasts" options, both "Rate" options and both "Level"
    options.

  The click-through skips controls that an earlier click unmounts (issue #166). Those are the "Age" slider, the
  $\theta_{\text{DE}}$ and signal-noise sliders, and "New seed". A separate Playwright script drove them at 1280px
  and 360px and checked each readout change:
  - age 25 gives the 1957 cohort, 0.43%, and a 9.77% weight;
  - the cohort picker moves one year with ArrowLeft and follows the pointer;
  - θ = 0 with "Individual" gives 0.265, p 0.027;
  - noise 0.50 gives a model slope of −0.230;
  - "New seed" gives seed 3.

  It found no console errors, no horizontal overflow, no `.katex-display` wider than its box (with `<details>`
  open) and no wrapped readout cell.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints Hook (line 22),
  Intuition (37), Formalisation (66), Playground (315), Check yourself (338) and Recap & next up (364).
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command prints "no hex colours".
  `expectationsSurveySample.ts` has none either. The colours are:
  - `var(--c-prob)` for the weights, a distribution over lags;
  - `var(--c-return)` for experienced returns;
  - `var(--c-data)` for forecast dots and `var(--c-model)` for the fitted line;
  - `var(--text-muted)` and `var(--axis)` for the dashed equal-weight curve and the guides.

  Dashes and the readout legend tell the curves apart, so colour is never the only cue.
- [x] `ExperienceWeights`, `ForecastErrorRegression` and the prose numbers use seeded simulations and the committed
  `shiller-monthly`, `fred-treasury-monthly` and `spf-rates-quarterly` through one hook. Evidence: both widgets call
  `useExpectationsSurvey` in the new `src/components/plots/expectationsSurveySample.ts`. It is built on
  `useSeriesData` and `useLoaded(loadSpfRates)`. It runs `annualRealReturns` and the four `cgRegression` fits once
  per page and keeps the result at module level, so the two islands share it. `useValuation` returns only log
  ratios, not annual real returns, so it is not reused. The seeded panels come from `diagnosticForecasters`, which
  draws from `normalRng`. `tests/chapter54-numbers.test.ts` calls the same `expectationsSurvey` and `simulatedCg`.
- [x] "Recap & next up" holds the Part XIV bridge and names chapter 55 by title only. Evidence: "Part XIV in three
  lines" names Chapter 50 (linked), Chapters 51–53 (by title) and this chapter. The last line reads "Part XV turns to
  the people who manage other people's money, starting with *Mutual funds in equilibrium*", with no link and no
  number.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: see the
  sections "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: `awk 'NR>8' src/content/chapters/54-experience-expectations-and-overreaction.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2973. As in earlier outcomes, this leaves out the frontmatter, the imports and the display math.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, which DEC-002 accepts.

## Summary

### What

`src/content/chapters/54-experience-expectations-and-overreaction.mdx` closes Part XIV.
- **Hook:** the experienced real returns of the cohorts aged 25 and 75 in 1982 and in 2000, on Shiller's data.
- **Intuition:** the weights by lag and the forecast-error scatter of a seeded panel.
- **Formalisation:**
  - Malmendier & Nagel's weights and what $\lambda_{\text{MN}}$ does.
  - Adam & Nagel's survey evidence, marked as theirs.
  - The error-on-revision regression, with why a rational forecast gives $b = 0$ and why the sign separates over-
    from under-reaction.
  - Our SPF slopes next to Bordalo et al.'s Table 3.
  - Diagnostic expectations: the Kalman filter with the factor $1 + \theta_{\text{DE}}$, the full derivation of
    the individual slope (eq. 11), the rational consensus slope $(1 - \mathcal{K})/\mathcal{K}$ derived step by
    step, and the diagnostic consensus slope in a `<details>` block.
- **Playground:** the cohort view and the SPF view.
- **Check yourself:** three quizzes.
- **Recap & next up:** with the Part XIV bridge.

The widgets, both in `src/components/plots/`, compute only through the library:
- `ExperienceWeights.tsx` has two views:
  - "Weights by lag" draws $\omega_{it}(k)$ for a chosen $\lambda_{\text{MN}}$ (slider from −0.5 to 3, step 0.002,
    so 1.466 lies on the grid) and age (20 to 80).
  - "Cohorts in one year" draws the experienced return of every cohort aged 20 to 80 in a chosen year (1960 to 2023).
    A pointer or the arrow keys pick the cohort.

  The readout names $\lambda_{\text{MN}}$, the cohort, its age, its experienced return, its return with equal
  weights and the weight on the latest year.
- `ForecastErrorRegression.tsx` draws errors against revisions with the OLS line.
  - Controls: "Seeded forecasters" (sliders for $\theta_{\text{DE}}$ and $\sigma_\varepsilon/\sigma_u$, a "New seed"
    button) or "SPF data" (3-month or 10-year rate), and "Consensus" or "Individual".
  - The readout shows one quantity per row: the slope, its standard error, the p-value, the observation count, and
    the model slope and seed for simulations.
  - The "Reading at 5%" row says over-reaction or under-reaction only when $p < 0.05$, and "not significant"
    otherwise.

### How

- `expectationsSurveySample.ts` holds the one hook and the seeded panel. `SIM` is 133 quarters (the 3-month SPF
  sample) and 25 forecasters (3,407/133 ≈ 26). The state uses the 10-year preset's $\phi$ and $\sigma_u$.
- `simulatedCg` fits the panel with the error types `cgRegression` uses on the SPF: Newey–West for the consensus
  and two-way clusters for the pooled individuals. It reports `cgCoefficients` for the same finite panel as the
  model slope.
- The default seed is 2, because its slopes (1.164 and −0.239) sit near the model's (1.001 and −0.329). The chapter
  says that one panel is noisy.
- `<details>` is the plain element (issue #83). Nothing animates, so `useTweened` and issue #120 do not arise.

### Library fix, outside this PR

`npm test` failed on `main` at `3bacbc0`: PR #192 restored the 1987–1993 rows of `fred-treasury-monthly`. That left
11 tests of `src/lib/finance/expectations.test.ts` stale, along with `diagnosticPresets`. I filed issue #193 and
asked the coordinator. On their instruction the fix went into its own PR, #196, which was merged as `af88400`. It
refit the presets ($\phi$ and $\sigma_u$: 3-month 0.9455 and 0.5786, 10-year 0.9670 and 0.3818), repinned the CG
tests and dropped the gap wording. This branch builds on it. The chapter PR changes no library file.

### Deviations and mismatches with the curriculum

- **Weights.** The curriculum's Key math writes $w_t(k) \propto (t - k)^\lambda$. Malmendier & Nagel weight by age,
  $((\text{age}_{it} - k)/\text{age}_{it})^\lambda$. The chapter uses their form, $\omega_{it}(k) \propto
  (\text{age}_{it} - k)^{\lambda_{\text{MN}}}$, and says that the $1/\text{age}^\lambda$ factor cancels. With $t$ a
  calendar date, the curriculum's form is nearly flat.
- **Symbols.** The curriculum's symbols are replaced by those of §3 (Part XIV table). No new symbol was needed:
  - $\lambda \to \lambda_{\text{MN}}$; $w_t(k) \to \omega_{it}(k)$, with $\text{age}_{it}$;
  - $x_{t+h}$ and $F_tx_{t+h} \to y_{t+h}$ and $\hat y_{t+h\mid t}$;
  - $F_tx_{t+h} - F_{t-1}x_{t+h} \to \mathit{FR}_{t,h}$;
  - $e \to e_{t,t+h}$; the pooled $a^p$ and $b^p$;
  - Bordalo et al.'s $\theta \to \theta_{\text{DE}}$, $\rho \to \phi$, $s^i_t \to \tilde y^i_t$,
    $\Sigma \to \bar V$ and $K \to \mathcal{K}$.

  The derivation calls $\tilde y^i_t - \hat y^i_{t\mid t-1}$ the "surprise" in words and writes it out, so no
  symbol is added. The details block names no constant for the denominator. ($D$ would read as a dividend and $g$
  as a GMM moment.)
- **Readings.** The curriculum cites Adam & Nagel (2022). The chapter cites the 2023 Handbook chapter, as the spec
  asks, with pdf pages of NBER w29977.
- **Data.** The curriculum lists `shiller-monthly`, `spf-rates-quarterly` and simulations. The chapter also uses
  `fred-treasury-monthly` for the actual rates, as the spec says.
- **Widget.** The curriculum asks for `ForecastErrorRegression` "on seeded forecasters". The spec adds the SPF view,
  which is built.
- **Michigan survey.** Adam & Nagel's pages that I read mention no Michigan survey (searched pdf pp. 1–44), so the
  chapter does not describe it. Gallup/UBS appears only through their report (pdf pp. 17–19).
- **Seeded regressions.** These call `ols` (`src/lib/stats/ols.ts`) and the normal `cdf`, because
  `expectations.ts` has no regression on simulated paths. `SIM_LAGS = 4` is fixed. The test checks that it equals
  `cgRegression`'s rule for 133 quarters, and a code comment names the limit.
- **Cross-chapter links.** Chapters 3, 4 and 50 are merged and linked. Chapters 51–53 are not merged at the time of
  writing (no open PRs), so the bridge names them by title without links. The bridge describes their topics, not
  results.

### Finding worth a follow-up

In the seeded panel of rational forecasters, the pooled slope's two-way clustered test is badly oversized. It
rejects $b^p = 0$ at 5% in 31 of 80 panels of 133 quarters. In side checks on 40 panels per cell, the rejection
rate stays near 40% at 400 and 1,000 quarters. One-way clustering on 8- or 16-quarter blocks lowers it, to 16% at
400 quarters.

My reading is that clustering by forecaster and by quarter misses the covariance between different forecasters'
errors in neighbouring quarters, which overlap at $h = 3$. The chapter states this in the playground and says to
treat a pooled p-value as too small. Bordalo et al. use the same two-way clustering (pdf p. 15), so the point may
bear on their individual-level p-values too. I did not test that claim, and the chapter does not make it.

A library option for Driscoll–Kraay or block-clustered errors in `cgRegression` would let a later task compare.

### Voice review (one line of the chapter per rule of `docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The weights widget and the forecast scatter come in Intuition, before $\omega_{it}(k)$ and the regression are written down: "The widget opens on a 50-year-old at their estimate, $\lambda_{\text{MN}} = 1.466$." |
| Data before theory | The hook opens on Shiller's data: "the 25-year-old has *experienced* a real return of 0.43% a year: the 1970s were most of their adult life." |
| One idea per section | Formalisation has one subsection per idea: experience weights, surveys, the regression, the SPF, diagnostic expectations. |
| Start with a question the reader has | "If everyone sees the same prices, why would people of different ages expect different returns, and does anyone's forecast react to news the way a rational forecast should?" |
| Write to one reader, as "you" | "A rational forecast already uses everything you know, so its later error should not depend on how you just revised it." |
| Give the honest version | "The model gets the ordering of the data, not the sizes: the data's consensus slope is −0.010." |
| Say what the evidence can and cannot show | "For the 10-year rate the consensus slope is zero and the individual slope is negative, but not significant at 5%." |
| Don't skip steps | The individual slope $b^p$ is derived from the forecast, revision and error, and the rational consensus slope from $\mathit{FR}_{t,h} = \phi^h\mathcal{K}(y_t - \hat y_{t\mid t-1})$. The consensus slope's full form, which the paper proves in its appendix, is in a `<details>` block. |
| Graduate rigour comes gradually | Part XIV is ●●–●●●. The chapter uses conditional expectations, the steady-state Kalman filter and covariance algebra, and gives the plain reading next to each: "Each forecaster rightly discounts a noisy signal, but the average signal is not noisy, so the consensus moves too little." |
| Papers in our own words | Malmendier & Nagel's eq. (1) (pdf p. 13), Bordalo et al.'s eqs. (1), (2), (8), (10) and (11) and Table 3, and Adam & Nagel's survey review (pdf pp. 17–19) are retold in our words and cited by page. No text, figure or table is copied. Their numbers are marked "theirs". |

### Numbers in the prose

All tests are in `tests/chapter54-numbers.test.ts` ("chapter 54 prose numbers"). The papers' numbers (λ = 1.466 with
s.e. 0.303, Table 3, Table 8's θ and σ_ε/σ_u) are theirs and marked so. Only the ones that the library takes as
inputs are checked.

| Number in the prose | Where | Test |
|---|---|---|
| 0.43%, 5.96% (1982, born 1957 and 1907); 15.46%, 10.07% (2000, born 1975 and 1925) | Hook, Recap | hook and recap: experienced returns… |
| 7.77% a year, 1881 to 2022; 142 annual returns | Hook, Formalisation | hook and recap: experienced returns… |
| λ = 1.466 (the default) | Intuition, Formalisation | hook and recap (`MN_LAMBDA`) |
| 4.91% latest year, 42.7% last ten years (age 50) | Intuition, Formalisation | the weights at 50, 25 and 75 |
| 9.77% (age 25), 3.28% (age 75), 2.04% (λ = 0), 7.84% (λ = 3) | Intuition, Formalisation | the weights at 50, 25 and 75 |
| 19.5% for the first 25 years of life (age 50) | Formalisation | the weights at 50, 25 and 75 |
| 1975, 6.22 points (widest gap, ages 25 and 75) | Formalisation | the widest gap… is in 1975 |
| 25 forecasters, 133 quarters, seed 2 | Intuition, widget | the seeded panel |
| 1.164 consensus, −0.239 individual (seed 2) | Intuition | the seeded panel |
| 4 Newey–West lags for 133 quarters | Formalisation | the SPF table; the seeded panel (`SIM_LAGS`) |
| Table: 0.711 (0.173, 0.000), 133; 0.244 (0.094, 0.009), 3,407; −0.010 (0.190, 0.959), 91; −0.183 (0.098, 0.062), 2,624 | Formalisation | the SPF table on Bordalo et al.'s window |
| 0.896 (0.199), 0.385 (0.099), 0.175 (0.145), −0.080 (0.083), to 2025:Q4 | Formalisation | the SPF slopes on every survey quarter |
| θ = 0.59, σ_ε/σ_u = 2.91, φ = 0.967, σ_u = 0.3818 | Formalisation, widget caption | the model at the presets |
| 𝒦 = 0.271, σ_ε²/V̄ = 2.694 | Formalisation | the model at the presets |
| 1.587 (many forecasters), 1.001 (25), −0.329 | Formalisation | the model at the presets |
| θ = 0.18 and −0.149 (3-month, AR(1)); +0.244 (data) | Formalisation | the model at the presets; the SPF table |
| b = (1 − 𝒦)/𝒦 for a rational consensus; 3 at 𝒦 = 0.25 | Formalisation, quiz 3 | a rational consensus has b = (1 − 𝒦)/𝒦 |
| 0.43% and 4.16% (1957 cohort in 1982, λ = 1.466 and 0) | Playground | hook and recap; the 1957 cohort with equal weights |
| 0.265, p = 0.027 (θ = 0, seed 2, individual) | Playground | the seeded panel |
| 31 of 80 rational panels reject at 5% | Playground | rational panels reject a zero pooled slope too often |
| −0.230 (θ = 0.59, noise 0.50, model consensus) | Playground | the seeded panel |

### Where the jobs ran

Everything ran on the MacBook: `npm ci`, `npm test`, `npm run build`, the screenshots, the click-through, the
Playwright script and the small probes of library output (seconds each). Nothing reads CRSP, option or tick data,
and nothing went to the cluster or the CEMFI PC.

### Verified revision

The Verify commands pass on `7106465` (the chapter commit, on top of `af88400`). This file is committed after it
and changes no code.

### Proposed follow-ups

- Once Chapters 51–53 merge, link them in this chapter's Part XIV bridge.
- Add Driscoll–Kraay or block-clustered errors to `cgRegression` and report how the individual-level p-values
  change (see "Finding worth a follow-up").
- Issue #166: teach the click-through to drive controls that appear after an earlier click, such as the
  seeded-forecaster sliders here.
