---
id: TASK-225
title: Orchestrator reads Part XVII and signs it off
milestone: M-19
state: approved
depends_on: [TASK-219, TASK-220, TASK-221, TASK-222, TASK-223, TASK-224, TASK-210]
delivery: pr
kind: gate
---

## Why


SC-7 and M-19. The orchestrator judges how Part XVII reads and checks that all 66 chapters exist. No owner approval is needed (owner decision, 2026-10-23, and the goal rule that plan tasks create no owner approval gates). It also waits for chapter 60, whose closing bridge leads into chapter 61.

## Scope


A read-through of chapters 61 to 66 (demand systems, subjective risk premia, belief overreaction and the stock market, asset embeddings, does peer review help predict returns, and the zero-beta rate) on merged `main`, delivered as a report in this task's outcome. The worker changes no chapter, widget, library or doc; the only file in the PR is this task's outcome file under `goals/course-site/tasks/`.

1. Run the Verify commands and paste their tails in the outcome.
2. Read each chapter in the browser (`npm run dev`, then `http://localhost:4321/empirical-finance-lbs/`) in both themes at desktop and 360px width, and use every widget control.
3. Judge four things and write one short section on each: does the voice work for a reader who starts from zero, at the Part's ●●● level (`docs/STYLE_GUIDE.md` §1); does each widget teach what its caption says; do the chapters reuse the shared widgets and libraries without forking them (one `SMLPlot` whose chapter 7, 17 and 58 views are unchanged; one `MultipleTesting` whose chapter 29 view is unchanged; two-pass tests through `crossSection.ts`; GMM through `gmm.ts`; regressions through `ols.ts`; the Campbell–Shiller constants only in `presentValue.ts`; the normal–normal update only in `bayes.ts`; no duplicate loading code) and share the Part XVII rows of §3 (report any symbol used two ways, such as $\beta$, $\gamma$, $\lambda$, $\nu$, $\zeta$, $\delta$, $\epsilon$, $\rho$, $\mu$, $\theta$, $H$, $x$ or $a$); does Part XVII read in one voice, follow from Part XVI, and close the course, with every sentence about another chapter true of the merged site. Chapters were written in parallel and may name another Part XVII chapter by title where it was not merged yet: list each such place, since it should now be a link. List any sentence that sends the reader to "the curriculum" or "the style guide", and any readout row whose label does not name what it counts.
4. Confirm that the course is complete: `ls src/content/chapters/*.mdx | wc -l` prints 66 (SC-7).
5. End with `## Sign-off`: either "Part XVII reads well" or a numbered list of changes, each naming the chapter, the file and the fix.

The orchestrator reads the report and the chapters. It signs off by merging this PR. Each listed change becomes a new M-19 task routed to claude opus high, and the orchestrator merges this PR only after those changes are merged.

Where jobs run: build, screenshots and click-through on the MacBook; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass on merged `main`; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots` and `npm run clickthrough` pass for `61-demand-systems`, `62-subjective-risk-premia`, `63-belief-overreaction-and-the-stock-market`, `64-asset-embeddings`, `65-does-peer-review-help-predict-returns`, `66-the-zero-beta-rate`, `07-mean-variance-and-the-capm`, `17-cross-sectional-regressions-and-fama-macbeth`, `29-multiple-testing` and `58-intermediary-asset-pricing`.
- `ls src/content/chapters/*.mdx | wc -l` prints 66.
- The outcome holds the four judgements, the list of plain-text chapter names that should be links, and a `## Sign-off` section with "Part XVII reads well" or a numbered list of changes.
- `git diff --name-only origin/main` lists only this task's outcome file.

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 61-demand-systems
npm run screenshots -- 62-subjective-risk-premia
npm run screenshots -- 63-belief-overreaction-and-the-stock-market
npm run screenshots -- 64-asset-embeddings
npm run screenshots -- 65-does-peer-review-help-predict-returns
npm run screenshots -- 66-the-zero-beta-rate
npm run screenshots -- 07-mean-variance-and-the-capm
npm run screenshots -- 17-cross-sectional-regressions-and-fama-macbeth
npm run screenshots -- 29-multiple-testing
npm run screenshots -- 58-intermediary-asset-pricing
npm run clickthrough -- 61-demand-systems
npm run clickthrough -- 62-subjective-risk-premia
npm run clickthrough -- 63-belief-overreaction-and-the-stock-market
npm run clickthrough -- 64-asset-embeddings
npm run clickthrough -- 65-does-peer-review-help-predict-returns
npm run clickthrough -- 66-the-zero-beta-rate
npm run clickthrough -- 07-mean-variance-and-the-capm
npm run clickthrough -- 17-cross-sectional-regressions-and-fama-macbeth
npm run clickthrough -- 29-multiple-testing
npm run clickthrough -- 58-intermediary-asset-pricing
ls src/content/chapters/*.mdx | wc -l
git diff --name-only origin/main
