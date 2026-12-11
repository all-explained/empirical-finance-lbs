---
id: TASK-171
title: 'Part XI fix: Hansen-Hodrick note, scree label and quiz math in chapter 42'
milestone: M-13
state: approved
depends_on: [TASK-170]
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

Chapter 42 has an unexplained lag choice, a number the scree view does not show, and quiz symbols written as Unicode. Source: TASK-149 outcome, Sign-off. SC-7, M-13.

## Scope

In `42-level-slope-curvature-and-bond-risk-premia.mdx`: lines 87-88, after "12 lags" say "the paper's choice, one more than the eleven months that returns share". Lines 50-52, after "0.03%" add "(the scree labels it 0.0%)". In the three quiz questions and their options (about lines 219-238) write $b^{(n)}$, $R^2$ and $f^{(4)}$ as math in `$...$`, as Chapters 9, 28 and 38 do. Out of scope: other prose and the widgets.

## Acceptance

- The three changes are made and no Unicode `b⁽ⁿ⁾`, `R²` or `f⁽⁴⁾` is left in the chapter.
- `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 42.

## Verify

npm ci
npm test
npm run build
npm run screenshots -- 42-level-slope-curvature-and-bond-risk-premia
npm run clickthrough -- 42-level-slope-curvature-and-bond-risk-premia
