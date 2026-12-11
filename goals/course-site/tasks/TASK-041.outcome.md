# TASK-041 outcome: Plan: decompose M-15

## Acceptance

- [x] `goal check --json` reports no errors. Evidence: in this worktree it prints `"ok": true`, 0 issues of severity `error`, and exits 0. Its twelve warnings are older W104 notes on TASK-142, TASK-149 and TASK-153 to TASK-155; none comes from this proposal. `goal proposal check goals/course-site/proposals/TASK-041.yaml --goal course-site` prints `Proposal from TASK-041 is valid` and exits 0. That check validates, in memory, the plan as it will be after apply.
- [x] `goal graph` shows the new M-15 tasks with library and data tasks before chapter tasks and the owner-review task last. Evidence: the new tasks reach the live graph only after the orchestrator runs `goal proposal apply`. To preview, I rendered the seven projected specs and the link into a throwaway clone (`/tmp/t041-preview`), with the IDs apply should allocate (TASK-172 to TASK-178, in proposal order). There, `goal check --json --offline` reports `ok: true` with no error and no issue on a new task, and `goal graph --offline` exits 0 with this M-15 block:

  ```
  ▶  TASK-041  Plan: decompose M-15  [running]
  ◇   │  TASK-172  Library: SDF entropy, the entropy bound from mean log excess returns and the Alvarez–Jermann permanent-component bound  [ready]
  ○ │ │  TASK-173  Library: entropy across horizons for loglinear SDFs, horizon dependence in the data, and the habit, long-run-risk and jump models  [needs TASK-172]
  ○ │ │  TASK-176  Chapter 48: Horizon dependence  [needs TASK-173]
  │ │ │ ◇  TASK-174  Library: dividend strip prices and returns, put–call parity, the Lucas benchmark and Gormsen's two-factor equity term structure  [ready]
  │ │ │ ○  TASK-177  Chapter 49: Dividend strips and the equity term structure  [needs TASK-174]
  │ ○ │ │  TASK-175  Chapter 47: Entropy bounds  [needs TASK-172]
  ○   │  TASK-178  Orchestrator reads Part XIII and signs it off  [needs TASK-175, TASK-176, TASK-177]
  ○  TASK-042  Plan: decompose M-16  [needs TASK-041, TASK-175]
  ```

  (Edge-only lines trimmed; the full block is in the PR description.) Each library comes before the chapters that use it. The sign-off task is last: it depends on all three chapters. There is no data task (see Summary).
- [x] Every chapter of Part XIII (47, 48, 49) has exactly one chapter task. Evidence: in the proposal, `chapter-47` writes `47-entropy-bounds.mdx`, `chapter-48` writes `48-horizon-dependence.mdx` and `chapter-49` writes `49-dividend-strips-and-the-equity-term-structure.mdx`. No other task writes a chapter.

## Summary

What: `goals/course-site/proposals/TASK-041.yaml`. It adds seven M-15 tasks and one link. Every spec is filled and has no template lines.

| Ref (projected ID) | Kind | After | Delivers |
|---|---|---|---|
| `lib-entropy` (TASK-172) | library | — | `src/lib/finance/entropy.ts`: lognormal and jump entropy, entropy from cumulants, the entropy bound from mean log excess returns (market and 25 portfolios), long-bond returns from the Svensson curve, and the Alvarez–Jermann bound on the permanent part |
| `lib-horizon` (TASK-173) | library | lib-entropy | `src/lib/finance/horizonDependence.ts`: entropy across horizons for a moving-average log SDF, the Vasicek calibration, model presets (power utility, long-run risk, ratio and difference habits, Campbell–Cochrane, jumps) and $H(n)$ in the data |
| `lib-dividend-strips` (TASK-174) | library | — | `src/lib/finance/dividendStrips.ts`: Lucas strip prices, put–call parity and futures pricing of the short-term asset, a seeded option chain, Gormsen's two-factor model with its loadings, premia, yields and simulation, and a Shiller cycle map |
| `chapter-47` (TASK-175) | chapter | lib-entropy | `EntropyBound`, a `lognormal` preset of `HJBound`, the `entropySample.ts` hook |
| `chapter-48` (TASK-176) | chapter | lib-horizon | `HorizonDependence`, the `horizonSample.ts` hook |
| `chapter-49` (TASK-177) | chapter | lib-dividend-strips | `DividendStrips` and the Part XIII bridge |
| `part-13-signoff` (TASK-178) | gate | chapters 47, 48, 49 | read-through report; the orchestrator signs off by merging |

Link: `TASK-042` (Plan: decompose M-16) also waits on `chapter-47`, the first Part XIII chapter.

