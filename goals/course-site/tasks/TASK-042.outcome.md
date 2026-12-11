# TASK-042 outcome: Plan: decompose M-16

## Acceptance

- [x] `goal check --json` reports no errors. Evidence: in this worktree it prints `"ok": true`, 0 issues of severity `error`, and exits 0. Its fifteen warnings are older W104 notes on TASK-142, TASK-149, TASK-153 to TASK-155 and TASK-167; none comes from this proposal. `goal proposal check goals/course-site/proposals/TASK-042.yaml --goal course-site` prints `Proposal from TASK-042 is valid` and exits 0. That check validates, in memory, the plan as it will be after apply.
- [x] `goal graph` shows the new M-16 tasks with library and data tasks before chapter tasks and the owner-review task last. Evidence: the new tasks reach the live graph only after the orchestrator runs `goal proposal apply`. To preview, I rendered the twelve projected specs and the link into a throwaway clone (`/tmp/t042-preview`), with the IDs apply should allocate (TASK-184 to TASK-195, in proposal order). There, `goal check --json --offline` reports `ok: true` with no error and no issue on a new task, and `goal graph --offline` exits 0 with this M-16 block:

  ```
  ▶  TASK-042  Plan: decompose M-16  [running]
  ◇   │  TASK-184  Library: normal–normal updating, conjugate Bayesian regression, the Student t predictive distribution and the Kalman filter  [ready]
  ○ │ │ │ │ │  TASK-185  Library: portfolio choice under the predictive distribution, estimation risk across horizons, and a real-time Bayesian investor  [needs TASK-184]
  ○ │ │ │ │ │  TASK-191  Chapter 51: Learning and portfolio choice  [needs TASK-185]
  │ ○ │ │ │ │  TASK-186  Library: learning the mean and persistence of consumption growth, a regime benchmark, and Epstein–Zin prices under learned beliefs  [needs TASK-184]
  │ ○ │ │ │ │  TASK-192  Chapter 52: Learning about consumption dynamics  [needs TASK-186]
  │ │ │ ○ │ │  TASK-187  Library: Bayesian pricing with many predictors, in-sample and out-of-sample predictability as J/N rises, and the ridge panel on portfolios  [needs TASK-184]
  │ │ │ ○ │ │  TASK-193  Chapter 53: Learning in high dimensions  [needs TASK-187]
  │ │ │ │ │ │ ◇  TASK-188  Data: Survey of Professional Forecasters, individual forecasts of the 3-month bill and 10-year Treasury rates  [ready]
  │ │ │ │ ○ │  TASK-189  Library: experience-weighted returns, forecast-error regressions on survey data, and rational and diagnostic forecasters  [needs TASK-184, TASK-188]
  │ │ │ │ ○ │  TASK-194  Chapter 54: Experience, expectations and overreaction  [needs TASK-189]
  │ │ │ │ │ ○  TASK-190  Chapter 50: Bayes updating and priors  [needs TASK-184]
  ○   │       │  TASK-195  Orchestrator reads Part XIV and signs it off  [needs TASK-190, TASK-191, TASK-192, TASK-193, TASK-194]
      ○  TASK-043  Plan: decompose M-17  [needs TASK-042, TASK-190]
  ```

  (Edge-only lines trimmed.) Each library and the data task come before the chapter that uses them. The sign-off task is last: it depends on all five chapters.
- [x] Every chapter of Part XIV (50, 51, 52, 53, 54) has exactly one chapter task. Evidence: in the proposal, `chapter-50` writes `50-bayes-updating-and-priors.mdx`, `chapter-51` writes `51-learning-and-portfolio-choice.mdx`, `chapter-52` writes `52-learning-about-consumption-dynamics.mdx`, `chapter-53` writes `53-learning-in-high-dimensions.mdx` and `chapter-54` writes `54-experience-expectations-and-overreaction.mdx`. No other task writes a chapter.

## Summary

What: `goals/course-site/proposals/TASK-042.yaml`. It adds twelve M-16 tasks and one link. Every spec is filled and has no template lines.

