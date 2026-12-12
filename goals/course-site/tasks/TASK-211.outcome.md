# TASK-211 outcome: Part XVI read-through

## Acceptance

Verified revision: `b3fffc1` (`origin/main`, with chapters 58 to 60 and the TASK-212 data merged). The branch holds
only this file on top of it. Every check ran on the MacBook: nothing reads CRSP, option or tick data, and the widgets read closed forms,
seeded simulations or committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0 ("added 439 packages"). `npm test` exit 0: `Test Files  132 passed (132)`,
  `Tests  1744 passed (1744)`.
  `npm run build` exit 0: `Result (367 files)`, `0 errors`, `0 warnings`, `1 hint`, `61 page(s) built`. The hint is
  the unused `Matrix` import in `src/lib/finance/news.ts`, already reported as #88.
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 58, 59, 60, 7 and 17.
  Evidence: all ten commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report: chapter 58, `13 actions at 1280px, 13 actions at 360px` for IntermediaryModel and `29`
  for the SMLPlot copy; chapter 59, `10` for SlowCapital and `12` for each LiquiditySpiral copy; chapter 60, `24` for
  each CIPArbitrage copy; chapter 7, `14` and `27`; chapter 17, `8` and `29`. Every count is the same at both widths.
- [x] The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a
  `## Sign-off` section.
  Evidence: sections 1 to 4, the table in section 4, and `## Sign-off` below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: before the commit it printed nothing (exit 0); after it, `goals/course-site/tasks/TASK-211.outcome.md`.

### What I looked at

- All three chapters line by line, the Part XVI rows of `docs/STYLE_GUIDE.md` §3, the Part XVI entries of
  `docs/CURRICULUM.md` and `src/data/curriculum.ts`, the outcomes of TASK-208 to TASK-210, and the code:
  `src/lib/finance/intermediaryModel.ts`, `intermediaryFactors.ts`, `liquiditySpirals.ts`, `slowCapital.ts`,
  `cip.ts`, the helpers `intermediarySample.ts`, `liquiditySpiralSample.ts`, `slowCapitalSample.ts`,
  `cipArbitrageSample.ts`, the five widgets, and the diff of `SMLPlot.tsx` in #219.
- The built pages at 1280px and 360px in both themes, through a Playwright script in `/tmp` that served `dist/` with
  the repo's own `withPreview` and captured each of the seven Part XVI widget copies in all four combinations (28
  captures, no console error, no horizontal overflow). I opened eight: IntermediaryModel "Premium" (light desktop) and
  "Shock" at 64 months (dark phone), the SMLPlot copy (light desktop), SlowCapital (light desktop), LiquiditySpiral
  after three loops (dark phone), and both CIPArbitrage copies (light desktop; 22 June at −30, dark phone). In
  element captures the sticky site header covers part of the plot; that is the capture, not the page.
- The same script drove every state the "Try this" paragraphs name, at 1280px and at 360px, and read the readouts.
  All match the prose at both widths. Chapter 58: cut-off 9.1%, 4.76% and Sharpe 0.51 after the loss; at $\chi = 8$,
  cut-off 4.8%, "slack" and 3.24%; in "Shock", "binds" at month 63 and "slack" at month 64; capital factor 19.9% a
  year, $R^2$ 0.44, small growth $-0.08$ and $-5.4\%$, small value 0.23 and +2.0%; factor alone 0.2% and 0.00;
  leverage 51.0% with the market and 52.6% alone, $R^2$ 0.62. Chapter 59: 0.225 can trade, gap $-6.64$, overshoot
  +0.75 at $t = 26$, $\kappa$ 0.074 and 0.296 at $k = 8$, half-life 9.3; at $\eta_1 = -5$ still 120, at $-6$ 86.14;
  the Playground copy 81.03, 0.0545 = 0.0330 + 0.0161 + 0.0023 + 0.0030, back to 120 at $\eta_1 = 50$, and at
  $\theta = 0$ a margin of 11.63 and a price of 120 from $\eta_1 = -200$ to 200. Chapter 60: 31.4 bp, \$0.00078, net
  +1.4 bp, "trades"; −9.7 at a basis of −20; the Playground copy +20.3 on 21 June, "yes", −9.7 on 22 June, +0.4 at
  −30, and at three months "yes" on both dates. `npm run clickthrough` moved every other control at both widths, and
  the numbers tests of chapters 58 to 60 pin the rest of the prose values.

