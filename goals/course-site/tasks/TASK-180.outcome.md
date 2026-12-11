# TASK-180 outcome: Part XII fix, say why two rows match in the chapter 46 table

## Acceptance

- [x] The sentence is in place and its numbers match the test.
  Evidence: a new paragraph right after the table in `46-the-convenience-yield-of-treasuries.mdx` says that, with the
  Baa–Aaa control already in, the yield-curve slope has a coefficient of 0.002 ($t = 0.09$) on 1939–2005, so our last
  two rows agree to two decimals while the paper's estimate moves from −0.75 to −0.80. The test "paper preset, both
  controls" in `src/lib/finance/convenience.test.ts` pins the slope at 0.0023660 (rounds to 0.002) and its
  t-statistic at 0.0947 (rounds to 0.09). The −0.75 and −0.80 are the table's own "Theirs" cells.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 46.
  Evidence: `npm ci` exits 0. `npm test`: 103 files, 1,220 tests passed. `npm run build` exits 0 (48 pages built).
  `npm run screenshots -- 46-the-convenience-yield-of-treasuries` exits 0 (4 screenshots: both themes, desktop and
  phone). `npm run clickthrough -- 46-the-convenience-yield-of-treasuries` exits 0 (10 actions at 1280px and 360px).

## Summary

What: one sentence added after the table. No other prose changed.

Where jobs ran: everything on the MacBook. Nothing reads CRSP, option or tick data.

Not done: I did not open the screenshots by eye; the script fails on console errors, KaTeX errors and overflow, and passed.
