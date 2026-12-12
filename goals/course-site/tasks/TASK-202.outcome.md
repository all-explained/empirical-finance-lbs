# TASK-202 outcome: Part XV read-through

## Acceptance

Verified revision: `882c4d9` (`origin/main`, with chapters 55 to 57 merged and the Part XVI libraries of TASK-204 to
TASK-207 on top). The branch holds only this file on top of it. Every check ran on the MacBook: nothing reads CRSP,
option or tick data, and the widgets read seeded simulations or committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0 ("added 439 packages"). `npm test` exit 0: `Test Files  129 passed (129)`,
  `Tests  1689 passed (1689)`. `npm run build` exit 0: `Result (356 files)`, `0 errors`, `0 warnings`, `1 hint`,
  `58 page(s) built`. The hint is the unused `Matrix` import in `src/lib/finance/news.ts`, already reported as #88.
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 55, 56, 57 and 16.
  Evidence: all eight commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report: chapter 55, `14 actions at 1280px, 14 actions at 360px` for each BerkGreen copy;
  chapter 56, `16` for each ValueAdded copy and `7` for AlphaBars; chapter 57, `11` for BenchmarkDemand and `10` for
  each RDPlot copy; chapter 16, `6` for each of its three widgets. Every count is the same at both widths and the
  same as in the outcomes of TASK-199 to TASK-201.
- [x] The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a
  `## Sign-off` section.
  Evidence: sections 1 to 4, the table in section 4, and `## Sign-off` below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: before the commit it printed nothing (exit 0); after it, `goals/course-site/tasks/TASK-202.outcome.md`.

### What I looked at

- All three chapters line by line, the Part XV rows of `docs/STYLE_GUIDE.md` §3 (and the new Part XVI rows that
  refer back to them), the Part XV entries of `docs/CURRICULUM.md`, and the code: `src/lib/finance/fundFlows.ts`,
  `skill.ts`, `benchmarking.ts`, `src/lib/stats/rd.ts`, `bayes.ts`, `ols.ts`, the helpers `berkGreenSample.ts`,
  `skillSample.ts`, `benchmarkingSample.ts`, the five widgets, and the diff of `AlphaBars.tsx` and
  `factorTestSample.ts` in #210.
- The built pages at 1280px and 360px in both themes, through a Playwright script in `/tmp` that served `dist/` with
  the repo's own `withPreview` and captured each of the eight Part XV widget copies in all four combinations (32
  captures, no console error, no horizontal overflow). I opened eight: BerkGreen "One fund" (light desktop) and
  "Flows" (light desktop, dark phone), ValueAdded two funds (dark phone) and persistence (light desktop), AlphaBars
  four models (light desktop), BenchmarkDemand (dark desktop) and both RDPlot copies (light phone, dark phone). In
  element captures the sticky site header covers part of the plot; that is the capture, not the page.
- The same script drove every state the "Try this" paragraphs name, at 1280px and at 360px, and read the readouts.
  All match the prose at both widths: chapter 55, year 10 at 8.2%, \$37.5 million, 37%, +1.1%; year 30 at 10.8%,
  \$65.0 million, 28%; seed 5 at 2.5%, "closed in year 3". Chapter 56, +1.08% and +0.08% a year, \$0.902M and \$0.045M
  a month, \$4.509M at \$5,000M; GRS $p$-values $7.4 \times 10^{-11}$, $8.3 \times 10^{-9}$, $2.8 \times 10^{-7}$ and
  $2.6 \times 10^{-7}$ with average absolute alphas 2.36%, 1.04%, 0.96% and 1.05%; top decile \$0.120M, \$0.121M and
  \$0.095M (standard errors 0.016, 0.012, 0.012), beating the bottom in 63.1%, 65.1% and 58.2% of months; net alpha
  sort 54.2% at 10 years ("about half"); seed 3 at −0.23%. Chapter 57, \$102.53 and 5.33% at a share of 0; \$103.79,
  4.05%, 61% in and \$103.39, 4.46%, 25% out at 25%; +1.47% at 100%; +0.97% at a 50% weight and +0.19% at 10%;
  RDPlot 1,042 stock-years, +5.7% (1.8%), first stage 0.826, sharp +4.7% (1.5%), May +0.1% (1.9%); the Playground
  copy 3,134, +6.3% (1.1%), 503 and +7.7% (2.8%) at 50 ranks, quadratic +5.8% (1.6%). `npm run clickthrough` moved
  every other control at both widths, and the numbers tests of chapters 55 to 57 pin the rest of the prose values.

## 1. Voice at the ●● level

