// Intermediary factors (Chapter 58): the broker-dealer leverage factor of Adrian, Etula & Muir and the capital ratio
// factor of He, Kelly & Manela, and their two-pass tests on quarterly equity and Treasury portfolios.
// AEM: Adrian, T., E. Etula and T. Muir (2014), "Financial intermediaries and the cross-section of asset returns",
// Journal of Finance 69(6), 2557–2596; pages cite the pdf of New York Fed Staff Report 464 (July 2010, revised
// September 2013), where the printed page is the pdf page − 2.
// HKM: He, Z., B. Kelly and A. Manela (2017), "Intermediary asset pricing: New evidence from many asset classes",
// Journal of Financial Economics 126(1), 1–35; pages cite the pdf of NBER working paper 21920 (January 2016), where
// the printed page is the pdf page − 2.
// A period is a quarter. Dates are the first day of the quarter ('1970-01-01' is 1970Q1), as in the quarterly
// series. Returns, factors and prices of risk are decimals per quarter; AEM's tables multiply them by 400 (percent a
// year), HKM's report them per quarter.
import { getColumn, type ColumnName, type Series } from '../data/series';
import { solve } from '../math/linalg';
import { ols } from '../stats/ols';
import { gswMonthlyCurve, monthNumber } from './bonds';
import { crossSectionalRegression, famaMacBeth, shankenCorrection } from './crossSection';
import { mimickingPortfolio } from './mimicking';
import { sampleMeans } from './portfolio';
import { r2ConfidenceInterval } from './skeptical';
import { timeSeriesRegressions } from './timeSeriesTests';

type Rows = readonly (readonly number[])[];

/** A quarterly series: one value per date, dates the first day of each quarter. */
export interface QuarterlySeries {
  dates: string[];
  values: number[];
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: readonly number[]) => sum(values) / values.length;

/** First day of the quarter that holds `date`: '1970-02-01' → '1970-01-01'. */
function quarterStart(date: string): string {
  const month = Number(date.slice(5, 7));
  return `${date.slice(0, 4)}-${String(month - ((month - 1) % 3)).padStart(2, '0')}-01`;
}

/** Quarter of the year, 0 to 3, of a quarterly date. */
const quarterOfYear = (date: string) => Math.floor((Number(date.slice(5, 7)) - 1) / 3);

function requireConsecutiveQuarters(dates: readonly string[], name: string): void {
  dates.forEach((date, t) => {
    if (date !== quarterStart(date)) throw new RangeError(`${name}: ${date} is not the first day of a quarter`);
    if (t > 0 && monthNumber(date) - monthNumber(dates[t - 1]) !== 3) {
      throw new RangeError(`${name}: ${dates[t - 1]} and ${date} are not consecutive quarters`);
    }
  });
}

/**
 * Broker-dealer book leverage, AEM eq. (4), pdf p. 10: Leverage_t = Total Financial Assets_t / (Total Financial
 * Assets_t − Total Liabilities_t), from `fred-broker-dealer-quarterly` (`BOGZ1FL664090005Q` over
 * `BOGZ1FL664090005Q` − `BOGZ1FL664190005Q`). A ratio, end of quarter, one value per quarter from 1968Q1.
 * AEM start in 1968Q1 because broker-dealer equity is negative or tiny before (pdf p. 12).
 */
export function brokerDealerLeverage(series: Series<'fred-broker-dealer-quarterly'>): QuarterlySeries {
  const assets = getColumn(series, 'BOGZ1FL664090005Q');
  const liabilities = getColumn(series, 'BOGZ1FL664190005Q');
  const dates = series.rows.map(([date]) => date);
  requireConsecutiveQuarters(dates, 'brokerDealerLeverage');
  const values = dates.map((date, t) => {
    const [a, l] = [assets[t], liabilities[t]];
    if (a == null || l == null || !(a > l)) throw new RangeError(`brokerDealerLeverage: no positive equity at ${date}`);
    return a / (a - l);
  });
  return { dates, values };
}

