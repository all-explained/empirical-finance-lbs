# TASK-148 outcome: Chapter 42, level, slope, curvature and bond risk premia

## Acceptance

Verified revision: `3e360a0` (the chapter commit, rebased on `origin/main` `e04d4c5`). The outcome commit adds only
this file. Every check ran on the MacBook: the chapter reads only the committed `src/data/series/*.json` files, and
each check took seconds to minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 90 passed (90)`, `Tests 1034 passed (1034)`, including
  `tests/notation.test.ts` and the new `tests/chapter42-numbers.test.ts` (6 tests). `npm run build` exit 0,
  `0 errors`, `0 warnings`, `1 hint`, `42 page(s) built`. The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots -- 42-level-slope-curvature-and-bond-risk-premia`, `-- 06-principal-components`,
  `-- 28-skeptical-look-at-asset-pricing-tests` and `-- 31-latent-and-observable-factors` pass in both themes at
  desktop and phone size, and I inspected the images.
  Evidence: each run exits 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`. I read
  chapter 42 in crops in both themes at both sizes: the prose, both tables, the display math, `PCAExplorer` (loadings
  and scree) and `TentFactor`. A Playwright pass at 1280, 375 and 360px, in both themes, with each range of
  `TentFactor` and the "tent and each bond" overlay, found no page overflow, no display equation wider than its box,
  and no `TentFactor` readout line taller than one line. For chapters 6, 28 and 31, I read `PCAExplorer` on desktop
  (light) and phone (dark): the `ff25`, `ff25-1963` and factors views render as before.
- [x] `npm run clickthrough` passes for the four chapters and reports every widget of each.
  Evidence: each run exits 0.
  - 42: `PRINCIPAL COMPONENTS: THE FEW DIRECTIONS THAT MATTER · 21 actions at 1280px, 21 actions at 360px` and
    `ONE TENT FOR EVERY BOND? · 5 actions at 1280px, 5 actions at 360px` (segmented "Range of t": all, 1985–2003,
    2004–2025; segmented "Lines": tent alone, tent and each bond).
  - 06: `PRINCIPAL COMPONENTS … · 21 actions at 1280px, 21 actions at 360px`.
  - 28: `PRINCIPAL COMPONENTS … · 21 actions …` and `RANDOM FACTORS THAT FIT · 8 actions at 1280px, 8 actions at 360px`.
  - 31: `PRINCIPAL COMPONENTS … · 13 actions at 1280px, 13 actions at 360px` (with the factors view).
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 23 Hook, 38 Intuition, 63 Formalisation, 195 Playground,
  215 Check yourself, 241 Recap & next up.
- [x] No hex colour in the chapter or its widgets.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] `TentFactor`, the `gsw-levels` preset and the prose numbers use the committed `gsw-zero-coupon`; the other
  `PCAExplorer` presets are unchanged.
  Evidence: `TentFactor` calls `useBondView()` of chapter 40's `bondSample.ts` (merged, so no new hook) and
  `tentRanges` of `tentSample.ts`, which runs `subsampleTents`, `cpInputs`, `singleFactorLoadings` and
  `yieldFactorForecasts` of `src/lib/finance/bondRiskPremia.ts`. The `gsw-levels` preset is
  `gswYieldLevels(gsw, [1, 2, 3, 4, 5])` in `presetPanel` of `pcaSample.ts`, loaded by `usePcaData`. The numbers test
  reads the committed JSON and calls the same `tentRanges` and `presetPanel`. The `ff25`, `ff25-1963` and `gsw`
  entries of `PRESETS` and their branches in `presetPanel` are unchanged; `isYields` replaces the `preset === 'gsw'`
  checks so both yield presets share the yield paths, and the scree plot stops at `min(10, components)`, which is 10
  for the old presets.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,599 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/42-level-slope-curvature-and-bond-risk-premia.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition opens `PCAExplorer` on the loadings ("look at the solid line, component 1. It puts between 0.43 and 0.46 on every yield: it is the level.") before the Formalisation writes $q_k'(z_t - \bar z)$. |
| Data before theory | The Hook runs the paper's regression on our curve before any formula: "We run the same regression on the `gsw-zero-coupon` curve … The signal explains 13.5%." |
| One idea per section | Each `###` carries one step: "Step 1: one regression for the average bond", "Step 2: one loading for each bond", "Why the loadings average to 1", "Level, slope and curvature as rivals", "What our data say", "Why no tent, and is it stable?". |
| A question the reader has | "Can today's yield curve tell you that next year's gap will be large? And if it can, do you need a different signal for each bond?" |
| Write to "you", short sentences, link back | "Buy a 2-, 3-, 4- or 5-year Treasury bond, sell it a year later, and compare your return with the 1-year yield." The prose links Chapters 4, 6, 9 and 40. |
| The honest version | "Our weights … are not a tent. In every range they zigzag." and "Our file lacks the curve at twelve month-ends, so 24 months of that span drop out." |
| What the evidence can and cannot show | "In none of our ranges is any weight more than 1.30 standard errors from zero." Every estimate gives its range of $t$, its months and its Hansen–Hodrick errors. |
| No skipped steps | "Why the loadings average to 1" runs five numbered steps from the no-constant slope to the residuals' orthogonality to $\mathbf{f}_t$; the $K = 5$ argument spells out why forward rates, yields and components span the same space. |
| Graduate rigour, with a plain reading | "A loading above 1 marks a bond whose expected excess return moves more than the average bond's." beside the proof. |
| Papers in our own words | "The paper finds that a component which explains almost none of the variance of yields, loading on the gap between the 4- and 5-year yields, carries much of its forecast (p. 147)." No text, figure or table is copied; their numbers sit in columns marked "Theirs". |

