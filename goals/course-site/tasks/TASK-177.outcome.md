# TASK-177 outcome: Chapter 49, Dividend strips and the equity term structure

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exits 0. `npm test` exits 0 with 1228 tests passed, including the 8 tests of
  `tests/chapter49-numbers.test.ts`. `npm run build` exits 0 and `astro check` prints `0 errors`, `0 warnings` and
  1 hint, which is in `src/lib/finance/news.ts` (an unused `Matrix` import), not in this PR.
- [x] `npm run screenshots -- 49-dividend-strips-and-the-equity-term-structure` passes in both themes at desktop and
  phone size, and the images were inspected.
  Evidence: four `✓` lines (dark and light, desktop and phone), with no console error, KaTeX error or overflow.
  I read crops of the full pages and element shots of the three widgets at 1280px and 360px in both themes: the
  three views, the Lucas model and the right end of the cycle slider. At first two display formulas (the Lucas
  strip return and Gormsen's state equations) were 11px too wide at 360px; I broke them over more lines, and now no
  `.katex-display` scrolls at 360px or 375px.
- [x] `npm run clickthrough -- 49-dividend-strips-and-the-equity-term-structure` passes and reports every widget.
  Evidence: three `✓` lines, one per copy of `DividendStrips` (the prices, options and premia copies), each with
  11 actions at 1280px and 11 at 360px: the three `View` options, the `Model` select, the slider "Price of
  discount-rate risk" and the button "New quote noise". A Playwright run at 360px also checked the keyboard and
  readouts: End on the plot picks month 120 and Shift+Left picks month 108. Slider End gives a slope of +46.89 points
  and the 70th percentile, and Home gives −48.87 and the 21st. "Dividend risk only" shows −3.60 points and "fixed:
  no cycle". In the options view the 12-month median goes from 11.08 to 11.47 points after "New quote noise". No
  readout cell wraps at 360px.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints Hook (21), Intuition (36), Formalisation (61), Playground (319), Check
  yourself (335), Recap & next up (361).
- [x] No hex colour in the chapter or its widget.
  Evidence: the Verify command prints `no hex colours`; `dividendStripsSample.ts` has none either. Colours are
  `var(--c-return)`, `var(--c-signal)`, `var(--c-model)`, `var(--c-data)`, `var(--text-muted)`, `var(--axis)`
  and `var(--ui-accent)`.
- [x] `DividendStrips` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and the committed
  `shiller-monthly` through `useValuation`.
  Evidence: the widget computes only through `dividendStripsSample.ts`, which calls `dividendStrips.ts`
  (`seededOptionChain` and `simulateGormsen` draw from `normalRng` of `rng.ts`). The cycle reads `shiller-monthly`
  through `useValuation` of `persistenceSample.ts`; the test uses `shillerValuation` from the same file. There is
  no other loading code.
- [x] "Recap & next up" holds the Part XIII bridge and names chapter 50 by title only.
  Evidence: "Part XIII in three lines" has one line each for chapters 47, 48 and 49, and "Next up" names
  *Bayes updating and priors* with no number and no link.
- [x] The outcome holds a voice review and a table of every number in the prose with its test (below).
- [x] The prose is 1,500–3,000 words.
  Evidence: `awk 'NR>8' src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2990 (frontmatter, imports and display math left out, as in earlier outcomes).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, accepted under DEC-002.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The widget stacks the strips in Intuition ("The first 120 months of dividends are worth only 10.3% of the index") before Formalisation writes $P_t = \sum_{n \ge 1} P^{D,(n)}_t$. |
| Data before theory | The Hook opens with van Binsbergen, Brandt & Koijen's measured returns: "it returned 1.16% a month on average, against 0.56% for the index." |
| One idea per section | Formalisation is split into sub-sections: the sum of strips, options, Lucas, yields, the models, the cycle, two priced risks, the Shiller rank. |
| A question the reader has | "If the near dividends are the predictable part of the stock market, why would they earn *more* than the whole?" |
| Write to "you", explain terms, link back | "Buy the index for $S_t$. You get $S_{t+n}$ and the dividends … on the way"; links to Chapters 10, 15, 35, 37, 38, 40, 43 and 47. |
| The honest version | "One limit: at $\bar x^D$ the model's index yields only 1.14% …, while Shiller's $d_t - p_t$ averages −3.28." |
| What the evidence can and cannot show | "That is only 165 months, so the gap is noisy", and the regression table gives Newey–West standard errors. |
| Don't skip steps | The `<details>` block "The step from the Euler equation to the covariance" writes out the lognormal algebra. |
| Graduate rigour gradually | Gormsen's affine system comes with a plain reading: "So the slope is a fixed negative part plus a part that rises with $x^D_t$." |
| Papers in our own words | No text, figure or table is copied; the papers' figures are marked "Their numbers, not ours" and cited by page. |

## Numbers in the prose

All tests are in `tests/chapter49-numbers.test.ts`. The papers' figures are theirs and marked so in the prose,
with pages I checked in the pdfs: van Binsbergen, Brandt & Koijen (working paper, pdf pp. 7–10, 19–21 and Table 1 on
pdf p. 29: 1.16%, 0.56%, 7.80%, 4.69%, 0.112, 0.059, 165 months, February 1996 to October 2009), and Gormsen (2021)
(journal pp. 1960–1961: 1996–2019, top fifth, about 4% and 5%, 9 points; pp. 1986–1989: the model, $\bar x^D = 0.04$,
the positive dividend premium).

| Number(s) | Test |
|---|---|
| 10.3% and 89.7% (first 120 months, Gormsen); 33.9% (Lucas); 3.46% and 2.47% (1- and 120-month premia) | `intuition: the stack and the premia at the mean price of discount-rate risk` |
| index at 1,000; noise 0.5 points; 13 strikes; median 11.08 vs 11.20; range 9.60 to 13.04; 11.47 after new noise; 0.71 and 0.93 points | `formalisation: the first strips from the seeded option chain` |
| $\gamma = 2$, $\delta = 0.998$, $\mu_c = 0.15\%$, $\sigma_c = 1\%$; $G = 0.99655$; 289.2 months; 4.15%; 5.76%; 0.24% | `formalisation: the Lucas benchmark` |
| yields −0.28%, −0.95%, −2.29%, −2.74%; growth 3.24% | `formalisation: equity yields at the mean` |
| dividend premia 3.46%, 1.69%, −0.13%; discount-rate premia 0, 0.34%, 2.61%; $\bar x^D = 0.04$; slope −0.99; 6.52 points per 0.1; 0.055; −16.95 and +14.97 | `formalisation: the two premia and the slope over the cycle` |
| 1,200 months, seed 1; table −0.66%, 0.156 (0.066); −2.18%, −0.063 (0.058); +2.11%, 0.156 (0.066); −1.70% and +3.48% | `formalisation: a seeded century of each model` |
| since 1881; 1.14% and −4.47; −3.28 and 3.76%; 42nd, 35th and 50th percentiles | `formalisation: where the cycle slider sits in Shiller history` |
| −3.60 points ("dividend risk only", flat in the slider); "discount-rate risk only" slopes up at the mean; 11.8% at the right end | `playground: the single-risk models and the stack at the right end` |

## Summary

What: chapter 49 as `src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx`; the widget
`DividendStrips` with its helper `dividendStripsSample.ts`; the test `tests/chapter49-numbers.test.ts`; and one row
in the Part XIII table of `docs/STYLE_GUIDE.md` §3. An earlier worker crashed after writing the four new files.
I kept them, checked every sourced fact against the two pdfs, fixed two claims, broke two wide formulas, linked
chapter 47 (merged during this task) and verified everything again from scratch.

How: the chapter prices the strips with an SDF iterated forward, recovers the first strips by put–call parity
and by cost of carry, and derives the flat Lucas term structure step by step. It defines yields and the slope,
reports what van Binsbergen, Brandt & Koijen found in models (pdf pp. 19–21), and gives Gormsen's argument that
one priced risk gives the average or the cycle but not both. It then shows his two-risk model with seeded
regressions. The widget has three views (prices, premia, from options), a model `Select`, a cycle `Slider` that
places the model's $d_t - p_t$ in Shiller's history, a "New quote noise" `Button`, and a keyboard picker for the
maturity or expiry.

Fixes to the earlier draft: (1) "dividend futures … only since the late 2000s" became "dividend swaps trade over
the counter, and exchanges listed dividend futures only from 2008", with the option data starting in 1996 (pdf
pp. 7–9). (2) "None of them slopes down" became a sentence that names Lettau & Wachter (2007) as the one model in
the paper that slopes down (pdf p. 21). (3) The strip price uses $M_{t,t+n}$, as in the curriculum and §3.

Notation replacements (curriculum → §3): $P^{(n)}_t$ → $P^{D,(n)}_t$ (a zero-coupon bond keeps $P^{(n)}_t$);
$\sum_{j \le n} P^{(j)}_t$ → $P^{D,(1:n)}_t$; $e^{(n)}_t$ → $\mathit{ey}^{(n)}_t$, and the yield slope
$e^{(\text{long})}_t - e^{(\text{short})}_t$ → $\mathit{ys}^{(n,m)}_t$. Gormsen's $z_t$, $x_t$, $x_d$, $\varphi$,
$\mu_g$, $A_n$, $B_n$ and $V^{n-1}$ → $z^D_t$, $x^D_t$, $x^D_d$, $\phi^D$, $\mu_d$, $A^D_n$, $B^{D,\cdot}_n$ and
$\boldsymbol\sigma^{D,(n)}$, as §3 already lists. New §3 row: $G$ (the Lucas strip growth factor, which clashes
with the matrix $G$ of Chapter 28) and $S_t$ (the index level in put–call parity, which clashes with the surplus
ratio of Chapter 37).

Deviations and mismatches:
- Chapter 48 is not merged, so the bridge names it by title (*Horizon dependence*) without a link. Chapter 47
  merged during this task and is linked. Both bridge sentences match what chapter 47 shows and what the
  curriculum asks of chapter 48.
- The stack shows each strip's price as a share of the index, so it sums to the index (100%) rather than to the
  index price–dividend ratio in months. This is the same stack divided by $P_t/D_t$, and the readout gives the
  index $d_t - p_t$ and the dividend yield. The curriculum's "slope" is a yield spread. The chapter defines it, but
  the slope it studies is in one-period premia, as Gormsen's is.
- At ±3 standard deviations of $x^D_t$ the slope reaches about ±47 points. That is the estimated model ($x^D_t$ has a
  stationary standard deviation of about 0.25 around 0.04), and the prose reports the ±1 standard deviation values.

Where jobs ran: everything ran on this MacBook (`npm ci`, unit tests, static build, screenshots, click-through and
Playwright checks on seeded simulations and committed files). Nothing read CRSP, option or tick data. No cluster
or PC job was needed.

Verified revision: the commit that adds this file. Proposed follow-ups: link chapter 48 from the bridge once it
merges.
