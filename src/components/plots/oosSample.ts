import { useEffect, useState } from 'react';
import { loadSeries, type Series } from '../../lib/data/series';
import {
  bayesianPredictiveRegression, INVESTOR_SAMPLES, monthlyMarket, realTimeInvestors,
  type BayesianRun, type MonthlyMarket, type RealTimeInvestors,
} from '../../lib/finance/bayesPortfolio';
import {
  certaintyEquivalentGain, clarkWest, cumulativeSquaredErrorDifference, expandingForecasts, goyalWelchPredictors,
  meanVarianceUtility, nullOosR2, oosR2, restrictedForecast, simulateOosRaces, squaredErrorGainParts, windowForecast,
  type GainParts, type GoyalWelchPredictorName, type GoyalWelchPredictors, type MeanVarianceUtility, type WindowForecast,
} from '../../lib/finance/outOfSample';
import { ols } from '../../lib/stats/ols';
import { sampleVariance } from '../../lib/finance/returns';

export type Frequency = 'annual' | 'monthly';
export const PERIODS_PER_YEAR: Record<Frequency, number> = { annual: 1, monthly: 12 };
/** Goyal & Welch (2008, p. 1464) start forecasting 20 years after a predictor's data begin. */
export const MIN_YEARS = 20;
/** Every predictor has a forecast from this year on, at both frequencies (monthly ntis starts in 1926-12). */
export const FIRST_YEAR_MIN = 1947;
export const FIRST_YEAR_MAX = 2000;
/** Goyal & Welch (2008, p. 1464) also start the forecasts in 1965. */
export const DEFAULT_FIRST_YEAR = 1965;

/** The 12 predictors of goyalWelchPredictors. `sign` is the slope sign the economic story expects:
 * our teaching choice, used only by the slope restriction.
 */
export const PREDICTORS: readonly { key: GoyalWelchPredictorName; name: string; sign: 1 | -1 }[] = [
  { key: 'dp', name: 'dividend–price ratio (dp)', sign: 1 },
  { key: 'dy', name: 'dividend yield (dy)', sign: 1 },
  { key: 'ep', name: 'earnings–price ratio (ep)', sign: 1 },
  { key: 'de', name: 'payout ratio (de)', sign: 1 },
  { key: 'bm', name: 'book-to-market (bm)', sign: 1 },
  { key: 'ntis', name: 'net equity issues (ntis)', sign: -1 },
  { key: 'tbl', name: 'T-bill rate (tbl)', sign: -1 },
  { key: 'lty', name: 'long-term yield (lty)', sign: -1 },
  { key: 'tms', name: 'term spread (tms)', sign: 1 },
  { key: 'dfy', name: 'default spread (dfy)', sign: 1 },
  { key: 'infl', name: 'inflation (infl)', sign: -1 },
  { key: 'svar', name: 'stock variance (svar)', sign: 1 },
];

export interface Restrictions {
  /** Use the historical mean when the slope has the wrong sign. */
  slope: boolean;
  /** Replace a negative forecast by zero. */
  floor: boolean;
}

export interface Run {
  /** Date of each forecast return (the period it is earned in). */
  dates: string[];
  actual: number[];
  forecast: number[];
  benchmark: number[];
  /** Sample variance of the same returns as the benchmark mean, known before the forecast period. */
  variance: number[];
}

export function predictorsFromSeries(series: Series<'goyal-welch-annual' | 'goyal-welch-monthly'>): GoyalWelchPredictors {
  return series.frequency === 'annual'
    ? goyalWelchPredictors(series as Series<'goyal-welch-annual'>, 'annual')
    : goyalWelchPredictors(series as Series<'goyal-welch-monthly'>, 'monthly');
}

