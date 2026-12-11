# TASK-196 outcome: the Berk–Green fund economy, learning about skill, fund size, flows and survival

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX
  macro check. Evidence: `src/lib/finance/fundFlows.test.ts` has 26 tests. They cover all 21 exports:
  `bgParams`, `criticalSize`, `minimumSize`, `exitBelief`, `activeAmount`, `indexedAmount`, `activeShare`,
  `unitCost`, `beliefFromSize`, `sizeFromBelief`, `netAlphaAtFixedSize`, `netReturnVolatility`,
  `skillAboveFeeShare`, `posteriorSkill`, `liquidationReturn`, `flowOfFunds`, `newMoneyFlow`, `survivalCurve`,
  `expectedFlowByAge`, `simulateFund` and `simulateCohort`. Each test states its reference: the paper's numbers
  (pdf pp. 28–31), equations written out by hand, Figures 1 and 2, a 200,000-fund seeded Monte Carlo, and an
  independent form of Proposition 4. `npm test`: 116 files, 1,479 tests passed, `tests/notation.test.ts` included.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0. `astro check` prints
  "Result (325 files): 0 errors, 0 warnings". Its one hint is the unused `Matrix` import in
  `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] The outcome lists the Table 1 calibration, the implied $a_C$, $q^{\mathrm{c}}$, $q^{\min}$, $q_0$ and
  $\mathit{FC}$, and the survival probabilities for years 1 to 5 next to the paper's Figure 2 (pdf p. 29), marked as
  theirs. Evidence: the sections "Calibration" and "Survival next to Figure 2" below.
- [x] `docs/STYLE_GUIDE.md` §3 has the Part XV table with a row for each new symbol, and the outcome lists each with
  the clash it avoids. Evidence: the new table "Part XV: asset management (Chapters 55–57)" sits after the Part XIV
  table and has 14 rows; see the section "New symbols" below. A test rendered every formula of the table with KaTeX
  and the site's macros (`throwOnError`), and none failed. That test was temporary and is not committed.
- [x] `git status --short` shows only `src/lib/finance/fundFlows.ts`, its test, `docs/STYLE_GUIDE.md` and this file.
  Evidence: before the first commit it printed ` M docs/STYLE_GUIDE.md`, `?? src/lib/finance/fundFlows.test.ts` and
  `?? src/lib/finance/fundFlows.ts`. This file came in the second commit. After the commits it prints nothing.

## Calibration

Berk & Green (2004), NBER working paper 9275. Table 1 (pdf p. 28) and pdf pp. 27 and 31 are **theirs**. The
implied values come from `bgParams()` and the size functions. All values are annual.

| Quantity | Theirs | Ours (`bgParams()`) |
|---|---|---|
| Fee $f$ | 1.5% | 0.015 |
| Prior precision $\gamma$ (prior s.d. $\eta$) | 277 (6%) | $\tau_0$ = 0.06, so $1/\tau_0^2$ = 277.8 |
| Return precision $\omega$ (s.d. $\sigma$) | 25 (20%) | $\sigma$ = 0.20, so $1/\sigma^2$ = 25 |
| Prior mean $\phi_0$ | 6.5% | $\alpha_0$ = 0.065 |
| Exit mean $\bar\phi$ | 3% | $\alpha^{\min}$ = `exitBelief` = 0.03 |
| Cost coefficient $a$ | not reported | $a_C = f/q^{\min}$ = 0.003 |
| Critical size $q^c$ | $= \bar q$ (eq. 40 as an equality, pdf p. 27) | $q^{\mathrm{c}} = f/a_C$ = \$5 million |
| Minimum size $\bar q$ | \$5 million (pdf p. 31) | $q^{\min} = \mathit{FC}/f$ = \$5 million |
| Start size $q_0$ | "around \$25 million", $q_0/\bar q$ = 4.7 (pdf p. 31) | $\alpha_0^2/(4a_Cf)$ = \$23.47 million, ratio 4.694 |
| Fixed cost $F$ | \$75,000 (pdf p. 31) | $\mathit{FC} = fq^{\min}$ = 0.075, that is \$75,000 |
| Share of managers with $\alpha > f$ | "about 80%" (pdf pp. 30–31) | $\Phi((0.065 - 0.015)/0.06)$ = 0.7977 |

The algebra (in the `bgParams` doc comment): the paper sets $\bar\phi = 2f$ (pdf p. 27). In the interior case,
$\alpha^{\min} = 2\sqrt{a_Cq^{\min}f} = 2f$ gives $a_Cq^{\min} = f$, so $a_C = f/q^{\min} = 0.015/5 = 0.003$. Then
$\mathit{FC} = fq^{\min} = f^2/a_C = 0.075$. This is eq. (40) as an equality, so $q^{\mathrm{c}} = q^{\min}$.

## Survival next to Figure 2

The Figure 2 columns are **theirs**. The figure prints no numbers, so I read the bar heights off the plot (pdf p. 29,
rendered at 150 dpi). They are accurate to about one point. "Ours" is `survivalCurve(bgParams(), 20).survival` with
the default 401-point grid. "Monte Carlo" is the share of `simulateCohort(7, bgParams(), 200000, 10)` still open.

| Year | Figure 2, model bar (theirs) | Figure 2, CRSP bar (theirs) | Ours | Monte Carlo |
|---|---|---|---|---|
| 1 | ≈ 97.5% | ≈ 97.5% | 97.88% | within 3 s.e. |
| 2 | ≈ 92.5% | ≈ 92% | 92.47% | within 3 s.e. |
| 3 | ≈ 87.5% | ≈ 88% | 87.25% | within 3 s.e. |
| 4 | ≈ 83% | ≈ 85% | 82.90% | within 3 s.e. |
| 5 | ≈ 80% | ≈ 79.5% | 79.36% | within 3 s.e. |

Ours reaches 60.7% at year 20, and the figure's last model bar reads about 61%. A separate run of 20 cohorts of
10,000 funds (seeds 100–119) gave 97.91, 92.41, 87.21, 82.85 and 79.35% for years 1 to 5. The flows match Figure 1
too: for a fund aged 2, `expectedFlowByAge` gives 2.22 at $r = 0.38$, where the steepest curve ends near 2.2. For a
fund aged 20 it gives 1.84 at $r = 0.9$, where the flattest curve ends near 1.8.

## New symbols

Every row is in the Part XV table of `docs/STYLE_GUIDE.md` §3, with the paper's symbol.

| Symbol | Meaning | Paper | Clash it avoids |
|---|---|---|---|
| $q_t$, $q_0$ | assets after flows, start size | $q_t$, $q_0$ | the significance level $q$ (always bare) and eigenvectors $q_k$ (not in Part XV): a reuse row, since the curriculum uses $q_t$ |
| $q^{\mathrm{act}}_t$, $q^{\mathrm{idx}}_t$ | dollars run actively, indexed | $q_{at}$, $q_{It}$ | the cost coefficient $a_C$ |
| $w^{\mathrm{act}}(q)$ | share run actively | $h(q)$ | the horizon $h$ of Chapter 54 and the slopes $h_{t+1}$ of Chapter 53 |
| $\alpha$; $R^{\mathrm{act}}_t$, $\varepsilon_t$ | skill; active return and its shock | $\alpha$; $R_t$, $e_t$ | $R_t$ is a simple return and $e_t$ a residual or cash-flow shock. $\alpha$ keeps §3's meaning: it is the pricing error of the active strategy against the benchmark, on the first dollar and gross of costs and fees, while net alpha is zero |
| $\alpha_0$, $\tau_0$; $\hat\alpha_t$, $\tau_t$ | prior and posterior on skill | $\phi_0$, $\eta$; $\phi_t$; precisions $\gamma$, $\omega$ | $\phi$ is AR(1) persistence, $\gamma$ risk aversion and $\omega_{it}(k)$ the experience weight; the precisions are written $1/\tau_0^2$, $1/\sigma^2$ (Part XIV's convention) |
| $f$ | fee | $f$ | factors $f_t$, $f_{k,t}$ are always dated and forward rates $f^{(n)}_t$ carry a maturity; the fee carries neither (reuse row) |
| $C(q)$, $a_C$; $c(q)$ | variable cost, its coefficient; unit cost | $C(q)$, $a$; $c(q)$ | consumption $C_t$, $c_t$ is always dated, while the costs always carry their argument; $a$ is a regression intercept |
| $\mathit{FC}$ | fixed cost | $F$ | the forward price $F$ and the F distribution |
| $q^{\min}$, $\alpha^{\min}$ | minimum size, exit belief | $\bar q$, $\bar\phi$ | a bar is a mean over time, and $\bar\alpha$ would read as average skill |
| $q^{\mathrm{c}}$, $\alpha^{\mathrm{c}}$ | size above which the manager indexes; its belief | $q^c$, $\phi^c$ | log consumption $c$ (upright label) |
| $R^g_t$, $R^n_t$, $R^B_t$ | gross, net and benchmark returns (Berk & van Binsbergen's superscripts) | $r_t$ for $R^n_t$ | $r_t$ is a log return; the curriculum's $R^G$ is written $R^g$ |
| $R^{\mathrm{exit}}(\hat\alpha_{t-1})$ | liquidation return | $r^*(\phi_{t-1})$ | $r$ is a log return, and a star marks a chosen value ($\xi^*$) |
| $\mathit{NM}_t$ | flow of new money | $N_t(r)$ for its cohort average | $N$ counts assets; the average is $\mathbb{E}[\mathit{NM}_t \mid R^n_t]$ |
| $\pi^{\mathrm{surv}}_t$; $p_t(\hat\alpha)$ | survival probability; density of beliefs over survivors | $P_t$; $F_t(\phi)$ | $P_t$ is a price and $F$ a forward price; the label keeps it apart from Chapter 39's weights $\pi_t$ |

## Summary

**What.** `src/lib/finance/fundFlows.ts` holds the Berk–Green economy for Chapters 55 and 56. It covers the
calibration, the manager's policy in both cases ($q < q^{\mathrm{c}}$ and above it), the competitive size and its
inverse, learning, flows, liquidation, survival, the expected flow by age and seeded funds. Every doc comment cites
the working paper's pdf pages and gives the units: a year per period, decimal excess returns over a benchmark that
earns zero, and \$ millions. The header notes that the captions of Figures 1 and 4 misname $\phi_0$ and $\bar\phi$,
and that the file uses Table 1.

**How.**
- `posteriorSkill` calls `normalNormalPath`. Its doc comment shows that eq. (28) is normal–normal updating with
  precisions $1/\tau_0^2$ and $1/\sigma^2$. The simulation updates beliefs with `normalNormalUpdate`.
- `survivalCurve` runs eq. (29) on a trapezoid grid of beliefs for each of 24 Gauss–Hermite skill nodes
  (`gaussHermite`), and averages them as in eq. (30).
- `expectedFlowByAge` averages `newMoneyFlow` over the survivors' density. It finds the liquidation cut with
  `bisection`, so it covers eq. (47) and the constrained eqs. (67)–(68) without writing them out.
- `skillAboveFeeShare` uses the normal CDF, and the seeded functions use `normalRng`.
- Limits named in comments: the grid range $[\alpha^{\min}, \alpha_0 + 8\tau_0]$ and its error (3e-4 at 401
  points and 3e-5 at 1,201, measured against a 3,201-point reference), and the accuracy of the expected flow (1e-3).

**Deviations from the spec.**
- Names. `simulateFund`, `simulateCohort` and `survivalCurve` call their length argument `periods`, not `years`,
  because `periodsPerYear` > 1 makes a period a month. A fund's closing date is `closingPeriod`.
- `expectedFlowByAge(params, age, returns, curve?)` takes an array of returns, so that one survival curve serves a
  whole Figure 1 curve. It can also reuse a precomputed `survivalCurve`.
- `age` is the number of returns investors have seen, so the return is that of period $t = \text{age} + 1$. This
  matches Figure 1's caption, where "2 years" is the return from year 2 to year 3. The test confirms it: the
  curves end where the figure's do.
- Three small exports beyond the list: `exitBelief` ($\alpha^{\min}$, Table 1's $\bar\phi$), `netReturnVolatility`
  (eq. 50, which a spec test names) and `skillAboveFeeShare` (Figure 4's 80%, which Chapter 55 must compute
  "through the library").
- `bgParams` takes annual options. A `fee` option keeps Table 1's $a_C$ and $\mathit{FC}$, the cost technology. So
  a fee above 1.5% opens the constrained range, and the slider of Chapter 55 can show it.
- For a monthly panel, `periodsPerYear: 12` divides $f$, $\alpha_0$, $\tau_0$, $a_C$ and $\mathit{FC}$ by 12 and
  $\sigma$ by $\sqrt{12}$. Sizes do not change, and after each whole year the belief has the annual distribution.
  The doc comment states that monthly closing makes survival a little lower.
- Notation. I chose $q^{\min}$, $\alpha^{\min}$ and $\mathit{FC}$ over the paper's $\bar q$, $\bar\phi$ and $F$, and
  $w^{\mathrm{act}}(q)$ over $h(q)$. The table above gives the reasons.

**Verified revision.** 9b7da01 (the code and the style guide). This file was added in the next commit.

**Where jobs ran.** Everything ran on the MacBook: `npm ci`, `npm test` (the 200,000-fund Monte Carlo takes about
0.6 s), `npm run build`, and short probes for the grid error and the figures. Nothing reads CRSP, option or tick
data, and nothing went to the cluster or the CEMFI PC.

**Proposed follow-ups.** None blocking.
- TASK-197 (skill library) should build its monthly panel with `bgParams({ periodsPerYear: 12 })` and
  `simulateCohort`. It should take $R^g$, $R^n$ and $R^B$ from the new table, and it may date the fee as
  $f_{i,t}$ for fund $i$.
- TASK-199 (Chapter 55) needs these replacements of the curriculum's symbols: $R^G$ becomes $R^g$, and the
  curriculum's "$\mathbb{E}_t[R_{t+1} - R^B_{t+1}] = 0$ net of fees" becomes $\mathbb{E}_t[R^n_{t+1} - R^B_{t+1}] = 0$.
