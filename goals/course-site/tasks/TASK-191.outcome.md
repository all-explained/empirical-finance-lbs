# TASK-191 outcome: Chapter 51, Learning and portfolio choice

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm test`: 112 files, 1402 tests passed, `tests/chapter51-numbers.test.ts` (10 tests) included.
  `npm run build`: `astro check` reports 0 errors, 0 warnings and 1 hint. The hint is an unused `Matrix` import in
  `src/lib/finance/news.ts`, which predates this task. 52 pages built.
- [x] `npm run screenshots -- 51-learning-and-portfolio-choice` and `npm run screenshots -- 13-out-of-sample-predictability`
  pass in both themes at desktop and phone size, and the images were inspected. Evidence: 4 of 4 images ✓ for each
  chapter. I inspected the chapter 51 pages in sections (dark desktop, light phone) and both widgets as element
  shots (phone, both themes; desktop weights view). Chapter 13's `OOSRace` matches its tests at desktop and phone
  size ($R^2_{OS}$ −3.11%, Clark–West +0.72, CE gain −0.50%). A Playwright check at 375px found 0 display equations
  wider than their box in either theme, with every `<details>` open.
- [x] `npm run clickthrough` passes for both chapters and reports every widget. Evidence: chapter 51 reports
  "How much less stock when the mean is unknown?" (11 actions at 1280px and 360px: three sliders, the utility
  `Segmented`) and "A Bayesian investor in real time" (4 actions: plot and sample `Segmented`s). Chapter 13 reports
  both `OOSRace` widgets (21 actions each). Playwright also checked the pointer readout: moving the pointer to a
  quarter of the plot shows "30 months (2.5 years)" with weights 0.89 and 0.95 and ratio 0.93; ArrowRight on the
  horizon slider moves the readout from 1 to 2 months.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` gives Hook (15),
  Intuition (31), Formalisation (57), Playground (365), Check yourself (386), Recap & next up (412).
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command prints "no hex colours".
- [x] `ParameterUncertainty`, the `bayes` preset of `OOSRace` and the prose numbers use seeded simulations and the
  committed `goyal-welch-monthly` through `oosSample.ts`; the default `OOSRace` view is unchanged. Evidence: both
  widgets load the file through `useMonthlyMarket` in `oosSample.ts`, which shares one series cache with Chapter 13's
  `useRuns`. There is no second loader. All maths is in `bayesPortfolio.ts`. The default view's code is unchanged; it
  moved into `PredictorRace`, and `OOSRace` picks the view from `preset`. Chapter 13's screenshots, click-through
  and `tests/chapter13-numbers.test.ts` pass. The prose uses `seededSampleLength` with seed 2.
- [x] The outcome holds a voice review and a table of every prose number with its test (below).
- [x] The prose is 1,500–3,000 words. Evidence: 2,984 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/51-learning-and-portfolio-choice.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Where jobs ran

Everything ran on the MacBook: `npm ci`, the tests, the build, screenshots, click-through and the Playwright checks.
They use only committed files and seeded simulations. No job read CRSP, option or tick data, and nothing went to
the cluster or the CEMFI PC.

## What was built

