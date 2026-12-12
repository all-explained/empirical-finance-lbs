# TASK-224 outcome: Chapter 66, The zero-beta rate

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: after `npm ci` (exit 0), `npm test` prints "Test Files  139 passed (139)", "Tests  1872 passed (1872)" in 111 s, including `tests/notation.test.ts` and the 9 tests of `tests/chapter66-numbers.test.ts`; `npm run
  build` prints "Result (382 files): 0 errors, 0 warnings", "64 page(s) built" and "[build] Complete!".
- [x] `npm run screenshots -- 66-the-zero-beta-rate` passes in both themes at desktop and phone size, and I inspected
  the images; the same for chapters 7, 17 and 58, which show `SMLPlot` unchanged. Evidence: each run prints four ✓
  lines (dark and light, desktop and phone) and no ✗. I read the chapter 66 pages section by section at phone width
  and both widgets in both themes at desktop and 360px. The `BetaPlot`, `FittedPlot` and `CapitalBetaPlot` code is
  untouched (the diff adds only the `zeroBeta` branch, its two props and the new component), and their screenshots
  show the same plots as before.
- [x] `npm run clickthrough -- 66-the-zero-beta-rate` passes and reports every widget of the chapter; the click-through
  of chapters 7, 17 and 58 still passes. Evidence: chapter 66 prints "✓ chapters/66-the-zero-beta-rate/ · WHERE DOES THE LINE MEET ZERO BETA? · 7 actions at 1280px, 7 actions at 360px" for each of its two widgets, listing all four "Test assets" and all three "Sample" options. Chapter 7 passes both widgets (14 and 27 actions), chapter 17 both (8 and 29) and chapter 58 both (13 and 29), at 1280px and 360px.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'
  src/content/chapters/66-the-zero-beta-rate.mdx` prints Hook (line 21), Intuition (35), Formalisation (59),
  Playground (261), Check yourself (276), Recap & next up (302).
- [x] No hex colour in the chapter or its widget. Evidence: the spec's `git diff --name-only origin/main -- …
  | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints "no hex colours". Colours are CSS
  variables (`--c-data`, `--c-model`, `--c-rf`, `--c-error`, `--bg-inset`) and KaTeX macros.
