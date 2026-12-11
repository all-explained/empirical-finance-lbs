# TASK-195 outcome: Part XIV read-through

## Acceptance

Verified revision: `2cfb108` (`origin/main`, with chapters 50 to 54 merged). The branch holds only this file on top
of it. Every check ran on the MacBook: nothing reads CRSP, option or tick data, and the widgets read committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0. `npm test` exit 0: `Test Files  119 passed (119)`, `Tests  1516 passed (1516)`.
  `npm run build` exit 0: `0 errors`, `0 warnings`, `1 hint`, `55 page(s) built`. The hint is the unused `Matrix`
  import in `src/lib/finance/news.ts`, already reported as #88.
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 50, 51, 52, 53, 54 and 13.
  Evidence: all twelve commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report: chapter 50, `17 actions at 1280px, 17 actions at 360px` for each BayesUpdater and `11`
  for each KalmanTracker; chapter 51, `11` (ParameterUncertainty) and `4` (OOSRace `bayes`); chapter 52, `12`
  (BeliefRevision); chapter 53, `9` (BigDataLearner); chapter 54, `8` and `6` for each copy of ExperienceWeights and
  ForecastErrorRegression; chapter 13, `21` for each OOSRace. Every count is the same at both widths.
- [x] The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a
  `## Sign-off` section.
  Evidence: sections 1 to 4, the table in section 4, and `## Sign-off` below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: before the commit it printed nothing (exit 0); after it, `goals/course-site/tasks/TASK-195.outcome.md`.

### What I looked at

- All five chapters line by line, the Part XIV rows of `docs/STYLE_GUIDE.md` §3, the Part XIV entries of
  `docs/CURRICULUM.md`, and the code: `src/lib/stats/bayes.ts`, `bayesPortfolio.ts`, `consumptionLearning.ts`,
  `bigDataLearning.ts`, `expectations.ts`, the hooks behind the eight widgets, and the diff of `OOSRace.tsx` and
  `oosSample.ts` in #200.
- The built pages at 1280px and 360px in both themes, through a Playwright script in `/tmp` that served `dist/` with
  the repo's own `withPreview` and captured each of the twelve Part XIV widget copies in all four combinations (48
  captures). I opened twelve: BayesUpdater (light desktop), KalmanTracker path (dark phone) and weights (light
  desktop), ParameterUncertainty (light desktop, light phone, dark desktop), OOSRace `bayes` (light desktop),
  BeliefRevision (dark phone), BigDataLearner (light desktop, dark phone), ForecastErrorRegression seeded (dark
  desktop) and SPF (light desktop), ExperienceWeights cohorts (light phone). In element captures the sticky site
  header covers the top of the widget; that is the capture, not the page. The first dark-desktop capture of
  ParameterUncertainty caught the plot mid-resize; a retake after 8 seconds is clean.
- The same script drove the states the "Try this" paragraphs and tables name and read the readouts. All match the
  prose: chapter 50, weight 50.0% at month 324, 35.1% at month 600, Prior A 8.1% (4.7% to 11.6%, weight 8.6%), Prior
  B 7.2% (4.3% to 10.1%, 35.0%), half-lives 347 and 7 months, gain 0.0951, AR(1) gain 0.0024 and half-life 31;
  chapter 51, 0.57 and 0.61 at 1,200 months, 0.64 and 1.31 under mean–variance at 120 months, $\mathit{CE}$ 3.41%,
  1.71% and 5.09% over 1930–2025; chapter 52, +0.0% with fixed parameters, +29.8% at 2009-Q1, −7.4% at 2025-Q4;
  chapter 53, 29.88% and −21.31% out of sample at 4× and 0.25×, and 1.72%, 0.52%, 0.65% on 25 portfolios; chapter 54,
  4.91%, 9.77%, 2.04% and 7.84% weights, 0.43%, 4.16% and 15.46% experienced returns, slopes −0.239, 0.265
  ($p = 0.027$) and a model slope of −0.230. `npm run clickthrough` moved every other control at both widths. The
  numbers tests of chapters 50 to 54 pin the rest of the prose values and pass.

## 1. Voice at the ●●–●●● level

