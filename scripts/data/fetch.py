"""Rebuild the public course datasets (Python 3.11+, curl required).

Setup: python3 -m venv .venv && .venv/bin/python3 -m pip install -r scripts/data/requirements.txt
Run: npm run data

CLI Arguments:
--refresh: download current source files instead of using the raw cache.

Reads public CSV/ZIP/XLS/XLSX sources into ignored data-raw/ and rewrites all
src/data/series/*.json. Processing only. Each row follows the columns array;
column zero is an ISO date, all other cells are finite source-unit numbers or declared optional nulls.
"""

from __future__ import annotations

import argparse
import csv
import json
import logging
import math
import re
import subprocess
from datetime import date
from decimal import Decimal
from io import StringIO
from itertools import pairwise
from pathlib import Path
from zipfile import ZipFile, is_zipfile

import openpyxl
import xlrd
from rich.logging import RichHandler

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RAW = PROJECT_ROOT / "data-raw"
OUTPUT = PROJECT_ROOT / "src/data/series"
FRENCH = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/"
FRENCH_PAGE = (
    "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html"
)
FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id="
LOG = logging.getLogger(__name__)


def download(filename: str, url: str, refresh: bool) -> Path:
    """Cache only successful responses; retain their actual retrieval date."""
    path = RAW / filename
    if refresh or not path.exists():
        temporary = path.with_suffix(path.suffix + ".tmp")
        LOG.info("Downloading %s", url)
        try:
            subprocess.run(
                [
                    "curl",
                    "--fail",
                    "--location",
                    "--silent",
                    "--show-error",
                    "--retry",
                    "2",
                    "--max-time",
                    "120",
                    url,
                    "--output",
                    str(temporary),
                ],
                check=True,
            )
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    return path


def column(name: str, unit: str, description: str) -> dict:
    return {"name": name, "unit": unit, "description": description, "required": True}


def numeric(value: object) -> float | None:
    if value is None or str(value).strip() in ("", "NA", "N/A", "."):
        return None
    try:
        number = float(value)
    except (ValueError, TypeError):
        return None
    return number if math.isfinite(number) else None


def complete(values: list) -> bool:
    return all(value is not None for value in values)


def series(
    identifier: str,
    title: str,
    source: str,
    url: str,
    citation: str,
    frequency: str,
    columns: list[dict],
    rows: list[list],
    inputs: list[Path],
) -> dict:
    if not rows:
        raise ValueError(
            f"{identifier}: source layout changed or no complete observations"
        )
    if rows != sorted(rows) or len({row[0] for row in rows}) != len(rows):
        raise ValueError(f"{identifier}: dates must be sorted and unique")
    if any(
        len(row) != len(columns) + 1
        or any(
            col["required"] and row[index + 1] is None
            for index, col in enumerate(columns)
        )
        for row in rows
    ):
        raise ValueError(f"{identifier}: incomplete or malformed row")
    return {
        "id": identifier,
        "title": title,
        "source": source,
        "url": url,
        "citation": citation,
        "retrieved": max(
            date.fromtimestamp(path.stat().st_mtime).isoformat() for path in inputs
        ),
        "frequency": frequency,
        "columns": [
            column("date", "ISO 8601", "Observation period; see docs/DATA.md"),
            *columns,
        ],
        "rows": rows,
    }


def french(
    filename: str,
    identifier: str,
    title: str,
    names: list[str],
    refresh: bool,
    *,
    frequency: str = "monthly",
    first_date: str = "0001-01-01",
) -> dict:
    path = download(filename + "_CSV.zip", FRENCH + filename + "_CSV.zip", refresh)
    with ZipFile(path) as archive:
        text = archive.read(archive.namelist()[0]).decode("utf-8-sig")
    records = list(csv.reader(StringIO(text, newline="")))
    date_pattern = r"\s*\d{8}\s*" if frequency == "daily" else r"\s*\d{6}\s*"
    start = next(
        i for i, row in enumerate(records) if row and re.fullmatch(date_pattern, row[0])
    )
    # French portfolio headers use spaces; our column names use hyphens.
    header = ["-".join(value.split()) for value in records[start - 1][1:]]
    if filename == "25_Portfolios_5x5":
        # Preserve the existing 5×5 schema's numbered corner portfolios.
        corners = {
            "SMALL-LoBM": "ME1-BM1",
            "SMALL-HiBM": "ME1-BM5",
            "BIG-LoBM": "ME5-BM1",
            "BIG-HiBM": "ME5-BM5",
        }
        header = [corners.get(name, name) for name in header]
    if header != names:
        raise ValueError(f"{filename}: unexpected header {header}")
    rows = []
    for record in records[start:]:
        if not record or not re.fullmatch(date_pattern, record[0]):
            break  # First block only: excludes annual and equal-weighted tables.
        stamp = record[0].strip()
        observation_date = (
            date(int(stamp[:4]), int(stamp[4:6]), int(stamp[6:])).isoformat()
            if frequency == "daily"
            else date(int(stamp[:4]), int(stamp[4:6]), 1).isoformat()
        )
        values = [numeric(value) for value in record[1:]]
        if len(values) != len(names):
            raise ValueError(f"{filename}: unexpected columns")
        if (
            observation_date >= first_date
            and complete(values)
            and not any(value in (-99.99, -999) for value in values)
        ):
            rows.append([observation_date, *values])
    return series(
        identifier,
        title,
        "Kenneth French Data Library",
        FRENCH + filename + "_CSV.zip",
        "Fama and French (1993), Journal of Financial Economics 33, 3–56; "
        "Fama and French (2015), Journal of Financial Economics 116, 1–22. "
        "Momentum: Carhart (1997), Journal of Finance 52, 57–82.",
        frequency,
        [
            column(
                name,
                "percent",
                f"{frequency.title()} return; source units (not decimal returns)",
            )
            for name in names
        ],
        rows,
        [path],
    )


