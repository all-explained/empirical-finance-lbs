# TASK-175 outcome: Chapter 47, entropy bounds

## Acceptance

Verified revision: `bd66213`, the branch with `origin/main` `be2bd88` merged in (main changed only goal files since
`b6adbcb`). I ran every Verify command again on it, with the same results as below. The outcome commits add only this
file. Every check ran on the MacBook: the chapter reads only the committed `ff3-monthly`,
`ff25-size-bm-monthly` and `gsw-svensson-parameters` files in `src/data/series/`, and each check took seconds to
minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 103 passed (103)`, `Tests 1220 passed (1220)`, including
  `tests/notation.test.ts` and the new `tests/chapter47-numbers.test.ts` (7 tests). `npm run build` exit 0,
  `0 errors`, `0 warnings`, `1 hint`, `48 page(s) built`. The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots -- 47-entropy-bounds`, `-- 08-euler-equation-and-sdf` and
  `-- 35-equity-premium-and-risk-free-rate-puzzles` pass in both themes at desktop and phone size, and I inspected
  the images.
  Evidence: each exits 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone` (no console
  error, KaTeX error or horizontal overflow). I read the chapter 47 phone page in crops from top to bottom and the
  desktop widgets in both themes. The first pass showed three phone defects, now fixed: the unconditional-entropy
  equation was cut off at the right edge (it now breaks into one more line), and two sentences left a lone "." and
  ", so" at the start of a line after inline math (both reworded). Every other display equation fits 375px, and no
  readout line wraps at 360px. The `HJBound` widgets of chapters 8 (default view) and 35 (`power-utility`) look as
  before.
- [x] `npm run clickthrough` passes for `47-entropy-bounds`, `08-euler-equation-and-sdf` and
  `35-equity-premium-and-risk-free-rate-puzzles` and reports every widget of each chapter.
  Evidence: each exits 0. Chapter 47: "HOW MUCH ENTROPY MUST THE SDF HAVE?" (9 actions at 1280px and 360px: the slider,
  "Risky asset", "Sample" and "SDF" options) and "THE SAME SDF AGAINST THE HANSEN–JAGANNATHAN BOUND" (7 actions).
  Chapter 8: "PRICE = E[M × PAYOFF]" (18) and "THE HANSEN–JAGANNATHAN BOUND" (7). Chapter 35: "POWER UTILITY AGAINST
  THE HANSEN–JAGANNATHAN BOUND" (6) and "THE PUZZLE CALCULATOR" (9).
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` gives lines 23 Hook, 38 Intuition, 74 Formalisation, 303 Playground,
  319 Check yourself, 345 Recap & next up.
- [x] No hex colour in the chapter or its widgets.
  Evidence: the Verify `grep` prints `no hex colours`. Colours are `var(--c-data)`, `var(--c-sdf)` and
  `var(--text-muted)`.
- [x] `EntropyBound`, the `lognormal` preset of `HJBound` and the prose numbers use the committed data through
  `entropySample.ts`; the other `HJBound` views are unchanged.
  Evidence: both widgets call `useEntropyViews()`, which wraps one `useSeriesData` call and caches the result of
  `entropyViews` per page; the numbers test calls the same `entropyViews` on the committed JSON. No other loading
  code exists. `git diff origin/main -- src/components/plots/HJBound.tsx` adds imports, the `'lognormal'` branch of
  the dispatcher and the new `LognormalView`; `SimulatedView` and `PowerUtilityView` are untouched, and the chapter 8
  and 35 screenshots and click-throughs pass.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,982 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/47-entropy-bounds.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition shows both widgets ("The first widget draws the entropy of a model SDF against the standard deviation of its log … The solid line is the bound from the data") before the Formalisation derives $L(M) = \tfrac12\sigma^2(m)$ and the bound. |
| Data before theory | The Hook opens on our data: "From July 1926 to August 2026, the US stock market beat one-month Treasury bills by 0.55% a month in logs, on average (standard error 0.16%)." |
| One idea per section | Each `###` carries one step: "Entropy is a sum of cumulants", "The entropy bound, step by step", "Why neither bound contains the other", "The bound on our data", "Permanent and transitory parts", "The permanent part on our data". |
| A question the reader has | "If the best equity portfolios earn about 1% a month over bills, how much must marginal utility move from one month to the next? And how much of that movement must be permanent, never undone later?" |
| Write to "you", short sentences, link back | "Move both sliders to 0.11." and "You need about 0.175 (ratio 0.176) before the Hansen–Jagannathan bound is met." The prose links Chapters 8, 15, 35, 39, 40 and 46. |
| The honest version | "Their table prints 0.0051: the jump term plus their column 1's normal term, 0.0023, which uses the total standard deviation of consumption growth, 0.0135. We report 0.0040." |
| What the evidence can and cannot show | "It bounds entropy from below. It does not identify the SDF: many SDFs, with very different shapes, clear the same bound." and "The largest of 26 sample means is biased up … Its standard error is that of one portfolio and ignores the search." |
| No skipped steps | The entropy bound in five numbered steps (Jensen, the bill price, the definition of entropy, the subtraction, the unconditional mean); the jump formula in five steps inside `<details>`; the Alvarez–Jermann bound in five steps. |
| Graduate rigour, with a plain reading | After eq. (7): "Read the bound in words. The numerator is the equity premium minus the long bond's term premium. If long bonds earn little over bills while stocks earn a lot, the bound is close to 1." |
| Papers in our own words | "Alvarez & Jermann (2005, Proposition 1, p. 1983) split the level of marginal utility into a martingale, the permanent part, and a transitory part". Their Table I numbers appear only in rows marked **AJ**, "their numbers"; no text, figure or table is copied. |

