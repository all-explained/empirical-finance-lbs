# TASK-192 outcome: Chapter 52, Learning about consumption dynamics

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: on the branch rebased onto `origin/main` (`af88400`, which has the fix for issue #193), `npm ci` exits 0.
  `npm test` exits 0: 112 files, 1404 tests passed, including the 12 tests of `tests/chapter52-numbers.test.ts` and
  `tests/notation.test.ts`. `npm run build` exits 0. `astro check` prints `0 errors`, `0 warnings` and 1 hint over
  315 files. The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), outside this PR.
- [x] `npm run screenshots -- 52-learning-about-consumption-dynamics` passes in both themes at desktop and phone
  size, and I inspected the images.
  Evidence: four `✓` lines (dark and light, desktop and phone), with no console error, KaTeX error or overflow. I
  looked at crops of the full desktop page and at element shots of the widget at 1280px and 360px in both themes,
  in the seeded and the data view, and at the two tables at 360px. At first three display formulas (the update of
  $\nu_ts_t^2$, the split of the revision and $A_0$) were 9 to 74px too wide at 360px. I broke them over more lines.
  Now no `.katex-display` scrolls at 360px, and no readout cell wraps at 360px.
- [x] `npm run clickthrough -- 52-learning-about-consumption-dynamics` passes and reports every widget.
  Evidence: one `✓` line for the one widget, `BeliefRevision`: 12 actions at 1280px and 12 at 360px, over the
  segmented "Growth" (Seeded, Our data), the select "Prior", the slider "Quarter shown", and the buttons
  "◀ Back", "▶ Play", "Step ▶" and "New seed". A Playwright run at 360px also checked the keyboard and readouts:
  Home on the slider shows quarter 0 with "none yet" as the revision; ArrowRight shows quarter 1, revision
  +0.194 pts, sum +8.1%; Enter on "Our data" and End, then 67 × ArrowLeft, shows 2009-Q1 with +29.8%; Enter on
  "New seed" returns to the seeded view with seed 2 and −35.6%. With motion allowed, Play reached quarter 13 after
  0.7 s; with `prefers-reduced-motion: reduce`, Play jumps to the last quarter. No console errors.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints Hook (22), Intuition (36), Formalisation (60), Playground (301),
  Check yourself (316), Recap & next up (342).
- [x] No hex colour in the chapter or its widget.
  Evidence: the Verify command prints `no hex colours`; `beliefRevisionSample.ts` and `consumptionSample.ts` have
  none either. The widget colours are `var(--c-data)` (growth), `var(--c-model)` (posteriors and bands),
  `var(--c-return)` (the summed surprise) and `var(--text-muted)` (the truth in the seeded view).
- [x] `BeliefRevision` and the prose numbers use seeded simulations and the committed data through
  `useConsumptionData`.
  Evidence: the widget loads `fred-consumption-annual`, `goyal-welch-annual`, `fred-cay-quarterly` and
  `goyal-welch-monthly` through `useConsumptionData({ monthly: true })`; the option adds `goyal-welch-monthly` to
  the one loader, and `UnfilterConsumption` still loads only the first three. It computes only through
  `beliefRevisionSample.ts`, which calls `consumptionLearning.ts` (`simulateLearningEconomy` draws from `normalRng`
  of `rng.ts`; `quarterlySample` and `annualConsumption` read the data). The test builds the same inputs from the
  committed JSON with the same helper.
