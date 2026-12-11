# TASK-193 outcome: Chapter 53, Learning in high dimensions

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: on the branch at `origin/main` `bf5351d`, `npm ci` exits 0. `npm test` exits 0: 116 files, 1461 tests
  passed, including the 8 tests of `tests/chapter53-numbers.test.ts` and `tests/notation.test.ts`. `npm run build`
  exits 0. `astro check` prints `0 errors`, `0 warnings` and 1 hint over 326 files. The hint is the unused `Matrix`
  import in `src/lib/finance/news.ts` (issue #88), outside this PR.
- [x] `npm run screenshots -- 53-learning-in-high-dimensions` passes in both themes at desktop and phone size, and I
  inspected the images.
  Evidence: four `✓` lines (dark and light, desktop and phone), with no console error, KaTeX error or overflow. I
  looked at the whole desktop page in sections, and at element shots of the widget at 1280px and 360px in both
  themes, in both views, and at the slider extremes (tightness 0.25× with $N = 20$, and 8.00× with $N = 100$). At
  360px no `.katex-display` scrolls, no readout cell wraps, the table fits, and the page has 0px of horizontal
  overflow.
- [x] `npm run clickthrough -- 53-learning-in-high-dimensions` passes and reports every widget of the chapter.
  Evidence: one `✓` line for the one widget, `BigDataLearner`: 9 actions at 1280px and 9 at 360px, over the slider
  "Prior tightness", the slider "Assets N", the button "New seed", and the segmented "View" (Simulated economy,
  25 portfolios). A Playwright run at 360px also checked the keyboard picker: Home shows $J = 5$, ArrowRight
  $J = 10$, End $J = 95$; in the portfolio view five ArrowLeft presses from $J = 60$ show $J = 12$ with 0.55% and
  0.47%, as the Playground says. The 11 portfolio panels finish in about 2.2 s, one per task. No console errors.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints Hook (22), Intuition (37), Formalisation (64), Playground (275), Check
  yourself (288), Recap & next up (314).
- [x] No hex colour in the chapter or its widget.
  Evidence: the Verify command prints `no hex colours`; `bigDataSample.ts` has none either. The widget colours are
  `var(--c-model)` (in-sample and the dotted corrected fit), `var(--c-return)` (out-of-sample), `var(--axis)` (the
  pointer line) and `var(--ui-accent)` (focus ring).
- [x] `BigDataLearner` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and the committed
  `ff25-size-bm-monthly` through one hook.
  Evidence: the simulated view calls `r2Curve` of `bigDataLearning.ts`, which draws from `normalRng`; the data view
  loads `ff25-size-bm-monthly` through `usePortfolioPanels` in `bigDataSample.ts`, one small hook built on
  `useSeriesData`, and calls `portfolioPanel`. The widget computes nothing else. The test uses the same settings
  (`SIM`, `simGrid`, `PANEL_J`) and the committed JSON.
- [x] The outcome holds a voice review and a table of every number in the prose with its test (below).
- [x] The prose is 1,500–3,000 words.
  Evidence: `awk 'NR>8' src/content/chapters/53-learning-in-high-dimensions.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2825 (frontmatter, imports and display math left out, as in earlier outcomes).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, accepted under DEC-002.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The widget in Intuition shows the in-sample curve climbing and the out-of-sample one flat at zero before Formalisation writes the ridge, eq. (8) and $\zeta_{j,t}$. |
| Data before theory | The Hook opens with our data: "Fit one pooled regression over the 27,025 portfolio-months from August 1936 to August 2026. It explains 1.72% … these forecasts explain 0.52%." |
| One idea per section | Formalisation has one sub-section per idea: the economy, the ridge posterior, the return split, the in-sample test, out of sample, risk premia, the posterior for premia and cross-validation, the portfolio test. |
| A question the reader has | "If a regression finds predictability after the fact, did the market ignore public information? Or can rational investors leave exactly this pattern behind?" |
| Write to "you", explain terms, link back | "How should you shrink the in-sample fit to recover $\lambda$?"; **ridge regression**, **under-reaction**, **noise** and **news** are defined where they appear; links to Chapters 13, 29, 30, 50, 51 and 54. |
| The honest version | "This prior is our reading, not the paper's; Martin & Nagel note that a penalty is a prior (p. 165)." |
| What the evidence can and cannot show | The warning callout: "We report no standard errors, so we cannot say whether 0.52% is above zero … The predictors are lagged returns, not fixed characteristics, and the assets are portfolios, not stocks." Each estimate names its sample and method. |
| Don't skip steps | The `<details>` block "The steps" derives $V_t$ and $\tilde g_t$ from Chapter 51's update in four steps; the variance $\zeta_{j,t}$ is built from its under-reaction and noise parts; eq. (8) is derived by substitution. |
| Graduate rigour gradually | Each result gets a plain reading: "Strong directions keep most of their estimate, weak ones lose most of it"; "More learning leaves less to find. More predictors leave more." |
| Papers in our own words | No text, figure or table is copied. Martin & Nagel's CRSP figures are named as theirs with journal pages (pp. 171–173). |

## Numbers in the prose

All tests are in `tests/chapter53-numbers.test.ts`; each formats the library output as the prose prints it.
Figures from Martin & Nagel (2022) are theirs, with journal pages I checked in `source/papers/MartinNagel2021.pdf`
(journal page = pdf page + 152): 238 predictors (p. 171); in-sample OLS $R^2$ around 1% (p. 172); out-of-sample
returns near zero in recent decades, under two standard errors in windows ending 2014–2019 (p. 173); 20-year rolling
windows (p. 172); leave-one-year-out cross-validation (footnote 10, p. 171); $\theta = 1$ (p. 165); one period about a
decade (p. 157); in-sample rejections without multiple testing or data mining (p. 156). Figure 3a (p. 166) is matched by the library's own test.

| Number(s) in the prose | Test |
|---|---|
| 60 lags; 27,025 portfolio-months, August 1936 to August 2026; 1.72% in sample; 0.52% out of sample from August 1956; table rows 0.16%, 0.18%, 0.12% ($J = 1$), 0.55%, 0.47%, 0.37% ($J = 12$), 1.72%, 0.52%, 0.65% ($J = 60$); $J/N$ 0.04, 0.48, 2.40; noise alone 0.22%; 1,081 months; gap 1.19 points; out-of-sample positive at every $J$ | `hook and the portfolio table` |
| widget default, $J = 50$ of $N = 100$: 61.5%, adjusted 22.9%, out of sample 0.43% | `intuition: the widget opens at J = 50 of N = 100 with the correct prior` |
| eigenvalues 2.89 and 0.081, kept shares 0.85 and 0.14 (seed 1) | `formalisation: shrinkage of the largest and smallest principal components` |
| mean squares 0.092, 0.171, 0.734 (seed 1) | `formalisation: mean squares of under-reaction, noise and news` |
| $\mu_\zeta = 1.586$; rejection probability 0.789; 78.4% of 1,000 economies; $R^2_{\text{OOS}}$ averages −0.27% | `formalisation: μ_ζ, the rejection probability and the rejection rate in 1,000 economies` |
| adjusted $R^2$ 27.0% and 12.7% at $\psi = 0.9$ | `formalisation: adjusted in-sample R² in the limit` |
| 29.9% (four times too tight), −21.3% (four times too loose); 4.00× and 0.25× | `formalisation and playground: a prior four times too tight or too loose` |
| premium 0.126, out-of-sample estimate 0.126, in-sample 0.907; $1/(1 + \xi^*)$ 0.123; $r_{\text{CV}} = r_{\text{OOS}}$ exactly when $\xi^*$ is finite | `formalisation: risk premia and cross-validation over 200 economies` |

## Summary

What:
- `src/content/chapters/53-learning-in-high-dimensions.mdx`, the chapter.
- `src/components/plots/BigDataLearner.tsx`, the widget, and `src/components/plots/bigDataSample.ts`, its settings
  and the one new hook, `usePortfolioPanels`, built on `useSeriesData`.
- `tests/chapter53-numbers.test.ts` and this file. `docs/STYLE_GUIDE.md` already had every Chapter 53 symbol (added
  by TASK-187), so it is unchanged.

How: the Hook shows the in-sample against out-of-sample wedge on the 25 portfolios. Formalisation builds Martin &
Nagel's economy, derives the posterior mean as a ridge with penalty $J/(\theta_g t)$ from Chapter 51's conjugate
update, shows the shrinkage per principal component, splits returns into under-reaction, noise and news, explains
why investors cannot predict them, derives $\zeta_{j,t}$ and the drift of $T_{\text{re}}$, shows why out-of-sample
returns average zero, recovers premia from out-of-sample moments, reads the penalised regression as a posterior for
the premia, ties cross-validation to Chapter 30, and runs the portfolio test with its limits.

Widget: in the simulated view the solid curve is $R^2_{\text{IS}}$, the dashed one $R^2_{\text{OOS}}$ and the dotted one
the adjusted $R^2_{\text{IS}}$, against $J$ (19 points, $\psi = 0.05$ to 0.95), with sliders for prior tightness
(0.25× to 8× the correct precision, in steps of $2^{0.25}$) and $N$ (20 to 100), and a "New seed" button. In the
portfolio view the dotted curve is the cross-validated ridge fit. Line style, end labels, marker shape and readout
labels ("solid", "dashed", "dotted") separate the curves beyond colour. The pointer or the arrow keys pick $J$; the
readout gives $J$, $J/N$, both $R^2$, the gap and the corrected fit, one per row. No animation, so no `useTweened`.

Notation replacements (curriculum → §3), reported here because the chapter never names the curriculum:
$r_{t+1} = X_tg + e_{t+1}$ → $\Delta y_t = Xg + e_t$ for cash-flow growth, with $X$ undated and returns
$r_{t+1} = \Delta y_{t+1} - X\tilde g_t$; $\hat g = (X'X + \tfrac{\sigma^2}{\tau^2}I)^{-1}X'r$ →
$\tilde g_t = (X'X + \tfrac{J}{\theta_g t}I)^{-1}X'\overline{\Delta y}_t$, so $\sigma^2 \to 1/t$ (the noise variance of
mean growth), $\tau^2 \to \theta_g/J$ and $r \to \overline{\Delta y}_t$. The chapter writes this mapping in words
("the noise variance of the data over the prior variance"), since §3 keeps $\tau$ subscripted. Martin & Nagel's
$\theta$, $\lambda_j$, $\Lambda$, $\Gamma_t$, $D_t$, $p_t$, $\gamma$, $\mu$, $\sigma^2$ → $\theta_g$, $\ell_j$, $L$,
$\Psi_t$, $V_t$, $P_t$, $\lambda$, $\mu_\zeta$, $\sigma^2_\zeta$ (the chapter's symbols callout lists them).

Deviations and mismatches:
- The curriculum's key math writes returns as the regression target; in the paper and §3 characteristics predict
  cash flows and returns follow from prices. The chapter follows §3.
- "A Bayesian posterior for factor risk premia": the paper gives out-of-sample moments (eq. 21) and cross-validation
  (eqs. 22–26). The chapter adds the prior $\lambda \sim N(0, \tfrac{\sigma^2}{\xi}(X'X)^{-1})$ under which the shrunk
  slopes $h_t/(1 + \xi)$ are the posterior mean, and says it is our reading.
- The portfolio view stops at 60 lags, not the paper's 120 lags of simple and squared returns, because
  `portfolioPanel` takes about 5 s at $J = 120$ in the browser; the limit is commented in `bigDataSample.ts`. Every
  $J$ still predicts the same months (from 1936-08, after the library's default 120 lags).
- The simulated view opens at $N = 100$, not §5's default $N = 25$: at 25 assets the 19-point grid of $J$ is coarse
  and the pooled curves are noisy, and the library advises keeping $N$ near 100.
- The view switch sits below the simulation controls: the data view hides them, and the click-through collects
  controls as it goes, so the switch must come last for every control to be driven.
- Chapters 13, 29, 30, 50 and 51 are linked; Chapter 50 is merged. Chapter 54 is linked from "Next up".

Where jobs ran: everything ran on this MacBook (`npm ci`, unit tests, static build, screenshots, click-through and
Playwright checks on seeded simulations and the committed `ff25-size-bm-monthly`; the number test takes about 5 s).
Nothing read CRSP, option or tick data. No cluster or PC job was needed.

Verified revision: the commit that adds this file. Proposed follow-up: link Chapter 53 from Chapter 52's "Next up"
once this merges.
