# TASK-043 outcome: Plan: decompose M-17

## Acceptance

- [x] `goal check --json` reports no errors. Evidence: in this worktree it prints `"ok": true`, 15 issues, 0 of
  severity `error`, and exits 0. The 15 are older W104 warnings on TASK-142, TASK-149, TASK-153 to TASK-155 and
  TASK-167; none comes from this proposal. `goal proposal check goals/course-site/proposals/TASK-043.yaml --goal
  course-site` prints `Proposal from TASK-043 is valid` and exits 0. That check validates, in memory, the plan as it
  will be after apply.
- [x] `goal graph` shows the new M-17 tasks with library and data tasks before chapter tasks and the owner-review task
  last. Evidence: the new tasks reach the live graph only after the orchestrator runs `goal proposal apply`. To
  preview, I rendered the seven projected specs and the link into a throwaway clone (`/tmp/t043-preview`), with the
  IDs apply should allocate (TASK-196 to TASK-202, in proposal order). There, `goal check --json --offline` reports
  `ok: true` with the same 15 old warnings and no issue on a new task, and `goal graph --offline` exits 0 with this
  M-17 block:

  ```
      ▶  TASK-043  Plan: decompose M-17  [running]
  ◇   │  TASK-196  Library: the Berk–Green fund economy, learning about skill, fund size, flows and survival  [ready]
  ○ │ │  TASK-197  Library: value added, gross and net alpha, tradable benchmarks with unequal lives, and persistence sorts on a seeded fund panel  [needs TASK-196]
  ○ │ │  TASK-200  Chapter 56: Measuring skill  [needs TASK-197]
  │ │ │ ◇  TASK-198  Library: benchmarked demand and prices, index weights at a size cut-off, and sharp and fuzzy regression discontinuity  [ready]
  │ │ │ ○  TASK-201  Chapter 57: Agency, benchmarking and indexing  [needs TASK-198]
  │ ○ │ │  TASK-199  Chapter 55: Mutual funds in equilibrium  [needs TASK-196]
  ○   │  TASK-202  Orchestrator reads Part XV and signs it off  [needs TASK-199, TASK-200, TASK-201]
      ○  TASK-044  Plan: decompose M-18  [needs TASK-043, TASK-199]
  ```

  (Edge-only lines trimmed.) Each library comes before the chapter that uses it. The read-through task is last: it
  depends on all three chapters. There is no data task (see Summary).
- [x] Every chapter of Part XV (55, 56, 57) has exactly one chapter task. Evidence: in the proposal, `chapter-55`
  writes `55-mutual-funds-in-equilibrium.mdx`, `chapter-56` writes `56-measuring-skill.mdx` and `chapter-57` writes
  `57-agency-benchmarking-and-indexing.mdx`. No other task writes a chapter.

## Summary

What: `goals/course-site/proposals/TASK-043.yaml`. It adds seven M-17 tasks and one link. Every spec is filled and
has no template lines.

| Ref (projected ID) | Kind | After | Delivers |
|---|---|---|---|
| `lib-fund-flows` (TASK-196) | library | — | `src/lib/finance/fundFlows.ts`: Berk & Green's economy with costs, fund size, active and indexed money, learning about skill through `normalNormalPath`, flows (eq. 43 and the constrained cases), liquidation, survival (Propositions 3–4) and expected flows by age (Figure 1), seeded funds and cohorts; opens the §3 Part XV table |
| `lib-skill` (TASK-197) | library | lib-fund-flows | `src/lib/finance/skill.ts`: value added, gross and net alpha, the benchmark from index funds with unequal lives (Appendix A), the factor benchmark, the skill ratio, persistence sorts, and a seeded monthly fund panel from the Berk–Green economy |
| `lib-benchmarking` (TASK-198) | library | — | `src/lib/finance/benchmarking.ts` and `src/lib/stats/rd.ts`: benchmarked demand, a CARA–normal equilibrium with benchmarked money, index weights at the cut-off, a seeded Russell-style cross-section; local-polynomial sharp and fuzzy RD, bandwidth paths, binned means and counts |
| `chapter-55` (TASK-199) | chapter | lib-fund-flows | `BerkGreen` |
| `chapter-56` (TASK-200) | chapter | lib-skill | `ValueAdded`, and an `AlphaBars` preset with CAPM, FF3, Carhart and FF5 |
| `chapter-57` (TASK-201) | chapter | lib-benchmarking | `BenchmarkDemand`, `RDPlot` and the Part XVI bridge |
| `part-15-signoff` (TASK-202) | gate | chapters 55–57 | read-through report; the orchestrator signs off by merging |

Link: `TASK-044` (Plan: decompose M-18) also waits on `chapter-55`, the first Part XV chapter.

