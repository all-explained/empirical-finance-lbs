# TASK-222 outcome: Chapter 64, Asset embeddings

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence, on 24ad95f (rebased on
  origin/main 183861a): `npm ci` exit 0; `npm test` exit 0, "Test Files 143 passed (143)", "Tests 1994 passed (1994)",
  with `tests/chapter64-numbers.test.ts` (17 tests) and `tests/notation.test.ts`. `npm run build` exit 0, "Result (392
  files): 0 errors, 0 warnings, 2 hints". The hints are the unused `Matrix` in `src/lib/finance/news.ts` (issue #88) and
  the unused `N` in `src/lib/finance/zeroBeta.ts`; this task touches neither file.
- [x] `npm run screenshots -- 64-asset-embeddings` passes in both themes at desktop and phone size, and I inspected the
  images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`. I cut each
  full-page image into slices and read every slice with a widget or display math. A Playwright check at 360 and 375 px,
  with the `<details>` block open, finds no `.katex-display` wider than its box, no page wider than the viewport and no
  readout cell that wraps, for every one of the 40 assets in the asset list. What I fixed after looking: the "100%"
  tick of the variance panel was clipped (the axis now reads "share of variance, %" with ticks 0, 50, 100); the R² axis
  title touched the 0.74 bar label (the panel now runs to 1.15); the neighbour rows wrapped at 360 px (now
  "Nearest (cos) · Tech 5, 0.998"); the R² value labels overlapped at phone width, so below a 420 px plot they are
  dropped and the y axis reads the bars.
- [x] `npm run clickthrough -- 64-asset-embeddings` passes and reports every widget of the chapter. Evidence: exit 0 and
  two ✓ lines, one per copy of `EmbeddingMap` (Hook on "Map", Playground on "Fit"), each "49 actions at 1280px, 49
  actions at 360px" over segmented "View" (Map, Fit), select "Asset" (all 40 assets), slider "Noise in holdings, SD of
  ξ_ia", slider "How much investors differ" and button "New seed". Every control stays mounted and enabled in both
  views, and "View" comes first, so the click-through drives the other controls on the Fit view, which also runs the
  benchmarks.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 21 Hook,
  41 Intuition, 61 Formalisation, 273 Playground, 285 Check yourself and 311 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command prints "no hex colours". (Before the
  rebase it also listed `DemandSystem.tsx`, a file that `origin/main` had gained, with a "No such file" error; after the
  rebase the list is this task's files.) The same grep on `embeddingSample.ts` and the numbers test finds nothing.
- [x] `EmbeddingMap` and the prose numbers compute through `assetEmbeddings.ts`, and every simulation is seeded through
  `src/lib/math/rng.ts`. Evidence: the widget and `tests/chapter64-numbers.test.ts` call `simulateHoldings`,
  `fitEmbeddings`, `nearestNeighbours`, `cosineSimilarity`, `maskedHoldingBenchmark`, `valuationBenchmark`,
  `comovementBenchmark` and `alignEmbeddings`, directly or through `src/components/plots/embeddingSample.ts`, which
  holds no formula. The library draws with `normalRng` and `mulberry32` from `rng.ts`; the widget starts at seed 1 and
  "New seed" adds one.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,978 words from
  `awk 'NR>8' src/content/chapters/64-asset-embeddings.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199, TASK-201, TASK-209 and TASK-221; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Four new files and one style-guide row:
- `src/content/chapters/64-asset-embeddings.mdx`: frontmatter `part: 17`, `chapter: 64`, `difficulty: 3`,
  `prerequisites: [6, 61]`. It links Chapters 6, 30, 31 and 61. Chapter 61 was merged (183861a) while this task ran; I
  rebased, read it, and the chapter now states that Chapter 61's log demand is eq. (1), with $1 - \zeta_i = \xi_{0,i}$
  and $V_i$ in the role of $W_i$. Chapter 65 is named by title in "Recap & next up" only.
- `src/components/plots/EmbeddingMap.tsx`: the widget, on `PlotFrame`, `WidgetFrame`, `Segmented`, `Select`, `Slider`
  and `Button`, coloured with CSS variables only.
- `src/components/plots/embeddingSample.ts`: the widget's defaults, slider ranges and thin wrappers around the library
  (one economy view per seed and setting, the three neighbours, both benchmarks).
