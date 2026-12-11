---
id: TASK-181
title: 'Part XII fix: chapter 45 drops the reference to the curriculum'
milestone: M-14
state: approved
depends_on: [TASK-179]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Chapter 45 sends the reader to a document they have not seen. Source: TASK-167 outcome, Sign-off. SC-7, M-14.

## Scope

In `45-spanned-and-unspanned-factors.mdx` (about lines 86-88) rewrite "The curriculum writes $W$, $A$ and $B$; here $W$ is the GMM weighting matrix ..." as "Other texts write $W$, $A$ and $B$ for $Q$, $\mathcal{A}$ and $\mathcal{B}$; we avoid those letters because $W$ is ...", keeping the rest of the sentence. Out of scope: other prose.

## Acceptance

- The word "curriculum" no longer appears in that sentence.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 45-spanned-and-unspanned-factors
npm run clickthrough -- 45-spanned-and-unspanned-factors