## Numbers in the prose

Every number from our data is recomputed in `tests/chapter47-numbers.test.ts` (7 tests, all pass) through
`entropyViews` of `entropySample.ts` on the committed series files, and every model number through `entropy.ts`
(`lognormalEntropy`, `jumpEntropy`, `lognormalMaxSharpe`) and the hook's `sdfEntropy`.

| Number in the prose | Where | Test |
|---|---|---|
| 1926-07 to 2026-08, 1,202 months; market 0.55% (s.e. 0.16%); ME1-BM5 0.97% (0.26%) | Hook | `hook: the market and ME1-BM5 over every month` |
| Opening view $\sigma = 0.10$: entropy 0.0050 vs bound 0.0055; at 0.11: entropy 0.0060, ratio 0.110 vs Sharpe 0.131 | Intuition (Try this) | `intuition: the opening view of both widgets and the first try-this` |
| Jump model: $\gamma = 5$, $\pi_{\mathrm{J}} = 0.01/12$, $\mu_{\mathrm{J}} = -0.3$, $\sigma_{\mathrm{J}} = 0.15$; jump term 0.0029 (more than half of 0.0055), normal term 0.0011 at $\sigma_{\mathrm{N}} = 0.0094$, total 0.0040; column 1's 0.0023 at 0.0135, sum 0.0051 | Formalisation | `formalisation: the jump model of Backus, Chernov & Zin, Table 4` |
| Table: 1,202 months, 6 lags, market 0.0055 (0.0016), ME1-BM5 0.0097 (0.0026); 1985-11 to 2026-08, 490 months, 5 lags, 0.0067 (0.0020), ME1-BM5 0.0088 (0.0031); 1% is 2.8 s.e. above the market mean | Formalisation | `formalisation: the bound on our data` |
| 25 and 29 years; 1985-12 to 2026-08, 466 months, 23 month pairs lost; yields 0.74 (0.08) and 0.74 (0.08); holding returns 0.42 (0.35) and 0.39 (0.40); P(numerator < 0) 0.5% with yields, 0.16 with holding returns at 25 years; term premium 0.40% (holding) vs 0.18% (yields) a month | Formalisation | `formalisation: the permanent part against Alvarez & Jermann` |
| 1985–2026: bound 0.0067, Sharpe 0.173; at 0.12 entropy 0.0072, ratio 0.120; about 0.175 needed (ratio 0.176); "Largest mean" 1926–2026: 0.0097 needs 0.14 (0.0098), Sharpe 0.148 needs 0.15 (0.151); with jumps at 0.10: 0.0050 → 0.0079; at 0.12: 0.0101 passes | Playground (both Try this) | `playground: the try-this prompts` |
| Quiz 1: $0.12^2 = 0.0144$, entropy 0.0072 | Check yourself | `check yourself: the lognormal entropy at 0.12` |
| Recap: 0.0055, 0.0097, 0.74 | Recap | the hook, bound and permanent-part tests above |

The papers' numbers are marked as theirs. Backus, Chernov & Zin's 1% benchmark (pdf p. 4) and Table 4, columns 1–2
(pdf p. 47: $v^{1/2}$ 0.0135 and 0.0094, $\theta = -0.3$, $\delta = 0.15$, entropy 0.0023 and 0.0051). Alvarez &
Jermann's Table I (p. 1989): Panel D 0.7673 (0.0717) and 0.7755 (0.0795), Panel B 1.1164 (0.5186) and 1.2899 (0.7417),
with their sample 1946:12–1999:12 and 36 Newey–West lags (p. 1992). The other numbers are settings: the slider
values, 25 and 29 years, 26 portfolios, 36 lags.

## Summary

**What.** `src/content/chapters/47-entropy-bounds.mdx` (six template sections, 2,982 words, three `Quiz` questions);
the widget `src/components/plots/EntropyBound.tsx`; the `lognormal` preset of `src/components/plots/HJBound.tsx`; the
loading hook `src/components/plots/entropySample.ts` (`useEntropyViews` on `useSeriesData`, plus `entropyViews`, which
the numbers test shares, and the shared slider range, jump parameters and `sdfEntropy`);
`tests/chapter47-numbers.test.ts`; and two rows in the Part XIII table of `docs/STYLE_GUIDE.md` §3.

