# TASK-225 outcome: Part XVII read-through

## Acceptance

Verified revision: `8cb15df` (`origin/main`, with chapters 61 to 66 merged). The branch holds only this file on top of
it. Every check ran on the MacBook: nothing reads CRSP, option or tick data, and the widgets read closed forms, seeded
simulations or committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0. `npm test` exit 0: `Test Files  144 passed (144)`, `Tests  2018 passed (2018)`.
  `npm run build` exit 0: `Result (395 files)`, `0 errors`, `0 warnings`, `2 hints`, `67 page(s) built`. The hints
  are the unused `Matrix` import in `src/lib/finance/news.ts` (open issue #88) and the unused `N` in
  `src/lib/finance/zeroBeta.ts` line 400 (open issue #238).
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 61, 62, 63, 64, 65, 66, 7, 17, 29 and 58.
  Evidence: all twenty commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report, the same at 1280px and 360px: chapter 61, `18 actions` for each DemandSystem copy;
  chapter 62, `13` for each of the three FadingMemory copies; chapter 63, `14` for each of the three OverreactionSim
  copies; chapter 64, `49` for each EmbeddingMap copy; chapter 65, `10` for each MultipleTesting peer-review copy;
  chapter 66, `7` for each SMLPlot zero-beta copy; chapter 7, `14` and `27`; chapter 17, `8` and `29`; chapter 29,
  `15` and `6`; chapter 58, `13` and `29`.
- [x] `ls src/content/chapters/*.mdx | wc -l` prints 66 (SC-7: the course is complete).
- [x] The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a
  `## Sign-off` section.
  Evidence: sections 1 to 4, the table in section 4, and `## Sign-off` below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: before the commit it printed nothing (exit 0); after it, `goals/course-site/tasks/TASK-225.outcome.md`.

### What I looked at

- All six chapters line by line, the Part XVII rows of `docs/STYLE_GUIDE.md` §3, the Part XVII entries of
  `docs/CURRICULUM.md` and `src/data/curriculum.ts` (titles match), and the code: `demandSystem.ts`,
  `subjectivePremia.ts`, `beliefOverreaction.ts`, `assetEmbeddings.ts`, `peerReview.ts`, `zeroBeta.ts`, their
  `*Sample.ts` helpers, the four new widgets, and the diffs of `SMLPlot.tsx` in #239 and `MultipleTesting.tsx` in #233.
- The built pages at 1280px and 360px in both themes, through a Playwright script in `/tmp` that served `dist/` with
  the repo's own `withPreview` and captured each of the 14 Part XVII widget copies in all four combinations (56
  captures, no console error, no horizontal overflow). I opened six: DemandSystem "Shock" on asset 8 (light desktop),
  FadingMemory "Premia" (dark phone), OverreactionSim "Paths" at year 12 (light phone), EmbeddingMap on Energy 1 (dark
  desktop), the peer-review MultipleTesting at 30% noise (light desktop) and the SMLPlot zero-beta copy on
  size–value 2001–2025 (dark phone). In element captures the sticky site header covers part of the plot; that is the
  capture, not the page.
- The same script drove every state the "Try this" paragraphs name, at 1280px and at 360px, and read the readouts.
  The two widths agree everywhere. Matches: chapter 61, −0.175, 0.575, 62.5% and 37.5%, 53 steps; shock 0.20 gives
  −0.348; at $\xi_{0,1} = 0.95$, 0.219, −0.459, 120 steps; at −0.50, 1.071 and −0.093; asset 8, −0.245 to −0.247.
  Chapter 62, survey ratio −0.09 and real-time 0.19; half-life 9.5 and 1.6 years; EXPD 0.02 and −0.46; D/P −0.25,
  0.10, 0.42; DEFAULT 1.50. Chapter 63, 1999 at 7.26 and 6.36, 1941 at 2.17 and 3.06 (0.41 times), 18.00% and
  1.51%; year 12, error −1.30 points, ratio 1.84×; slope −4.18 ($t$ −3.52), at $\theta_{\text{DE}} = 0$ −0.13
  ($t$ −0.08) and 1.00×, at −0.5 9.78 ($t$ 3.54) and 0.59×, at 1.5 −5.25 and 2.42×, at $\phi_\epsilon = 0$ −4.51.
  Chapter 64, Tech 5, Tech 2, Tech 6 at 0.998; 40.3% and 9 of 12; differ 0 gives 1.5% and 1 of 12, 2 gives 74.6%
  and 9 of 12, noise 1.5 gives 26.5% and 2 of 12. Chapter 65, 50.3%, 51.2%, 60.7%; 0% lost gives 60.5%; CAPM
  57.1% and 50.9%; FF3 + Mom 60.8%. Chapter 66, 13.1% (2.2), 4.4%; size–value 17.5% (5.2), betas 0.87 to 1.40;
  industries 12.0% (3.0); all 80 12.8% (2.5); 2001–2025 size–beta 1.7%, 7.3% (3.0), 5.6%, $t$ 1.85; size–value
  12.1% (5.4). Two do not match (change 7): chapter 65's 23.8% and 92.5%. The numbers tests of chapters 61 to 66 pin
  the other prose values.

## 1. Voice at the ●●● level

The Part works for a reader who starts from zero and has read each chapter's prerequisites. Every chapter opens on
a concrete case in plain words before any symbol: a holder who must sell a tenth of a company; forecasters who
expected 4.18% when the regression said 13.97%; a price that swings twelve times as much as its dividends justify;
"which stocks are like this bank?"; a signal with $t > 2$ from a journal or a spreadsheet; a line through 25
portfolios that meets zero beta at 13.1%. Each Hook names its source and says what is ours: Chapters 61 and 64 say
the holdings data are licensed and the economy is seeded; Chapter 62 names the Livingston Survey; Chapter 63
`shiller-monthly`; Chapter 65 Chen & Zimmermann's data; Chapter 66 Ken French's portfolios. Every paper number
names its pdf page and is marked "theirs". New terms are bold at first use.

The level suits the three dots. Chapter 61 derives the weights, the elasticity and the coliquidity matrix line by
line, and states Proposition 2 as stated, not proved. Chapter 62 builds the subjective premium from the survey and
the fading-memory recursion in two displayed steps. Chapter 63 puts subjective beliefs into Chapter 10's identity and
derives eq. (9), with the news term in a `<details>` block and a note where the paper's printed numerator is off.
Chapter 64 shows that the full-panel fit is Chapter 6's PCA in four steps. Chapter 65 goes from precision weights to
the curriculum's shrinkage form in four displayed steps. Chapter 66 derives Black's zero-beta CAPM from Chapter 7's
first-order condition and $w^0$ from a Lagrangian. Each chapter says where it renames a paper's symbol and why, and
each closes its results with a "What this can and cannot show" paragraph.

Places that slow a beginner:

- Chapter 63 gives the return slope in two units without saying so. The table (line 310) shows −0.400 in
  standard deviations; three lines later "on seeds 64, 65 and 66 the return slope $b_1$ is −4.389, −6.000 and
  −4.760" (line 319) and the Playground's −4.18 (line 348) are in points of return per point of revision, the units
  of the population slope −4.0065 (line 293). A reader sees the same $b_1$ jump tenfold (change 4).
- Chapter 61 uses two terms it does not explain: "the Lucas critique" (line 268) and "Stock and Yogo's 5% critical
  value of 4.05" (line 210), a weak-instrument test (change 7).
- Chapter 64 uses "the rule of Word2Vec" (line 246) twenty lines before it says what Word2Vec is (line 268)
  (change 7).
- Chapter 62's callout names Chapters 9, 10, 13 and 54, its prerequisites 10 and 54 only. TASK-211 left the same
  pattern in Chapters 54 and 59, so I leave it.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `DemandSystem` "Demand" (61) | Koijen & Yogo's demand for eight assets and three investors; curves hold other prices fixed; the float shock moves supply | Yes. Each investor's curve and the thick sum are visible; the trader's curve is the flattest; at $\xi_{0,1} = 0.95$ it turns steep and the same shock moves the price 2.6 times as far. |
| `DemandSystem` "Shock" (61, Playground) | log prices before and after, the changes, and the own-elasticity prediction (dashed) | Yes. The shocked asset falls and the others barely move; the dashed bar sits next to the full answer. Asset 8, outside the trader's universe, ignores the trader's slider. |
| `FadingMemory` "Premia" (62, Intuition and Playground) | survey premium (dots), in-sample (dashed) and real-time (solid) premia; slopes divided by $\hat b_k$ | Yes. The dashed line follows the dividend yield over decades and the dots do not; the memory slider moves only the solid line; the ratio rows move with it. |
| `FadingMemory` "Beliefs" (62) | real dividend growth, the belief with memory $\nu$, and the weights by year at the marked date | Yes. At $\nu = 0.900$ the bars pile on the last years and the belief chases the data. |
| `OverreactionSim` "Shiller data" (63) | log price against Shiller's ex-post rational price | Yes. The dashed line is almost straight, the price swings around it; Play draws both. |
| `OverreactionSim` "Paths" (63) | rational and distorted five-year forecasts and log price–dividend ratios on a seeded path | Yes. At $\theta_{\text{DE}} = 0$ the solid lines lie on the dashed ones. |
| `OverreactionSim` "Regressions" (63, Playground) | five-year return on the revision, line at mean $\mathit{LTG}_{t-1}$, Newey–West errors | Yes. The slope turns positive under under-reaction and stays negative at $\phi_\epsilon = 0$. |
| `EmbeddingMap` "Map" (64) | fitted 2-D embeddings of 40 seeded assets, axes without names, nearest neighbours by cosine | Yes. The four groups separate though the fit never sees their names; New seed turns and flips the cloud. |
| `EmbeddingMap` "Fit" (64, Playground) | shares explained and out-of-sample $R^2$ for embeddings, characteristics and placebo | Yes. "How much investors differ" at 0 collapses the shares to 1.5%, the identification argument made visible. |
| `MultipleTesting` peer-review (65, Intuition and Playground) | published (data) against seeded mined signals; the dotted line is shrinkage alone | Yes. At 0% lost the mined line falls on the dotted one; the published squares do not move with the sliders. |
| `SMLPlot` zero-beta (66, Intuition and Playground) | portfolios, the free-intercept fit, the CAPM line, and the spread as a bar | Yes. The bar shows the spread; the narrow size–value betas visibly loosen the intercept. |

**Readout rows whose label does not name what they count** (change 6).

- `DemandSystem` (61): "Elasticity alone" shows a price change (−0.174), not an elasticity. "Aggregate elasticity"
  does not say it is the shocked asset's.
- `OverreactionSim` (63): "Return slope $b_1$" does not say its unit, which differs from the chapter's table.
- `EmbeddingMap` (64): "Masked hit rate" shows a count of funds whose hidden stock ranks first, not a rate, and the
  chapter also reports a top-ten count.
- `MultipleTesting` peer-review (65): "Shrinkage alone" shows a retention.

Every other readout row names its quantity and unit.

## 3. Reuse without forking, and one notation

**Libraries.**

- One `SMLPlot`. #239 added a `zeroBeta` prop and a `ZeroBetaPlot` function; the only changed line of the old code is
  the signature. Chapters 7, 17 and 58 pass screenshots and click-through with 14 and 27, 8 and 29, and 13 and 29
  actions at both widths, the counts TASK-211 recorded.
- One `MultipleTesting`. #233 moved the old body into `StrategySearch` unchanged (the only removed lines are the
  import, one comment line and the signature) and added `PublishedAgainstMined` behind `preset="peer-review"`.
  Chapter 29 passes with 15 and 6 actions at both widths.
