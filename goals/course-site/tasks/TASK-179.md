---
id: TASK-179
title: 'Part XII fix: link the chain of chapters 42 to 46'
milestone: M-14
state: approved
depends_on: []
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Part XII chapters name each other in plain text although all are on the site. Source: TASK-167 outcome, Sign-off. SC-7, M-14.

## Scope

Make each chapter title a link in the form the other chapters use, `[Chapter 44](/empirical-finance-lbs/chapters/44-pricing-the-term-structure-with-linear-regressions/)`: in `42-level-slope-curvature-and-bond-risk-premia.mdx` Next up (about line 255), `43-affine-term-structure-models.mdx` (about line 364), `44-pricing-the-term-structure-with-linear-regressions.mdx` (about line 337), `45-spanned-and-unspanned-factors.mdx` (about line 292), and `46-the-convenience-yield-of-treasuries.mdx` "Part XII in three lines" (about lines 305-309). Leave Chapter 46's mention of Chapter 47 as plain text. Out of scope: other prose.

## Acceptance

- Every listed mention of an existing chapter is a working link.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 42 to 46.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 42-level-slope-curvature-and-bond-risk-premia
npm run screenshots -- 43-affine-term-structure-models
npm run screenshots -- 44-pricing-the-term-structure-with-linear-regressions
npm run screenshots -- 45-spanned-and-unspanned-factors
npm run screenshots -- 46-the-convenience-yield-of-treasuries
npm run clickthrough -- 42-level-slope-curvature-and-bond-risk-premia
npm run clickthrough -- 43-affine-term-structure-models
npm run clickthrough -- 44-pricing-the-term-structure-with-linear-regressions
npm run clickthrough -- 45-spanned-and-unspanned-factors
npm run clickthrough -- 46-the-convenience-yield-of-treasuries