## Numbers in the prose

Every number from our data is recomputed in `tests/chapter42-numbers.test.ts` (6 tests, all pass) through
`tentRanges` of `src/components/plots/tentSample.ts`, `presetPanel` of `pcaSample.ts` and `pca` of
`src/lib/stats/pca.ts`.

| Number in the prose | Where | Test |
|---|---|---|
| 455 months, 1985-11 to 2025-09; $R^2$ 13.5% (0.135) | Hook, Formalisation, Recap | `hook: the full-sample forecast` |
| Twelve missing month-ends; 24 months of the span drop out | Hook | `hook: the full-sample forecast` |
| 479 months, 1985-11 to 2026-09; shares 98.8%, 1.2%, 0.03%; last two below 0.002% | Intuition, Formalisation, Recap | `intuition: principal components of the 1- to 5-year yield levels` |
| Loadings: component 1 between 0.43 and 0.46; component 2 from 0.69 to −0.56; component 3 0.52 at both ends, −0.48 at 2 and 3 years | Intuition (Try this) | `intuition: …` |
| 205 and 250 months; about 17 separate years | Formalisation | `formalisation: the tent on each range` |
| The weights table (15 weights) and the tent $R^2$ 0.135, 0.138, 0.217 | Formalisation, Recap | `formalisation: the tent on each range` |
| Full-sample standard errors 1.41 to 26.38; largest $|t|$ 1.30; 35.34 with s.e. 37.78; 35.34 to 17.35 "halves" | Formalisation, Check yourself | `formalisation: the tent on each range` |
| Every weight on 1985–2003 within 2 s.e. of zero ("a flat line at zero passes through every bar") | Playground (Try this) | `formalisation: the tent on each range` |
| Loadings $b^{(n)}$ (12 values); mean exactly 1; rising with maturity; 5-year three to five times the 2-year | Formalisation, Recap | `formalisation: the loadings, and the restriction they impose` |
| Restricted $R^2$ at most 0.024 below unrestricted | Formalisation, Playground | `formalisation: the loadings, …` |
| Component $R^2$ (level, + slope, + curvature, all five) on each range: 0.042/0.103/0.134/0.135, 0.010/0.078/0.085/0.138, 0.007/0.081/0.212/0.217 | Formalisation, Playground | `formalisation: level, slope and curvature against the tent` |
| Shares of $\mathit{cp}_t$: fourth component 28.5% (1985–2003); first three 98.9% and 97.9% | Formalisation | `formalisation: level, slope and curvature …` |
| At $f^{(4)}$: 39.58, 35.71, 34.73, 34.27 (1985–2003); 3.59 to 13.15 (all) | Playground (Try this) | `playground: each bond scaled by its loading, at the 4-year forward rate` |
| Lines spread most at $f^{(3)}$ and $f^{(4)}$, where the bars are widest | Playground (Try this too) | `playground: …` |

