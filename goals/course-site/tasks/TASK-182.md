---
id: TASK-182
title: 'Part XII fix: chapter 45 states the unit of n'
milestone: M-14
state: approved
depends_on: [TASK-181]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Chapter 45 uses n for months in one paragraph and years two paragraphs later. Source: TASK-167 outcome, Sign-off. SC-7, M-14.

## Scope

In `45-spanned-and-unspanned-factors.mdx`: at the stacked-yield paragraph (about line 69) say that $n$ counts months there, as in Chapter 43; at about line 90 say that the returns switch to Chapter 42's years. Add no other text. This task follows the previous Chapter 45 task, which edits the same file.

## Acceptance

- Both places state the unit.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 45-spanned-and-unspanned-factors
npm run clickthrough -- 45-spanned-and-unspanned-factors
