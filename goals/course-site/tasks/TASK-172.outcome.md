# TASK-172 outcome: SDF entropy, the entropy bound and the Alvarez–Jermann bound

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/entropy.test.ts` has 17 tests covering all 10 exported functions
  (`lognormalEntropy`, `lognormalMaxSharpe`, `lognormalSdfCurve`, `entropyFromCumulants`, `jumpEntropy`,
  `logRiskFree`, `logExcessReturns`, `entropyBoundEstimate`, `longBondReturns`, `permanentBound`). Each test states
  its reference value. `npm test`: 98 files, 1156 tests passed, `tests/notation.test.ts` included (4 passed).
- [x] `npm run build` passes. Evidence: `astro check` reports 0 errors and 0 warnings; 45 pages built.
- [x] The outcome sets our ratio bound next to Alvarez & Jermann's Table I and says why they may differ.
  Evidence: the section "Permanent-component bound against Alvarez & Jermann's Table I" below.
- [x] The outcome states the market's mean log excess return on both presets and the largest portfolio mean,
  against Backus, Chernov & Zin's 1% a month. Evidence: the section "Entropy bound from the data" below.
- [x] `docs/STYLE_GUIDE.md` §3 has the new Part XIII table, with a row for each new symbol. Evidence: the table
  "Part XIII: entropy, horizons and dividend strips (Chapters 47–49)" after "Bonds and the term structure". The
  section "New symbols" below lists each symbol with the clash it avoids.
- [x] `git status --short` shows only `src/lib/finance/entropy.ts`, its test, `docs/STYLE_GUIDE.md` and this file.

## Summary

### What

`src/lib/finance/entropy.ts` adds the following:

- The entropy of a lognormal SDF, $\sigma^2/2$, and its Hansen–Jagannathan bound, $\sqrt{e^{\sigma^2} - 1}$.
- The curve that Chapter 47's widget draws.
- Entropy as a sum of cumulants, eq. (3).
- The entropy of a power-utility SDF with Poisson–normal jumps, split into a normal term and a jump term.
- Monthly log excess returns from `ff3-monthly` and `ff25-size-bm-monthly`. One private helper converts their
  percent returns.
- The entropy bound estimate, with Newey–West errors, on two presets: all months, and the months of the GSW curve.
- Monthly long-bond holding returns and yields from the Svensson parameters.
- The Alvarez–Jermann bound on $L(M^{\mathrm{P}})/L(M)$, eq. (7), with delta-method errors and $P[(5) < 0]$.

All units are monthly. The code reuses `entropy`, `gswMonthlyCurve`, `monthNumber`, `serialCovariance` (the
Newey–West sum of `ols.ts`), `logReturn`, `arithmeticMean` and `cdf`. The tests use `gaussHermite`,
`normalRng`/`mulberry32`, `meanStandardError` and `hjBoundSharpe`.

### Entropy bound from the data

Each value is the mean monthly log excess return $\mathbb{E}[r_{t+1} - r^f_t]$, with its Newey–West standard
error in brackets. The lag count follows the rule $\lfloor 4(T/100)^{2/9}\rfloor$ (Newey and West, 1994).

| Preset | Months | Lags | Market | Largest of market + 25 portfolios |
|---|---|---|---|---|
| `all` (1926-07 to 2026-08) | 1,202 | 6 | 0.0055 (0.0016) | ME1-BM5 (small, high B/M): 0.0097 (0.0026) |
| `gsw` (1985-11 to 2026-08) | 490 | 5 | 0.0067 (0.0020) | ME1-BM5: 0.0088 (0.0031) |

Backus, Chernov & Zin (working paper pdf p. 4) use a lower bound of 1% a month. The market sits clearly below it
on both presets, at 0.55% and 0.67%; on all months, 1% is 2.8 standard errors above the market's mean. The largest
portfolio mean, 0.97% (all months) and 0.88% (GSW months), comes close and is within half a standard error of 1%.
Their benchmark is therefore a fair round number for "the best equity portfolios". The largest of 26 means is
biased up, and its standard error ignores the search over portfolios; a code comment names this limit.

### Permanent-component bound against Alvarez & Jermann's Table I

Our sample covers 1985-12 to 2026-08: 466 months shared by `ff3-monthly` and the GSW curve. The 12 missing GSW
months take out 23 month pairs. The risky asset is the market from `ff3-monthly`, and the short rate is its `RF`.
We use 36 Newey–West lags, as they do. Our holding period is one month.

Our parts are monthly. In the table they are multiplied by 12, which is how Alvarez & Jermann's Panel D appears to
report them. The ratio has no unit. The rows marked **AJ** are **Alvarez & Jermann's numbers (Table I, pdf p. 14,
1946:12 to 1999:12)**, not ours.

| Source | Term premium from | Maturity | (1) Equity | (2) Term | (3) $L(1/R^f)$ | (4) Ratio | (5) = (1) − (2) | (6) $P[(5)<0]$ |
|---|---|---|---|---|---|---|---|---|
| Ours | holding returns, 1 month | 25 y | 0.0832 (0.0238) | 0.0480 (0.0260) | 2.1e-6 a month | **0.4235 (0.3511)** | 0.0352 (0.0350) | 0.157 |
| Ours | holding returns, 1 month | 29 y | 0.0832 (0.0238) | 0.0504 (0.0304) | 2.1e-6 a month | **0.3947 (0.4018)** | 0.0328 (0.0383) | 0.196 |
| **AJ**, Panel B | holding returns, 1 year | 25 y | 0.0664 (0.0169) | −0.0083 (0.0340) | 0.0005 | 1.1164 (0.5186) | 0.0747 (0.0342) | 0.0145 |
| **AJ**, Panel B | holding returns, 1 year | 29 y | 0.0664 | −0.0199 (0.0469) | 0.0005 | 1.2899 (0.7417) | 0.0863 (0.0446) | 0.0266 |
| Ours | yields, 1 month | 25 y | 0.0832 (0.0238) | 0.0218 (0.0031) | 2.1e-6 a month | **0.7372 (0.0833)** | 0.0614 (0.0239) | 0.0052 |
| Ours | yields, 1 month | 29 y | 0.0832 (0.0238) | 0.0217 (0.0031) | 2.1e-6 a month | **0.7389 (0.0819)** | 0.0615 (0.0238) | 0.0049 |
| **AJ**, Panel D | yields, 1 month | 25 y | 0.0763 (0.0180) | 0.0174 (0.0031) | 0.0004 | 0.7673 (0.0717) | 0.0588 (0.0213) | 0.0028 |
| **AJ**, Panel D | yields, 1 month | 29 y | 0.0763 | 0.0168 (0.0033) | 0.0004 | 0.7755 (0.0795) | 0.0595 (0.0241) | 0.0067 |
| **AJ**, Panel C | yields, 1 year | 25 / 29 y | 0.0664 | 0.0082 | 0.0005 | 0.8701 / 0.8706 | 0.0582 | 0.0015 / 0.0050 |

The tests pin our values to 4 decimals. With the term premium from yields, we come close to their Panel D: 0.74
against 0.77, and the numerator is significant at below 1%. With holding returns, the bound falls to about 0.4
and is not significant. Their bound is about 1.1–1.3, but its standard error is about 0.5–0.7.

Why the numbers may differ:

1. **Sample.** We use 1985–2026; they use 1946–1999. Our sample has 40 years of mostly falling long rates up to
   2020. Long bonds earned about 5% a year above bills, so the holding-return term premium (2) is large and
   positive. In their sample it is negative. A larger (2) shrinks the numerator, and with it the bound. Their
   sample also starts in 1946 and includes the rate rises of the 1970s.
2. **Curves.** We use GSW curves: a Svensson fit to coupon Treasuries. At 25 and 29 years the curve extrapolates
   past the bonds it is fitted to, and is smooth by construction. They use zero-coupon bond data, which have no
   complete record at long maturities (their footnote 8). So their means use different numbers of months, while
   ours use one common sample.
3. **Maturities and holding period.** We hold every bond for one month, and match their Panel D design only. Their
   Panels A–C use one-year holding periods with overlapping returns. Their 29-year series covers about half of
   their sample.
4. **Units of (3).** Our $L(1/R^f)$ is per month and on monthly rates. Their column (3) seems to be computed on
   rates multiplied by 12, which scales the entropy by about 144. Our value times 144 is 0.0003, close to their
   0.0004–0.0005. This term moves our ratio by less than 0.001.

### New symbols (`docs/STYLE_GUIDE.md` §3, Part XIII table)

| Symbol | Paper's symbol | Clash it avoids |
|---|---|---|
| $M^{\mathrm{P}}_{t+1}$, $M^{\mathrm{T}}_{t+1}$ | $M^P$, $M^T$ (AJ) | $T$ is the sample size and $P_t$ a price. The superscripts are upright labels |
| $R^{(\infty)}_{t+1}$, $r^{(\infty)}_{t+1}$ | $R_{t+1,\infty}$ (AJ, gross) | A subscript $\infty$ would read as a date. The maturity goes in a superscript in parentheses, as in $r^{(n)}_{t+1}$; the gross return is $1 + R^{(\infty)}_{t+1}$ |
| $\kappa_j(m_{t+1})$ | $\kappa_j(\log m)$ (BCZ) | The bare $\kappa$ is the Campbell–Shiller constant. A cumulant always has an index and an argument |
| $\sigma_{\mathrm{N}}$ | $v^{1/2}$ (BCZ) | $v_{t+1}$ is the Part XII state shock, and $N$ the number of assets |
| $\pi_{\mathrm{J}}$, $\mu_{\mathrm{J}}$, $\sigma_{\mathrm{J}}$ | $h$, $\theta$, $\delta$ (BCZ) | $h$ is the habit weight, $\theta$ the GMM parameter vector, $\delta$ the time-discount factor, and $J$ the GMM statistic |

The text above the table maps BCZ's $m$ (the SDF), $r$ (the gross return) and $r^1$ (the gross risk-free return)
onto $M$, $1 + R$ and $1 + R^f_t$. It also states that $L(X)$ always keeps its argument. That rule tells it apart
from the lag count $L$ and from the eigenvalue matrix $L$, as §3 already does.

### Deviations and findings

1. **Backus, Chernov & Zin's Table 4, column 2 (pdf p. 47).** Their printed parameters ($\sigma_{\mathrm{N}} =
   0.0094$, $\pi_{\mathrm{J}} = 0.01/12$, $\mu_{\mathrm{J}} = -0.3$, $\sigma_{\mathrm{J}} = 0.15$, $\gamma = 5$) give an
   entropy of 0.0040 under their own formula on pdf p. 22: a normal term of 0.0011 plus a jump term of 0.0029. The
   printed 0.0051 equals the jump term plus the normal term at the total variance $0.0135^2$, which is column 1's
   0.0023. The test checks both numbers, and `jumpEntropy`'s doc comment records the gap. Column 1 (0.0023)
   matches exactly. Column 2's $\sigma_{\mathrm{N}} = 0.0094$ is consistent with $\mathrm{Var}(\Delta c) =
   0.0135^2$, so the parameters are not the cause.
2. **Missing GSW months.** The spec and issue #139 speak of 11 missing months. The committed file has 11 gaps but
   12 missing months, because 1993-04 and 1993-05 are adjacent. `longBondReturns` reports 23 skipped month pairs.
3. **The "returns 1" test.** The ratio is exactly 1 when the long bond earns the short rate *and* the short rate
   is constant. With a moving short rate, $L(1/R^f) > 0$ and the ratio is $\mathbb{E}[rx]/(\mathbb{E}[rx] +
   L(1/R^f))$. A second test checks that case.
4. **Delta-method check.** We ran 800 seeded samples of 480 iid months. The mean delta-method standard error of the
   ratio is within 10% of the simulated standard deviation.
5. **Sample alignment.** `permanentBound` uses one sample for all four means: the months shared by the equity
   series, the short rate and the long bond. Alvarez & Jermann use all available months for each mean.
6. **`permanentBound` takes `gsw-svensson-parameters` as its long bond.** The default maturities (300 and 348
   months) can then live in its options, as the spec asks. It returns one result per maturity.

### Verified revision and where jobs ran

All runs were on the MacBook: unit tests on small made-up data and on the committed `ff3-monthly`,
`ff25-size-bm-monthly` and `gsw-svensson-parameters` files, which take seconds. Nothing ran on the cluster or the
CEMFI PC. `npm ci`, `npm test` and `npm run build` pass on the branch head. No pages changed, so no screenshots were
needed.

### Proposed follow-ups

- Chapter 47 can cite 0.0040, not 0.0051, for BCZ's column 2, or present both with the explanation above.
- When the next Part XIII library task fills in the horizon-dependence models, it can reuse `lognormalEntropy` and
  `entropyFromCumulants` for its per-period entropy.