- Two-pass tests go through `crossSection.ts`: `zeroBeta.ts` calls `timeSeriesRegressions`, `famaMacBeth`,
  `crossSectionalRegression` and `shankenCorrection`.
- GMM goes through `gmm.ts`: Koijen & Yogo's instrumented estimator in `demandSystem.ts` and Chapter 66's exactly
  identified system in `zeroBeta.ts`.
- Regressions go through `ols.ts` in all six libraries; `subjectivePremia.ts` takes Chapter 12's correction from
  `stambaugh.ts`, Chapter 14's cay from `cay.ts` and Chapter 9's horizon slope from `predictive.ts`;
  `assetEmbeddings.ts` takes the ridge from `shrinkage.ts` and the eigenvectors from `linalg.ts`.
- The normal–normal update lives only in `bayes.ts`: `peerReview.ts` calls `normalNormalUpdate`, and
  `subjectivePremia.ts` takes the fading-memory weights from `bayes.ts`'s `exponentialWeights`.
- The Campbell–Shiller constants come from `presentValue.ts`: `beliefOverreaction.ts` calls
  `linearisationConstants` and `approxLogReturn`. One helper restates them: `steadyGrowth` (line 83) returns
  $\bar r - \log(1 + e^{-\overline{pd}})$, which is $\bar r - \kappa + (1 - \rho)\overline{pd}$ written out
  (change 9).