## 1. Voice at the ●●● level

The Part works for a reader who starts from zero, if they have read its prerequisites (Chapters 17 and 26 for 58;
Chapters 5 and 7 for 59; Chapters 40 and 59 for 60). Each chapter opens with a fact and a question in plain words
before any symbol: two leverage measures that move in opposite directions in 2008; prices that fall without news and
come back; a riskless loan that costs two prices. Each Hook names where its numbers come from: Chapter 58 names He,
Kelly & Manela's series and the Financial Accounts, and later says which papers' data it cannot publish (lines
224–227, 263–264); Chapters 59 and 60 say every number of ours comes from a model or a seeded simulation. Every
paper number names its pdf page. The Intuition sections
give the picture first: the capital share that crosses a cut-off, a seller who meets only the few investors who are
present, one dollar going around a loop. New terms are bold at first use.

The level suits the three dots. Chapter 58 uses continuous time (a Brownian motion, an Euler equation with
$\sigma_{C,t}\sigma_{R,t}$) and gives a plain reading after each result ("Slack, $w^I_t$ changes little, so the
premium is nearly flat"). Chapter 59 derives the value-at-risk margin, the customers' demand and Brunnermeier &
Pedersen's Proposition 4 line by line, and reads the geometric series as loops of the spiral. Chapter 60 writes the
round trip as a table of cash flows and derives the exact and log forms of the basis. Each chapter says where it
renames a paper's symbol and why.

Places that slow a beginner:

- Chapter 58 uses "the Financial Accounts" in the Hook (line 29) and explains them only at line 206, as the Federal
  Reserve's Financial Accounts (change 5).
- Chapter 58 goes from $\log M_{t+1}$ to "to first order, linear in the growth of the capital ratio and the return on
  wealth" in words (lines 187–189). The one line of algebra, $M_{t+1} \approx \delta(1 - \gamma g_\eta - \gamma g_W)$,
  is not written, though this is the step from the model to the test (change 5).
- Chapter 58's "Try this too" (line 76) says the constraint first stops binding "after 64 months". The readout shows
  years to one decimal, so months 63 and 64 both read "5.3"; the reader can see the switch from "binds" to "slack"
  but not the number 64 (change 5).
- Chapter 59's callout (lines 16–17) credits Chapter 7 with $\tfrac{1}{\gamma}\Sigma^{-1}\mu$. Chapter 7 writes
  $w = \eta\,\Sigma^{-1}\mu^e$ and has no $\gamma$. TASK-202 found the same sentence in Chapter 57, which now reads
  "holds the risky assets in the proportions $\Sigma^{-1}\mu^e$ … With risk aversion $\gamma$, the amount is
  $\tfrac{1}{\gamma}\Sigma^{-1}\mu^e$" (change 3).
- Chapter 60 gives two neighbouring examples. The widget opens at a basis of exactly −31 bp and shows 31.4 bp and
  1.00327 (line 52–53). The Formalisation uses the library's quotes, a basis of −30.7, and shows 31.1 bp and 1.00326
  (line 153). Both are right, but the text never says the inputs differ (change 6).
- Chapter 59's callout names Chapters 5 and 7, while its frontmatter and the curriculum list only 7. Chapter 54 does
  the same (callout 3, 4 and 50; prerequisites 3 and 50), so I leave it.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `IntermediaryModel` "Premium" (58) | He & Krishnamurthy's Table 2 economy with $\chi$ set by the slider; the constraint binds below $(1 - \omega_{\text{bond}})/(1 + \chi - \omega_{\text{bond}})$ | Yes. The shaded region and the dashed cut-off move with $\chi$; the premium is flat to the right of the cut-off and steep to the left; the dashed approximation $\gamma w^I_t\sigma^2_{R,t}$ overstates the level and keeps the shape. |
| `IntermediaryModel` "Shock" (58) | the loss takes $E_t/P_t$ from 15% down; the economy then runs monthly with seeded shocks | Yes. The capital share climbs back as specialists earn the high premium, and the premium falls as it crosses the cut-off. "New seed" draws a new path (the click-through pressed it at both widths). |
| `SMLPlot` `capitalBeta` (58, Playground) | 25 size–B/M portfolios, quarterly 1970Q1–2012Q4, Fama–MacBeth with an intercept, market part taken off | Mostly. The line, the pricing errors, the factor and market switches and the $R^2$ interval teach the test. But with the market the ringed dot sits at its average less its market part, while the readout's "Its average" shows the raw average: small growth shows 1.9% a year beside a dot at about −2.6% (change 7). |
| `SlowCapital` (59) | Duffie's market after a supply shock of 2; solid the chosen $k$, dotted the second path, dashed the fitted decay | Yes. The drop, the overshoot at date 26, the shrinking ripples and the half-life line are all visible; $q = 0.95$ deepens the drop to −43.63 and stretches the half-life to 17.4 periods. |
| `LiquiditySpiral` (59, Intuition) | Brunnermeier & Pedersen's example; filled stable and hollow unstable equilibria; the loops panel shows $\partial P_1/\partial\eta_1$ after each loop | Yes. The star of positions, the supply line and three crossings make the two stable equilibria visible; at $\eta_1 = -6$ the liquid one is gone; "Add loop" climbs toward the full effect. |
| `LiquiditySpiral` $x_0 = 2$ (59, Playground) | the same with 2 shares held from time 0 | Yes. The readout splits the response into the direct part, the two spirals and their interaction; "Informed" turns the margin spiral negative. |
| `CIPArbitrage` (60, Intuition and Playground) | the four legs of the round trip, profit at mid quotes, a leverage-ratio charge when the contract is on the books at the quarter end | Yes. The arrows show the cash flows; the 22 June contract crosses the dashed quarter-end line and the 21 June one does not; at three months every date crosses. |

**Readout rows whose label does not name what they count** (change 7).

- `SMLPlot` `capitalBeta` (58): "Its average $\bar R^e_i$" is the raw average, not the dot's height when the market is
  in the model.
- `LiquiditySpiral` (59): "Both spirals" is the interaction term (0.0030 in the Playground), not the two spirals
  together (0.0214); "After the loops shown" does not say how many loops.
- `CIPArbitrage` (60): "A bank" shows "trades" or "stays out"; it names no quantity. The Playground "Try this"
  (line 276) also says "the bank stops", where the readout says "stays out".

Every other readout row names its quantity and unit.

## 3. Reuse without forking, and one notation

**Libraries.**

- The He–Krishnamurthy economy lives only in `intermediaryModel.ts` (ODE solve with `ode.ts`, root finding with
  `rootFind.ts`, shocks with `normalRng`). `intermediarySample.ts` calls `solveHk`, `riskPremiumApprox` and
  `capitalShockPath`; the widget reads `cutoffShare` from the solution and restates no formula.
- Two-pass tests go through `crossSection.ts`: `intermediaryTest` calls `timeSeriesRegressions`, `famaMacBeth`,
  `crossSectionalRegression` and `shankenCorrection`, and the $R^2$ interval is Chapter 28's
  `r2ConfidenceInterval`. The mimicking portfolio is `mimicking.ts`'s `mimickingPortfolio`. The one `solve` call
  (line 396) turns prices of risk into SDF loadings, $b = \Sigma_f^{-1}\lambda$, Chapter 26's identity.
- Regressions go through `ols.ts`: the AR(1) of the capital ratio (`intermediaryFactors.ts` line 146), the decay-rate
  fit of `slowCapital.ts`, and the quarter-end regressions of `cip.ts` (line 548, White errors on date means).
  `slowCapital.ts` takes the half-life from `var.ts`'s `halfLife`; `liquiditySpirals.ts` takes $\Phi^{-1}$ from
  `normal.ts`.
- One `SMLPlot` component. #219 added an optional `capitalBeta` prop and a `CapitalBetaPlot` function; the only
  changed line of the old code is the signature. `BetaPlot` and `FittedPlot` are as before, and chapters 7 and 17
  pass their screenshots and click-through with 14 and 27, and 8 and 29, actions at both widths.
- No duplicate loading code. The SMLPlot copy loads its three series with one `useSeriesData` call; the other Part
  XVI widgets load no data.

**Symbols used two ways.** I checked $m$, $\eta$, $\Lambda$, $W$, $x$, $y$, $\theta$, $\rho$, $q$, $S$, $\kappa$,
$\phi$, $\gamma$, $\lambda$, $a$, $b$, $n$, $Z$ and $\delta$.

- Consistent and covered by §3: $m_{t+1}$ is the log SDF and Chapter 59's margins always carry a sign, $m^\pm_1$;
  Chapter 58's $\chi$ replaces the paper's $m$ and says why. $\eta_t$ is Chapter 58's capital ratio ("not the SDF
  intercept of Chapter 22") and Chapter 59's $\eta_1$ a shock "in dollars (not a ratio)". $W_t$ is aggregate wealth
  in Chapter 58 and speculators' capital in Chapter 59, both a wealth, and Chapter 58's household wealth carries $H$.
  $x_t$ is Chapter 59's position ("not a predictor") and $x_{t,t+n}$ Chapter 60's basis, kept apart by the two-date
  subscript. $y$ in Chapter 60 always carries USD, syn or the two-date subscript. Bare $\theta$ is Chapter 59's ARCH
  loading ("not a GMM parameter"). $q$ is Chapter 59's share of inattentive investors, which it says, and Part XV's
  size $q_t$ is dated. $S_t$ is Chapter 60's spot rate, which it says, and Part XV's $S_i$ carries a fund index.
  $\kappa$ is Chapter 59's decay rate ("not the Campbell–Shiller constant of Part II"). $\phi_\eta$ (58) and $\phi_1$
  (59) carry subscripts; Chapter 59's bare $\phi$ is Chapter 5's. $\gamma$ is risk aversion in all three, relative
  in 58 and absolute in 59, as each model needs. $\lambda_\eta$ is a premium per unit of beta, and Chapter 58 says it
  is not Chapter 38's. $a$ is Chapter 59's arrival probability (which it says) and Chapter 60's fixed effect $a_i$;
  Chapter 60's $b$ carry labels. $n$ in Chapter 60 sits in the two-date subscript, which it says. $Z_1$ is "a number,
  not the characteristics matrix of Chapter 32".
- **$\Lambda_t$ (change 4).** Chapter 58 writes $\Lambda_t$ for the intermediaries' marginal value of wealth (line
  176). Chapter 59, the next chapter, writes $\Lambda_t$ for illiquidity (line 84) and says it is "not the matrix of
  prices of risk of Part XII", but not that it is not Chapter 58's $\Lambda_t$. §3's row says each chapter says which
  it means; Chapter 59 should name Chapter 58's meaning, the one the reader has just met.