- [x] The outcome holds a voice review and a table of every number in the prose with its test (below).
- [x] The prose is 1,500–3,000 words.
  Evidence: `awk 'NR>8' src/content/chapters/52-learning-about-consumption-dynamics.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2892 (frontmatter, imports and display math left out, as in earlier outcomes).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, accepted under DEC-002.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The widget in Intuition shows the posterior narrowing and the sum climbing to +65.9% before Formalisation writes the update of $V_t$ and $\boldsymbol{b}_t$. |
| Data before theory | The Hook opens with our data: "growth in fred-cay-quarterly averaged only 0.53% a quarter … the stock market paid a log excess return of 4.73% a year over 1952–2009." |
| One idea per section | Formalisation has one sub-section per idea: two models, parameters against states, one quarter of updating, the revision, why a revision moves prices, the regression, anticipated utility and the gap, priced learning. |
| A question the reader has | "When investors revise what they believe about growth itself, do prices move? And could revisions that nobody expected explain why stocks earned more than anyone required?" |
| Write to "you", explain terms, link back | "Picture yourself in 1952. All you know about consumption comes from 1930 to 1946"; **revision**, **anticipated utility**, **states** and **parameters** are defined where they first appear; links to Chapters 35, 36, 38 and 50. |
| The honest version | "Every number below from our data or a seed comes from this AR(1), unless it says 'regime'", and "Part of $\phi_c$ is not economics: Chapter 36 showed that averaging over the quarter alone pushes the autocorrelation of growth toward 1/4." |
| What the evidence can and cannot show | The warning callout: "with growth controls the evidence is weak ($t = 1.90$) … the sign depends on the path … learning alone does not solve the equity premium puzzle." Every estimate gives its sample period and Newey–West standard errors. |
| Don't skip steps | The revision is split term by term; the `<details>` block "The priced-learning premium, step by step" derives $A_1$, $\beta_{c,\varepsilon}$ and $\lambda_\varepsilon$ in five steps. |
| Graduate rigour gradually | Each formula gets a plain reading: "The first two lines are parameter learning. The third is the state: the growth surprise times persistence." |
| Papers in our own words | No text, figure or table is copied. JLM's figures sit in a column headed **Theirs**, with the pdf page of each table. |

## Numbers in the prose

All tests are in `tests/chapter52-numbers.test.ts`. Each test formats the library output as the prose prints it.
Numbers from the readings are theirs and marked so, with pages I checked in the pdfs: JLM (working paper of
9 February 2011, printed page = pdf page − 1) Table 1, pdf p. 30: 33.34 (8.60), 8.6%; 22.79 (11.27), 10.9%;
44.26 (20.18), 8.3%; 54.41 (11.51), 8.4%; the insignificant state-only revision of specification 3 (text, pdf
p. 28). Table 3, pdf p. 42: 3.8%, 1.9%, 3.7%; 3.5%, 1.5%, 3.7%; 1.5%, 1.5%, 3.7% for the 2-state fixed model.
The 1947 start, low early mean and high early volatility, and revisions up in the mean and down in volatility:
pdf pp. 10 and 41. Anticipated utility: pdf pp. 6 and 39–40. Training data from 1889: pdf p. 11. The particle
filter and model uncertainty: pdf pp. 9–12. Adam & Nagel (NBER w29977, printed page = pdf page − 2), pdf p. 30:
anticipated utility leaves posterior uncertainty unpriced; Epstein–Zin investors who price it demand a large
premium; learning effects fade as data accumulate.

| Number(s) in the prose | Test |
|---|---|
| prior 0.71%, 0.87%, 0.56; 57 years to 2009 (228 quarters from 1952-Q2); growth 0.53%; shocks "about half" (0.52 of the prior's); premium 4.73% a year; known-parameter ex-ante premium 0.62% | `hook: the historical prior, postwar growth and the premium` |
| 228 quarters; truth 0.518%, 0.39, 0.42%; end belief 0.61% (0.52% to 0.69%), truth below the band; sum +65.9% (+64.8% after 40 quarters, "most of it comes early"); 2.28% against 1.12%; required premium 4.81% to 0.83%; fixed parameters 0.0% | `intuition: the default seeded economy` |
| regime means 0.69% and 0.11%; $\pi_{11} = 0.937$, $\pi_{22} = 0.843$; 15.9 quarters | `formalisation: the regime model on our growth` |
| the update of $V_t$, $\boldsymbol{b}_t$, $\nu_t$ and $\nu_ts_t^2$ as written reproduces the library posterior | `formalisation: one quarter of updating, as the prose writes it, gives the library posterior` |
| 2009-Q1: 0.53% (0.44% to 0.61%), 0.43 (0.34 to 0.53); 2020: −10.08% and +7.35%; 2025-Q4: −0.02; shock size 0.456% to 0.891% | `formalisation: the posterior at 2009-Q1 and after 2020` |
| the split of the revision into parameter, state and covariance terms | `formalisation: the revision splits into parameter learning, the state and the covariance term` |
| +0.1 point in $\hat\mu_{c,t}$: $pc_t$ +0.080, $pd_t$ +0.057; $1/(1 - \rho_c)$ in the hundreds; $\gamma = 10$, $\psi = 1.5$, $\delta = 0.998^3$ | `formalisation: a revision of mean growth moves prices` |
| 1962-Q2 to 2008-Q4, 187 quarters; 11.13 (3.52), 4.8%; 95.01 (50.04), 9.0%; 111.19 (51.51), 11.7%; 14.44 (4.22), 5.8%; $t$ = 3.16 and 1.90; regime control 32.68 (12.44); full sample 3.80 ($t = 6.92$) and −1.76 (2.19) | `formalisation: the revision regressions next to JLM Table 1` |
| 0.60%, 1.00%, 3.73%; 0.06%, 0.63%, 3.76%; 0.80%, 0.62%, 3.70%; mean belief 0.58% against growth 0.53%; shocks 0.63% to 0.46%; $pd_t$ 4.93 to 5.09; +29.8% by 2009-Q1 | `formalisation: realised and ex-ante premia next to JLM Table 3, and why ours fall short` |
| $\sigma_c = 0.461\%$; $\lambda_\varepsilon = 60.4$; 1.47% against 0.08%, 17.3 times; 0.22%, 2.6 times after 228 quarters | `formalisation: the priced-learning premium` |
| 1952-Q2 to 2025-Q4; +29.8% and 0.871% to 0.456% at 2009-Q1; 2020-Q2: −10.08%, persistence 0.71, $pd_t$ 5.01 to 2.92, sum −279.7%; persistence negative and prices back at 2020-Q3; shock size doubled (2.0 times); −7.4%; 17 of seeds 1 to 20 above zero; seed 2 −35.6% | `playground: our data and new seeds` |
| fixed parameters end near zero on both paths; the required premium "near 1%" | `check yourself and the warning: the fixed-parameter sum and the size of the ex-ante premium` |

## Summary

What:
- `src/content/chapters/52-learning-about-consumption-dynamics.mdx`, the chapter.
- `src/components/plots/BeliefRevision.tsx`, the widget, and `src/components/plots/beliefRevisionSample.ts`, its
  helper. The helper builds the inputs once (the quarterly sample, the historical prior and the seeded truth) and
  gives one path per source, prior and seed.
- `src/components/plots/consumptionSample.ts`: `useConsumptionData({ monthly: true })` also loads
  `goyal-welch-monthly`, which `quarterlySample` needs; the call without options is unchanged.
- `tests/chapter52-numbers.test.ts`, one row in the Part XIV table of `docs/STYLE_GUIDE.md` §3, and this file.

How: the chapter puts the reader in 1952 with a prior trained on 1930–1946 and asks whether revisions of beliefs
about growth move prices. Formalisation sets JLM's regime model next to the AR(1) the widget learns, separates
parameter and state learning, writes the conjugate update of one quarter, splits the revision into parameter and
state parts, and derives why a revision of $\hat\mu_{c,t}$ moves $pc_t$ by $(1 - 1/\psi)/(1 - \rho_c)$ times
itself: a long-run shock with persistence 1, tied to Chapter 38's $x_t$. It sets our revision regressions next to
JLM's Table 1 and our premia next to their Table 3, explains anticipated utility, and derives the library's
priced-learning premium. The widget plays the posterior of $\mu_c$ and $\phi_c$ and the summed realised-minus-expected
return quarter by quarter, on a seeded economy or our data, under three priors.

A finding worth knowing: in our AR(1) the early surprise comes mostly from learning about volatility. The historical
prior's shocks (0.87% a quarter) are twice the postwar ones, so the required premium falls and the claim is revalued
up. JLM also report revisions down in volatility (pdf p. 41). After the 40-quarter burn-in our learner's mean belief
runs above realised growth, so the realised premium falls short of the ex-ante one (0.60% against 1.00%), unlike
JLM's (3.8% against 1.9%). The chapter says both.

Data switch: the curriculum's data line names `fred-consumption-quarterly`, which starts in 2007 (issue #112). The
chapter uses `fred-cay-quarterly` (growth from 1952-Q2) through `quarterlySample`, as the library does.

Notation replacements (curriculum → §3): $\Delta c_{t+1} = \mu_{s_{t+1}} + \sigma\varepsilon_{t+1}$ →
$\Delta c_t = \mu_{c,s_t} + \sigma_{c,s_t}\varepsilon_t$ (JLM's eq. (1) with state-dependent volatility); the
posterior of $\mu$ → $\hat\mu_{c,t}$; JLM's leverage $\lambda$ → $\beta_{d,c}$; their $PC_t$ → $e^{pc_t}$. The
chapter says in words that $s_t$ is the regime, not Chapter 37's surplus ratio. New §3 row: $\hat a_t$,
$\hat\phi_{c,t}$; $\hat\sigma_\varepsilon^2$, the posterior means anticipated utility prices with. The row also
records that the forecast error is written in full, because $u_t$ is the shock to the drifting mean of Chapter 50.

Deviations and mismatches:
- The curriculum's key math has one $\sigma$ for every state; JLM's eq. (1) and §3 let it depend on the state. The
  chapter follows §3.
- The curriculum asks for "posterior updating of $\mu$ each quarter". The widget learns the AR(1), so it updates
  $(a, \phi_c)$ and $\sigma_\varepsilon^2$ each quarter, and $\mu_c = a/(1 - \phi_c)$ is the plug-in ratio, since
  the ratio has no finite posterior mean. The chapter says so.
- Chapter 50 merged during this task (#195), so it is linked, and the callout says only what that chapter shows.
  Chapter 53 is named by title only in "Next up".
- "New seed" in the data view switches back to the seeded view and draws the next seed, so the button is never
  disabled.
- The data view's summed surprise falls to −279.7% in 2020-Q2: the −10.08% quarter makes the learner's persistence
  jump to 0.71, and the claim's $pd_t$ drops from 5.01 to 2.92 before it recovers a quarter later. The panel keeps the
  full range, and the Playground explains the dip.

Where jobs ran: everything ran on this MacBook (`npm ci`, unit tests, static build, screenshots, click-through and
Playwright checks on seeded simulations and committed files; the number test takes about a second). Nothing read
CRSP, option or tick data. No cluster or PC job was needed.

Verified revision: the commit that adds this file. Proposed follow-ups: link Chapter 53 from "Next up" once it merges.