The Part works for a reader who starts from zero, if they have read Chapters 16 and 50 (and Chapter 7 for Chapter
57). Each chapter opens with a puzzle in plain words before any symbol: why the investors of a skilled manager are
not rich; where the skill went if net alpha is zero; why a stock's price rises when it joins an index. Each says in
the Hook that the data are licensed and that every number of ours comes from a seeded model, and every paper number
is marked as theirs, with its pdf page. The Intuition sections give the picture first: money flows in until the
edge is used up, two funds with the same alpha and twenty times the dollars, extra buyers who do not ask the price.
Every derivation is written out: the closed form $q_t = \hat\alpha_t^2/(4a_Cf)$ in four lines, the flow formula from
the square of the belief ratio, value added split into fees and investors' share, the benchmarked demand from its
gradient with the second-order condition, and the fuzzy RD estimate as a ratio of two jumps. The orthogonal basis of
Chapter 56 sits in a `<details>` block. New terms are bold at first use. The level suits the two dots: algebra, one
derivative, a gradient and matrix notation for the one-period market, each with a plain reading.

Places that slow a beginner:

- Chapter 57 uses $\gamma$ from its first callout (line 17) and never says it is risk aversion until "scaled by risk
  aversion" at line 110; it writes $\mu$ for expected *excess* returns (line 79), where Chapter 7 writes $\mu^e$
  (and $\mu$ for raw means); and it moves from $R^e$ (lines 81–99) to $R$ (lines 134–141) without saying that the
  covariances are the same because $R^f$ is known. The callout also credits Chapter 7 with
  $\tfrac{1}{\gamma}\Sigma^{-1}\mu$, but Chapter 7 writes $w = \eta\,\Sigma^{-1}\mu^e$ and has no $\gamma$
  (change 3).
- Chapter 56 promises at line 75, "When a factor appears below, we write it by name, such as $\text{MKT}_t$", then
  writes $R^B_{i,t} = \beta_i'\Factor{f_t}$ at line 185. §3 allows the factor vector $f_t$ (row $f_{i,t}$); the
  sentence should say so (change 4).
- Chapters 55 and 56 call the manager "she", Chapter 57 "the manager … their skill". Each chapter is consistent,
  Chapter 55's manager is a character the reader follows, and neither form is wrong, so I leave it.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `BerkGreen` "One fund" (55) | Berk & Green's Table 1 economy over a zero benchmark, prior $N(6.5\%, 6\%^2)$, $\sigma = 20\%$, fee 1.5%, exit below 3% | Yes. Play moves the belief toward the true 10% with a narrowing band, the filled (active) bars shrink as a share of size, and the dashed frozen-size line closes to zero. Seed 5 shows a skilled fund closing in year 3. |
| `BerkGreen` "Flows" (55, Playground) | expected new money over all open funds of each age, as in Figure 1 | Yes. Four curves, steeper for younger funds, floored at −100%; the fee and $\tau_0$ sliders flatten and steepen them as the "Try this" says. |
| `ValueAdded` two funds (56) | two funds, same residual, gross alpha equal to the 1% fee, fixed sizes; value added in \$ millions a month | Yes. The size slider moves value added and leaves both alphas fixed, which is the whole point. |
| `ValueAdded` persistence (56, Playground) | 2,000 funds sorted into deciles on the skill ratio or on net alpha, measured over the next 3 to 10 years | Mostly. The top decile is highest at every horizon and the net-alpha sort is flat. But the lowest skill-ratio decile adds \$0.055M a month at 5 years, about twice deciles 2 and 3, and nothing in the caption or prose says why; a reader looking for "persistence" sees a U (change 5). |
| `AlphaBars` four models (56) | 25 size–value portfolios on CAPM, FF3, Carhart or FF5, GRS, from 1963-07 | Yes. The rule-based funds keep alphas under every model, and GRS rejects under each, as the prose reads it. |
| `BenchmarkDemand` (57) | a one-period market of ten identical stocks; price and expected return against the benchmarked share, in and out | Yes. At a share of 0 the two lines meet (the CAPM market); they part as the share grows, and the weight slider scales the gap. |
| `RDPlot` (57, Intuition and Playground) | seeded ranks with a planted 5% June effect, sharp and fuzzy estimates, White errors | Yes. The top panel's jump and the bottom panel's first stage make the ratio visible; May removes the jump, and the bandwidth slider trades stocks for noise. |

**Readout rows whose label does not name what they count** (change 6).

- `BerkGreen` (55): "Mean net return" is the mean of the net returns from year 1 to the current year.
- `ValueAdded` (56): "Value added $\hat S_i$" is the *mean* monthly value added, and in the persistence view "Top
  decile" does not say it is out-of-sample value added, while the other option's row says "Top, net alpha".