**How.**
- The Formalisation derives $L(M) = \tfrac12\sigma^2(m)$ for a normal log SDF, writes entropy as the sum of the
  cumulants from the second on, and works out the jump term under power utility step by step. It derives the
  entropy bound from Jensen's inequality and the pricing equation in five steps, shows that $1/M$ attains it while a
  return linear in $M$ attains the Hansen–Jagannathan bound, and compares the cumulant weights of the two bounds. It
  sets the bound on our data against the 1% benchmark, with three cautions (the maximum of 26 means, its standard
  error, the convenience yield of Chapter 46). It splits $M = M^{\mathrm{P}}M^{\mathrm{T}}$, derives Alvarez &
  Jermann's bound in five steps and sets our 25- and 29-year ratios next to their Table I, Panels D and B.
- `EntropyBound` draws the entropy curve (dashed) and the model's dot against the bound (solid horizontal line with a
  shaded admissible region and a text label), so colour is not the only cue between model and data. The readout
  restates the legend in words. Controls: `Slider` for $\sigma$, `Segmented` for the risky asset, the sample and the
  SDF shape. With jumps, a thin dashed curve keeps the no-jump case for comparison. Neither widget animates, so the
  issue #120 guard is not needed.
- `HJBound preset="lognormal"` draws $\sqrt{e^{\sigma^2} - 1}$ against the Sharpe ratio of the same asset and sample,
  with the same slider range, so the two widgets read side by side.
- Readings, opened this session with `pdftotext`: Backus, Chernov & Zin, working paper of 11 July 2011, cited as the
  2014 *Journal of Finance* article with pdf pages (benchmark p. 4; eqs. 3 and 4 and the derivation p. 6; cumulants
  under power utility p. 22; Appendix A.2, the two bounds and the returns that attain them, pp. 27–28; Table 4
  p. 47). Alvarez & Jermann (2005) with journal pages (Proposition 1 p. 1983; Proposition 2, eq. 5, p. 1984;
  Proposition 5 p. 1988; eq. 7 and Table I p. 1989; sample and lags p. 1992).

**Data.** The chapter uses `gsw-svensson-parameters`, not `gsw-zero-coupon` of the curriculum's data line, because
the library's `permanentBound` (TASK-172) builds the 25- and 29-year zero-coupon prices and their one-month holding
returns from the six Svensson parameters, which give a yield at any maturity, including the 299- and 347-month bonds
a month later that a holding return needs. Both series come from the same Federal Reserve file with the same dates
(`docs/DATA.md`). The chapter also uses `ff25-size-bm-monthly`, as the spec asks, for the portfolio with the largest
mean.

**Notation.** Replacements of the curriculum's Key math by the symbols of §3:
- $\mathbb{E}_t[\log R_{t+1}] - \log R^f_t$ (gross returns) becomes $\mathbb{E}_t[r_{t+1}] - r^f_t$, with
  $r = \log(1 + R)$ and $R$ a net return.
- $M^P_{t+1}$, $M^T_{t+1}$ become $M^{\mathrm{P}}_{t+1}$, $M^{\mathrm{T}}_{t+1}$ (upright labels).
- $M^T_{t+1} = 1/R^{(\infty)}_{t+1}$ (gross) becomes $M^{\mathrm{T}}_{t+1} = 1/(1 + R^{(\infty)}_{t+1})$ (net).
- $L(M^P) \ge \mathbb{E}[\log R_{t+1} - \log R^{(\infty)}_{t+1}]$ becomes
  $L(M^{\mathrm{P}}) \ge \mathbb{E}[r_{t+1} - r^{(\infty)}_{t+1}]$.

Two rows that §3 lacked are added to the Part XIII table, each with the clash it avoids: $k(s)$, the
cumulant-generating function (its argument is never a state $s$ or a share), and $\Delta c^{\mathrm{J}}_{t+1}$, the
jump part of consumption growth (not $z$, an instrument or characteristic). The rows for $M^{\mathrm{P}}$,
$M^{\mathrm{T}}$, $R^{(\infty)}$, $\kappa_j$, $\sigma_{\mathrm{N}}$ and the jump parameters came from TASK-172. The
rebase onto TASK-173 kept every row; the Chapter 47 rows stay ahead of the Chapter 48 rows.

**Deviations and mismatches with `docs/CURRICULUM.md`** (not edited, as the spec says):
- The Data line names `gsw-zero-coupon`; the chapter uses `gsw-svensson-parameters` (see Data) and
  `ff25-size-bm-monthly`.
- The Key math uses gross returns and plain $P$, $T$ labels; the chapter follows §3 (see Notation).
- The Widgets line says `HJBound` "side by side". The two widgets stand one after the other, with the same slider
  range and sample controls, because two plots side by side do not fit a 360px phone.

**Links.** Chapters 8, 15, 35, 39, 40 and 46 (merged) are linked. Chapter 48, "Horizon dependence", is named by title
only in "Recap & next up".

**Follow-ups.** None from this task. The `news.ts` hint stays with #88.