- No duplicate loading code. FadingMemory, OverreactionSim and the SMLPlot copy load through `useSeriesData`; the
  peer-review copy loads OSAP's signal documentation, which is not a series, through the shared `useLoaded` hook.
  DemandSystem and EmbeddingMap load no data.

**Symbols used two ways.** I checked $\beta$, $\gamma$, $\lambda$, $\Lambda$, $\nu$, $\zeta$, $\delta$, $\epsilon$,
$\eta$, $\kappa$, $\rho$, $\mu$, $\theta$, $\tau$, $H$, $V$, $x$, $a$, $A$, $d$ and $\lambda_0$.

- Consistent and covered by §3: $\beta$ is an exposure everywhere; Chapters 61, 62 and 63 rename the papers' slopes
  $\xi$, $b_k$ and $b_1$, $b_2$, and Chapter 64's ridge slopes $\beta$ carry the row's tag. $\gamma$ is risk aversion
  and Chapter 66 renames the paper's $\gamma$ to $\vartheta$. $\lambda$ is a premium (66), $\lambda_i$ an investor
  embedding (64) and Chapter 62 renames Nagel & Xu's $\lambda$ to $\nu$. $\nu$ is bare in 62 and $\nu_{ia}$ in 64.
  $\zeta_i$ (64) and Shanken's $\zeta$ (66) are kept apart by the subscript. $\delta_i(n)$ (61), $\delta_i$,
  $\delta_a$ (64) and $\delta_{\mathrm{LW}}$ (66) always carry indices. $\eta_t$ is Chapter 63's news, $\eta_\lambda$,
  $\eta_x$ Chapter 64's penalties, $\eta_1$, $\eta_2$ Chapter 66's multipliers, as in Chapter 7. $\kappa_i$ (64)
  carries an investor. $\rho$ and $\kappa$ are §3's in Chapter 63, which renames the paper's persistence
  $\phi_\epsilon$. $\mu_d$ (63) and $\mu_i$ (65) carry subscripts. $\theta_{\text{DE}}$ (63) and $\theta = (a, \beta,
  \vartheta)$ (66) are told apart. $\tau_{t+1}$ (63) is dated, Chapter 65's $\tau_0$ is Chapter 50's. $H_{ia}$ (64)
  has two indices beside the rotation $H$; $V_i$ has an index beside the matrix $V$. $x_a$ (64) never carries a date;
  $x_t$ (62, 66) does. $a$ is an index in 64 and an intercept in 63 and 66. $d$ (65) never carries a date.
