# TASK-044 outcome: Plan: decompose M-18

## Acceptance

- [x] `goal check --json` reports no errors. Evidence: in this worktree it prints `"ok": true`, 15 issues, 0 of
  severity `error`, and exits 0. The 15 are older W104 warnings on TASK-142, TASK-149, TASK-153 to TASK-155 and
  TASK-167; none comes from this proposal. `goal proposal check goals/course-site/proposals/TASK-044.yaml --goal
  course-site` prints `Proposal from TASK-044 is valid` and exits 0.
- [x] `goal graph` shows the new M-18 tasks with library and data tasks before chapter tasks and the owner-review task
  last. Evidence: the new tasks reach the live graph only after the orchestrator runs `goal proposal apply`; in this
  worktree `goal graph` exits 0 and shows M-18 with TASK-044 only. To preview, I applied the proposal in a throwaway
  clone (`/tmp/t044-preview`, `--no-sync`, no remote, deleted afterwards). Apply allocated TASK-203 to TASK-211.
  There, `goal check --json --offline` reports `ok: true` with the same 15 old warnings and no issue on a new task,
  and `goal graph --offline` shows this M-18 block:

  ```
      ▶  TASK-044  Plan: decompose M-18  [running]
  ◇   │  TASK-203  Data: broker-dealer assets and liabilities from the Financial Accounts, and the He–Kelly–Manela capital ratio and factor  [ready]
  ○   │  TASK-205  Library: the broker-dealer leverage factor, the capital ratio factor, and their two-pass tests on equity and Treasury portfolios  [needs TASK-203]
  │ ◇ │  TASK-204  Library: the He–Krishnamurthy intermediary economy, its price–dividend ODE, state-dependent risk premia and seeded capital shocks  [ready]
  ○   │  TASK-208  Chapter 58: Intermediary asset pricing  [needs TASK-204, TASK-205]
  │ ◇ │  TASK-206  Library: margin-constrained speculators and liquidity spirals, and the price path of a supply shock when capital moves slowly  [ready]
  │ ○ │  TASK-209  Chapter 59: Slow-moving capital and liquidity spirals  [needs TASK-206]
  │ │ │ ◇  TASK-207  Library: covered interest parity, the cross-currency basis, the arbitrage round trip net of balance-sheet costs, and a seeded quarter-end panel  [ready]
  │ │ │ ○  TASK-210  Chapter 60: CIP violations and capital regulation  [needs TASK-207]
  ○   │  TASK-211  Orchestrator reads Part XVI and signs it off  [needs TASK-208, TASK-209, TASK-210]
      ○  TASK-045  Plan: decompose M-19  [needs TASK-044, TASK-208]
  ```

  (Edge-only lines trimmed.) The data task comes before the library that reads it; each library comes before the
  chapter that uses it; the read-through task is last and depends on all three chapters.
- [x] Every chapter of Part XVI (58, 59, 60) has exactly one chapter task. Evidence: in the proposal, `chapter-58`
  writes `58-intermediary-asset-pricing.mdx`, `chapter-59` writes `59-slow-moving-capital-and-liquidity-spirals.mdx`
  and `chapter-60` writes `60-cip-violations-and-capital-regulation.mdx`. No other task writes a chapter.

## Summary

What: `goals/course-site/proposals/TASK-044.yaml`. It adds nine M-18 tasks and one link. Every spec is filled and has
no template lines.