The Part works for a reader who starts from zero, if they have read Chapters 2 and 13, and for Chapter 52, Chapter
38. Each chapter opens with a number and a question: a premium of 8.3% a year with a standard error of 1.8%; a weight
of 0.96 that falls to 0.75 once you admit you do not know the mean; beliefs in 1952 trained on the Depression; an
in-sample fit of 1.72% that falls to 0.52% out of sample; a 25-year-old who experienced 0.43% a year in 1982. The
Intuition sections give the picture before the algebra: two curves and a compromise, averaged bell curves, beliefs
that move each quarter, too many coefficients to learn, weights on the years you lived through. Chapter 50 derives
Bayes' rule by completing the square in numbered displays, Chapter 51 puts the inverse-gamma algebra in a
`<details>` block, and Chapters 52 to 54 do the same for the revision, the priced-learning premium, the ridge and the
consensus slope. New terms are bold at first use. Every paper number is marked as theirs, with the paper's page.
The level suits the dots: Chapters 50, 51 and 54 (●●) use matrix algebra and time series; Chapters 52 and 53 (●●●)
use full graduate notation and give a plain reading next to each result.

Places that slow a beginner, none of which needs a rewrite:

- Chapter 52 names its dataset in plain text, "growth in fred-cay-quarterly averaged" (line 26), and Chapter 53 does
  the same, "of ff25-size-bm-monthly" (line 24). Chapter 50 writes `ff3-monthly` in code format. An ID in plain text
  reads like a typo (change 5).
- Chapter 52 calls its investor "she" once (line 99, "which she sees"); everywhere else the Part says "you" or "the
  investor" (change 5).
- Chapter 51 cites its paper with an aside, "(we cite their working paper by pdf page: pdf p. 17)" (lines 221–222),
  where Chapters 50 and 52 write "(working paper, pdf p. N)" (change 3).
- Chapter 50 says of Johannes, Korteweg & Polson's training sample, 1927–1929, "Do the same here", then trains on 42
  months from July 1926 (lines 214–218). Chapter 51 trains on the 36 months of 1927–1929. A reader who reads both
  sees two lengths for "the same" sample (change 2).

Chapters 52 and 53 send the reader back to the Intuition widget for the Playground ("Go back to the widget") instead
of placing a second copy. Chapters 38, 46 and 48 do the same, so I leave it.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `BayesUpdater` simulated (50) | seeded returns with mean 0.5% and volatility 4.5% a month; the learner knows $\sigma$; prior, likelihood and posterior | Yes. Play moves the posterior from the prior toward the likelihood; the weight crosses 50.0% at month 324, the $\sigma^2/\tau_0^2$ the readout prints. Raising $\tau_0$ to 12% drops the prior's worth to 20 months. |
| `BayesUpdater` market (50) | `ff3-monthly` Mkt-RF, $\sigma$ set to the sample's 5.30% | Yes. Setting Prior A or B reproduces each row of the table, rounded to one decimal. |
| `KalmanTracker` path and weights (50) | a random-walk or AR(1) hidden mean, the filter's estimate with a band, and the weights $\mathcal{K}((1 - \mathcal{K})\phi)^j$ | Yes. The signal-to-noise slider moves the half-life from 347 to 7 months, and the AR(1) preset shows the smaller gain the second "Try this" asks about. |
| `ParameterUncertainty` (51) | weight with and without estimation risk against the horizon, power or mean–variance | Yes. The solid line falls with the horizon while the dashed one stays flat; mean–variance at 120 months halves the weight, the $k/T$ result. |
| `OOSRace` `bayes` (51) | the Bayesian and plug-in dp investors and the investor without a predictor, CE yields and Sharpe ratios | Yes. The two dp lines lie on top of each other, which is the point (same forecasts); the weights view shows them part only in the early 1930s. |
| `BeliefRevision` (52) | an AR(1) learner of quarterly growth, 90% bands, and the summed realised-minus-expected return of a levered claim | Yes. "Fixed parameters" ends at 0.0%, the seeded economy at +65.9%, and "Our data" shows the 2020 collapse the second "Try this" names. |
| `BigDataLearner` (53) | in-sample, adjusted and out-of-sample $R^2$ against $J$, with prior tightness; 25 portfolios | Yes. The gap widens with $J$ at the correct prior; a wrong prior makes the out-of-sample curve move off zero. |
| `ExperienceWeights` weights and cohorts (54) | weights $\propto (\text{age} - k)^{\lambda_{\text{MN}}}$ against equal weights; experienced returns by cohort in one year | Yes. The age and $\lambda_{\text{MN}}$ sliders give the weights the prose quotes, and the cohort view tilts the other way in 2000. |
| `ForecastErrorRegression` seeded and SPF (54) | the CG regression for a seeded diagnostic panel and for SPF forecasts, consensus or individual | Yes. One seeded panel gives a consensus slope of 1.164 and an individual slope of −0.239; the SPF view reproduces the table. |