/**
 * The AEM leverage factor, eq. (5), pdf p. 12: the log change of leverage, Δlog Lev_t = log Lev_t − log Lev_{t−1},
 * seasonally adjusted with quarterly dummies. Decimal log change per quarter, dated by the quarter that ends the
 * change; AEM's tables report 400 times it (percent a year, pdf p. 17).
 *
 * Adjustment. The OLS regression of Δlog Lev on four quarter-of-year dummies fits the four quarter means m_q; the
 * seasonal effect is s_q = m_q − (m_1 + m_2 + m_3 + m_4)/4, and the factor is Δlog Lev_t − s_{q(t)}, so the mean
 * change is kept. `window: 'expanding'` is AEM's "real time" factor: s_q is re-estimated at each date t on the
 * changes up to t, and the factor starts once `minQuarters` changes are in the window (8 by default, two of each
 * quarter; with the file's 1968Q1 start it begins in 1970Q1). `window: 'full'` estimates s_q once on every change.
 * At the last date the two coincide.
 *
 * Vintage. The Financial Accounts have been revised since AEM wrote: their 1970Q1 leverage is 16.6, today's
 * `fred-broker-dealer-quarterly` gives 13.3, and over 1970–2012 the raw log changes correlate only about 0.55 with
 * the published factor (the `aem_leverage_factor` column of `hkm-capital-quarterly`). The rebuilt factor is a
 * teaching reconstruction of the method; replications use the published factor.
 */
export function leverageFactor(
  leverage: readonly number[],
  dates: readonly string[],
  { window = 'expanding', minQuarters = 8 }: { window?: 'expanding' | 'full'; minQuarters?: number } = {},
): QuarterlySeries {
  if (leverage.length !== dates.length) throw new RangeError('leverageFactor: one date per leverage value');
  if (!leverage.every((value) => value > 0)) throw new RangeError('leverageFactor: leverage must be positive');
  if (!(Number.isSafeInteger(minQuarters) && minQuarters >= 8)) {
    throw new RangeError('leverageFactor: minQuarters must be an integer of at least 8');
  }
  requireConsecutiveQuarters(dates, 'leverageFactor');
  const change = leverage.slice(1).map((value, t) => Math.log(value) - Math.log(leverage[t]));
  const changeDates = dates.slice(1);
  if (change.length < minQuarters) throw new RangeError('leverageFactor: too few quarters for the first window');
  const quarter = changeDates.map(quarterOfYear);
  // Seasonal effects s_q on changes 0..last: the dummy regression's coefficients are the quarter means.
  const seasonal = (last: number) => {
    const means = [0, 1, 2, 3].map((q) => mean(change.slice(0, last + 1).filter((_, t) => quarter[t] === q)));
    const overall = mean(means);
    return means.map((m) => m - overall);
  };
  if (window === 'full') {
    const s = seasonal(change.length - 1);
    return { dates: changeDates, values: change.map((x, t) => x - s[quarter[t]]) };
  }
  const first = minQuarters - 1;
  return {
    dates: changeDates.slice(first),
    values: change.slice(first).map((x, i) => x - seasonal(first + i)[quarter[first + i]]),
  };
}

export interface CapitalRatioFactor extends QuarterlySeries {
  /** u_t = η_t − μ_η − φ_η η_{t−1}, the AR(1) innovation of the capital ratio, in ratio units, one per date. */
  innovations: number[];
  /** μ_η, the AR(1) intercept (HKM's ρ_0). */
  intercept: number;
  /** φ_η, the AR(1) coefficient (HKM's ρ). */
  persistence: number;
}

/**
 * The HKM capital ratio factor, pdf p. 15: the AR(1) η_t = μ_η + φ_η η_{t−1} + u_t of the quarterly capital ratio,
 * estimated by OLS (`ols`), and the factor η^Δ_t = u_t/η_{t−1}, a growth rate per quarter. `values` and `dates` start
 * at the second quarter of `ratio`. HKM estimate φ_η = 0.94 (fn. 18, pdf p. 15). `coefficients` fixes μ_η and φ_η
 * instead of estimating them: the readme of the published extension says it keeps the paper's coefficients, which
 * are not printed, so only an estimate on the paper's 1970–2012 sample can stand in for them.
 */
