# TASK-182 outcome: chapter 45 states the unit of n

## Acceptance

- [x] Both places state the unit.
  Evidence: the stacked-yield paragraph now says "Here $n$ counts months, as in Chapter 43." The return paragraph now
  says "The returns switch to the years of Chapter 42: $n$ counts years and $t + 1$ is a year after $t$".
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.
  Evidence: `npm ci`, `npm test`, `npm run build` (48 pages built),
  `npm run screenshots -- 45-spanned-and-unspanned-factors` (four images, both themes, desktop and phone) and
  `npm run clickthrough -- 45-spanned-and-unspanned-factors` (7 actions at 1280px, 7 at 360px) all exit 0.

All jobs ran on the MacBook (small work; no real data).