**Readout rows whose label does not name what they count.**

- `BeliefRevision` (52): "Quarter" reads "227 of 227" on the seeded economy, a zero-based index, while the caption
  and the prose say 228 quarters. "Latest revision" does not say it is the revision of expected growth, in
  percentage points a quarter, and "Realised − expected" does not say it is the claim's log return, summed from the
  first quarter (change 6). The caption explains both, but the rows alone do not.
- `ParameterUncertainty` (51): "Weight with risk" means with estimation risk, as the legend says, and "Variance a
  month" is the predictive variance per month over the plug-in one (change 4).

Every other readout row names its quantity and unit.

## 3. Reuse without forking, and one notation

**Libraries.** The posterior, the t distribution and the Kalman filter live in `src/lib/stats/bayes.ts`, and the four
Part libraries import them: `bayesPortfolio.ts` (`conjugateRegression`, `sequentialConjugateRegression`,
`predictiveDistribution`, `coefficientMarginal`, `trainingPrior`), `consumptionLearning.ts`
(`sequentialConjugateRegression`, `trainingPrior`), `bigDataLearning.ts` (`normalRegressionPosterior`) and
`expectations.ts` (`kalmanLocalLevel`, `steadyStateVariance`). No library has its own filter or its own conjugate
update. Three small restatements remain:

- `consumptionLearning.ts`, `conjugateStep` (lines 108–132), writes out the coefficient marginal ($\nu = 2\cdot$shape,
  $s^2 = $ scale/shape) and $\mathbb{E}[\sigma_\varepsilon^2] = $ scale/(shape − 1) by hand. They are exactly
  `coefficientMarginal` and `varianceMarginal().mean` of `bayes.ts` (change 7).
- `expectations.ts`, lines 309 and 372, writes the steady-state gain $\bar V/(\bar V + \sigma_\varepsilon^2)$ by hand
  instead of calling `steadyStateGain` (change 7).
- `bayesPortfolio.ts`, `regressionBelief` (lines 135–142), also maps shape and scale to $\nu$ and $s$, but it keeps
  $x'V_Tx$ apart from $s^2$ so that the horizon can scale them separately, which `predictiveDistribution` cannot. I
  leave it. The gain $\tau_t^2/(\tau_t^2 + \sigma_c^2)$ inside `pricedLearningPremium` (line 672) is part of one
  closed-form premium; I leave it too.

**Hooks.** One hook per dataset, all on the shared `useSeriesData`. BayesUpdater reuses `useMarketExcess`
(`ff3-monthly`, Chapter 2); ParameterUncertainty and the `bayes` OOSRace reuse `useMonthlyMarket` and
`useBayesianInvestors` in `oosSample.ts`, which #200 moved onto the shared `goyal-welch-monthly` loading;
BeliefRevision reuses `useConsumptionData` (Chapter 36); BigDataLearner adds `usePortfolioPanels`
(`ff25-size-bm-monthly`, through `ff25Returns` of `pca.ts`); and Chapter 54's two widgets share
`useExpectationsSurvey` (`shiller-monthly`, `fred-treasury-monthly`, `spf-rates-quarterly`), computed once per page.
No hook loads a file by hand.