- **$\rho$ (change 4).** Chapter 58 tells the reader that $\rho$ is "a Campbell–Shiller constant" and renames He &
  Krishnamurthy's $\rho$ for that reason (lines 93–95). Chapter 60 then writes $\rho_{t,t+n}$ for the forward
  premium (line 88) without a word. §3 allows it (the two-date subscript), and Chapter 60 does say so for $n$ (line
  66); it should say so for $\rho$ too.

**Data and curriculum lines** (change 8). The chapter workers reported these and left them, as their specs said.
`docs/CURRICULUM.md` lists "He, Kelly & Manela (2018)" for Chapter 58, which cites the 2017 *Journal of Financial
Economics* article; Chapter 58's Data line lacks `gsw-svensson-parameters`, which its Treasury test reads. Chapter
59's Widgets line describes `LiquiditySpiral` as "a seeded shock, rising margins, forced sales and the price path";
the widget is the price–quantity plane with the star and a loop button, and nothing in Chapter 59 is seeded, though
its Data line says "simulated (seeded)". Chapter 60's Key math writes `y^{\$}` inside math, where the chapter writes
$y^{\mathrm{USD}}$. `src/data/curriculum.ts` matches the titles of Chapters 58 to 61.

## 4. One voice, from Part XV to Part XVII

