---
id: TASK-207
title: 'Library: covered interest parity, the cross-currency basis, the arbitrage round trip net of balance-sheet costs, and a seeded quarter-end panel'
milestone: M-18
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-18. Chapter 60 measures deviations from covered interest parity, walks the reader through the arbitrage round trip and its cash flows, shows that a bank that must hold capital against its balance sheet needs a basis of about the leverage ratio times its required return on equity, and shows why the basis spikes for contracts that cross a quarter end. FX spot, forward and interbank rates are licensed (Bloomberg or Refinitiv) and not supplied, so the chapter uses a seeded panel, as its curriculum entry says. `bonds.ts` has yield arithmetic but nothing of currencies. Needs no data, so it starts at once.

## Scope


Add `src/lib/finance/cip.ts` and `src/lib/finance/cip.test.ts`. Read first: the entries of chapters 40, 59 and 60 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Bonds and the term structure table, the Part XVI table if a parallel library task has added it, and the Probability and statistics table), `src/lib/finance/bonds.ts`, `src/lib/stats/ols.ts` (cluster-robust standard errors) and `src/lib/math/rng.ts`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/DuTepperVerdelhan2018.pdf` (NBER working paper 23170, February 2017; cite the 2018 *Journal of Finance* article and name working-paper pdf pages; printed page = pdf page − 2) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments for anything you take from it: CIP, eq. (1), and the forward premium, eq. (2), with the quote convention (foreign currency per dollar), pdf p. 10; the basis, eqs. (3)–(4), and the round trip for a negative basis, Figure 1, pdf pp. 11–12; the bid–ask no-arbitrage bounds, footnote 4, pdf p. 11; forward points, footnote 6, the Libor basis, eq. (5), and its behaviour before, during and after 2007–2009, Table 1, pdf pp. 12–13; the arbitrage profit with bid and ask quotes, eqs. (11)–(12), pdf p. 21; the leverage-ratio arithmetic (3% of capital at a 10% return on equity needs a 30 basis point basis), pdf p. 27; the risk-weighted capital charge of Table 5 (VaR plus stressed VaR, times the capital ratio, times 12.5 and 3), pdf p. 29; Predictions 1 and 2, pdf pp. 32–33; the quarter-end regressions, eqs. (16)–(17), the T+2 settlement rule, footnote 21, and their results (10 to 22 basis points more at quarter ends after 2007 for one-week contracts and another 30 to 40 after 2015; 4 to 5 and another 8 for one-month contracts), pdf pp. 34–35; the term-spread tests, eq. (18), pdf pp. 35–37.

Functions. Rates are decimals a year with annual compounding over a horizon $n$ in years, as in eq. (1); the spot and forward rates are foreign currency per dollar. Say so in each doc comment.
- `forwardPremium(spot, forward, n)`: eq. (2) in logs and from forward points; `cipForward(spot, yUsd, yFx, n)`: the forward of eq. (1); `basis(...)`: eq. (3) exactly and eq. (4) in logs; `syntheticDollarRate(...)`.
- `roundTrip(notional, quotes, n)`: the four legs of Figure 1 (borrow dollars, sell them spot, invest the foreign currency, buy dollars forward) with each cash flow at dates 0 and $n$, and the profit, for either sign of the basis; with bid and ask quotes, eqs. (11)–(12) and the bounds of footnote 4.
- `balanceSheetCost(...)`: the basis a bank needs before it trades, from the leverage ratio and the required return on equity (pdf p. 27), and the risk-weighted charge of pdf p. 29; `netArbitrageProfit(...)`: the profit net of that cost, a quantity per dollar of notional a year.
- `crossesQuarterEnd(tradeDate, tenor)`: whether a contract traded on a date, settled T+2 and running one week, one month or three months spans a quarter end (footnote 21; use business days and state the holiday shortcut in a code comment).
- `simulateBasisPanel(seed, params)`: a seeded daily panel of one-week, one-month and three-month bases for several currencies from 2000 to 2016, with a currency mean in each regime (before 2007, 2007–2009, after 2010) of the sign and size Table 1 reports, and planted quarter-end jumps for contracts that cross a quarter end after 2007 and larger ones after 2015, of the size of the results above (name every planted value); `quarterEndRegression(panel, tenor)`: eq. (16) or (17) by `ols` with currency fixed effects and standard errors clustered by date (state the choice), and `termSpreadRegression(...)`: eq. (18).
Reuse `ols` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example that the panel ignores weekends' effect on accruals and that the planted effects are not estimates).

Notation. Add rows to the Part XVI table of §3 (create it after the Part XV table if no parallel library task has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the rates $y^\$_{t,t+n}$ and $y_{t,t+n}$ (§3's log yield $y^{(n)}_t$: say how the annually compounded rate relates to it), the basis $x_{t,t+n}$ (the predictor $x_t$), the forward premium $\rho_{t,t+n}$ (the Campbell–Shiller $\rho$), the spot and forward rates $S_t$, $F_{t,t+n}$ and their logs $s_t$, $f_{t,t+n}$ (the forward price $F_t$ of Part III, a factor $f_t$, Chapter 37's $s_t$), forward points, the horizon $n$ in years (Part XI's maturity $n$: say the unit), the leverage ratio and the required return on equity, and the quarter-end indicators. The curriculum writes the basis as $y^\$ - (y - \tfrac1n(f - s))$; eq. (4) is the same once $\rho = \tfrac1n(f - s)$: say so. Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `cipForward` makes `basis` zero to 1e-14; the log basis of eq. (4) is within 1e-6 of the exact basis of eq. (3) for rates under 5% and a three-month horizon; `roundTrip` has zero net cash flow at date 0, a date-$n$ profit equal to notional times $(1 + y + x)^n - (1 + y)^n$ in the right currency for a negative basis, and the mirror trade for a positive one; with bid and ask quotes the profit is never larger than at mid; `balanceSheetCost` gives 30 basis points at a 3% leverage ratio and a 10% return on equity (pdf p. 27); `crossesQuarterEnd` is right on hand-checked dates around three quarter ends; on `simulateBasisPanel`, `quarterEndRegression` recovers each planted coefficient within three standard errors and finds no quarter-end effect before 2007 at the 5% level more than about 5% of the time over 200 seeds. Pin the values the chapter will use: one round trip's cash flows on default quotes, the net profit at three balance-sheet costs, and the estimated coefficients on the default seed. Out of scope: chapters, widgets, real FX or interbank data, the international-imbalance model of pdf pp. 32–33 beyond Prediction 2's sign, and edits to files other than those named.

Where jobs run: unit tests on closed forms and a seeded panel, seconds, on the MacBook (keep the 200-seed check under 30 seconds). Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome sets the seeded quarter-end estimates beside Du, Tepper & Verdelhan's results (pdf pp. 34–35), marked as theirs, and lists every planted value of the panel.
- `docs/STYLE_GUIDE.md` §3 Part XVI table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/cip.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