| Ref (projected ID) | Kind | After | Delivers |
|---|---|---|---|
| `lib-bayes` (TASK-184) | library | — | `src/lib/stats/bayes.ts` and the Student t in `distributions.ts`: normal–normal updating, conjugate (normal–inverse-gamma) regression in batch and one row at a time, the t predictive, the known-variance posterior (ridge), the Kalman filter with its steady state and exponential weights, a seeded drifting mean; opens the §3 Part XIV table |
| `lib-bayes-portfolio` (TASK-185) | library | lib-bayes | `src/lib/finance/bayesPortfolio.ts`: predictive distributions across horizons, myopic and power-utility weights with and without estimation risk, JKP's CV, CV-OLS and CV-CM investors in real time, output shaped for `OOSRace` |
| `lib-consumption-learning` (TASK-186) | library | lib-bayes | `src/lib/finance/consumptionLearning.ts`: an AR(1) learner of mean and persistence on quarterly consumption, a two-state Hamilton-filter benchmark, the regression of returns on revisions, Epstein–Zin prices under anticipated utility, a priced-learning premium, a seeded economy |
| `lib-big-data` (TASK-187) | library | lib-bayes | `src/lib/finance/bigDataLearning.ts`: Martin & Nagel's economy, in-sample and out-of-sample tests with their closed forms, risk premia from out-of-sample moments, cross-validated penalty, and a ridge panel on the 25 portfolios |
| `data-spf-rates` (TASK-188) | data | — | `spf-rates-quarterly`: SPF individual forecasts of the 3-month bill and 10-year Treasury rates, with its own loader `src/lib/data/spf.ts` |
| `lib-expectations` (TASK-189) | library | lib-bayes, data-spf-rates | `src/lib/finance/expectations.ts`: experience weights and cohort returns on Shiller's data, CG regressions at consensus and individual level, rational and diagnostic forecasters with Proposition 2's closed forms; two-way clustered errors in `ols.ts` |
| `chapter-50` (TASK-190) | chapter | lib-bayes | `BayesUpdater`, `KalmanTracker` |
| `chapter-51` (TASK-191) | chapter | lib-bayes-portfolio | `ParameterUncertainty`, a `bayes` preset of `OOSRace` |
| `chapter-52` (TASK-192) | chapter | lib-consumption-learning | `BeliefRevision` |
| `chapter-53` (TASK-193) | chapter | lib-big-data | `BigDataLearner` |
| `chapter-54` (TASK-194) | chapter | lib-expectations | `ExperienceWeights`, `ForecastErrorRegression`, the `expectationsSurveySample.ts` hook and the Part XIV bridge |
| `part-14-signoff` (TASK-195) | gate | chapters 50–54 | read-through report; the orchestrator signs off by merging |

Link: `TASK-043` (Plan: decompose M-17) also waits on `chapter-50`, the first Part XIV chapter.

