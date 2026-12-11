---
id: TASK-170
title: 'Part XI fix: wording in chapters 40 and 41'
milestone: M-13
state: approved
depends_on: [TASK-168]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Three sentences in chapters 40 and 41 are hard to follow or do not match the readout. Source: TASK-149 outcome, Sign-off. SC-7, M-13.

## Scope

Chapter 40 (40-yields-forwards-and-bond-returns.mdx), Hook (about line 23): after "10-year zero-coupon yield" add "(the yield of a bond that pays 1 dollar on a single date, defined below)". Chapter 41 (41-testing-the-expectations-hypothesis.mdx), about lines 156-158: replace the sentence about 18 lags with "...with Newey-West errors. Cochrane & Piazzesi (2005, p. 143) use 18 lags for a one-year return, so we use 18 for each year the left-hand side spans: 18, 72 and 162 lags at 2, 5 and 10 years" (check the lags and the page against the code and the paper). Chapter 41, Try this (about line 54) and about line 298: replace "in this sample of the same length" with "in a seeded path of the same 479 months, 467 of which have a return a year later". Keep every number in the prose equal to the widget readout. Out of scope: other prose.

## Acceptance

- The three passages say what is described above, and `tests/chapter41-numbers.test.ts` still passes.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 40 and 41.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 40-yields-forwards-and-bond-returns
npm run screenshots -- 41-testing-the-expectations-hypothesis
npm run clickthrough -- 40-yields-forwards-and-bond-returns
npm run clickthrough -- 41-testing-the-expectations-hypothesis