- **$\epsilon$ (change 4).** §3's row for $\epsilon_t$ says Chapter 63 "says so where $\epsilon_t$ first appears":
  that this is the paper's distortion, not §3's residual $\varepsilon$, and that its residuals are $e$. Line 166 does
  not say it.
- **$A$ (change 5).** Chapter 61 tells the reader "$A$ is a VAR matrix in this course" and renames Koijen & Yogo's
  $A_i$ for that reason (line 79). Chapter 64 then writes $A$ for the number of assets, which §3 allows and the
  chapter does not flag, and Chapter 66 writes $A = [\mathbf 1\ \beta]$ (line 175) in the same paragraph that says
  "as in Chapter 7", where Chapter 7's $A$ is the number $\mathbf 1'\Sigma^{-1}\mathbf 1$. §3's $w^0$ row does not
  mention it.
- **$\lambda_0$, "the zero-beta rate" (change 5).** Chapter 66 calls $R^0$ the zero-beta rate and Chapter 17's
  $\lambda_0 = R^0 - \bar R^f$ "the spread" (lines 113–115). Chapters 27 (line 72), 28 (lines 122, 231) and 58
  (line 205), and §3's rows for $\lambda^{\circ}$, $\mu_{\text{gmv}}$ and $SR^2(\lambda_0)$, call $\lambda_0$ the
  zero-beta rate. Both readings are standard, but the reader who arrives at Chapter 66 from them is not told.