def fred(
    identifier: str,
    title: str,
    names: list[str],
    columns: list[dict],
    frequency: str,
    refresh: bool,
    citation: str = "Board of Governors of the Federal Reserve System (H.15) / U.S. Bureau of "
    "Economic Analysis (NIPA), retrieved from FRED, Federal Reserve Bank of St. Louis.",
    nullable: tuple[str, ...] = (),
) -> dict:
    """Keep a row when every column not in `nullable` has a value; nullable columns hold null."""
    for col in columns:
        if col["name"] in nullable:
            col["required"] = False
    url = FRED + ",".join(names)
    path = download(identifier + ".csv", url, refresh)
    # FRED sends a ZIP with one CSV per frequency or aggregation (e.g. Z.1 end of period).
    if is_zipfile(path):
        with ZipFile(path) as archive:
            texts = [
                archive.read(name).decode()
                for name in sorted(archive.namelist())
                if name.endswith(".csv")
            ]
    else:
        texts = [path.read_text()]
    header, merged = [], {}
    for text in texts:
        records = csv.DictReader(StringIO(text))
        if not records.fieldnames or records.fieldnames[0] != "observation_date":
            raise ValueError(
                f"{identifier}: unexpected FRED header {records.fieldnames}"
            )
        header += records.fieldnames[1:]
        for record in records:
            merged.setdefault(record["observation_date"], {}).update(record)
    if sorted(header) != sorted(names):
        raise ValueError(f"{identifier}: unexpected FRED header {header}")
    rows = []
    for stamp, record in sorted(merged.items()):
        values = [numeric(record.get(name)) for name in names]
        if complete([v for name, v in zip(names, values) if name not in nullable]):
            rows.append([stamp, *values])
    return series(
        identifier,
        title,
        "FRED, Federal Reserve Bank of St. Louis",
        url,
        citation,
        frequency,
        columns,
        rows,
        [path],
    )


def shiller(refresh: bool) -> dict:
    url = "http://www.econ.yale.edu/~shiller/data/ie_data.xls"
    path = download("ie_data.xls", url, refresh)
    sheet = xlrd.open_workbook(path).sheet_by_name("Data")
    names = [
        ("price", 1, "USD", "S&P composite stock price"),
        ("dividend", 2, "USD/year", "Annualized dividend per index unit"),
        ("earnings", 3, "USD/year", "Annualized earnings per index unit"),
        ("cpi", 4, "index 1982–84=100", "Consumer Price Index"),
        ("long_rate", 6, "percent", "Long-term interest rate"),
        ("cape", 12, "ratio", "Cyclically adjusted price/earnings ratio"),
    ]
    rows = []
    for record in sheet.get_rows():
        stamp = numeric(record[0].value)
        if stamp is None or not 1800 < stamp < 2200:
            continue
        # Decimal avoids interpreting October (e.g. 1881.10) as January.
        year_month = f"{Decimal(str(stamp)):.2f}"
        year, month = year_month.split(".")
        values = [numeric(record[index].value) for _, index, _, _ in names]
        if complete(values):
            rows.append(
                [
                    date(int(year), int(month), 1).isoformat(),
                    *[round(value, 6) for value in values],
                ]
            )
    return series(
        "shiller-monthly",
        "Shiller stock market data",
        "Robert Shiller, Yale University",
        url,
        "Robert J. Shiller, Irrational Exuberance, 3rd ed. (2015), "
        "updated online data, Yale University.",
        "monthly",
        [column(name, unit, description) for name, _, unit, description in names],
        rows,
        [path],
    )


GSW_URL = "https://www.federalreserve.gov/data/yield-curve-tables/feds200628.csv"
GSW_CITATION = (
    "Gürkaynak, Sack and Wright (2007), The U.S. Treasury yield curve: 1961 "
    "to the present, Journal of Monetary Economics 54, 2291–2304; FEDS 2006-28."
)
GSW_YIELDS = [f"SVENY{year:02}" for year in range(1, 31)]
# Last month of the committed extract. Chapters 40 to 42 pin numbers on it; raise it only
# together with a review of those chapters, so a rerun adds no month after this one.
GSW_LAST_MONTH = "2026-09"


def gsw_month_ends(refresh: bool) -> tuple[Path, list[dict[str, str]]]:
    """Final daily GSW record of each completed month with all 30 yields.

    Both GSW datasets take their dates from here, so they cover the same months.
    """
    path = download("feds200628.csv", GSW_URL, refresh)
    text = path.read_text(encoding="utf-8-sig")
    reader = csv.DictReader(StringIO(text[text.index("Date,BETA0,") :]))
    # Keep the last source observation, even if incomplete, before dropping missing months.
    monthly = {record["Date"][:7]: record for record in reader}
    # Exclude the current, unfinished month; retain last trading-day date for auditability.
    records = [
        record
        for month, record in sorted(monthly.items())
        if month <= GSW_LAST_MONTH
        and month < date.today().strftime("%Y-%m")
        and all(numeric(record[name]) is not None for name in GSW_YIELDS)
    ]
    return path, records


def gsw(refresh: bool) -> dict:
    path, records = gsw_month_ends(refresh)
    rows = [
        [record["Date"], *[round(numeric(record[name]), 4) for name in GSW_YIELDS]]
        for record in records
    ]
    return series(
        "gsw-zero-coupon",
        "GSW zero-coupon Treasury yields, end of month",
        "Board of Governors of the Federal Reserve System",
        GSW_URL,
        GSW_CITATION,
        "monthly",
        [
            column(
                name,
                "percent/year",
                f"{year}-year continuously compounded zero-coupon yield",
            )
            for year, name in enumerate(GSW_YIELDS, 1)
        ],
        rows,
        [path],
    )


