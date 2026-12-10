# TASK-158 outcome: FRED monthly activity and inflation, and federal debt to GDP

## Acceptance

- [x] `npm run data` writes `src/data/series/fred-macro-monthly.json` and `src/data/series/fred-debt-gdp-annual.json`.
  Evidence (from the JSON files and `du -k`):

  | File | First date | Last date | Rows | Size |
  | --- | --- | --- | --- | --- |
  | `fred-macro-monthly.json` | 1967-03-01 | 2026-09-01 | 714 | 25,854 bytes (28 KB) |
  | `fred-debt-gdp-annual.json` | 1939-01-01 | 2025-01-01 | 87 | 2,783 bytes (4 KB) |

  Debt to GDP uses `FYPUGDA188S` (gross federal debt held by the public as a percent of GDP, annual, from
  1939). Its FRED page gives the formula `FYGFDPUB / GDPA * 100`, so the debt is the fiscal-year-end stock and
  GDP is calendar-year GDP. The quarterly alternative `FYGFGDQ188S` starts in 1970. No ID was renamed or
  discontinued: `INDPRO`, `CPIAUCSL`, `CFNAI` and `FYPUGDA188S` all match their CSV headers and units.
- [x] `npm test` passes, including the new schema and raw-cell tests.
  Evidence: 90 test files, 1051 tests passed (after rebase on main).
- [x] `npm run build` passes. Evidence: 42 pages built (after rebase on main).
- [x] `git status --short` shows only the files named in the spec and this outcome file.
  Evidence: `npm run data` rewrote the `retrieved` date in 19 other JSON files of `src/data/series/` (the
  raw cache is new in this worktree). I restored all 19 with `git checkout -- <file>`.

## Summary

- `CFNAI` is "Copyrighted: Citation Required" on FRED, not "Public Domain". FRED and the Chicago Fed allow use
  with citation, so it stays in `fred-macro-monthly`, with the Chicago Fed named in the citation and in
  `docs/DATA.md`. Nothing was dropped.
- The macro file keeps the months with all three fields, so it starts when `CFNAI` starts (1967-03) and ends
  at its last value (2026-09). Values are in source units, with no growth rates or averages.
- `docs/DATA.md` has both rows in the sources table, the new dataset count (twenty-two), a bullet for each
  dataset under the file contract, and the build note that the debt years are fiscal-year-end stocks over
  calendar-year GDP, dated `YYYY-01-01`.
- `docs/CURRICULUM.md`: chapter 45 lists `fred-macro-monthly`, chapter 46 lists `fred-debt-gdp-annual` and
  `goyal-welch-annual`, and the chapter-46 row of "Data wanted later" is deleted.
- Three raw-source cells per dataset in `src/lib/data/series.test.ts` were transcribed from the cached CSVs.
- All jobs ran on the MacBook: public FRED CSVs, seconds, no CRSP, option or tick data.
