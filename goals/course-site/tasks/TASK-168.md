---
id: TASK-168
title: 'Part XI fix: link the next chapter in chapters 40, 41 and 42'
milestone: M-13
state: approved
depends_on: []
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Part XI chapters name each other in plain text where the next chapter is on the site. Source: TASK-149 outcome, Sign-off. SC-7, M-13.

## Scope

Link the next chapter by number and italic title, as Chapter 39 does for Chapter 40. In `src/content/chapters/40-yields-forwards-and-bond-returns.mdx` Next up (about line 363) link Chapter 41. In `41-testing-the-expectations-hypothesis.mdx` Next up (about line 394) link Chapter 42. In `42-level-slope-curvature-and-bond-risk-premia.mdx` the prerequisite Callout (about line 19) link Chapter 41 with its title in italics, and in Next up (about line 253) write *Affine term structure models* in italics, as plain text (Chapter 43 is not on the site yet). Out of scope: any other prose.

## Acceptance

- Each of those mentions is a working link or, for Chapter 43, italic plain text.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 40, 41 and 42.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 40-yields-forwards-and-bond-returns
npm run screenshots -- 41-testing-the-expectations-hypothesis
npm run screenshots -- 42-level-slope-curvature-and-bond-risk-premia
npm run clickthrough -- 40-yields-forwards-and-bond-returns
npm run clickthrough -- 41-testing-the-expectations-hypothesis
npm run clickthrough -- 42-level-slope-curvature-and-bond-risk-premia
