# TASK-207 outcome: covered interest parity, the cross-currency basis, the round trip net of balance-sheet costs, and a seeded quarter-end panel

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/cip.test.ts` has 19 tests. They cover all 12 exported functions:
  `forwardPremium`, `cipForward`, `syntheticDollarRate`, `basis`, `roundTrip`, `balanceSheetCost`,
  `netArbitrageProfit`, `contractDates`, `crossesQuarterEnd`, `simulateBasisPanel`, `quarterEndRegression` and
  `termSpreadRegression`. Each test states its reference: hand-worked values of eqs. (1)–(4) on the default quotes; a
  zero basis at `cipForward` to 1e-14; the round trip's cash flows against closed forms; the 30 basis points of
  pdf p. 27; three rows of Table 5 (pdf p. 67); hand-checked dates around three quarter ends; the dummy-variable panel
  regression to 1e-9; the planted coefficients within three standard errors; and the size of the pre-2007 test over
  200 seeds. `npm ci` then `npm test` after merging `origin/main` (`5d9ba31`): 129 files and 1,689 tests passed,
  `tests/notation.test.ts` included. The CIP
  test file runs in about 6 s, and the 200-seed check in about 5 s.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0, and `astro check` prints
  "Result (356 files): 0 errors, 0 warnings" after the merge.
- [x] The outcome sets the seeded quarter-end estimates beside Du, Tepper & Verdelhan's results (pdf pp. 34–35),
  marked as theirs, and lists every planted value of the panel. Evidence: the sections "Quarter-end estimates beside
  the paper's" and "Planted values" below.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVI table has rows for the new symbols, and the outcome lists each with the clash
  it avoids. Evidence: a new table "Part XVI: intermediaries and frictions (Chapters 58–60)" after the Part XV table,
  with 12 rows for Chapter 60. TASK-204, TASK-205 and TASK-206 added Chapter 58 and 59 rows to the same table on
  `main`; merging `origin/main` (`5d9ba31`) made one table, with the three introductions in chapter order, the Chapter
  58 and 59 rows, then the Chapter 60 rows. No symbol has two rows, so no row was dropped. Four notes were updated so
  each row names the others' symbols: the basis $x_{t,t+n}$ row names Chapter 59's position $x_t$; the $S_t$ row
  says Chapter 59 writes Duffie's price $S_t$ as $P_t$; Chapter 59's $P_t$ row adds Chapter 60's spot rate to the
  readings of a dated $S_t$; the $\mathit{LR}$ and $\mathit{CR}$ rows name Chapter 58's $\mathit{Lev}_t$ and
  $\eta_t$. See "New symbols" below. A temporary test rendered all 470 formulas of the merged section with KaTeX and
  the site's macros (`throwOnError`), and none failed. That test is not committed.
- [x] `git status --short` shows only `src/lib/finance/cip.ts`, its test, `docs/STYLE_GUIDE.md` and this file.
  Evidence: before the code commits it printed `M docs/STYLE_GUIDE.md`, `M src/lib/finance/cip.test.ts` and
  `M src/lib/finance/cip.ts` (the two new files had been added to the index in the first commit). This file came in
  the last commit. After the commits it prints nothing. The merge of `origin/main` brings other tasks' files, which
  were already on `main`; this branch's own changes are still only these four files.

## Quarter-end estimates beside the paper's

**Ours**: `simulateBasisPanel(60)` (`DEFAULT_PANEL_SEED`) with `DEFAULT_PANEL_PARAMS`, then `quarterEndRegression`
and `termSpreadRegression`. Seven currencies, 4,359 trading days, 30,513 observations. Basis points. Standard errors
in parentheses, clustered by date. **Theirs**: Du, Tepper & Verdelhan's Table 6 (pdf p. 68) and Table 7 (pdf p. 69),
Libor, OIS and repo bases, 2000–2016, Newey–West standard errors with 90 lags. Their text (pdf p. 35) sums Table 6
up as 10 to 22 basis points more at quarter ends after 2007 for one-week contracts and another 30 to 40 after 2015,
and 4 to 5 and another 8 for one-month Libor and OIS contracts.

Eq. (16), one week, $\lvert x^{\mathrm{1w}}_{i,t}\rvert$:

| Term | Ours | Planted | Theirs: 1w Libor | Theirs: 1w OIS | Theirs: 1w repo |
|---|---|---|---|---|---|
| $\mathit{QendW}_t$ ($b^{\mathrm{Q}}$) | −0.09 (0.17) | 0 | 1.585 (0.963) | 2.446 (2.851) | 6.624 (2.675) |
| $\times\,\mathit{Post07}_t$ ($b^{\mathrm{Q}}_{07}$) | 15.37 (0.36) | 15 | 9.545 (1.297) | 11.23 (3.191) | 22.42 (3.864) |
| $\times\,\mathit{Post15}_t$ ($b^{\mathrm{Q}}_{15}$) | 34.85 (0.83) | 35 | 37.30 (2.257) | 31.35 (3.406) | 38.48 (7.014) |
| $\mathit{Post07}_t$ ($b_{07}$) | 23.76 (0.10) | not planted | 11.00 (1.036) | 18.33 (2.737) | 21.71 (2.301) |
| $\mathit{Post15}_t$ ($b_{15}$) | −0.70 (0.21) | not planted | 4.344 (1.602) | 4.838 (2.554) | −8.259 (4.000) |
| $R^2$ | 0.715 | | 0.168 | 0.101 | 0.112 |

Eq. (17), one month, $\lvert x^{\mathrm{1m}}_{i,t}\rvert$:

| Term | Ours | Planted | Theirs: 1m Libor | Theirs: 1m OIS | Theirs: 1m repo |
|---|---|---|---|---|---|
| $\mathit{QendM}_t$ ($b^{\mathrm{Q}}$) | −0.09 (0.10) | 0 | −0.523 (0.598) | −0.397 (1.407) | 0.331 (1.928) |
| $\times\,\mathit{Post07}_t$ ($b^{\mathrm{Q}}_{07}$) | 4.62 (0.20) | 4.5 | 4.748 (0.822) | 4.419 (1.748) | 13.01 (2.689) |
| $\times\,\mathit{Post15}_t$ ($b^{\mathrm{Q}}_{15}$) | 8.45 (0.44) | 8 | 7.561 (1.371) | 8.154 (2.493) | 1.792 (5.620) |
| $\mathit{Post07}_t$ ($b_{07}$) | 23.73 (0.11) | not planted | 12.64 (1.062) | 13.55 (2.057) | 22.00 (2.587) |
| $\mathit{Post15}_t$ ($b_{15}$) | −1.12 (0.24) | not planted | 6.228 (1.706) | 5.795 (2.828) | 3.026 (5.449) |
| $R^2$ | 0.701 | | 0.200 | 0.129 | 0.162 |

Eq. (18), term spread $\lvert x^{\mathrm{3m}}_{i,t}\rvert - \lvert x^{\mathrm{1m}}_{i,t}\rvert$:

| Term | Ours | Planted | Theirs: Libor, OIS and repo (the same in all three columns) |
|---|---|---|---|
| $\mathit{QendM}_t$ ($b^{\mathrm{Q}}$) | −0.09 (0.14) | 0 | 0.565 (0.414) |
| $\times\,\mathit{Post07}_t$ ($b^{\mathrm{Q}}_{07}$) | −4.36 (0.28) | −4.5 | −2.390 (0.567) |
| $\times\,\mathit{Post15}_t$ ($b^{\mathrm{Q}}_{15}$) | −8.12 (0.61) | −8 | −9.476 (0.934) |
| $\mathit{Post07}_t$ ($b_{07}$) | 0.04 (0.16) | not planted | 5.925 (0.553) |
| $\mathit{Post15}_t$ ($b_{15}$) | 0.76 (0.34) | not planted | −2.591 (0.890) |

Every planted quarter-end coefficient is recovered within three standard errors (tested); the largest miss is
1.04 standard errors. Our standard errors are about a quarter of theirs: our shocks are independent over time, so
2,000-odd crossing dates each carry fresh information, while real bases are persistent. Our $b_{07}$ is larger than
theirs because the seven currencies were picked for bases far from zero after 2007, and our $b_{15}$ is near zero
because Table 1's means for 2010–2016 are not split at 2015. Our $R^2$ is higher because the seeded noise is small
next to the regime means. Size: over seeds 1 to 200, $\lvert t(b^{\mathrm{Q}})\rvert > 1.96$ for one-week contracts
in 10 seeds, 5.0% (the test requires at most 9%).

## Planted values

All in basis points. `DEFAULT_PANEL_PARAMS` and `DEFAULT_PANEL_SEED` in `src/lib/finance/cip.ts`:

- Seed: 60. Dates: every Monday to Friday from 2000-01-03 to 2016-09-15 (the paper's sample end), 4,359 days.
- Regimes: 2000–2006, 2007–2009, 2010–2016, switching on 1 January 2007 and 2010. $\mathit{Post07}_t$ from
  2007-01-01 and $\mathit{Post15}_t$ from 2015-01-01 (Table 6 notes).
- Currency means in the three regimes, from Table 1, Panel A (pdf p. 63), three-month Libor bases, used for every
  tenor: CHF −0.4, −17.9, −26.7; DKK −1.0, −62.8, −60.5; EUR 1.8, −27.8, −31.7; GBP −6.7, −35.1, −10.9; JPY −3.7,
  −15.7, −25.5; NOK −4.1, −29.1, −28.1; SEK −3.8, −26.5, −23.3.
- Quarter-end jumps in $\lvert x\rvert$, added in the direction of the regime mean's sign: one week, 0 before 2007,
  15 from 2007 and another 35 from 2015; one month, 0 before 2007, 4.5 from 2007 and another 8 from 2015; three
  months, none (a three-month contract always crosses a quarter end). Within the paper's ranges of pdf p. 35.
- Noise: a daily shock common to all currencies with standard deviation 3, and each currency's own daily shock with
  standard deviation 6, independent across days and tenors.

## New symbols

All in the new Part XVI table of `docs/STYLE_GUIDE.md` §3, each with the paper's symbol:

| Symbol | Meaning | Clash it avoids |
|---|---|---|
| $n$ (Part XVI) | Horizon in years, a fraction for short contracts | Part XI's maturity $n$, a whole number of periods in a superscript in parentheses: here $n$ sits in the subscript $t,t+n$ |
| $y^{\mathrm{USD}}_{t,t+n}$, $y_{t,t+n}$ | Annually compounded rates a year in dollars and in foreign currency; $\log(1 + y_{t,t+n})$ is the log yield $y^{(n)}_t$ when $n$ is a whole number of years | §3's log yield $y^{(n)}_t$ (the two-date subscript marks the annually compounded rate) and $y_t$ of Chapters 14, 53 and 54. The paper's dollar-sign superscript becomes USD: §5 forbids `\$` inside math |
| $S_t$, $F_{t,t+n}$; $s_t$, $f_{t,t+n}$ | Spot and forward rates in foreign currency per dollar, and their logs | Part III's index forward price $F_t$, a factor $f_t$, the forward rate $f^{(n)}_t$, Chapter 37's $S_t$, $s_t$, Chapter 49's $S_t$ and Chapter 52's $s_t$ |
| $\mathit{FP}_{t,t+n}$ | Forward points $F - S$ | A product $F \cdot P$ (italic letters) |
| $\rho_{t,t+n}$ | Forward premium a year | The undated Campbell–Shiller $\rho$ |
| $y^{\mathrm{syn}}_{t,t+n}$ | Synthetic dollar rate | None: an upright label, as in $y^{\mathrm{Aaa}}_t$ |
| $x_{t,t+n}$; $x^{\mathrm{1w}}_{i,t}$, $x^{\mathrm{1m}}_{i,t}$, $x^{\mathrm{3m}}_{i,t}$ | Cross-currency basis, exact (eq. 3) and in logs (eq. 4); the panel's bases by tenor | The predictor $x_t$ (no `\Signal` colour). The row says the curriculum's $y^{\mathrm{USD}} - (y - \tfrac1n(f - s))$ is eq. (4) once $\rho = \tfrac1n(f - s)$ |
| $\mathit{LR}$, $\mathit{ROE}$ | Leverage ratio and required return on equity | Chapter 39's $\mathit{LR}(\gamma)$, which always carries its argument, and Chapter 58's broker-dealer leverage |
| $\mathrm{VaR}$, $\mathrm{SVaR}$; $\mathit{CR}$, $\mathit{RWC}$ | Inputs and result of the risk-weighted charge of Table 5 | Chapter 58's market capital ratio of primary dealers ($\mathit{CR}$ is a regulatory minimum) |
| $\mathit{QendW}_t$, $\mathit{QendM}_t$; $\mathit{Post07}_t$, $\mathit{Post15}_t$ | Quarter-end and regime indicators | None: the paper's symbols in italic letters |
| $a_i$; $b^{\mathrm{Q}}$, $b^{\mathrm{Q}}_{07}$, $b^{\mathrm{Q}}_{15}$; $b_{07}$, $b_{15}$ | Fixed effects and slopes of eqs. (16)–(18) | The paper's $\alpha_i$ (a pricing error here), $\beta_1$–$\beta_3$, $\gamma_1$, $\gamma_2$ (risk aversion here); named indices keep the $b$'s apart from Chapter 12's $b_k$; $a_i$ is not Chapters 17–18's first-pass intercept |
| $\mathit{ts}^{\mathrm{3m}-\mathrm{1m}}_{i,t}$ | Term spread of the basis, eq. (18) | The term premium $\mathit{tp}$ |

## Summary

**What.** `src/lib/finance/cip.ts` adds covered interest parity after Du, Tepper & Verdelhan (2018), with pdf pages
in every doc comment: the forward premium (eq. 2 and footnote 6), the CIP forward (eq. 1), the synthetic dollar rate,
the basis exactly (eq. 3) and in logs (eq. 4); the round trip of Figure 1 with its four legs' cash flows at dates 0
and $n$ for either sign of the basis, with bid and ask quotes and the bounds of footnote 4; the balance-sheet cost
from the leverage ratio (pdf p. 27) and the risk-weighted charge of Table 5 (pdf p. 29 and p. 67) and the net profit;
T + 2 settlement and quarter-end crossing (footnote 21); the seeded panel; eqs. (16)–(18). Constants for Chapter 60:
`DEFAULT_QUOTES` (spot 100, three-month forward 99.65, dollar rate 1%, foreign rate −0.1%: a basis of −30.66 basis
points), `TENOR_YEARS`, `DEFAULT_PANEL_PARAMS` and `DEFAULT_PANEL_SEED`. It reuses `ols` and `normalRng`.

**Values pinned for Chapter 60** (in the tests):

- Round trip of \$100 on `DEFAULT_QUOTES` over three months: borrow \$100 and repay \$100.2491; sell \$100 spot for
  10,000 units; invest them and receive 9,997.4991 units; buy dollars forward with them for \$100.3261. Net at date
  0: zero in both currencies. Profit at date $n$: \$0.077064. Annual profit per dollar: 31.09 basis points
  (synthetic rate 1.3109% minus the direct 1%).
- Net profit per dollar a year at a 10% return on equity: 31.09 basis points with no leverage ratio, 1.09 at a 3%
  leverage ratio (the bank just trades) and −18.91 at 5% (it does not).
- The regression estimates of seed 60 in the tables above.

**Deviations.**

1. The spec asks for the log basis within 1e-6 of the exact basis for rates under 5% at three months. That cannot
   hold: with continuously compounded rates in eq. (4), the log basis is exactly $\log(1 + x/(1 + y))$, so the gap is
   about $x\,y + x^2/2$, whatever the horizon. At $x = 100$ basis points and $y = 5\%$ it is 5.3e-4. The test checks
   the identity to 1e-14 and the largest gap on a grid of rates up to 5% and bases up to 100 basis points against
   that formula. The two forms agree to 1e-6 only when both $x$ and $y$ are near zero. The gap is zero when the basis
   is, so a zero basis is zero in both forms (tested at `cipForward`).
2. The dollar rate is $y^{\mathrm{USD}}_{t,t+n}$, not the paper's dollar-sign superscript: §5 forbids `\$` inside
   math in MDX. The spec names $y^\$_{t,t+n}$; Chapter 60 should use the USD form and say why once.
3. Standard errors are clustered by date, as the spec allows; the paper uses Newey–West with 90 lags. The code
   comment says why date clusters fit the seeded panel (shocks independent over time, common across currencies) and
   would understate real standard errors.
4. The panel has seven of Table 1's ten currencies. AUD, CAD and NZD have means near zero after 2007, where
   $\lvert x\rvert$ folds the noise. With all ten, the one-week $b^{\mathrm{Q}}_{07}$ came out 0.52 below its planted
   15 on average over seeds 1 to 30, about two of its standard errors (0.28), so the recovery test would be fragile.
   So the panel has no positive basis. Prediction 2's sign (the basis rises with the foreign rate minus the dollar
   rate, pdf p. 33) is not planted.
5. The regressions run on the cross-currency date means (Frisch–Waugh–Lovell): for a balanced panel with date-only
   regressors and date clusters this is exact, and a test checks it against the dummy-variable panel regression with
   date clusters to 1e-9. It makes each fit seven times smaller: the full panel fit made the 200-seed check time out
   at 30 s when the whole suite ran on a loaded machine.
6. `roundTrip`'s `annualProfit` is the exact, annually compounded version of eqs. (11)–(12): the rate earned minus
   the rate paid. The paper's eqs. (11)–(12) are its linear form with forward points; the test checks they agree
   within 2e-4 on spread quotes.
7. Table 5 rows from 2014 on come out 0.01 points from the paper's (4.43% against 4.44% in 2014, 4.89% against 4.88%
   in 2015), because the table's VaR inputs are rounded. The test uses the rows for 2000, 2008 and 2013, which match.
8. `contractDates` is exported beside `crossesQuarterEnd` so Chapter 60's trade-date `Select` can show the settlement
   and maturity dates. Business days ignore holidays (stated in a code comment), and month tenors roll by modified
   following without the FX end-of-month rule, which never moves a maturity across a quarter end.

**Where jobs ran.** Everything on the MacBook: `npm ci`, `npm test`, `npm run build` and the seeded panel, seconds
each. Nothing reads CRSP, option or tick data; nothing went to the cluster or the CEMFI PC.

**Verified revision.** The Verify commands passed on the PR head after the merge of `origin/main` (`5d9ba31`); the
library code is as of commit `1678aee`.

**Proposed follow-ups.**

- Chapter 60 (TASK-210) can explain the quarter-end spike with the paper's reporting rule (pdf p. 28: European banks
  report the leverage ratio at the quarter end since 2015): a contract that is on the books on that date carries the
  quarter's capital cost in a short time. A helper for that annualised cost is not in this library, because the
  paper gives no formula for it.