**The `bayes` preset of `OOSRace` leaves Chapter 13 as it was.** #200 moved the old component body into
`PredictorRace` unchanged and dispatches on `preset`; the only line it removed from that body is the inline
`goyal-welch` loading, now the shared hook. Screenshots and click-through of Chapter 13 pass with 21 actions at both
widths.

**Symbols used two ways.** I checked $\mathcal{K}_t$, $\tau$, $\theta$, $\lambda$, $\rho$, $\psi$, $J$, $X$, $g$, $w$,
$F_t$, $\Sigma$, and the letters the chapters add ($V$, $s$, $y$, $e$, $h$, $k$, $b$).

- Consistent and covered by §3: the gain is always $\mathcal{K}$; $\tau$ always carries $0$, $T$ or $t$; $\theta$
  always carries EZ, $g$ or DE; $\lambda$ is $\lambda_\varepsilon$ (52), the premia $\lambda$ (53) or
  $\lambda_{\text{MN}}$ (54), and Chapter 52 renames JLM's leverage $\lambda$ to $\beta_{d,c}$; $\rho$ appears only as
  $\rho_c$, $\rho_m$; $\psi$ is the EIS in Chapter 52 and $J/N$ in Chapter 53, which says so (line 83); $J$ counts
  predictors and Chapter 53 says it is not Part VI's statistic (line 82); $X$ is the monthly regressor matrix in
  Chapter 51 and the characteristics in Chapter 53, both in §3; $w$ is the stock weight and $\omega_{it}(k)$ the
  experience weight; the revision is the italic $\mathit{FR}$, never $F_t$; $\Sigma$ is only Chapter 30's covariance.
- **$g$ (change 3).** Chapter 51 (lines 227–233) writes $g = e^{r^e_{t \to t+k}} - 1$ for the simple excess return in
  the power-utility first-order condition. Chapter 53 uses $g$ for the $J$-vector of cash-flow loadings, and Part VI
  for the GMM moments. Chapter 51's $g$ has no §3 row; the §3 row of $W_{t+k}$ writes $e^{r^e_{t \to t+k}} - 1$ in
  full.
- **$s$.** Chapter 52 writes the regime $s_t$ (line 73) and the inverse-gamma scale $s_t^2$ (lines 106, 122) in the
  same chapter. §3 says $s^2$ is always squared and subscripted for exactly this reason, and the chapter defines both
  where they appear. I leave it.
- **$h$ (change 8).** Chapter 53's $h_{t+1}$ are slopes; Chapter 54's $h$ is the forecast horizon in quarters
  (Chapter 51 writes the horizon $k$, and Chapter 54 cannot, since $k$ is its experience lag). The Part XV row of
  $\mathit{bw}$ already calls $h$ "the forecast horizon of Chapter 54", but no Part XIV row defines it, and the
  $h_{t+1}$ row does not set it apart.

**Data lines.** `docs/CURRICULUM.md` lists Chapter 54's data as `shiller-monthly`, `spf-rates-quarterly`; the chapter
also loads `fred-treasury-monthly` for the realised rates (change 8). Chapter 52's entry names
`fred-consumption-quarterly`, while the chapter uses `fred-cay-quarterly`, `fred-consumption-annual` and
`goyal-welch-monthly`; open issue #112 already covers that series for ten chapters, so I do not list it again.
`src/data/curriculum.ts` matches the titles of Chapters 50 to 55.

## 4. One voice, from Part XIII to Part XV

Part XIV reads in one voice: the same opening move ("So here is the question" in four of the five Hooks), the same
"Try this" style, three quizzes each, a "The symbols" note in the two chapters that rename most of a paper's
letters (52 and 53), and the same habit of quoting the paper's page and marking its numbers as theirs. The chapters build on each other as the curriculum
intends. Chapter 50's normal–normal update and Kalman gain return in Chapter 51 (the conjugate regression), Chapter 52
(the AR(1) learner, and the gain $\mathcal{K}_t$ of priced learning), Chapter 53 (the ridge as a posterior mean,
derived from Chapter 51's $\boldsymbol b_T$) and Chapter 54 (the steady-state filter that diagnostic expectations
distort). The bridge from Part XIII holds: Chapter 49 ends on "what investors learn from the data they watch", and
Chapter 50 opens on that question. The bridge to Part XV holds too: Chapter 54 names *Mutual funds in equilibrium*,
Chapter 55's title in `src/data/curriculum.ts`, and the Part XV rows of §3 already build Chapter 55's learning about
skill on Chapter 50's update.