Numbers marked as Cochrane & Piazzesi's are read from the paper, journal pages, with `pdftotext -layout` (journal
page = pdf page + 137): Table 1 (p. 143) for the weights −2.14, 0.81, 3.00, 0.80, −2.08, the $R^2$ 0.35, the
Hansen–Hodrick 12-lag errors 0.34 to 0.74 and the loadings 0.47, 0.87, 1.24, 1.43; Table 4 (p. 147) for the $R^2$ of
level and slope (0.24) and of level, slope and curvature (0.26); p. 147 for the shares 98.6, 1.4, 0.03, 0.02, 0.01%
of yields and 24.3% of $\gamma'f$; p. 142 for the single-factor model, the 4 × 6 matrix, the normalisation and the
Fama–Bliss data; pp. 150–154 for the measurement-error section and p. 154 for "cuts down the true $R^2$". Their
sample is 1964–2003 (Table 1 note). No fact comes from the paper's Appendix. The other numbers are not data: 12 lags,
the $4 \times 6$ table, $K = 1, 2, 3, 5$ and the quiz values that repeat the tested ones.

## Summary

**What.** `src/content/chapters/42-level-slope-curvature-and-bond-risk-premia.mdx` (six template sections, 2,599
words, three `Quiz` questions). The widget `TentFactor` with its helper `src/components/plots/tentSample.ts`. A
`gsw-levels` preset of `PCAExplorer` (`pcaSample.ts`, `PCAExplorer.tsx`, and the `PortfolioPreset` type in
`latentSample.ts`, which replaces `Exclude<Preset, 'gsw'>` now that there are two yield presets). And
`tests/chapter42-numbers.test.ts`.

**How.**
- `tentRanges` runs the library on each default range of `subsampleTents`: the tent with Hansen–Hodrick errors,
  `singleFactorLoadings` (restricted and unrestricted fits per bond) and `yieldFactorForecasts` (the $R^2$ of the
  first 1, 2, 3 and 5 yield components and their shares of $\mathit{cp}_t$). The widget and the test share it.
- `TentFactor` draws the five weights with ±2 s.e. bars. The overlay divides each bond's unrestricted coefficients by
  its $b^{(n)}$; each maturity has its own dash pattern (dotted, dashed, dash-dot, thin solid), named in the readout
  and the `aria-label`, so colour is never the only cue. The axis depends on the range only, so the overlay toggle
  never rescales it. Nothing animates. The full-sample range is labelled "all" (the readout gives its dates) so the
  three range labels fit one row at 360px; the thin-line key sits in two short readout rows for the same reason.
- Readings: Cochrane & Piazzesi (2005), opened with `pdftotext -layout`; pages as listed above. Cochrane (2005),
  Ch. 19, is listed under further reading only, as in chapter 40; no fact comes from it.

**Notation.** All symbols are in the "Bonds and the term structure" table of `docs/STYLE_GUIDE.md` §3 (added by
TASK-145), so this PR does not change the style guide. Replacements of the curriculum's Key math, stated in the
chapter: $\gamma \to \vartheta$ (risk aversion here), $f_t \to \mathbf{f}_t$ (a factor vector here),
$\overline{rx}_{t+1} \to rx^{\text{avg}}_{t+1}$ (a bar is a time mean here), $b_n \to b^{(n)}$ (SDF loadings and
predictive slopes are $b$), and $\gamma'f_t \to \mathit{cp}_t$. The curriculum's residual $\bar\varepsilon_{t+1}$ is
written $\varepsilon_{t+1}$, for the same reason as the bar on $rx$. The yield vector is $z_t$ with $\bar z$,
$\Sigma = QLQ'$ and $q_k$, as in chapter 6.

**Deviations and mismatches.**
- Chapter 41 is not merged, so it is named by title ("Testing the expectations hypothesis") in the opening callout
  and not linked; frontmatter keeps `prerequisites: [6, 41]` as the spec asks. Chapters 4, 6, 9 and 40 are linked.
  Chapter 43 is named by title only in "Recap & next up".
- Cochrane & Piazzesi's p. 147 text says level and slope reach a 22% $R^2$; their Table 4 gives 0.22 for slope alone
  and 0.24 for level and slope. The chapter uses the table rows.
- `gsw-zero-coupon` lacks twelve month-ends (1991-03, 1992-12, 1993-04, 1993-05, 1999-05, 2002-03, 2004-05,
  2010-05, 2013-03, 2018-03, 2021-05, 2024-03). The library matches returns by calendar month, so they only cost
  months; the chapter says so. Already reported as #139.
- `PCAExplorer`'s shared readout key and `Sample` row wrap at phone width for every preset, in chapters 6, 28, 31
  and 42. Changing them would change how chapters 6, 28 and 31 render, which the spec forbids, so this PR leaves
  them; reported as #154.

**Verified revision.** `3e360a0`, with every check above run on the MacBook.

**Follow-ups.** #154 (PCAExplorer readout wrap at phone width).
