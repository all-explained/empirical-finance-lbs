---
id: TASK-212
title: 'Data: Livingston survey forecasts of the S&P 500, the 25 size and beta portfolios, the excess bond premium and the unemployment rate'
milestone: M-19
state: approved
depends_on: []
delivery: pr
---

## Why


SC-4, SC-7 and M-19. Two Part XVII chapters need public series that `src/data/series/` lacks. Chapter 62 asks the reader to read survey expectations of stock returns; the only free survey with a long history is the Philadelphia Fed's Livingston Survey, whose mean forecasts of the S&P 500 index run from 1952 and give Nagel & Xu's professional-forecaster series (their Table 1 and Table 4, Panel C). Chapter 66 estimates the zero-beta rate; Di Tella, Hébert, Kurlat & Wang need test assets with a wide spread of market betas (a beta-one portfolio says nothing about the zero-beta rate) and two instruments that no committed file has, the excess bond premium and the unemployment rate. Ken French posts 25 size and beta portfolios, the Federal Reserve posts the excess bond premium, and FRED serves the unemployment rate, all without credentials.

## Scope


Add four datasets to the data pipeline. Set up `.venv` as `docs/DATA.md` describes before `npm run data`. Read first: `docs/DATA.md` (file contract, and the `ff25-size-bm-monthly`, `spf-rates-quarterly` and `fred-*` rows and notes), `scripts/data/fetch.py`, `src/lib/data/series.ts` and `src/lib/data/series.test.ts`, and the entries of chapters 62 and 66 and the "Data wanted later" table in `docs/CURRICULUM.md`.

Reading, only for the choice of series; name these pages in `docs/DATA.md` as the source of that choice and cite pdf pages, never printed pages (issue #205). `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/NagelXu2023.pdf` (working paper of April 2023; printed page = pdf page − 1): the Livingston series, the twelve-month to zero-month ratio from June 1992 and the twelve-month to six-month ratio before, pdf pp. 8 and 11, and its sample 1952Q2–2020Q4 in Table 1, pdf p. 9. `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/DiTellaEtAl2024.pdf` (NBER working paper 31596, August 2023; printed page = pdf page − 2): beta-sorted test assets and why, pdf pp. 18–19; the five instruments (bill yield, twelve-month inflation, term spread, excess bond premium, unemployment rate), pdf pp. 20–21.

Datasets (one JSON file each, through the existing dated-table contract and `seriesColumns`; dates follow the repo's convention, the first day of the observation month):
- `livingston-sp500-semiannual`: the Livingston Survey's mean forecasts of the S&P 500 index (the survey's `SPIF` variable), one row per survey (June and December), with the columns `base` (the base-period level), `nowcast` (zero-month), `forecast_6m` and `forecast_12m`, in index points as published, empty where the survey has no value. Sources, both on the Bank's "Livingston Survey Historical Data" page (record the current URLs): `SPI_Means.xls`, sheet `AMEAN` (`spi6`, `spi12`, Excel serial dates, June 1952 to June 1990), and `means.xlsx`, sheet `SPIF` (`SPIF_BP`, `SPIF_ZM`, `SPIF_6M`, `SPIF_12M`, from December 1990; base values from June 1946). Treat `#N/A` as empty. Where the two files overlap, keep `means.xlsx` and say so. A planner's check on 2026-12-12 found 6- and 12-month means from 1952-06 to 1990-06 in the first file and from 1990-12 to 2026-12 in the second, and nowcasts from 1992-06.
- `ff25-size-beta-monthly`: the value-weighted monthly returns of Ken French's "25 Portfolios Formed on Size and Market Beta" (`25_Portfolios_ME_BETA_5x5_CSV.zip`, section "Average Value Weighted Returns -- Monthly"), in percent per month as published, from 1963-07, with the column names of the file. Record the CRSP vintage line of the file and its beta definition (60 months, at least 24, Scholes–Williams) in the note.
- `fed-ebp-monthly`: Gilchrist & Zakrajšek's credit spread and excess bond premium as the Federal Reserve Board posts them (`ebp_csv.csv` on the FEDS Notes page that updates them; record the URL): the columns `gz_spread`, `ebp` and `est_prob`, in percentage points (the last a probability), from 1973-01.
- `fred-unrate-monthly`: FRED `UNRATE` (civilian unemployment rate, percent, seasonally adjusted), from 1948-01.
Record in the outcome each dataset's first and last date, row count and file size.

Licence. Philadelphia Fed and FRED: record the terms as the `spf-rates-quarterly` and `fred-*` rows do. Ken French: as the other `ff*` rows. Federal Reserve Board: record the Board's terms for its posted data and the citation the note asks for (Gilchrist & Zakrajšek 2012, *American Economic Review*, and the FEDS Note), and say whether redistribution is restricted; if it is forbidden outright, stop with `Goal-Blocked` and say what may be committed instead.

Docs. In `docs/DATA.md`, add the four rows to the sources table, update the dataset count wherever the file states it, add the retrieval date, and add one build note per source (columns, units, dating, vintage, the splice of the two Livingston files). In `docs/CURRICULUM.md`, add `livingston-sp500-semiannual` to the **Data:** line of chapter 62 and `ff25-size-beta-monthly`, `fed-ebp-monthly` and `fred-unrate-monthly` to that of chapter 66, and mark the Livingston part of the "Survey expectations" row of the "Data wanted later" table as built, as the SPF part is marked; change nothing else there.

Keep every committed JSON file other than the new ones as committed: `npm run data` rewrites them all, so restore each with `git checkout -- src/data/series/` before you commit, and say so in the outcome.

Touch only: `scripts/data/fetch.py`, the four new JSON files, `src/lib/data/series.ts` and `src/lib/data/series.test.ts` (register the IDs in `seriesColumns`; add schema, sorted unique dates, and three raw-source cells per dataset checked by hand against the source files, one of them on each side of the Livingston splice), `docs/DATA.md` and `docs/CURRICULUM.md`. Out of scope: expected returns, dividend adjustments, spreads and every other computation (the subjective-premia and zero-beta libraries do them), chapters and widgets. If a download is blocked, stop with `Goal-Blocked` and name the exact files the owner must download.

Where jobs run: small work (two Excel files, one zip, two CSVs, seconds), on the MacBook. It reads no CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- `npm run data` writes the four new JSON files, and the outcome states each one's first and last date, rows and size.
- `npm test` passes, including the new schema, ordering and raw-cell tests.
- `npm run build` passes.
- `docs/DATA.md` records the source URLs, the terms and the citations of the four sources, and the Livingston splice.
- `git status --short` shows only the files named above and this task's outcome file; no other file under `src/data/series/` changed.

## Verify


npm ci
npm run data
git checkout -- src/data/series/
git status --short
npm test
npm run build
du -k src/data/series/livingston-sp500-semiannual.json src/data/series/ff25-size-beta-monthly.json src/data/series/fed-ebp-monthly.json src/data/series/fred-unrate-monthly.json