| Ref (projected ID) | Kind | After | Delivers |
|---|---|---|---|
| `data-intermediary` (TASK-203) | data | — | `fred-broker-dealer-quarterly` (FRED `BOGZ1FL664090005Q`, `BOGZ1FL664190005Q`), `hkm-capital-quarterly` (capital ratio and factor, plus the authors' AEM factor for 1970–2012 as a reference column) and `hkm-capital-monthly` |
| `lib-intermediary-model` (TASK-204) | library | — | `src/lib/finance/intermediaryModel.ts` and a generic `src/lib/math/ode.ts`: He & Krishnamurthy's ODE (26), exposures, premium, Sharpe ratio, interest rate by state, seeded paths, the stationary distribution and a capital-shock path; opens the §3 Part XVI table |
| `lib-intermediary-factors` (TASK-205) | library | data-intermediary | `src/lib/finance/intermediaryFactors.ts`: AEM leverage and its real-time seasonally adjusted factor, the HKM factor, quarterly panels of the 25 portfolios and zero-coupon Treasuries, two-pass tests through `crossSection.ts`, the R² interval through `skeptical.ts`, the mimicking-portfolio variance ratio |
| `lib-liquidity` (TASK-206) | library | — | `src/lib/finance/liquiditySpirals.ts` (Brunnermeier & Pedersen: VaR margins, every equilibrium with its stability, the price correspondence, the spiral decomposition of eqs. (23)–(24)) and `src/lib/finance/slowCapital.ts` (Duffie's surprise supply shock, the decay rate $\kappa$) |
| `lib-cip` (TASK-207) | library | — | `src/lib/finance/cip.ts`: forward premium, basis (exact and log), the round trip with bid and ask, balance-sheet costs, quarter-end calendar, a seeded basis panel and the regressions of eqs. (16)–(18) |
| `chapter-58` (TASK-208) | chapter | both intermediary libraries | `IntermediaryModel` and an `SMLPlot` capital-beta preset (chapters 7 and 17 unchanged) |
| `chapter-59` (TASK-209) | chapter | lib-liquidity | `LiquiditySpiral`, `SlowCapital` |
| `chapter-60` (TASK-210) | chapter | lib-cip | `CIPArbitrage` and the Part XVII bridge |
| `part-16-signoff` (TASK-211) | gate | chapters 58–60 | read-through report; the orchestrator signs off by merging |

Link: `TASK-045` (Plan: decompose M-19) also waits on `chapter-58`, the first Part XVI chapter.

How:
- Readings. All six Part XVI readings are in `source/papers/`: `HeKrishnamurthy2013.pdf` (NBER w14517, printed page
  = pdf − 1), `AdrianEtulaMuir2014.pdf` (NY Fed SR 464, pdf − 2), `HeKellyManela2018.pdf` (NBER w21920, pdf − 2),
  `Duffie2010.pdf` (published, journal page = pdf + 1236), `BrunnermeierPedersen2009.pdf` (NBER w12939, pdf − 2) and
  `DuTepperVerdelhan2018.pdf` (NBER w23170, pdf − 2). I read the model, calibration and results pages of each and
  name pdf pages in the specs. Each spec says to cite pdf pages, never printed ones (issue #205). No reading is
  missing, so no spec forbids facts from an absent paper.
- Data. One data task, because chapter 58's `SMLPlot` capital-ratio preset cannot exist without the capital ratio,
  and the "Data wanted later" table names both series for chapter 58. I checked both sources: FRED serves the two
  Financial Accounts series through 2026-Q3, and Manela's zip has the quarterly (1970-Q1–2018-Q3) and monthly
  (1970-01–2018-11) capital ratio and factor, and the authors' AEM factor for 1970–2012. Chapters 59 and 60 stay on
  seeded simulations as the curriculum says; FX forward and interbank data are licensed, so no task for them.
- Vintage. Today's Financial Accounts differ from the vintage AEM used (their 1970Q1 leverage is 16.6, the current
  file gives 13.3; raw log changes correlate 0.55 with the published factor over 1970–2012). So the factors library
  rebuilds the factor to teach the construction, and replicates the papers with the published factors (HKM Table 5:
  FF25 price 0.07 a quarter, R² 0.53; Table 8: AEM 0.14, R² 0.70). Gaps are reported, not tuned away.
- Planner checks built into the specs. Brunnermeier & Pedersen's example gives the illiquid price near 86.5 only if
  the customers' volatility is $\sigma_2 = 11$; the stated $v_1 = 120$ and $p_0 = 130$ suggest $\sigma_2 = 8$. The
  library must say which reading reproduces Figure 2. Duffie's model after a surprise shock reduces to one banded
  linear system; a quick solve at his parameters showed the drop, the overshoot above the steady state near
  $t \approx k$ and the decaying ripples he describes, so the tests ask for those. He & Krishnamurthy's Table 3 says
  64.45% unconstrained while the text says 66.45%; the spec tests against the table.
- Reuse, not copies: `famaMacBeth`, `shankenCorrection`, `r2ConfidenceInterval`, `mimickingPortfolio`, `ols`
  (clustered errors), `gswMonthlyCurve`, `halfLife`, `invCdf`, the root finder, the linear algebra, `useSeriesData`,
  and the one `SMLPlot` component (an optional prop whose default keeps chapters 7 and 17 as they are). The only new
  generic helper is `src/lib/math/ode.ts`, because no ODE integrator exists.
- Notation. Part XVI reuses many §3 letters: $m$, $\eta$, $\Lambda$, $W$, $w$, $x$, $y$, $F$, $\rho$, $\theta$, $\phi$,
  $q$, $k$, $r$, $S$, $Z$, $\kappa$. The first library to merge adds a §3 table "Part XVI: intermediaries and
  frictions (Chapters 58–60)"; each library spec lists the clashes it meets and asks for a row with the clash and the
  paper's symbol. The curriculum's $m_{t+1} = a - b\,\Delta\log\text{Lev}_{t+1}$ clashes with §3's log SDF; the specs
  say to use §3's $M_{t+1}$ and report the mismatch.
- Lessons from earlier Parts, built into the specs: pdf pages, not printed ones (#205); tests under 30 seconds
  (#104); KaTeX in quiz strings (TASK-171); no sentence that sends the reader to the curriculum or style guide
  (TASK-181); readout rows that name what they count (TASK-183); readout lines that fit 360px and display math that
  fits 375px; plain `<details>` (#83); the `useTweened` guard (#120); every control mounted and enabled for the
  click-through (#166). The sign-off lists plain-text chapter names that should now be links.
- Owner review. The task spec asks for a manual owner-review task like TASK-029. The goal rules say plan tasks must
  not create "owner reads and approves" gates, and the README records the owner's 2026-10-23 decision, so the last
  task is an orchestrator read-through (`kind: gate`), as TASK-042 and TASK-043 did.
- Routes. Proposal format v1 cannot set routes. Per the owner's routing rule, the orchestrator should write explicit
  routes after apply: claude opus high for the four libraries, the three chapters and the sign-off; for the data
  task, the TASK-044 spec says codex gpt-6.1-sol high while the owner's global rule says mechanical downloads go to
  claude haiku or sonnet. The orchestrator picks.
- Licence flag. Manela's readme allows use "for non-commercial purposes free of charge". The data spec records that
  wording, keeps the series outside the site's licences (as `docs/DATA.md` already says for all third-party data),
  and blocks if redistribution turns out to be forbidden. It commits none of HKM's test-asset returns, some of which
  come from licensed sources.

Where jobs ran: everything on this MacBook (`goal proposal check`, `goal check`, `goal graph`, the preview clone,
`pdftotext` on six papers, one FRED CSV and one 1.5 MB zip downloaded to `/tmp` to check the sources, and two
small pure-Python checks of the Brunnermeier–Pedersen example and Duffie's path). Nothing read CRSP, option or tick
data; nothing went to the cluster or the CEMFI PC.

Verified revision: the proposal as committed in this PR, rebased on `origin/main` at `7c89fea`; the checks above were rerun there with the same results.

Proposed follow-ups:
- HKM's seven asset classes. Their zip also holds quarterly returns of the test portfolios for all seven classes.
  Some come from licensed sources (Markit CDS, option portfolios built from OptionMetrics), so the plan tests only
  equities and Treasuries. Adding the public classes would need each original source's terms checked first.