/** Expanding-window forecasts of one predictor over the span where it has data. */
export function predictorRun(
  data: GoyalWelchPredictors, key: GoyalWelchPredictorName, frequency: Frequency, restrictions: Restrictions,
): Run {
  const all = data.predictors[key];
  const start = all.findIndex((v) => v != null);
  const x = all.slice(start);
  // Source gaps sit only at the start (docs/DATA.md); a later gap would be a data change.
  if (x.some((v) => v == null)) throw new RangeError(`${key} has an interior gap`);
  const r = data.r.slice(start);
  const sign = PREDICTORS.find((p) => p.key === key)!.sign;
  const f = expandingForecasts(r, x as number[], {
    minWindow: MIN_YEARS * PERIODS_PER_YEAR[frequency],
    expectedSign: restrictions.slope ? sign : undefined,
    floorAtZero: restrictions.floor,
  });
  return {
    dates: f.index.map((i) => data.dates[start + i]),
    actual: f.actual,
    forecast: f.forecast,
    benchmark: f.benchmark,
    // The benchmark of the forecast at index i is the mean of r[1..i-1].
    variance: f.index.map((i) => sampleVariance(r.slice(1, i))),
  };
}

/** Calendar position of a date for the x-axis: the year, plus the month as a fraction. */
export const yearPosition = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 1) / 12;

export interface Race {
  x: number[];
  /** Running Σ[(r − r̄)² − (r − r̂)²] from the first forecast year. */
  gain: number[];
  r2: number;
  clarkWest: { statistic: number; pValue: number };
  /** Certainty-equivalent gain in log-return units per year (γ = 3, weights in [0, 1.5]). */
  ceGain: number;
  first: string;
  last: string;
}

/** The statistics of one run over the forecasts from firstYear on. */
export function race(run: Run, firstYear: number, frequency: Frequency): Race {
  const from = run.dates.findIndex((d) => Number(d.slice(0, 4)) >= firstYear);
  if (from < 0) throw new RangeError(`No forecasts from ${firstYear}`);
  const cut = <T,>(values: T[]) => values.slice(from);
  const [actual, forecast, benchmark, variance] = [run.actual, run.forecast, run.benchmark, run.variance].map(cut);
  const dates = cut(run.dates);
  return {
    x: dates.map(yearPosition),
    gain: cumulativeSquaredErrorDifference(actual, forecast, benchmark),
    r2: oosR2(actual, forecast, benchmark),
    clarkWest: clarkWest(actual, forecast, benchmark),
    ceGain: certaintyEquivalentGain(actual, forecast, benchmark, variance, { periodsPerYear: PERIODS_PER_YEAR[frequency] }),
    first: dates[0],
    last: dates.at(-1)!,
  };
}

const runCache = new Map<string, Run>();
const seriesCache = new Map<Frequency, Promise<Series<'goyal-welch-annual' | 'goyal-welch-monthly'>>>();
const dataCache = new Map<Frequency, Promise<GoyalWelchPredictors>>();

/** The one load of each Goyal–Welch file, shared by Chapter 13's race and Chapter 51's investors. */
function goyalWelchSeries(frequency: Frequency): Promise<Series<'goyal-welch-annual' | 'goyal-welch-monthly'>> {
  if (!seriesCache.has(frequency)) {
    seriesCache.set(frequency, frequency === 'annual' ? loadSeries('goyal-welch-annual') : loadSeries('goyal-welch-monthly'));
  }
  return seriesCache.get(frequency)!;
}
const runKey = (frequency: Frequency, r: Restrictions, key: string) => `${frequency}|${r.slope}|${r.floor}|${key}`;

/**
 * Runs of all 12 predictors, computed one predictor per task so the page stays responsive
 * (a monthly predictor takes about half a second). runs is null until all 12 are ready.
 */