**Every sentence about another chapter.** Checked against the merged site and true: Chapter 2 shows the volatility is
easy to estimate and the mean is not ("Why the volatility is easy"); Chapter 3 has OLS and its standard error;
Chapter 4 has overlapping returns and Newey–West; Chapter 5 has the AR(1); Chapter 7 warns that sample means are
noisy; Chapter 9 has the dividend-yield regression and sits in Part II; Chapter 13 has the expanding-window
historical mean, $R^2_{OS}$ as a ratio of squared forecast errors, the real-time race and the weight
$w_t = \hat r^e_{t+1}/(\gamma\hat\sigma^2_t)$ on the log excess return; Chapter 29 is multiple testing; Chapter 30 has
the prior $\mu \sim N(0, c\Sigma^2)$, the ridge $\hat b = (\Sigma + \nu_2I)^{-1}\bar\mu$ and cross-validation; Chapter
35 has the equity premium puzzle; Chapter 36 has time averaging toward 1/4; Chapter 37 has the log surplus ratio
$s_t$; Chapter 38 has $\Signal{x_t}$, $\kappa_c$, $\rho_c$ and $A_1 = (1 - 1/\psi)/(1 - \rho_c\phi_x)$; Part VI has the
$J$ statistic.

**Plain-text chapter names that should now be links.** Every chapter named below is merged.

| Place | Names | Merged? |
|---|---|---|
| Chapter 49, "Next up" (`49-…mdx:385–386`) | *Bayes updating and priors* | yes (50) |
| Chapter 50, "Next up" (`50-…mdx:402`) | *Learning and portfolio choice* | yes (51) |
| Chapter 51, "Next up" (`51-…mdx:424`) | "Chapter 52, *Learning about consumption dynamics*" | yes (52) |
| Chapter 52, "Next up" (`52-…mdx:352`) | *Learning in high dimensions* | yes (53) |
| Chapter 54, "Part XIV in three lines" (`54-…mdx:382–383`) | "Chapters 51–53, *Learning and portfolio choice*, *Learning about consumption dynamics* and *Learning in high dimensions*" | yes (51–53) |
| Chapter 54, "Next up" (`54-…mdx:388–389`) | *Mutual funds in equilibrium* | no (55 not merged); stays a title |

Chapter 53's "Next up" already links Chapter 54, and Chapter 54's three-line summary links Chapter 50. No other
chapter names Chapters 50 to 54.

**Sentences that send the reader to "the curriculum" or "the style guide".** One: Chapter 52, "The symbols" note
(line 295), "The curriculum writes $\Delta c_{t+1} = \mu_{s_{t+1}} + \sigma\varepsilon_{t+1}$." A reader of the site
cannot see the curriculum; JLM write these symbols too (§3, row $\mu_{c,s}$), so the sentence can name them instead
(change 5). No Part XIV chapter or widget mentions the style guide.

## Sign-off

Part XIV does not yet read well in eight small places. Each is one task; none changes a number.

1. **Link the Part XIV chain.** In `src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx`
   ("Next up", lines 385–386), `50-bayes-updating-and-priors.mdx` (line 402), `51-learning-and-portfolio-choice.mdx`
   (line 424) and `52-learning-about-consumption-dynamics.mdx` (line 352), make each title a link in the course's
   form, `[Chapter 51](/empirical-finance-lbs/chapters/51-learning-and-portfolio-choice/), *Learning and portfolio
   choice*`. In `54-experience-expectations-and-overreaction.mdx` ("Part XIV in three lines", lines 382–383), link
   Chapters 51, 52 and 53 the same way, as line 380 does for Chapter 50.
