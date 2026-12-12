# TASK-212 outcome: Data for the Livingston, size-beta, excess bond premium and unemployment series

## Acceptance

- [x] `npm run data` writes the four new JSON files. Evidence (retrieved 2026-12-12):

  | File | First date | Last date | Rows | Size |
  | --- | --- | --- | --- | --- |
  | `livingston-sp500-semiannual` | 1946-06-01 | 2026-12-01 | 162 | 9,440 bytes (12 KB) |
  | `ff25-size-beta-monthly` | 1963-07-01 | 2026-10-01 | 760 | 154,925 bytes (152 KB) |
  | `fed-ebp-monthly` | 1973-01-01 | 2026-11-01 | 647 | 48,506 bytes (48 KB) |
  | `fred-unrate-monthly` | 1948-01-01 | 2026-11-01 | 946 | 18,589 bytes (20 KB) |

- [x] `npm test` passes, including the new schema, ordering and raw-cell tests. Evidence: "Test Files 132 passed (132)",
  "Tests 1744 passed (1744)". Each new dataset has three raw-source cells checked by hand; the Livingston cells lie on both
  sides of the splice (1990-06 from `SPI_Means.xls`, 1990-12 and 1992-06 from `means.xlsx`).
- [x] `npm run build` passes (`astro check` and the static build; 61 pages built).
- [x] `docs/DATA.md` records the source URLs, terms and citations of the four sources, and the Livingston splice.
  The dataset count is now thirty. The Board's terms: public domain, copying and distribution allowed without permission,
  cite the Board; redistribution is not restricted, so no `Goal-Blocked`.
- [x] `git status --short` shows only the files below. After `npm run data` I ran `git checkout -- src/data/series/`, which
  restored every committed JSON file; the four new files stay.

## Summary

Files: `scripts/data/fetch.py`, the four JSON files, `src/lib/data/series.ts`, `src/lib/data/series.test.ts`,
`docs/DATA.md`, `docs/CURRICULUM.md` (the **Data:** lines of chapters 62 and 66, and the "Survey expectations" row).

- Livingston splice: `means.xlsx` has no six- or twelve-month value before 1990-12, so `SPI_Means.xls` fills all 77 dates
  from 1952-06 to 1990-06 and no value is overridden. All four value columns are optional: `base` is `#N/A` in eight surveys
  (1966-06, 1983-06 to 1985-12, 1987-12). The planner's check agrees on the date ranges.
- `series.ts` gains the frequency `semiannual`; the schema test checks it before `annual`, which it also ends with.
- Excess bond premium: the Board's file already holds the history to 2026-11. `est_prob` is a probability.
- Ken French: file vintage "202610 CRSP"; no `-99.99` values in the kept range.
- I did not read the two PDFs: the page numbers in `docs/DATA.md` come from the task spec.

Where jobs ran: everything on the MacBook (downloads, `npm run data`, tests, build; seconds to a minute). No CRSP, option or
tick data was read; nothing went to the cluster or the CEMFI PC.