- `BenchmarkDemand` (57): "Price, in vs out" is the percentage by which the price in the benchmark exceeds the price
  out of it.

Every other readout row names its quantity and unit.

## 3. Reuse without forking, and one notation

**Libraries.**

- The Berk–Green economy lives only in `fundFlows.ts`. `skill.ts` builds its monthly panel on `simulateCohort` and
  `bgParams` from it, and `skillSample.ts` reads `bgParams`; neither restates the closed form, the flow or survival.
- Learning goes through `bayes.ts`: `posteriorSkill` is `normalNormalPath`. `fundFlows.ts` keeps a private
  `gain(t)` (lines 237–240), $(1/\sigma^2)/(1/\tau_0^2 + t/\sigma^2)$, for the closed-form flow and exit return of
  eqs. (25), (43) and (44). `bayes.ts` has no function that returns this gain (Chapter 50's fixed-mean gain is a
  special case of the Kalman filter, not an export), so this is not a fork. I leave it.
- Regressions go through `ols.ts`: `skill.ts` (the orthogonal basis and the projection, lines 244 and 270),
  `factorBenchmark` through `timeSeriesRegressions`, and `rd.ts` (`localPolynomial`, White errors). `skill.ts`
  computes $\sigma(\hat S_{i,t})$ by hand (line 68), but that is Berk & van Binsbergen's eq. (17), divided by $T$,
  not the sample standard error of `meanStandardError`. `benchmarking.ts` solves $\Sigma\theta = \mu/\gamma$ with
  `solve`; `portfolio.ts` has only the normalised `tangencyWeights`, a different quantity.
- One `AlphaBars` component. #210 added an optional `models` prop (default CAPM and FF3) and moved the panel to
  `modelPanel`, which calls `factorPanel` for CAPM and FF3. `16-time-series-tests-and-grs.mdx` has not changed since
  #62, and its screenshots and click-through pass with 6 actions per widget at both widths, as before.
- No duplicate loading code. `AlphaBars` loads its four series with one `useSeriesData` call; the other four Part XV
  widgets load no data.

**Symbols used two ways.** I checked $q$, $\alpha$, $\hat\alpha$, $f$, $c$, $\theta$, $\tau$, $h$, $V$, $S$,
$\sigma$, $\varepsilon$, $\mu$, $N$, $a$ and $R$.

- Consistent and covered by §3: $q_t$ and $q_{i,t}$ are always dated sizes, and Chapter 55 says $q$ is not Chapter
  29's level; $\alpha$ is the first-dollar skill in Chapter 55 and $\alpha^g_i$, $\alpha^n_i$ in Chapter 56, both a
  pricing error against the benchmark; $f$ is the constant fee in Chapter 55 and $f_{i,t}$ in Chapter 56; $c(q)$ is
  Chapter 55's cost per dollar and $c_B$ Chapter 57's tilt, and the cut-off is $\mathit{cut}$, never $c$; $\theta$
  appears only as $\theta_B$ and $\theta_{\mathrm{mkt}}$; $\tau$ is $\tau_0$, $\tau_t$ in Chapter 55 and
  $\tau_{\mathrm{RD}}$ in Chapter 57; $h$ is the persistence horizon of Chapter 56, undated as in Chapter 54, and the
  bandwidth is $\mathit{bw}$; $V_{i,t}$ and $S_i$ always carry the fund index; $\sigma$ is Chapter 55's return
  noise and $\sigma(\hat S_{i,t})$ a standard error written as a function; $\varepsilon_t$, $\varepsilon^n_{i,t}$
  and Chapter 57's regression residual $\varepsilon_{it}$ carry different indices; $N$ counts funds (56) and assets
  (57); $a_C$ keeps its subscript apart from the RD intercept $a$.
- $\hat\alpha$ is a posterior mean in Chapter 55 ($\hat\alpha_t$) and a sample mean in Chapter 56
  ($\hat\alpha^n_i$, $\hat\alpha^g_i$). The indices differ and both are estimates of an alpha, so I leave it.
- **$\mu$ (change 3).** Chapter 57's $\mu$ is the vector of expected excess returns; Chapter 7, which it cites for the
  same formula, writes $\mu^e$ and keeps $\mu$ for raw means. §3's row of $\theta_B$ says "$\mu$, $\Sigma$ the
  moments of excess returns", so the symbol is allowed, but the chapter should say so where it borrows Chapter 7.
- **$f$ (change 4).** See section 1: Chapter 56's own sentence at line 75 contradicts its line 185.
- Subscripts: Chapter 56 writes $_{i,t}$ and Chapter 57 $_{it}$, each as its §3 rows do. I leave it.

