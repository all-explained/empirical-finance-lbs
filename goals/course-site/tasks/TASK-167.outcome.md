# TASK-167 outcome: Part XII read-through

## Acceptance

Verified revision: `b6adbcb` (`origin/main`, with chapters 43 to 46 merged). The branch holds only this file on top of
it. Since `fae4d4b`, where I read the chapters, `main` gained two libraries (`dividendStrips.ts`,
`horizonDependence.ts`) and style-guide rows; no chapter, widget or Part XII library changed (`git diff fae4d4b
b6adbcb -- src/content src/components` is empty). Every check ran on the MacBook: nothing reads CRSP, option or tick
data, and the widgets read committed JSON.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0. `npm test` exit 0: `Test Files  102 passed (102)`, `Tests  1213 passed (1213)`.
  `npm run build` exit 0: `Result (289 files): 0 errors, 0 warnings, 1 hint`, `47 page(s) built`. The hint is the
  unused `Matrix` import in `src/lib/finance/news.ts`, already reported as #88.
- [x] `npm run screenshots` and `npm run clickthrough` pass for chapters 43, 44, 45, 46, 3 and 26.
  Evidence: all twelve commands of the Verify list exit 0. Each screenshots run prints `✓` for `dark-desktop`,
  `dark-phone`, `light-desktop` and `light-phone` (no console error, KaTeX error or horizontal overflow). The
  click-through runs report: chapter 43, `21 actions at 1280px, 21 actions at 360px` (AffineCurve) and `6 actions`
  (TermPremium); chapter 44, `17` (step 2), `5` (step 1), `5` (step 3) and `8` (TermPremium `preset="acm"`);
  chapter 45, `7` (SpanningBootstrap); chapter 46, `10` (ConvenienceDemand); chapters 3 and 26, `7` and `1`+`5`
  actions. Every action count is the same at both widths.
- [x] The outcome holds the four judgements and a `## Sign-off` section.
  Evidence: the sections below.
- [x] `git diff --name-only origin/main` lists only this task's outcome file.
  Evidence: it prints `goals/course-site/tasks/TASK-167.outcome.md`.

### What I looked at

- I read all four chapters line by line, and the Part XII code: `affine.ts`, `acm.ts`, `spanning.ts`,
  `convenience.ts`, the four `*Sample.ts` hooks and the diffs of `TermPremium.tsx` and `RegressionLab.tsx` in #169.
- The preview pages at 1280px and 360px in both themes: the full-page captures of `npm run screenshots` (not opened
  one by one) and a capture of each of the eight Part XII widgets in all four combinations. I opened 8 of the
  32 widget captures: AffineCurve (light desktop, dark phone), TermPremium of chapter 43 (light phone),
  RegressionLab step 1 (light phone), TermPremium `acm` (dark phone and dark desktop), SpanningBootstrap (dark phone)
  and ConvenienceDemand (light phone). I did not open the others (RegressionLab steps 2 and 3, and the light/dark
  twins). Layouts hold at 360px, readouts do not wrap, and the
  numbers in the readouts match the prose (3.41% / 4.79% / 5.36% and 1.72% in chapter 43; 1.98%, 1.49%, 0.49% and
  +0.8 bp in chapter 44; 0.019, 47.0% and 0.117 in chapter 45; 0.64 points and −1.07 bp in chapter 46).
- I drove the controls through `npm run clickthrough` (every shared control of every widget, both widths) and did
  not move them by hand beyond that. The values in the "Try this" paragraphs are pinned by the numbers tests of
  chapters 43 to 46, which pass.

## 1. Voice at the ●●● level