- `src/content/chapters/51-learning-and-portfolio-choice.mdx`: part 14, chapter 51, difficulty 2, prerequisites
  [13, 50]. It links Chapters 7, 9, 13 and 50. Chapter 50 was merged while I worked (#195), so the chapter links it
  and says only what Chapter 50 does: it learns a mean with known volatility, by completing the square.
- `src/components/plots/ParameterUncertainty.tsx`: the weight on stocks at horizons 1 to 120 months, with and without
  estimation risk, for an investor who has seen the last $T$ months of `goyal-welch-monthly`. Controls: sliders for
  $T$ (60–1,200), $\gamma$ (1–20) and the horizon, and a `Segmented` for power or mean–variance utility. The readout
  names the horizon under the pointer (or the slider, for keyboards), both weights, their ratio, and the predictive
  variance per month over the plug-in. The weights come from `estimationRiskWeights`, `horizonPredictive` and
  `myopicWeight`.
- `src/components/plots/OOSRace.tsx`: a new optional prop `preset="bayes"`, in the pattern of `HJBound`. It races
  the CV (Bayesian) and CV-OLS (plug-in) dividend-yield forecasts against the CV-CM mean, using Chapter 13's `race`.
  A second view plots the three investors' monthly weights. The readout gives $R^2_{OS}$, power CE yields and
  Sharpe ratios at $\gamma = 4$ for 1930–2007 or 1930–2025.
- `src/components/plots/oosSample.ts`: one cache for each Goyal–Welch file, plus `useMonthlyMarket`, `bayesianRun`,
  `sampleInvestors`, `bayesianRaces` and `useBayesianInvestors`. The Bayesian run (about 0.5 s) and the investors
  (about 1.2 s) each run in their own task, so the waiting message paints first.
- `tests/chapter51-numbers.test.ts`.

No animation is used, so issue #120 does not arise. The worked derivations use plain `<details>`.

## Findings

1. **A limit of the library's power-utility weight decided the default sample.** `powerUtilityWeight` takes the
   expectation at 20 Gauss–Hermite points and only asks wealth to stay positive there (documented in its doc
   comment). With the 10-year sample, the 120-month plug-in weight (1.09) sits on that bound, not at an interior
   optimum. So the widget and the hook start at the 30-year sample, where every weight at $\gamma = 4$ is interior.
   The chapter's Power utility section names the limit, and so does the widget caption. This is not a defect that
   blocks the task, so the library is unchanged.
2. **Almost all of the Bayesian investor's gain over the plug-in investor comes from the 1930s.** From 1940 on,
   their weights never differ by more than 0.01. Over 1940–2007 their CE yields are 5.96% and 5.97%. The chapter
   says so.
3. The ranking matches JKP's Table 1, but our dividend-yield investors lose far less than theirs. Possible causes are
   listed in `TASK-185.outcome.md`; the chapter names the predictor and the prior.

## Symbol replacements

Every symbol is from §3, Part XIV; no new rows were needed.

| Curriculum or JKP | Chapter | Why |
|---|---|---|
| $\theta$ (curriculum, JKP) | $(\boldsymbol b, \sigma^2)$, written out | $\theta$ is the GMM parameter vector and the cointegrating weight |
| $p(r_{T+1} \mid \text{data})$ | $p(r^e_{T+1} \mid \text{data})$ | The return is the log excess return, as in Chapter 13 |
| $w = \mathbb{E}[R^e]/(\gamma\operatorname{Var}(R^e))$ | Applied to the log excess return $r^e$, said in the text | As in Chapter 13; the power-utility weight uses the simple return $g = e^{r^e} - 1$ |
| $p(\theta \mid \text{data}_{1:t})$ | $p(\boldsymbol b, \sigma^2 \mid \text{data}_{1:t})$, with $\boldsymbol b_t$, $V_t$, $\nu_t$, $s_t^2$ | §3 Part XIV |
| JKP's $\alpha$, $\beta$ | $a$, $b$; $\boldsymbol b = (a, b)'$ | $\alpha$ is a pricing error and $\beta$ an exposure; the chapter says so |
| JKP's $\omega$ | $w$, $w_t$ | $\omega$ is Chapter 14's share and Chapter 6's angle |
| JKP's horizon $T$ | $k$ | $T$ is the sample size |
| JKP's CE | $\mathit{CE}$ | §3 |

Mismatches with `docs/CURRICULUM.md` (not edited): the Key math writes $\theta$ and $R^e$, replaced as above.

## Numbers in the prose and their tests

All tests are in `tests/chapter51-numbers.test.ts`. "Thirty-year sample" is the last 360 months of
`goyal-welch-monthly` (1996-01 to 2025-12); "no prior" is $V_0^{-1} = 0$, $\nu_0 = 0$.

| Number in the prose | Where | Test |
|---|---|---|
| 1996-01 to 2025-12; mean 7.8% a year; 95% interval 2.3% to 13.3% | Hook | `hook: thirty years of returns…` |
| 0.96 (plug-in) and 0.75 (Bayesian), 120 months, $\gamma = 4$ | Hook | `hook` |
| Monthly noise 4.4%; uncertainty of the mean 0.23% a month | Intuition | `intuition: noise against…` |
| Plug-in near 0.95 at every horizon; Bayesian 0.95 → 0.75; at 1,200 months 0.57 and 0.61 | Intuition try-this | `intuition` |
| $\nu_T = 360$, $V_T = 1/360$; ratio $(358/360)(360/361) = 0.992$, "less than 1%" | Weight | `formalisation: the one-month ratio…` |
| Mean–variance at $T = 120$, $k = 120$: 0.64 and 1.31 | Horizon | `formalisation: the one-month ratio…` |
| Power 0.75 and 0.96, ratio 0.79; mean–variance 0.62 and 0.83; ratio 0.92 at 1,200 months | Power utility | `formalisation: power utility…` |
| Seed 2: true weight 0.74; after 60 months 2.01 and 1.92; mean 1.53% a month | More data | `formalisation: the seeded world` |
| 36 training months 1927–1929; first forecast January 1930 with 34 degrees of freedom | Real time | `formalisation: the real-time run…` |
| Slope 0.106 (−0.066, 0.279), 0.0061 (−0.0041, 0.0162), 0.0032 (−0.0049, 0.0114); 96 years | Real time | `formalisation: the real-time run…` |
| Our CE 3.27, 1.18, 4.98; Sharpe 0.040, 0.029, 0.097 (1930–2007) | Table, Recap | `formalisation and recap: CE yields…` |
| June 1932: −1.31 and −0.74; from 1940 gap below 0.01; 1940–2007 CE 5.96% and 5.97% | Real time | `formalisation: where the Bayesian investor gains` |
| $R^2_{OS}$ −2.62% (both); gap 2.09 points; 1930–2025 CE 3.41%, 1.71%, 5.09% | Playground try-this | `playground: the race and the full sample` |
| Quiz 1: weight about halved at $k = T = 240$ (ratio 0.50) | Check yourself | `check yourself…` |
| $\gamma = 4$, caps −2 and 3, 20 quadrature points | Several | `INVESTOR_GAMMA` in the CE test; the caps are `JKP_WEIGHT_CAPS`, tested in `bayesPortfolio.test.ts`; the 20 nodes are the library constant `QUADRATURE_NODES` |

The numbers of Johannes, Korteweg & Polson are **theirs**, marked so in the prose, and read from the working paper
of 10 January 2012: Table 1 (pdf p. 23: CE −7.04, −8.60, 4.77; Sharpe 0.025, 0.005, 0.089; SV 6.43%, SV-CM
5.52%, significant at 5%); predictive excess kurtosis 0.02 and 8.75, data 7.5 (pdf p. 17); 500 simulated histories
(pdf p. 12); 36 training months 1927–1929 (pdf p. 13); caps −2 and 3 and power utility (pdf p. 11). I opened pdf
pp. 1–23 in this session.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | "Picture one bell curve for each mean the data allow, weighted by how likely that mean is given the data. Average the curves." (Intuition, before any formula) |
| Data before theory | "Over the thirty years from January 1996 to December 2025, the stock market beat Treasury bills by 7.8% a year, in log terms." |
| One idea per section | Intuition: the unknown mean is the same every month, so it builds up with the horizon; the Callout states that one idea. |
| Start with a question the reader has | "Should you plan on 7.8%?" and "What *should* you do when you know you do not know the mean?" |
| Write to one reader, as "you" | "If your estimate is too high, it is too high by the same amount in every month." |
| Give the honest version | "A simplification is in play. Above a weight of 1, a bad enough return costs more than all your wealth…" |
| Say what the evidence can and cannot show | "We report no standard errors; Johannes, Korteweg & Polson judge their numbers against 500 simulated histories without predictability (pdf p. 12)." |
| Don't skip steps | The normal–inverse-gamma update by completing the square, the t integral, $k\sigma^2 + k^2\sigma^2V_T$, the first-order condition of power utility and $x_t'V_tx_t = 1/t + (x - \bar x)^2/S$ are all written out, the long algebra in `<details>`. |
| Graduate rigour gradually | ●● level: matrix algebra only in the regression update and a `<details>`; each formula is followed by a plain reading, e.g. "Only $k/T$ matters." |
| Papers in our own words | JKP's models, results and Table 1 are described in our words, and their numbers are marked "theirs" with pdf pages; nothing is copied. |
