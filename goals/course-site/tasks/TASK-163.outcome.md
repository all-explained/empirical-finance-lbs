# TASK-163 outcome: Chapter 43, affine term structure models

## Acceptance

Verified revision: `3c8df14` (the chapter commits, rebased on `origin/main` `66e019c`). The outcome commit adds only
this file. Every check ran on the MacBook: the chapter reads only seeded models of `affine.ts` and the committed
`src/data/series/*.json` files, and each check took seconds to minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 93 passed (93)`, `Tests 1075 passed (1075)`, including
  `tests/notation.test.ts` and the new `tests/chapter43-numbers.test.ts` (5 tests). `npm run build` exit 0,
  `Result (269 files): 0 errors, 0 warnings, 1 hint`, `44 page(s) built`. The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots -- 43-affine-term-structure-models` passes in both themes at desktop and phone size, and I
  inspected the images.
  Evidence: exit 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone` (no console error,
  KaTeX error or horizontal overflow). I read the page in crops: the Hook and Intuition, `AffineCurve`, every display
  equation of the derivation (each breaks into lines that fit the 375px phone), `TermPremium`, the quizzes and the
  recap, in both themes. Colour is never the only cue: model yields are a solid line, risk-neutral yields dashed,
  GSW rings, the term premium a thin line, each named in the readout key and the `aria-label`. The opening readouts
  match the prose: 3.41%, 4.79%, 5.36%, 1.72%, +1.37 pts in `AffineCurve`; 5.29 · 0.45, 3.90 · 0.74, 1.39 · 0.29 in
  `TermPremium`. No readout line wraps at phone width.
- [x] `npm run clickthrough -- 43-affine-term-structure-models` passes and reports every widget of the chapter.
  Evidence: exit 0.
  - `BUILD A YIELD CURVE FROM A SHORT RATE AND A PRICE OF RISK · 21 actions at 1280px, 21 actions at 360px`:
    segmented "Model" (One factor, Two factors); sliders "Short rate, a year", "Slope factor $x_{2,t}$",
    "Persistence of the level, a month", "Price of risk, constant", "Price of risk, slope", "GSW month"; button
    "Reset the model".
  - `A YIELD, ITS EXPECTED SHORT RATES AND THE TERM PREMIUM · 6 actions at 1280px, 6 actions at 360px`: segmented
    "Model" (One factor, Two factors); slider "Maturity"; button "New seed".
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 23 Hook, 42 Intuition, 80 Formalisation, 305 Playground,
  327 Check yourself, 353 Recap & next up.
- [x] No hex colour in the chapter or its widgets.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] `AffineCurve` and `TermPremium` compute only through `affine.ts`, use seeded models from `src/lib/math/rng.ts`,
  and read GSW through `bondSample.ts`.
  Evidence: `AffineCurve` calls `affineYields`, `riskNeutralYields` and `termPremium`; `TermPremium` calls
  `simulateAffine`, which draws its shocks through `rng.ts`, with the seed the reader steps. Both build their model
  with `oneFactorModel` or `twoFactorModel` through the shared helper `src/components/plots/affineSample.ts`, which
  holds no formula (it maps the short rate to the state and picks round axis ticks). Means and standard deviations
  use `arithmeticMean` and `sampleVariance` of `returns.ts`. `AffineCurve` reads the GSW curve with `useBondView()`
  of `bondSample.ts`; no new loading code.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,879 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/43-affine-term-structure-models.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition opens `AffineCurve` ("The solid line is the model's yields. The dashed line is the **risk-neutral** curve") before the Formalisation writes the VAR, the SDF or a recursion. |
| Data before theory | The Hook starts from our curve: "Over the 479 months from 1985-11 to 2026-09, the average `gsw-zero-coupon` curve rose from 3.50% at 1 year to 4.80% at 10 years and 5.26% at 30." |
| One idea per section | Each `###` carries one step: "The state, the short rate and the SDF", "Guess a price, then check it", "Reading the recursions", "Risk-neutral yields and the term premium", "Expected excess returns that move". |
| A question the reader has | "Does the market expect short rates to rise? Or do long bonds pay you for a risk?" |
| Write to "you", short sentences, link back | "Lend for ten years instead of one and you earn about 0.7 points a year more." The prose links Chapters 5, 8, 40, 41 and 42. |
| The honest version | "The paper … adds a small error to each bond's return, which we leave out." and "the shocks are normal, so nothing stops the short rate from going below zero: with seed 2 it does so in 49 of the 600 months, down to −1.71%." |
| What the evidence can and cannot show | "First, the model's long-run mean of the 10-year yield is 4.79%, yet this path averages 5.29%. With a monthly persistence of 0.99, fifty years hold few independent swings" and "The price is that it is only as good as the model's forecasts." |
| No skipped steps | "Guess a price, then check it" runs six numbered steps from $P^{(n)}_t = \mathbb{E}_t[M_{t+1}P^{(n-1)}_{t+1}]$ to both recursions; the expected excess return keeps its pure algebra in a `<details>` block, "The steps". |
| Graduate rigour, with a plain reading | "Read it as exposure times price. $B_{n-1}$ is the bond's exposure to the state shocks next month, and $\Lambda_0 + \Lambda_1x_t$ is the price of each shock." |
| Papers in our own words | "The paper reaches the same recursions (its eqs. 25–27) by matching excess returns instead". No text, figure or table is copied. |

