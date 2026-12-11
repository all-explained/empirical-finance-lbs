---
id: TASK-180
title: 'Part XII fix: say why two rows match in chapter 46 table'
milestone: M-14
state: approved
depends_on: [TASK-179]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

The two rows of the Chapter 46 table agree to two decimals and look like a copy error. Source: TASK-167 outcome, Sign-off. SC-7, M-14.

## Scope

In `46-the-convenience-yield-of-treasuries.mdx`, after the table (about line 177), add one sentence: with the Baa-Aaa control already in, the yield-curve slope has a coefficient of 0.002 ($t = 0.09$) on 1939-2005 (pinned in `src/lib/finance/convenience.test.ts`, "paper preset, both controls"), so our two rows agree to two decimals while the paper's move from -0.75 to -0.80. Check the numbers against the test before writing. Out of scope: other prose.

## Acceptance

- The sentence is in place and its numbers match the test.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 46.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 46-the-convenience-yield-of-treasuries
npm run clickthrough -- 46-the-convenience-yield-of-treasuries
