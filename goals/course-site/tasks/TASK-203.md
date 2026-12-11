---
id: TASK-203
title: 'Data: broker-dealer assets and liabilities from the Financial Accounts, and the He–Kelly–Manela capital ratio and factor'
milestone: M-18
state: approved
depends_on: []
delivery: pr
---

## Why


SC-4, SC-7 and M-18. Chapter 58 builds two intermediary factors and tests them: Adrian, Etula & Muir's broker-dealer leverage factor and He, Kelly & Manela's primary-dealer capital ratio factor. Its curriculum entry asks for an `SMLPlot` preset with a capital-ratio beta, which needs the capital ratio series; the "Data wanted later" table of `docs/CURRICULUM.md` lists both series for chapter 58 (Fed Financial Accounts; Asaf Manela's website). Both are public with no credentials: the broker-dealer balance sheet is on FRED, and Manela posts the capital ratio and factor, with the authors' own quarterly AEM leverage factor for 1970–2012, in one zip file. Nothing in `src/data/series/` has either.

## Scope


Add three datasets to the data pipeline. Set up `.venv` as `docs/DATA.md` describes before `npm run data`. Read first: `docs/DATA.md` (file contract, the `fred-cay-quarterly` and `spf-rates-quarterly` rows and notes), `scripts/data/fetch.py`, `src/lib/data/series.ts` and `src/lib/data/series.test.ts`, and the entry of chapter 58 and the "Data wanted later" table in `docs/CURRICULUM.md`.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdrianEtulaMuir2014.pdf` (New York Fed Staff Report 464, July 2010, revised September 2013; printed page = pdf page − 2) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/HeKellyManela2018.pdf` (NBER working paper 21920, January 2016; printed page = pdf page − 2) with `pdftotext -layout`, only for the variable definitions: broker-dealer leverage as total financial assets over assets minus total liabilities, from Table L.129 of the Flow of Funds, eq. (4), AEM pdf p. 10, and the sample from 1968Q1, pdf p. 12; the capital ratio, eq. (6), and its factor, the AR(1) innovation over the lagged ratio, HKM pdf p. 15. Name these pages in `docs/DATA.md` only as the source of the variable choice. Cite pdf pages, never printed pages (issue #205).

Datasets (one JSON file each, through the existing dated-table contract and `seriesColumns`; dates name the observation quarter or month in the repo's existing convention, and the values are end-of-period levels):
- `fred-broker-dealer-quarterly`: FRED series `BOGZ1FL664090005Q` (security brokers and dealers, total financial assets) and `BOGZ1FL664190005Q` (total liabilities), in millions of USD, not seasonally adjusted, as published, from 1968-Q1 to the latest quarter. The table is L.130 in today's Financial Accounts (L.129 in the paper); check both series titles against FRED and say so in the note.
- `hkm-capital-quarterly`: from Manela's `He_Kelly_Manela_Factors.zip` (the "Data & Code" page of his website; record the current URL), the columns `intermediary_capital_ratio` and `intermediary_capital_risk_factor` of `He_Kelly_Manela_Factors_quarterly.csv` (1970-Q1 to the last quarter), and, as a reference column that is empty after 2012-Q4, `aem_leverage_factor` from `He_Kelly_Manela_Factors_And_Test_Assets.csv` (the AEM factor "from its authors", HKM pdf p. 56). Keep none of the test-asset return columns of that file: some come from licensed sources (Markit CDS, option portfolios), so they are out of scope.
- `hkm-capital-monthly`: the same two capital columns of `He_Kelly_Manela_Factors_monthly.csv`.
Keep decimals as published; name each column's unit (a ratio; a growth rate per quarter or per month). The readme in the zip says the series after 2012-Q4 come from Bloomberg and differ slightly from the original CRSP–Compustat and Datastream data, that the last quarter is preliminary, and that the extension keeps the paper's AR(1) coefficients: say all three in the build note. Record in the outcome each dataset's first and last date, row count and file size.

Licence. FRED and the Board: record the Board's terms and the citation, as the other `fred-*` rows do. Manela's readme says the data "may be used for non-commercial purposes free of charge" and asks for the paper's citation: record that wording in the terms column and the build note, state that the site's code and content licences do not cover it (the file's opening paragraph already says this for all third-party data), and add a sentence to the paragraph after the table that lists sources without an open licence. If the readme or the website forbids redistribution outright, stop with `Goal-Blocked` and say what may be committed instead.

Docs. In `docs/DATA.md`, add the three rows to the sources table, update the dataset count wherever the file states it, add the retrieval date, and add one build note per source (columns, units, dating, vintage). In `docs/CURRICULUM.md`, add the three IDs to the **Data:** line of chapter 58, and mark the broker-dealer and capital-ratio row of the "Data wanted later" table as built; change nothing else there.

Keep every committed JSON file other than the new ones as committed: `npm run data` rewrites them all, so restore each with `git checkout -- src/data/series/` before you commit, and say so in the outcome.

Touch only: `scripts/data/fetch.py`, the three new JSON files, `src/lib/data/series.ts` and `src/lib/data/series.test.ts` (register the IDs in `seriesColumns`; add schema, sorted unique dates, and three raw-source cells per dataset checked by hand against the source files), `docs/DATA.md` and `docs/CURRICULUM.md`. Out of scope: leverage, seasonal adjustment, the AR(1) and every other computation (the intermediary-factors library does them), chapters and widgets. If a download is blocked, stop with `Goal-Blocked` and name the exact files the owner must download.

Where jobs run: this is small work (one FRED CSV and one 1.5 MB zip, seconds), so it runs on the MacBook. It reads no CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- `npm run data` writes the three new JSON files, and the outcome states each one's first and last date, rows and size.
- `npm test` passes, including the new schema, ordering and raw-cell tests.
- `npm run build` passes.
- `docs/DATA.md` records the source URLs, the terms (Manela's non-commercial wording verbatim) and the citations.
- `git status --short` shows only the files named above and this task's outcome file; no other file under `src/data/series/` changed.

## Verify


npm ci
npm run data
git checkout -- src/data/series/
git status --short
npm test
npm run build
du -k src/data/series/fred-broker-dealer-quarterly.json src/data/series/hkm-capital-quarterly.json src/data/series/hkm-capital-monthly.json