export function capitalRatioFactor(
  ratio: QuarterlySeries,
  { coefficients }: { coefficients?: { intercept: number; persistence: number } } = {},
): CapitalRatioFactor {
  const { dates, values } = ratio;
  if (values.length !== dates.length || values.length < 3) throw new RangeError('capitalRatioFactor: needs three or more quarters');
  if (!values.every((value) => value > 0 && value < 1)) throw new RangeError('capitalRatioFactor: a capital ratio lies in (0, 1)');
  requireConsecutiveQuarters(dates, 'capitalRatioFactor');
  const lagged = values.slice(0, -1);
  const [intercept, persistence] = coefficients
    ? [coefficients.intercept, coefficients.persistence]
    : ols(values.slice(1), [lagged]).coefficients;
  const innovations = values.slice(1).map((eta, t) => eta - intercept - persistence * lagged[t]);
  return {
    dates: dates.slice(1),
    values: innovations.map((u, t) => u / lagged[t]),
    innovations,
    intercept,
    persistence,
  };
}

/**
 * A published factor of `hkm-capital-quarterly` as a quarterly series, skipping the null rows (`aem_leverage_factor`
 * ends in 2012Q4). The capital ratio is a ratio; the two factors are growth rates per quarter.
 */
export function hkmQuarterly(
  series: Series<'hkm-capital-quarterly'>, column: ColumnName<'hkm-capital-quarterly'>,
): QuarterlySeries {
  const cells = getColumn(series, column);
  const kept = series.rows.flatMap(([date], t) => (cells[t] == null ? [] : [[date, cells[t] as number] as const]));
  return { dates: kept.map(([date]) => date), values: kept.map(([, value]) => value) };
}

export type AssetClass = 'equity' | 'treasury';

/** Maturities in years of the zero-coupon Treasury portfolios. */
export const TREASURY_MATURITIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export interface QuarterlyPanel {
  /** First day of each quarter, the quarter of the returns and of the factor. */
  dates: string[];
  /** One name per test asset: ME1-BM1 … ME5-BM5, then Zero-1y … Zero-10y. */
  names: string[];
  /** The asset class of each test asset. */
  classes: AssetClass[];
  /** T × N quarterly excess returns, decimals. */
  excess: number[][];
  /** Quarterly excess return of the market: French's Mkt-RF + RF compounded, minus the compounded RF, decimals. */
  market: number[];
  /** The factor on the panel's dates. */
  factor: number[];
}

