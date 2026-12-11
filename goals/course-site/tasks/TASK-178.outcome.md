# TASK-178 outcome: Part XIII read-through

## Acceptance

Verified revision: `e19e407` (`origin/main`, with chapters 47 to 49 and the Part XIII polish of #181 merged). The
branch holds only this file on top of it. Every check ran on the MacBook: nothing reads CRSP, option or tick data,
and the widgets read committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0. `npm test` exit 0: `Test Files  105 passed (105)`, `Tests  1239 passed (1239)`.
  `npm run build` exit 0: `0 errors`, `0 warnings`, `1 hint`, `50 page(s) built`. The hint is the unused `Matrix`
  import in `src/lib/finance/news.ts`, already reported as #88.
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 47, 48, 49, 8 and 35.
  Evidence: all ten commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report: chapter 47, `9 actions at 1280px, 9 actions at 360px` (EntropyBound) and `7` (HJBound
  `lognormal`); chapter 48, `12` (HorizonDependence); chapter 49, `11` for each of the three DividendStrips;
  chapter 8, `18` and `7`; chapter 35, `6` and `9`. Every count is the same at both widths.
- [x] The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a
  `## Sign-off` section.
  Evidence: sections 1 to 4, the table in section 3, and `## Sign-off` below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: before the commit it printed nothing (exit 0); after it, `goals/course-site/tasks/TASK-178.outcome.md`.

### What I looked at

- All three chapters line by line, the Part XIII rows of `docs/STYLE_GUIDE.md` §3, the Part XIII entries of
  `docs/CURRICULUM.md`, and the code: `entropy.ts`, `horizonDependence.ts`, `dividendStrips.ts`, the hooks
  `entropySample.ts` and `horizonSample.ts`, and the diff of `HJBound.tsx` in #173.
- The built pages at 1280px and 360px in both themes, through a Playwright script in `/tmp` that served `dist/` with
  the repo's own `withPreview` and captured each of the six Part XIII widgets in all four combinations (24 captures).
  I opened seven: EntropyBound (light desktop), HJBound `lognormal` (dark phone), HorizonDependence (light desktop,
  and long-run risk on dark phone), DividendStrips prices (light phone), from options (dark desktop) and premia with
  the slider moved right (dark phone). In element captures the sticky site header covers the top of the widget; that
  is the capture, not the page.
- The same script drove the states the "Try this" paragraphs name and read the readouts: EntropyBound with "Largest
  mean" and "With jumps" shows 0.0079, of which jumps 0.0029, against 0.0097; HorizonDependence on long-run risk
  shows 0.0629 and $H(60) = 0.0041$; DividendStrips at the mean shows 10.3% for the first 120 months, a slope of
  −0.99 points and the 42nd percentile, and the median of the option chain 11.08 against 11.20. All match the prose.
  `npm run clickthrough` moved every other control at both widths. The numbers tests of chapters 47 to 49 pin the
  rest of the "Try this" values and pass.

## 1. Voice at the ●●● level

The Part works for a reader who starts from zero, if they have read Chapters 8, 37 to 40, and for chapter 49,
Chapter 10. Each chapter opens with a number and a question: 0.55% a month for the market and 0.97% for small value
stocks; a stock premium 11.8 times the five-year spread; a near-dividend claim with twice the index's Sharpe ratio.
The Intuition sections give the idea before the algebra: entropy as the gap left by Jensen's inequality, entropy per
period as variances that add or pile up, the index as a stack of strips, like a coupon bond. Derivations come in
numbered steps (the entropy bound in five, the Alvarez–Jermann split in five, $H(n)$ in four), and pure algebra sits
in `<details>` blocks (the jump formula, the name $\mathcal{T}(n)$, the Vasicek case, the Euler-to-covariance step).
New terms are bold at first use. Every number from a paper is marked "their numbers, not ours" and every table that
sets paper and site side by side explains each gap.

Four places slow a beginner, and none needs a rewrite:

- Chapter 48's paragraph on the persistent jump model (lines 286–293) reconciles $\rho_U$, $\delta = 0.999$ against
  0.997 and the paper's short rate in the main text. A reader loses the thread just before the summary table
  (change 3).
- Chapter 49's paragraph on the Shiller rank (lines 311–317) says the readout "ranks distances from the centre". It
  ranks signed moves, not distances, and the paragraph does not say why zero move is the 42nd percentile (change 5).
- Chapter 49 writes the riskless rate three ways, and calls a monthly formula "annualised" (change 4).
- Chapter 48's opening callout gives the entropy bound as "0.0088 a month" with no sample, while Chapter 47's recap
  gives 0.0055 and 0.0097 (change 2).

Chapter 47 also keeps its reconciliation of the jump entropy, 0.0040 against the paper's 0.0051 (lines 135–140), in
the main text. It is short and ends with the number we use, so I leave it.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `EntropyBound` (47) | entropy of a model SDF against $\sigma$ of the normal part of $\log M$, with the mean log excess return as the bound | Yes. The dot crosses the line between 0.10 and 0.11 for the market, and "With jumps" lifts the curve with a thin dashed no-jump curve left behind, which shows entropy a variance does not see. |
| `HJBound` `preset="lognormal"` (47) | $\sigma(M)/\mathbb{E}[M]$ of the same lognormal SDF against the Sharpe ratio | Yes. At the same slider value it fails where EntropyBound passes, which is the chapter's point that neither bound contains the other. |
| `HorizonDependence` (48) | data $H(n)$ with a ±2 s.e. band, the ±0.001 band at 60 months, and six models with one persistence slider each | Yes. Readouts give both tests as pass or fail; the long-run-risk slider shows the narrow window, 0.87 to 0.91, the Playground names. At the power-utility preset the data sit flat at zero on the model's scale, which itself teaches the gap. |
| `DividendStrips` prices (49) | cumulative strip prices as a share of the index | Yes: 10.3% against Lucas's 33.9% for the first ten years. |
| `DividendStrips` from options (49) | put–call parity prices from a seeded, noisy chain, with their median | Yes. Single strikes scatter by about a month's dividend and the median lands near the model. |
| `DividendStrips` premia (49) | strip premia split into dividend and discount-rate risk, with the slope 120 − 1 | Yes. Moving the slider right turns the slope from −0.99 to +22.95 points; "Dividend risk only" freezes it. |

Small things, not defects: the three DividendStrips copies share one title, "The index as a stack of dividend
strips", whatever view they open on; the "From options" readout still lists the index $d_t - p_t$ and the Shiller
rank, which that view does not use; and the premia legend says "at mean x" where the slider says $x^D_t$. At 360px
the DividendStrips caption breaks the comma after "$\gamma = 2$" onto its own line (change 6).

## 3. Reuse, notation and the claims about other chapters

**Reuse without forking.** All as the spec asks:

- Entropy lives in `entropy.ts`, which itself reuses `entropy` from `optionBound.ts` (Chapter 15).
  `horizonDependence.ts` imports `lognormalEntropy`, `jumpEntropy` and the `Estimate` type from it, and
  `horizonSample.ts` takes the bound from `entropyBoundEstimate` with the `gsw` preset. The only "entropy" formulas
  in `horizonDependence.ts` are the model-specific ones (moving-average sums, Campbell–Cochrane's
  $\gamma(1 - \phi_s)/2$, and the persistent-jump intensity), which have no copy elsewhere.
- The Svensson curve lives only in `bonds.ts`. `entropy.ts` and `horizonDependence.ts` call `gswMonthlyCurve`; no
  Part XIII file mentions `tau1`, `tau2` or the betas.
- One hook per page, all on the shared `useSeriesData`. `entropySample.ts` (`useEntropyViews`, cached so the two
  islands of Chapter 47 compute once) and `horizonSample.ts` (`useHorizonData`) both load `ff3-monthly`,
  `ff25-size-bm-monthly` and `gsw-svensson-parameters`. That is two hooks for the same three series, but neither
  loads a file by hand and each builds a different view from the same library calls; I do not count it as
  duplicate loading code. `DividendStrips` reuses `useValuation` (`shiller-monthly`) from `persistenceSample.ts`.
  `acmSample.ts` (Part XII) also loads `gsw-svensson-parameters`.
- The `lognormal` preset of `HJBound` leaves chapters 8 and 35 as they were: #173 changes only the dispatch line and
  adds `LognormalView`; the simulated and `power-utility` views are untouched. Screenshots and click-through of
  chapters 8 (18 and 7 actions) and 35 (6 and 9 actions) pass.
- One layering point: `dividendStrips.ts` imports the `Valuation` type from `components/plots/persistenceSample.ts`,
  the only `src/lib` file that imports from `src/components`. It is a type import and harmless; I do not list it.

**Symbols used two ways.** I checked $L$, $M^{\mathrm{P}}$, $A_j$/$A_n$, $B$, $\rho$, $\theta$, $x_t$, $z_t$,
$P^{(n)}_t$, and the letters the chapters add.

- $L$ always has an argument, so it never reads as the lag count; Newey–West lags are written in words. $M^{\mathrm{P}}$
  and $M^{\mathrm{T}}$ are upright. Chapter 48 writes $\omega_j$ and $\Omega_j$, never $A_j$; Chapter 49 writes
  $A^D_n$, $B^{D,z}_n$, $B^{D,x}_n$, never the Part XII $A_n$, $B_n$. $\rho$ appears only as $\rho_U$; $\theta$ never.
  $x_t$ and $z_t$ appear only as $x^D_t$ and $z^D_t$. $P^{(n)}_t$ is the bond in Chapter 48 and $P^{D,(n)}_t$ the strip
  in Chapter 49, as §3 says. The §3 rows cover every symbol the three chapters use.
- $r$ in Chapter 49 means two things: the monthly riskless log rate in $Ke^{-rn}$ (lines 100–124 and the first quiz)
  and a log return in the `<details>` block (lines 177–180), next to $\Rf{r^f}$ for the same riskless rate everywhere
  else in the chapter. Chapter 15 writes parity with $\Rf{R^f_t}$. See change 4.
- "Term premium": Chapter 47 (lines 274, 297) and Part XII use it for long bonds; Chapter 49 (lines 227–228, 300, 307)
  uses it for the long strip minus the short strip. See change 4.
- "Slope" in Chapter 49 is both the premium gap of the equity term structure and the regression slope "on the
  cycle" in the table at line 300. The text names $b_{\Delta R}$ and keeps them apart; I leave it.

**Every sentence about another chapter.** Checked against the merged site and true: Chapter 8 has the HJ bound and
the pricing equation; Chapter 10 has the bubble term; Chapter 15 meets entropy as risk-neutral entropy inside the VIX
and has put–call parity; Chapter 35 has power utility and the puzzle; Chapter 37 measures the habit by the difference
$C_t - X_t$ and chooses Campbell–Cochrane's sensitivity function for a constant risk-free rate; Chapters 38 and 39 are
long-run risk and jumps; Part X is habits, long-run risk and disasters; Chapter 40 has the log holding return and
$y^{(n)}_t = -p^{(n)}_t/n$; Chapter 43 has the affine guess; Chapter 46 has the convenience yield of bills; Chapter 47's
table has 0.0088 (s.e. 0.0031) for ME1-BM5 from 1985-11, the number Chapter 48 uses. Part XIV opens with *Bayes
updating and priors* in `docs/CURRICULUM.md`. One doc is behind: `docs/CURRICULUM.md` lists Chapter 47's data as
`ff3-monthly`, `gsw-zero-coupon`, while the chapter uses `ff3-monthly`, `ff25-size-bm-monthly` and
`gsw-svensson-parameters` (#181 aligned Chapter 48's entry, not 47's). See change 7.

**Where a chapter names a merged Part XIII chapter by title only:**

| Place | Names | Merged? |
|---|---|---|
| Chapter 46, "Next up" (`46-…mdx:316–317`) | *Entropy bounds* | yes (47) |
| Chapter 47, "Next up" (`47-…mdx:359`) | *Horizon dependence* | yes (48) |
| Chapter 48, "Next up" (`48-…mdx:373`) | "Chapter 49, *Dividend strips and the equity term structure*" | yes (49) |
| Chapter 49, "Part XIII in three lines" (`49-…mdx:375–377`) | links both, but only line 377 adds the title | yes (47, 48) |
| Chapter 49, "Next up" (`49-…mdx:382–383`) | *Bayes updating and priors* | no (50 not merged); stays a title |

No other chapter names Chapters 47 to 49.

## 4. One voice, from Part XII to Part XIV

Part XIII reads in one voice: the same opening move, the same "Try this" style, three quizzes each, and the same
habit of citing the paper's page and marking its numbers as theirs. Chapters 47 and 48 share Backus, Chernov & Zin's
notation translation, their jump preset and the same 0.0040 against 0.0051 explanation, and 48 takes its bound from
47's library. The Part follows from Part XII: Chapter 46's "Next up" promises an entropy bound for stock and bond
returns, and Chapter 47 delivers it with the Part XII GSW curve for its long bonds and Chapter 46's convenience yield
as a caution; Chapter 48 turns Part XI's mean yield curve into a test of the SDF; Chapter 49 prices strips with the
affine method of Chapter 43. The bridge to Part XIV is one sentence in Chapter 49 and is true to the curriculum; the
turn from dividend strips to learning is abrupt, but that is the curriculum's order, not the chapter's. The gaps are
in the links (change 1): the chain 46 to 47 to 48 to 49 is named but not linked.

## Sign-off

Part XIII does not yet read well in seven small places. Each is one task; none changes a number.

1. **Link the Part XIII chain.** In `src/content/chapters/46-the-convenience-yield-of-treasuries.mdx` ("Next up",
   lines 316–317), `47-entropy-bounds.mdx` (line 359) and `48-horizon-dependence.mdx` (line 373), make each title a
   link in the course's form, `[Chapter 48](/empirical-finance-lbs/chapters/48-horizon-dependence/), *Horizon
   dependence*`. In `49-dividend-strips-and-the-equity-term-structure.mdx` (lines 375–377) give the Chapter 47 and
   Chapter 48 entries the same form (both with the title, or neither).
2. **Chapter 48: give the bound its sample.** In `48-horizon-dependence.mdx`, the opening callout (line 20) says
   Chapter 47 measures the bound as "0.0088 a month". Say which: "0.0088 a month for small value stocks since
   November 1985, when the GSW curve starts (0.0097 over 1926–2026)".
3. **Chapter 48: move the persistent-jump reconciliation into a `<details>` block.** In `48-horizon-dependence.mdx`,
   lines 288–291 (from "Two gaps explain this" to "long yields sit below short ones") explain why our 0.8380 and
   0.2366 differ from the paper. Put them in a `<details>` block, as the chapter does for the Vasicek case, and keep
   in the main text the paper's claim, our numbers and the conclusion (no persistence passes both tests).
4. **Chapter 49: one letter for the riskless rate, and two wordings.** In
   `49-dividend-strips-and-the-equity-term-structure.mdx`: (a) write $\Rf{r^f}$ for the monthly riskless log rate
   in the options section (lines 99–124) and the first quiz, instead of plain $r$, which the `<details>` block
   (lines 177–180) uses for a log return; (b) at line 99, "Write $S_t$ for the level of the index, its price $P_t$"
   reads as two things: say "$S_t$ for the level of the index, the same number as its price $P_t$"; (c) at line 194,
   the equity yield formula is per month but the text says "annualised": say it is per month and that the numbers
   are quoted times 12; (d) at lines 227–228 and in the table header (line 300), write "equity term premium", since
   Chapter 47 and Part XII use "term premium" for bonds. Update the §3 rows of $P^{D,(1:n)}_t$ and
   $\mathit{ey}^{(n)}_t$ in `docs/STYLE_GUIDE.md` in the same PR.
5. **Chapter 49: rewrite the Shiller-rank paragraph.** In `49-dividend-strips-and-the-equity-term-structure.mdx`,
   lines 313–317: say plainly that the model's dividend yield (1.14% at $\bar x^D$) is far below Shiller's average
   (3.76%), so the readout compares moves, not levels: the model's $d_t - p_t$ less its value at $\bar x^D$, ranked
   among Shiller's $d_t - p_t$ less its mean. Replace "ranks distances from the centre" (the moves are signed), and
   say why a zero move is the 42nd percentile rather than the 50th.
6. **DividendStrips caption at 360px.** In `src/components/plots/DividendStrips.tsx`, the caption's
   "Lucas: $\gamma = 2$, $\delta = 0.998$, …" breaks the comma after $\gamma = 2$ onto its own line at 360px. Reword
   the list so no comma follows inline math at a likely break, and check it at 360px.
7. **Curriculum entry of Chapter 47.** In `docs/CURRICULUM.md`, Chapter 47's **Data** line lists `ff3-monthly`,
   `gsw-zero-coupon`; the chapter uses `ff3-monthly`, `ff25-size-bm-monthly` and `gsw-svensson-parameters`. Align
   it, as #181 did for Chapter 48.

## Summary

**What.** A read-through of Part XIII on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, five screenshot runs, five
click-through runs). Read the three chapters, the §3 rows and the Part's code, captured every widget at 1280px and
360px in both themes, drove the "Try this" states, and checked each sentence about another chapter against that
chapter.

**Deviations.** I read the built site through `astro preview` (the repo's `withPreview`) and a Playwright script,
not `npm run dev`; the pages are the same. I opened 7 of the 24 widget captures (listed above), not all.

**Verified revision.** `e19e407`.

**Proposed follow-ups.** The seven changes above, each one M-15 task routed to claude opus high.