export function useRuns(frequency: Frequency, restrictions: Restrictions) {
  const { slope, floor } = restrictions;
  const [state, setState] = useState<{ id: string; runs: Run[] | null; done: number; failed: boolean }>(
    { id: '', runs: null, done: 0, failed: false },
  );
  useEffect(() => {
    const id = `${frequency}|${slope}|${floor}`;
    let cancelled = false;
    let timer = 0;
    const r = { slope, floor };
    if (!dataCache.has(frequency)) dataCache.set(frequency, goyalWelchSeries(frequency).then(predictorsFromSeries));
    setState({ id, runs: null, done: 0, failed: false });
    dataCache.get(frequency)!.then((data) => {
      const step = (i: number) => {
        if (cancelled) return;
        if (i === PREDICTORS.length) {
          setState({ id, runs: PREDICTORS.map((p) => runCache.get(runKey(frequency, r, p.key))!), done: i, failed: false });
          return;
        }
        const key = runKey(frequency, r, PREDICTORS[i].key);
        const cached = runCache.has(key);
        if (!cached) runCache.set(key, predictorRun(data, PREDICTORS[i].key, frequency, r));
        setState((s) => ({ ...s, done: i + 1 }));
        // Yield to the browser only after real work, so cached runs appear at once.
        if (cached) step(i + 1); else timer = window.setTimeout(() => step(i + 1), 0);
      };
      step(0);
    }, () => !cancelled && setState({ id, runs: null, done: 0, failed: true }));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [frequency, slope, floor]);
  return state;
}

// ---------------------------------------------------------------------------------------------------------------
// Chapter 13: one forecast date, the parts of the gain, and races on simulated returns.

/** The annual predictors of goyal-welch-annual, loaded once for the page. */
export function useAnnualPredictors() {
  const [state, setState] = useState<{ data: GoyalWelchPredictors | null; failed: boolean }>({ data: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    if (!dataCache.has('annual')) dataCache.set('annual', goyalWelchSeries('annual').then(predictorsFromSeries));
    dataCache.get('annual')!.then((data) => !cancelled && setState({ data, failed: false }), () => !cancelled && setState({ data: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

/** A predictor's returns and values from the first year it has data: x[t] predicts r[t+1]. */
function predictorSpan(data: GoyalWelchPredictors, key: GoyalWelchPredictorName) {
  const all = data.predictors[key];
  const start = all.findIndex((v) => v != null);
  return { start, x: all.slice(start) as number[], r: data.r.slice(start), dates: data.dates.slice(start) };
}

/** Calendar years an annual predictor can forecast: 20 years after its data begin, to the last return. */
export function forecastYears(data: GoyalWelchPredictors, key: GoyalWelchPredictorName): [number, number] {
  const { dates } = predictorSpan(data, key);
  return [Number(dates[MIN_YEARS + 1].slice(0, 4)), Number(dates.at(-1)!.slice(0, 4))];
}

export interface OneForecast {
  /** The window regression behind the forecast of the return of `year`. */
  window: WindowForecast;
  /** The window pairs (x_s, r_{s+1}) and their years: the predictor's year s. */
  pairs: { x: number; r: number }[];
  firstPair: string;
  lastPair: string;
  /** x_t, known at the end of year − 1, and the return of `year`. */
  x: number;
  actual: number;
  /** The forecast after the rules, and whether the sign rule or the floor changed it. */
  used: number;
  signRule: boolean;
  floored: boolean;
}

/** Chapter 13's forecast of the annual return of `year` from the predictor known a year earlier. */
export function oneForecast(
  data: GoyalWelchPredictors, key: GoyalWelchPredictorName, year: number, restrictions: Restrictions,
): OneForecast {
  const { x, r, dates } = predictorSpan(data, key);
  const target = dates.findIndex((d) => Number(d.slice(0, 4)) === year);
  if (target < MIN_YEARS + 1) throw new RangeError(`No forecast of ${year} for ${key}`);
  const t = target - 1;
  const window = windowForecast(r, x, t);
  const sign = PREDICTORS.find((p) => p.key === key)!.sign;
  const signed = restrictedForecast(window.forecast, window.rMean, window.slope, restrictions.slope ? sign : undefined);
  const used = restrictedForecast(window.forecast, window.rMean, window.slope, restrictions.slope ? sign : undefined, restrictions.floor);
  return {
    window,
    pairs: x.slice(0, t).map((v, s) => ({ x: v, r: r[s + 1] })),
    firstPair: dates[0].slice(0, 4),
    lastPair: dates[t - 1].slice(0, 4),
    x: x[t],
    actual: r[t + 1],
    used,
    signRule: signed !== window.forecast,
    floored: used !== signed,
  };
}

export interface RaceParts extends GainParts {
  x: number[];
  /** Window size t and lev_t of each forecast date. */
  pairs: number[];
  leverage: number[];
  /** The return variance known at each date, σ̂²_t, and the null's expected penalty σ̂²_t lev_t. */
  variance: number[];
  nullPenalty: number[];
  r2: number;
  sseMean: number;
  sseModel: number;
  /** −Σ lev_t / Σ(1 + 1/t), (13.7). */
  nullR2: number;
  clarkWest: { statistic: number; pValue: number };
  /** The model's and the mean's investors, γ = 3, weights in [0, 1.5]; CE gain per year (annual data). */
  model: MeanVarianceUtility;
  mean: MeanVarianceUtility;
  ceGain: number;
  first: string;
  last: string;
}

/** The pieces of one predictor's annual race without rules, from firstYear on. */
export function raceParts(data: GoyalWelchPredictors, key: GoyalWelchPredictorName, firstYear: number): RaceParts {
  const run = predictorRun(data, key, 'annual', { slope: false, floor: false });
  const scored = race(run, firstYear, 'annual');
  const from = run.dates.findIndex((d) => Number(d.slice(0, 4)) >= firstYear);
  const cut = <T,>(values: T[]) => values.slice(from);
  const [actual, forecast, benchmark, variance] = [run.actual, run.forecast, run.benchmark, run.variance].map(cut);
  const { x, r, dates } = predictorSpan(data, key);
  const windows = cut(run.dates).map((d) => windowForecast(r, x, dates.indexOf(d) - 1));
  const parts = squaredErrorGainParts(actual, forecast, benchmark);
  const leverage = windows.map((w) => w.leverage);
  const pairs = windows.map((w) => w.pairs);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  return {
    ...parts,
    x: scored.x,
    pairs,
    leverage,
    variance,
    nullPenalty: leverage.map((l, i) => l * variance[i]),
    r2: scored.r2,
    sseMean: sum(parts.meanError.map((e) => e * e)),
    sseModel: sum(parts.modelError.map((e) => e * e)),
    nullR2: nullOosR2(leverage, pairs),
    clarkWest: scored.clarkWest,
    model: meanVarianceUtility(actual, forecast, variance),
    mean: meanVarianceUtility(actual, benchmark, variance),
    ceGain: scored.ceGain,
    first: scored.first,
    last: scored.last,
  };
}

/** Chapter 13's simulated races: the real dp path, 1,000 histories, forecasts scored from 1965. */
export const NULL_RACE = { key: 'dp' as GoyalWelchPredictorName, histories: 1000, seed: 1, firstYear: DEFAULT_FIRST_YEAR };

export interface RaceWorld {
  x: number[];
  /** Mean return of the pairs and mean of their x: the intercept for slope b is rMean − b xMean. */
  rMean: number;
  xMean: number;
  /** Full-sample OLS slope of r[t+1] on x[t], and the residual standard deviation (T − 2 divisor). */
  slope: number;
  sigma: number;
  firstScored: number;
}

/** The fixed predictor path and shock size of the simulated races, from goyal-welch-annual. */
export function raceWorld(data: GoyalWelchPredictors): RaceWorld {
  const { x, r, dates } = predictorSpan(data, NULL_RACE.key);
  const y = r.slice(1);
  const xs = x.slice(0, -1);
  const fit = ols(y, [xs]);
  const sigma = Math.sqrt(fit.residuals.reduce((a, e) => a + e * e, 0) / (y.length - 2));
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  return {
    x, rMean: mean(y), xMean: mean(xs), slope: fit.coefficients[1], sigma,
    firstScored: dates.findIndex((d) => Number(d.slice(0, 4)) >= NULL_RACE.firstYear),
  };
}

/** R²_OS and Clark–West of NULL_RACE.histories races in a world with true slope b. */
export function simulatedRaces(world: RaceWorld, b: number, seed: number = NULL_RACE.seed) {
  return simulateOosRaces({
    x: world.x, intercept: world.rMean - b * world.xMean, slope: b, sigma: world.sigma,
    minWindow: MIN_YEARS, firstScored: world.firstScored, histories: NULL_RACE.histories, seed,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Chapter 51: the monthly market of bayesPortfolio.ts and the Bayesian investor in real time.

let marketCache: Promise<MonthlyMarket> | null = null;
const monthlyMarketData = () => (marketCache ??= goyalWelchSeries('monthly')
  .then((series) => monthlyMarket(series as Series<'goyal-welch-monthly'>)));

/** The monthly log excess returns, T-bill returns and predictors of goyal-welch-monthly (monthlyMarket). */
export function useMonthlyMarket() {
  const [state, setState] = useState<{ market: MonthlyMarket | null; failed: boolean }>({ market: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    monthlyMarketData().then((market) => !cancelled && setState({ market, failed: false }), () => !cancelled && setState({ market: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

export type InvestorSample = keyof typeof INVESTOR_SAMPLES;
/** Relative risk aversion of the investors: γ = 4, the first column of Table 1 of Johannes, Korteweg & Polson (2014). */
export const INVESTOR_GAMMA = 4;

let bayesCache: BayesianRun | null = null;
const investorCache = new Map<InvestorSample, RealTimeInvestors>();

/** JKP's CV model on the dividend yield, with the training prior of 1927–1929: the run behind every investor below. */
export const bayesianRun = (market: MonthlyMarket): BayesianRun => (bayesCache ??= bayesianPredictiveRegression({ kind: 'training' }, market));

/** The three real-time investors of realTimeInvestors over one sample, at INVESTOR_GAMMA and one month. */
export function sampleInvestors(run: BayesianRun, sample: InvestorSample): RealTimeInvestors {
  if (!investorCache.has(sample)) investorCache.set(sample, realTimeInvestors(run, INVESTOR_GAMMA, { sample }));
  return investorCache.get(sample)!;
}

/**
 * The Bayesian (CV) and plug-in (CV-OLS) forecasts of a run, scored against the Bayesian mean without predictability
 * (CV-CM) by Chapter 13's race over one sample. The run has the shape of Run, so it races as it is.
 */
export function bayesianRaces(run: BayesianRun, sample: InvestorSample): { bayesian: Race; plugIn: Race } {
  const { end } = INVESTOR_SAMPLES[sample];
  const last = end === undefined ? run.dates.length : run.dates.indexOf(end) + 1;
  const cut: Run = {
    dates: run.dates.slice(0, last), actual: run.actual.slice(0, last), forecast: run.forecast.slice(0, last),
    benchmark: run.benchmark.slice(0, last), variance: run.variance.slice(0, last),
  };
  const first = Number(INVESTOR_SAMPLES[sample].start.slice(0, 4));
  return { bayesian: race(cut, first, 'monthly'), plugIn: race({ ...cut, forecast: run.ols.slice(0, last) }, first, 'monthly') };
}

/**
 * The run and one sample's investors, computed one step per task so the page can paint its waiting message first:
 * the run takes about half a second and the three investors about a second. Both are cached for the page's life.
 */
export function useBayesianInvestors(sample: InvestorSample) {
  const { market, failed } = useMonthlyMarket();
  const [, setComputed] = useState(0);
  useEffect(() => {
    if (!market || investorCache.has(sample)) return;
    let timer = window.setTimeout(() => {
      const run = bayesianRun(market);
      timer = window.setTimeout(() => {
        sampleInvestors(run, sample);
        setComputed((n) => n + 1);
      }, 0);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [market, sample]);
  const investors = investorCache.get(sample) ?? null;
  return { run: investors ? bayesCache : null, investors, failed };
}
