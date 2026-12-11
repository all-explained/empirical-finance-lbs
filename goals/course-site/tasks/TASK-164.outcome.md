# TASK-164 outcome: Chapter 44, pricing the term structure with linear regressions

## Acceptance

Verified revision: `8f436fe` (the chapter commits, rebased on `origin/main` `1a08f92`). The outcome commit adds only
this file. Every check ran on the MacBook: the chapter reads only the committed `gsw-svensson-parameters` file in
`src/data/series/`, the estimate takes milliseconds, and each check took seconds to minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 100 passed (100)`, `Tests 1173 passed (1173)`, including
  `tests/notation.test.ts` and the new `tests/chapter44-numbers.test.ts` (10 tests). `npm run build` exit 0,
  `0 errors`, `0 warnings`, `1 hint`, `47 page(s) built`. The hint is the unused `Matrix` import in `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots` passes for chapters 44, 43, 3 and 26 in both themes at desktop and phone size, and I
  inspected the images.
  Evidence: each run exits 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone` (no console
  error, KaTeX error or horizontal overflow). I read chapter 44 in crops from top to bottom in both themes at both
  sizes. That pass found three defects, now fixed in `8f436fe`: the two five-column ours-against-theirs tables ran off
  a 375px screen, hiding the last column; the uppercase table header turned $(\hat\Lambda_1)_{kk}$ into "KK"; and on
  real months the 10-year yield starts at its peak under the "% a year" axis label. Each table now has three columns
  with "ours / theirs" in one cell, and the `TermPremium` preset adds one tick step above its ticks so the label has
  a band of its own. In chapter 43 the seeded `TermPremium` view is unchanged (0–8% axis; readout 5.29% · 0.45%,
  3.90% · 0.74%, 1.39% · 0.29%, as its prose says). Chapter 3 (`RegressionLab` on `data`, readout 1.14, 0.140, 8.18,
  53.6%) and chapter 26 (`gmm`, 2.91 with se 0.87, 8.4% a year) render as before.
- [x] `npm run clickthrough` passes for chapters 44, 43, 3 and 26 and reports every widget of each chapter.
  Evidence: each run exits 0.
  Chapter 44: `STEP 2: HOW MUCH DOES A BOND MOVE WITH EACH SHOCK? · 17 actions at 1280px, 17 actions at 360px`
  (segmented "Principal component" PC1–PC5; select "Bond maturity"); `STEP 1: HOW PERSISTENT IS EACH COMPONENT? ·
  5 actions` at each width (PC1–PC5); `STEP 3: PRICES OF RISK FROM A REGRESSION ACROSS MATURITIES · 5 actions` at
  each width (PC1–PC5); `A YIELD, ITS EXPECTED SHORT RATES AND THE TERM PREMIUM · 8 actions at 1280px, 8 actions at
  360px` (segmented "Sample" 1987–2011 and All months; sliders "Maturity" and "Month").
  Chapter 43: `BUILD A YIELD CURVE FROM A SHORT RATE AND A PRICE OF RISK · 21 actions` and `A YIELD, ITS EXPECTED
  SHORT RATES AND THE TERM PREMIUM · 6 actions` at each width (Model, Maturity, New seed), as before.
  Chapter 3: both `HOW MUCH DOES A STOCK MOVE WITH THE MARKET? · 7 actions` at each width. Chapter 26: `FIRST-STAGE
  GMM IS A REGRESSION THROUGH THE ORIGIN · 1 actions` and `THREE SDFS, ONE YARDSTICK · 5 actions` at each width.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 26 Hook, 42 Intuition, 77 Formalisation, 285 Playground,
  300 Check yourself, 326 Recap & next up.
