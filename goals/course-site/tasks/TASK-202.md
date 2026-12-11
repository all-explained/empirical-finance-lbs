---
id: TASK-202
title: Orchestrator reads Part XV and signs it off
milestone: M-17
state: approved
depends_on: [TASK-199, TASK-200, TASK-201]
delivery: pr
kind: gate
---

## Why


SC-7 and M-17. The orchestrator judges how Part XV reads before Part XVI builds on it. No owner approval is needed (owner decision, 2026-10-23, and the goal rule that plan tasks create no owner approval gates).

## Scope


A read-through of chapters 55 to 57 (mutual funds in equilibrium, measuring skill, and agency, benchmarking and indexing) on merged `main`, delivered as a report in this task's outcome. The worker changes no chapter, widget, library or doc; the only file in the PR is this task's outcome file under `goals/course-site/tasks/`.

1. Run the Verify commands and paste their tails in the outcome.
2. Read each chapter in the browser (`npm run dev`, then `http://localhost:4321/empirical-finance-lbs/`) in both themes at desktop and 360px width, and use every widget control.
3. Judge four things and write one short section on each: does the voice work for a reader who starts from zero, at the Part's ●● level (`docs/STYLE_GUIDE.md` §1); does each widget teach what its caption says; do the chapters reuse the shared widgets and libraries without forking them (the Berk–Green economy only in `fundFlows.ts`, reused by `skill.ts`; learning through `bayes.ts`; regressions through `ols.ts`; one `AlphaBars` component whose chapter 16 copies are unchanged; no duplicate loading code) and share the Part XV rows of §3 (report any symbol used two ways, such as $q$, $\alpha$, $f$, $c$, $\theta$, $\tau$, $h$, $V$ or $S$); does Part XV read in one voice, follow from Part XIV and lead to Part XVI, with every sentence about another chapter true of the merged site. Chapters were written in parallel and may name another Part XV chapter by title where it was not merged yet: list each such place, since it should now be a link. List any sentence that sends the reader to "the curriculum" or "the style guide", and any readout row whose label does not name what it counts.
4. End with `## Sign-off`: either "Part XV reads well" or a numbered list of changes, each naming the chapter, the file and the fix.

The orchestrator reads the report and the chapters. It signs off by merging this PR. Each listed change becomes a new M-17 task routed to claude opus high, and the orchestrator merges this PR only after those changes are merged.

Where jobs run: build, screenshots and click-through on the MacBook; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots` and `npm run clickthrough` pass for `55-mutual-funds-in-equilibrium`, `56-measuring-skill`, `57-agency-benchmarking-and-indexing` and `16-time-series-tests-and-grs`.
- The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a `## Sign-off` section with "Part XV reads well" or a numbered list of changes.
- `git diff --name-only origin/main` lists only this task's outcome file.

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 55-mutual-funds-in-equilibrium
npm run screenshots -- 56-measuring-skill
npm run screenshots -- 57-agency-benchmarking-and-indexing
npm run screenshots -- 16-time-series-tests-and-grs
npm run clickthrough -- 55-mutual-funds-in-equilibrium
npm run clickthrough -- 56-measuring-skill
npm run clickthrough -- 57-agency-benchmarking-and-indexing
npm run clickthrough -- 16-time-series-tests-and-grs
git diff --name-only origin/main