Part XVI reads in one voice: a "What you need from …" callout before each Hook; a Hook that ends on a question; a
Hook that names its sources; a "Try this" after every widget and a "Try this too" in every chapter; a key callout
after each Intuition; three quizzes each; one Further reading list each. Each chapter renames the papers' clashing
symbols in one place and says why. The chapters build on each other as the curriculum intends. Chapter 58 puts
intermediaries' capital into the SDF; Chapter 59 asks what scarce capital does to prices in one market, through slow
arrivals and margins; Chapter 60 finds the same friction in a riskless arbitrage and ties it back to Chapter 59
("In both, arbitrage uses capital", line 261).

**The bridges.** From Part XV: Chapter 57's "Next up" links Chapter 58 and describes it as pricing with the wealth of
financial firms, not households, which is what Chapter 58's Intuition does. Chapter 58's "Where this fits" links
back to Chapter 57. To Part XVII: Chapter 60's "Next up" names *Demand systems*, the title of Chapter 61 in
`src/data/curriculum.ts` (not merged, so a title is right). It is the only "Next up" in the Part that does not say
what the next chapter asks; the curriculum's goal line for Chapter 61 (each investor's demand curve, and how
inelastic demand for stocks is) gives the clause, and it follows from Chapter 60's own last paragraph on hedging
demand (change 2).

