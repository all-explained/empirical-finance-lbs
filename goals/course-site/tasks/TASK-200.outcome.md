# TASK-200 outcome: Chapter 56, Measuring skill

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: after `npm ci`,
  `npm test` prints "Test Files 123 passed (123)" and "Tests 1570 passed (1570)", with
  `tests/chapter56-numbers.test.ts` among them. `npm run build` prints "Result (344 files): 0 errors, 0 warnings"
  and "58 page(s) built". The one hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which
  this task does not touch.
- [x] `npm run screenshots -- 56-measuring-skill` and `npm run screenshots -- 16-time-series-tests-and-grs` pass in
  both themes at desktop and phone size, and I inspected the images. Evidence: each prints four ✓ lines (dark and
  light, desktop and phone). I cut the full-page images into tiles and read every tile with a widget, the display
  math and the quizzes, for chapter 56 in both themes at both sizes, and chapter 16's two widgets. Inspection found
  two faults, now fixed: clamped monthly dots formed rows at the edges of the two-funds panel, and at phone width the
  alpha panel's axis title overlapped the "gross" label. Chapter 16's `AlphaBars` shows the same two models, the same
  four sample starts and the same caption as before.
- [x] `npm run clickthrough -- 56-measuring-skill` and `npm run clickthrough -- 16-time-series-tests-and-grs` pass and
  report every widget of each chapter. Evidence: chapter 56 reports three widgets. Both copies of "Value added:
  dollars, not returns" take 16 actions at 1280px and 16 at 360px, over View (both options), the size slider, "New
  seed (two funds)", the horizon select (all 8 horizons) and Sort on (both options). "Twenty-five alphas and one joint
  test" takes 7 actions at each width: the four models and the three starts from 1963-07. Chapter 16 reports its three
  widgets, each with 6 actions at each width, as before. A separate Playwright check read the readouts after each
  control at both widths, with no console errors. On seed 1 they show +1.08% and +0.08% a year, \$0.902M and \$0.045M
  a month, and \$4.509M at \$5,000M. Seed 3 shows −0.23%. The persistence view shows \$0.120M and 63.1% at 3 years and
  \$0.095M and 58.2% at 10 years. Carhart gives GRS 3.22 and 0.96%, and FF5 gives 3.23 and 1.05%. With FF5 offered,
  the start options are 1963-07, 1990-01 and 2015-01.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints Hook (line 23),
  Intuition (40), Formalisation (66), Playground (260), Check yourself (276) and Recap & next up (302).
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify `git diff … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`. Colours are `var(--c-error)` for alphas
  (filled bars for gross, outlined for net, with labels), `var(--text)` for value added (solid for the large fund,
  dashed for the small one) and `var(--c-factor)` for the model control.