The Part works for a reader who starts from zero, with one condition: Chapters 40 to 42 first. Each chapter opens with a
concrete number (a 0.7-point slope, a rise of 4.73 points, a 5.5% to 29.6% jump in $R^2$, an Aaa bond that out-yields
a Treasury in all 87 years) and a question, and the Intuition section gives the idea before the algebra. The
formalisation is hard, as ●●● allows, and it is built to be followed: Chapter 43 checks the guess $A_n + B_n'x_t$
in six numbered steps; Chapter 44 derives "expected return is exposure times price" in five; Chapter 45 lists why the
Wald test over-rejects in five. New terms are defined at first use in bold (affine model, risk-neutral yield, term
premium, spanning hypothesis, unspanned factor, convenience yield, semi-elasticity). Paper letters are translated in
the text where they differ (Chapter 43's one sentence on $\Sigma\lambda$ against $\Lambda$, Chapter 45's $Q$ against
Duffee's weights).

Two things slow a beginner, and neither needs a rewrite: Chapter 45's sentence on "the curriculum" (change 3), and the
unit of $n$ (change 4). Chapter 46 is the easiest of the four and keeps the same voice, which suits a closing chapter.

## 2. Does each widget teach what its caption says

| Widget | Caption claim | Verdict |
|---|---|---|
| `AffineCurve` (43) | model curve, risk-neutral curve and GSW rings from a short rate and two prices of risk | Yes. Setting both prices of risk to 0 lands the solid line on the dashed one; the prose says so and the numbers test pins it. |
| `TermPremium` (43) | a seeded 600-month path split into yield, expected short rates and premium | Yes. The seed button shows how little 50 years pin the averages, which the text warns about. |
| `RegressionLab` `acm-var`, `acm-returns`, `acm-cross-section` (44) | one regressor at a time against the full estimate | Yes, and the third makes its own point: the one-regressor slope 1.25 and the full −0.33 have opposite signs. |
| `TermPremium` `preset="acm"` (44) | fitted yield, risk-neutral yield, premium and pricing error, month by month | Yes; the two samples show that the level of the premium moves with the sample and its ups and downs do not. |
| `SpanningBootstrap` (45) | the data's $R^2$ gain against the gains chance gives under the null | Yes. Dragging the persistence from 0.98 to 0 moves the 95th percentile from 0.117 to 0.010, which is the chapter's argument. |
| `ConvenienceDemand` (46) | the spread against debt to GDP, the fitted demand curve, vertical supply, and a shifter | Yes. Rings after 2005 and the flat log slope of $+0.04$ show the relation disappearing. |

Two small things, not defects: the SpanningBootstrap readout row "Samples, seed" shows `200, 1`, which is terse (a
reader who has not read the caption does not know it is the number of null samples and the seed); and Chapter 46's
table needs one sentence (change 2). The readout label is change 5.

## 3. Reuse, notation and the claims about other chapters

**Reuse without forking.** All as the spec asks:

- The recursions live only in `affine.ts` (`affineLoadings`, `affineYields`, `riskNeutralYields`, `termPremium`,
  `invertState`). `acm.ts` and `spanning.ts` import them; `grep` finds no second copy of the $A_n$, $B_n$ recursion.
- The Svensson formula lives only in `bonds.ts` (`svenssonYield`, through `gswMonthlyCurve`); no other file mentions
  `tau1`, `tau2` or the betas outside tests.
- One hook per dataset. `gsw-zero-coupon`: `useBondView` (`bondSample.ts`), used by `AffineCurve` and, through
  `useSpanningSamples`, by `SpanningBootstrap`. `gsw-svensson-parameters`: `useAcmViews` (`acmSample.ts`), used by
  `TermPremium` and `RegressionLab`, with one cached estimate per page. `fred-macro-monthly`: `spanningSample.ts`.
  The three convenience series: `convenienceSample.ts`. All four hooks sit on `useSeriesData`; none loads a file by hand.
  (`pcaSample.ts` and `latentSample.ts` load `gsw-zero-coupon` on their own, but they belong to Parts I and VIII, not
  to Part XII.)
- `TermPremium` keeps chapter 43 as it was: without `preset`, the component takes the same path as before (seeded
  path, model and seed controls, the same axis range), and `preset="acm"` adds a separate branch. The diff of #169
  deletes no line of the seeded path; chapter 43's screenshots, click-through and `chapter43-numbers.test.ts` pass.
- `RegressionLab` keeps chapters 3 and 26: the diff of #169 deletes only an import and rewires the dispatch (`acm-*`
  to the new lab, `gmm` and the rest as before). Screenshots and click-through of chapters 3 (7 actions) and 26 (1 and
  5 actions) pass.
