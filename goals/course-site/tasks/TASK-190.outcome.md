# TASK-190 outcome: Chapter 50, Bayes updating and priors

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: after `npm ci` (exit 0), `npm test` gives 110 files and 1,369 tests passed, `tests/notation.test.ts`
  and `tests/chapter50-numbers.test.ts` (9 tests) included. `npm run build` exits 0; `astro check` prints
  "Result (310 files): 0 errors, 0 warnings, 1 hint". The hint is an unused import in `src/lib/finance/news.ts`,
  which this PR does not touch.
- [x] `npm run screenshots -- 50-bayes-updating-and-priors` passes in both themes at desktop and phone size, and I
  inspected the images. Evidence: four ✓ lines (dark and light, desktop and phone), exit 0. I also captured each
  of the four widgets and the four derivation sections at 375px in both themes and read them. Fixed on the way: the
  BayesUpdater readout wrapped at phone width, so its rows now drop "a year" and one line says "Means and intervals
  in % a year". Three display formulas were wider than a 360px phone; they are split now. A Playwright check of every
  `.katex-display` finds none wider than its box at 360px or 375px.
- [x] `npm run clickthrough -- 50-bayes-updating-and-priors` passes and reports every widget of the chapter.
  Evidence: exit 0, four ✓ lines, one per widget copy (BayesUpdater twice, KalmanTracker twice), at 1280px and
  360px. BayesUpdater: 17 actions, covering both prior sliders, "Months seen t", "Step ▶", "▶ Play", "New seed",
  both "Data" options and "Start year". KalmanTracker: 11 actions, covering both "View" options, both
  "Hidden mean" options, "Signal-to-noise σu/σ", "Month t" and "New seed".
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints Hook (line 21), Intuition (35), Formalisation (62), Playground (348),
  Check yourself (363), Recap & next up (389).
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command prints "no hex colours";
  `src/components/plots/bayesSample.ts` has none either. Colours come from `var(--c-prob)` (prior, dashed),
  `var(--c-data)` (likelihood and returns, thin line or dots), `var(--c-model)` (posterior and filter estimate,
  shaded) and `var(--text)` / `var(--text-muted)`. Line style and the readout legend tell the curves apart, so
  colour is never the only cue.