- [x] No hex colour in the chapter or its widgets.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] The `TermPremium` preset, the three `RegressionLab` presets and the prose numbers use the committed
  `gsw-svensson-parameters` through `acmSample.ts`; the seeded `TermPremium` view and the other `RegressionLab`
  sources are unchanged.
  Evidence: `acmSample.ts` holds the one hook, `useAcmViews()`, which calls `useSeriesData` once for
  `gsw-svensson-parameters` and runs `acmInputs`, `acmEstimate` and `acmFit` once per sample preset; a `WeakMap` on
  the loaded series shares that estimate between the four widgets of the page. `TermPremium preset="acm"` and
  `RegressionLab initialSource="acm-var" | "acm-returns" | "acm-cross-section"` load nothing else and compute only
  through `acm.ts` (`acmStepRegressions` for the presets). `tests/chapter44-numbers.test.ts` calls the same
  `acmViews` on the committed JSON. `TermPremium` without `preset` takes its old path: the headroom and the month
  slider apply only when a real series is shown, and chapter 43's screenshots and click-through match its prose.
  `RegressionLab` routes the `acm-*` presets to a new `AcmLab` before the old dispatch, so `data`, `fan` and `gmm`
  run the old code, and chapters 3 and 26 render as before.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,860 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/44-pricing-the-term-structure-with-linear-regressions.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition shows the step 2 scatter ("The widget plots the 10-year bond's excess return in each month against that month's shock to the level.") before the Formalisation writes the return equation. |
| Data before theory | The Hook opens on our data: "In July 2020 the 10-year Treasury zero-coupon yield was 0.55%. In September 2026 it was 5.28%, a rise of 4.73 points." |
| One idea per section | Each `###` of the Formalisation carries one step: "Step 1: the state and its VAR", "Why the expected return is exposure times price", "Step 2: …", "Step 3: …", "No recursion imposed, and yet", "Fitted yields and their pricing errors", "Prices of risk against the paper", "The term premium since 1985". |
| A question the reader has | "Suppose you bought the bond then. Did you expect short rates to stay higher for the next ten years? Or did you ask for more pay to hold a long bond?" |
| Write to "you", short sentences, link back | "In this chapter you run those regressions on our data, check the yields they price, and read the history of the 10-year term premium they imply." The prose links Chapters 3, 6, 17, 42 and 43. |
| The honest version | "One honest detail: the GSW files skip 8 of the paper's 300 months. A month enters only when the next month exists, so steps 1 and 2 use 284 pairs of months." |
| What the evidence can and cannot show | "We have no standard errors for $\hat\Lambda_0$ and $\hat\Lambda_1$: the library does not compute the paper's formula for them." and "the gap is about 10 standard errors: the data can detect it, but it is too small to matter." |
| No skipped steps | "Why the expected return is exposure times price" derives the return equation in five numbered steps: the Euler equation, the lognormal expansion, the short rate moved across, the covariance and variance with the SDF shock, and the result. |
| Graduate rigour, with a plain reading | After the stacked $\hat\Lambda_0$ and $\hat\Lambda_1$: "The widget regresses on one exposure at a time, while the full regression uses all five at once. The exposures are correlated across maturities, so leaving four out can mislead badly." |
| Papers in our own words | "Adrian, Crump & Moench (2013) found a shortcut. The whole model comes from three rounds of ordinary least squares, and no search at all." Their Table 2 and Table 3 numbers appear only marked "theirs", with pdf pages; no text, figure or table is copied. |

## Numbers in the prose

Every number from our data is recomputed in `tests/chapter44-numbers.test.ts` (10 tests, all pass) through
`acmViews` of `acmSample.ts`, `acmStepRegressions` of `acm.ts`, `expectedExcessReturn` of `affine.ts` and `pca`, on
the committed `gsw-svensson-parameters.json`.

