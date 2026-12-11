---
id: TASK-211
title: Orchestrator reads Part XVI and signs it off
milestone: M-18
state: approved
depends_on: [TASK-208, TASK-209, TASK-210]
delivery: pr
kind: gate
---

## Why


SC-7 and M-18. The orchestrator judges how Part XVI reads before Part XVII builds on it. No owner approval is needed (owner decision, 2026-10-23, and the goal rule that plan tasks create no owner approval gates).

## Scope


A read-through of chapters 58 to 60 (intermediary asset pricing, slow-moving capital and liquidity spirals, and CIP violations and capital regulation) on merged `main`, delivered as a report in this task's outcome. The worker changes no chapter, widget, library or doc; the only file in the PR is this task's outcome file under `goals/course-site/tasks/`.

1. Run the Verify commands and paste their tails in the outcome.
2. Read each chapter in the browser (`npm run dev`, then `http://localhost:4321/empirical-finance-lbs/`) in both themes at desktop and 360px width, and use every widget control.
3. Judge four things and write one short section on each: does the voice work for a reader who starts from zero, at the Part's ●●● level (`docs/STYLE_GUIDE.md` §1); does each widget teach what its caption says; do the chapters reuse the shared widgets and libraries without forking them (the He–Krishnamurthy economy only in `intermediaryModel.ts`; two-pass tests through `crossSection.ts`; one `SMLPlot` component whose chapter 7 and 17 views are unchanged; regressions through `ols.ts`; no duplicate loading code) and share the Part XVI rows of §3 (report any symbol used two ways, such as $m$, $\eta$, $\Lambda$, $W$, $x$, $y$, $\theta$, $\rho$, $q$, $S$ or $\kappa$); does Part XVI read in one voice, follow from Part XV and lead to Part XVII, with every sentence about another chapter true of the merged site. Chapters were written in parallel and may name another Part XVI chapter by title where it was not merged yet: list each such place, since it should now be a link. List any sentence that sends the reader to "the curriculum" or "the style guide", and any readout row whose label does not name what it counts.
4. End with `## Sign-off`: either "Part XVI reads well" or a numbered list of changes, each naming the chapter, the file and the fix.

The orchestrator reads the report and the chapters. It signs off by merging this PR. Each listed change becomes a new M-18 task routed to claude opus high, and the orchestrator merges this PR only after those changes are merged.

Where jobs run: build, screenshots and click-through on the MacBook; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots` and `npm run clickthrough` pass for `58-intermediary-asset-pricing`, `59-slow-moving-capital-and-liquidity-spirals`, `60-cip-violations-and-capital-regulation`, `07-mean-variance-and-the-capm` and `17-cross-sectional-regressions-and-fama-macbeth`.
- The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a `## Sign-off` section with "Part XVI reads well" or a numbered list of changes.
- `git diff --name-only origin/main` lists only this task's outcome file.

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 58-intermediary-asset-pricing
npm run screenshots -- 59-slow-moving-capital-and-liquidity-spirals
npm run screenshots -- 60-cip-violations-and-capital-regulation
npm run screenshots -- 07-mean-variance-and-the-capm
npm run screenshots -- 17-cross-sectional-regressions-and-fama-macbeth
npm run clickthrough -- 58-intermediary-asset-pricing
npm run clickthrough -- 59-slow-moving-capital-and-liquidity-spirals
npm run clickthrough -- 60-cip-violations-and-capital-regulation
npm run clickthrough -- 07-mean-variance-and-the-capm
npm run clickthrough -- 17-cross-sectional-regressions-and-fama-macbeth
git diff --name-only origin/main