- The chapters share the bond rows of §3: no chapter defines a symbol that has no row, and the three rows added by
  chapters 44 and 46 are in the table. No duplicate loading code found in Part XII.

**Symbols used two ways.** I checked $X_t$, $\Phi$, $A$, $\Sigma$, $\delta$, $\lambda$, $B$, $\beta$, $z_t$ and the
letters the chapters add.

- $x_t$ is the state throughout; the paper's $X_t$ and the curriculum's $z_t$ never appear (Chapter 45 writes
  $\mathit{mac}_t$). $\Phi$ is the VAR matrix, never given an argument. $\Sigma_v$ is the shock covariance everywhere;
  $\delta$ and $\lambda$ never appear in Part XII, whose prices of risk are $\Lambda_0$ and $\Lambda_1$. $B_n$ always has
  a subscript, $\mathcal{B}$ is script, $B^\star$ has a star, $\beta$ is Chapter 44's exposure only. $A$ is the VAR
  matrix of Chapter 5 only in the sentences that say so (43 and 45); the bond intercept is always $A_n$.
- $\xi$ means two things inside Part XII: the $K$-vector of slopes on $x_t$ in Chapter 44 and the demand shifter in
  Chapter 46. §3 records both rows and the rule that keeps them apart (the matrix has no date, the shifter is never
  hatted). The two chapters are far apart and neither uses the other's meaning, so I leave it.
- $\varepsilon$: Chapter 43 uses it once for the standard normal shock behind $v_{t+1}$ (and §3 says so); Chapters 45
  and 46 use it as a regression error, the meaning it has in the rest of the course. Left as is.
- $n$: Chapter 45 uses it for months, then for years, in neighbouring paragraphs. See change 4.

**Every sentence about another chapter.** I checked each against the merged site and found them true: Chapter 40 does
define $p^{(n)}_t$, $y^{(n)}_t$, $rx^{(n)}_{t+1}$ and the ex post premium, and does show the one-year yield is the
risk-free rate; Chapter 41 does find that long yields move the wrong way because of a moving premium; Chapter 42 does
find one forecasting factor and that a small component can carry it; Chapter 4 asks for $L \ge k - 1 = 11$; Chapter 5
has the half-life; Chapter 6 says a component's sign means nothing; Chapter 12 has the persistent-predictor bias;
Chapter 17 is the two-pass regression; Chapter 35 calls the low risk-free rate a puzzle.

**Where a chapter names an earlier Part XII chapter by title only**, though it is merged now, and one place for
Part XI and one for Part XIII:

| Place | Names | Merged? |
|---|---|---|
| Chapter 42, "Next up" (`42-…mdx:255`) | *Affine term structure models* | yes (43) |
| Chapter 43, "Next up" (`43-…mdx:364`) | "Pricing the term structure with linear regressions" | yes (44) |
| Chapter 44, "Next up" (`44-…mdx:337`) | "Spanned and unspanned factors" | yes (45) |
| Chapter 45, "Next up" (`45-…mdx:292`) | "The convenience yield of Treasuries" | yes (46) |
| Chapter 46, "Part XII in three lines" (`46-…mdx:305-309`) | *Pricing the term structure with linear regressions*, *Spanned and unspanned factors* | yes (44, 45) |
| Chapter 46, "Next up" (`46-…mdx:313`) | *Entropy bounds* | no (47 is TASK-175, not merged) |

The last one is true to `docs/CURRICULUM.md` and stays a title until Chapter 47 merges; TASK-178 can link it.