- [x] `ValueAdded` and the prose numbers use seeded panels from `src/lib/math/rng.ts` through `skill.ts`; `AlphaBars`
  uses the committed French series through `useSeriesData`, and chapter 16's two `AlphaBars` copies are unchanged.
  Evidence: `skillSample.ts` draws the two funds with `normalRng` and computes every measure with `valueAdded`,
  `skillEstimate`, `grossAlpha` and `netAlpha`. The panel is `simulateFundPanel(1, bgParams({ periodsPerYear: 12 }))`,
  measured with `panelValueAdded`, `averageSkill` and `persistenceSort`. `AlphaBars` loads its series with one
  `useSeriesData` call and builds every model with `modelPanel`. `git diff origin/main --stat --
  src/content/chapters/16-time-series-tests-and-grs.mdx` is empty, so its two copies (`<AlphaBars client:visible />`
  and `initialStart="2015-01-01"`) still get the default models.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,945 words from
  `awk 'NR>8' src/content/chapters/56-measuring-skill.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Chapter 56 is `src/content/chapters/56-measuring-skill.mdx`, with `part: 15`, `chapter: 56`,
`difficulty: 2` and `prerequisites: [16, 55]`. It covers these steps in order:

- why net alpha measures what investors get, and gross alpha a return rather than a value;
- value added $V_{i,t} = q_{i,t-1}(R^g_{i,t} - R^B_{i,t})$, split into fees plus investors' share in three lines;
- skill $S_i = \mathbb{E}[V_{i,t}]$ and its estimate, and the ex-ante and ex-post averages
  $\bar S_{\mathrm{ew}}$ and $\bar S_{\mathrm{tw}}$;
- the tradable benchmark of index funds that start on different dates, with the orthogonal basis in a `<details>`;
- the factor-model benchmark and Berk & van Binsbergen's Table 2;
- the skill ratio and the persistence sort;
- why value added persists and net alpha does not, derived from $\mathbb{E}_t[\varepsilon^n_{i,t+1}] = 0$.

The numbers come from the seeded Berk–Green panel. The paper's Tables 3, 4 and 5 sit beside them, named as theirs.

New files and changes:

- `src/components/plots/ValueAdded.tsx` is the new widget, with two views chosen by `Segmented`.
- `src/components/plots/skillSample.ts` holds its helpers, as `berkGreenSample.ts` does for chapter 55.
- `AlphaBars.tsx` takes an optional `models` prop.
- `tests/chapter56-numbers.test.ts` recomputes every number of ours.

**How.**

- *Two funds.* The two funds run one seeded strategy, so they earn the same returns and so the same gross and net
  alpha. The benchmark is the style guide's default market. The gross alpha equals the 1% fee, so expected net alpha
  is zero, as in Berk & Green. The small fund holds \$50 million. A slider sets the large fund from \$100 million to
  \$5,000 million. The plot shows the large fund's monthly value added as thin bars and each fund's running mean of
  value added as a line. Below, gross and net alpha stand side by side for each fund. The readout gives each fund's
  net alpha, gross alpha and value added, one row each, in short lines.
- *Persistence.* This view sorts the 2,000-fund panel into deciles on the skill ratio, or on net alpha with "Sort
  on". It plots out-of-sample value added (or net alpha, % a year) with ±2 standard-error bars, for horizons of 3 to
  10 years. The readout names the horizon, the top decile's value, its standard error, the share of months in which
  the top decile beats the bottom one, and the number of sort dates.
- *Speed.* A sort takes 0.5–1.5 s. The widget builds the panel and each (horizon, sort) result once, after a 30 ms
  timeout, and caches it. A newer choice cancels a pending one. Meanwhile the plot and the readout say "Sorting 2,000
  funds…", so the readout is never empty.
- *Controls.* Every control stays mounted and enabled in both views (issue #166). The size slider and the seed button
  say "(two funds)", and the horizon select says "(persistence)". They are ordered so that the click-through visits
  the two-funds controls before it switches the sort.
- *`AlphaBars`.* The new `models` prop defaults to `['capm', 'ff3']`. The widget loads ff3 and ff25, plus ff5 and mom
  when Carhart or FF5 is offered, through one `useSeriesData` call. `factorTest` now builds its panel with
  `modelPanel`, which calls `factorPanel` itself for CAPM and FF3, so chapters 16 and 18 get the same numbers. The
  start options drop dates before a model's first month (`MODEL_FIRST_MONTH`: Mom from 1927-01, FF5 from 1963-07). So
  chapter 56 offers 1963-07, 1990-01 and 2015-01, and chapter 16 keeps all four. The bars tween along the list of
  offered models. With two models that is chapter 16's old interpolation. The tween position is clamped against
  issue #120. The caption names the datasets and regressions of the offered models. For the default models it
  produces chapter 16's old caption word for word.
- *Paper.* I read the working paper (NBER 18184) in `source/papers/BerkVanBinsbergen2015.pdf` and cited the 2015 *JFE*
  article by working-paper pdf pages. These are pp. 3, 5–7, 10–13, 16–19 and 21–25, and Appendix A on pp. 33–35.

**Deviations.**

- The chapter also cites Table 6 (pdf p. 23) for the paper's fund sizes and Table 7 (pdf p. 25) for out-of-sample
  net alpha, both as theirs. They explain why our levels are smaller and why net alpha does not persist.
- The two funds share one residual path. That makes "same alpha" exact, so only size differs. Their sizes stay fixed,
  and their alpha does not fall with size. The `TWO_FUNDS` comment and the caption say so.
- Shared code beyond the `AlphaBars` prop:
  - `factorTestSample.ts` gains `MODEL_LABELS` and `MODEL_FIRST_MONTH`, and `factorTest` accepts the four models.
  - `MODELS` stays the CAPM and FF3 list that `GRSGeometry` uses.
  - Without these changes `AlphaBars` could not offer Carhart or FF5.
- No new symbols. Every symbol of the chapter is in §3's Part XV and Part V tables, so `docs/STYLE_GUIDE.md` is not
  changed.

**Curriculum symbols written in §3's symbols.**

- $R^G_{it}$ is written $R^g_{i,t}$ (§3's Part XV row notes that the curriculum writes $R^G$).
- $V_{it}$ is written $V_{i,t}$, and $q_{i,t-1}$ is unchanged.
- The paper's $\varepsilon_{it}$ is written $\varepsilon^n_{i,t}$.
- $\bar S$ and $\bar S_W$ are written $\bar S_{\mathrm{ew}}$ and $\bar S_{\mathrm{tw}}$.
- $\mathit{SKR}^\tau_i$ is written $\mathit{SKR}_{i,t}$.
- The paper's $m$ is written $T^{\mathrm{drop}}$.
- The paper's $R^j_t$ and $\beta^j_i$ are written $R^{\mathrm{idx}}_{j,t}$ and $\beta_{i,j}$.
- The momentum factor is $\text{WML}_t$ in formulas (§3, Part V). The prose says the paper calls it UMD.

**Mismatches with `docs/CURRICULUM.md` (not edited).**

- The chapter 56 entry writes $R^G_{it}$ and $V_{it}$; §3 writes $R^g_{i,t}$ and $V_{i,t}$.
- The entry's widget line says "`AlphaBars` preset with CAPM, FF3, FF5 and momentum benchmarks". Following the spec,
  the preset offers Carhart (FF3 plus momentum) as the momentum model.
- The entry's Data line leaves out `ff25-size-bm-monthly`, which the preset uses.

**Verified revision.** `df5e10d` (the chapter, widgets and test), rebased on `origin/main` at `e6edc0a`. This file
came in the next commit.

**Where jobs ran.** Everything ran on the MacBook: `npm ci`, `npm test` (about 95 s; Vitest uses its worker threads
as in every task of this goal), `npm run build`, the screenshots, the click-throughs, the Playwright readout check
and short library probes, each in seconds to a few minutes. Nothing reads CRSP, option or tick data. Nothing went to
the cluster or the CEMFI PC.

**Proposed follow-ups.** None blocking.

## Numbers in the prose

Every number of ours is recomputed in `tests/chapter56-numbers.test.ts`. The test names below are its `test` titles.

| Number in the prose | What it is | Test |
|---|---|---|
| \$50 million, \$1,000 million, 1% fee, 1% gross alpha, twenty times, 10 years | two-funds setup (`TWO_FUNDS`), seed 1 | intuition: the two funds on seed 1 |
| +1.08% and +0.08% a year | gross and net alpha of both funds, seed 1 | intuition: the two funds on seed 1 |
| \$0.902 million and \$0.045 million a month | $\hat S_i$ of the large and small fund | intuition: the two funds on seed 1 |
| \$4.509 million a month at \$5,000 million | large fund's $\hat S_i$, alphas unchanged | intuition: the two funds on seed 1 |
| \$0.976 million, larger than the estimate | standard error of the large fund's $\hat S_i$ | intuition: the two funds on seed 1 |
| −0.23% a year on seed 3, negative value added | gross alpha and $\hat S_i$ of both funds | playground: seed 3 |
| 2,000 funds, 35 years, 1,952 funds | seeded panel and funds with 12 months | formalisation: ex-ante and ex-post averages |
| 0.0087 (0.0031, $t = 2.83$), about \$8,700 | $\bar S_{\mathrm{ew}}$ | formalisation: ex-ante and ex-post averages |
| 0.0571 (0.0025) | $\bar S_{\mathrm{tw}}$ | formalisation: ex-ante and ex-post averages |
| 0.0550 | time-weighted fee income | formalisation: ex-ante and ex-post averages |
| 47.3% | share of funds with $\hat S_i < 0$ | formalisation: ex-ante and ex-post averages |
| −0.233% a month ($t = -15.9$), +0.003% ($t = 0.68$) | equal- and time-weighted net alpha | formalisation: ex-ante and ex-post averages |
| 1963-07 to 2026-08, 758 months | AlphaBars sample | formalisation: the AlphaBars preset |
| 2.36%, 1.04%, 0.96%, 1.05% a year | average absolute alpha, CAPM, FF3, Carhart, FF5 | formalisation: the AlphaBars preset |
| $7.4 \times 10^{-11}$, $8.3 \times 10^{-9}$, $2.8 \times 10^{-7}$, $2.6 \times 10^{-7}$ | GRS p-values, all rejected | formalisation: the AlphaBars preset |
| −5.58% a year | FF3 alpha of small growth | formalisation: the AlphaBars preset |
| \$0.120 (0.016), \$0.121 (0.012), \$0.095 million (0.012) | top decile on the skill ratio at 3, 5, 10 years | formalisation: persistence |
| 63.1%, 65.1%, 58.2% | months the top decile beats the bottom | formalisation: persistence |
| −0.76, −0.28, −0.29 standard errors | net-alpha sort, top minus bottom | formalisation: persistence |
| 3 to 10 years; top highest and every decile positive at each; net alpha "about half" (between 45% and 55%) | all eight horizons | playground: at every horizon |
| \$0.121 million over 5 years (recap) | as above | formalisation: persistence |

The sort's settings are the paper's procedure (pdf p. 19), stated with its page: two years of history, ten deciles and
$T^{\mathrm{drop}} = 18$. They are the defaults of `persistenceSort`.

Numbers that are Berk & van Binsbergen's, named as theirs, with working-paper pdf pages:

- Hook: about \$140,000 a month, almost 6,000 funds (Table 3, p. 18; p. 16).
- Intuition: 1% on \$10 billion against 10% on \$1 million (p. 3).
- Table 1 dates: the S&P 500 fund in 1976 and three funds in 1998 (p. 12).
- Table 2 (p. 13): alphas of 2, 22, 35 and 70 bp a month, with $t$ = 0.83, 2.80, 3.37 and 3.38.
- Table 3 (p. 18): 0.14 (0.03, $t = 4.57$), 0.27 (0.05), 57.01% below zero and 5,974 funds.
- Table 6 (p. 23): deciles hold \$234 million to \$760 million.
- Table 4 (p. 21): 1.19, 2.32 and 2.38; top beats bottom in 56.32%, 55.81% and 54.69% of months.
- Table 5 (p. 22): 2.74 bp ($t = 0.73$) and −0.95 bp ($t = -0.31$).
- Table 7 (p. 25): within 3 bp of zero.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition shows the two funds before any formula: "By any return measure the two managers are identical. But the larger one earns that rate on twenty times as many dollars." |
| Data before theory, where we can | Fund data cannot be shown, and the Hook says why: "Mutual fund returns and sizes come from the CRSP Mutual Fund Database, which is licensed, and this site does not have it." The `AlphaBars` preset uses the real French data. |
| One idea per section | Each `###` of the Formalisation has one step: three returns and two alphas, value added, ex ante and ex post, the benchmark, the persistence test, why value added persists. |
| Start with a question the reader has | "If competition hides skill in net returns, how do you see it at all?" |
| Write to one reader, as "you" | "To know how much each manager produces, you count dollars." Terms are explained where they first appear: "The **net alpha** $\alpha^n_i$ is what investors earn over their next best choice." |
| Give the honest version | "Notice how noisy the bars are. After 10 years the large fund's value added has a standard error of \$0.976 million, larger than the estimate itself. One fund over one decade cannot prove skill." |
| Say what the evidence can and cannot show | "For the same reason 47.3% of the funds have $\hat S_i < 0$, although every manager's expected value added is positive: here a negative estimate is only bad luck." Each estimate carries its standard error and the panel's seed and size. |
| Don't skip steps in derivations | Value added is split into fees and investors' share line by line, by substituting $R^g_{i,t} = R^B_{i,t} + \varepsilon^n_{i,t} + f_{i,t}$. The forecast $\mathbb{E}_t[V_{i,t+1}] = q_{i,t}f$ is derived in two lines. The orthogonal basis is written out in a `<details>`. |
| Graduate rigour comes in gradually | Part XV is ●●. The chapter uses averages, one projection (linked to Chapter 3) and one conditional expectation, each read in words: "Size follows investors' belief about skill, and that belief moves slowly." |
| Papers in our own words | "Berk & van Binsbergen make two objections (pdf p. 10)." Every fact from the paper names its pdf page. No text, figure or table is copied. The persistence view recomputes the idea of their Figure 2 on our own panel. |