How:
- Readings. All three Part XV readings are in `source/papers/` (`BerkGreen2004.pdf`, `BerkVanBinsbergen2015.pdf`,
  `ChangHongLiskovich2015.pdf`, all NBER working papers with printed page = pdf page − 2). I read the model,
  calibration and results pages of each and name them in the specs. Two inputs are missing and the specs forbid
  facts from them: the benchmarked-demand models behind the curriculum's $\theta = \tfrac1\gamma\Sigma^{-1}\mu +
  c\,w_B$ (Brennan; Basak & Pavlova), so the library derives the demand from a stated objective; and Lee & Lemieux's
  rule-of-thumb bandwidth, so the library reports estimates across bandwidths instead of picking one.
- Data. No data task. Chapter 55 is a seeded simulation, as the curriculum says. Chapter 56's fund data (CRSP Mutual
  Fund Database) and chapter 57's Russell membership are licensed and not supplied, and the curriculum's "Data
  wanted later" table lists both as licensed, so both chapters use seeded simulations, as the task spec asks.
  Chapter 56's `AlphaBars` preset uses the committed `ff3-monthly`, `ff5-monthly`, `mom-monthly` and
  `ff25-size-bm-monthly`.
- One economy, two chapters. The skill library builds its seeded panel from the Berk–Green economy rather than from
  arbitrary random funds. In that world net alpha is zero and does not persist while value added is positive and
  does: chapter 56's main lesson, shown on data whose truth is known. The cost is one chain of four nodes
  (library → library → chapter → sign-off), as in Parts XII to XIV.
- RD and benchmarking in one task. Chapter 57 is the only user of both, and the seeded cut-off economy needs the RD
  estimator for its own tests. One task touching two files avoids a second chain link.
- Reuse, not copies: `normalNormalPath` (Berk & Green's eq. 28 is normal–normal updating), `ols`,
  `timeSeriesRegressions`, `grs`, `modelPanel`, `tangencyWeights`, the quadrature, root finder, normal CDF and RNG
  helpers, `useSeriesData`, and the one `AlphaBars` component (a `models` prop whose default keeps chapter 16 as it
  is; chapter 56 must run chapter 16's screenshots and click-through).
- Paper slips the specs flag: Berk & Green's Figure 1 and Figure 4 captions misname $\phi_0$ and $\bar\phi$ (Table 1 is
  right); Chang, Hong & Liskovich's introduction says 5.6% where the text of Table 4 says 0.05. The curriculum says
  net alpha shrinks "to zero" in chapter 55; in the model the expected net alpha is zero at every date, so the chapter
  spec asks the writer to say what shrinks instead and to report the mismatch.
- Notation. The Part XV papers reuse many §3 letters: $q$, $\gamma$ (Berk & Green's prior precision), $\omega$,
  $\phi$, $f$, $F$, $C$, $c$, $a$, $h$, $r$, $V$, $S$, $\theta$, $\lambda$, $\tau$, $x$, $D$, $p$. The first library to
  merge adds a §3 table "Part XV: asset management (Chapters 55–57)"; each library spec lists the clashes it meets
  and asks for a row with the clash and the paper's symbol. The two libraries that start at once both handle the case
  where the other has already added the table.
- Lessons from earlier Parts, built into the specs: KaTeX in quiz strings (TASK-171); no sentence that sends the reader
  to the curriculum or style guide (TASK-181); readout rows that name what they count (TASK-183); readout lines that
  fit 360px and display math that fits 375px; plain `<details>` (#83); the `useTweened` guard (#120); and, from
  chapter 50's outcome and issue #166, keep every widget control mounted and enabled so the click-through reaches
  all of them. The sign-off lists plain-text chapter names that should now be links (TASK-168, TASK-179, TASK-178's
  item 1).
- Owner review. The task spec asks for a manual owner-review task like TASK-029. The goal rules say plan tasks must
  not create "owner reads and approves" gates, and the README records the owner's 2026-10-23 decision, so the last
  task is an orchestrator read-through (`kind: gate`), as TASK-042 did for Part XIV.
- Routes. Proposal format v1 cannot set routes. The goal's `default_route` is `claude:opus:high`, which matches the
  spec for libraries and chapters. With no data task, no codex route is needed. The orchestrator may write explicit
  routes after apply, as the owner's routing rule asks.

Where jobs ran: everything on this MacBook (`goal proposal check`, `goal check`, `goal graph`, the preview clone,
`pdftotext` on three papers). Nothing read CRSP, option or tick data; nothing went to the cluster or the CEMFI PC.

Verified revision: the proposal as committed in this PR, branched from `origin/main` at `af88400`.

Proposed follow-ups:
- A real-data addition to chapter 57: a reduced-form RD of June returns on end-of-May size rank around 1000, as
  binned portfolio means from the CRSP daily file (aggregates only, allowed by the README). Chang, Hong & Liskovich
  rank with Compustat shares (pdf p. 9), so a CRSP-only rank is a fuzzier proxy, and the job would run on the
  cluster. Not planned here, because the spec adds no data task where the curriculum names a seeded simulation.