def gsw_svensson(refresh: bool) -> dict:
    path, records = gsw_month_ends(refresh)
    names = ["BETA0", "BETA1", "BETA2", "BETA3", "TAU1", "TAU2"]
    descriptions = {
        "BETA0": ("percent/year", "Svensson level parameter"),
        "BETA1": ("percent/year", "Svensson slope parameter"),
        "BETA2": ("percent/year", "Svensson first curvature parameter"),
        "BETA3": ("percent/year", "Svensson second curvature parameter"),
        "TAU1": ("years", "Svensson first decay parameter"),
        "TAU2": ("years", "Svensson second decay parameter"),
    }
    # Full precision: the yields at any maturity follow from these six numbers.
    rows = [
        [record["Date"], *[numeric(record[name]) for name in names]]
        for record in records
    ]
    return series(
        "gsw-svensson-parameters",
        "GSW Svensson curve parameters, end of month",
        "Board of Governors of the Federal Reserve System",
        GSW_URL,
        GSW_CITATION,
        "monthly",
        [
            {**column(name, *descriptions[name]), "required": False}
            for name in names
        ],
        rows,
        [path],
    )


def goyal_welch(refresh: bool) -> list[dict]:
    url = "https://docs.google.com/spreadsheets/d/1qwpl2R_DNujpU5YUkk8lacP1tTeMb9iJ/export?format=xlsx"
    path = download("PredictorData2025.xlsx", url, refresh)
    descriptions = {
        "Index": ("index", "S&P 500 index level"),
        "D12": ("USD/year", "Trailing 12-month dividends"),
        "E12": ("USD/year", "Trailing 12-month earnings"),
        "b/m": ("ratio", "Book-to-market ratio"),
        "tbl": ("decimal/year", "Treasury bill rate"),
        "AAA": ("decimal/year", "AAA-rated corporate bond yield"),
        "BAA": ("decimal/year", "BAA-rated corporate bond yield"),
        "lty": ("decimal/year", "Long-term government bond yield"),
        "cay": ("log ratio", "Consumption, wealth and income residual"),
        "ntis": ("ratio", "Net equity expansion"),
        "Rfree": ("decimal/period", "Risk-free return"),
        "infl": ("decimal/period", "Inflation rate"),
        "eqis": ("ratio", "Equity issuance share"),
        "ltr": ("decimal/period", "Long-term government bond return"),
        "corpr": ("decimal/period", "Long-term corporate bond return"),
        "svar": ("squared decimal returns", "Stock return variance"),
        "csp": ("ratio", "Cross-sectional premium (discontinued series)"),
        "ik": ("ratio", "Investment-to-capital ratio"),
        "CRSP_SPvw": (
            "decimal/period",
            "CRSP value-weighted S&P return with dividends",
        ),
        "CRSP_SPvwx": (
            "decimal/period",
            "CRSP value-weighted S&P return without dividends",
        ),
    }
    datasets = []
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet_name, frequency in [("Monthly", "monthly"), ("Annual", "annual")]:
            records = iter(workbook[sheet_name].values)
            header = list(next(records))
            names = [name for name in header[1:] if name is not None]
            if set(names) - descriptions.keys():
                raise ValueError(f"Unknown Goyal–Welch columns: {names}")
            columns = [column(name, *descriptions[name]) for name in names]
            # Preserve early and discontinued predictor histories rather than filling gaps.
            for col in columns:
                col["required"] = col["name"] in ("Index", "D12", "E12")
            rows = []
            for record in records:
                if numeric(record[0]) is None:
                    continue
                stamp = str(int(record[0]))
                observation = (
                    f"{stamp[:4]}-{stamp[4:]}-01"
                    if frequency == "monthly"
                    else f"{stamp}-01-01"
                )
                values = [
                    round(value, 8) if (value := numeric(cell)) is not None else None
                    for cell in record[1 : len(names) + 1]
                ]
                if complete(values[:3]):
                    rows.append([observation, *values])
            datasets.append(
                series(
                    f"goyal-welch-{frequency}",
                    f"Goyal–Welch equity premium predictors ({frequency})",
                    "Amit Goyal, updated Welch–Goyal data through 2025",
                    url,
                    "Welch and Goyal (2008), A Comprehensive Look at the Empirical Performance "
                    "of Equity Premium Prediction, Review of Financial Studies 21, 1455–1508; update through 2025.",
                    frequency,
                    columns,
                    rows,
                    [path],
                )
            )
    finally:
        workbook.close()
    return datasets


OSAP_RELEASE = "October 2025 (v2.0.0)"
OSAP_PAGE = "https://www.openassetpricing.com/data/"
OSAP_CITATION = (
    "Chen and Zimmermann (2022), Open Source Cross-Sectional Asset Pricing, "
    "Critical Finance Review 11, 207–264."
)
OSAP_FILES = {
    "SignalDoc.csv": "1rdi0jTPSA6xtn6TpQAMT5WyEczQ1gK59",
    "PredictorLSretWide.csv": "10sOryk_ddjkXagaajTKUk1nwJs2ZLRiI",
    "PredictorAltPorts_LiqScreen_VWforce.zip": "1KZE3FgBxFPaNOyxoRw63ubZHOlkR9kZW",
    "PredictorAltPorts_LiqScreen_ME_gt_NYSE20pct.zip": "1Q4YatQ3soRU_V7VeACwUn2bnCnmhDUI2",
}


