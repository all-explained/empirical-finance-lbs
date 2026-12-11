# TASK-188 outcome: SPF individual forecasts of the 3-month bill and 10-year rate

## Acceptance

- [x] `npm run data` writes `src/data/series/spf-rates-quarterly.json`.
  Evidence: the run wrote it at 508,263 bytes (496 KB, under the 600 KB limit, so all five horizons stay).
  Source: `SPFmicrodata.xlsx` from the Philadelphia Fed, retrieved 2026-12-11 (file dated by the Bank's page update of 2026-11-20).

  | Variable | First survey quarter | Last survey quarter | Forecasters (IDs) | Survey quarters | Rows |
  | --- | --- | --- | --- | --- | --- |
  | `TBILL` | 1981:Q3 | 2026:Q4 | 260 | 182 | 6,132 |
  | `TBOND` | 1992:Q1 | 2026:Q4 | 190 | 140 | 5,095 |

  One JSON file holds both variables; the size per variable is not separate (about 508 KB together).
- [x] `npm test` passes, including the schema, ordering and raw-cell tests.
  Evidence: `src/lib/data/spf.test.ts` (11 tests: schema, sorted unique (quarter, ID) pairs, four `TBILL` and three
  `TBOND` raw workbook cells with sheet row numbers). Full suite: 106 files, 1,250 tests passed.
- [x] `npm run build` passes (50 pages).
- [x] `docs/DATA.md` records the source URLs, the licence terms and the citation.
  Evidence: sources-table row, Croushore (1993) in the citation list, and a new "SPF individual forecasts" section
  (columns, units, dating, selection, actuals and their limit). `docs/CURRICULUM.md`: chapter 54 **Data:** line and the
  "Data wanted later" survey row.
- [x] `git status --short` shows only the named files and this outcome.
  Evidence: `npm run data` rewrote every committed JSON file with live source values; `git checkout -- src/data/series/`
  restored them, leaving only the new JSON file.

## Notes

- Licence: the Philadelphia Fed's Online Terms of Use say some content may be copyrighted and permission must come from
  the owner. The SPF pages state no redistribution ban, no licence and no required citation, so no `Goal-Blocked`. The
  extract rests on the same small-teaching-extract assumption as the other sources. The cited paper is Croushore (1993),
  the Bank's standard reference for the survey.
- Forecaster IDs: the Bank's caveats say an ID can change hands, so the docs warn against reading an ID as a person.
- `TBILL` has 179 and `TBOND` 203 rows with a missing horizon; they stay with `null` cells.

All jobs ran on the MacBook (small work: two public sheets, seconds; no CRSP, option or tick data).