## Numbers in the prose

Every number from our data or a seeded model is recomputed in `tests/chapter43-numbers.test.ts` (5 tests, all pass)
through `affine.ts`, the helper `affineSample.ts` and `bondView` of `bondSample.ts`, on the committed
`gsw-zero-coupon` file.

| Number in the prose | Where | Test |
|---|---|---|
| 2026-09 curve: 4.56% at 1 year, 5.28% at 10, gap about 0.7 points | Hook | `hook: the curve of 2026-09 …` |
| 479 months, 1985-11 to 2026-09; mean GSW curve 3.50%, 4.80%, 5.26% | Hook | `hook: …` |
| Riskless model's mean curve 3.12%, 3.06%, 2.96% | Hook | `hook: …` |
| Mean short rate 3.12%; default curve 3.41%, 4.79%, 5.36%; slope 1.37 points; 10-year premium 1.72% | Intuition, Recap | `intuition: the opening curve and the try-this prompts` |
| Short rate 4.40%: 4.55%, 5.24%, 5.52% against GSW 4.56%, 5.28%, 5.66%; premium 1.43% | Intuition (Try this) | `intuition: …` |
| Both prices of risk 0: premium 0 at every maturity; constant +0.20: 2.85%, 0.98%, premium −2.08% | Intuition (Try this too) | `intuition: …` |
| Constant −0.38, shock s.d. 0.0025, $\Lambda_0 = -0.00095$ | Formalisation | `formalisation: the price of risk and the reach of the short rate` |
| 10-year response 0.353; 0.584 with $\Lambda_1 = 0$; $\Phi - \Lambda_1 = 0.978$, $\Phi = 0.99$; 0.134 at 0.95 and 0.428 at 0.995 | Formalisation, Check yourself | `formalisation: the price of risk …` |
| Risk-neutral 10-year yield 3.06%; Jensen term 0.06 points at 10 years, 0.16 at 30 | Formalisation | `formalisation: the Jensen term, …` |
| 10-year term premium 1.72%, 2.21% (short rate 1%), 1.06% (6%) | Formalisation | `formalisation: the Jensen term, …` |
| 10-year expected excess return 2.38%, 3.46%, 0.92% a year | Formalisation | `formalisation: the Jensen term, …` |
| Seed 1, one factor, 10 years: yield 5.29% · 0.45%, risk-neutral 3.90% · 0.74%, premium 1.39% · 0.29% | Playground (Try this) | `playground: the seeded paths` |
| Mean premium 0.21% at 1 year, 2.19% at 30; two factors, seed 1: 1.44% · 0.39% | Playground (Try this too) | `playground: …` |
| Long-run mean of the 10-year yield 4.79%; 600 months; seed 2: 49 months below zero, minimum −1.71% | Playground | `playground: …` |