- `tests/chapter64-numbers.test.ts`: every number in the prose.
- `docs/STYLE_GUIDE.md` §3, Part XVII table: one row for $\tilde h_{ia}$, $\tilde h_i$ and $\Sigma_h$ (see Notation).

**How.** I read Gabaix, Koijen, Richmond & Yogo (2024), NBER working paper 33651, pdf pp. 1–15, 20–28, 31–35 and
50–52, as images. Pages cited are pdf pages (printed page = pdf page − 1). Facts taken from it: the US fund holdings and
sample (pdf pp. 4 and 23), eqs. (1)–(2) and the "all relevant information" assumption (pdf p. 8), eq. (3), the
Koijen–Yogo microfoundation and identification through heterogeneity (pdf p. 9), PCA of document–word matrices (pdf
pp. 10–11), eq. (4) (pdf p. 11), the zero-position variants and ten-fold cross-validation (pdf pp. 12–13), Word2Vec and
eq. (5) (pdf pp. 11, 13–14), transformers (pdf pp. 14–15), one quarter of data (pdf p. 4), eqs. (10)–(15) (pdf pp.
20–21), Table 1 (pdf p. 25), Figures 4, 5, 8, 9, 10, 11 and 12 by direction only (pdf pp. 27, 28, 31–34), eqs.
(A2)–(A8) and the second identification condition (pdf pp. 50–51). I derived the linearised clearing, the reduced form
and the PCA steps myself and checked them against the library's doc comments and tests (TASK-216). Koijen & Yogo (2019)
is named only as the paper's source for eqs. (1)–(2), and through Chapter 61.

The widget has two views:
1. "Map": the fitted two-dimensional $\hat x_a$ of the 40 assets, one data unit the same number of pixels across and up
   (so the angles that cosine similarity measures look right), clusters marked by shape (circle, square, triangle,
   diamond) and colour, the chosen asset ringed and labelled, lines to its three nearest neighbours, and a dashed ray
   from the origin through it.
2. "Fit": the shares of the variance of log holdings explained by the fixed effects and by each dimension, and the
   out-of-sample R² of the valuation (solid) and comovement (dashed) benchmarks for the embeddings, the
   characteristics and the placebo.

The readout names the asset, its three neighbours with their cosine similarities, the share explained by the two
dimensions and the masked hit rate ("9 of 12 funds"), one per row. Nothing animates, so `prefers-reduced-motion` has
nothing to stop and issue #120 does not arise. The quizzes write every symbol as KaTeX, with every backslash in
`options` doubled, and the chapter uses plain `<details>`.

**Notation.** Symbols follow the Part XVII rows of §3 (TASK-216). Replacements, each stated in the prose where it
matters:

| Source | Chapter | Why |
|---|---|---|
| Curriculum $H \approx UV'$ | $[h_{ia} - \delta_i - \delta_a] \approx UV'$, $U$ rows $\lambda_i'$, $V$ rows $x_a'$ | §3 row: $UV'$ fits the log holdings net of fixed effects; a bare $H$ is the rotation |
| Curriculum $v_i'v_j/(\lVert v_i\rVert\lVert v_j\rVert)$ | $\cos\angle(x_a, x_b) = x_a'x_b/(\lVert x_a\rVert\lVert x_b\rVert)$ | the paper's $x_a$; $\theta$ is the GMM vector in §3, so the angle is written $\angle$ |
| Paper $\epsilon_{ia}$ | $\varepsilon_{ia}$ | §3's residual |
| Paper $\alpha$ (eqs. A3–A6) | "const" | $\alpha$ is a pricing error in §3 |
| Paper $\hat h_{ia}$; the double-demeaned matrix | $\tilde h_{ia}$, $\tilde h_i$, $\Sigma_h$ (new row) | a hat is an estimate; $M$ would be the SDF |
| Library's Procrustes $R$ | $H$, "orthogonal: $HH'$ is the identity" | $R$ is a return; the §3 rows reserve a bare $H$ for the rotation; $I$ counts investors, so no identity matrix $I$ appears |
| Paper $\beta_m$; intercepts $\delta_t$, $\delta_m$; $r_{am}$ | $f_m$; "const"; $R_{am}$ | §3 row for $f_m$; no new letter for an intercept; $r$ is a log return |
| Normalisation $\tfrac1A\sum_a x_ax_a' = I$ | $\tfrac1A\sum_a x_{ak}x_{al} = \mathbf{1}\{k = l\}$ | $I$ counts investors |

