---
id: TASK-169
title: 'Part XI fix: style guide k and tp rows'
milestone: M-13
state: approved
depends_on: []
delivery: pr
route: {platform: claude, model: opus, effort: high}
---

## Why

The Bonds block of the style guide leaves two uses of symbols unexplained. Source: TASK-149 outcome, Sign-off. SC-7, M-13.

## Scope

In `docs/STYLE_GUIDE.md` §3, Bonds block: add to the $\mathit{par}^{(n)}_t$ row "$k$ is the number of coupon dates a year (Chapter 40), local to that section; elsewhere $k$ is a horizon or an index." In the row for the undated $\mathit{tp}^{(n)}$, say that Chapter 40 introduces it in the expectations hypothesis, before the seeded world of Chapter 41. Out of scope: chapters.

## Acceptance

- Both rows say what is described above.
- `npm test` passes (it checks the style-guide notation against the KaTeX macros) and `npm run build` passes.

## Verify

npm ci
npm test
npm run build
git diff --name-only origin/main