One break in form: the Part's closing summary. TASK-202 asked Chapter 57 for the form of Parts X to XIV, and it now
ends with "Part XV in three lines:" and three bullets, each a bold label and a linked chapter (lines 318–326).
Chapter 60 ends with a one-paragraph "**Part XVI in three lines.**" (lines 318–322) that names Chapters 58 and 59
only by title (change 2).

**Every sentence about another chapter.** Checked against the merged site and true: Chapter 5 has the half-life
$\log(1/2)/\log\phi$; Chapter 7 has the plot of average returns on betas that Chapter 58's Playground reuses (but see
change 3 for Chapter 59's formula); Chapter 8 has the Euler equation; Chapter 17 has the two-pass test; Chapter 18
the Shanken correction; Chapter 22 the SDF intercept $\eta_t$; Chapter 26 the linear SDF and $\lambda = \Sigma_f b$;
Chapter 28 the bootstrap $R^2$ interval; Chapter 32 the characteristics matrix $Z_t$; Chapter 35 the equity premium
that consumption struggles to price; Chapter 37 a price of risk that rises in bad times; Chapter 38's $\lambda_\eta$
is a price per unit of variance; Chapter 40 defines the log yield; Part II has the Campbell–Shiller $\kappa$; Part XI
writes the maturity $n$; Part XII has the prices of risk $\Lambda_0$, $\Lambda_1$ (Chapter 43); Chapter 57 has
benchmarks moving prices; Chapter 59 has margins funded from capital; Part XVI opens with Chapter 58.

**Plain-text chapter names that should now be links.**

| Place | Names | Merged? |
|---|---|---|
| Chapter 58, "Next up" (`58-…mdx:348–349`) | *Slow-moving capital and liquidity spirals*, *CIP violations and capital regulation* | yes (59, 60) |
| Chapter 59, Hook (`59-…mdx:39`) | *Intermediary asset pricing* | yes (58) |
| Chapter 59, "Next up" (`59-…mdx:350`) | *CIP violations and capital regulation* | yes (60) |
| Chapter 60, "Part XVI in three lines" (`60-…mdx:318–319`) | *Intermediary asset pricing*, *Slow-moving capital and liquidity spirals* | yes (58, 59) |
| Chapter 60, "Next up" (`60-…mdx:324`) | *Demand systems* | no (61 not merged); stays a title |

One numbered reference is a method the reader may want to look up and is never linked: "Shanken's (Chapter 18)" in
Chapter 58 (line 243). Chapter 58's other unlinked numbers (Chapters 22 and 38) are notation asides, and every other
mention of a chapter in Part XVI either is a link or follows a link to the same chapter, as in Part XV.

**Sentences that send the reader to "the curriculum" or "the style guide".** None in the three chapters, their
quizzes, or their widgets' labels and captions.

## Sign-off

Part XVI does not yet read well in eight small places. Each is one task; none changes a number in the prose or a
library.

1. **Link the Part XVI chain.** Make each title a link in the course's form,
   `[Chapter 59](/empirical-finance-lbs/chapters/59-slow-moving-capital-and-liquidity-spirals/), *Slow-moving capital and liquidity spirals*`:
   in `src/content/chapters/58-intermediary-asset-pricing.mdx` ("Next up", lines 348–349) for Chapters 59 and 60, in
   `59-slow-moving-capital-and-liquidity-spirals.mdx` (Hook, line 39) for Chapter 58 and ("Next up", line 350) for
   Chapter 60. In `58-intermediary-asset-pricing.mdx`, line 243, link "Chapter 18" to
   `/empirical-finance-lbs/chapters/18-errors-in-variables-and-shanken/`.
2. **Chapter 60: close the Part in the form of Chapter 57, and say what Chapter 61 asks.** In
   `60-cip-violations-and-capital-regulation.mdx`, replace "**Part XVI in three lines.**" (lines 318–322) with "Part
   XVI in three lines:" and three bullets like Chapter 57's (lines 318–326): a bold label and Chapter 58 linked
   (risk premia nearly flat while intermediary capital is plentiful, steep once it is scarce), Chapter 59 linked
   (prices overshoot and recover slowly when capital arrives slowly; margins turn a small loss into a spiral), and
   "this chapter" (a riskless arbitrage stays open because balance sheets cost money, most at quarter ends). In "Next
   up" (line 324), add one clause on *Demand systems* from the curriculum's goal line: it models each investor's
   demand for stocks and measures how inelastic that demand is.
