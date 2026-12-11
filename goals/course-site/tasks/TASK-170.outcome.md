# TASK-170 outcome: wording in chapters 40 and 41

## Acceptance

- [x] The three passages say what is described above, and `tests/chapter41-numbers.test.ts` still passes.
  Evidence: in `40-yields-forwards-and-bond-returns.mdx`, Hook (line 23), "10-year zero-coupon yield" is now followed
  by "(the yield of a bond that pays 1 dollar on a single date, defined below)". In
  `41-testing-the-expectations-hypothesis.mdx`, the perfect-foresight paragraph (lines 157–161) now gives the slopes
  "with Newey–West errors" and then says "Cochrane & Piazzesi (2005, p. 143) use 18 lags for a one-year return, so we
  use 18 for each year the left-hand side spans: 18, 72 and 162 lags at 2, 5 and 10 years". The lags match
  `perfectForesightRegression` (the test pins `[18, 72, 162]`; the left-hand side spans 1, 4 and 9 years), and the
  "NW, 18 lags" row is in Table 1A on p. 143 of the paper. The Try this (line 54) now says "in a seeded path of the
  same 479 months, 467 of which have a return a year later", and the simulation paragraph (line 299) says "In 500
  seeded samples of the same 479 months, 467 of which have a return a year later". A new assertion in
  `tests/chapter41-numbers.test.ts` pins both numbers: `curve.dates.length` is 479 and the seeded 10-year regression
  has `nobs` 467. The 500 samples use the same `months: curve.dates.length`, so each also has 467. The file passes.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 40 and 41.
  Evidence: `npm ci` exits 0; `npm test` exits 0 with 94 files and 1114 tests; `npm run build` exits 0, `astro check`
  reports 0 errors and 0 warnings, and the build writes 43 pages. `npm run screenshots` writes both themes at desktop
  and phone sizes for each chapter with no failure, and `npm run clickthrough` passes all four widgets (chapter 40:
  9 and 6 actions; chapter 41: 8 and 6 actions, each at 1280px and 360px). Element screenshots of the four changed
  paragraphs in light at 1280px and dark at 360px show clean wrapping and no KaTeX errors.

## Summary

Three passages reworded as the spec says, with the over-long lines reflowed to the file's width. The passage at line
299 had no "in this sample of the same length"; its "500 seeded samples of 479 months" now carries the same clause, so
both places name the 479 months and the 467 one-year changes. It keeps the word "samples", which the widget button and
the band captions use for the 500 draws; "path" is used only for the single seeded path of the Try this. No number in
the prose changed, and every number still equals the widget readout and the test.

Deviations: none. Everything ran on the MacBook (prose edit, unit tests, static build, screenshots and clickthrough).
Verified revision: the commit that adds this file. Proposed follow-ups: none.
