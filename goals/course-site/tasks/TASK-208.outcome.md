# TASK-208 outcome: Chapter 58, Intermediary asset pricing

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: after `npm ci`
  (exit 0), `npm test` printed "Test Files 130 passed (130)" and "Tests 1698 passed (1698)", including the 9 tests
  of `tests/chapter58-numbers.test.ts` and `tests/notation.test.ts`. `npm run build` exited 0 with "0 errors",
  "0 warnings", "59 page(s) built" and "Complete!".
- [x] `npm run screenshots -- 58-intermediary-asset-pricing` passes in both themes at desktop and phone size, and I
  inspected the images; the same for `07-mean-variance-and-the-capm` and `17-cross-sectional-regressions-and-fama-macbeth`.
  Evidence: all 12 images print ✓ (dark/light × desktop/phone for each chapter). I looked at the widgets, the tables
  and the display math in dark at 375px and light at 1280px, and then in light at 375px and dark at 1280px. A
  Playwright check found 0 of the 10 display equations wider than their box at 375px. `SMLPlot` in chapters 7 and
  17 looks as before. Its default code paths did not change, and `tests/chapter07-numbers.test.ts` and
  `tests/chapter17-numbers.test.ts` still pass.
- [x] `npm run clickthrough -- 58-intermediary-asset-pricing` passes and reports every widget of the chapter; the
  click-through of chapters 7 and 17 still passes. Evidence: chapter 58 reports "WHEN INTERMEDIARIES RUN SHORT OF
  CAPITAL · 13 actions at 1280px, 13 actions at 360px" (View: Premium, Shock; the sliders for equity loss, $\chi$
  and years since the loss; the Play and New seed buttons) and "DOES THE INTERMEDIARY BETA LINE UP WITH AVERAGE
  RETURNS? · 29 actions at 1280px, 29 actions at 360px" (Factor, Second factor, Ringed portfolio). Chapter 7 passes
  with 14 and 27 actions, and chapter 17 with 8 and 29.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 22 Hook,
  36 Intuition, 82 Formalisation, 291 Playground, 308 Check yourself, 334 Recap & next up.
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command prints "no hex colours".
- [x] `IntermediaryModel`, the `SMLPlot` preset and the prose numbers compute through `intermediaryModel.ts` and
  `intermediaryFactors.ts`, and every simulation is seeded through `src/lib/math/rng.ts`. Evidence: the widgets
  compute only through `src/components/plots/intermediarySample.ts`. It calls `solveHk`, `riskPremiumApprox` and
  `capitalShockPath`, and `hkmQuarterly`, `quarterlyPanel` and `intermediaryTest`. Annualising uses `annualiseMean`.
  The shock path and the stationary path use the library's `normalRng` seeds, and the $R^2$ bootstrap uses the
  library's seed 1. `tests/chapter58-numbers.test.ts` recomputes the prose numbers through the same functions.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,971 words from
  `awk 'NR>8' src/content/chapters/58-intermediary-asset-pricing.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199 and TASK-201; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** `src/content/chapters/58-intermediary-asset-pricing.mdx` opens Part XVI. The Hook shows two
balance-sheet measures in 2008 moving in opposite directions. The capital ratio of the primary dealers fell from
7.0% to 2.2%, so their market leverage rose from 14.2 to 37.7. Broker-dealers' book leverage fell from 45.0 to
28.1. The Intuition explains why a household SDF fails in markets that intermediaries dominate. It then sets out He
& Krishnamurthy's economy: households invest only through intermediaries, the constraint is $H_t \le \chi E_t$, and
the specialist is the marginal investor. The widget follows.

The Formalisation covers:
- the economy and the symbol replacements;
- the cut-off, derived in three steps;
- the intermediary's weight $w^I_t$ in both regions;
- the Euler equation and the approximation $\gamma w^I_t\sigma^2_{R,t}$;
- Table 3's region averages through `stationaryDistribution`;
- He, Kelly & Manela's $\Lambda_t$, and the two-factor SDF linear in the factors, as a two-pass test;
- Adrian, Etula & Muir's one-factor SDF;
- how $\mathit{LevFac}$ and $\eta^\Delta$ are built, with the data and vintage note;
- why the signs disagree (HKM pdf p. 6), with the 2008 numbers and the factors' correlation of 0.14;
- the tests on the 25 portfolios and on ten Treasury zeros beside the papers', with Chapter 28's $R^2$ intervals and
  why only two asset classes are tested;
- $b = \lambda_\eta/\sigma^2$;
- why a non-traded factor's price is large (AEM pdf p. 20), with the variance ratio from `factorMimicking`.

The Playground uses the `SMLPlot` preset. The chapter has three quizzes, a recap and further reading. It links
Chapters 7, 8, 17, 26, 28, 35, 37 and 57. It names Chapter 18 for the Shanken correction and Chapters 22 and 38 for
notation, and it names Chapters 59 and 60 by title in "Recap & next up" only.

**Widgets.**
- `IntermediaryModel` has two views, chosen with `Segmented`.
  - "Premium" plots the premium (solid), the approximation (dashed) and the Sharpe ratio against $E_t/P_t$. The
    binding region is shaded and labelled, and the cut-off is a dashed line with its value.
  - "Shock" plots the capital share and the premium over 20 years after the loss. It marks the binding months, the
    cut-off line and the state before the loss.
  - Controls, all mounted and enabled in both views: the loss slider, the $\chi$ slider (it re-solves the model in
    about 0.13 s, behind `useDeferredValue`), a years slider, Play (under reduced motion it jumps to the end) and New
    seed.
  - The readout has one quantity per row: years, capital share, whether the constraint binds (in words), premium,
    Sharpe ratio and cut-off share. The tweened axes are clamped against issue #120, as `BayesUpdater` does.
- `SMLPlot capitalBeta`: the 25 portfolios' quarterly betas on the published capital factor (or the leverage
  factor), 1970Q1–2012Q4, against average excess returns, with the fitted line from `intermediaryTest`. With the
  market in both passes, each dot is its average less $\hat\beta_{i,W}\hat\lambda_W$, so the line is the exact fit
  and the gaps are the pricing errors. `SMLPlot` with no `capitalBeta` prop renders exactly as before.

**Deviations and curriculum mismatches.**
1. **The approximation.** The spec, following HK pdf p. 25, names $\gamma(\alpha^I)^2\sigma_R^2$. The paper's own
   step, $\operatorname{Var}(dc/c) \approx (\alpha^I)^2\operatorname{Var}(dR)$, gives one power of $\alpha^I$ in the
   premium. `riskPremiumApprox` (TASK-204) returns $\gamma\alpha^I\sigma_R^2$. The chapter writes
   $\gamma w^I_t\sigma^2_{R,t}$ and says that the paper prints the square.
2. **Curriculum Key math against §3.** The curriculum's $m_{t+1} = a - b\,\Delta\log\text{Lev}_{t+1}$ is written as
   §3's $M_{t+1} = 1 - b(\mathit{LevFac}_{t+1} - \mathbb{E}\,\mathit{LevFac})$, because $m$ is the log SDF. The
   curriculum's $\Delta\log\text{Lev}$ is the raw change; the factor is the seasonally adjusted $\mathit{LevFac}$.
   Its $\eta_t$ is kept. The prose does not mention the curriculum.
3. **Other replacements** follow the Part XVI table:
   - He & Krishnamurthy: $m \to \chi$, $w_t \to E_t$, $\lambda \to \omega_{\text{bond}}$, $\alpha^I_t \to w^I_t$,
     $\rho \to -\log\delta$, $Z \to B$, $g, \sigma \to \mu_d, \sigma_d$, $l \to \iota$, $w^h \to W^H$, $c \to C$,
     $r_t \to r^f_t$, $w/P \to E_t/P_t$.
   - He, Kelly & Manela: $\rho_0, \rho \to \mu_\eta, \phi_\eta$, $e^{-\rho t} \to \delta^t$, and
     $\sigma^2_{\eta,t}, \sigma^2_{W,t} \to \sigma^2_{\eta^\Delta}, \sigma^2_W$.
   - The chapter states the HK replacements in one paragraph.
4. **Readings.** The curriculum lists "He, Kelly & Manela (2018)". As the spec asks, the chapter cites the 2017
   *Journal of Financial Economics* article as He, Kelly & Manela (2017).
5. **Data.** The curriculum's Data line lacks `gsw-svensson-parameters`, which the spec lists. The chapter uses it
   for the Treasury zeros.
6. **The plot's fitted line.** The spec asks for the 25 portfolios' average excess returns against their capital
   betas with the fitted line. With the market in the model, a fitted line in one beta needs the market part taken
   off the averages. The y-axis label says so, and the "Factor alone" option shows the raw averages.
7. **Treasuries.** Our test does not reproduce AEM's Treasury result: our zeros start in 1986, and both prices come
   out negative. The prose says so. HKM's "US bonds" class mixes Treasury and corporate bonds, so no HKM figure is
   set beside ours.
8. **Monthly series.** `hkm-capital-monthly` supplies only the Hook's June 2007 and February 2009 values and the
   low point. The factors and tests are quarterly, as in both papers.

**Notation.** I rebased on `origin/main` (TASK-207 had merged) and added two rows to the Part XVI table of §3.
Every earlier row is kept: the diff to `docs/STYLE_GUIDE.md` deletes no line.
- $\sigma^2_{\eta^\Delta}$, $\sigma^2_W$ are He, Kelly & Manela's $\sigma^2_{\eta,t}$, $\sigma^2_{W,t}$. Clash avoided:
  bare $\sigma$ is a return's standard deviation; the subscript names the series.
- $dR_t$ is He & Krishnamurthy's return over $dt$, the continuous-time form of $R_{t+1}$. Clash avoided: none. It had
  no row, and $\sigma_{R,t}$ refers to it.

**Readings opened.** I read the pdf pages cited in the prose:
- He & Krishnamurthy: pp. 9, 23 (Table 2), 24–25 (cut-off, Figure 2's text, the approximation), 29 (Table 3).
- Adrian, Etula & Muir: pp. 10–12 (leverage, the factor, the 1968 start), 14 (the SDF), 20 (non-traded factors),
  50–51 (Tables V and VI).
- He, Kelly & Manela: pp. 5–6 (the sign disagreement), 10–12 (eqs. 2–3), 15 (eq. 6, AR(1)), 16–17 (asset classes),
  53 and 56 (Tables 5 and 8).

Pages 7, 8, 12–14 and 17 of He & Krishnamurthy are cited as the library's doc comments give them (TASK-204 read them).

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, the tests, the build, screenshots, click-through, the
seeded simulations (the 100,000-year path takes about 0.4 s) and the two-pass tests on committed aggregate series.
Nothing read CRSP, option or tick data. Nothing went to the cluster or the CEMFI PC.

**Verified revision.** The Verify commands passed on `6c5b6a2`, rebased on `origin/main` at `882c4d9` (TASK-207).
This outcome is the only file added after it.

**Follow-ups.** None needed for this chapter. Chapter 59's `\eta_1` row already says it is a dollar shock, not the
capital ratio used here.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition tells the economy in words and shows `IntermediaryModel` before any derivation: "When it falls far enough, the constraint binds. Households cannot add money, so each dollar of specialist equity must carry more of the asset." |
| Data before theory, where we can | The Hook opens with data: "In June 2007 it was 7.0%. In February 2009 it was 2.2%, the lowest month from 1970 to 2018 in He, Kelly & Manela's series." |
| One idea per section | Each `###` of the Formalisation has one step: the economy, where the constraint binds, the intermediary's leverage, why the premium is flat then steep, how often it binds, the SDF, the two measures, the signs, the tests, the non-traded price. |
| Start with a question the reader has | "If these firms, not households, set the prices of bonds, options and currencies, should their balance sheets enter the SDF in place of consumption? And if so, which balance sheet?" |
| Write to one reader, as "you" | "Track one number, the capital share $E_t/P_t$" and the Try-this prompts ("Now set $\chi$ to 8."). |
| Give the honest version | "The paper prints $(w^I_t)^2$ here, but its step gives one power, which the dashed curve draws." and "so we do not reproduce their result." |
| Say what the evidence can and cannot show | "On Treasuries an $R^2$ near 1 means nothing: three coefficients fit ten average returns that lie almost on a line in maturity." Every price carries Fama–MacBeth and Shanken $t$-statistics, the sample and an $R^2$ interval. |
| Don't skip steps in derivations | The cut-off in three lines from $(1 - \omega_{\text{bond}})(P_t - E_t) > \chi E_t$; $w^I_t$ in both regions with the intermediate fraction; the log SDF and its first-order form; the beta shrinkage written as a product of two ratios. |
| Graduate rigour comes in gradually | Part XVI is ●●●: continuous-time dynamics, the Euler equation with $\sigma_{C,t}\sigma_{R,t}$, two-pass tests with Shanken errors, each read in words ("Slack, $w^I_t$ changes little, so the premium is nearly flat"). |
| Papers in our own words | "He & Krishnamurthy motivate it by moral hazard: households want the managers' own money at stake (pdf p. 9)." No text, figure or table is copied; Table 3 and the test results are recomputed and set beside the papers' numbers, named as theirs. |

