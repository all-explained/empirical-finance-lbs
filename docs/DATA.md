# Public data

These thirty datasets are small teaching extracts of public source files. They keep source units.
Public access does not imply an open licence. The site's code and content licences do not cover third-party data.

1. Install Node dependencies: `npm ci`.
2. Set up Python 3.11+ in one line: `python3 -m venv .venv && .venv/bin/python3 -m pip install -r scripts/data/requirements.txt`.
3. Rebuild every JSON file: `npm run data`.
4. Download current source files and rebuild: `npm run data -- --refresh`.
5. Check the results: `npm test && npm run build`.

The script also needs `curl`, included with macOS. It runs from the repository root.
Raw files stay in the ignored `data-raw/` directory. A normal run reuses this cache and rewrites all thirty outputs.
A fresh checkout downloads all sources without API keys. A failed download exits with an error.
Remove its raw cache file, or use `--refresh`, to try a source again.
The script validates all datasets and their sizes before replacing any JSON file.
Python dependencies, including indirect dependencies, are pinned in `scripts/data/requirements.txt`.

## Sources, terms and citations

Coverage below describes the checked-in extract retrieved on 2026-10-22 (`fred-cay-quarterly`: 2026-10-23).
The four French 2×3 and daily extracts were retrieved on 2026-10-24.
The French 30-industry extract was retrieved on 2026-11-01.
The annual consumption extract was retrieved on 2026-11-02.
The macro and debt extracts (`fred-macro-monthly`, `fred-debt-gdp-annual`) were retrieved on 2026-11-20.
The SPF extract (`spf-rates-quarterly`) was retrieved on 2026-12-11.
The broker-dealer and He–Kelly–Manela extracts (`fred-broker-dealer-quarterly`, `hkm-capital-quarterly`, `hkm-capital-monthly`) were retrieved on 2026-12-12.
The four extracts of the subjective-premia and zero-beta tasks (`livingston-sp500-semiannual`, `ff25-size-beta-monthly`, `fed-ebp-monthly`, `fred-unrate-monthly`) were retrieved on 2026-12-12.
Dates identify observation periods, not publication dates. Historical values can change after a source revision.
The source links provide the files or their download pages. Terms links give the available source notices.