def json_content(item: dict) -> str:
    return (
        json.dumps(item, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        + "\n"
    )


def osap(refresh: bool) -> list[dict]:
    """Keep published clear predictors; never construct alternative portfolios."""
    paths = {
        name: download(
            f"osap-202510-{name}",
            f"https://drive.google.com/uc?export=download&id={file_id}",
            refresh,
        )
        for name, file_id in OSAP_FILES.items()
    }
    with paths["SignalDoc.csv"].open(encoding="utf-8-sig", newline="") as handle:
        records = [
            record
            for record in csv.DictReader(handle)
            if record["Cat.Signal"] == "Predictor"
            and record["Predictability in OP"] == "1_clear"
        ]
    records.sort(key=lambda record: record["Acronym"])
    names = [record["Acronym"] for record in records]
    if not names or len(names) != len(set(names)):
        raise ValueError("OSAP: missing or duplicate clear predictor documentation")
    columns = [
        {
            **column(
                name,
                "percent/month",
                "Published long–short return; OSAP clear predictor",
            ),
            "required": False,
        }
        for name in names
    ]
    common = {
        "source": f"Open Source Asset Pricing, {OSAP_RELEASE}",
        "url": OSAP_PAGE,
        "citation": OSAP_CITATION,
        "retrieved": date.fromtimestamp(
            paths["SignalDoc.csv"].stat().st_mtime
        ).isoformat(),
        "release": OSAP_RELEASE,
    }
    documentation = {
        "id": "osap-signals",
        "title": "Open Source Asset Pricing clear predictor documentation",
        **common,
        "signals": [
            {
                "acronym": record["Acronym"],
                "authors": record["Authors"],
                "publicationYear": int(record["Year"]),
                "journal": record["Journal"],
                "sampleStartYear": int(record["SampleStartYear"]),
                "sampleEndYear": int(record["SampleEndYear"]),
                "category": record["Cat.Signal"],
                "predictability": record["Predictability in OP"],
            }
            for record in records
        ],
    }
    datasets = []
    variants = [
        ("osap-ls-monthly", "original-paper portfolios", "PredictorLSretWide.csv"),
        (
            "osap-ls-vw-monthly",
            "value-weighted original-paper portfolios",
            "PredictorAltPorts_LiqScreen_VWforce.zip",
        ),
        (
            "osap-ls-exmicro-monthly",
            "original-paper portfolios, ME > NYSE 20th percentile",
            "PredictorAltPorts_LiqScreen_ME_gt_NYSE20pct.zip",
        ),
    ]
    for identifier, title, filename in variants:
        path = paths[filename]
        if path.suffix == ".zip":
            with ZipFile(path) as archive:
                member = filename.removesuffix(".zip") + ".csv"
                # Read OSAP's published LS rows, rather than subtracting portfolio legs.
                with archive.open(member) as handle:
                    text = handle.read().decode("utf-8-sig")
            observations: dict[str, dict[str, float | None]] = {}
            for record in csv.DictReader(StringIO(text)):
                if record["port"] != "LS" or record["signalname"] not in names:
                    continue
                stamp = record["date"][:7] + "-01"
                values = observations.setdefault(stamp, {})
                if record["signalname"] in values:
                    raise ValueError(f"{identifier}: duplicate signal/month")
                values[record["signalname"]] = numeric(record["ret"])
            if {name for values in observations.values() for name in values} != set(
                names
            ):
                raise ValueError(f"{identifier}: missing clear predictors")
            rows = [
                [stamp, *[values.get(name) for name in names]]
                for stamp, values in sorted(observations.items())
            ]
        else:
            with path.open(encoding="utf-8-sig", newline="") as handle:
                reader = csv.DictReader(handle)
                if not set(names).issubset(reader.fieldnames or []):
                    raise ValueError(f"{identifier}: missing clear predictors")
                rows = [
                    [
                        record["date"][:7] + "-01",
                        *[numeric(record[name]) for name in names],
                    ]
                    for record in reader
                ]
        item = series(
            identifier,
            f"OSAP {title}",
            common["source"],
            OSAP_PAGE,
            OSAP_CITATION,
            "monthly",
            columns,
            rows,
            [path, paths["SignalDoc.csv"]],
        )
        if len(json_content(item).encode()) > 1_500_000:
            item["rows"] = [row for row in rows if row[0] >= "1963-01-01"]
        LOG.info(
            "%s: %s–%s, %s signals, %s bytes",
            identifier,
            item["rows"][0][0],
            item["rows"][-1][0],
            len(names),
            len(json_content(item).encode()),
        )
        datasets.append(item)
    if any(len(json_content(item).encode()) > 1_500_000 for item in datasets):
        LOG.info(
            "OSAP exceeds 1.5 MB after 1963 cut; retaining original-paper returns only"
        )
        datasets = datasets[:1]
    return [*datasets, documentation]


SPF_URL = (
    "https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/"
    "survey-of-professional-forecasters/historical-data/SPFmicrodata.xlsx"
)
SPF_CITATION = (
    "Federal Reserve Bank of Philadelphia, Survey of Professional Forecasters, "
    "individual forecasts (TBILL, TBOND). Croushore (1993), Introducing: The Survey "
    "of Professional Forecasters, Business Review, Nov/Dec, 3–15."
)
SPF_VARIABLES = {
    "TBILL": "Three-month Treasury bill rate",
    "TBOND": "Ten-year Treasury bond rate",
}


def spf(refresh: bool) -> dict:
    """Keep the SPF's five quarterly-average forecasts (columns 2 to 6) as published."""
    path = download("spf-microdata.xlsx", SPF_URL, refresh)
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    variables = {}
    try:
        for name, label in SPF_VARIABLES.items():
            sheet = workbook[name]
            rows_iter = sheet.iter_rows(values_only=True)
            header = list(next(rows_iter))
            expected = ["YEAR", "QUARTER", "ID", "INDUSTRY"] + [
                f"{name}{k}" for k in range(1, 7)
            ]
            if header[:10] != expected:
                raise ValueError(f"spf-rates-quarterly: {name} layout changed")
            rows = []
            for year, quarter, forecaster, industry, _, *forecasts in rows_iter:
                values = [numeric(value) for value in forecasts[:5]]
                if all(value is None for value in values):
                    continue
                rows.append(
                    [
                        f"{int(year)}-{3 * int(quarter) - 2:02}-01",
                        int(forecaster),
                        None if numeric(industry) is None else int(industry),
                        *values,
                    ]
                )
            if not rows or rows != sorted(rows, key=lambda row: row[:2]):
                raise ValueError(f"spf-rates-quarterly: {name} rows empty or unsorted")
            keys = [row[:2] for row in rows]
            if len({tuple(key) for key in keys}) != len(keys):
                raise ValueError(f"spf-rates-quarterly: {name} duplicate quarter and ID")
            variables[name] = {"description": label, "rows": rows}
    finally:
        workbook.close()
    return {
        "id": "spf-rates-quarterly",
        "title": "Survey of Professional Forecasters, individual rate forecasts",
        "source": "Federal Reserve Bank of Philadelphia, Survey of Professional Forecasters",
        "url": SPF_URL,
        "citation": SPF_CITATION,
        "retrieved": date.fromtimestamp(path.stat().st_mtime).isoformat(),
        "frequency": "quarterly",
        "columns": [
            {"name": "quarter", "unit": "ISO 8601", "description": "First day of the survey quarter t"},
            {"name": "id", "unit": "integer", "description": "Forecaster identification number; see docs/DATA.md"},
            {"name": "industry", "unit": "code", "description": "Industry code (1, 2 or 3); null if not published"},
            *[
                {
                    "name": f"h{h}",
                    "unit": "percent",
                    "description": f"Forecast of the quarterly average rate for quarter t+{h}; null if missing",
                }
                for h in range(5)
            ],
        ],
        "variables": variables,
    }


LIVINGSTON_URL = (
    "https://www.philadelphiafed.org/-/media/FRBP/Assets/Surveys-And-Data/"
    "livingston-survey/historical-data/"
)
LIVINGSTON_PAGE = (
    "https://www.philadelphiafed.org/surveys-and-data/real-time-data-research/"
    "livingston-survey-historical-data"
)
LIVINGSTON_CITATION = (
    "Federal Reserve Bank of Philadelphia, Livingston Survey, mean forecasts of the "
    "S&P 500 index (SPIF)."
)


def livingston(refresh: bool) -> dict:
    """Splice SPI_Means.xls (1952-06 to 1990-06) under means.xlsx (SPIF, 1946-06 on).

    A cell takes the means.xlsx value; only where that is #N/A does the old file fill the
    6- and 12-month means. The two files never disagree: means.xlsx has no 6- or 12-month
    value before 1990-12.
    """
    new_path = download("livingston-means.xlsx", LIVINGSTON_URL + "means.xlsx", refresh)
    old_path = download("livingston-spi-means.xls", LIVINGSTON_URL + "SPI_Means.xls", refresh)
    workbook = openpyxl.load_workbook(new_path, read_only=True, data_only=True)
    try:
        records = list(workbook["SPIF"].iter_rows(values_only=True))
    finally:
        workbook.close()
    if list(records[0][:5]) != ["Date", "SPIF_BP", "SPIF_ZM", "SPIF_6M", "SPIF_12M"]:
        raise ValueError("livingston-sp500-semiannual: SPIF layout changed")
    old_book = xlrd.open_workbook(old_path)
    old_sheet = old_book.sheet_by_name("AMEAN")
    if old_sheet.row_values(0) != ["sasdate", "spi6", "spi12"]:
        raise ValueError("livingston-sp500-semiannual: AMEAN layout changed")
    old = {}
    for index in range(1, old_sheet.nrows):
        stamp, six, twelve = old_sheet.row_values(index)
        month = xlrd.xldate_as_datetime(stamp, old_book.datemode).date().replace(day=1)
        old[month.isoformat()] = [numeric(six), numeric(twelve)]
    rows = {}
    for stamp, *values in records[1:]:
        base, nowcast, six, twelve = (numeric(value) for value in values[:4])
        month = stamp.date().replace(day=1).isoformat()
        fill = old.get(month, [None, None])
        rows[month] = [
            base,
            nowcast,
            six if six is not None else fill[0],
            twelve if twelve is not None else fill[1],
        ]
    if not set(old) <= set(rows):
        raise ValueError("livingston-sp500-semiannual: SPI_Means date missing from means.xlsx")
    columns = [
        column("base", "index points", "Base-period level of the S&P 500 shown to forecasters (SPIF_BP); null in 8 surveys"),
        column("nowcast", "index points", "Mean zero-month forecast (SPIF_ZM); null before 1992-06"),
        column("forecast_6m", "index points", "Mean six-month forecast (SPIF_6M); null before 1952-06"),
        column("forecast_12m", "index points", "Mean twelve-month forecast (SPIF_12M); null before 1952-06"),
    ]
    for item in columns:
        item["required"] = False
    return series(
        "livingston-sp500-semiannual",
        "Livingston Survey, mean forecasts of the S&P 500 index",
        "Federal Reserve Bank of Philadelphia, Livingston Survey",
        LIVINGSTON_PAGE,
        LIVINGSTON_CITATION,
        "semiannual",
        columns,
        [[stamp, *values] for stamp, values in sorted(rows.items())],
        [new_path, old_path],
    )


EBP_URL = "https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv"
EBP_CITATION = (
    "Gilchrist and Zakrajšek (2012), Credit Spreads and Business Cycle Fluctuations, "
    "American Economic Review 102, 1692–1720; Favara, Gilchrist, Lewis and Zakrajšek (2016), "
    "Updating the Recession Risk and the Excess Bond Premium, FEDS Notes, Board of "
    "Governors of the Federal Reserve System, October 6, 2016."
)


def ebp(refresh: bool) -> dict:
    path = download("ebp.csv", EBP_URL, refresh)
    names = ["gz_spread", "ebp", "est_prob"]
    records = csv.DictReader(StringIO(path.read_text(encoding="utf-8-sig")))
    if records.fieldnames != ["date", *names]:
        raise ValueError(f"fed-ebp-monthly: unexpected header {records.fieldnames}")
    rows = [[record["date"], *(numeric(record[name]) for name in names)] for record in records]
    return series(
        "fed-ebp-monthly",
        "Gilchrist–Zakrajšek credit spread and excess bond premium",
        "Board of Governors of the Federal Reserve System, FEDS Notes",
        EBP_URL,
        EBP_CITATION,
        "monthly",
        [
            column("gz_spread", "percentage points", "GZ credit spread, average of corporate bond spreads over matched Treasuries"),
            column("ebp", "percentage points", "Excess bond premium: the part of the GZ spread not explained by default risk"),
            column("est_prob", "probability", "Model-implied probability of a recession within twelve months"),
        ],
        rows,
        [path],
    )


FF25_BETA_NAMES = [
    "SMALL-LoBETA", "ME1-BETA2", "ME1-BETA3", "ME1-BETA4", "SMALL-HiBETA",
    *(f"ME{size}-BETA{beta}" for size in (2, 3, 4) for beta in range(1, 6)),
    "BIG-LoBETA", "ME5-BETA2", "ME5-BETA3", "ME5-BETA4", "BIG-HiBETA",
]


HKM_URL = (
    "https://asafmanela.github.io/papers/hkm/intermediarycapitalrisk/"
    "He_Kelly_Manela_Factors.zip"
)
HKM_CITATION = (
    "He, Zhiguo, Bryan Kelly, and Asaf Manela, Intermediary Asset Pricing: New Evidence "
    "from Many Asset Classes, Journal of Financial Economics, 2017, Vol 126, Issue 1, pp. 1–35."
)
HKM_CAPITAL = ("intermediary_capital_ratio", "intermediary_capital_risk_factor")


def hkm_rows(archive: ZipFile, member: str, names: tuple[str, ...], monthly: bool) -> list[list]:
    """Read `names` from one CSV of the zip; yyyyq or yyyymm becomes the first day of the period."""
    records = csv.DictReader(StringIO(archive.read(member).decode()))
    key = "yyyymm" if monthly else "yyyyq"
    if not records.fieldnames or records.fieldnames[0] != key or not set(names) <= set(records.fieldnames):
        raise ValueError(f"{member}: layout changed")
    rows = []
    for record in records:
        # The test-asset file writes the quarter as 19701.0000.
        code = int(float(record[key]))
        year, period = divmod(code, 100 if monthly else 10)
        month = period if monthly else 3 * period - 2
        rows.append([f"{year}-{month:02}-01", *(numeric(record[name]) for name in names)])
    return rows


def hkm(refresh: bool) -> list[dict]:
    """Capital ratio and factor at both frequencies, plus the authors' AEM factor (quarterly)."""
    path = download("he-kelly-manela-factors.zip", HKM_URL, refresh)
    with ZipFile(path) as archive:
        quarterly = hkm_rows(archive, "He_Kelly_Manela_Factors_quarterly.csv", HKM_CAPITAL, False)
        monthly = hkm_rows(archive, "He_Kelly_Manela_Factors_monthly.csv", HKM_CAPITAL, True)
        aem = {
            row[0]: row[1:]
            for row in hkm_rows(
                archive, "He_Kelly_Manela_Factors_And_Test_Assets.csv", ("aem_leverage_factor",), False
            )
        }
    # Reference column: the authors' own AEM factor ends in 2012-Q4.
    quarterly = [[*row, *aem.get(row[0], [None])] for row in quarterly]

    def capital(per: str) -> list[dict]:
        return [
            column(
                HKM_CAPITAL[0],
                "ratio",
                "End-of-period market equity over market equity plus book assets minus book equity, primary-dealer holding companies",
            ),
            column(
                HKM_CAPITAL[1],
                f"growth rate per {per}",
                "AR(1) innovation to the capital ratio over the lagged ratio",
            ),
        ]

    aem_column = {
        **column(
            "aem_leverage_factor",
            "growth rate per quarter",
            "Adrian, Etula and Muir broker-dealer leverage factor from its authors; null after 2012-Q4",
        ),
        "required": False,
    }
    title = "He–Kelly–Manela intermediary capital ratio and factor"
    source = "Asaf Manela, personal website"
    return [
        series("hkm-capital-quarterly", title, source, HKM_URL, HKM_CITATION, "quarterly", [*capital("quarter"), aem_column], quarterly, [path]),
        series("hkm-capital-monthly", title, source, HKM_URL, HKM_CITATION, "monthly", capital("month"), monthly, [path]),
    ]


def build_all(refresh: bool) -> list[dict]:
    datasets = [
        french(
            "F-F_Research_Data_Factors",
            "ff3-monthly",
            "Fama–French three factors",
            ["Mkt-RF", "SMB", "HML", "RF"],
            refresh,
        ),
        french(
            "F-F_Research_Data_5_Factors_2x3",
            "ff5-monthly",
            "Fama–French five factors",
            ["Mkt-RF", "SMB", "HML", "RMW", "CMA", "RF"],
            refresh,
        ),
        french(
            "F-F_Momentum_Factor", "mom-monthly", "Momentum factor", ["Mom"], refresh
        ),
        french(
            "25_Portfolios_5x5",
            "ff25-size-bm-monthly",
            "25 size × book-to-market portfolios, value weighted",
            [f"ME{size}-BM{bm}" for size in range(1, 6) for bm in range(1, 6)],
            refresh,
        ),
        french(
            "30_Industry_Portfolios",
            "ff30-industry-monthly",
            "30 industry portfolios, value weighted",
            [
                "Food", "Beer", "Smoke", "Games", "Books", "Hshld", "Clths", "Hlth",
                "Chems", "Txtls", "Cnstr", "Steel", "FabPr", "ElcEq", "Autos",
                "Carry", "Mines", "Coal", "Oil", "Util", "Telcm", "Servs", "BusEq",
                "Paper", "Trans", "Whlsl", "Rtail", "Meals", "Fin", "Other",
            ],
            refresh,
            first_date="1926-07-01",
        ),
        french(
            "6_Portfolios_2x3",
            "ff6-size-bm-monthly",
            "6 size × book-to-market portfolios, value weighted",
            ["SMALL-LoBM", "ME1-BM2", "SMALL-HiBM", "BIG-LoBM", "ME2-BM2", "BIG-HiBM"],
            refresh,
        ),
        french(
            "6_Portfolios_ME_Prior_12_2",
            "ff6-size-mom-monthly",
            "6 size × momentum portfolios, value weighted",
            [
                "SMALL-LoPRIOR",
                "ME1-PRIOR2",
                "SMALL-HiPRIOR",
                "BIG-LoPRIOR",
                "ME2-PRIOR2",
                "BIG-HiPRIOR",
            ],
            refresh,
        ),
        french(
            "F-F_Research_Data_Factors_daily",
            "ff3-daily",
            "Fama–French three factors, daily",
            ["Mkt-RF", "SMB", "HML", "RF"],
            refresh,
            frequency="daily",
            first_date="1963-07-01",
        ),
        french(
            "F-F_Momentum_Factor_daily",
            "mom-daily",
            "Momentum factor, daily",
            ["Mom"],
            refresh,
            frequency="daily",
            first_date="1963-07-01",
        ),
        shiller(refresh),
    ]
    datasets.extend(goyal_welch(refresh))
    treasury = ["GS1", "GS2", "GS3", "GS5", "GS7", "GS10", "GS20", "GS30", "TB3MS"]
    datasets.append(
        fred(
            "fred-treasury-monthly",
            "Treasury constant-maturity yields and T-bills",
            treasury,
            [
                column(
                    name,
                    "percent/year",
                    "Monthly average yield; TB3MS is discount basis",
                )
                for name in treasury
            ],
            "monthly",
            refresh,
            # FRED has no 20-year yield from 1987-01 to 1993-09; the months stay, with null.
            nullable=("GS20",),
        )
    )
    datasets.append(gsw(refresh))
    datasets.append(gsw_svensson(refresh))
    datasets.append(
        fred(
            "fred-consumption-quarterly",
            "Real consumption and population",
            ["PCNDGC96", "PCESVC96", "B230RC0Q173SBEA"],
            [
                column(
                    "PCNDGC96",
                    "billions of chained 2017 USD/year",
                    "Real nondurable goods consumption; SAAR",
                ),
                column(
                    "PCESVC96",
                    "billions of chained 2017 USD/year",
                    "Real services consumption; SAAR",
                ),
                column(
                    "B230RC0Q173SBEA",
                    "thousands of persons",
                    "Total population including Armed Forces overseas",
                ),
            ],
            "quarterly",
            refresh,
        )
    )
    datasets.append(
        fred(
            "fred-consumption-annual",
            "Annual nominal consumption, price indexes and population",
            ["PCNDA", "PCESVA", "DNDGRG3A086NBEA", "DSERRG3A086NBEA", "B230RC0A052NBEA"],
            [
                column("PCNDA", "billions of USD", "Annual nominal nondurable goods consumption"),
                column("PCESVA", "billions of USD", "Annual nominal services consumption"),
                column(
                    "DNDGRG3A086NBEA",
                    "index 2017=100",
                    "Annual nondurable goods PCE chain-type price index",
                ),
                column(
                    "DSERRG3A086NBEA",
                    "index 2017=100",
                    "Annual services PCE chain-type price index",
                ),
                column(
                    "B230RC0A052NBEA",
                    "thousands of persons",
                    "Annual average total population including Armed Forces overseas",
                ),
            ],
            "annual",
            refresh,
            "U.S. Bureau of Economic Analysis (NIPA), retrieved from FRED, Federal "
            "Reserve Bank of St. Louis.",
        )
    )
    datasets.append(
        fred(
            "fred-macro-monthly",
            "Industrial production, CPI and Chicago Fed National Activity Index",
            ["INDPRO", "CPIAUCSL", "CFNAI"],
            [
                column("INDPRO", "index 2017=100", "Industrial production, total index; SA"),
                column(
                    "CPIAUCSL",
                    "index 1982-1984=100",
                    "Consumer price index for all urban consumers, all items; SA",
                ),
                column(
                    "CFNAI",
                    "index, 0 = trend growth",
                    "Chicago Fed National Activity Index; weighted average of standardised monthly indicators",
                ),
            ],
            "monthly",
            refresh,
            "Board of Governors of the Federal Reserve System (G.17), U.S. Bureau of Labor "
            "Statistics and Federal Reserve Bank of Chicago, retrieved from FRED, Federal "
            "Reserve Bank of St. Louis.",
        )
    )
    datasets.append(
        fred(
            "fred-debt-gdp-annual",
            "Federal debt held by the public as a share of GDP",
            ["FYPUGDA188S"],
            [
                column(
                    "FYPUGDA188S",
                    "percent of GDP",
                    "Gross federal debt held by the public at fiscal year end over "
                    "calendar-year GDP, dated by year",
                )
            ],
            "annual",
            refresh,
            "U.S. Office of Management and Budget and Federal Reserve Bank of St. Louis, "
            "retrieved from FRED, Federal Reserve Bank of St. Louis.",
        )
    )
    # Lettau–Ludvigson cay inputs; see docs/DATA.md for the two quarterly ID swaps.
    nipa = "billions of USD/year"
    cay = fred(
        "fred-cay-quarterly",
        "Consumption, household net worth and labour income parts for cay",
        [
            "PCND",
            "PCESV",
            "DNDGRG3Q086SBEA",
            "DSERRG3Q086SBEA",
            "TNWBSHNO",
            "COE",
            "A577RC1Q027SBEA",
            "A061RC1Q027SBEA",
            "PCECTPI",
            "B230RC0Q173SBEA",
        ],
        [
            column("PCND", nipa, "Nominal nondurable goods consumption; SAAR"),
            column("PCESV", nipa, "Nominal services consumption; SAAR"),
            column(
                "DNDGRG3Q086SBEA",
                "index 2017=100",
                "Nondurable goods PCE chain-type price index; SA",
            ),
            column(
                "DSERRG3Q086SBEA",
                "index 2017=100",
                "Services PCE chain-type price index; SA",
            ),
            column(
                "TNWBSHNO",
                "millions of USD",
                "Household and nonprofit net worth, end of quarter; NSA",
            ),
            column("COE", nipa, "Compensation of employees; SAAR"),
            column("A577RC1Q027SBEA", nipa, "Personal current transfer receipts; SAAR"),
            column(
                "A061RC1Q027SBEA",
                nipa,
                "Contributions for government social insurance, domestic; SAAR",
            ),
            column("PCECTPI", "index 2017=100", "PCE chain-type price index; SA"),
            column(
                "B230RC0Q173SBEA",
                "thousands of persons",
                "Total population including Armed Forces overseas",
            ),
        ],
        "quarterly",
        refresh,
        "U.S. Bureau of Economic Analysis (NIPA) / Board of Governors of the Federal "
        "Reserve System (Financial Accounts Z.1), retrieved from FRED, Federal Reserve "
        "Bank of St. Louis. Lettau and Ludvigson (2001), Journal of Finance 56, 815–849.",
    )
    # Z.1 net worth is year-end only before 1951-Q4; keep the gap-free quarterly run.
    cay["rows"] = [row for row in cay["rows"] if row[0] >= "1951-10-01"]
    quarters = [int(row[0][:4]) * 4 + int(row[0][5:7]) // 3 for row in cay["rows"]]
    if any(later - earlier != 1 for earlier, later in pairwise(quarters)):
        raise ValueError("fred-cay-quarterly: gap in quarterly observations")
    datasets.append(cay)
    datasets.extend(osap(refresh))
    datasets.append(spf(refresh))
    broker = fred(
        "fred-broker-dealer-quarterly",
        "Security brokers and dealers: total financial assets and total liabilities",
        ["BOGZ1FL664090005Q", "BOGZ1FL664190005Q"],
        [
            column(
                "BOGZ1FL664090005Q",
                "millions of USD",
                "Security brokers and dealers, total financial assets, end of quarter; NSA",
            ),
            column(
                "BOGZ1FL664190005Q",
                "millions of USD",
                "Security brokers and dealers, total liabilities, end of quarter; NSA",
            ),
        ],
        "quarterly",
        refresh,
        "Board of Governors of the Federal Reserve System, Financial Accounts of the "
        "United States (Z.1), table L.130, retrieved from FRED, Federal Reserve Bank of St. Louis.",
    )
    broker["rows"] = [row for row in broker["rows"] if row[0] >= "1968-01-01"]
    datasets.append(broker)
    datasets.extend(hkm(refresh))
    datasets.append(livingston(refresh))
    datasets.append(
        french(
            "25_Portfolios_ME_BETA_5x5",
            "ff25-size-beta-monthly",
            "Fama–French 25 portfolios formed on size and market beta",
            FF25_BETA_NAMES,
            refresh,
            first_date="1963-07-01",
        )
    )
    datasets.append(ebp(refresh))
    datasets.append(
        fred(
            "fred-unrate-monthly",
            "Civilian unemployment rate",
            ["UNRATE"],
            [column("UNRATE", "percent", "Civilian unemployment rate, ages 16 and over; SA")],
            "monthly",
            refresh,
            "U.S. Bureau of Labor Statistics, Unemployment Rate [UNRATE], retrieved from "
            "FRED, Federal Reserve Bank of St. Louis.",
        )
    )
    return datasets


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--refresh", action="store_true", help="Download current raw sources"
    )
    args = parser.parse_args()
    logging.basicConfig(
        level=logging.INFO,
        format="%(message)s",
        handlers=[RichHandler(show_path=False)],
    )
    RAW.mkdir(exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    datasets = build_all(args.refresh)
    # Validate every output before replacing any checked-in dataset.
    outputs = [
        (
            OUTPUT / f"{item['id']}.json",
            json_content(item),
        )
        for item in datasets
    ]
    for path, content in outputs:
        if len(content.encode()) >= 1_000_000 and path.name != "osap-ls-monthly.json":
            raise ValueError(f"{path.name}: exceeds 1 MB")
    for path, content in outputs:
        temporary = path.with_suffix(".json.tmp")
        temporary.write_text(content)
        temporary.replace(path)
        LOG.info("Wrote %s (%s bytes)", path.name, len(content.encode()))


if __name__ == "__main__":
    main()