## Numbers in the prose

All tests are in `tests/chapter58-numbers.test.ts`. The model rows use Table 2's parameters through
`intermediaryModel.ts`; the data rows use the committed series through `intermediaryFactors.ts`. The papers'
own numbers (named as theirs) and pdf, table and equation numbers are citations and are not recomputed.

| Number(s) | Where | Test |
|---|---|---|
| 7.0% (June 2007), 2.2% (Feb 2009), lowest month of 1970–2018 | Hook | hook: the capital ratio and the two leverage measures |
| market leverage 14.2 (2007Q2) and 37.7 (2009Q1) | Hook | same |
| book leverage 45.0 and 28.1 | Hook | same |
| cut-off 9.1%; ring at 15% with premium 3.20%; after the loss 5%, premium 4.76%; Sharpe 0.35 → 0.51 | Intuition, Try this | intuition: the Premium and Shock views |
| $\chi = 8$: cut-off 4.8%, slack at 5%, premium 3.24% | Intuition, Try this | same |
| seed 1: constraint first stops binding after 64 months | Intuition, Try this too | same |
| Table 2 values ($\chi = 4$, 0.6, 1.84%, 9%, 5%, 2, 1.3) | Formalisation | formalisation: Table 2, the cut-off and the intermediary weight |
| $0.4/4.4 = 9.1\%$ | Formalisation, quiz 1, recap | same |
| $w^I_t$ = 2.2 at the cut-off, 2.04 at 15%, 4.0 at 5% (also quiz 1) | Formalisation | same |
| $\sigma_{R,t}$ from 9.2% to 9.6% for shares 4%–60% | Formalisation | formalisation: the premium, its approximation and the return volatility |
| premium 2.34% (60%), 3.20% (15%), 9.11% (2%); approximation 3.51% (15%) | Formalisation | same |
| seed 1, 100,000 years, 1,000 years of burn-in | Formalisation | formalisation: region averages from one seeded path |
| shares 66.1 / 33.9%; premium 3.43 / 3.14 / 3.98%; Sharpe 0.37 / 0.34 / 0.43; rate 0.62 / 0.87 / 0.13%; premium above 6% in 1.47% of months | Formalisation, table | same |
| $\phi_\eta = 0.945$ on 1970–2012 | Formalisation | formalisation: the two factors, the vintage and their correlation |
| rebuilt $\mathit{LevFac}$ correlates 0.668 with the published factor, 1970–2012 | Formalisation | same |
| the two factors correlate 0.14, 1970–2012 | Formalisation | same |
| 25 portfolios: capital 0.050 (1.80, 1.61), $R^2$ 0.445 [0.04, 0.79]; leverage 0.127 (2.90, 2.25), 0.625 [0.13, 0.83]; 1970Q1–2012Q4 | Formalisation, table | formalisation: the two-pass tests |
| Treasury zeros: capital −0.122 (−2.13, −1.56), 0.999; leverage −0.116 (−0.91, −0.58), 1.000; 1986Q1–2012Q4 | Formalisation, table | same |
| $\lambda_\eta/\sigma^2_{\eta^\Delta} = 3.07$ | Formalisation | formalisation: the SDF loading and the non-traded factor |
| leverage price 51.0% a year; variance ratio 4.39; traded price 2.91% a quarter, 11.6% a year; capital ratio 1.37 | Formalisation | same |
| capital with the market: slope 19.9% a year, $R^2$ 0.44; small growth $\beta$ −0.08, error −5.4%; small value 0.23, +2.0% | Playground, Try this | playground: the SMLPlot capital-beta preset |
| capital alone: slope 0.2%, $R^2$ 0.00, betas 0.49 to 0.84 | Playground, Try this | same |
| leverage: 51.0% with the market, 52.6% without, $R^2$ 0.62 both; betas −0.05 to 0.11 | Playground, Try this too | same |

Quiz 3 (40% a year, a ratio of 4, 10%) is a made-up example and has no data behind it.
