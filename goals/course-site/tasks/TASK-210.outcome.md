# TASK-210 outcome: Chapter 60, CIP violations and capital regulation

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: on the branch rebased
  onto `origin/main` (`0e6d1ff`), `npm ci` exits 0; `npm test` exits 0 with "Test Files 132 passed (132)" and "Tests
  1728 passed (1728)", `tests/notation.test.ts` and the new `tests/chapter60-numbers.test.ts` (15 tests) included;
  `npm run build` exits 0, and `astro check` prints "Result (367 files): - 0 errors - 0 warnings".
- [x] `npm run screenshots -- 60-cip-violations-and-capital-regulation` passes in both themes at desktop and phone size,
  and I inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and
  `light-phone`. I inspected the full-page phone image, and element shots of both widgets in both themes at 1280px
  and 360px, the two tables at phone width, and the widget with a positive basis (the loop reversed). The first phone
  shots showed readout values that wrapped and a top amount line that ran into the corner dots; both were fixed
  before the final run (see Summary). A Playwright check found no display formula wider than its column at 360px or
  375px after the wide ones were broken into lines.
- [x] `npm run clickthrough -- 60-cip-violations-and-capital-regulation` passes and reports every widget of the
  chapter. Evidence: exit 0 and two ✓ lines, one per `CIPArbitrage` on the page, each "24 actions at 1280px, 24
  actions at 360px", over the five sliders, the three tenor options and the trade-date select.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 22 Hook,
  40 Intuition, 59 Formalisation, 268 Playground, 282 Check yourself, 308 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command prints "no hex colours".
