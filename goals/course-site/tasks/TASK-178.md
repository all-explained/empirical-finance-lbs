---
id: TASK-178
title: Orchestrator reads Part XIII and signs it off
milestone: M-15
state: approved
depends_on: [TASK-175, TASK-176, TASK-177]
delivery: pr
kind: gate
---

## Why


SC-7 and M-15. The orchestrator judges how Part XIII reads before Part XIV builds on it. No owner approval is needed (owner decision, 2026-10-23).

## Scope


A read-through of chapters 47, 48 and 49 (entropy bounds, horizon dependence and dividend strips) on merged `main`, delivered as a report in this task's outcome. The worker changes no chapter, widget, library or doc; the only file in the PR is this task's outcome file under `goals/course-site/tasks/`.

1. Run the Verify commands and paste their tails in the outcome.
2. Read each chapter in the browser (`npm run dev`, then `http://localhost:4321/empirical-finance-lbs/`) in both themes at desktop and 360px width, and use every widget control.
3. Judge four things and write one short section on each: does the voice work for a reader who starts from zero, at the Part's ●●● level (`docs/STYLE_GUIDE.md` §1); does each widget teach what its caption says; do the chapters reuse the shared widgets and libraries without forking them (entropy only in `entropy.ts`, reused by `horizonDependence.ts`; the Svensson curve only in `bonds.ts`; one hook per dataset; the `lognormal` preset of `HJBound` leaves chapters 8 and 35 as they were) and share the Part XIII rows of §3 (report any duplicate loading code and any symbol used two ways, such as $L$, $M^P$, $A_j$ or $A_n$, $B$, $\rho$, $\theta$, $x_t$, $z_t$ or $P^{(n)}_t$); does Part XIII read in one voice, follow from Part XII and lead to Part XIV, with every sentence about another chapter true of the merged site. Chapters were written in parallel and may name another Part XIII chapter by title where it was not merged yet: list each such place, since it should now be a link.
4. End with `## Sign-off`: either "Part XIII reads well" or a numbered list of changes, each naming the chapter, the file and the fix.

The orchestrator reads the report and the chapters. It signs off by merging this PR. Each listed change becomes a new M-15 task routed to claude opus high, and the orchestrator merges this PR only after those changes are merged.

Where jobs run: build, screenshots and click-through on the MacBook; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots` and `npm run clickthrough` pass for `47-entropy-bounds`, `48-horizon-dependence`, `49-dividend-strips-and-the-equity-term-structure`, `08-euler-equation-and-sdf` and `35-equity-premium-and-risk-free-rate-puzzles`.
- The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a `## Sign-off` section with "Part XIII reads well" or a numbered list of changes.
- `git diff --name-only origin/main` lists only this task's outcome file.

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 47-entropy-bounds
npm run screenshots -- 48-horizon-dependence
npm run screenshots -- 49-dividend-strips-and-the-equity-term-structure
npm run screenshots -- 08-euler-equation-and-sdf
npm run screenshots -- 35-equity-premium-and-risk-free-rate-puzzles
npm run clickthrough -- 47-entropy-bounds
npm run clickthrough -- 48-horizon-dependence
npm run clickthrough -- 49-dividend-strips-and-the-equity-term-structure
npm run clickthrough -- 08-euler-equation-and-sdf
npm run clickthrough -- 35-equity-premium-and-risk-free-rate-puzzles
git diff --name-only origin/main