**Data and curriculum lines.** `docs/CURRICULUM.md` lists Chapter 56's data as `ff3-monthly`, `ff5-monthly`,
`mom-monthly`; the `AlphaBars` preset also loads `ff25-size-bm-monthly`. Chapter 56's widget line says "CAPM, FF3, FF5
and momentum benchmarks"; the preset's momentum model is Carhart. Chapter 55's widget line says "net alpha shrinking
to zero", which the chapter corrects in "What does not shrink to zero" (change 7). These three were reported in the
outcomes of TASK-199 and TASK-200 and are not yet fixed or filed. `src/data/curriculum.ts` matches the titles of
Chapters 55 to 58.

## 4. One voice, from Part XIV to Part XVI

Part XV reads in one voice: a "What you need from …" callout before each Hook; "Here is the question this chapter
answers" in the Hooks of 55 and 57 ("So here is the question of this chapter" in 56); the licence sentence and
"named as theirs" in all three; a "Try this" after every widget and a "Try this too" in every Playground; three
quizzes each; one Further reading list each. The chapters build on each other as the curriculum intends. Chapter 55's
competitive condition becomes Chapter 56's reason that net alpha cannot measure skill and that value added persists
($\mathbb{E}_t[V_{i,t+1}] = q_{i,t}f$); Chapter 57 starts from Chapter 55's flows toward managers who beat a
benchmark and asks what that benchmark does to prices.

**The bridges.** From Part XIV: Chapter 54 closes on "the people who manage other people's money", and Chapter 55's
Hook links Chapter 54 and opens on that sentence; Chapter 55's learner is Chapter 50's normal–normal update with the
gain $\mathcal{K}_t$. To Part XVI: Chapter 57's "Next up" names *Intermediary asset pricing*, the title of Chapter 58
in `src/data/curriculum.ts`, and describes it as the curriculum's goal line does (pricing with the wealth of
financial firms, not households). The Part XVI rows that TASK-204 to TASK-207 added to §3 already refer to Part XV's
$\omega_B$, $q_t$ and $S_i$ and keep them apart.

One break in form: the Part's closing summary. Parts X, XII, XIII and XIV end with "Part N in three lines:" and three
bullets, each naming its chapters as links (Chapter 54, lines 378–386). Chapter 57 ends with a one-paragraph "**Part
XV in one breath.**" (lines 314–317) that names Chapter 56 only by title and says only what it asks, not what it
found (change 2).

**Every sentence about another chapter.** Checked against the merged site and true: Chapter 3 has OLS and White
standard errors; Chapter 7 has the tangency portfolio plus the safe asset and the CAPM line (but see change 3 for the
symbols); Chapter 16 reads an alpha as a regression intercept; Chapter 19 has the three-factor regression; Chapter 20
adds momentum to the three factors for Carhart's four-factor model; Chapter 29 writes $q$ for the level of a testing
rule; Chapter 50 updates a normal prior with normal data and has the fixed mean as the special case of its gain
$\mathcal{K}_t$; Chapter 54 closes Part XIV with people who learn from the returns they live through; Chapter 55 has
competitive flows, zero expected net return, and the manager's rent; "$c_t$ is log consumption elsewhere in the
course" (Chapter 57, line 93) holds.

**Plain-text chapter names that should now be links.**

| Place | Names | Merged? |
|---|---|---|
| Chapter 54, "Next up" (`54-…mdx:389–390`) | *Mutual funds in equilibrium* | yes (55) |
| Chapter 55, "Next up" (`55-…mdx:328`) | *Measuring skill* | yes (56) |
| Chapter 56, "Next up" (`56-…mdx:314`) | *Agency, benchmarking and indexing* | yes (57) |
| Chapter 57, "Part XV in one breath" (`57-…mdx:315`) | *Measuring skill* | yes (56) |
| Chapter 57, "Next up" (`57-…mdx:319`) | *Intermediary asset pricing* | no (58 not merged); stays a title |

Every other mention of a chapter in Part XV either is a link or follows a link to the same chapter in the opening
callout, as in Part XIV.

**Sentences that send the reader to "the curriculum" or "the style guide".** None in the three chapters, their
quizzes, or their widgets' labels and captions. The only hit is a code comment in `skillSample.ts` (line 17), which
readers do not see.

## Sign-off

Part XV does not yet read well in seven small places. Each is one task; none changes a number in the prose.