| ID | Source URL | Terms of use | Citation | Coverage |
| --- | --- | --- | --- | --- |
| `ff3-monthly` | [French three-factor ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Research_Data_Factors_CSV.zip) | Public academic download; © Eugene F. Fama and Kenneth R. French. No explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library. | 1926-07–2026-08 |
| `ff5-monthly` | [French five-factor ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Research_Data_5_Factors_2x3_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (2015); Kenneth French Data Library. | 1963-07–2026-08 |
| `mom-monthly` | [French momentum ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Momentum_Factor_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Carhart (1997); Kenneth French Data Library, momentum factor. | 1927-01–2026-08 |
| `ff6-size-bm-monthly` | [French six size/value portfolios ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/6_Portfolios_2x3_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library. | 1926-07–2026-08 |
| `ff6-size-mom-monthly` | [French six size/momentum portfolios ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/6_Portfolios_ME_Prior_12_2_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Carhart (1997); Kenneth French Data Library. | 1927-01–2026-09 |
| `ff3-daily` | [French daily three-factor ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Research_Data_Factors_daily_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library. | 1963-07-01–2026-08-31 |
| `mom-daily` | [French daily momentum ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Momentum_Factor_daily_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Carhart (1997); Kenneth French Data Library, momentum factor. | 1963-07-01–2026-08-31 |
| `ff25-size-bm-monthly` | [French 25-portfolio ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/25_Portfolios_5x5_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library. | 1926-07–2026-08 |
| `ff30-industry-monthly` | [French 30-industry ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/30_Industry_Portfolios_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library. | 1926-07–2026-09 |
| `shiller-monthly` | [Shiller XLS](http://www.econ.yale.edu/~shiller/data/ie_data.xls) | Public academic download; no explicit redistribution licence stated on the [source page](http://www.econ.yale.edu/~shiller/data.htm). Workbook disclaims accuracy and investment advice. | Shiller (2015), *Irrational Exuberance*, third edition; updated online data. | 1881-01–2023-06 |
| `goyal-welch-annual` | [Goyal source page](https://sites.google.com/view/agoyal145), [2025 workbook export](https://docs.google.com/spreadsheets/d/1qwpl2R_DNujpU5YUkk8lacP1tTeMb9iJ/export?format=xlsx) | Public research download; no explicit redistribution licence stated. Source notes that `ltr`/`corpr` use Bloomberg indices from 2022. | Welch and Goyal (2008); Amit Goyal's update through 2025. | 1871–2025; optional columns have gaps |
| `goyal-welch-monthly` | [Goyal source page](https://sites.google.com/view/agoyal145), [2025 workbook export](https://docs.google.com/spreadsheets/d/1qwpl2R_DNujpU5YUkk8lacP1tTeMb9iJ/export?format=xlsx) | Public research download; no explicit redistribution licence stated. Source notes that `ltr`/`corpr` use Bloomberg indices from 2022. | Welch and Goyal (2008); Amit Goyal's update through 2025. | 1871-01–2025-12; optional columns have gaps |
| `fred-treasury-monthly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=GS1,GS2,GS3,GS5,GS7,GS10,GS20,GS30,TB3MS) | Board data are public domain unless indicated; cite the source. [Board terms](https://www.federalreserve.gov/disclaimer.htm), [FRED terms](https://fred.stlouisfed.org/legal/). | Board of Governors, H.15 Selected Interest Rates; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1977-02–2026-11, 598 monthly rows, every month from the first row on; `GS20` is null from 1987-01 to 1993-09 (81 months), when FRED has no 20-year yield, and every other column is complete. `treasuryCurve` skips those months |
| `gsw-zero-coupon` | [Federal Reserve GSW CSV](https://www.federalreserve.gov/data/yield-curve-tables/feds200628.csv) | [Board terms](https://www.federalreserve.gov/disclaimer.htm): public domain unless indicated; cite the Board. Staff research product, subject to revision. | Gürkaynak, Sack and Wright (2007), FEDS 2006-28. | 1985-11-29–2026-09-30, end of completed month |
| `gsw-svensson-parameters` | [Federal Reserve GSW CSV](https://www.federalreserve.gov/data/yield-curve-tables/feds200628.csv) | [Board terms](https://www.federalreserve.gov/disclaimer.htm): public domain unless indicated; cite the Board. Staff research product, subject to revision. | Gürkaynak, Sack and Wright (2007), FEDS 2006-28. | 1985-11-29–2026-09-30, end of completed month |
| `fred-consumption-quarterly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCNDGC96,PCESVC96,B230RC0Q173SBEA) | U.S. government BEA data; cite BEA and FRED. [BEA policy](https://www.bea.gov/about/policies-and-information), [FRED terms](https://fred.stlouisfed.org/legal/). | U.S. Bureau of Economic Analysis, NIPA; retrieved from FRED, Federal Reserve Bank of St. Louis. | 2007-Q1–2026-Q2 |
| `fred-consumption-annual` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCNDA,PCESVA,DNDGRG3A086NBEA,DSERRG3A086NBEA,B230RC0A052NBEA) | U.S. government BEA data; cite BEA and FRED. [BEA policy](https://www.bea.gov/about/policies-and-information), [FRED terms](https://fred.stlouisfed.org/legal/). | U.S. Bureau of Economic Analysis, NIPA; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1929–2025, complete years only |
| `fred-cay-quarterly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCND,PCESV,DNDGRG3Q086SBEA,DSERRG3Q086SBEA,TNWBSHNO,COE,A577RC1Q027SBEA,A061RC1Q027SBEA,PCECTPI,B230RC0Q173SBEA) | BEA data and Board Financial Accounts data; public domain unless indicated; cite BEA, the Board and FRED. [BEA policy](https://www.bea.gov/about/policies-and-information), [Board terms](https://www.federalreserve.gov/disclaimer.htm), [FRED terms](https://fred.stlouisfed.org/legal/). | U.S. Bureau of Economic Analysis, NIPA; Board of Governors, Financial Accounts of the United States (Z.1); retrieved from FRED, Federal Reserve Bank of St. Louis. Lettau and Ludvigson (2001). | 1951-Q4–2026-Q2 |
| `fred-macro-monthly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=INDPRO,CPIAUCSL,CFNAI) | Board, BLS and Chicago Fed data. FRED labels `INDPRO` and `CPIAUCSL` "Public Domain: Citation requested" and `CFNAI` "Copyrighted: Citation required"; FRED allows use with attribution of the source and FRED. [Board terms](https://www.federalreserve.gov/disclaimer.htm), [BLS terms](https://www.bls.gov/opub/copyright-information.htm), [Chicago Fed legal notices](https://www.chicagofed.org/utilities/legal-notices), [FRED terms](https://fred.stlouisfed.org/legal/). | Board of Governors of the Federal Reserve System, G.17 Industrial Production and Capacity Utilization; U.S. Bureau of Labor Statistics, Consumer Price Index; Federal Reserve Bank of Chicago, Chicago Fed National Activity Index; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1967-03–2026-09, complete months only |
| `fred-debt-gdp-annual` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=FYPUGDA188S) | Series labelled "Public Domain: Citation requested"; FRED allows use with attribution of the source and FRED. [FRED terms](https://fred.stlouisfed.org/legal/). | U.S. Office of Management and Budget and Federal Reserve Bank of St. Louis, Gross Federal Debt Held by the Public as Percent of Gross Domestic Product [FYPUGDA188S]; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1939–2025, complete years only |
| `osap-ls-monthly` | [OSAP October 2025 data](https://www.openassetpricing.com/data/), [PredictorLSretWide.csv](https://drive.google.com/file/d/10sOryk_ddjkXagaajTKUk1nwJs2ZLRiI/view) | Public academic download; no explicit data redistribution licence located on the data page or signal browser. Small derived teaching extract under the goal assumption below; cite OSAP. | Chen and Zimmermann (2022), *Open Source Cross-Sectional Asset Pricing*. | 1963-01–2024-12; 165 clear predictors; percent/month |
| `osap-signals` | [October 2025 SignalDoc.csv](https://drive.google.com/file/d/1rdi0jTPSA6xtn6TpQAMT5WyEczQ1gK59/view), [signal browser](https://openassetpricing.com/SignalDoc-Browser.html) | Same OSAP terms and limited-extract assumption. Journal names retain OSAP abbreviations. | Chen and Zimmermann (2022). | 165 signal records; publication and original sample years |
| `spf-rates-quarterly` | [SPF individual-forecast workbook (`SPFmicrodata.xlsx`)](https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/survey-of-professional-forecasters/historical-data/SPFmicrodata.xlsx), [Individual Forecasts page](https://www.philadelphiafed.org/surveys-and-data/real-time-data-research/individual-forecasts), [documentation PDF](https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/survey-of-professional-forecasters/spf-documentation.pdf) | Public download, no credentials. The Bank's [Online Terms of Use](https://www.philadelphiafed.org/about-us/privacy-notice) say some content may be copyrighted and that permission to use copyrighted material must come from the owner; the SPF pages state no redistribution ban, no licence and no required citation. Small derived teaching extract under the assumption below. Forecaster IDs follow the Bank's [caveats](https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/survey-of-professional-forecasters/spf-caveats.pdf). | Federal Reserve Bank of Philadelphia, Survey of Professional Forecasters, individual forecasts (`TBILL`, `TBOND`); Croushore (1993). | 1981-Q3–2026-Q4 (`TBILL`), 1992-Q1–2026-Q4 (`TBOND`) |
| `fred-broker-dealer-quarterly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=BOGZ1FL664090005Q,BOGZ1FL664190005Q) | Board Financial Accounts data; public domain unless indicated; cite the Board and FRED. [Board terms](https://www.federalreserve.gov/disclaimer.htm), [FRED terms](https://fred.stlouisfed.org/legal/). | Board of Governors of the Federal Reserve System, Financial Accounts of the United States (Z.1), table L.130; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1968-Q1–2026-Q3 |
| `hkm-capital-quarterly` | [`He_Kelly_Manela_Factors.zip`](https://asafmanela.github.io/papers/hkm/intermediarycapitalrisk/He_Kelly_Manela_Factors.zip), from the [Data page](https://asafmanela.github.io/data/) of Asaf Manela's website | The zip's `readme.txt` says: "The data and code in this zip file may be used for non-commercial purposes free of charge. It is provided as is, without any guarantee of correctness." It asks users to cite the paper. The readme forbids no redistribution. The site's code and content licences do not cover this file. | He, Z., B. Kelly, and A. Manela (2017), Intermediary Asset Pricing: New Evidence from Many Asset Classes, *Journal of Financial Economics* 126, 1–35. | 1970-Q1–2018-Q3 (`aem_leverage_factor`: 1970-Q1–2012-Q4) |
| `hkm-capital-monthly` | Same zip as `hkm-capital-quarterly` | Same terms as `hkm-capital-quarterly`. | Same as `hkm-capital-quarterly`. | 1970-01–2018-11 |
| `livingston-sp500-semiannual` | [`means.xlsx`](https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/livingston-survey/historical-data/means.xlsx) (sheet `SPIF`) and [`SPI_Means.xls`](https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/livingston-survey/historical-data/SPI_Means.xls) (sheet `AMEAN`), from the Bank's [Livingston Survey Historical Data page](https://www.philadelphiafed.org/surveys-and-data/real-time-data-research/livingston-survey-historical-data) | Public download, no credentials. The Bank's [Online Terms of Use](https://www.philadelphiafed.org/about-us/privacy-notice) say some content may be copyrighted and that permission to use copyrighted material must come from the owner; the Livingston pages state no redistribution ban, no licence and no required citation. Small derived teaching extract under the assumption below. | Federal Reserve Bank of Philadelphia, Livingston Survey, mean forecasts of the S&P 500 index (`SPIF`). | 1946-06–2026-12, 162 surveys; forecasts from 1952-06, nowcasts from 1992-06 |
| `ff25-size-beta-monthly` | [French 25 size and beta ZIP](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/25_Portfolios_ME_BETA_5x5_CSV.zip) | Public academic download; © Fama and French; no explicit open-data licence stated on the [library page](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). | Fama and French (1993); Kenneth French Data Library, 25 portfolios formed on size and market beta. | 1963-07–2026-10 |
| `fed-ebp-monthly` | [`ebp_csv.csv`](https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv), the permanent URL named in the FEDS Note [Updating the Recession Risk and the Excess Bond Premium](https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html) | Board data: "Unless otherwise indicated, information on Board's website is in the public domain and may be copied and distributed without permission. Please cite to the Board as the source." ([Board terms](https://www.federalreserve.gov/disclaimer.htm)). Redistribution is not restricted. The Note calls the series a staff research product, "subject to delay, revision, or methodological changes without advance notice". | Gilchrist and Zakrajšek (2012), *American Economic Review* 102, 1692–1720; Favara, Gilchrist, Lewis and Zakrajšek (2016), "Updating the Recession Risk and the Excess Bond Premium," FEDS Notes, October 6, 2016; Board of Governors of the Federal Reserve System. | 1973-01–2026-11 |
| `fred-unrate-monthly` | [FRED public CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=UNRATE) | Series labelled "Public Domain: Citation requested"; FRED allows use with attribution of the source and FRED. [FRED terms](https://fred.stlouisfed.org/legal/). | U.S. Bureau of Labor Statistics, Unemployment Rate [UNRATE]; retrieved from FRED, Federal Reserve Bank of St. Louis. | 1948-01–2026-11 |

The French, Shiller, Goyal, OSAP, SPF and Livingston sources have no explicit redistribution licence located during this task.
Manela's He–Kelly–Manela files carry a non-commercial licence (quoted in the table), not an open one; keep that wording with any reuse.
These limited teaching extracts follow the goal's assumption that small derived public academic datasets may be included.
They do not grant broader reuse rights. Preserve source attribution and notices when using them.

Full paper citations:

- Fama, E. F., and K. R. French (1993). “Common risk factors in the returns on stocks and bonds.” *Journal of Financial Economics* 33, 3–56.
- Fama, E. F., and K. R. French (2015). “A five-factor asset pricing model.” *Journal of Financial Economics* 116, 1–22.
- Chen, A. Y., and T. Zimmermann (2022). “Open Source Cross-Sectional Asset Pricing.” *Critical Finance Review* 11, 207–264.
- Carhart, M. M. (1997). “On persistence in mutual fund performance.” *Journal of Finance* 52, 57–82.
- Shiller, R. J. (2015). *Irrational Exuberance*. Third edition. Princeton University Press.
- Welch, I., and A. Goyal (2008). “A comprehensive look at the empirical performance of equity premium prediction.” *Review of Financial Studies* 21, 1455–1508.
- Lettau, M., and S. Ludvigson (2001). “Consumption, aggregate wealth, and expected stock returns.” *Journal of Finance* 56, 815–849.
- Croushore, D. (1993). “Introducing: The Survey of Professional Forecasters.” *Federal Reserve Bank of Philadelphia Business Review*, November/December, 3–15.
- Gürkaynak, R. S., B. Sack, and J. H. Wright (2007). “The U.S. Treasury yield curve: 1961 to the present.” *Journal of Monetary Economics* 54, 2291–2304.
- He, Z., B. Kelly, and A. Manela (2017). “Intermediary asset pricing: New evidence from many asset classes.” *Journal of Financial Economics* 126, 1–35.
- Gilchrist, S., and E. Zakrajšek (2012). “Credit spreads and business cycle fluctuations.” *American Economic Review* 102, 1692–1720.
- Favara, G., S. Gilchrist, K. F. Lewis, and E. Zakrajšek (2016). “Updating the recession risk and the excess bond premium.” FEDS Notes, Board of Governors of the Federal Reserve System, October 6, 2016.

## File contract and transformations

Each file has `id`, `title`, `source`, `url`, `citation`, `retrieved`, `frequency`, `columns` and `rows`.
`retrieved` is the raw file's download date, retained when the cache is reused.
Each column has `name`, `unit`, `description` and `required`. Each row is an array in column order.
Column zero is `date`, an ISO `YYYY-MM-DD` string. Other cells are numbers, or `null` for optional predictors.
Required columns cannot contain missing values. Dates are sorted and unique.
No gaps are filled, no returns are calculated, and no source units are converted.

- French: use the first table only (monthly or daily). Portfolio returns are value weighted.
  `ME1-BM1` means the smallest size group and lowest book-to-market group.
  Size varies from 1 to 5, then book-to-market varies from 1 to 5 within each size.
  Returns and factors are **percent per period** (month or trading day), including RF. Divide by 100 for decimal returns.
  Drop source missing-value markers `-99.99` and `-999`. Preserve source precision: two or four decimals.
- French 30 industries: keep the first value-weighted monthly table and its source column names.
  The [library's construction notes](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/Data_Library/det_30_ind_port.html)
  assign NYSE, AMEX and NASDAQ stocks to industries at each June end using four-digit SIC codes.
  These are Standard Industrial Classification codes. Use Compustat codes for the fiscal year ending in the prior calendar year.
  If unavailable, use CRSP codes for June. Returns run from July through the following June.
- French 2×3 sorts and daily files: retain the first value-weighted portfolio table.
  Replace spaces in the six source headers with hyphens, preserving their order.
  Size/value columns are `SMALL-LoBM`, `ME1-BM2`, `SMALL-HiBM`, `BIG-LoBM`, `ME2-BM2`, `BIG-HiBM`.
  Size/momentum columns are `SMALL-LoPRIOR`, `ME1-PRIOR2`, `SMALL-HiPRIOR`, `BIG-LoPRIOR`, `ME2-PRIOR2`, `BIG-HiPRIOR`.
  [Size/value portfolios](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/Data_Library/six_portfolios.html)
  form at each June end for returns from July through the following June.
  Size uses the June NYSE median market equity (ME).
  Book-to-market uses prior-year fiscal-end book equity divided by prior December ME, with NYSE 30th/70th percentile breakpoints.
  [Size/momentum portfolios](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/Data_Library/det_6_port_form_sz_pr_12_2.html)
  form each month at the previous month end.
  Size uses the monthly NYSE median ME; momentum uses returns from months t−12 through t−2, with NYSE 30th/70th percentile breakpoints.
  Both sorts intersect two size groups with three value or prior-return groups for NYSE, AMEX and NASDAQ stocks.
  Daily factors retain source trading dates. Both daily extracts start at **1963-07-01 by choice** to limit file size.
- Shiller: use `Data` sheet columns A/B/C/D/E/G/M. Retain months with all six requested numeric fields.
  CAPE starts in 1881. Earnings and dividends end in June 2023 in the published workbook.
  Parse numeric `YYYY.MM` dates with two month digits; `1881.1` means October.
  Round workbook numbers to six decimal places to remove spreadsheet arithmetic noise.
  This endpoint currently needs HTTP; the HTTPS endpoint fails. These are public data without credentials.
- Goyal–Welch: use `Annual` and `Monthly`, retaining all source predictor columns and all periods with Index/D12/E12.
  Those three fields are required; other predictors are optional and keep source gaps as `null`.
  Monthly `csp` covers 1937-05–2002-12. Annual `csp` covers 1937–2002, `cay` starts in 1945, and `ik` in 1947.
  Monthly and annual schemas differ because the source provides more annual predictors.
  Rates and returns stay in **decimal** units. Round workbook numbers to eight decimal places.
  No logarithmic predictors, spreads or equity premiums are derived here.
- FRED Treasury: use monthly-average `GS1/2/3/5/7/10/20/30` and `TB3MS`, with no API key.
  Keep months where every yield is available. This excludes early history and the GS30 reporting gap in 2002–2006.
  GS yields use an investment basis; TB3MS uses a discount basis. Yields are percent per year.
- GSW: take the final daily source observation of each completed month, then require all 30 yields.
  Keep its trading-day date. Exclude the current unfinished month; do not substitute an earlier complete day.
  `SVENY01`–`SVENY30` are continuously compounded annual zero-coupon yields in percent.
  Round to four decimal places, consistent with the precision of recent source rows.
  Partial historical maturity coverage before November 1985 is excluded.
  The pin `GSW_LAST_MONTH` in `scripts/data/fetch.py` ends both GSW datasets at the last month of the committed extract,
  because chapters pin numbers on it. A later month needs a review of those chapters first.
- GSW Svensson parameters: the same final daily observations as `gsw-zero-coupon`, from the same helper, so the dates are equal.
  `BETA0`–`BETA3` are in percent per year and `TAU1`, `TAU2` in years, as in the source header. Values keep full source precision.
  The yield of any maturity follows from the six parameters (Gürkaynak, Sack and Wright, 2007); the formula lives in the library.
  `BETA0` is below 1e-6 in absolute value in 34 months, the first on 1990-10-31, as in the source. No month has a missing parameter.
- Consumption: use quarterly real nondurable goods (`PCNDGC96`), real services (`PCESVC96`) and total population
  (`B230RC0Q173SBEA`). Keep quarters with all three fields. No monthly-to-quarterly averaging occurs.
  Real consumption is billions of chained 2017 dollars at a seasonally adjusted annual rate (SAAR).
  Population is thousands of persons, including Armed Forces overseas. These are levels, not per-person values.
  Chained-dollar components are not generally additive. Do not add them as an exact total real consumption series.
- Annual consumption: keep years with all five NIPA fields, from 1929.
  Nominal nondurable goods (`PCNDA`) and services (`PCESVA`) are billions of USD.
  Their chain-type price indexes (`DNDGRG3A086NBEA`, `DSERRG3A086NBEA`) use 2017=100.
  Total population (`B230RC0A052NBEA`) is thousands of persons, including Armed Forces overseas.
  Annual NIPA observations represent averages over the year, not end-of-year levels.
  Keep source units; no deflating, per-person scaling or logs occur here.
  Deflate each consumption component by its own index; chained-dollar components are not additive.
  All five IDs and units were checked against the CSV header and FRED series pages on 2026-11-02; no swaps.
- cay inputs: ten quarterly FRED series for the Lettau–Ludvigson (2001) consumption–wealth–income residual.
  Keep quarters with all ten fields, from 1951-Q4. Before then Z.1 net worth has year-end values only,
  so those isolated fourth quarters are dropped and the script fails on any gap in the quarterly run.
  No deflating, per-person scaling, logs or `cay` estimation happens here; the library does that.
  - Consumption: nominal nondurable goods (`PCND`) and services (`PCESV`), billions of USD at SAAR, with their
    chain-type price indexes (`DNDGRG3Q086SBEA`, `DSERRG3Q086SBEA`, 2017=100). Lettau–Ludvigson use real
    nondurables and services in 1992 chained dollars and remove shoes and clothing; these totals keep them.
  - Asset wealth: household and nonprofit net worth (`TNWBSHNO`), Z.1, **millions** of USD, end of quarter,
    not seasonally adjusted. It stands in for the Board's household net worth series used in the paper.
  - Labour income parts, billions of USD at SAAR: compensation of employees (`COE`, wages and salaries plus
    supplements, which covers the paper's "other labour income"), personal current transfer receipts
    (`A577RC1Q027SBEA`) and contributions for government social insurance, domestic (`A061RC1Q027SBEA`,
    employee and employer parts). The paper's labour income is wages and salaries plus transfers plus other
    labour income, minus social insurance contributions, minus a labour share of personal taxes.
    **Labour taxes are not removed here**, so labour income built from these columns is pre-tax.
  - Deflator and scale: PCE chain-type price index (`PCECTPI`, 2017=100) and total population
    (`B230RC0Q173SBEA`, thousands, including Armed Forces overseas). The paper deflates wealth and income by
    the PCE deflator with 1992=100 and uses per-person values.
  - Two ID swaps, both checked against the FRED CSV header and titles on 2026-10-23.
    `W209RC1Q027SBEA` (compensation of employees received) is discontinued and ends in 2015-Q2. FRED has no
    current quarterly series for that NIPA Table 2.1 line, so `COE` (Table 1.12 line 2, compensation paid)
    stands in. In this vintage its quarters equal the three-month means of the monthly received series
    `W209RC1` within 0.001%. `PCTR` is monthly, so `A577RC1Q027SBEA`, the quarterly series for the same
    Table 2.1 line, replaces it.
  - FRED sends these series as a ZIP with one CSV per aggregation type (`quarterly.csv` and
    `quarterly,_end_of_period.csv`). The script joins the CSVs by observation date.
- Broker-dealer balance sheet (`fred-broker-dealer-quarterly`): the Board's Financial Accounts (Z.1) series
  `BOGZ1FL664090005Q` (security brokers and dealers, total financial assets) and `BOGZ1FL664190005Q` (total
  liabilities), **millions** of USD, end of quarter, not seasonally adjusted, as published. Both are table L.130
  today; Adrian, Etula and Muir (2014) cite it as L.129. FRED titles checked on 2026-12-12: "Security Brokers and
  Dealers; Total Financial Assets, Level" and "Security Brokers and Dealers; Total Liabilities, Level". Dates are the
  first day of the quarter. Rows start in 1968-Q1, the sample start of Adrian, Etula and Muir (pdf p. 12); they
  define leverage as assets over assets minus liabilities (eq. 4, pdf p. 10), which the library computes, not this
  script. The file holds the vintage retrieved on the date above; Z.1 revises past quarters.
- He–Kelly–Manela capital ratio and factor (`hkm-capital-quarterly`, `hkm-capital-monthly`): from the zip
  `He_Kelly_Manela_Factors.zip`, the columns `intermediary_capital_ratio` (a ratio: market equity over market
  equity plus book assets minus book equity of the primary dealers' holding companies, end of period; eq. 6, pdf p. 15
  of He, Kelly and Manela) and `intermediary_capital_risk_factor` (the AR(1) innovation over the lagged ratio, a
  growth rate per quarter or per month) of `He_Kelly_Manela_Factors_quarterly.csv` and `_monthly.csv`, as published.
  Dates are the first day of the quarter or month (`yyyyq` 20182 is 2018-04-01; `yyyymm` 201811 is 2018-11-01).
  The quarterly file also has `aem_leverage_factor`, the Adrian–Etula–Muir factor from its authors (HKM pdf p. 56),
  taken from `He_Kelly_Manela_Factors_And_Test_Assets.csv`. It is a growth rate per quarter, null after 2012-Q4.
  No test-asset return column is kept, because some come from licensed sources. The readme says that the series
  after 2012-Q4 come from Bloomberg and differ slightly from the original CRSP–Compustat and Datastream data, that the
  last quarter is preliminary and often changes, and that the extension keeps the paper's AR(1) coefficients.
  The zip's files are dated 2019, and the samples end in 2018-Q3 (quarterly) and 2018-11 (monthly).
- Macro monthly: industrial production (`INDPRO`), the consumer price index for all urban consumers (`CPIAUCSL`)
  and the Chicago Fed National Activity Index (`CFNAI`). Keep months with all three fields, from 1967-03,
  when CFNAI starts, to 2026-09. Latest months of `INDPRO` and `CPIAUCSL` without a `CFNAI` value are dropped.
  Source units, no growth rates or averages: the library computes them.
  - `INDPRO`: index 2017=100, seasonally adjusted.
  - `CPIAUCSL`: index 1982–1984=100, seasonally adjusted.
  - `CFNAI`: a weighted average of standardised monthly indicators, 0 = trend growth; positive means
    above-trend growth. Bauer and Hamilton (2018) measure growth with its three-month average.
  - All three IDs and units were checked against the CSV header and FRED series pages on 2026-11-20; no swaps.
- Debt to GDP, annual: `FYPUGDA188S`, gross federal debt held by the public as a percent of GDP, 1939–2025.
  FRED builds it as `FYGFDPUB / GDPA * 100`. The numerator is debt at the end of the **fiscal year**
  (30 June until 1976, 30 September after); the denominator is calendar-year GDP. Each row is dated
  `YYYY-01-01` for that year. The FRED page does not state the valuation; `FYGFDPUB` comes from the OMB and
  CEA tables, which count debt held by the public at face value, as Krishnamurthy and Vissing-Jorgensen (2012) do.
  Chosen because it has the longest annual history of the FRED debt-to-GDP series. The quarterly series
  `FYGFGDQ188S` starts in 1970. The ID and units were checked against the CSV header and FRED series page on
  2026-11-20; no swaps.
- Livingston S&P 500 forecasts (`livingston-sp500-semiannual`): the survey's `SPIF` variable, mean forecasts of the S&P 500 index
  in **index points** as published, one row per survey, dated the first day of the survey month (June and December).
  `base` is the base-period level shown to forecasters (`SPIF_BP`), `nowcast` the zero-month mean (`SPIF_ZM`), `forecast_6m` and
  `forecast_12m` the six- and twelve-month means. `#N/A` becomes `null`. Nagel and Xu (2023, working paper of April 2023) use
  these means: the twelve-month to zero-month ratio from June 1992 and the twelve-month to six-month ratio before (pdf pp. 8
  and 11), over 1952Q2–2020Q4 (Table 1, pdf p. 9). The file keeps the series to the present and computes no ratio.
  - **Splice.** `means.xlsx`, sheet `SPIF`, covers 1946-06 to 2026-12 (162 surveys). `SPI_Means.xls`, sheet `AMEAN`
    (`spi6`, `spi12`, Excel serial dates), covers 1952-06 to 1990-06 (77 surveys) and holds only the six- and twelve-month
    means. Each cell takes the `means.xlsx` value; where that is `#N/A`, the old file fills `forecast_6m` and `forecast_12m`.
    The two files overlap on these 77 dates, and `means.xlsx` has no six- or twelve-month value there, so the old file fills
    every one of them and no value is overridden. From 1990-12 the six- and twelve-month means are `means.xlsx` values.
    Nowcasts start in 1992-06. The `means.xlsx` base values start in 1946-06, so the rows before 1952-06 hold only `base`.
    `base` is `null` in eight surveys (1966-06, 1983-06 to 1985-12 and 1987-12), where the old file still has forecasts.
- Ken French 25 size and beta portfolios (`ff25-size-beta-monthly`): the first table of `25_Portfolios_ME_BETA_5x5_CSV.zip`,
  "Average Value Weighted Returns -- Monthly", in **percent per month** as published, from 1963-07 (the file's start) to 2026-10.
  Column names are the file's, with spaces replaced by hyphens: `SMALL-LoBETA`, `ME1-BETA2`, ..., `BIG-HiBETA`. Size runs from 1 to 5,
  then beta from low to high within each size (5×5 sort; the four corners keep the file's `SMALL`/`BIG` names).
  Vintage line of the file: "This file was created using the 202610 CRSP database." Portfolios form at each June end.
  Beta is estimated from monthly returns of the past 60 months, requiring at least 24, by the Scholes–Williams method;
  the breakpoints and portfolios include utilities and financials. Annual returns and equal-weighted tables are not kept.
  Di Tella, Hébert, Kurlat and Wang (2024, NBER working paper 31596) need test assets with a wide spread of betas
  (pdf pp. 18–19). No month has a missing value in the kept range.
- Excess bond premium (`fed-ebp-monthly`): Gilchrist and Zakrajšek's credit spread (`gz_spread`), excess bond premium (`ebp`)
  and model-implied recession probability (`est_prob`, a probability between 0 and 1), as the Board posts them, from 1973-01
  to 2026-11. The spread and the premium are in **percentage points**. Dates are the first day of the month, as in the source.
  The Board revises the whole history each month (revised balance-sheet data), so the file holds the vintage retrieved on the
  date above. From the September 2026 release the Board takes a small subset of bond characteristics from another commercial
  data provider, with the methodology unchanged and earlier data left unrevised. Di Tella et al. use the premium as an instrument
  (pdf pp. 20–21). The Board's terms and citation are in the table.
- Unemployment rate (`fred-unrate-monthly`): FRED `UNRATE`, civilian unemployment rate for ages 16 and over, **percent**,
  seasonally adjusted, monthly from 1948-01 to 2026-11. Dates are the first day of the month. Di Tella et al. use it as an
  instrument (pdf pp. 20–21). BLS revises seasonal factors each January, so past values can change.

### OSAP returns and signal documentation

The OSAP vintage is **October 2025, v2.0.0**, retrieved on **2026-10-24**.
The pipeline pins file IDs from that release, rather than the package's latest release.
The data page's signal-documentation shortcut points to an older copy without the 2025 citation column.
Use `SignalDoc.csv` inside the October 2025 release folder (linked in the table).
Raw downloads are cached with the `osap-202510-` prefix:

| Published filename | Google Drive file ID | Use |
| --- | --- | --- |
| `SignalDoc.csv` | `1rdi0jTPSA6xtn6TpQAMT5WyEczQ1gK59` | Signal metadata and selection |
| `PredictorLSretWide.csv` | `10sOryk_ddjkXagaajTKUk1nwJs2ZLRiI` | Original-paper monthly long–short returns |
| `PredictorAltPorts_LiqScreen_VWforce.zip` | `1KZE3FgBxFPaNOyxoRw63ubZHOlkR9kZW` | Published value-weighting variant; measured, omitted by size rule |
| `PredictorAltPorts_LiqScreen_ME_gt_NYSE20pct.zip` | `1Q4YatQ3soRU_V7VeACwUn2bnCnmhDUI2` | Published NYSE 20th-percentile size-screen variant; measured, omitted by size rule |

Each ZIP contains a CSV with the same basename. The variants contain OSAP's published `port=LS` returns.
`VWforce` changes stock weights to value weights. `ME_gt_NYSE20pct` uses `me > me_nyse20`.
These follow the original-paper settings except for the named change. No variant is built from stock data.
See the release's [portfolio construction code](https://github.com/OpenSourceAP/CrossSection/blob/v2.0.0/Portfolios/Code/30_PredictorAltPorts.R).

Select only `Cat.Signal=Predictor` and `Predictability in OP=1_clear`: **165 signals**.
Exclude the 47 `2_likely` predictors, placebos and dropped signals. Sort acronyms alphabetically.
Keep published returns unchanged in **percent per month**, without rounding or sign changes.
OSAP multiplies CRSP returns by 100 in its [source processing](https://github.com/OpenSourceAP/CrossSection/blob/v2.0.0/Portfolios/Code/11_ProcessCRSP.R).
Convert source trading-day dates to the first day of the observation month, matching other monthly series.
All signal columns use `required: false`; missing histories remain `null`, including gaps after a signal ends.
The data page notes that option-implied-volatility signals end in December 2022 in this release.
No means, t-statistics or other return summaries are calculated.

Measure each JSON file at full precision. If it exceeds **1,500,000 bytes**, start at 1963-01.
The original-paper file still exceeds that limit, so keep only `osap-ls-monthly` and `osap-signals`.
Both published variants are downloaded and measured on each rebuild, but their JSON files are omitted.
The original-paper file has an explicit exception to the pipeline's normal 1 MB output check.
The task outcome records all three measured sizes after the cut.

`osap-signals.json` is metadata, not a dated series. It has `id`, `title`, `source`, `url`,
`citation`, `retrieved`, `release` and `signals`. Each signal has `acronym`, `authors`,
`publicationYear`, `journal`, `sampleStartYear`, `sampleEndYear`, `category` and `predictability`.
Year fields are integers from the original paper metadata. `journal` retains the source abbreviation.
`category` is OSAP's `Cat.Signal` (`Predictor`); `predictability` retains `1_clear`.
There is one record per included signal, in the same order as the return columns.
Use its separate typed loader; it does not pass through `loadSeries`:

```ts
import { loadOsapSignals } from '../lib/data/osap-signals';

const documentation = await loadOsapSignals();
const paper = documentation.signals.find(({ acronym }) => acronym === 'BM');
```

## SPF individual forecasts

`spf-rates-quarterly.json` holds the Survey of Professional Forecasters' individual forecasts of the
three-month Treasury bill rate (`TBILL`) and the ten-year Treasury bond rate (`TBOND`). It is not a dated
series: a quarter repeats across forecasters, which `loadSeries` forbids. It has `id`, `title`, `source`, `url`,
`citation`, `retrieved`, `frequency`, `columns` and `variables`. Each variable has a `description` and `rows`,
sorted by (quarter, ID), with unique pairs. A row is `[quarter, id, industry, h0, h1, h2, h3, h4]`.
Use its own typed loader:

```ts
import { loadSpfRates } from '../lib/data/spf';

const { variables } = await loadSpfRates();
const firstRow = variables.TBILL.rows[0];
```

Source sheets `TBILL` and `TBOND` of `SPFmicrodata.xlsx` have the columns `YEAR`, `QUARTER`, `ID`, `INDUSTRY` and
`TBILL1`…`TBILL6` (`TBOND1`…`TBOND6`). The extract keeps columns 2 to 6 as `h0`…`h4`, unchanged, in **percent**.
Column 1 is the previous quarter's value and is dropped. Variable choice follows Bordalo, Gennaioli, Ma and
Shleifer (2020), Table 1 and its description of SPF forecasts and actuals (NBER working paper 24932, pp. 9–10).

**Dating.** Survey quarter $t$ is the quarter in which the survey is taken. `h0` forecasts the quarterly
average rate for quarter $t$ itself, `h1` for $t+1$, up to `h4` for $t+4$. The `quarter` field is the first day
of quarter $t$ (1981-07-01 is 1981:Q3). A forecast made in $t$ for $t+3$ is `h3`.

**Selection.** Drop rows where all five forecasts are missing. Source `#N/A` becomes `null` in a forecast and
in `industry`; partial rows stay. The first survey quarters are 1981:Q3 for `TBILL` and 1992:Q1 for `TBOND`.
`industry` is the Bank's code (1, 2 or 3) and is `null` where the file has none. `id` identifies a forecaster
only approximately: the Bank's caveats say an ID can change hands, so do not treat it as a person.
No consensus, revision or forecast error is computed here.

**Actuals** come from `fred-treasury-monthly`: `TB3MS` for `TBILL` and `GS10` for `TBOND`. Take the monthly
mean of each quarter's three months, then compare it with `h0`…`h4` of the matching quarter. The limit: the SPF
forecasts the quarterly average of the daily rate, and a mean of monthly means weights days unequally, because
months have different numbers of trading days.

The extract is under the 600 KB limit, so all five horizons stay. The 1 MB output check of `fetch.py` covers it.

## Typed loaders and validation

```ts
import { loadSeries, getColumn, betweenDates, dateRange } from '../lib/data/series';

const factors = await loadSeries('ff3-monthly');
const sample = betweenDates(factors, '2000-01-01', '2020-12-01');
const marketPercent = getColumn(sample, 'Mkt-RF');
const coverage = dateRange(sample);
```

Dataset IDs and numeric column names are checked by TypeScript.
Loads are asynchronous; Vite creates a separate chunk for each requested JSON file.
`getColumn` returns `number | null` cells, so callers must handle optional predictors.
`betweenDates` includes both bounds and keeps source metadata. `dateRange` returns `null` for an empty sample.
Use full ISO date bounds. A slice ending on `2020-01-01` excludes the GSW observation on `2020-01-31`.

`src/lib/data/series.test.ts` checks each dataset's schema, dates, required values and three raw-source cells.
Comments identify the original workbook sheet and cell or CSV line and column.
Tests run offline against checked-in JSON. If a source revises a reference value, inspect the raw file before updating its test.

`src/lib/data/osap-signals.test.ts` checks metadata fields, a raw documentation record,
and agreement between the documented signals and the return columns.

`src/lib/data/spf.test.ts` checks the schema, sorted unique (quarter, ID) pairs and three or more raw workbook cells per variable.