## 4. One voice, from Part XI to Part XIII

Part XII reads in one voice with Part XI: same opening move (a number, then a question), same "Try this" style, same
habit of putting the paper's page next to each claim. The Part follows from Part XI: Chapter 43 answers the question
Chapter 42 ends on (how can a model make expected returns move), Chapter 44 estimates Chapter 43's model, Chapter 45
tests the claim that model makes about yields, and Chapter 46 questions the riskless rate that all three used. The
bridge to Part XIII is one sentence in Chapter 46 and says what Chapter 47 does; it is true to the curriculum. The
gaps are in the links (change 1): the chain 42 to 43 to 44 to 45 to 46 is named but not linked.

## Sign-off

Part XII does not yet read well in five small places. Each is one task; none changes a number.

1. **Link the Part XII chain.** In `src/content/chapters/42-level-slope-curvature-and-bond-risk-premia.mdx` ("Next up",
   line 255), `43-affine-term-structure-models.mdx` (line 364), `44-pricing-the-term-structure-with-linear-regressions.mdx`
   (line 337), `45-spanned-and-unspanned-factors.mdx` (line 292) and `46-the-convenience-yield-of-treasuries.mdx`
   ("Part XII in three lines", lines 305–309): make each chapter title a link to its merged chapter, in the form the
   other chapters use, `[Chapter 44](/empirical-finance-lbs/chapters/44-…/)`.
2. **Chapter 46 table: say why two rows match.** In `46-the-convenience-yield-of-treasuries.mdx`, after the table
   (line 177), add one sentence: with the Baa–Aaa control already in, the yield-curve slope has a coefficient of
   0.002 ($t = 0.09$) on 1939–2005 (pinned in `src/lib/finance/convenience.test.ts`, "paper preset, both controls"),
   so our two rows agree to two decimals while theirs move from −0.75 to −0.80. As it stands the two rows look like a
   copy error.
3. **Chapter 45: do not send the reader to "the curriculum".** In `45-spanned-and-unspanned-factors.mdx` (lines 86–88)
   the sentence "The curriculum writes $W$, $A$ and $B$; here $W$ is the GMM weighting matrix …" refers to a document
   the reader has not seen. Rewrite it as "Other texts write $W$, $A$ and $B$ for $Q$, $\mathcal{A}$ and
   $\mathcal{B}$; we avoid those letters because $W$ is …".
4. **Chapter 45: one unit for $n$.** In `45-spanned-and-unspanned-factors.mdx`, the stacked-yield paragraph (lines
   69–75) uses $y^{(n)}_t = -(A_n + B_n'x_t)/n$ with $n$ in months, as in Chapter 43, and two paragraphs later
   (line 90) $n$ counts years. Say at line 69 that $n$ counts months there, and at line 90 that the returns switch to
   Chapter 42's years, so the reader sees the switch instead of finding it.
5. **SpanningBootstrap readout label.** In `src/components/plots/SpanningBootstrap.tsx`, rename the readout row
   "Samples, seed" to two rows, "Null samples" and "Seed" (or "Samples drawn" and "Seed"), so the row names what it
   counts.

## Summary

**What.** A read-through of Part XII on merged `main`, the Verify commands, and the four judgements. No chapter,
widget, library, doc or spec was changed; the PR holds this file only.

**How.** Ran the Verify list on the MacBook (`npm ci`, `npm test`, `npm run build`, six screenshot runs, six
click-through runs). Read the four chapters and the Part's code, captured every widget at 1280px and 360px in both
themes, and checked each sentence about another chapter against that chapter.

**Deviations.** None. I opened 8 of the 32 widget captures (listed above), not all.

**Verified revision.** `b6adbcb`.

**Proposed follow-ups.** The five changes above, each one M-14 task routed to claude opus high. Chapter 47 should link
from Chapter 46's "Next up" when TASK-175 merges (for TASK-178).