The other numbers are not data: the maturities (1, 10, 30 years; 120 months), the slider settings named in the
prompts (4.40%, 0, +0.20, 0.95, 0.995, 1% and 6%), 600 months and fifty years (the widget's sample length), the seeds,
$K = 1$, $A_1 = 0$, $-B_1 = 1/12$, and the paper's equation numbers 25–27 and pdf pages 6–7, 11–12 and 12.

## Summary

**What.** `src/content/chapters/43-affine-term-structure-models.mdx` (six template sections, 2,879 words, three
`Quiz` questions). The widgets `AffineCurve` and `TermPremium` with their shared helper
`src/components/plots/affineSample.ts`. And `tests/chapter43-numbers.test.ts`.

**How.**
- The Formalisation writes the VAR, the short rate and the exponentially affine SDF in the §3 symbols, then checks the
  guess $p^{(n)}_t = A_n + B_n'x_t$ against $P^{(n)}_t = \mathbb{E}_t[M_{t+1}P^{(n-1)}_{t+1}]$ in six numbered steps,
  each display broken to fit a 375px phone. It unrolls $B_n$, shows that the prices of risk enter only through
  $\mu_x - \Lambda_0$ and $\Phi - \Lambda_1$, derives the risk-neutral yield as the average expected short rate less
  a Jensen term, defines the model term premium and contrasts it with Chapter 40's ex post premium (expected, not
  realised, short rates). A last subsection derives the expected excess return, ties $\Lambda_1 = 0$ to the
  expectations hypothesis of Chapters 40 and 41, and links Chapter 42's single factor.
- `AffineCurve` draws the model curve (solid), the risk-neutral curve (dashed) and the GSW curve of a chosen month
  (rings), from 1 month to 30 years; the axis grows to fit extreme settings and never animates, so the issue #120
  guard is not needed. `TermPremium` draws a seeded 600-month path of the $n$-year yield, its risk-neutral yield and
  the premium. Its optional prop `series?: TermPremiumSeries`, documented in the component, draws an estimated
  model's series on real months in place of the seeded path, for Chapter 44's preset.
- Readings: Adrian, Crump & Moench (2013), opened at
  `source/papers/AdrianCrumpMoench2013.pdf` with `pdftotext -layout`: the model on pdf pp. 6–7, the recursions
  (eqs. 25–27) on p. 11, the risk-neutral loadings and "average future short rates" on p. 12. Campbell, Lo &
  MacKinlay (1997), Ch. 11, is listed under further reading only; no fact comes from it.

**Notation.** All symbols are in the "Bonds and the term structure" table of `docs/STYLE_GUIDE.md` §3 (added by the
library task), so this PR does not change the style guide. The chapter says in one sentence how the other form maps:
with the shock $\Sigma_v^{1/2}\varepsilon_{t+1}$ and prices per unit of $\varepsilon$, the $\Sigma\lambda_0$ and
$\Sigma\lambda_1$ of its recursions, with $\Sigma$ the root $\Sigma_v^{1/2}$, are our $\Lambda_0$ and $\Lambda_1$.

**Deviations and mismatches.**
- Curriculum Key math against §3 (the chapter follows §3; `docs/CURRICULUM.md` is out of scope): $X_t \to x_t$,
  $\mu \to \mu_x$, the root $\Sigma \to \Sigma_v^{1/2}$, $\Sigma\lambda_0, \Sigma\lambda_1 \to \Lambda_0, \Lambda_1$,
  $\lambda_t'\lambda_t \to (\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}(\Lambda_0 + \Lambda_1x_t)$, $r_t \to y^{(1)}_t$,
  and $\delta_0, \delta_1 \to -A_1, -B_1$ ($\delta$ is the time-discount factor here). The curriculum writes the
  recursions from $n$ to $n+1$; the chapter writes them from $n-1$ to $n$, as §3 does.
- §3's $A_n$ recursion carries $\tfrac12\sigma^2_{\mathit{pe}}$ from the paper's return pricing errors. The chapter's
  derivation has no pricing error ($\sigma_{\mathit{pe}} = 0$) and says the paper adds one; the seeded models use
  none in the widgets.
- Chapter 42 is merged, so it is linked, in the subsection "Expected excess returns that move". Chapter 41 is
  merged and linked in the Hook. Chapter 44 is named by title only in "Recap & next up".
- In the two-factor model only the level shock carries a price (`twoFactorModel`, `shockPrice0: [priceOfRisk, 0]`),
  so its sliders move the level's price of risk; the caption says so.

**Verified revision.** `3c8df14`, with every check above run on the MacBook.

**Follow-ups.** None new. #88 (unused `Matrix` import, the build's one hint) is already open.
