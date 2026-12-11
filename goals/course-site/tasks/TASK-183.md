---
id: TASK-183
title: 'Part XII fix: SpanningBootstrap readout labels'
milestone: M-14
state: approved
depends_on: [TASK-182]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

The readout row "Samples, seed" of SpanningBootstrap does not say what it counts. Source: TASK-167 outcome, Sign-off. SC-7, M-14.

## Scope

In `src/components/plots/SpanningBootstrap.tsx` split the readout row "Samples, seed" into two rows, "Null samples" and "Seed". Change any test that names the old label, and any chapter text that quotes it (`grep` for it). Out of scope: other widget changes.

## Acceptance

- The two rows exist and no file names the old label.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 45-spanned-and-unspanned-factors
npm run clickthrough -- 45-spanned-and-unspanned-factors