How:
- Data. No data task.
  - Chapter 47 needs equity and long-bond returns. `ff3-monthly` and `ff25-size-bm-monthly` give the market and the high-mean portfolios. Long-bond holding returns at 25 and 29 years (Alvarez & Jermann's maturities) come from `gsw-svensson-parameters` through `gswMonthlyCurve`, which already exists. The curriculum names `gsw-zero-coupon`; it has only whole years, so a one-month holding return cannot be built from it. The chapter reports the switch.
  - Chapter 48 needs mean yield spreads from one month to ten years. Again `gsw-svensson-parameters` gives every monthly maturity.
  - Chapter 49 needs strip prices. They come from licensed CBOE option quotes and dividend futures, which the course does not have; the "Data wanted later" table already lists them. van Binsbergen, Brandt & Koijen's AER article has a dataset entry tied to its DOI, but I could not confirm its contents or terms, and its strip series derive from licensed data. So, as `docs/CURRICULUM.md` says, the chapter uses seeded simulations, plus `shiller-monthly` (through the existing `useValuation`) for the cycle. If the owner later supplies or clears that dataset, one data task can add it.
- Libraries. Two chains start at once: `lib-entropy` and `lib-dividend-strips`. `lib-horizon` waits for `lib-entropy` because it reuses the jump entropy and the entropy bound; without the link it would copy them. The longest chain is library → library → chapter → sign-off: 4 nodes, as in Part XII.
  - What is reused, not copied: `entropy` (`optionBound.ts`), `hjBoundSharpe`, `svenssonYield`, `gswMonthlyCurve`, the Newey–West code of `ols.ts`, `meanStandardError`, the quadrature, `habitLogSdf` and `campbellCochraneParameters` (as a test of the Campbell–Cochrane entropy), `blackScholes`, `shillerValuation`, `useSeriesData`, `useValuation` and the RNG helpers.
  - Tests use exact identities and the papers' own numbers: lognormal entropy against quadrature, eq. (10) of Backus, Chernov & Zin against bond prices from the pricing recursion, the Vasicek calibration of pdf p. 10, the entropies and 60-month horizon dependence of Tables 2–4, put–call parity recovering a planted strip price, the closed form of $B^z_n$, $\mathbb{E}_t[M_{t+1}] = e^{-r^f}$, and the signs that Gormsen states for his loadings and premia. Each library outcome sets our numbers next to the paper's tables, marked as theirs, and says why they differ.
- Notation. Part XIII's papers reuse many §3 letters: $m$ and $r$ for gross values, $M^T$ (with $T$ the sample size), $A_j$ (the affine intercept $A_n$), the lag operator $B$ (the beta matrix and $B_n$), $\rho$, $\alpha$, $\beta$, $\theta$, $h$, $\delta$, Gormsen's $x_t$, $z_t$, $A_n$, $B^x_n$, $\lambda_d$, and the curriculum's own $P^{(n)}_t$ and $e^{(n)}_t$ (a zero-coupon bond price and a residual in §3). The first library adds a new §3 table, "Part XIII: entropy, horizons and dividend strips (Chapters 47–49)"; each library spec lists the clashes it meets, suggests a fix, and requires a row with the clash and the paper's symbol.
- Lessons from Parts XI and XII, built into the specs:
  - The Part XI sign-off found chapters that named each other in plain text (TASK-168) and quiz symbols written in Unicode (TASK-171). Each chapter spec now asks for KaTeX in quiz strings, and the sign-off must list every plain-text chapter name that should now be a link.
  - Readout lines that wrap on the phone and display math that scrolls sideways: each chapter spec asks for short readout lines at 360px and math broken to fit 375px.
  - Issues #83 (no `<Details>` component) and #120 (`useTweened` overshoot) are still open (checked today); each chapter spec carries the workaround.
  - Issue #139 (11 missing GSW months) would break one-month holding returns; `lib-entropy` must skip pairs that straddle a gap and report the count.
  - Chapter 47 edits a shared widget (`HJBound`); its spec and the sign-off require the screenshots and click-through of chapters 8 and 35.
  - Chapter 49 closes the Part with the three-line bridge and the next-Part sentence.
- Readings by absolute path, all in `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/`. All four outline readings for Week 7 are present. I opened each with `pdftotext -layout` and checked the pages the specs cite.
  - `BackusChernovZin2014.pdf` is the working paper of 11 July 2011; printed page = pdf page − 1. It calls horizon dependence "time dependence"; the chapter 48 spec keeps the curriculum's name. Its text (pdf p. 19) and Table 3 (pdf p. 46) give two values for the ratio habit's $T(60)$, −0.0025 and −0.0086; the library spec asks which the formula gives.
  - `AlvarezJermann2005.pdf` is the published *Econometrica* article behind a JSTOR cover sheet; journal page = pdf page + 1975. The scan cuts off the right margin of many lines (Proposition 3 on pdf p. 10 is unreadable), so the specs allow only what can be read whole and drop the transitory-component bound.
  - `VanBinsbergenBrandtKoijen2012.pdf` is NBER working paper 16455 (October 2010); printed page = pdf page − 2.
  - `Gormsen2021.pdf` is the published *Journal of Finance* article; journal page = pdf page + 1958. Table X (pdf p. 31) gives the model's estimates and fixed values.
  - Missing readings: none for Part XIII.
- Where jobs run. Every task is small work on committed files or seeded simulations, seconds, so all run on the MacBook. No task reads CRSP, option or tick data. Each spec says so. This planning task ran only on the MacBook (reading, `goal` checks).

Deviations:
- No owner-review task. The spec asks for a `delivery: manual` task in which the owner reads Part XIII. The owner rule of 2026-10-23 (in `goal rules`) forbids "owner reads and approves" gates. So `part-13-signoff` is a `kind: gate` read-through that the orchestrator signs off, as TASK-167 does for Part XII. It is last in the graph.
- `lib-horizon` waits on `lib-entropy`. The spec asks to keep the graph wide; the link stops a second copy of the jump entropy and the entropy bound, and the longest chain stays at 4 nodes.
- Routes. The proposal format has no `route` field, and planning workers may not run `goal route`. `policy.default_route` is claude opus high, which suits all three libraries and all three chapters (owner routing rule: chapters, widgets and their maths libraries). There is no data task, so no codex or sonnet route is needed. The gate takes the policy's gate route.
- Chapter 49's data line names `shiller-monthly` and "simulated (seeded)"; the spec keeps both and adds no dataset.

Verified revision: the proposal at this PR's head, on top of `origin/main` e56fc0c. TASK-171 is the highest ID there, so the projected IDs TASK-172 to TASK-178 hold if nothing else is added first.
