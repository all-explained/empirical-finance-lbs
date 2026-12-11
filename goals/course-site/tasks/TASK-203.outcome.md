# TASK-203 outcome: broker-dealer balance sheet and He–Kelly–Manela capital ratio and factor

## Acceptance

- [x] `npm run data` writes the three new JSON files. Evidence: `npm run data` exited 0. First and last date, rows and
  size (`du -k`):

  | Dataset | First date | Last date | Rows | Size |
  |---|---|---|---|---|
  | `fred-broker-dealer-quarterly` | 1968-01-01 (1968-Q1) | 2026-07-01 (2026-Q3) | 235 | 12 KB |
  | `hkm-capital-quarterly` | 1970-01-01 (1970-Q1) | 2018-07-01 (2018-Q3) | 195 | 12 KB |
  | `hkm-capital-monthly` | 1970-01-01 | 2018-11-01 | 587 | 20 KB |

  `aem_leverage_factor` in `hkm-capital-quarterly` ends in 2012-Q4 (172 values); later rows hold null.
- [x] `npm test` passes, including the new schema, ordering and raw-cell tests. Evidence: "Test Files 121 passed (121)",
  "Tests 1555 passed (1555)". The three IDs are registered in `seriesColumns`; each has three raw cells checked by
  hand against the source files (`series.test.ts`).
- [x] `npm run build` passes. Evidence: exit 0, "56 page(s) built", "Complete!".
- [x] `docs/DATA.md` records the source URLs, the terms (Manela's wording verbatim) and the citations. Evidence: three
  new table rows, one build note per source, the paragraph after the table, the He–Kelly–Manela citation, the dataset
  count (twenty-six) and the retrieval date (2026-12-12).
- [x] `git status --short` shows only the named files and this outcome file. Evidence: after `npm run data` and
  `git checkout -- src/data/series/` it lists `docs/CURRICULUM.md`, `docs/DATA.md`, `scripts/data/fetch.py`,
  `src/lib/data/series.test.ts`, `src/lib/data/series.ts` and the three new JSON files. No other file under
  `src/data/series/` changed: `npm run data` rewrites them all, so I restored each with `git checkout`.

## Summary

- FRED series `BOGZ1FL664090005Q` ("Security Brokers and Dealers; Total Financial Assets, Level") and
  `BOGZ1FL664190005Q` ("Total Liabilities, Level") are table L.130 today (L.129 in the paper). Both are millions of
  USD, not seasonally adjusted. Rows start in 1968-Q1.
- Manela's zip is at `https://asafmanela.github.io/papers/hkm/intermediarycapitalrisk/He_Kelly_Manela_Factors.zip`
  (the old `apps.olin.wustl.edu` address returns 404). Its readme allows non-commercial use free of charge and
  forbids no redistribution, so no `Goal-Blocked`. No test-asset return column is kept.
- The zip's samples end in 2018-Q3 (quarterly) and 2018-11 (monthly), not later; the three readme caveats are in the
  `docs/DATA.md` build note.
- Dates follow the repo's convention: first day of the quarter or month.
- `docs/CURRICULUM.md`: three IDs added to the **Data:** line of chapter 58, and the "Data wanted later" row marked built.

## Where jobs ran

All on this MacBook: `npm ci`, `npm run data` (one FRED CSV and one 1.5 MB zip, plus the existing sources' cache),
`npm test` and `npm run build`. Nothing reads CRSP, option or tick data, so nothing went to the cluster or the CEMFI PC.