**Data and curriculum lines** (change 8). `docs/CURRICULUM.md` still shows the papers' letters in Key math for
Chapter 61 ($\beta_{0,i}$, $x(n)$, $\epsilon_i(n)$, $A_i$; the chapter writes $\xi_{0,i}$, $z(n)$, $\mathit{ld}_i(n)$,
$W_i$), Chapter 64 ($H \approx UV'$ and $v_i'v_j$; the chapter writes $[h_{ia} - \delta_i - \delta_a] \approx UV'$ and
$x_a'x_b$) and Chapter 65 ($\mu^{\text{OOS}}$, $\hat\mu^{\text{IS}}$; the chapter writes $\bar R^{\text{PS}}_i$,
$\bar R^{\text{IS}}_i$, as §3's row says). The Data lines are stale: Chapter 62 lacks `goyal-welch-monthly`,
`fred-treasury-monthly`, `fred-macro-monthly` and `fred-cay-quarterly`; Chapter 65 says "simulated (seeded)", but its
published side reads `osap-ls-monthly`, the OSAP signal documentation, `ff3-monthly` and `mom-monthly`; Chapter 66
lists `fred-treasury-monthly`, which it does not read, and lacks `ff5-monthly`, `ff30-industry-monthly` and
`goyal-welch-monthly`.

## 4. One voice, from Part XVI to the end of the course

Part XVII reads mostly in one voice: a Hook on a concrete case; a key callout after each Intuition; a "Try this"
after every widget; three quizzes each; a "What this can and cannot show" paragraph; one Further reading list each.
Each chapter renames clashing symbols in one place and says why. Four breaks in form:

- Chapter 65 has no "What you need from …" callout; the other five have one, as every Part XVI chapter does
  (change 3).
- Chapters 61 to 64 end the Hook on "So here is the question." and a bold question. Chapter 65 ends on "This chapter
  asks why both decay by half" (line 29), Chapter 66 on two plain questions (lines 32–33) (change 3).
- Chapters 61, 62, 63 and 65 tie back to the previous chapter before "Next up"; Chapter 64 does not (change 3).
- The Part's closing summary. Chapters 57 and 60 close Parts XV and XVI with "Part XV in three lines:" and three
  bullets, each a bold label and a linked chapter. Chapter 66's "Where this fits" (lines 314–318) names only
  Chapters 63 and 65 and skips 61, 62 and 64 (change 2).

The chapters build on each other as the curriculum intends: who holds what (61), what investors expect (62), how
beliefs about growth move prices (63), what holdings reveal about assets (64, built on 61's demand), how much of a
predictor survives (65), and which riskless rate stocks are priced against (66).

**The bridges.** From Part XVI: Chapter 60's "Next up" (line 330) describes Chapter 61 as modelling each investor's
demand for stocks and measuring how inelastic it is, which is what Chapter 61 does; Chapter 61 ties back to Chapter
60's "arbitrage kept open by costly balance sheets", which is true. To the end: Chapter 66's "The end of the course"
closes the course on the one question it kept asking, what sets expected returns and how sure we can be, and turns
it to the rate the premia are measured from. It reads as an ending.

**Every sentence about another chapter.** Checked against the merged site and true: Chapter 6 shows that components
are fixed only up to a rotation; Chapter 7 minimises $\tfrac12w'\Sigma w$ with multipliers $\eta_1$, $\eta_2$ and has
the CAPM in which everyone holds the market; Chapter 9 regresses returns on the dividend–price ratio; Chapter 10 has
the identity solved forward; Chapter 11 the VAR news decomposition; Chapter 12 the first-order bias correction;
Chapter 13 refits on past data only; Chapter 14 builds cay; Chapter 17 ran the second pass on excess returns, and its
constant was large (13.9% a year); Chapter 18 the Shanken correction; Chapter 21 the 165 OSAP predictors; Chapter 24
the weighting matrix; Chapter 26 an SDF by GMM; Chapter 29 the selection problem in counts; Chapter 30 the ridge
from a prior on means; Chapter 31 the rotation $H$ (any invertible matrix there, an orthogonal one in Chapter 64,
which the normalisation explains); Chapter 46 the convenience yield of Treasuries; Chapter 50 the Kalman gain and the
prior $\mu_0$, $\tau_0$; Chapter 54 the error-on-revision test, the diagnostic forecaster's $1 + \theta_{\text{DE}}$
and a consensus of rate forecasters that under-reacts; Chapter 57 benchmark buying measured at the Russell cut-off;
Chapter 61's index fund, $\xi_{0,i} = 1$, is Chapter 64's $\zeta_i = 0$. The one sentence that misleads is about a
name, not a chapter's content: see $\lambda_0$ in section 3.

**Plain-text chapter names that should now be links** (change 1).

| Place | Names | Merged? |
|---|---|---|
| Chapter 60, "Next up" (`60-…mdx:330`) | *Demand systems* | yes (61) |
| Chapter 61, "Next up" (`61-…mdx:324`) | Chapter 62, *Subjective risk premia* | yes (62) |
| Chapter 63, before "Next up" (`63-…mdx:392`) | Chapter 62, *Subjective risk premia* | yes (62) |
| Chapter 63, "Next up" (`63-…mdx:394`) | Chapter 64, *Asset embeddings* | yes (64) |
| Chapter 64, "Next up" (`64-…mdx:321`) | Chapter 65, *Does peer review help predict returns?* | yes (65) |
| Chapter 65, before "Next up" (`65-…mdx:316`) | *Asset embeddings* | yes (64) |
| Chapter 65, "Next up" (`65-…mdx:320`) | *The zero-beta rate* (no chapter number either) | yes (66) |

Every other mention of a chapter in Part XVII either is a link or follows a link to the same chapter.

**Sentences that send the reader to "the curriculum" or "the style guide".** None in the six chapters, their
quizzes, or their widgets' labels and captions.

## Sign-off

Part XVII does not yet read well in nine small places. Each is one task; none changes a number in a library, and
only change 7 changes a number in the prose.

1. **Link the Part XVII chain.** Make each title in the table of section 4 a link in the course's form,
   `[Chapter 62](/empirical-finance-lbs/chapters/62-subjective-risk-premia/), *Subjective risk premia*`:
   `60-cip-violations-and-capital-regulation.mdx` line 330 (Chapter 61); `61-demand-systems.mdx` line 324 (62);
   `63-belief-overreaction-and-the-stock-market.mdx` lines 392 (62) and 394 (64); `64-asset-embeddings.mdx` line 321
   (65); `65-does-peer-review-help-predict-returns.mdx` lines 316 (64) and 320 (66, adding "Chapter 66,").
2. **Chapter 66: close Part XVII in the form of Chapters 57 and 60.** In `66-the-zero-beta-rate.mdx`, replace "Where
   this fits" (lines 314–318) with "Part XVII in six lines:" and six bullets, each a bold label and a linked chapter:
   61 (inelastic demand: supply and demand shifts move prices a lot), 62 (survey premia barely follow the
   predictors; fading memory is one reason), 63 (over-reacting growth forecasts give excess volatility and
   predictable returns with a constant required return), 64 (holdings turn each asset into a vector), 65 (published
   and mined signals both keep about half their mean) and "this chapter" (stocks are priced against a zero-beta rate
   far above the bill). Keep "The end of the course".
3. **Chapters 64 to 66: three breaks in form.** In `65-does-peer-review-help-predict-returns.mdx`, add a "What you
   need from Chapters 21 and 29" callout before the Hook (the OSAP predictors of Chapter 21; the $t$-filter and
   false discoveries of Chapter 29), and end the Hook (line 29) with "So here is the question." and the question in
   bold. In `66-the-zero-beta-rate.mdx`, put the Hook's question (lines 32–33) in the same form. In
   `64-asset-embeddings.mdx`, before "Next up" (line 321), add one sentence that ties back to Chapter 63, linked, as
   Chapters 62, 63 and 65 do.
4. **Chapter 63: two notes.** In `63-belief-overreaction-and-the-stock-market.mdx`: (a) at line 319, say that the
   seed slopes −4.389, −6.000 and −4.760, like the Playground's −4.18 (line 348), are in points of five-year return
   per point of revision, the units of line 293, while the table above is in standard deviations; (b) at line 166,
   say that $\epsilon_t$ is the paper's distortion, not §3's residual $\varepsilon$, and that this chapter's residuals
   are $e$, as §3's $\epsilon_t$ row promises.
5. **Chapters 61 and 66: two names the reader meets twice.** (a) In `66-the-zero-beta-rate.mdx`, after line 115, add
   that Chapters 17, 27, 28 and 58 call $\lambda_0$ the zero-beta rate; on excess returns it is the zero-beta rate
   measured over the bill, $R^0 - \bar R^f$; add the same to §3's $R^0$ row in `docs/STYLE_GUIDE.md`. (b) In
   `66-the-zero-beta-rate.mdx` line 175, say that this $A$ is a matrix, not Chapter 7's number $\mathbf
   1'\Sigma^{-1}\mathbf 1$, and add that to §3's $w^0$ row; in `61-demand-systems.mdx` line 79, replace "$A$ is a VAR
   matrix in this course" by a reason that stays true in Part XVII, such as "wealth is $W$ in Parts III and XVI".
6. **Readout labels.** In `src/components/plots/DemandSystem.tsx` (lines 166, 168): "Elasticity alone" to "Δ log
   price, own elasticity alone", and "Aggregate elasticity" to "Aggregate elasticity, {asset}". In
   `OverreactionSim.tsx` (line 264): "Return slope $b_1$" to "Return slope $b_1$, pts per pt". In `EmbeddingMap.tsx`
   (line 233): "Masked hit rate" to "Masked stock ranked first". In `MultipleTesting.tsx` (line 264):
   "Shrinkage alone" to "Retention, shrinkage alone". Update any "Try this" that quotes a label; check each readout at
   360px.
7. **Beginner steps and two "Try this" numbers.** In `65-does-peer-review-help-predict-returns.mdx`: line 50, the
   23.8% holds with the loss back at its default, while at 0% lost the readout shows 28.1%; write "Then put the loss
   back and push the noise to 30% a year" or give 28.1%. Line 276, with FF3 + Mom selected the dotted line rises to
   92.6%, not 92.5% (92.5% is Raw). In `61-demand-systems.mdx`: line 268, say in one clause what the Lucas critique is
   (estimated demand curves may shift when policy changes); line 210, say that Stock and Yogo's value is a test for a
   weak instrument. In `64-asset-embeddings.mdx` line 246, say in a few words what Word2Vec is, or point to "What the
   paper adds" below.
8. **Curriculum lines for Chapters 61 to 66.** In `docs/CURRICULUM.md`: write Key math in the chapters' symbols for
   Chapter 61 ($\xi_{0,i}\,\mathit{me}(n) + \xi_i'z(n)$ with $\mathit{ld}_i(n)$, clearing with $W_i$), Chapter 64
   ($[h_{ia} - \delta_i - \delta_a] \approx UV'$, cosine $x_a'x_b/(\lVert x_a\rVert\lVert x_b\rVert)$) and Chapter 65
   ($\mathbb{E}[\bar R^{\text{PS}}_i \mid \bar R^{\text{IS}}_i] = (1 - d)\bar R^{\text{IS}}_i$ and the shrinkage in
   $\bar R^{\text{IS}}_i$). Fix the Data lines: Chapter 62, add `goyal-welch-monthly`, `fred-treasury-monthly`,
   `fred-macro-monthly`, `fred-cay-quarterly`; Chapter 65, `osap-ls-monthly`, OSAP signal documentation,
   `ff3-monthly`, `mom-monthly` and simulated (seeded) mined signals; Chapter 66, add `ff5-monthly`,
   `ff30-industry-monthly`, `goyal-welch-monthly` and drop `fred-treasury-monthly`.
9. **One restated Campbell–Shiller formula.** In `src/lib/finance/beliefOverreaction.ts`, `steadyGrowth` (line 83):
   take $\rho$ and $\kappa$ from `linearisationConstants` and return `requiredReturn - kappa + (1 - rho) * meanPd`,
   so the constants live only in `presentValue.ts`. The value is the same; the chapter 63 numbers test must still
   pass.

## Summary

**What.** A read-through of Part XVII on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, ten screenshot runs, ten
click-through runs) on `8cb15df`. Read the six chapters, the §3 rows, the curriculum entries and the Part's code;
captured every widget copy at 1280px and 360px in both themes; drove every "Try this" state at both widths; and
checked each sentence about another chapter against that chapter.

**Deviations.** I read the built site through `astro preview` (the repo's `withPreview`) and a Playwright script,
not `npm run dev`; the pages are the same. I opened 6 of the 56 widget captures (listed above); the screenshot and
click-through runs checked every page for console errors, KaTeX errors and overflow at both widths.

**Verified revision.** `8cb15df`.

**Where jobs ran.** All on this MacBook: build, tests, screenshots, click-through and the Playwright checks. They
use closed forms, seeded simulations and committed data only, so nothing went to the cluster or the CEMFI PC.

**Proposed follow-ups.** The nine changes above, each one M-19 task routed to claude opus high. Open issues #88 and
#238 (the two `astro check` hints) stay as they are.
