# TASK-165 outcome: Chapter 45, spanned and unspanned factors

## Acceptance

Verified revision: `34802e4` (the chapter commit, on `origin/main` `22e97a6`). The outcome commit adds only this file.
Every check ran on the MacBook: the chapter reads only the committed `gsw-zero-coupon` and `fred-macro-monthly` files
and seeded simulations, and each check took seconds to about a minute.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 98 passed (98)`, `Tests 1146 passed (1146)`, including
  `tests/notation.test.ts` and the new `tests/chapter45-numbers.test.ts` (7 tests). `npm run build` exit 0,
  `Result (281 files): 0 errors, 0 warnings, 1 hint`, `46 page(s) built`. The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots -- 45-spanned-and-unspanned-factors` passes in both themes at desktop and phone size, and I
  inspected the images.
  Evidence: exit 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone` (no console error,
  KaTeX error or horizontal overflow). I read the page in crops: the Intuition, every display equation of the
  Formalisation (each fits the 375px phone; the spanning regression breaks over two lines), the results table, the
  hidden-factor derivation, `SpanningBootstrap` in all four views, the quizzes and the recap. Colour is never the only
  cue: the data's gain is a dashed line labelled "data", the 95th percentile a solid line labelled "95th percentile",
  and the readout key names both by line style.
- [x] `npm run clickthrough -- 45-spanned-and-unspanned-factors` passes and reports every widget of the chapter.
  Evidence: exit 0, `✓ … HOW BIG AN R² GAIN CAN CHANCE PRODUCE? · 7 actions at 1280px, 7 actions at 360px`:
  segmented "View" (Seeded world, Bootstrap on our data), "Maturity" (2-year bond, 10-year bond), "Sample"
  (1985–2025, 1985–2007); button "New seed". The walk clicks "Bootstrap on our data" before it reaches the persistence
  slider, which exists only in the seeded view, so the script never drives it (reported as #166). I drove it with a
  separate Playwright run at 1280px and 360px: keyboard `Home` sets 0 (95th percentile 0.010, 0.5% of samples reach
  the data's gain), `End` sets 0.999 (0.160, 55.5%); the bootstrap views give the table's rows (0.241, 0.6%, 0.152,
  `< 0.001`; 0.088, 3.6%, 0.077, 0.075); `Enter` on "New seed" moves to seed 2 (3.2%, 0.076). No console error, and no
  readout line wraps at 360px.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 23 Hook, 35 Intuition, 65 Formalisation, 237 Playground,
  255 Check yourself, 281 Recap & next up.
- [x] No hex colour in the chapter or its widget.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] `SpanningBootstrap` and the prose numbers use the committed `gsw-zero-coupon` and `fred-macro-monthly` and seeded
  simulations from `src/lib/math/rng.ts`.
  Evidence: `src/components/plots/spanningSample.ts` holds the one hook, `useSpanningSamples`: it reads the curve
  through `useBondView` of `bondSample.ts` and `fred-macro-monthly` through `useSeriesData`, and builds both samples
  with `macroPredictors` and `spanningInputs` of `spanning.ts`. The widget computes only through `spanning.ts`:
  `spanningRegression`, `simulatedSpanning` (seeded, 200 samples per redraw, about 40 ms by the library's note) and
  `spanningBootstrap` (seeded, 1,000 samples, run once per sample, maturity and seed and then kept). Both simulators
  draw through `rng.ts`. The histogram uses `histogram` of `src/lib/stats/moments.ts`. The test reads the same JSON
  files through the same helpers.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,980 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/45-spanned-and-unspanned-factors.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition explains the curve as a summary of what investors know, and the three warning signs, before the Formalisation writes $y_t = \mathcal{A} + \mathcal{B}x_t$ or the regression. |
| Data before theory | The Hook opens on our data: "Regress it on the level, slope and curvature of that month's curve. The $R^2$ is 5.5%. … The $R^2$ jumps to 29.6%." |
| One idea per section | Each `###` carries one step: "The state is a function of yields", "The spanning regression", "Why the usual test rejects too often", "The bootstrap under the null", "On our data", "A hidden factor". |
| A question the reader has | "Does the economy know something the yield curve does not?" and "A clear win for the macro economy?" |
| Write to "you", short sentences, link back | "If you can run the function backwards, today's yields tell you what investors know." The prose links Chapters 4, 12, 42 and 43. |
| The honest version | "This is their simple bootstrap. Even with a bias-corrected VAR their test rejects slightly too often (pdf p. 18). Ours does not correct, so its rejections are a little weaker evidence than its $p$-values say." |
| What the evidence can and cannot show | "What the evidence allows: on 1985–2007, growth and inflation forecast the 2-year bond's return beyond the curve … What it does not allow: a claim that macro risks are unspanned along the curve." and "A failure to reject says the candidates do not track a hidden factor, not that none exists." |
| No skipped steps | The inversion runs in numbered steps from $y_t = \mathcal{A} + \mathcal{B}x_t$ to $x_t = (Q'\mathcal{B})^{-1}Q'(y_t - \mathcal{A})$ and on to $\mathbb{E}_t[rx^{(n)}_{t+1}] = a + b_{\mathit{PC}}'\mathit{PC}_t$; the size problem in five steps; the bootstrap in six; the hidden factor by induction on $B_n' = B_{n-1}'(\Phi - \Lambda_1) + B_1'$. |
| Graduate rigour, with a plain reading | "Two conditions do the work: at most three factors, and an invertible $Q'\mathcal{B}$." and "Yields do not see the factor; returns do." |
| Papers in our own words | "Duffee (2011, pdf pp. 9–11) shows how with a two-factor example; here is the same idea with a third factor." No text, figure or table is copied; Table 2 is quoted as four numbers, marked as theirs. |

## Numbers in the prose

Every number from our data or a seeded simulation is recomputed in `tests/chapter45-numbers.test.ts` (7 tests, all
pass) through `spanning.ts`, `affine.ts` and the helpers of `spanningSample.ts`, on the committed `gsw-zero-coupon` and
`fred-macro-monthly` files.

| Number in the prose | Where | Test |
|---|---|---|
| 252 returns, 1985-11 to 2007-12; 2-year bond $R^2$ 5.5% → 29.6%; Wald 57.6, $p$ < 0.001 | Hook | `hook: the 2-year bond on the months shared with Bauer and Hamilton` |
| Autocorrelations 0.975 (level), 0.973 (slope), 0.946 (inflation), 0.868 (growth); 21 non-overlapping years | Intuition | `intuition: persistence of the predictors and the non-overlapping years` |
| $T = 455$; seeded world mean gain 0.0024 vs $1/455 \approx 0.0022$; at 0.98 mean 0.034, 95th percentile 0.010 → 0.117 | Formalisation, Check yourself | `formalisation: the R² gain in the seeded world` |
| Fitting errors 1.6 basis points; 1,000 samples | Formalisation | `formalisation: the bootstrap on our data, seed 1` |
| Table: 0.241, < 0.001, 0.152, 0.6%, 0.003; 0.029, 0.361, 0.134, 56.4%, 0.635; 0.088, 0.075, 0.077, 3.6%, 0.300; 0.019, 0.586, 0.073, 46.2%, 0.736 | Formalisation, Playground | `formalisation: the bootstrap on our data, seed 1` |
| Asymptotic size 30.8% (2-year) and 30.7% (10-year); 31% in the recap | Formalisation, Recap | `formalisation: the bootstrap on our data, seed 1` |
| Average return: adjusted $R^2$ 0.079 → 0.138, gain 0.059; full-sample gain 0.028 | Formalisation | `formalisation: the average return against Table 2, and the slopes on growth and inflation` |
| $t$-statistics −5.47 (growth) and −0.07 (inflation) | Formalisation | `formalisation: the average return against Table 2, …` |
| Hidden factor: loading 0.0026 vs 0.131; exact recovery without error; error 183 times the s.d.; 17.2% missed vs 0.35% | Formalisation | `formalisation: the hidden factor` |
| Opening view: 0.019, 0.117, 47.0%; persistence 0: 0.010, 0.5% | Playground (Try this) | `playground: the try-this prompts` |
| Bootstrap views: 0.241, 0.152, 0.6%; 0.088, 0.077, 3.6%, $p$ = 0.075 | Playground (Try this too) | `formalisation: the bootstrap on our data, seed 1` (same rows) |

Bauer & Hamilton's numbers are theirs and not in the test: Table 2 (pdf p. 39), adjusted $R^2$ 0.19 → 0.38 on
1985–2008, gain 0.19, bootstrap mean gain 0.06 with 95% interval 0.00 to 0.20, and a 1985–2016 gain of 0.04; and their
5,000 bootstrap samples (pdf p. 17). Duffee's "almost half" is from his abstract (pdf p. 1). The other numbers are not
data: the maturities (2, 10 years), the persistence 0.98 and 0, the seeds, $K = 3$, 12 lags and the 11 that Chapter 4
asks for, 5 basis points of measurement error (the library's default), and equation numbers and pdf pages.

## Summary

**What.** `src/content/chapters/45-spanned-and-unspanned-factors.mdx` (six template sections, 2,980 words, three
`Quiz` questions); the widget `src/components/plots/SpanningBootstrap.tsx`; the data hook
`src/components/plots/spanningSample.ts`; and `tests/chapter45-numbers.test.ts`.

**How.**
- The Formalisation stacks the affine yields as $y_t = \mathcal{A} + \mathcal{B}x_t$, inverts with $Q'$ in §3's
  symbols, and shows that the expected one-year excess return is linear in $\mathit{PC}_t$. It writes the spanning
  regression and its null, explains in five steps (Frisch–Waugh–Lovell, spurious first step, correlation with the
  return shocks through Chapter 12's channel, a formula that ignores it, overlap) why the Wald test rejects too often,
  shows the same for $\Delta R^2$ in a seeded world, lays out the bootstrap in six steps, puts our four regressions
  next to Bauer & Hamilton's Table 2, and says what the evidence allows and does not. A last subsection proves by
  induction on the recursion of Chapter 43 that a factor with zero risk-neutral feedback is invisible in yields yet
  moves expected returns, and quantifies a nearly hidden one with `hiddenFactorDemo`.
- `SpanningBootstrap` draws the histogram of $\Delta R^2$ under the null with the data's gain (dashed) and the 95th
  percentile (solid). Views: a seeded world (`simulatedSpanning`) with a persistence slider, redrawn at 200 samples,
  and Bauer & Hamilton's bootstrap on our data (`spanningBootstrap`, 1,000 samples), computed once per sample,
  maturity and seed and kept. A third `Segmented` picks the sample (1985–2025, or the 1985–2007 months shared with
  Bauer & Hamilton), because the evidence differs between them. No animation, so `prefers-reduced-motion` and the
  issue #120 guard do not apply.
- Readings opened with `pdftotext -layout`: Bauer & Hamilton (2018), FRBSF working paper 2015-15 at
  `source/papers/BauerHamilton2018.pdf`: ways spanning can fail (pdf pp. 7–8), eq. 1 (p. 8), the size problem
  (p. 9), eq. 13 (p. 16), the bootstrap (pp. 16–18), 5,000 samples (p. 17), the bias-corrected bootstrap still
  slightly oversized (p. 18), the JPS growth and survey-inflation predictors (p. 20), Table 2 (p. 39). Duffee (2011),
  `source/papers/Duffee2013.pdf`: eq. 13 (pdf p. 7), the hidden-factor example (pp. 9–11), the abstract (p. 1).
  Joslin, Priebsch & Singleton (2014) are named once, where Bauer & Hamilton name them (pdf p. 20); no fact is taken
  from them. Ludvigson & Ng (2009) are not named.

**Notation.** Every symbol is in the "Bonds and the term structure" table of `docs/STYLE_GUIDE.md` §3 (rows added by
the library task TASK-161), so this PR does not change the style guide. The chapter avoids two letters that would
need a row: it writes the expected return as "a constant plus a linear function of $x_t$" instead of $c_0 + c'x_t$
($c$ is log consumption), and describes the Wald statistic in words instead of naming its covariance.

**Mismatches with the curriculum (reported, not edited).**
- Readings: the curriculum says Duffee (2013); `docs/READINGS.md` records the 2011 *Review of Financial Studies*
  article, and the chapter cites Duffee (2011).
- Key math: the curriculum writes $X_t = (B'W)^{-1}(W'y_t - W'A)$, $b_1$, $b_2$ and $z_t$. The chapter follows §3:
  $x_t = (Q'\mathcal{B})^{-1}Q'(y_t - \mathcal{A})$ (the curriculum inverts $B'W$, the transpose of $W'B$; the
  formula needs $(W'B)^{-1}$), $b_{\mathit{PC}}$, $b_{\mathit{mac}}$ and $\mathit{mac}_t$, and says in one sentence what $W$, $A$ and $B$ mean
  here.
- Data: the curriculum lists `fred-treasury-monthly`; the chapter does not use it. The spanning regression needs
  zero-coupon yields at every maturity from 1 to 10 years, both for the principal components and for the one-year
  holding returns $n y^{(n)}_t - (n-1)y^{(n-1)}_{t+1} - y^{(1)}_t$. `gsw-zero-coupon` gives them, and Bauer & Hamilton
  also build returns from zero-coupon yields. The constant-maturity par yields of `fred-treasury-monthly` cover only
  some maturities and would add coupon effects.
- Widgets: the curriculum's widget has one slider; the spec adds the bootstrap view, the maturity choice and the seed
  button, all built. The sample choice is an addition, explained above.

**Links.** Chapters 4, 12, 42 and 43 are merged and linked in the opening callout. Chapter 44 is not merged and is not
named. Chapter 46, "The convenience yield of Treasuries", is merged and named only in "Recap & next up", by title.

**Proposed follow-ups.**
- #166: the click-through skips a control that an earlier click unmounts (here the persistence slider).
- The seeded world adds one macro variable where the data add two, so its gains run a little small; the widget caption
  says so. A `macroCount` option in `simulatedSpanning` would remove the gap.
