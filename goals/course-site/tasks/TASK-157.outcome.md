# TASK-157 outcome: Svensson parameters of the GSW curve

## Acceptance

- [x] `npm run data` writes `src/data/series/gsw-svensson-parameters.json`.
  Evidence: the run logged `Wrote gsw-svensson-parameters.json (58168 bytes)`. The file has 479 rows, from
  1985-11-29 to 2026-09-30, and `du -k` reports 60 KB (under 100 KB). Columns: `BETA0`–`BETA3` (percent/year)
  and `TAU1`, `TAU2` (years), checked against the CSV header. No month has a null.
- [x] `npm test` passes, including the schema, raw-cell and matching-dates tests.
  Evidence: 89 files, 1033 tests passed. The new tests are the three raw cells (`BETA0` on 1985-11-29, `TAU1` on
  2000-01-31, `BETA3` on 2020-01-31, each from its CSV line), the schema test and the test that the dates equal
  those of `gsw-zero-coupon`.
- [x] `npm run build` passes.
  Evidence: `astro check` and the build finished, 41 pages built.
- [x] `git status --short` shows only the task files, and `gsw-zero-coupon.json` is unchanged.
  Evidence: after `npm run data`, `git checkout -- src/data/series/gsw-zero-coupon.json` restored it. The run also
  changed the `retrieved` date in 18 other JSON files; I restored all of them the same way. The status then listed
  `docs/CURRICULUM.md`, `docs/DATA.md`, `scripts/data/fetch.py`, `src/lib/data/series.ts`,
  `src/lib/data/series.test.ts`, the new JSON file and this outcome file.

## Summary

What: a new dataset `gsw-svensson-parameters` from the same Federal Reserve CSV as `gsw-zero-coupon`, with the six
Svensson parameters in source units and full source precision, on the same 479 month-end dates. `docs/DATA.md` has
the new table row, the count of twenty datasets and a build note. Chapter 44 lists the dataset on its **Data:** line.

How: the month-end rule moved from `gsw()` into one helper, `gsw_month_ends()`. Both GSW datasets call it, so their
dates match by construction and a test checks it.

Deviation: the helper stops at a pin, `GSW_LAST_MONTH = "2026-09"`. Without it, a rerun after September 2026 adds
October and November 2026 to `gsw-zero-coupon`, which chapters 40 to 42 pin numbers on. The pin keeps both datasets
on the committed dates. Raising it needs a review of those chapters first.

Notes: no month has a null. `BETA0` is below 1e-6 in absolute value in 34 months, the first on 1990-10-31, as in the
source. A fresh download of the source CSV is a cached copy from 2026-11-20 (`retrieved` date in the new file).
Everything ran on the MacBook (one public CSV, seconds). Verified revision: the commit that adds this file.
