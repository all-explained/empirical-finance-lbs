---
id: TASK-195
title: Orchestrator reads Part XIV and signs it off
milestone: M-16
state: approved
depends_on: [TASK-190, TASK-191, TASK-192, TASK-193, TASK-194]
delivery: pr
kind: gate
---

## Why


SC-7 and M-16. The orchestrator judges how Part XIV reads before Part XV builds on it. No owner approval is needed (owner decision, 2026-10-23).

## Scope


A read-through of chapters 50 to 54 (Bayes updating, learning and portfolio choice, learning about consumption, learning in high dimensions, and experience and overreaction) on merged `main`, delivered as a report in this task's outcome. The worker changes no chapter, widget, library or doc; the only file in the PR is this task's outcome file under `goals/course-site/tasks/`.

1. Run the Verify commands and paste their tails in the outcome.
2. Read each chapter in the browser (`npm run dev`, then `http://localhost:4321/empirical-finance-lbs/`) in both themes at desktop and 360px width, and use every widget control.
3. Judge four things and write one short section on each: does the voice work for a reader who starts from zero, at the Part's ●●–●●● level (`docs/STYLE_GUIDE.md` §1); does each widget teach what its caption says; do the chapters reuse the shared widgets and libraries without forking them (posterior, t distribution and Kalman filter only in `bayes.ts`, reused by `bayesPortfolio.ts`, `consumptionLearning.ts`, `bigDataLearning.ts` and `expectations.ts`; one hook per dataset; the `bayes` preset of `OOSRace` leaves chapter 13 as it was) and share the Part XIV rows of §3 (report any duplicate loading code and any symbol used two ways, such as $K_t$, $\tau$, $\theta$, $\lambda$, $\rho$, $\psi$, $J$, $X$, $g$, $w$, $F_t$ or $\Sigma$); does Part XIV read in one voice, follow from Part XIII and lead to Part XV, with every sentence about another chapter true of the merged site. Chapters were written in parallel and may name another Part XIV chapter by title where it was not merged yet: list each such place, since it should now be a link. List any sentence that sends the reader to "the curriculum" or "the style guide", and any readout row whose label does not name what it counts.
4. End with `## Sign-off`: either "Part XIV reads well" or a numbered list of changes, each naming the chapter, the file and the fix.

The orchestrator reads the report and the chapters. It signs off by merging this PR. Each listed change becomes a new M-16 task routed to claude opus high, and the orchestrator merges this PR only after those changes are merged.

Where jobs run: build, screenshots and click-through on the MacBook; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots` and `npm run clickthrough` pass for `50-bayes-updating-and-priors`, `51-learning-and-portfolio-choice`, `52-learning-about-consumption-dynamics`, `53-learning-in-high-dimensions`, `54-experience-expectations-and-overreaction` and `13-out-of-sample-predictability`.
- The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a `## Sign-off` section with "Part XIV reads well" or a numbered list of changes.
- `git diff --name-only origin/main` lists only this task's outcome file.

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 50-bayes-updating-and-priors
npm run screenshots -- 51-learning-and-portfolio-choice
npm run screenshots -- 52-learning-about-consumption-dynamics
npm run screenshots -- 53-learning-in-high-dimensions
npm run screenshots -- 54-experience-expectations-and-overreaction
npm run screenshots -- 13-out-of-sample-predictability
npm run clickthrough -- 50-bayes-updating-and-priors
npm run clickthrough -- 51-learning-and-portfolio-choice
npm run clickthrough -- 52-learning-about-consumption-dynamics
npm run clickthrough -- 53-learning-in-high-dimensions
npm run clickthrough -- 54-experience-expectations-and-overreaction
npm run clickthrough -- 13-out-of-sample-predictability
git diff --name-only origin/main