2. **Chapter 50: name the training sample's length.** In `50-bayes-updating-and-priors.mdx`, lines 214–218 say "Do
   the same here" after Johannes, Korteweg & Polson's 1927–1929, then train on 42 months from July 1926. Say that
   `ff3-monthly` starts in July 1926, so our training sample also holds the last six months of 1926, and that
   Chapter 51's `goyal-welch-monthly` sample uses the 36 months of 1927–1929.
3. **Chapter 51: drop the letter $g$ and the citation aside.** In `51-learning-and-portfolio-choice.mdx`: (a) in
   lines 227–233, write the simple excess return as $e^{\Ret{r^e_{t \to t+k}}} - 1$ in $W_{t+k}$ and in the
   first-order condition, as the §3 row of $W_{t+k}$ does, since $g$ is Chapter 53's loading vector and Part VI's
   moments; (b) at lines 221–222, replace "(we cite their working paper by pdf page: pdf p. 17)" with "(working
   paper, pdf p. 17)", as Chapters 50 and 52 cite.
4. **ParameterUncertainty readout labels.** In `src/components/plots/ParameterUncertainty.tsx` (Chapter 51), rename
   "Weight with risk" to "Weight with estimation risk" and "Variance a month" to "Predictive variance a month". Check
   both at 360px.
5. **Chapters 52 and 53: three wordings.** (a) In `52-learning-about-consumption-dynamics.mdx`, "The symbols" note
   (line 295), replace "The curriculum writes $\Delta c_{t+1} = \mu_{s_{t+1}} + \sigma\varepsilon_{t+1}$" with "JLM
   write $\mu_{s_{t+1}}$ and $\sigma_{s_{t+1}}$"; (b) write the dataset IDs in code format, `fred-cay-quarterly` in
   `52-…mdx` line 26 and `ff25-size-bm-monthly` in `53-learning-in-high-dimensions.mdx` line 24, as Chapter 50
   writes `ff3-monthly`; (c) in `52-…mdx` line 99, replace "which she sees" with "which the investor sees".
6. **BeliefRevision readout.** In `src/components/plots/BeliefRevision.tsx` (Chapter 52): (a) on the seeded economy
   show the quarter counted from one, "228 of 228" at the end (line 97 prints the zero-based index, "227 of 227",
   against the caption's 228 quarters); (b) rename "Latest revision" to name its quantity, for example "Revision of
   expected growth, pts"; (c) rename "Realised − expected" to "Realised − expected return, summed". Check the
   readout at 360px.
7. **Use `bayes.ts` for the two restated formulas.** In `src/lib/finance/consumptionLearning.ts`, `conjugateStep`
   (lines 108–132), take the coefficient t marginal from `coefficientMarginal` and $\mathbb{E}[\sigma_\varepsilon^2]$
   from `varianceMarginal`; in `src/lib/finance/expectations.ts` (lines 309 and 372), take the gain from
   `steadyStateGain`. The numbers tests of Chapters 52 and 54 must still pass unchanged.
8. **Docs: Chapter 54's data line and the horizon $h$.** In `docs/CURRICULUM.md`, add `fred-treasury-monthly` to
   Chapter 54's **Data** line. In `docs/STYLE_GUIDE.md` §3, Part XIV, say in the row of $\hat y_{t+h\mid t}$ that $h$
   is the forecast horizon in quarters (not $k$, which is the experience lag of the same chapter), and add "nor the
   horizon $h$ of Chapter 54, which is undated" to the row of $h_{t+1}$.

## Summary

**What.** A read-through of Part XIV on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, six screenshot runs, six
click-through runs). Read the five chapters, the §3 rows, the curriculum entries and the Part's code, captured every
widget copy at 1280px and 360px in both themes, drove the "Try this" states, and checked each sentence about another
chapter against that chapter.

**Deviations.** I read the built site through `astro preview` (the repo's `withPreview`) and Playwright scripts, not
`npm run dev`; the pages are the same. I opened 12 of the 48 widget captures (listed above), not all; the screenshot
and click-through runs checked every page for console errors, KaTeX errors and overflow at both widths.

**Verified revision.** `2cfb108`.

**Proposed follow-ups.** The eight changes above, each one M-16 task routed to claude opus high. Chapter 52's
curriculum data line stays with issue #112, and the `news.ts` hint with #88.
