# TASK-219 outcome: Chapter 61, Demand systems

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: `npm ci` exit 0;
  `npm test` exit 0, "Test Files 141 passed (141)", "Tests 1968 passed (1968)", with `tests/chapter61-numbers.test.ts`
  (15 tests) and `tests/notation.test.ts`. `npm run build` exit 0, "Result (387 files): 0 errors, 0 warnings,
  2 hints", "64 page(s) built". The hints are unused names in `src/lib/finance/news.ts` (issue #88) and
  `src/lib/finance/zeroBeta.ts`, which this task does not touch.
- [x] `npm run screenshots -- 61-demand-systems` passes in both themes at desktop and phone size, and I inspected the
  images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`. With a
  Playwright script I took each widget in both views and themes at 1280 and 375 px, and the page in 1,300–1,500 px
  slices (dark phone, light desktop), and read them. A check at 360 and 375 px finds no `.katex-display` wider than
  its box, no readout cell that wraps and no horizontal overflow. What I fixed after looking: the y-axis titles sat on
  the fund's curve and on asset 1's bar, so the plots now leave room above and to the left; the caption broke a ")"
  onto its own line at 375 px; three inline formulas left a lone "." or ";" on the next line; `$i$'s` rendered with a
  backwards quote, so those sentences are reworded.
- [x] `npm run clickthrough -- 61-demand-systems` passes and reports every widget of the chapter. Evidence: exit 0 and
  two ✓ lines, one per copy of `DemandSystem` (Intuition, Playground), each "18 actions at 1280px, 18 actions at
  360px" over the segmented "View" (Demand, Shock), the sliders "Float shock, log shares" and "Trader's ξ0,1", the
  select "Shocked asset" (all eight assets) and the buttons "New seed" and "Reset". Every control stays mounted and
  enabled in both views. A separate Playwright run moved the ξ slider by keyboard (arrow keys) and checked the readout
  against the prose: 0.95 gives −0.459, 0.219 and 120 steps; asset 8 gives −0.247; New seed shows seed 62; Reset
  returns to −0.175, 0.575 and 53 steps.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 21 Hook,
  40 Intuition, 67 Formalisation, 270 Playground, 283 Check yourself and 309 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command lists `DemandSystem.tsx` and the
  chapter and prints "no hex colours". The same grep on `demandSystemSample.ts` and the numbers test finds nothing.