| Number in the prose | Where | Test |
|---|---|---|
| 10-year yield 0.55% (2020-07) and 5.28% (2026-09), rise 4.73; 2.26 from risk-neutral yield, 2.47 from term premium | Hook, Formalisation | `hook and history: the 10-year yield from 2020-07 to 2026-09, split` |
| 292 months 1987-01 to 2011-12, 118 yields; shares 97.0%, 99.99%, 99.9998% | Intuition | `intuition: five components summarise the curve; …` |
| Step 2 slope −0.197 and full −0.169; shock s.d. 0.13 and 2.6%; 6-month −0.005; PC2 +0.091 | Intuition | `intuition: …` |
| 284 pairs of months; $\mu_x = 0$; own lag 0.997 alone, 0.996 in the full VAR; diagonal 1.00, 0.98, 0.83, 0.78, 0.55 | Formalisation, step 1 | `formalisation: step 1, the sample and the persistence of the components` |
| $\hat\sigma_{\mathit{pe}}$ 1.6 basis points a month | Formalisation, step 2 | `formalisation: step 2 leaves pricing errors of 1.6 basis points a month` |
| Step 3, fifth component: one-regressor 1.25, full −0.33 | Formalisation, step 3 | `formalisation: step 3 and its one-regressor view of the fifth component` |
| Largest gap 0.00106 (10-year, level): −0.1692 against −0.1703, 0.6%; se 0.00011, about 10 se | Formalisation, Quiz 3, Recap | `formalisation: β̂ against B_{n−1}, with no recursion imposed` |
| Yield pricing errors, ours: means −0.06, −0.05, −0.10, −0.25, −0.26, −0.34; s.d. 0.46, 0.52, 0.48, 0.44, 0.45, 0.77; largest 10-year error 3.1 bp | Formalisation table | `formalisation: yield pricing errors against Table 2, in basis points` |
| $\hat\Lambda_0$ −0.019, −0.012, −0.030, −0.040, 0.013; diagonal of $\hat\Lambda_1$ −0.003, −0.005, −0.097, −0.053, −0.333; first row (−0.003, 0.014, −0.005, −0.011, 0.027); 4.52 points a year | Formalisation table and text | `formalisation: prices of risk against Table 3` |
| 479 months 1985-11 to 2026-09; 10-year premium 4.66% (first month, the highest), 2.68% (1994-12), 1.38% (2008-12), 0.32% (2011-12); negative in 78 months 2012-05 to 2023-07; low −1.31% (2020-07); 1.16% (2026-09); s.d. 1.36 against 1.22; two samples: 292 months, correlation 0.98, gap 0.32 on average and up to 1.22 | Formalisation, Recap, summary | `formalisation: the 10-year term premium since 1985, and the two samples` |
| Widget opening view 2011-12: 1.98%, 1.49%, 0.49%, +0.8 bp; 2008-12: 2.89%, 1.49%, 1.40% (paper) and 2.89%, 1.51%, 1.38% (all); 2026-09 premium 0.01% at 1 year, 0.12% at 2 years | Playground | `playground: the opening view and the try-this months` |

The paper's numbers are marked as theirs and read from the working paper, New York Fed Staff Report 340: Table 2,
Panel A, means −0.001, 0.000, −0.001, −0.003, −0.003, −0.004 and s.d. 0.004, 0.006, 0.006, 0.004, 0.004, 0.008 in
percent (pdf p. 55); Table 3, $\lambda_0$ and the diagonal and first row of $\lambda_1$ (pdf p. 55); the coefficient
0.03 and "about 6%" (pdf p. 21). The other numbers are settings, not data: $K = 5$, $N = 12$, the maturities 6 to 120
months, the 300 months of the paper's sample, and the paper's equation numbers.

## Summary

**What.** `src/content/chapters/44-pricing-the-term-structure-with-linear-regressions.mdx` (six template sections,
2,860 words, three `Quiz` questions); the hook `src/components/plots/acmSample.ts` (`useAcmViews`, built on
`useSeriesData`, and `acmViews`, which the numbers test shares); the `acm-var`, `acm-returns` and
`acm-cross-section` presets of `RegressionLab`; the `preset="acm"` view of `TermPremium`;
`tests/chapter44-numbers.test.ts`; and one row in the "Bonds and the term structure" table of `docs/STYLE_GUIDE.md`
§3 (the stacked $rx_{t+1}$, $\mathit{pe}_{t+1}$, $a$ and $\xi$), rebased on `origin/main` with every existing row kept.

