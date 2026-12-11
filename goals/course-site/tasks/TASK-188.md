---
id: TASK-188
title: 'Data: Survey of Professional Forecasters, individual forecasts of the 3-month bill and 10-year Treasury rates'
milestone: M-16
state: approved
depends_on: []
delivery: pr
---

## Why


SC-4, SC-7 and M-16. Chapter 54 must "read survey data on expectations" and test whether forecasters over- or under-react. Bordalo, Gennaioli, Ma & Shleifer (2020) run that test on the Survey of Professional Forecasters: the consensus under-reacts while the individual forecaster over-reacts, and the two interest rates show the contrast most cleanly (the 3-month bill under-reacts at both levels; the 10-year rate does not at the consensus level but over-reacts at the individual level). The SPF individual forecasts are public files from the Federal Reserve Bank of Philadelphia, with no credentials, and the actual rates are already committed in `fred-treasury-monthly`. The "Data wanted later" table of `docs/CURRICULUM.md` lists survey expectations for chapters 54 and 62.

## Scope


Add one dataset to the data pipeline. Set up `.venv` as `docs/DATA.md` describes before `npm run data`. Read first: `docs/DATA.md` (file contract, the `fred-treasury-monthly` and `osap-signals` rows and notes), `scripts/data/fetch.py`, `src/lib/data/series.ts`, `src/lib/data/series.test.ts`, `src/lib/data/osap-signals.ts` and its test (the precedent for a dataset that is not a dated table), and the entry of chapter 54 and the "Data wanted later" table in `docs/CURRICULUM.md`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2020.pdf` (NBER working paper 24932; printed page = pdf page − 1) with `pdftotext -layout` for the variables and their construction: Table 1, pdf p. 9 (the SPF 3-month rate from 1981:Q3 and 10-year rate from 1992:Q1); the forecast of the level in quarter $t+3$, consensus as the mean of individual forecasts, and actuals for financial variables from the St. Louis Fed, pdf p. 10. Name the pages in `docs/DATA.md` only as the source of the variable choice.

Dataset: `spf-rates-quarterly`, from the Philadelphia Fed's SPF "Individual Forecasts" files for `TBILL` and `TBOND` (find the current file URLs on the SPF data pages and record them; check each column name and unit against the file before you use it). For each survey quarter and forecaster ID, keep the forecasts of the quarterly average rate for the current quarter and the next four quarters (the SPF columns 2 to 6), in percent, as published; drop rows where all five are missing; keep the forecaster ID and the industry code only if the file has them. Compute no consensus, revision or error (the library does that). Store it in one JSON file with its own typed loader `src/lib/data/spf.ts`, as `osap-signals` does, because rows repeat a date across forecasters and `seriesColumns` requires unique dates; keep the file under 600 KB (if it would be larger, keep columns 5 and 6 only and say so). Record in the outcome the first and last survey quarter, the number of forecasters and rows per variable, and the file size.

Licence. Read the Philadelphia Fed's terms for SPF data and record them in `docs/DATA.md` with the citation they ask for. If they forbid redistribution of the individual forecasts, stop with `Goal-Blocked`, say so, and name what may be committed instead.

Docs. In `docs/DATA.md`, add the row to the sources table, update the dataset count where the file states it, and add a build note: the columns, units, the quarter-dating convention of SPF (survey quarter $t$, forecasts of quarters $t$ to $t+4$), that actuals come from `fred-treasury-monthly` (`TB3MS`, `GS10`) as quarterly means of monthly means, and the one limit of that (monthly means weight days unequally). In `docs/CURRICULUM.md`, add `spf-rates-quarterly` to the **Data:** line of chapter 54, and in the "Data wanted later" table, say that the SPF part of the survey row is now built; change nothing else there.

Keep every committed JSON file other than the new one as committed: `npm run data` rewrites them all, so restore each with `git checkout -- src/data/series/` before you commit, and say so in the outcome.

Touch only: `scripts/data/fetch.py`, the new JSON file, `src/lib/data/spf.ts` and its test (schema, sorted unique (quarter, ID) pairs, three raw-source cells per variable checked by hand against the source file), `docs/DATA.md` and `docs/CURRICULUM.md`. Out of scope: library maths, chapters and widgets. If the download is blocked, stop with `Goal-Blocked` and name the exact files the owner must download.

Where jobs run: this is small work (two public spreadsheets, seconds), so it runs on the MacBook. It reads no CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- `npm run data` writes the new JSON file, and the outcome states the first and last survey quarter, forecasters, rows and size per variable.
- `npm test` passes, including the new schema, ordering and raw-cell tests.
- `npm run build` passes.
- `docs/DATA.md` records the source URLs, the licence terms and the citation.
- `git status --short` shows only the files named above and this task's outcome file; no other file under `src/data/series/` changed.

## Verify


npm ci
npm run data
git checkout -- src/data/series/
git status --short
npm test
npm run build
du -k src/data/series/spf-rates-quarterly.json
