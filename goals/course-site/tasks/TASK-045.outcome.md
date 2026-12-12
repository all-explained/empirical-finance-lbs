# TASK-045 outcome: Plan: decompose M-19

## Acceptance

- [x] `goal check --json` reports no errors. Evidence: in this worktree, on `origin/main` at `0e6d1ff`, it prints
  `"ok": true`, 15 issues, 0 of severity `error`, and exits 0. The 15 are older W104 warnings ("dependency is implied by
  another path") on TASK-142, TASK-149, TASK-153 to TASK-155 and TASK-167; none comes from this proposal. `goal proposal
  check goals/course-site/proposals/TASK-045.yaml --goal course-site` prints `Proposal from TASK-045 is valid` and
  exits 0.
- [x] `goal graph` shows the new M-19 tasks with library and data tasks before chapter tasks and the owner-review task
  last. Evidence: the new tasks reach the live graph only after the orchestrator runs `goal proposal apply`. In this
  worktree `goal graph` exits 0 and shows M-19 with TASK-045 only. To preview, I applied the proposal in a throwaway
  clone (`/tmp/t045-preview`, local `main`, no remote, `--no-sync`, deleted afterwards). Apply allocated TASK-212 to
  TASK-225. There, `goal check --json --offline` reports `ok: true` with the same 15 old warnings and no issue on a new
  task, and `goal graph --offline` shows this M-19 block (edge-only lines trimmed):

  ```
      ▶   │  TASK-045  Plan: decompose M-19  [running]
  ◇       │  TASK-212  Data: Livingston survey forecasts of the S&P 500, the 25 size and beta portfolios, the excess bond premium and the unemployment rate  [ready]
  ○ │     │  TASK-214  Library: fading-memory beliefs about dividend growth, survey-implied subjective risk premia, and the objective premia of predictive regressions  [needs TASK-212]
  ○ │     │  TASK-220  Chapter 62: Subjective risk premia  [needs TASK-214]
    │ ◇   │  TASK-213  Library: characteristics-based demand, demand elasticities, market clearing, the investment-universe instrument and price impact on a seeded economy  [ready]
    │ ○   │  TASK-219  Chapter 61: Demand systems  [needs TASK-213]
  ◇ │     │  TASK-215  Library: overreacting long-term growth forecasts, the prices they set, the forecast-error and return regressions, and excess volatility  [ready]
  ○ │     │  TASK-221  Chapter 63: Belief overreaction and the stock market  [needs TASK-215]
    │ ◇   │  TASK-216  Library: asset embeddings from seeded portfolio holdings, cosine similarity, nearest neighbours and the valuation, comovement and masked-holding benchmarks  [ready]
    │ ○   │  TASK-222  Chapter 64: Asset embeddings  [needs TASK-216]
  ◇ │     │  TASK-217  Library: post-sample decay of published predictors, a seeded universe of data-mined signals, and shrinkage of in-sample means  [ready]
  ○ │     │  TASK-223  Chapter 65: Does peer review help predict returns?  [needs TASK-217]
    ○     │  TASK-218  Library: the zero-beta rate, from the cross-sectional intercept to the minimum-variance zero-beta portfolio and its conditional GMM estimate  [needs TASK-212]
    ○     │  TASK-224  Chapter 66: The zero-beta rate  [needs TASK-218]
          ○  TASK-225  Orchestrator reads Part XVII and signs it off  [needs TASK-219, TASK-220, TASK-221, TASK-222, TASK-223, TASK-224, TASK-210]
  ```

  The data task comes before the two libraries that read it; each library comes before the chapter that uses it; the
  read-through task is last and depends on all six chapters (and on chapter 60, whose bridge leads into chapter 61).
- [x] Every chapter of Part XVII (61, 62, 63, 64, 65, 66) has exactly one chapter task. Evidence: in the proposal,
  `chapter-61` writes `61-demand-systems.mdx`, `chapter-62` `62-subjective-risk-premia.mdx`, `chapter-63`
  `63-belief-overreaction-and-the-stock-market.mdx`, `chapter-64` `64-asset-embeddings.mdx`, `chapter-65`
  `65-does-peer-review-help-predict-returns.mdx` and `chapter-66` `66-the-zero-beta-rate.mdx`. No other task writes a
  chapter. The slugs follow the titles in `src/data/curriculum.ts`.

## Summary

What: `goals/course-site/proposals/TASK-045.yaml`. It adds fourteen M-19 tasks and no links or cancellations. Every spec
is filled and has no template lines.

| Ref (projected ID) | Kind | After | Delivers |
|---|---|---|---|
| `data-frontier` (TASK-212) | data | — | `livingston-sp500-semiannual` (Philadelphia Fed, two files spliced at 1990), `ff25-size-beta-monthly` (Ken French), `fed-ebp-monthly` (Federal Reserve Board), `fred-unrate-monthly` |
| `lib-demand-system` (TASK-213) | library | — | `src/lib/finance/demandSystem.ts`: Koijen–Yogo demand, elasticities, market clearing by Appendix C's diagonal Newton step, coliquidity, the investment-universe instrument, GMM against naive NLS, a seeded variance decomposition; opens the §3 Part XVII table |
| `lib-subjective-premia` (TASK-214) | library | data-frontier | `src/lib/finance/subjectivePremia.ts`: fading-memory beliefs and EXPD, the Livingston subjective premium, objective premia (Table 3), survey slopes (Table 4, Panel C), real-time forecasts and the ratios of eq. (15) |
| `lib-overreaction` (TASK-215) | library | — | `src/lib/finance/beliefOverreaction.ts`: the Campbell–Shiller price under distorted beliefs, the seeded model of eqs. (6)–(9), the error and return regressions, excess volatility, Shiller's rational price |
| `lib-embeddings` (TASK-216) | library | — | `src/lib/finance/assetEmbeddings.ts`: seeded holdings from eqs. (1)–(3), the recommender fit of eq. (4), cosine similarity, Procrustes alignment, the three benchmarks |
| `lib-peer-review` (TASK-217) | library | — | `src/lib/finance/peerReview.ts`: published retention on OSAP (raw and factor-adjusted), the event-time path, seeded data-mined signals from Appendix A, shrinkage-implied decay |
| `lib-zero-beta` (TASK-218) | library | data-frontier | `src/lib/finance/zeroBeta.ts`: the free intercept of the second pass, the minimum-variance zero-beta portfolio (eq. (15)), the conditional estimate of eqs. (12)–(15), a seeded economy, the `SMLPlot` inputs |
| `chapter-61` (TASK-219) | chapter | lib-demand-system | `DemandSystem` |
| `chapter-62` (TASK-220) | chapter | lib-subjective-premia | `FadingMemory` |
| `chapter-63` (TASK-221) | chapter | lib-overreaction | `OverreactionSim` |
| `chapter-64` (TASK-222) | chapter | lib-embeddings | `EmbeddingMap` |
| `chapter-65` (TASK-223) | chapter | lib-peer-review | a `MultipleTesting` preset (chapter 29 unchanged) |
| `chapter-66` (TASK-224) | chapter | lib-zero-beta | an `SMLPlot` zero-beta preset (chapters 7, 17 and 58 unchanged); closes the course |
| `part-17-signoff` (TASK-225) | gate | chapters 61–66, TASK-210 | read-through report and the SC-7 count of 66 chapters; the orchestrator signs off by merging |

How:
- Readings. All six Part XVII readings are in `source/papers/`: `KoijenYogo2019.pdf` (NBER w21749, printed page = pdf
  − 1), `NagelXu2023.pdf` (working paper, pdf − 1), `BordaloEtAl2024.pdf` (NBER w27283, pdf − 1), `GabaixEtAl2024.pdf`
  (NBER w33651, pdf − 1), `ChenLopezLiraZimmermann2024.pdf` (arXiv v7, pdf − 1) and `DiTellaEtAl2024.pdf` (NBER w31596,
  pdf − 2). I read the model, method and results pages of each and name pdf pages in the specs; each spec says to cite
  pdf pages, never printed ones (issue #205).
- Missing readings. One source the curriculum leans on is not supplied: the fading-memory formula of chapter 62's Key
  math comes from Nagel & Xu's 2022 *Review of Financial Studies* paper, not from the 2023 paper the outline assigns.
  The specs allow no fact from the 2022 paper beyond what the 2023 paper says about it (the quarterly weight 0.982 and
  EXPD, pdf pp. 14 and 47) and ask for the belief to be written in our own words. McLean & Pontiff (2016), cited by
  Chen, Lopez-Lira & Zimmermann, is also absent; chapter 65 states nothing from it beyond what the paper says.
- Data. One data task, because two chapters need public series that are not built. Chapter 62 must "read survey
  expectations of returns": the Livingston Survey is the only free long survey and is one of Nagel & Xu's three stock
  series (Table 1, Table 4 Panel C). Chapter 66 needs beta-sorted test assets (a beta-one portfolio carries no
  information about the zero-beta rate, Di Tella et al. pdf p. 19) and two instruments no file has. I checked every
  source on 2026-12-12: the Bank's `SPI_Means.xls` (6- and 12-month means, 1952-06 to 1990-06) and `means.xlsx` sheet
  `SPIF` (1990-12 to 2026-12, nowcasts from 1992-06); French's `25_Portfolios_ME_BETA_5x5_CSV.zip` (from 1963-07, CRSP
  202610 vintage); the Board's `ebp_csv.csv` (1973-01 to 2026-11); FRED `UNRATE` (1948-01 to 2026-11). The paper's other
  inputs come from committed files: the bill, term spread, inflation and the two bond-return factors from
  `goyal-welch-monthly`, the industries from `ff30-industry-monthly` (the paper uses 49). Chapters 61, 63 and 64 stay on
  seeded simulations as the curriculum says: 13F holdings and I/B/E/S forecasts are licensed, so no task for them.
  Chapter 65 uses the committed OSAP data for published predictors and seeds the data-mined side.
- Planner checks built into the specs. Nagel & Xu's Livingston slopes (Table 4, Panel C: D/P 1.01 against 6.40 on
  realised returns; N-IP 5.62) give a test that the survey premium is far less sensitive to D/P. Di Tella et al.'s Table
  1 gives signs to test (bill-yield coefficient 2.747, above one; EBP −0.993) rather than levels, since our test assets
  differ. Gabaix et al. report results only in figures, so the specs forbid numbers read off a figure. Koijen & Yogo's
  diagonal Newton step is tested against a full-Jacobian solve and their "fewer than 100 steps".
- Reuse, not copies: `gmm`, `ols`, `minimize`, `solve`, `pca`, `crossSectionalRegression`, `famaMacBeth`,
  `shankenCorrection`, `sampleCovariance`, `betas`, `expandingForecasts`, `exponentialWeights`, `normalNormalUpdate`,
  `linearisationConstants`, `annualRealReturns`, `signalSummaries`, `simulateStrategySearch`, `strategyVolatility`,
  `useSeriesData`, and the existing `SMLPlot` and `MultipleTesting` components (optional props whose defaults keep
  chapters 7, 17, 29 and 58 as they are). No new generic helper is needed.
- Notation. Part XVII reuses many §3 letters: $\beta$, $\gamma$, $\lambda$, $\nu$, $\zeta$, $\delta$, $\epsilon$,
  $\rho$, $\mu$, $\theta$, $H$, $x$, $a$, $d$, $M$. The first library to merge opens a §3 table "Part XVII: frontier
  topics (Chapters 61–66)"; each library spec lists the clashes it meets (for example Koijen & Yogo's $\beta_{0,i}$
  against §3's exposures, Di Tella et al.'s $\gamma$ against risk aversion, Bordalo et al.'s $\alpha$ and $k$ against
  §3's $\rho$ and $\kappa$) and asks for a row with the clash and the paper's symbol.
- Lessons from earlier Parts, built into the specs: pdf pages, not printed ones (#205); tests under 30 seconds (#104);
  KaTeX in quiz strings; no sentence that sends the reader to the curriculum or style guide; readout rows that name
  what they count; readout lines that fit 360px and display math that fits 375px; plain `<details>` (#83); the
  `useTweened` guard (#120); every control mounted and enabled for the click-through (#166); report replication gaps
  instead of tuning; check a formula against the paper rather than trusting the spec (TASK-208's approximation). The
  sign-off lists plain-text chapter names that should now be links, and checks SC-7's count of 66 chapters.
- Owner review. The task spec asks for a manual owner-review task like TASK-029. The goal rules say plan tasks must not
  create "owner reads and approves" gates, and the README records the owner's 2026-10-23 decision, so the last task is
  an orchestrator read-through (`kind: gate`), as TASK-043 and TASK-044 did.
- Routes. Proposal format v1 cannot set routes; the goal's default route is claude opus high. Per the owner's routing
  rule, the orchestrator should write explicit routes after apply: claude opus high for the six libraries, the six
  chapters and the sign-off; for the data task, the TASK-045 spec says codex gpt-6.1-sol high while the owner's global
  rule says mechanical downloads go to claude haiku or sonnet. The orchestrator picks.
- Licence flag. The Board's terms for the excess bond premium file must be checked by the data worker; the spec blocks
  if redistribution is forbidden outright.

Where jobs ran: everything on this MacBook (`goal proposal check`, `goal check`, `goal graph`, the preview clone,
`pdftotext` on six papers, and downloads to `/tmp` of two Livingston workbooks, two Ken French zips, the EBP CSV and
the FRED `UNRATE` CSV to check the sources). Nothing read CRSP, option or tick data; nothing went to the cluster or the
CEMFI PC.

Verified revision: the proposal as committed in this PR, on `origin/main` at `0e6d1ff`; the checks above were run
there.

Proposed follow-ups:
- Monetary-policy shocks. Di Tella et al. trace the zero-beta rate's response to Romer–Romer and Nakamura–Steinsson
  shocks (pdf p. 34). Chapter 66 shows only the bill-yield coefficient. A later task could add a public shock series
  and the local projections.
- Other surveys. Nagel & Xu's individual-investor and CFO series would strengthen chapter 62; the CFO survey's
  historical data are posted by the Richmond Fed and Duke, but their terms need checking first.