- [x] The `SMLPlot` preset and the prose numbers compute through `zeroBeta.ts`. Evidence: `zeroBetaView` in
  `src/components/plots/zeroBetaSample.ts` builds the panel with `zeroBetaPanel`, the betas, mean returns and line
  with `smlWithIntercept`, and the intercept, its standard errors, the slope, the mean bill and the spread with
  `crossSectionalZeroBeta`. The conditional numbers come from `conditionalZeroBeta`. The only other input is the mean
  market return that fixes the CAPM line at a beta of one, a plain `arithmeticMean` from `src/lib/finance/returns.ts`.
  The test "the widget line is smlWithIntercept's" checks that the drawn line equals `smlWithIntercept`'s.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence:
  `awk 'NR>8' src/content/chapters/66-the-zero-beta-rate.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2865. Frontmatter, imports and display math are left out, as in earlier outcomes.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, which DEC-002 accepts.

## Summary

**What.**
- `src/content/chapters/66-the-zero-beta-rate.mdx`: the chapter, part 17, difficulty 3, prerequisites 7 and 17. It
  links chapters 7, 17, 18, 24, 26, 46, 63 and 65. Chapter 65 is merged, so it is linked.
- `SMLPlot` gets two optional props, `zeroBeta` and `initialAssets`. With `zeroBeta` it draws the new
  `ZeroBetaPlot`: average raw return against CAPM beta, the fitted line with its free intercept (solid,
  `--c-model`), the CAPM line through the average bill rate (dashed, `--c-rf`), and the spread between the two
  intercepts as a bar at beta zero (`--c-error`). The two intercepts are a filled dot and a ring, and each of the
  three marks has a text label, so colour is never the only cue. Controls: a `Segmented` for the test assets
  (size–beta, size–value, industries, all 80) and a `Segmented` for the sample (1973–2020, 2001–2025, 1973–2025).
  Both stay mounted and enabled in every view. The readout has one quantity per row. With no new prop the component
  returns the old plots unchanged.
- `src/components/plots/zeroBetaSample.ts`: the series list for `useSeriesData`, the asset and sample choices, and
  `zeroBetaView`. It adds no loading code.
- `tests/chapter66-numbers.test.ts`: every number in the prose, 9 tests, about 8 s.

**How the chapter covers the Goals and Key math.**
1. Hook: on the 25 size–beta portfolios, beta doubles and the average return barely moves; the line meets beta zero
   at 13.1% against a 4.4% bill.
2. Intuition: the widget, and the two facts it shows (the intercept is far above the bill for every set of test
   assets; its precision depends on the spread of betas).
3. Formalisation: the zero-beta CAPM derived from Chapter 7's frontier condition, with every step in a `<details>`
   block; the free intercept of Chapter 17's second pass, raw against excess returns, with Fama–MacBeth and Shanken
   standard errors; why a beta of one says nothing about $R^0$ (the paper's eq. 9 rearranged, and the variance of an
   OLS intercept); the conditional rate $R^0_t = \vartheta'x_t$, the three infeasible steps, the derivation of
   $w^0$ (eq. 15) and the exactly identified GMM (Chapters 24 and 26) with its moment count; our estimates beside
   Table 1 and pdf pp. 22–24; the bill coefficient above one and the convenience reading (Chapter 46).
4. Playground: the widget on all 80 portfolios, with two "Try this" prompts.
5. Three quizzes. Every symbol in their strings is KaTeX math.
6. Recap: five takeaways, a paragraph on Part XVII (Chapters 63, 65 and 66, the merged ones), and two sentences on
   the course from Part I on, in place of a teaser.

**Notation.** Every symbol is in §3 already (TASK-218 added the Part XVII rows), so `docs/STYLE_GUIDE.md` is
unchanged. The chapter reports each replacement in the prose: the paper's $\gamma$ is $\vartheta$ (in §3 $\gamma$ is
risk aversion), $R_{0,t}$ is $R^0_t$, $Z_t$ is $x_t$, $R_{b,t}$ is $R^f_t$, $\iota$ is $\mathbf 1$, $(\alpha, \beta,
\gamma)$ is $\theta = (a, \beta, \vartheta)$. The Lagrange multipliers are Chapter 7's $\eta_1$, $\eta_2$, and a
vector $\eta$ for eq. (15).

**Readings.** I opened `DiTellaEtAl2024.pdf` (NBER WP 31596) and read pdf pp. 1–25. Every fact taken from it names its
pdf page. Black (1972), Black et al. (1972) and Nagel (2016) appear only as the paper cites them (pdf pp. 5, 8 and
24), and Further reading lists only Di Tella et al. (2024). Ledoit & Wolf (2004) names the library's shrinkage
intensity, not a fact taken from that paper.

**Deviations and mismatches.**
- The chapter's data are `ff25-size-beta-monthly`, `ff25-size-bm-monthly`, `ff30-industry-monthly`, `ff5-monthly`,
  `goyal-welch-monthly`, `fed-ebp-monthly` and `fred-unrate-monthly`. `fred-treasury-monthly` is not used:
  `zeroBetaPanel` takes the bill rate from `ff5-monthly` (`RF`) and the bill yield and term spread from
  `goyal-welch-monthly`.
- `docs/CURRICULUM.md` (not edited) lists for Chapter 66 the data `ff25-size-bm-monthly`, `fred-treasury-monthly`,
  `ff25-size-beta-monthly`, `fed-ebp-monthly`, `fred-unrate-monthly`. The chapter also uses `ff30-industry-monthly`,
  `ff5-monthly` and `goyal-welch-monthly` and does not use `fred-treasury-monthly`. Its Key math matches §3.
- The panel needs every instrument a month before each return month. `fred-unrate-monthly` has no value for October
  2025, so the longer samples end with return month October 2025; `fed-ebp-monthly` starts in January 1973, so no
  sample starts before March 1973. A code comment in `zeroBetaSample.ts` names this limit.
- On our data the bill coefficient is 2.45 with a standard error of 0.80, 1.8 standard errors above one. The chapter
  says so: "suggestive but not decisive at 5%". The paper's is 2.5 of its standard errors above one.

**Verified revision.** The full Verify list ran on the branch on `origin/main` at 00667dd. I then rebased on `origin/main` at d6c6295 (TASK-214, no shared files) and ran again: the chapter 66, `zeroBeta.ts` and notation tests (33 passed), `npm run build` ("Result (386 files): 0 errors, 0 warnings"), and the chapter 66 screenshots (four ✓) and click-through (both widgets ✓).

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, the tests, the build, the screenshots, the click-through
and a few seconds of scratch computation. Nothing read CRSP, option or tick data, and nothing went to the cluster or
the CEMFI PC. The full `npm test` suite takes more than two minutes here; it is the spec's Verify command.

**Proposed follow-ups.** None needed for this chapter. Part XVII's Chapters 61, 62 and 64 are not merged yet; when they
are, the "Where this fits" paragraph of Chapter 66 can name them.

## Voice review

| Rule (§1) | Where Chapter 66 follows it |
| --- | --- |
| Picture first, then the formula | The widget in Intuition shows the two intercepts and the spread bar before the Formalisation writes $\mathbb{E}[R_i] = R^0 + \beta_i(\mathbb{E}[R_m] - R^0)$. |
| Data before theory, where we can | The Hook opens on real averages: "Big stocks with low betas have a beta of 0.65 and averaged 11.5% a year." |
| One idea per section | Intuition has one idea, the free intercept ("That intercept is the average return of a portfolio with zero beta"); each Formalisation subsection takes one step. |
| Start with a question the reader has | "If it carries no risk premium, why is its return three times the bill rate?" |
| Write to one reader, as "you" | "Change the test assets and the sample, and watch two numbers"; terms such as **free intercept** and **exactly identified** are explained where they first appear, and earlier chapters are linked. |
| Give the honest version | "If the pricing errors were independent with variance $\sigma^2_\alpha$ … The Fama–MacBeth standard error drops the independence, but the shape stays." |
| Say what the evidence can and cannot show | "Our $\vartheta_{\text{bill}}$ of 2.45 is 1.8 standard errors above one, suggestive but not decisive at 5%", and the warning callout on a missing factor. |
| Don't skip steps in derivations | The zero-beta CAPM goes from $\operatorname{Cov}(R_i, R_m) = \eta_1\mu_i + \eta_2$ to the result in a `<details>` block; $w^0$ is derived from its first-order condition in three steps. |
| Graduate rigour comes in gradually | A ●●● chapter with Kronecker moments and matrix algebra, each with a plain reading: "There are as many moments as parameters, so … GMM sets every sample moment to zero." |
| Papers in our own words | Di Tella et al.'s eqs. (9), (12), (15), the three steps (pdf p. 15), the moments (pp. 16–17), the data (pp. 16–19) and Table 1 (p. 23) are retold and cited by pdf page; no text, figure or table is copied. |

## Numbers in the prose

All tests are in `tests/chapter66-numbers.test.ts`. Data: the committed series; sample 1973-03 to 2020-12 (574 return
months, `DI_TELLA_SAMPLE`) unless the row names another. Rates are % a year (monthly ×12). The paper's own numbers
(130 portfolios, 49 industries, Table 1 column 1, 12.0, 3.7, 8.3, 9.3, about 7.6, about 0.8) are citations named as
theirs; the one piece of arithmetic on them (2.5 standard errors) is tested.

| Number | Where | Test |
| --- | --- | --- |
| 574 months, March 1973 to December 2020 | Hook, Formalisation | hook: 574 months … |
| Bill 4.4%, market 11.8% | Hook, Intuition, Formalisation | hook: 574 months … |
| Beta 0.65, 11.5% (BIG-LoBETA); beta 1.52, 13.6% (ME2-BETA5) | Hook | hook: 574 months … |
| $\hat R^0$ 13.1% a year, 1.09% a month; s.e. 2.2 (Fama–MacBeth and Shanken) | Hook, Intuition, Formalisation, Recap | the intercept 13.1% … |
| Spread 8.7, 3.9 standard errors; "three times the bill rate" | Hook, Formalisation, Recap | the intercept 13.1% … |
| Market premium over $R^0$, 0.8% a year | Formalisation | the intercept 13.1% … |
| Size–value: betas 0.87 to 1.40, 17.5% (s.e. 5.2) | Intuition, Formalisation | other test assets … |
| Industries 12.0% (s.e. 3.0); all 80, 12.8% (s.e. 2.5) | Intuition | other test assets … |
| Size–beta betas 0.65 to 1.52 | Formalisation | other test assets … |
| 2001–2025 size–beta: bill 1.7, 7.3% (s.e. 3.0), spread 5.6, 1.85 s.e. | Playground | playground: 2001–2025 … |
| 2001–2025 size–value: 12.1% (s.e. 5.4), betas 0.87 to 1.40 | Playground | playground: 2001–2025 … |
| 80 portfolios, $K = 7$, $80 \times 8 + 6 = 646$ moments, $\delta_{\mathrm{LW}} = 0.011$, 24 iterations | Formalisation | 80 portfolios, K = 7 … |
| $\vartheta$: 2.45 (0.80), 0.05 (0.13), −0.51 (0.32), 0.08 (0.14), −2.28 (1.04); constant 1.07 (0.13) | Table | Table 1 beside ours … |
| Wald 13.1, $p$ = 0.022 | Table | Table 1 beside ours … |
| "about half of theirs or less"; "Wald statistic is smaller" | Formalisation | Table 1 beside ours … |
| 12.9, 3.8, 9.1, 6.8, 8.4; Sharpe 0.87 | Summary table, Recap | the summary rows … |
| Spread standard deviation 5.8 | Formalisation | the summary rows … |
| 1.45 a point; 1.8 s.e. above one; theirs 2.5 | Formalisation, quiz 2 | more than one for one … |