1. **Link the Part XV chain.** Make each title a link in the course's form, `[Chapter 56](/empirical-finance-lbs/chapters/56-measuring-skill/), *Measuring skill*`:
   in `src/content/chapters/54-experience-expectations-and-overreaction.mdx` ("Next up", lines 389–390) for Chapter
   55, in `55-mutual-funds-in-equilibrium.mdx` (line 328) for Chapter 56, and in `56-measuring-skill.mdx` (line 314)
   for Chapter 57.
2. **Chapter 57: close the Part in the form of Parts X to XIV.** In `57-agency-benchmarking-and-indexing.mdx`,
   replace "**Part XV in one breath.**" (lines 314–317) with "Part XV in three lines:" and three bullets like Chapter
   54's (lines 378–386): Chapter 55 linked (competition puts skill into size, not expected net returns), Chapter 56
   linked (skill is value added in dollars, and it persists while net alpha does not), and "this chapter"
   (benchmarked money raises the prices of benchmark stocks, measured at the Russell cut-off).
3. **Chapter 57: tie the demand to Chapter 7's symbols.** In `57-agency-benchmarking-and-indexing.mdx`: (a) in the
   callout (lines 16–18), say that Chapter 7's investor holds the risky assets in the proportions $\Sigma^{-1}\mu^e$,
   and that with risk aversion $\gamma$ the amount is $\tfrac{1}{\gamma}\Sigma^{-1}\mu^e$; (b) at line 79, say that
   $\mu$ here is the vector of expected excess returns, Chapter 7's $\mu^e$; (c) before line 134, say that with $R^f$
   known the covariances of $R$ and $R^e$ are the same, which is why the rows can be written with $R$.
4. **Chapter 56: say the factor vector is $f_t$.** In `56-measuring-skill.mdx`, line 75, replace "When a factor
   appears below, we write it by name, such as $\text{MKT}_t$" with a sentence that matches line 185 and §3's row of
   $f_{i,t}$: factors are written by name, such as $\text{MKT}_t$, or stacked in the vector $f_t$, which has no
   fund index; a fee always carries both $i$ and $t$.
5. **Chapter 56: explain the bottom decile of the persistence sort.** In the `ValueAdded` persistence view the
   lowest skill-ratio decile adds about \$0.055M a month at 5 years, more than deciles 2 to 5, so the curve is a U
   with a higher right arm. Find the cause in `persistenceSort` of `src/lib/finance/skill.ts` (my guess: the skill
   ratio grows with $\sqrt{T}$, so both extreme deciles hold the oldest and largest funds) and add one sentence to the
   persistence paragraph of `56-measuring-skill.mdx` (lines 249–252) or the Playground "Try this" (lines 267–270),
   with a number from `tests/chapter56-numbers.test.ts`.
6. **Readout labels.** In `src/components/plots/BerkGreen.tsx` (Chapter 55, line 255), rename "Mean net return" to
   "Mean net return so far". In `ValueAdded.tsx` (Chapter 56), rename "Value added $\hat S_i$" (line 226) to "Mean
   value added $\hat S_i$" and "Top decile" (line 237) to "Top decile, value added". In `BenchmarkDemand.tsx`
   (Chapter 57, line 139), rename "Price, in vs out" to "Price gap, in over out". Check each readout at 360px.
7. **Curriculum lines for Chapters 55 and 56.** In `docs/CURRICULUM.md`: Chapter 55's Widgets line (752), replace
   "net alpha shrinking to zero" with the share run actively and the frozen-size gap shrinking while the expected net
   return stays zero; Chapter 56's Widgets line (763), write "CAPM, FF3, Carhart and FF5"; Chapter 56's Data line
   (765), add `ff25-size-bm-monthly`.

## Summary

**What.** A read-through of Part XV on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, four screenshot runs, four
click-through runs), first on `ab6dfbc` and again on `882c4d9` after `origin/main` moved. Read the three chapters,
the §3 rows, the curriculum entries and the Part's code; captured every widget copy at 1280px and 360px in both
themes; drove every "Try this" state at both widths; and checked each sentence about another chapter against that
chapter.

**Deviations.** I read the built site through `astro preview` (the repo's `withPreview`) and Playwright scripts, not
`npm run dev`; the pages are the same. I opened 8 of the 32 widget captures (listed above); the screenshot and
click-through runs checked every page for console errors, KaTeX errors and overflow at both widths.

**Verified revision.** `882c4d9`.

**Where jobs ran.** All on this MacBook: build, tests, screenshots, click-through and the Playwright checks. They
use seeded simulations and committed French data only, so nothing went to the cluster or the CEMFI PC.

**Proposed follow-ups.** The seven changes above, each one M-17 task routed to claude opus high. Open issue #205
(page numbers in `fundFlows.ts` comments) stays as it is.