3. **Chapter 59: tie the callout to Chapter 7's symbols.** In `59-slow-moving-capital-and-liquidity-spirals.mdx`
   (lines 16–17), say as Chapter 57's callout now does that Chapter 7's investor holds the risky assets in the
   proportions $\Sigma^{-1}\mu^e$, and that with risk aversion $\gamma$ the amount is
   $\tfrac{1}{\gamma}\Sigma^{-1}\mu^e$; then the one-asset sentence.
4. **Two symbols the reader meets twice.** In `59-slow-moving-capital-and-liquidity-spirals.mdx`, line 85, say that
   this $\Lambda_1$ is a gap, not Chapter 58's marginal value of wealth $\Lambda_t$ nor Part XII's matrix. In
   `60-cip-violations-and-capital-regulation.mdx`, after line 91, say that $\rho_{t,t+n}$ carries two dates, so it is
   not the Campbell–Shiller constant $\rho$, as line 66 does for $n$.
5. **Chapter 58: three beginner steps.** In `58-intermediary-asset-pricing.mdx`: (a) line 29, write "the Federal
   Reserve's Financial Accounts" at first use; (b) after line 187, write the linearisation as one displayed line,
   $M_{t+1} \approx \delta\big(1 - \gamma\log(\eta_{t+1}/\eta_t) - \gamma\log(W_{t+1}/W_t)\big)$, before the words
   "linear in the growth of the capital ratio and the return on wealth"; (c) line 76, write "after 64 months, 5.3
   years", since the readout shows years.
6. **Chapter 60: the two examples and one word.** In `60-cip-violations-and-capital-regulation.mdx`, line 153, add
   that the widget opens at a basis of exactly −31 bp, so it shows 31.4 bp and 1.00327, where the library's quotes
   (−30.7) give 31.1 bp and 1.00326. Line 276, write "stays out" for "stops", as the readout does.
7. **Readout labels.** In `src/components/plots/SMLPlot.tsx` (Chapter 58's copy, line 371): with the market, add a
   row "Its dot, average less market part" showing `view.y[j]`, so the ringed dot's height is in the readout; keep
   "Its average" for the raw mean. In `LiquiditySpiral.tsx` (Chapter 59): rename "Both spirals" (line 205) to
   "Spirals together, extra" and "After the loops shown" (line 207) to "After {n} loops" with the count. In
   `CIPArbitrage.tsx` (Chapter 60, line 211): rename "A bank" to "The bank's choice". Check each readout at 360px.
8. **Curriculum lines for Chapters 58 to 60.** In `docs/CURRICULUM.md`: Chapter 58's Readings (line 795), write He,
   Kelly & Manela (2017); its Data line (794), add `gsw-svensson-parameters`. Chapter 59's Widgets line (803),
   describe `LiquiditySpiral` as the price–quantity plane with the speculators' demand, the customers' supply, the
   equilibria and a button that adds loops of the spiral; its Data line (805), write "model output (closed forms, no
   seed)". Chapter 60's Key math (812), write $y^{\mathrm{USD}}_{t,t+n}$ for `y^{\$}_{t,t+n}`.

## Summary

**What.** A read-through of Part XVI on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, five screenshot runs, five
click-through runs), first on `68966bf` and again on `b3fffc1` after `origin/main` moved (TASK-212
added data only; no Part XVI file and no cited line changed). Read the three chapters, the §3 rows, the curriculum entries and the Part's code;
captured every widget copy at 1280px and 360px in both themes; drove every "Try this" state at both widths; and
checked each sentence about another chapter against that chapter.

**Deviations.** I read the built site through `astro preview` (the repo's `withPreview`) and a Playwright script,
not `npm run dev`; the pages are the same. I opened 8 of the 28 widget captures (listed above); the screenshot and
click-through runs checked every page for console errors, KaTeX errors and overflow at both widths.

**Verified revision.** `b3fffc1`.

**Where jobs ran.** All on this MacBook: build, tests, screenshots, click-through and the Playwright checks. They
use closed forms, seeded simulations and committed data only, so nothing went to the cluster or the CEMFI PC.

**Proposed follow-ups.** The eight changes above, each one M-18 task routed to claude opus high. Open issue #88 (the
unused `Matrix` import) stays as it is.