How:
- One shared Bayes library first. Every Part XIV chapter updates a belief, and four of them use the same three tools: the conjugate regression (chapters 51, 52), its known-variance case, which is ridge (chapter 53), and the Kalman filter (chapters 50, 54). Putting them in one library stops four copies. The cost is that four libraries wait for it; the longest chain is still 4 nodes (library → library → chapter → sign-off), as in Parts XII and XIII.
- Data. One data task.
  - Chapter 54's Goals ask the reader to "read survey data on expectations", and the "Data wanted later" table lists survey expectations for chapters 54 and 62. The Survey of Professional Forecasters is public (Philadelphia Fed), and its two interest rates show Bordalo et al.'s main result most cleanly: in their Table 3 (pdf p. 15) the 3-month bill under-reacts at both levels (0.71 and 0.24), while the 10-year rate shows nothing at the consensus level (−0.01) and over-reaction at the individual level (−0.18). The actual rates are already committed in `fred-treasury-monthly`, so the task adds only the forecasts. Its spec makes it stop with `Goal-Blocked` if the Philadelphia Fed's terms forbid redistribution.
  - No other data task. Chapter 50 uses `ff3-monthly`; chapter 51 `goyal-welch-monthly`; chapter 53 `ff25-size-bm-monthly`; chapter 54 `shiller-monthly` (Malmendier & Nagel use Shiller's annual returns from 1871). Chapter 52's data line names `fred-consumption-quarterly`, but issue #112 shows it starts in 2007; the library uses `fred-cay-quarterly` through `quarterlySample` (1952 on), as chapters 14, 22, 26 and 33 do, and `fred-consumption-annual` (1930–1946) for the training prior. The chapter reports the switch. Gallup/UBS and Michigan return expectations are not public in a form we can commit; chapter 54 describes them only through Adam & Nagel.
- Reuse, not copies: `logGamma`, `regularizedBeta`, `ols` and its Newey–West code, `expandingForecasts`, `meanVarianceWeight`, `certaintyEquivalentGain`, `quarterlySample`, `cayInputs`, `quarterlyExcessReturns`, `epsteinZinTheta`, `fSurvival`, the eigendecomposition, `shillerValuation`, `useSeriesData`, `useConsumptionData`, `useCapmData`, `oosSample.ts` and the RNG helpers. Two shared widgets or files change, each by one task only: `OOSRace` gets a `bayes` preset (chapter 51, which must run chapter 13's screenshots and click-through), and `ols.ts` gets clustered errors (the expectations library, with the old outputs unchanged).
- Tests use exact identities and the papers' own numbers: batch equals sequential updating; the Kalman filter with no state noise equals normal–normal updating; the posterior with a normal prior equals ridge; Martin & Nagel's closed forms against simulation at $N = 1000$; Bordalo et al.'s Proposition 2 against seeded forecasters at their Table 8 values; JLM's revisions are martingale differences when the prior is right. Each library outcome sets our numbers next to the paper's tables (JKP Table 1, JLM Tables 1 and 3, Martin & Nagel Figure 3, Bordalo et al. Table 3), marked as theirs, and says why they differ.
- Notation. Part XIV's papers reuse many §3 letters: the curriculum's Kalman gain $K_t$ and variance $P_{t|t-1}$, $\tau_0$, $\theta$ (in three papers, three meanings), $\lambda$ (weights and eigenvalues), $\psi = J/N$, $J$, $X$, $g$, $\rho$, $\Sigma$, $w$, $F_t$, $s_t$. The first library adds a new §3 table, "Part XIV: learning (Chapters 50–54)"; each library spec lists the clashes it meets and requires a row with the clash and the paper's symbol.
- Lessons from Parts XI to XIII, built into the specs:
  - Part XI and XII sign-offs found chapters that named each other in plain text (TASK-168, TASK-179) and quiz symbols in Unicode (TASK-171). Each chapter spec asks for KaTeX in quiz strings; the sign-off must list every plain-text chapter name that should now be a link.
  - Part XII sign-off found a sentence that sent the reader to "the curriculum" (TASK-181), a switch of units of $n$ (TASK-182) and a readout row that named two things (TASK-183). Each chapter spec now forbids sending the reader to the curriculum or style guide and asks for readout rows that name what they count; the sign-off checks both.
  - Readout lines that wrap on the phone and display math that scrolls sideways: each chapter spec asks for short readout lines at 360px and math broken to fit 375px.
  - Issues #83 (no `<Details>` component) and #120 (`useTweened` overshoot) are still open (checked today); each chapter spec carries the workaround. Issue #112 is handled in chapter 52's data line.
  - Chapter 54 closes the Part with the three-line bridge and a sentence naming chapter 55 by title.
- Readings by absolute path, all in `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/`. All six outline readings for Week 8 are present. I opened each with `pdftotext -layout` and checked the pages the specs cite.
  - `JohannesKortewegPolson2014.pdf` is the working paper of 10 January 2012; printed page = pdf page. Its stochastic-volatility and drifting-coefficient models need particle filters; the library builds only the constant-volatility models and says so.
  - `JohannesLochstoerMou2016.pdf` is the working paper of 9 February 2011; printed page = pdf page − 1. Their model is regime switching learned with a particle filter; the library learns a persistent-growth (AR(1)) model in closed form and keeps a two-state model with fixed parameters as the benchmark. The chapter says which result comes from which.
  - `MartinNagel2021.pdf` is the published 2022 JFE article behind an LSE cover page; journal page = pdf page + 152. Their data are CRSP stocks; the library runs a small version on the 25 portfolios and names the limit ($N = 25$).
  - `MalmendierNagel2011.pdf` is NBER working paper 14813 (March 2009); printed page = pdf page − 2. Its weights are $((\text{age} - k)/\text{age})^\lambda$, eq. (1); the curriculum writes $(t-k)^\lambda$. The specs follow the paper and report the mismatch.
  - `BordaloEtAl2020.pdf` is NBER working paper 24932 (August 2018); printed page = pdf page − 1.
  - `AdamNagel2022.pdf` is NBER working paper 29977 (April 2022); printed page = pdf page − 2.
  - Missing readings: none for Part XIV.
- Where jobs run. Every task is small work on committed files, two public spreadsheets or seeded simulations, seconds, so all run on the MacBook. No task reads CRSP, option or tick data. Each spec says so. This planning task ran only on the MacBook (reading the papers, `goal` checks, the preview clone).

Deviations:
- No owner-review task. The spec asks for a `delivery: manual` task in which the owner reads Part XIV. The owner rule of 2026-10-23 (in `goal rules`) forbids "owner reads and approves" gates. So `part-14-signoff` is a `kind: gate` read-through that the orchestrator signs off, as TASK-167 and TASK-178 do. It is last in the graph.
- Four libraries wait on `lib-bayes`. The spec asks to keep the graph wide; the link stops four copies of the posterior and filter code, and the longest chain stays at 4 nodes. Five tasks start at once after `lib-bayes` merges; `lib-bayes` and `data-spf-rates` start at once.
- Routes. The proposal format has no `route` field, and planning workers may not run `goal route`. The owner's routing rule asks for a route written on every task. After apply, I recommend:
  - `goal route <id> claude opus high` for the five libraries, the five chapters (TASK-184 to TASK-187, TASK-189 to TASK-194): creative and design work, as the task note says.
  - `goal route TASK-188 claude sonnet` for the data task. The spec names `codex gpt-6.1-sol high`, but the newer owner rule sends mechanical downloads to claude haiku or sonnet; sonnet fits because the task adds a fetch entry, a new loader, schema tests and docs.
  - The gate takes the policy's gate route, as TASK-178 does, unless the orchestrator applies the owner's review rule (the newest sol model `goal models codex` lists).
- Chapter 52's data line and chapter 54's weighting formula differ from `docs/CURRICULUM.md` (see above). Chapter tasks report the mismatches; only the data task edits `docs/CURRICULUM.md`, to add `spf-rates-quarterly` to chapter 54's data line.

Verified revision: the proposal at this PR's head, on top of `origin/main` e19e407. TASK-183 is the highest ID there, so the projected IDs TASK-184 to TASK-195 hold if nothing else is added first.
