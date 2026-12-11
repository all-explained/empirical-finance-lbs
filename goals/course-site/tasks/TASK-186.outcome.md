# TASK-186 outcome: learning the mean and persistence of consumption growth, a regime benchmark, and Epstein–Zin prices under learned beliefs

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/consumptionLearning.test.ts` has 22 tests covering all 12 exported
  functions (`ar1Learner`, `historicalPrior`, `lookAheadPrior`, `fixedParameters`, `regimeFilter`, `regimeMle`,
  `learningSample`, `revisionRegression`, `anticipatedUtilityPrices`, `pricedLearningPremium`,
  `simulateLearningEconomy`, `realisedMinusExAnte`), each with its reference value stated in the test (see
  "Tests" below). `npm test`: 110 files, 1382 tests passed, `tests/notation.test.ts` included.
- [x] `npm run build` passes. Evidence: `astro check` reports 0 errors and 0 warnings over 308 files, and the build
  completes (50 pages). Its one hint is an unused type import in `src/lib/finance/news.ts`, outside this task and open as issue #88.
- [x] The outcome sets our revision coefficient next to JLM's Table 1 (pdf p. 30) and our realised and ex-ante premia
  next to their Table 3 (pdf p. 42), marked as theirs, and says why they differ. Evidence: the sections "Revision
  regressions next to JLM's Table 1", "Premia next to JLM's Table 3" and "Why ours differ" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XIV table has rows for the new symbols. Evidence: nine rows after the
  $t_\nu(\cdot, \cdot)$ row, and a sentence in the Part XIV intro saying that Chapter 52 runs in quarters. The
  section "New symbols" below lists each with the clash it avoids.
- [x] `git status --short` shows only `src/lib/finance/consumptionLearning.ts`, its test, `docs/STYLE_GUIDE.md` and
  this file.

## Summary

### What

`src/lib/finance/consumptionLearning.ts`. One period is one quarter everywhere, and every doc comment says so.

- `ar1Learner(prior, dc)`: real-time conjugate learning of $\Delta c_{t+1} = a + \phi_c\Delta c_t + \sigma_\varepsilon\varepsilon_{t+1}$
  through `sequentialConjugateRegression`. Each quarter gives the posterior means of $a$, $\phi_c$ and
  $\sigma_\varepsilon$; the mean growth $\mu_c = a/(1 - \phi_c)$ and $\phi_c$, each with a mean and a 90% interval;
  $\mathbb{E}_t[\Delta c_{t+1}]$ and $\mathbb{E}_t[\Delta c_{t+2}]$ with the parameters integrated out (exactly, through
  the posterior covariance $\mathbb{E}[\sigma_\varepsilon^2]V_t$); and the revision.
- Priors: `historicalPrior(annualConsumption)` (1930–1946, converted to quarters, variance prior cut to a quarter),
  `lookAheadPrior(dc)` (full-sample OLS, as wide as 20 quarters of data) and `fixedParameters(dc)` (point mass at
  full-sample OLS).
- `regimeFilter(params, dc)`: the Hamilton filter of the two-state eq. (1), with state probabilities, forecasts, the
  revision and the log likelihood. `regimeMle(dc)`: Nelder–Mead (`minimize` of `optimize.ts`), restarted until the
  log likelihood improves by less than 1e-9, with $\mu_{c,2} = \mu_{c,1} - e^d$ ordering the states.
- `learningSample(sample, 'jlm' | 'full')` and `revisionRegression(learner, sample, options)`: JLM's regression with
  Newey–West (3 lags) after a 40-quarter burn-in, with or without the controls $\Delta c_{t+1}$, $\Delta c_t$ and the
  benchmark's revision, at JLM's beginning-of-period timing (default) or end-of-period timing.
- `anticipatedUtilityPrices(beliefs, preferences, leverage)` and `jlmPricing`: the log-linear Epstein–Zin $pc_t$ and
  $pd_t$ of each quarter at that quarter's posterior means, exact realised returns (revaluation included), the
  riskless rate, the ex-ante premium and annualised sample means. The doc comment derives the solution.
- `pricedLearningPremium(params)`: the stated-as-ours derivation of the premium when the agent prices uncertainty
  about a constant mean.
- `simulateLearningEconomy(seed, params, quarters)` and `realisedMinusExAnte(path)` for Chapter 52's widget.

Reused, not copied: `sequentialConjugateRegression`, `trainingPrior` (bayes.ts), `quarterlySample`,
`annualConsumption`, `epsteinZinTheta`, `linearisationConstants`, `exactLogReturn`, `ols` (Newey–West),
`minimize`, `bisection`, `studentTQuantile`, `inverse`, `pdf` and `normalRng`; the tests use `normalExpectation`,
`mulberry32`, `quantile` and `loadSeries`. `cayInputs` and `quarterlyExcessReturns` enter through `quarterlySample`.

### Revision regressions next to JLM's Table 1

Dependent variable: the quarter's log excess market return. Regressor: $\mathbb{E}_{t+1}[\Delta c_{t+2}] - \mathbb{E}_t[\Delta c_{t+2}]$,
both in quarterly decimals. Newey–West standard errors with 3 lags in parentheses. Ours: JLM window (growth
1952-Q2–2009-Q1), beginning-of-period timing, returns 1962-Q2–2008-Q4 after the 40-quarter burn-in, 187 quarters.
**Theirs:** JLM Table 1, pdf p. 30, consumption 1947:Q2–2009:Q1, returns from 1957 after the same burn-in, regime
models with three priors and a 3-state fixed-parameter control. The pdf text drops minus signs; the revision
slopes are positive in their text (pdf p. 28).

| Prior | Specification | Ours: slope (s.e.), $t$, $\bar R^2$ | **Theirs (JLM Table 1)**: slope (s.e.), $\bar R^2$ |
|---|---|---|---|
| Historical | 1: revision only | 11.13 (3.52), 3.16, 4.8% | **33.34 (8.60), 8.6%** |
| Historical | 2: + $\Delta c_{t+1}$, $\Delta c_t$ | 95.01 (50.04), 1.90, 9.0% | **22.79 (11.27), 10.9%** |
| Historical | 3: + fixed-parameter revision | 111.19 (51.51), 2.16, 11.7% | **44.26 (20.18), 8.3%** |
| Look-ahead | 1 | 14.44 (4.22), 3.42, 5.8% | **54.41 (11.51), 8.4%** |
| Look-ahead | 2 | 77.57 (39.52), 1.96, 9.3% | **34.33 (12.21), 11.0%** |
| Look-ahead | 3 | 62.71 (41.61), 1.51, 11.0% | **52.39 (21.84), 8.0%** |

Our fixed-parameter control is the 2-state model at its full-sample MLE (JLM, fn. 21, pdf p. 28, report that the
2-state control changes nothing). Its own slope is 32.68 (12.44) under the historical prior and 26.81 (12.19) under
the look-ahead prior: unlike JLM's, our state-only revisions are significant. JLM's window MLE: state means 0.69%
and 0.11% a quarter, volatilities 0.34% and 0.45%, $\pi_{11} = 0.937$, $\pi_{22} = 0.843$.

End-of-period timing (as `quarterlySample` pairs returns and growth), historical prior: 11.41 (3.88), 51.11 (58.78),
62.37 (55.28). JLM also find their results weaker at end-of-period timing (fn. 20, pdf p. 26).

Full committed window (growth to 2025-Q4, 254 quarters): historical 3.80 (0.55), $t = 6.92$ without controls and
−1.76 (2.19) with them; look-ahead 4.80 (0.73) and −2.34 (1.91). The 2020 quarters (−10% and +10% growth) dominate:
they drive $\phi_c$ to −0.02 and double $\sigma_\varepsilon$, and the full-window regime MLE splits volatility, not
means ($\mu_{c,1} = \mu_{c,2}$, $\sigma_{c,2}/\sigma_{c,1} > 10$), so its revisions are zero and specification 3 is
not identified there. The test pins specification 3 on the JLM window only.

### Premia next to JLM's Table 3

`anticipatedUtilityPrices` with `jlmPricing` ($\gamma = 10$, $\psi = 1.5$, $\delta = 0.998^3$, leverage 4.5) on the
beliefs after the 40-quarter burn-in. Annualised (times 4), log returns.

| Prior | Ours, JLM window: realised, ex ante, $r^f$ | Ours, full window: realised, ex ante | **Theirs (JLM Table 3, cons. only)**: realised, ex ante, $r^f$ |
|---|---|---|---|
| Historical | 0.60%, 1.00%, 3.73% | 0.12%, 1.01% | **3.8%, 1.9%, 3.7%** |
| Look-ahead | 0.06%, 0.63%, 3.76% | −0.30%, 0.69% | **3.5%, 1.5%, 3.7%** |
| Fixed parameters | 0.80%, 0.62%, 3.70% (AR(1)) | 0.98%, 0.98% | **1.5%, 1.5%, 3.7% (2-state); 1.8%, 1.8% (3-state)** |

JLM's data column (1957:Q2–2009:Q1) has a realised premium of 4.7%. Our annual volatility of the excess return is
6.7%, 6.2% and 5.5% (historical, look-ahead, fixed), against JLM's 17.9%, 16.3% and 12.2%, which include their
dividend noise. Our riskless rates match theirs.

Why the realised premium falls short of the ex-ante one here: under the historical prior the agent's mean belief
averaged 0.58% a quarter over 1962–2009 while growth averaged 0.53%, so levered dividends disappointed by 0.50 points
a year ($4.5 \times 4$ times the mean forecast error); a rise of $pd_t$ from 4.93 to 5.09 added back 0.34 points;
the gap is −0.40 points. JLM's agent starts in 1947 below the postwar mean and revises up, so their revisions add to
the realised premium.

### Why ours differ

1. **AR(1) against regime switching.** In an AR(1) the state part of the revision is $\phi_c$ times the growth
   surprise, a linear function of $\Delta c_{t+1}$ and $\Delta c_t$. Without controls it dominates the revision;
   with controls it is absorbed, and only the small parameter-learning part identifies the slope, so the slope and
   its standard error grow (specification 2). In JLM's regime model the state revision is nonlinear in growth and
   survives the controls. The fixed-parameter AR(1) revision is collinear with the controls, which is why the
   benchmark is the regime filter.
2. **Sample from 1952.** `fred-cay-quarterly` gives growth from 1952-Q2, JLM's from 1947:Q2, so our burn-in ends in
   1962 and theirs in 1957. The late 1940s had low growth, so JLM's agent learned upward; ours starts after it and
   meets the strong 1960s, then disappointments, so its revisions make realised returns low.
3. **Priors trained on 1930–1946.** JLM train on Shiller's annual data for 1889–1946 with a regime structure; the
   public NIPA annual series start in 1929, and our training fits an annual AR(1) to 1930–1946 (Depression and war):
   persistence 0.56 and mean 0.71% a quarter, above the postwar 0.53%.
4. Smaller differences: our levered claim levers deviations from the perceived mean (below) and has no dividend
   noise; returns are log excess returns of CRSP value-weighted from `goyal-welch-monthly`, where JLM use French's
   market; prices are log-linear, where JLM iterate on the value function (fn. 24, pdf p. 39).

### Tests

- `ar1Learner`: the fixed prior gives $a + \phi_c\Delta c_t$ and $a + \phi_c(a + \phi_c\Delta c_t)$ exactly; a
  near-flat prior ends at OLS on the JLM window to 1e-6; in 1000 seeded economies drawn from the prior, the mean
  revision is within three standard errors of zero (0.35 s.e.); the delta-method interval of $\mu_c$ is within 3% of
  its width of 20,000 posterior draws (0.4% in fact); pinned last-quarter posteriors on both windows.
- Priors: `historicalPrior` against an OLS of the annual AR(1) and the stated conversion ($V_q = 16DV_AD$);
  `lookAheadPrior` and `fixedParameters` against OLS on the window.
- `regimeFilter`: log likelihood equals a direct enumeration of all $2^6$ state paths to 1e-10; on a seeded
  2000-quarter path the filtered probability picks the planted state in 97.55% of quarters.
- `regimeMle`: on a seeded 1500-quarter path the estimates are within about two standard errors of the truth and
  beat its likelihood; pinned JLM-window estimates; the full window's variance split.
- `revisionRegression`: equals a direct `ols` call on hand-aligned columns for both timings; pinned slopes and
  $t$-statistics on both windows.
- `anticipatedUtilityPrices`: i.i.d. growth gives the closed-form Epstein–Zin $pc$, $pd$ and $r^f$ to 1e-10; at
  $\phi_c = 0.4$ a grid solution of the exact pricing equations (20-node Gauss–Hermite) agrees to 6e-7 in $pc$ and
  8e-5 in $pd$, with slopes to 1e-5; at fixed beliefs the ex-post mean over 40,000 seeded quarters is within three
  standard errors of the ex-ante premium (1.3 s.e.); pinned premia on both windows.
- `pricedLearningPremium`: tends to $\gamma\sigma_c^2$ as $\tau_t^2 \to 0$; with $\tau_t^2 = \sigma_c^2/40$ the premium is
  0.343% a quarter against 0.020% (17 times), $\lambda_\varepsilon = 59.6$; it rises with $\tau_t^2$.
- `simulateLearningEconomy` and `realisedMinusExAnte`: seeded, starts at $\mu_c$, equals the learner and the prices
  run on its path; a pessimistic prior gives a realised premium 4.3 points a year above the ex-ante one.

### New symbols

| Symbol | Clash it avoids |
|---|---|
| $\phi_c$, $\sigma_\varepsilon$; $a$ | The spec suggested $\varphi$, but a bare $\varphi$ is Chapter 36's NIPA filter weight and $\varphi(\cdot)$ the normal PDF; §3's AR(1) persistence is $\phi$ with the series as subscript ($\phi_x$, $\phi_s$). $\sigma_\varepsilon$ is not $\sigma_c$ (unconditional) or $\sigma$ (returns) |
| $\hat\mu_{c,t}$ | The hat marks a posterior mean as $\hat\mu_t$ in Chapter 50; without it $\mu_{c,t}$ would read as a time-varying true mean |
| $s_t$ | JLM's state; §3's $s$ in $\pi(s)$ is a state of the world, the same meaning, now dated. Chapter 37's log surplus ratio $s_t$ does not appear in Part XIV, and the row tells Chapter 52 to say so; $k(s)$ takes a real argument |
| $\mu_{c,s}$, $\sigma_{c,s}$ | JLM write $\mu_{s_t}$, $\sigma_{s_t}$; bare $\mu$, $\sigma$ are return moments and $\mu_1$ would read as asset 1's mean, so Part IX's $c$ stays |
| $\pi_{ij}$ | A probability is $\pi$ as in $\pi(s)$; two state indices keep it apart from $\pi(s)$, $\pi_D$, $\pi_{\mathrm{J}}$ and the dated weights $\pi_t$ |
| $\beta_{d,c}$ | JLM's leverage $\lambda$ is a risk premium in §3; it is an exposure, so a beta, as $\beta_{d,x}$ of Chapter 38 |
| $\lambda_\varepsilon$; $\beta_{c,\varepsilon}$, $\beta_{m,\varepsilon}$ | Always subscripted, like Chapter 38's $\lambda_\eta$, $\beta_{m,\eta}$, so never a bare risk premium $\lambda$ |
| $e^{pc_t}$ | JLM's $PC_t$; $\mathit{PC}_t$ is a principal component of yields (Chapter 45) and $P$ a price |
| $\delta$, $\gamma$, $\psi$ (Chapter 52) | Same letters and meanings as §3 and JLM, per quarter; the row records $\delta = 0.998^3$ |

### Deviations

- **Persistence symbol.** $\phi_c$, not the spec's $\varphi$, for the clash above.
- **Levered claim.** JLM's eq. (8), $\Delta d_t = \lambda\Delta c_t + \varepsilon_{d,t}$, makes mean dividend growth
  $4.5\mu_c$; with their $\delta$, $\gamma$, $\psi$ and postwar growth the claim has no finite price even with i.i.d.
  growth (the doc comment shows $-0.0060 + 0.0192 - 0.0005 > 0$). The claim here levers deviations from the
  perceived mean, $\Delta d_{t+1} = \hat\mu_{c,t} + \beta_{d,c}(\Delta c_{t+1} - \hat\mu_{c,t})$, as Bansal & Yaron and
  Chapter 38 set $\mu_d = \mu_c$; realised dividends use the agent's $\hat\mu_{c,t}$, so a wrong mean belief shows up
  as levered dividend surprises. JLM's dividend noise is left out: it is unpriced and moves ex-post and ex-ante log
  premia alike, but it lowers our return volatility.
- **Conversion of the historical prior.** The persistence keeps its annual estimate ($\phi_q = \phi_A$), since time
  aggregation has no conjugate map; mean divided by 4; innovation variance divided by 16 (4 for quarters, 4 for JLM's
  cut), which equals JLM's division of standard deviations by 4 (pdf p. 57).
- **Interval of $\mu_c$.** A ratio with a Student t denominator has no posterior mean, so `mean` is the plug-in and
  the interval the delta method; the test checks it against draws.
- **Page of footnote 16.** It is on pdf p. 11 (printed p. 10); the spec's "pdf p. 10" is the printed page. Anticipated
  utility is also on pdf p. 39.

### Verified revision

`npm ci`, `npm test`, `npm run build` and `git status --short` on the branch head, with `origin/main`
merged in (`ece04c5`, TASK-189; the Part XIV rows of TASK-185 and TASK-189 are kept). Where jobs ran: everything on the MacBook. The tests read only
the committed `fred-cay-quarterly`, `fred-consumption-annual` and `goyal-welch-monthly` extracts and seeded
simulations; the new test file takes about 2 seconds. Nothing went to the cluster or the CEMFI PC.

### Proposed follow-ups

- Chapter 52 must say in words that $s_t$ there is the regime, not Chapter 37's log surplus ratio.
- The full-window pins move with each data refresh, as other pins on the full committed sample do.