- [x] `BayesUpdater`, `KalmanTracker` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and
  the committed `ff3-monthly` through one hook. Evidence: every simulation goes through `simulateDriftingMean` in
  `bayes.ts`, which draws from `normalRng`. A fixed mean is the case $\phi = 1$, $\sigma_u = 0$. The market data
  comes through the existing hook `useMarketExcess` (`src/components/plots/meanSampling.ts`), which returns the
  market excess return from `ff3-monthly`. So, as the spec allows, no new hook was added.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the
  sections "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence:
  `awk 'NR>8' src/content/chapters/50-bayes-updating-and-priors.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2990. Frontmatter, imports and display math are left out, as in earlier outcomes.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, which DEC-002 accepts.

## Summary

### What

- `src/content/chapters/50-bayes-updating-and-priors.mdx` opens Part XIV. The sections are:
  1. Hook: the equity premium in `ff3-monthly` and two investors with different priors.
  2. Intuition: the prior, the likelihood and the posterior.
  3. Formalisation:
     - Bayes' rule for a normal mean with known $\sigma$, derived by completing the square, with every step.
     - Precisions add, and the posterior mean is a precision-weighted average.
     - The prior counts as $\sigma^2/\tau_0^2$ months of data.
     - The equity premium under no prior, a vague prior A and an economic prior B.
     - How to defend a prior, with economic limits and a training sample as in Johannes, Korteweg & Polson.
     - What a prior cannot do.
     - The Kalman filter for an AR(1) or random-walk mean: the gain $\mathcal{K}_t$, the fixed-mean special case
       $\mathcal{K}_t = 1/(\sigma^2/\tau_0^2 + t)$, the steady state $\bar V$ and $\mathcal{K}$, and the
       exponentially weighted average (Adam & Nagel, pdf p. 30).
  4. Playground: the tracker.
  5. Check yourself: three quizzes.
  6. Recap & next up: names *Learning and portfolio choice* by title only.
- Links: chapters 2, 5, 13 and 49. Each sentence about them was checked against the merged chapter.
- `src/components/plots/BayesUpdater.tsx`:
  - Controls: sliders for the prior mean $\mu_0$ and the prior SD $\tau_0$ (a year), and a "Months seen" slider.
    "Step ▶", "▶ Play" and "New seed" buttons. A "Data" segment (Simulated, or Market from `ff3-monthly`) and a
    "Start year" slider for market data.
  - Plot: the prior (dashed), the likelihood (thin line) and the posterior (shaded).
  - Readout, one quantity per row: the month, the sample mean, the posterior mean, the 95% interval, the weight on
    the prior mean, and how many months the prior is worth.
- `src/components/plots/KalmanTracker.tsx`:
  - Controls: a "Hidden mean" segment (random walk or AR(1) with $\phi = 0.98$) and a signal-to-noise slider
    $\sigma_u/\sigma$.
  - Path view: the returns in % a month, and below them the hidden mean, the filter's estimate and its 95% band in
    % a year.
  - Weights view: $\mathcal{K}((1 - \mathcal{K})\phi)^j$ over 120 months, with the half-life marked.
  - Readout: the gain this month $\mathcal{K}_t$ and the steady-state gain $\mathcal{K}$.
- `src/components/plots/bayesSample.ts`: pure helpers shared by the widgets and the number test. It has no loading
  code. Every belief comes from `bayes.ts`. The half-life reuses `halfLife` from `src/lib/stats/var.ts`.
- `tests/chapter50-numbers.test.ts` recomputes every number in the prose.
- `docs/STYLE_GUIDE.md` §3 Part XIV gets one new row: $p(\cdot)$, $p(\cdot \mid \cdot)$ for a density. Its
  parentheses keep it apart from the log price $p_t$ and the log bond price $p^{(n)}_t$. I rebased onto main first
  and kept every row, including the TASK-185 and TASK-189 rows.

### Symbols: the curriculum against §3

The chapter follows §3. Each replacement:

| Curriculum | Chapter (§3) | Why |
|---|---|---|
| $K_t$ (Kalman gain) | $\mathcal{K}_t$, steady state $\mathcal{K}$ | $K$ is the number of factors and a strike |
| $P_{t\mid t-1}$ | $V_{t\mid t-1}$, $V_{t\mid t}$, steady state $\bar V$ | $P_t$ is a price |
| posterior mean and variance, no symbol | $\hat\mu_T$, $\tau_T^2$ (and $\hat\mu_t$, $\tau_t$) | §3 Part XIV |
| $\bar r$, $\mu_0$, $\tau_0$, $\sigma^2$, $T$ | unchanged | §3 Part XIV uses them |

The chapter says in words where it first uses $r_t$ that $r_t$ is the simple excess return here, not a log
return, as the Part XIV row $r_t = \mu_t + \varepsilon_t$ uses it. To keep the derivation clear of $c$ (log
consumption), it writes "const" for the constant. The prior-weight fraction and the months-to-match
$\sigma^2/\tau_0^2$ get no new letter: $w$ is a portfolio weight, and $T^*$ would be a new symbol.

Mismatches in `docs/CURRICULUM.md`, reported here and not edited:
1. The Key math writes $K_t$ and $P_{t\mid t-1}$, as in the table above.
2. The Readings name "Adam & Nagel (2022)", but the chapter cites the 2023 Handbook chapter, as the spec asks.

### Deviations

1. No `bayesSample.ts` hook. An existing hook, `useMarketExcess`, already returns the market excess return from
   `ff3-monthly`, so the spec's "otherwise" branch did not apply. The file named `bayesSample.ts` holds only pure
   helpers, like `dividendStripsSample.ts` for chapter 49.
2. The "Data" segment sits after the buttons. The click-through drives controls in order, so this order lets it reach
   every control, including "Start year". For the same reason, "New seed" stays enabled on market data: it draws
   new simulated returns and switches to them. (A disabled button stalled the click-through, and a hidden one
   shifted the order so "Start year" was never reached.)
3. Play advances one month every 40 ms. Under `prefers-reduced-motion` the button reads "⏭ Show all months" and
   jumps to the last month with no animation. The plot height of BayesUpdater uses `useTweened` with the clamp
   that issue #120 needs.
4. The ff3 copy of BayesUpdater opens with the sceptic prior. Its readout rounds to one decimal, so prior A shows
   8.1% where the table says 8.15%. The prose says the readout rounds.

### Checks with Playwright, beyond the Verify list

- At default settings, the readouts show exactly the prose numbers:
  - Simulated data: 6.4%, 3.2%, −1.8% to 8.2% and 73.0% at month 120; 50.0% at month 324; 4.0% and 35.1% at
    month 600.
  - Market data: prior A gives 8.1% and 4.7% to 11.6%. Prior B gives 7.2%, 4.3% to 10.1%, 35.0% and 648 months.
  - Tracker: gain 0.0117 at month 12, steady-state gain 0.0100 and a half-life of 69 months.
  - Tracker with other ratios: 347 months at 0.002; 0.0951 and 7 months at 0.1; 0.0024 and 31 months for AR(1).
- Play animates: after 0.8 s the month has advanced and the button reads "❚❚ Pause".
- Reduced motion jumps to month 600.
- An arrow key moves the focused signal-to-noise slider from 0.010 to 0.012.

### Where jobs ran

All on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots, click-through and the Playwright checks.
They use seeded simulations and the committed `ff3-monthly` (1,202 rows). Nothing reads CRSP, option or tick
data, so nothing went to the cluster or the CEMFI PC.

### Verified revision

`7dc5fba` (branch `goal/course-site/task-190`, rebased onto `origin/main` at `ece04c5`). The only change after it is
this outcome file.

### Proposed follow-ups

None needed for this chapter. For the shared click-through script: it drives controls by position and clicks
disabled buttons. A widget that adds or hides controls, or disables one, can then stall it or skip a control.
Skipping disabled controls and re-reading the list after each action would remove the ordering workaround above.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | Intuition shows the three curves in BayesUpdater ("It sits between their centres, closer to whichever curve is narrower") before Formalisation writes $1/\tau_T^2 = 1/\tau_0^2 + T/\sigma^2$; the Kalman subsection shows KalmanTracker before the predict and update steps. |
| Data before theory, where we can | The Hook opens on `ff3-monthly`: "the US stock market beat one-month Treasury bills by 0.70% a month, or 8.3% a year, with a standard error of 1.8% a year". |
| One idea per section | Intuition: "Two beliefs and a compromise". Playground: "Tune the filter". Each Formalisation subsection makes one point, for example "Precisions add, and the mean is a weighted average". |
| Start with a question the reader actually has | "Where should each of them end up? And how many years of data does it take before the data outweigh what you believed?" |
| Write to one reader, as "you" | "Think of a belief about the mean return $\mu$ as a curve: high where you think $\mu$ probably is, low where you think it is not." |
| Give the honest version | "We treat $\sigma$ as known. That is a simplification, but a mild one: Chapter 2 showed that a century pins $\sigma$ down far better than $\mu$." |
| Say what the evidence can and cannot show | The table gives the posterior mean, the 95% interval, the posterior SD and the weight on the prior for both priors, on `ff3-monthly` from July 1926 to August 2026. "What a prior cannot do" says that a tight prior "narrows the interval only because it claims to know something". |
| Don't skip steps in derivations | The square is completed step by step, with the cross term in a `<details>` block ("Why the cross term drops out"). The Kalman update is derived from "Precisions add", and the steady state $\bar V$ from multiplying by $\bar V + \sigma^2$. |
| Graduate rigour comes in gradually | A ●● chapter: scalar algebra and an AR(1) only, with a plain reading after each result: "The prior counts as $\sigma^2/\tau_0^2$ months of data." |
| Papers in our own words | Johannes, Korteweg & Polson's training sample (pdf p. 13) and Adam & Nagel's exponential weights and long-run fading (pdf p. 30) and their infinite price (pdf p. 31) are retold in our words and cited by page. No text, figure or table is copied. |

## Numbers in the prose

All tests are in `tests/chapter50-numbers.test.ts`. "Seed 1" is `DEFAULT_SEED`. The data are the committed
`ff3-monthly`, July 1926 to August 2026.

| Number in the prose | Where | Test |
|---|---|---|
| July 1926 to August 2026, 1,202 months; 0.70% a month, 8.3% a year; standard error 1.8% a year | Hook | `hook: the equity premium and its standard error` |
| Prior 2% ± 3% a year; true mean 6% a year | Intuition | `intuition: the simulated learner with the sceptic prior, seed 1` |
| Month 120: sample mean 6.4%, posterior 3.2%, interval −1.8% to 8.2%, weight 73.0% | Intuition, try this | same |
| Month 324: weight 50.0%; month 600: posterior 4.0%, weight 35.1% | Intuition, try this | same |
| $\tau_0$ up to 12% | Intuition | the slider maximum in `BayesUpdater.tsx` (`max={0.12}`), a setting, not a result |
| $\sigma = 4.5\%$ a month, $\tau_0 = 0.25\%$ a month, 324 months | Formalisation | `formalisation: the widget prior counts as 324 months` |
| 1,202 months; $\bar r = 0.70\%$; $\sigma = 5.30\%$ a month; no-prior interval 4.8% to 11.9% a year | Equity premium | `formalisation: the equity premium under no prior, prior A and prior B` |
| Prior A: 6% and 6%; 112 months, 9.4 years | Equity premium | same |
| Prior B: 5% and 2.5%; 0.1% to 9.9%; 648 months, 54.0 years | Equity premium | same |
| Table, prior A: 8.15%, 4.71% to 11.59%, 1.75%, 8.6% | Equity premium | same |
| Table, prior B: 7.18%, 4.28% to 10.07%, 1.48%, 35.0% | Equity premium | same |
| Prior B pulls the estimate down by 1.2 points, from 8.35% | Equity premium | same |
| Volatility 18.4% a year; Sharpe ratio 0.54; $10\%/(2 \times 1.96)$ about 2.5% | Defending a prior | `formalisation: the economic limits of prior B` |
| 42 months, July 1926 to December 1929; 1,160 months; training prior 13.95% ± 9.82% | Training sample | `formalisation: a training-sample prior ... gives back the full sample` |
| Posterior after the rest equals the full sample: 8.35%, standard deviation 1.83% | Training sample | same (equal to 1e-14 in the mean) |
| Start belief ±0.5% a month, worth 81 months; gain 0.0122 in month 1, 0.0015 in month 600 | Kalman filter | `formalisation: the fixed-mean learner gain falls like 1/(σ²/τ₀² + t)` |
| $\sigma_u/\sigma = 0.01$; gain 0.0117 in month 12, steady state 0.0100 | Kalman filter | `formalisation: the random walk steady state at the default signal-to-noise ratio` |
| Half-life 69 months; last ten years get 70% of the weight; posterior SD 5.39% a year | Exponential weights | same |
| $\sigma_u/\sigma = 0.002$: half-life 347 months | Playground | `playground: other ratios and the AR(1)` |
| $\sigma_u/\sigma = 0.1$: gain 0.0951, half-life 7 months | Playground | same |
| AR(1), $\phi = 0.98$: gain 0.0024, half-life 31 months | Playground | same |
| 8.6% and 35.0% of the weight; 0% and 10% | Recap | the equity-premium and economic-limits tests above |

Quiz numbers ($\sigma = 5\%$, $\tau_0 = 0.5\%$, 100 months; 42, 1,160 and 1,202 months) are worked examples. Their
answers follow from the formulas in the explanations. The page numbers of the readings are citations, not
results.