/** Quarterly gross returns Π(1 + R_month) of monthly percent return columns, for complete quarters only. */
function quarterlyGross(dates: readonly string[], columns: readonly (readonly (number | null)[])[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const months = new Map<string, number>();
  dates.forEach((date, t) => {
    const quarter = quarterStart(date);
    const gross = out.get(quarter) ?? columns.map(() => 1);
    columns.forEach((column, j) => {
      const value = column[t];
      if (value == null) throw new RangeError(`quarterlyPanel: missing return at ${date}`);
      gross[j] *= 1 + value / 100;
    });
    out.set(quarter, gross);
    months.set(quarter, (months.get(quarter) ?? 0) + 1);
  });
  for (const [quarter, count] of months) if (count !== 3) out.delete(quarter);
  return out;
}

/**
 * Quarterly gross returns of zero-coupon Treasuries of 1 to 10 years, keyed by quarter: the n-year bond bought at the
 * end of the month before the quarter and sold at the end of its last month as a bond of n years less three months,
 * exp(−(n − 1/4) y^{(n−1/4)}_{sell} + n y^{(n)}_{buy}), with yields from `gswMonthlyCurve`. A quarter is left out
 * when either month-end is missing from `gsw-svensson-parameters`.
 * Limits: zero-coupon bonds of one maturity stand in for CRSP's maturity-sorted portfolios of coupon bonds, which AEM
 * use (Table VI, pdf p. 51); and the 9-month yield of the 1-year bond comes from the GSW fit, least reliable below one
 * year (see gswMonthlyCurve).
 */
function treasuryGross(gsw: Series<'gsw-svensson-parameters'>): Map<string, number[]> {
  const months = TREASURY_MATURITIES.flatMap((n) => [12 * n, 12 * n - 3]);
  const curve = gswMonthlyCurve(gsw, months);
  const row = new Map(curve.dates.map((date, t) => [monthNumber(date), curve.y[t]]));
  const out = new Map<string, number[]>();
  for (const date of curve.dates) {
    const sell = monthNumber(date);
    if (sell % 3 !== 2) continue;
    const [buyRow, sellRow] = [row.get(sell - 3), row.get(sell)];
    if (!buyRow || !sellRow) continue;
    out.set(quarterStart(date), TREASURY_MATURITIES.map((n, j) => (
      Math.exp(-(n - 0.25) * sellRow[2 * j + 1] + n * buyRow[2 * j])
    )));
  }
  return out;
}

/**
 * The quarterly test panel, aligned with a factor on the quarters every source covers, from `start` to `end`
 * (inclusive dates of quarter starts).
 * - Equity: the 25 size and book-to-market portfolios of `ff25-size-bm-monthly`, monthly returns compounded within
 *   each quarter, Π(1 + R_month) − 1, minus the compounded risk-free rate Π(1 + R^f_month) − 1 of `ff3-monthly`.
 *   The committed files cover 1926Q3 to the last complete quarter of French's file.
 * - Treasury: the zero-coupon bonds of 1 to 10 years of treasuryGross, minus the same compounded risk-free rate.
 *   `gsw-svensson-parameters` starts in 1985-11, so these cover 1986Q1 on; quarters whose starting or ending
 *   month-end is missing from the file are left out (1991Q1–Q2, 1992Q4–1993Q1, 2002Q1–Q2 within 1986–2012).
 * - The market: French's Mkt-RF plus RF, compounded, minus the compounded risk-free rate.
 * Limit: the risk-free rate is the one-month bill rolled over three times, not the three-month bill yield known at
 * the start of the quarter, so it is not quite riskless over the quarter.
 */
export function quarterlyPanel(
  data: { ff3: Series<'ff3-monthly'>; ff25: Series<'ff25-size-bm-monthly'>; gsw?: Series<'gsw-svensson-parameters'> },
  factor: QuarterlySeries,
  { assets, start = '0000-01-01', end = '9999-12-31' }: { assets: readonly AssetClass[]; start?: string; end?: string },
): QuarterlyPanel {
  if (assets.length === 0) throw new RangeError('quarterlyPanel: choose at least one asset class');
  if (factor.values.length !== factor.dates.length) throw new RangeError('quarterlyPanel: one factor date per value');
  const ffNames = data.ff25.columns.slice(1).map((column) => column.name as ColumnName<'ff25-size-bm-monthly'>);
  const equity = assets.includes('equity')
    ? quarterlyGross(data.ff25.rows.map(([date]) => date), ffNames.map((name) => getColumn(data.ff25, name)))
    : null;
  if (assets.includes('treasury') && !data.gsw) throw new RangeError('quarterlyPanel: Treasury portfolios need gsw');
  const treasury = assets.includes('treasury') ? treasuryGross(data.gsw!) : null;
  const [marketRf, riskFree] = [getColumn(data.ff3, 'Mkt-RF'), getColumn(data.ff3, 'RF')];
  const marketTotal = marketRf.map((x, t) => (x == null || riskFree[t] == null ? null : x + (riskFree[t] as number)));
  const ff3 = quarterlyGross(data.ff3.rows.map(([date]) => date), [marketTotal, riskFree]);
  const names: string[] = [];
  const classes: AssetClass[] = [];
  if (equity) { names.push(...ffNames); classes.push(...ffNames.map(() => 'equity' as const)); }
  if (treasury) {
    names.push(...TREASURY_MATURITIES.map((n) => `Zero-${n}y`));
    classes.push(...TREASURY_MATURITIES.map(() => 'treasury' as const));
  }
  const panel: QuarterlyPanel = { dates: [], names, classes, excess: [], market: [], factor: [] };
  factor.dates.forEach((date, t) => {
    const [market, rf] = ff3.get(date) ?? [];
    const rows = [equity?.get(date), treasury?.get(date)];
    if (date < start || date > end || rf === undefined || rows.some((row, k) => [equity, treasury][k] && !row)) return;
    panel.dates.push(date);
    panel.excess.push(rows.flatMap((row) => row ?? []).map((gross) => gross - rf));
    panel.market.push(market - rf);
    panel.factor.push(factor.values[t]);
  });
  if (panel.dates.length === 0) throw new RangeError('quarterlyPanel: no quarter common to the factor and the returns');
  return panel;
}

export interface PriceOfRisk {
  /** λ̂, the mean of the quarterly Fama–MacBeth slopes, in the factor's units per quarter. */
  lambda: number;
  /** Fama–MacBeth standard error and t-statistic (betas treated as known). */
  seFM: number;
  tFM: number;
  /** Shanken (1992) standard error and t-statistic, which add the error of the first-pass betas. */
  seShanken: number;
  tShanken: number;
}

export interface IntermediaryTest {
  /** Price of risk of the intermediary factor (HKM's λ_η, AEM's λ_Lev). */
  factor: PriceOfRisk;
  /** Price of risk of the market, with market: true (HKM's λ_W). */
  market?: PriceOfRisk;
  /** The zero-beta excess return per quarter (AEM's a, HKM's γ_k), with intercept: true. */
  intercept?: PriceOfRisk;
  /** N × K first-pass betas, the intermediary factor first, then the market. */
  beta: number[][];
  /** K × K factor covariance (divisor T), for sdfFromPriceOfRisk. */
  factorCovariance: number[][];
  /** Mean excess return per quarter of each asset, the fitted λ̂_0 + β̂_i'λ̂, and the pricing errors α̂_i. */
  meanExcess: number[];
  fitted: number[];
  alpha: number[];
  /** Cross-sectional R² of crossSectionalRegression: 1 − Σα̂²/Σ(R̄^e_i − mean)². */
  r2: number;
  /** 1 − (1 − R²)(N − 1)/(N − p), p the number of cross-sectional coefficients (K, plus one with an intercept). */
  adjustedR2: number;
  /** Mean absolute pricing error, (1/N) Σ|α̂_i|, per quarter, over all assets and by asset class. */
  mape: number;
  mapeByClass: Partial<Record<AssetClass, number>>;
  /** Bootstrap interval of the R² from r2ConfidenceInterval (with intercept: true only), as estimate, lower, upper. */
  r2Interval?: { estimate: number; lower: number; upper: number };
  T: number;
  N: number;
}

function price(lambda: number, seFM: number, seShanken: number): PriceOfRisk {
  return { lambda, seFM, tFM: lambda / seFM, seShanken, tShanken: lambda / seShanken };
}

/**
 * The two-pass test of AEM eqs. (8)–(9), pdf pp. 14–15, and HKM eqs. (7)–(8), pdf p. 19, on every asset of a panel.
 * First pass: the time-series regression R^e_{i,t} = a_i + β_{i,η} f_t (+ β_{i,W} R^e_{W,t}) + ε_{i,t} of each asset
 * (`timeSeriesRegressions`). Second pass: each quarter's OLS cross-sectional regression on the betas (`famaMacBeth`),
 * with or without an intercept; λ̂ is the mean slope, as both papers report. Pass a one-class panel for a test by
 * asset class and a two-class panel for the pooled test.
 * Shanken standard errors come from `shankenCorrection` with c = λ̂'Σ̂_f⁻¹λ̂. With an intercept, the slopes equal the
 * no-intercept slopes on the betas centred across assets (Frisch–Waugh–Lovell), so the correction runs on the
 * centred betas; the intercept's variance is its Fama–MacBeth variance scaled by 1 + c, because in sample the
 * Fama–MacBeth variance of the intercept is the residual part alone. HKM report GMM t-statistics instead of
 * Shanken's; both add the error of the first-pass betas.
 * The R² interval (with an intercept only, since r2ConfidenceInterval always fits one) resamples quarters with the
 * seed `seed`, `samples` times.
 */
export function intermediaryTest(
  panel: QuarterlyPanel,
  { market, intercept, seed = 1, samples = 100 }: { market: boolean; intercept: boolean; seed?: number; samples?: number },
): IntermediaryTest {
  const { excess } = panel;
  const T = excess.length;
  const N = excess[0]?.length ?? 0;
  const p = (market ? 2 : 1) + (intercept ? 1 : 0);
  if (N <= p || T <= N) throw new RangeError('intermediaryTest: needs more assets than coefficients and more quarters than assets');
  const factors = panel.factor.map((f, t) => (market ? [f, panel.market[t]] : [f]));
  const fit = timeSeriesRegressions(excess, factors);
  const fm = famaMacBeth(excess, fit.beta, { intercept });
  const centre = fit.beta[0].map((_, k) => mean(fit.beta.map((row) => row[k])));
  const shankenBeta = intercept ? fit.beta.map((row) => row.map((b, k) => b - centre[k])) : fit.beta;
  const shanken = shankenCorrection(shankenBeta, fit.residualCovariance, fit.factorCovariance, fm.lambda, T, { weighting: 'ols' });
  const meanExcess = sampleMeans(excess);
  const cross = crossSectionalRegression(fit.beta, meanExcess, { intercept, weighting: 'ols' });
  const absolute = cross.alpha.map(Math.abs);
  const mapeByClass: Partial<Record<AssetClass, number>> = {};
  for (const assetClass of new Set(panel.classes)) {
    mapeByClass[assetClass] = mean(absolute.filter((_, i) => panel.classes[i] === assetClass));
  }
  const result: IntermediaryTest = {
    factor: price(fm.lambda[0], fm.se[0], shanken.correctedSE[0]),
    beta: fit.beta,
    factorCovariance: fit.factorCovariance,
    meanExcess,
    fitted: cross.fitted,
    alpha: cross.alpha,
    r2: cross.r2,
    adjustedR2: 1 - ((1 - cross.r2) * (N - 1)) / (N - p),
    mape: mean(absolute),
    mapeByClass,
    T,
    N,
  };
  if (market) result.market = price(fm.lambda[1], fm.se[1], shanken.correctedSE[1]);
  if (fm.intercept) {
    result.intercept = price(fm.intercept.mean, fm.intercept.se, fm.intercept.se * Math.sqrt(1 + shanken.c));
    const { estimate, lower, upper } = r2ConfidenceInterval(seed, excess, factors, { samples });
    result.r2Interval = { estimate, lower, upper };
  }
  return result;
}

/**
 * The loadings b of the linear SDF M_{t+1} = 1 − b'(f_{t+1} − E f) implied by prices of risk λ: E[R^e M] = 0 gives
 * E[R^e_i] = Cov(R^e_i, f)'b = β_i'Σ_f b, so λ = Σ_f b and b = Σ_f⁻¹λ. With one factor b = λ/σ²_f, HKM's "RRA" row
 * (Tables 5 and 8, pdf pp. 53 and 56: the price of capital risk scaled by the factor's variance). AEM write the SDF
 * as 1 − b LevFac_t without the mean (pdf p. 14); the slope b is the same. Units: one over the factor's units.
 */
export function sdfFromPriceOfRisk(lambda: readonly number[], factorCovariance: Rows): number[] {
  if (factorCovariance.length !== lambda.length || factorCovariance.some((row) => row.length !== lambda.length)) {
    throw new RangeError('sdfFromPriceOfRisk: one covariance row and column per price of risk');
  }
  return solve(factorCovariance, lambda);
}

export interface FactorMimicking {
  /** Weights w of the projection f_t = a + w'R^e_t + ω_t, one per base asset. */
  weights: number[];
  /** The mimicking portfolio w'R^e_t, one per quarter (AEM's LMP_t). */
  mimicking: number[];
  /** Var(f)/Var(w'R^e) = 1/corr(f, w'R^e)², AEM's ratio of about 6 (pdf p. 20). */
  varianceRatio: number;
  /** The price of risk per unit of the mimicking portfolio: λ divided by the variance ratio. */
  tradedPrice: number;
  /** Mean of w'R^e per quarter, the traded portfolio's own premium. */
  mimickingMean: number;
}

/**
 * AEM's point about noisy non-traded factors (pdf p. 20). Project the factor on the base assets' excess returns
 * (`mimickingPortfolio`), f_t = a + w'R^e_t + ω_t, where ω_t is uncorrelated with every return. ω_t adds variance to
 * f_t but no covariance, so every beta on f is the beta on w'R^e times Var(w'R^e)/Var(f), and the price of risk of f
 * is that of the mimicking portfolio times Var(f)/Var(w'R^e). With a variance ratio of about 6, AEM's 62% a year
 * becomes a traded price of about 10% a year. R² and pricing errors do not change: the betas only rescale.
 * Limit: with many base assets and few quarters the projection fits noise, which lowers the ratio (see mimickingPortfolio).
 */
export function factorMimicking(factor: readonly number[], baseExcess: Rows, lambda: number): FactorMimicking {
  const { weights, mimicking, correlation } = mimickingPortfolio(factor, baseExcess);
  const varianceRatio = 1 / correlation ** 2;
  return { weights, mimicking, varianceRatio, tradedPrice: lambda / varianceRatio, mimickingMean: mean(mimicking) };
}