- [x] `CIPArbitrage` and the prose numbers compute through `cip.ts`, and the panel is seeded through
  `src/lib/math/rng.ts`. Evidence: the widget imports only `cipArbitrageSample.ts`, which calls `cipForward`,
  `roundTrip`, `forwardPremium`, `basis`, `contractDates`, `crossesQuarterEnd`, `balanceSheetCost` and
  `netArbitrageProfit`. The prose's panel numbers come from `simulateBasisPanel(60)`, which draws from `normalRng`
  in `src/lib/math/rng.ts`. `tests/chapter60-numbers.test.ts` recomputes every number (table below).
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,943 words from
  `awk 'NR>8' src/content/chapters/60-cip-violations-and-capital-regulation.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199, TASK-201 and TASK-209; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Chapter 60, `src/content/chapters/60-cip-violations-and-capital-regulation.mdx`, with its widget, the
widget's helper and a numbers test:
- `CIPArbitrage` (`src/components/plots/CIPArbitrage.tsx`): the round trip on one dollar of notional as four labelled
  arrows in a time-by-currency frame (dollar lane on top, foreign-currency lane below, date 0 and date $n$ on the x
  axis, labelled with the settlement and maturity dates). Each arrow runs from where cash leaves to where it comes in
  and carries its cash flows with a sign, so colour never separates inflows from outflows. Borrowing and lending legs
  use `--c-rf`; currency swaps use the text colour, solid for spot and dashed for forward. A dashed vertical line marks
  the quarter end when the contract crosses it. Sliders for $y^{\mathrm{USD}}$, $y$, the basis, $\mathit{LR}$ and
  $\mathit{ROE}$; a `Segmented` for one week, one month or three months; a `Select` of six trade dates around 30 June
  2016. The readout gives the forward, the forward premium, the basis, the gross profit, the profit at $n$ per dollar,
  whether the contract crosses the quarter end, the balance-sheet cost, the net profit and whether a bank trades, one
  quantity per row. No animation, so `prefers-reduced-motion` has nothing to change. The chapter uses it twice: at the
  library's three-month defaults, and in the Playground at one week, 21 June 2016, a basis of −20 bp.
- `src/components/plots/cipArbitrageSample.ts`: `CIP_DEFAULTS`, `TRADE_DATES` and `cipView`, shared by the widget
  and the test, as other chapters' `*Sample.ts` helpers are.
- `tests/chapter60-numbers.test.ts`: recomputes every library number in the prose.

**How the quarter end enters the widget.** The library gives the cost $\max(\mathit{LR}, \mathit{RWC}) \times
\mathit{ROE}$ and whether a contract crosses a quarter end, but no rule that links the two. The widget's bank reports
its leverage ratio on the quarter's last day, as European banks have since 2015 (pdf p. 28). A contract on its books
that day pays the full annual $\mathit{LR} \times \mathit{ROE}$; one gone by then pays nothing. This is a stated
shortcut, written in the helper's comment and the widget caption. It turns the trade-date `Select` into the
mechanism of the quarter-end spike (Playground: −20 bp nets +20.3 on 21 June and −9.7 on 22 June).

**Chapter.** It covers, in order: parity as a no-arbitrage condition and the quote convention; the forward premium in
logs and from forward points; the basis exactly (eq. 3) and in logs (eq. 4), with the step from one to the other and
the curriculum's form once $\rho = \tfrac1n(f - s)$; the synthetic dollar rate; the four legs and their cash flows for
a negative basis, with the profit $-(1 + y^{\mathrm{USD}})x/(1 + y + x) \approx |x|$ derived; bid–ask quotes;
Table 1's means before and after 2007, as theirs; the leverage-ratio arithmetic (pdf p. 27) and the risk-weighted
charge (pdf pp. 28–29, Table 5), and the profit net of them; the quarter-end mechanism, the crossing rule and the
regression of eq. (16) on the seeded panel beside Table 6, as theirs, plus the term spread of eq. (18) beside Table
7; the link to Chapter 59. The Recap ends Part XVI with one sentence each on Chapters 58, 59 and 60, and the Next up
names Chapter 61, *Demand systems*, by title only. Chapters 40, 58 and 59 are merged; 40 and 59 are linked, and 58 and
59 are named by title in the Part XVI recap.

**Reading.** I opened `DuTepperVerdelhan2018.pdf` (NBER WP 23170; cited as the 2018 *Journal of Finance* article) and
read pdf pp. 10–14, 21, 26–30, 32–36, 63, 67–69. Every fact from it names its pdf page. Their estimates are named as
theirs; every other number is read from library output.

**Symbols.** One replacement: the curriculum's $y^{\$}_{t,t+n}$ is $y^{\mathrm{USD}}_{t,t+n}$, as in §3 (a dollar sign
cannot go inside math in MDX); the prose says so. The paper's regression symbols $\alpha_i$, $\beta_1$–$\beta_3$,
$\gamma_1$, $\gamma_2$ are §3's $a_i$, $b^{\mathrm{Q}}$, $b^{\mathrm{Q}}_{07}$, $b^{\mathrm{Q}}_{15}$, $b_{07}$,
$b_{15}$; the prose says so. Every symbol the chapter uses already has a §3 row (added by TASK-207), so
`docs/STYLE_GUIDE.md` is unchanged.

**Curriculum mismatches (reported, not edited).** The Key math writes $y^{\$}$ inside math, which §5 forbids.
Otherwise the entry matches: the curriculum's basis is eq. (4) with $\rho = \tfrac1n(f - s)$.

**Deviations.** None from the spec. The widget's readout shows values in "bp" and "FC", with the unit "a year"
stated once in the caption, so no readout line wraps at 360px.

**Where jobs ran.** Everything on the MacBook: `npm ci`, `npm test`, `npm run build`, `npm run screenshots`,
`npm run clickthrough` and the Playwright checks, all on seeded simulations. Nothing read CRSP, option or tick data,
and no job went to the cluster or the CEMFI PC.

**Verified revision.** The branch rebased onto `origin/main` `0e6d1ff`; all Verify commands were rerun after the rebase.

**Follow-ups.** None needed.

## Numbers in the prose

All from `tests/chapter60-numbers.test.ts` (describe blocks: example, costs, dates, widget, panel).

| Number in the prose | Source | Test |
|---|---|---|
| $S_t = 100$, forward 99.65, $y^{\mathrm{USD}} = 1\%$, $y = -0.1\%$; $n = \tfrac1{52}, \tfrac1{12}, \tfrac14$ | `DEFAULT_QUOTES`, `TENOR_YEARS` | quotes: S = 100 … |
| $\rho$ = −140.2 bp (logs), −140.0 (points); parity needs −109.5 | `forwardPremium` | forward premium −140.2 … |
| Basis −30.7 bp, exact and logs; synthetic rate 1.311% | `basis`, `syntheticDollarRate` | basis −30.7 … |
| Owe 1.00249, receive 1.00326, profit 0.00077 per dollar, 31.1 bp a year | `roundTrip` on `DEFAULT_QUOTES` | round trip: owe 1.00249 … |
| 3% × 10% = 30 bp; quiz 5% × 12% = 60 bp | `balanceSheetCost` | leverage ratio: 3% × 10% … |
| 0.22% (2006 inputs), 4.89% (2015 inputs), 48.9 bp | `balanceSheetCost` with Table 5 inputs | risk-weighted charge … |
| 21 June 2016: settles 23 June, matures 30 June, no cross; 22 June: 24 June, 1 July, crosses | `contractDates`, `crossesQuarterEnd` | one week traded 21 June … |
| Widget defaults: three months, 1%, −0.10%, −31 bp; owe 1.00249, get 1.00327, profit 0.00078, 31.4 bp, needs 30, nets 1.4, trades | `cipView(CIP_DEFAULTS)` | defaults: three months … |
| Playground: −20 bp nets 20.3 (21 June); crosses, costs 30, nets −9.7 (22 June); −30 bp nets +0.4 | `cipView` | playground: −20 bp … |
| Three months: every trade date crosses | `cipView` over `TRADE_DATES` | every trade date crosses … |
| Seed 60; CHF, DKK, EUR, GBP, JPY, NOK, SEK; 3 Jan 2000–15 Sep 2016; 4,359 days; 30,513 observations | `simulateBasisPanel(60)` | seed 60, seven currencies … |
| Planted 15 and 35 bp (1w), 4.5 and 8 (1m) | `DEFAULT_PANEL_PARAMS` | planted jumps … |
| Eq. (16): −0.09 (0.17), 15.37 (0.36), 34.85 (0.83) | `quarterEndRegression(panel, '1w')` | eq. (16), one week … |
| Eq. (17): −0.09 (0.10), 4.62 (0.20), 8.45 (0.44) | `quarterEndRegression(panel, '1m')` | eq. (17), one month … |
| Eq. (18): −4.36 (0.28), −8.12 (0.61) | `termSpreadRegression(panel)` | eq. (18), term spread … |

Citations, not recomputed: Table 1's means (−2.5, −21.6, −20.6; DKK −1.0, −60.5; JPY −3.7, −25.5), the 11 to 19 bp
of repo profits (pdf p. 21), Table 5's printed 4.88%, Table 6's Libor columns and Table 7's 2.390 and 9.476, and page
and equation numbers.

## Voice review

| Rule of §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Intuition shows the loop in `CIPArbitrage` ("You owe 1.00249 dollars at maturity and the loop brings back 1.00327") before eq. (1) appears. |
| Data before theory, where we can | The data are licensed, so the Hook opens with the paper's facts: "the three-month basis averages −2.5 basis points a year across the ten currencies in 2000–2006. It averages −21.6 in 2007–2009 … and −20.6 in 2010–2016". |
| One idea per section | Each Formalisation subsection carries one step: parity, the forward premium, the basis, the round trip, why the gap opened, quarter ends, limits to arbitrage. |
| Start with a question the reader has | "If a bank can borrow at one rate and lend, risk-free, at a rate 20 basis points higher, why doesn't the gap close?" |
| Write to one reader, as "you" | "Suppose you run a bank's funding desk and need dollars for three months." |
| Give the honest version | "Our regression finds what we planted, which checks the estimator, not the world." |
| Say what the evidence can and cannot show | "Our standard errors are much smaller than theirs because our daily shocks are independent, while real bases are persistent." |
| Don't skip steps in derivations | The forward premium from the log of eq. (1), the log basis from eq. (3) step by step, and the profit $-(1 + y^{\mathrm{USD}})x/(1 + y + x)$ from $(S_t/F_{t,t+n})^{1/n}$ are written out. |
| Graduate rigour comes in gradually | Part XVI is ●●●: panel regressions with interactions and fixed effects, each coefficient read in words ("$b^{\mathrm{Q}}_{07}$ the extra jump from 2007"). |
| Papers in our own words | "Before the crisis, global banks borrowed and lent across currencies in the interbank market and kept parity (pdf p. 26)." No text, figure or table is copied; the cash-flow arrows are our own layout. |