**How.**
- The Intuition reads the state as five principal components and shows one bond's exposure to the level shock. The
  Formalisation runs the VAR (step 1), derives the expected excess return as $\beta^{(n)\prime}(\Lambda_0 +
  \Lambda_1x_t)$ minus a convexity term in five steps, stacks it, runs step 2 per bond, gets $\hat\Lambda_0$ and
  $\hat\Lambda_1$ from the regression across maturities (step 3) and the short-rate regression for $\hat A_1$ and
  $\hat B_1$, contrasts it with the two-pass regression of Chapter 17 in three ways, compares $\hat\beta^{(n)}$ with
  $B_{n-1}$ (no recursion imposed), tests the fitted yields against Table 2, sets $\hat\Lambda$ against Table 3, and
  reads the term premium since 1985 and its dependence on the sample.
- `RegressionLab` presets: step 1 plots a component against its own lag (selector: component); step 2 plots a bond's
  excess return against one shock (selectors: component, maturity); step 3 plots the 12 slopes on the lagged
  component against the 12 exposures, through the origin (selector: component). Each readout gives the one-regressor
  slope and the full estimate ($\hat\Phi_{kk}$, $\hat\beta^{(n)}_k$ with its standard error and the recursion's
  $(B_{n-1})_k$, $(\hat\Lambda_1)_{kk}$). They do not animate, so the issue #120 guard is not needed.
- `TermPremium preset="acm"`: the fitted yield, the risk-neutral yield and the term premium month by month, with a
  `Segmented` for the two samples, a maturity `Slider` (1 to 10 years) and a month `Slider`; the readout names the
  month, the three values and the yield pricing error. The optional `series` prop that chapter 43 documented now
  takes one entry per sample, with a label and the observed yields.
- Reading: Adrian, Crump & Moench (2013), opened as New York Fed Staff Report 340 at
  `source/papers/AdrianCrumpMoench2013.pdf` with `pdftotext`: the decomposition and eq. 12 (p. 8), the three steps
  (pp. 9–10), the standard error of $\beta$, eq. 20, the data and the 12 maturities (p. 16), $\mu = 0$ and the
  recursions used only ex post (p. 20), the fifth component's price (p. 21), $\hat\beta$ against $B_{n-1}$ and Fig. 4
  (p. 24), Tables 2 and 3 (p. 55). Cited in the short form, as the 2013 *Journal of Financial Economics* article with
  working-paper pages.

**Symbols (curriculum → §3).** $\lambda_0, \lambda_1$ → $\Lambda_0, \Lambda_1$ (chapter 43's prices of risk); $X_t$
→ $x_t$; $\Sigma$ → $\Sigma_v$; $B^*$ → $B^\star$ (the asterisk marks risk-neutral quantities); $\sigma^2\iota$ →
$\sigma^2_{\mathit{pe}}\mathbf{1}_N$; $e_{t+1}$ → $\mathit{pe}_{t+1}$ ($e_{t+1}$ is a portfolio residual of Chapter 19).
$\beta$ and $rx_{t+1}$ keep the curriculum's letters.

**Deviations and curriculum mismatches.**
- The curriculum's Key math uses the symbols replaced above; the chapter follows §3. `docs/CURRICULUM.md` is not
  edited.
- The curriculum lists `gsw-zero-coupon` as data. The chapter never compares with the published yields, so it uses
  only `gsw-svensson-parameters` (the observed yields are the GSW curve rebuilt from its parameters, as `acm.ts`
  does); the spec allows this.
- Chapter 42 is merged and linked. Chapter 45, now merged too, is named by title only, in "Recap & next up", as the
  spec asks.
- The library does not compute the paper's standard errors for $\hat\Lambda_0$ and $\hat\Lambda_1$; the chapter says so
  and shows none.

**Proposed follow-ups.** None needed for this chapter. A library task could add the standard errors of
$\hat\Lambda_0$ and $\hat\Lambda_1$ (the paper's Subsection 2.3) if a later chapter needs them.