- [x] `DemandSystem` and the prose numbers compute through `demandSystem.ts`, and every simulation is seeded through
  `src/lib/math/rng.ts`. Evidence: the widget and the test call `threeInvestorDemo`, `clearMarket`, `supplyShock`,
  `aggregateElasticity`, `demandWeights` and `simulateDemandEconomy` through `demandSystemSample.ts`; the test also
  calls `demandElasticity`, `coliquidity`, `instrument`, `estimateDemand`, `simulateDemandPanel` and
  `varianceDecomposition` directly. The library draws with `normalRng` and `mulberry32` from `rng.ts`. The widget
  starts at seed 61 (`DEFAULT_SEED`), and "New seed" adds one (see Deviation 1).
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,956 words from
  `awk 'NR>8' src/content/chapters/61-demand-systems.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-221 and earlier chapter tasks; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Four new files and one changed file:
- `src/content/chapters/61-demand-systems.mdx`: the chapter, with frontmatter `part: 17`, `chapter: 61`,
  `difficulty: 3`, `prerequisites: [7, 57]`. It links Chapters 7, 24, 57 and 60 (merged). Chapter 62 is named by
  title, without a link, in "Recap & next up" only.
- `src/components/plots/DemandSystem.tsx`: the widget, on `PlotFrame`, `WidgetFrame`, `Segmented`, `Slider`, `Select`
  and `Button`, coloured with CSS variables only. "Demand" draws each investor's demand curve for the chosen asset
  (log price against log shares held, other prices fixed) and the aggregate curve, against the supply line before
  (solid) and after (dashed) the shock. "Shock" shows every asset's log price before (hollow) and after (filled) and
  the changes as bars, with a dashed bar for the change that the asset's own aggregate elasticity alone predicts. The
  readout names, one per row: the seed, the shocked asset's change in log price, the elasticity-only change, the
  aggregate elasticity, the solver steps and the share of the asset each investor holds. Investors are told apart by
  line style (dotted, dashed, dash-dot) and by a text label on each curve, in a neutral colour, since §4 has no colour
  for an investor; the aggregate curve and the model's prices are `--c-model`.
- `src/components/plots/demandSystemSample.ts`: the widget's economy (`demandEconomy`), the log shares held of one
  asset (`sharesHeld`) and one `demandView` per setting of the controls.
- `tests/chapter61-numbers.test.ts`: every number in the prose, plus two checks that the helpers match the library
  (the aggregate curve's slope at the clearing price equals `aggregateElasticity` to 1e-3, and `demandView` returns
  `supplyShock`'s output).
- `docs/STYLE_GUIDE.md`: one row in the Part XVII table, $\delta_i(n)$ (see Notation).

**How.** I read Koijen & Yogo (2019), NBER working paper 21749 (revised July 2019), in
`source/papers/KoijenYogo2019.pdf` with `pdftotext -layout`, and cite pdf pages (printed page = pdf page − 1). The
chapter cites the 2019 *Journal of Political Economy* article in the short form. Facts taken from it: Form 13F, the
\$100 million threshold and 68% (pdf pp. 4, 17); the median institution's 67 stocks and the household sector as the
residual (pdf p. 17); Corollary 1 and eq. (10) (pdf p. 11); eqs. (11)–(13) (pdf p. 12); eqs. (14)–(16) and
Assumption 2 (pdf p. 13); homogeneous demand and the market portfolio, eq. (17), Proposition 2 and the Lucas critique
(pdf p. 14); eq. (18) (pdf p. 18); eq. (19) and mandates (pdf p. 19); eq. (20) (pdf p. 20); the first-stage critical
value 4.05 and eq. (21) (pdf pp. 22–23); eq. (22) (pdf p. 24); eq. (23), 0.64% and 0.22% (pdf p. 25); eq. (24) and
26% (pdf p. 26); eq. (25) and Table 3 (pdf pp. 26–27, 40); Appendix C and "fewer than 100 steps" (pdf pp. 56–57). I
derived the weights from eq. (10), the index fund, the own-price elasticities, the aggregate elasticity as a
holdings-weighted average and the coliquidity matrix myself, and checked each against the library and its tests.

**Notation.** The chapter writes §3's Part XVII symbols and states each replacement in the prose where it appears:

| Curriculum / paper | Chapter (§3) | Why |
|---|---|---|
| $\beta_{0,i}$ | $\xi_{0,i}$ | §3 keeps $\beta$ for exposures |
| $\beta_{1,i}'x(n)$ (and the intercept $\beta_{K,i}$) | $\xi_i'z(n)$, constant first | $x_t$ is §3's predictor |
| $\epsilon_i(n)$ | $\mathit{ld}_i(n)$ | $\varepsilon$ is §3's residual |
| $A_i$ | $W_i$ | $A$ is the VAR matrix |
| $s(n)$, $q_i$, $q$ | $\mathit{so}(n)$, $\mathit{sh}_i(n)$, $\mathit{sh}(n)$ | §3's Part XVII rows |
| $G_i$, $H$, $f$, $g$ | $\mathcal{G}_i$, $\mathcal{H}$, $\mathcal{F}$, $\mathcal{P}$ | §3's Part XVII rows |
| $\widehat{me}_i(n)$ | $\mathit{me}^{\mathrm{IV}}_i(n)$ | a hat is an estimate in §3 |

New in §3: $\delta_i(n) = w_i(n)/w_i(0)$, the paper's symbol, which the derivations of the weights, the index fund and
the elasticities need. It always carries an investor and an asset, so it never reads as the time-discount factor
$\delta$, Chapter 66's $\delta_{\mathrm{LW}}$ or $\delta_{\text{HJ}}$. I rebased onto origin/main at d6c6295 before
adding the row and kept every row; `tests/notation.test.ts` passes. The intercept and a holder's share of an asset take
no new letter: the chapter writes $\xi_i'z(n)$ and $W_iw_i(n)/\mathit{ME}(n)$.

**Deviations from the spec, and choices worth knowing.**
1. **New seed.** `threeInvestorDemo` fixes its draws at `DEFAULT_SEED` and takes no seed. At seed 61 the widget is
   that demo exactly. "New seed" keeps its assets, wealth, universes and intercepts and redraws only latent demand,
   from `simulateDemandEconomy(seed, …)` with the same law, $\exp(0.4e - 0.08)$ (three broad investors, σ = 0.4, no
   common part). The intercepts do not depend on latent demand, so they stay valid, and nothing is drawn outside the
   library. The caption says that New seed redraws latent demand.
2. **The three investors.** The spec suggests an index fund, a value investor and an elastic trader. `threeInvestorDemo`
   rejects $\xi_{0,i} \ge 1$, so the widget's investors are the demo's: an elastic trader (assets 1–5, $\xi_{0,1}$ on
   the slider, 0.3 by default), a stock picker (assets 4–8, 0.5) and a broad fund (all eight, 0.7, the nearest to an
   index fund). No investor has a value tilt that the library sets on purpose, so none is called a value investor.
   The slider runs from −0.5 to 0.95; the index fund appears in the prose (eq. 13) instead.
3. **The shock is a float shock**, as TASK-213's Deviation 1 and follow-up ask: the prose says why a change in shares
   outstanding alone moves the price one for one at any elasticity.
4. **Solver steps** are those of `clearMarket` from its default start for the economy before the shock, since
   `supplyShock` does not return its steps. They change with the ξ slider and New seed.
5. **Readout rows** add "Seed" and "Elasticity alone" to the four the spec names.
6. **Demand curves** hold the other prices at their values before the shock, so the new equilibrium point sits a hair
   off the drawn curve when cross-effects matter; the caption says so.
7. No animation and no `useTweened`, so `prefers-reduced-motion` has nothing to stop and issue #120 does not arise.

**Curriculum.** Mismatches with chapter 61's entry in `docs/CURRICULUM.md`, reported, not edited:
1. Its Key math puts latent demand inside the exponential, $\exp(\beta_{0,i}me(n) + \beta_{1,i}'x(n) + \epsilon_i(n))$.
   The paper's eq. (10) multiplies by $\epsilon_i(n) \ge 0$ outside it, and §3 does too; the chapter follows §3.
2. Its market clearing writes $A_i$; the chapter writes §3's $W_i$.
3. Its widget line ("three seeded investors, a supply shock, and the price change at different elasticities") is met
   by the "Shock" view with the ξ slider.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots, click-through,
the Playwright checks and scratch library probes (seconds, one core) on seeded simulations. Nothing read CRSP, option
or tick data. Nothing went to the cluster or the CEMFI PC.

**Verified revision.** 07e6431 on `goal/course-site/task-219`, rebased onto origin/main at d6c6295. The Verify
commands above ran on that tree; this outcome file is the only later change.

**Proposed follow-ups.**
1. Give `threeInvestorDemo` a seed argument, so "New seed" can redraw the whole demo and `demandSystemSample.ts` can
   drop its latent-demand redraw.
2. Export the log shares held, $\log(W_iw_i(n)) - p(n)$, from `demandSystem.ts`, so `sharesHeld` can go.

## Voice review

| Rule of `docs/STYLE_GUIDE.md` §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Intuition shows the three demand curves and the supply line before any formula: "The price sits where it crosses the vertical supply line." |
| Data before theory, where we can | "By the end of their sample these institutions held 68% of the US stock market, and from 2015 to 2017 the median institution held only 67 stocks." (13F data are licensed, so the chapter states the facts and seeds its economy.) |
| One idea per section | Hook: nobody holds the market. Intuition: demand curves add up to a steep curve. Formalisation: one subsection per step (CAPM, demand, index fund, elasticities, clearing, estimation, price impact, decomposition, limits). Playground: a supply shock across assets. |
| Start with a question the reader has | "A large holder must sell a tenth of a company's shares. Nothing about the company has changed. How far must the price fall before other investors take the shares?" |
| Write to one reader, as "you" | "With one asset you can see why: $\mathcal{F}(p) - p$ is the log shares demanded minus the log shares outstanding." |
| Give the honest version | "A change in shares outstanding alone, such as a split, is different: market equity does not move, so the price per share falls one for one at any elasticity." |
| Say what the evidence can and cannot show | "Our shares follow from the changes we chose to simulate, so they show the method, not a fact." and "Our seeded economies show how the pieces fit, not how elastic real demand is." |
| Don't skip steps in derivations | The weights from eq. (10) in three numbered steps, the own-price elasticity in three, and the coliquidity matrix in three. |
| Graduate rigour comes in gradually | Part XVII is ●●●: elasticity matrices, a fixed point and GMM with instruments, each read in words ("a price cut of 1% raises the shares investors want by about half a percent"). |
| Papers in our own words | "A stock in more, and larger, investors' universes has demand unrelated to latent demand, and so a higher price." No text, figure or table is copied; the paper's numbers are named as theirs. |

## Numbers in the prose

All tests are in `tests/chapter61-numbers.test.ts`, in three describe blocks: "the widget economy, seed 61" (W),
"the playground" (P) and "estimation and the variance decomposition, seed 61" (E). Assets are numbered from 1 in the
prose and from 0 in the code.

| Number in the prose | Where | Test |
|---|---|---|
| 0.1 log points is about 10.5% more shares | Intuition, Recap | W: "a float shock of 0.1 is 10.5% more shares…" |
| Asset 1 falls by 0.175 in logs, about 16% | Intuition, Formalisation, Playground, Recap | W: same test |
| Every investor at $\xi_{0,i} = 0$: 0.100 | Intuition | W: "every ξ_0 = 0 gives exactly 0.100…" |
| Every investor at 0.8: 0.492 | Formalisation | W: same test |
| Asset 1 held 62.5% by the trader and 37.5% by the fund | Formalisation | W: "asset 1: held 62.5%…" |
| Individual elasticities 0.724 and 0.325; aggregate 0.575 | Formalisation | W: same test (and the weighted average to 1e-12) |
| Aggregate elasticities from 0.428 to 0.599, about one half | Formalisation | W: "the eight aggregate elasticities…" |
| 53 steps to clear | Formalisation | W: "the demo clears in 53 steps" |
| $\log(40/9) = 1.492$ and $\log(30/6 + 40/9) = 2.245$ | Formalisation | W: "the trader's instrument…" |
| Coliquidity diagonal 1.59 to 2.29; 0.16 to 0.23 | Formalisation | W: "aggregate coliquidity…" |
| $-0.1/0.575 = -0.174$ against $-0.175$ | Formalisation | W: "the own elasticity alone predicts…" |
| 1,500 assets, seed 61, planted 0.686 | Formalisation | E: "1,500 assets, planted ξ_0 = 0.686…" |
| NLS 1.001 (0.045); GMM 0.701 (0.007); first-stage $t$ 35.71; index check 1 | Formalisation | E: same test |
| 40 assets; shares 0.4%, 4.4%, 2.6%, 5.7%, 86.9% | Formalisation | E: "the decomposition on 40 assets…" |
| Trader at 0.95: elasticity 0.219, fall 0.459, 120 steps | Playground | P: "trader at 0.95…" |
| Trader at −0.50: elasticity 1.071, fall 0.093 | Playground | P: same test |
| Asset 8 moves from 0.245 to 0.247 | Playground | P: "asset 8, which the trader may not hold…" |
| On every seed we tried, a more elastic trader means a smaller fall | Playground | P: "on new seeds…" (seeds 62–66) |
| Wealth 30, 30, 40; universes 1–5, 4–8, all; defaults 0.3, 0.1, asset 1, seed 61 | Intuition, widget | W: "the widget defaults are the demo…" |

Citations, not recomputed: \$100 million, 68%, 67 stocks, 4.05, fewer than 100 steps, 26%, 0.64% and 0.22%, and Table
3's 2.1%, 9.7%, 0.4%, 2.3%, 4.7%, 23.3% and 57.5% (Koijen & Yogo, pages above); slider positions named in "Try this"
(0.10, 0.20, 0.95, −0.50) are inputs.