The new §3 row, added in the Part XVII table after the $U$, $V$ row: $\tilde h_{ia}$, $\tilde h_i$; $\Sigma_h$, the
double-demeaned log holdings and their covariance across investors. It names the clashes it avoids: the paper's hat (an
estimate in §3), Chapter 63's subjective $\tilde p_t$ and $\tilde{\mathbb{E}}_t$, §3's return covariance $\Sigma$, and
$M$, the SDF.

**Deviations.**
1. Cluster colours. §4 has no categorical palette, so the four clusters use `--c-data`, `--c-rf`, `--c-factor` and
   `--c-signal`, tokens no other mark in this widget uses; shape is the cue that does not depend on colour, and the
   legend pairs each glyph with its name. The variance and R² bars, both fitted quantities, use `--c-model`, the fixed
   effects the neutral `--text-muted`.
2. The Fit view shows both cross-sectional benchmarks (valuation and comovement) for the three models, six bars, where
   the spec names "the three benchmark scores". The masked test has no characteristics model in the library, so its
   hit rate is in the readout and the prose.
3. The benchmarks take about half a second, so they run only on the Fit view, 200 ms after a setting rests, with
   "computing the benchmarks…" in the plot meanwhile. The map and readout update at once.
4. The noise slider runs from 0.1 to 1.5. With no idiosyncratic demand and identical investors every holding is the
   same and `fitEmbeddings` throws; I report this below rather than change the library. "How much investors differ"
   runs from 0 to 2 (the library's `tasteSpread`).
5. The "masked hit rate" is the library's top-1 share with cosine scoring, not the paper's eq. (16); the prose says
   that the paper scores recommender fits by a logit.

**Curriculum.** Mismatches with chapter 64's entry in `docs/CURRICULUM.md`, which I did not edit:
1. Key math $H \approx UV'$ and $v_i$, $v_j$: replaced as in the table above.
2. Goals say "predict returns and co-movement". The paper and the library test the cross-section of returns within a
   month (comovement, eqs. 13–14), not expected returns; the paper says a test of average returns needs decades of data
   (pdf p. 20). The chapter claims only comovement.

**Library limits met (no defect).** `simulateHoldings` with `noise: 0` and `tasteSpread: 0` makes `fitEmbeddings`
throw "symmetricPower: matrix must be positive definite": the holdings then vary only by investor, so there is
nothing for an embedding to fit. The widget's
noise floor of 0.1 avoids it. Not a blocker; a follow-up could make the library return zero shares instead.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test` (about 3 minutes in all, this test file about
1 second), `npm run build`, screenshots, click-through, the Playwright checks and short library calls on seeded data
(seconds, one core). Nothing read CRSP, option or tick data, and nothing went to the cluster or the CEMFI PC.

**Verified revision.** 24ad95f on `goal/course-site/task-222`, rebased on origin/main 183861a. The Verify commands above
ran on that tree; this outcome file is the only later change.

**Proposed follow-ups.**
1. A categorical palette in §4 for planted groups, so widgets need not borrow semantic tokens.
2. `fitEmbeddings` could report zero shares instead of throwing when the holdings have no variation beyond the fixed
   effects.

## Voice review

| Rule of `docs/STYLE_GUIDE.md` §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Hook shows the map and its neighbours before any equation: "The widget sees only the log holdings, never the group names, and places each stock in a plane." |
| Data before theory, where we can | Holdings are licensed, so the chapter opens on the paper's data in words and on seeded data in numbers: "60 funds and 40 stocks in four planted groups … so we see 1,400 of the 2,400 possible positions." |
| One idea per section | Hook: holdings reveal similarity. Intuition: the word–asset analogy and angles. Formalisation: one subsection per step (demand, reduced form, identification, low-rank fit, rotation, three tests, the paper's additions). Playground: what heterogeneity and noise do. |
| Start with a question the reader has | "Can you learn what a stock is from who holds it, the way a language model learns what a word means from the sentences it appears in?" |
| Write to one reader, as "you" | "You want the stocks most like a given bank." |
| Give the honest version | "With positions missing, the parts are not at right angles, so the shares need not add up to 100%. And our funds hold their favourites, so the missing positions are not missing at random." |
| Say what the evidence can and cannot show | "What this can and cannot show. Our valuations and returns load only on $x_a$, so embeddings must win once the fit recovers them … One seed is one draw: on seeds 2 and 3, the hit rate is 8 and 5 of 12." |
| Don't skip steps in derivations | Linearised clearing in a `<details>` block, the price and reduced form term by term, and four numbered steps from eq. (4) to Chapter 6's PCA. |
| Graduate rigour comes in gradually | Part XVII is ●●●: matrix notation and an eigen-argument, each with a plain reading ("The price has squeezed $K$ numbers into one, and no fit of holdings can unsqueeze them"). |
| Papers in our own words | "A transformer such as BERT gives each stock a contextual embedding, … as "cold" means different things in "a cold drink" and "a cold welcome"." The paper's own example is different; no text, figure or table is copied, and figures are described by direction only. |

## Numbers in the prose

All tests are in `tests/chapter64-numbers.test.ts`, in the describe blocks "the economy, seed 1" (E), "similarity" (S),
"the fit" (F), "the three tests" (T) and "playground" (P). The paper's sample years (2005 to 2022), page, equation,
figure, table and chapter numbers are citations and are not recomputed. Settings named in the prose ($K = 2$, seed 1,
$\eta_\lambda = \eta_x = 1$, the 80/20 split, ten folds, 20 quarters, 36 months, seeds 2 and 3, slider positions 0, 2
and 1.5) are inputs; those the widget or test sets are checked in E.

| Number in the prose | Where | Test |
|---|---|---|
| 60 funds, 40 stocks, four groups (Tech, Banks, Energy, Health); seed 1, $K = 2$ | Hook, Formalisation | E: "defaults: seed 1, K = 2, 60 funds, 40 stocks in four groups of ten; noise 0.5 and taste spread 1" |
| Twenty funds hold every stock, forty hold 15; 1,400 of 2,400 positions | Hook | E: "20 funds hold every stock, 40 hold 15; 1,400 of 2,400 positions are held" |
| Slider settings 0, 2 (taste) and 1.5 (noise) | Playground | E: "slider ranges reach the settings of "Try this": taste 0 and 2, noise 1.5" |
| Tech 5, Tech 2, Tech 6; 0.998 | Hook try-this, Intuition | S: "Tech 1: nearest Tech 5, Tech 2, Tech 6; cosine with Tech 5 is 0.998" |
| Banks 1, Energy 1 neighbours in own group; 39 of 40 | Hook try-this | S: "Banks 1 and Energy 1 have neighbours from their own group; 39 of 40 nearest neighbours share the group" |
| −0.967 (Tech 1, Energy 1); 0.166 (Tech 1, Banks 1) | Intuition | S: "Tech 1 against Energy 1: −0.967; against Banks 1: 0.166" |
| 0.96 = 24/25 | Quiz 3 | S: "quiz: (3, 4) and (4, 3) have cosine similarity 24/25 = 0.96" |
| 23.4%, 16.9%, 40.3%; 54.5% | Formalisation, low-rank fit | F: "dimension 1 explains 23.4%, dimension 2 16.9%, together 40.3%; fixed effects 54.5%" |
| 0.105; 0.968 | Formalisation, rotation | F: "after the best rotation the fit misses the planted embeddings by 0.105; …weight 0.968" |
| 0.738, 0.433, 0.007, 0.770; 0.711 | Three tests | T: "valuation over 20 quarters: embeddings 0.738, characteristics 0.433, placebo 0.007, planted 0.770, both 0.711" |
| 0.279, 0.130, −0.008 | Three tests | T: "comovement over 36 months: embeddings 0.279, characteristics 0.130, placebo −0.008" |
| 12 test funds; 25 stocks not held; 9 of 12 first, 10 in the top ten | Three tests | T: "masked holding: 12 test funds with 26 candidates (the hidden stock and 25 not held); 9 first, 10 in the top ten" |
| Placebo none and 4; 1/26, about 3.8% | Three tests | T: "placebo: first for none, top ten for 4 of 12; a random guess is first with probability 1/26, about 3.8%" |
| Seeds 2 and 3: 8 and 5 of 12 | Three tests | T: "seeds 2 and 3: the hit rate is 8 and 5 of 12" |
| Taste 0: 1.5%, 1 in 12, 9 of 40 | Playground | P: "identical investors (taste spread 0): 1.5% in two dimensions, 1 of 12, 9 of 40 nearest neighbours in the group" |
| Taste 2: 74.6%, 9 of 12, all 40 | Playground | P: "taste spread 2: 74.6%, 9 of 12, all 40" |
| Noise 1.5: 26.5%, 2 of 12 | Playground | P: "noise 1.5: 26.5% and 2 of 12" |
