/**
 * Does peer review help predict returns? (Chapter 65.) The post-sample decay of published predictors, a seeded universe
 * of data-mined signals, and how much of the decay shrinkage of in-sample means explains on its own.
 *
 * Reading: Chen, Lopez-Lira & Zimmermann (2024), "Does peer-reviewed research help predict stock returns?", arXiv
 * 2212.10317v7 (December 2025), in source/papers/ChenLopezLiraZimmermann2024.pdf; printed page = pdf page − 1, and
 * every page below is a pdf page. The question E[post-sample performance | in-sample t > 2, origin], eq. (1), the
 * 29,000 data-mined accounting ratios, and the decay to about 50% for published and mined predictors alike, p. 2.
 * Figure 1, trailing five-year returns in event time normalised to 100 bps in the original sample, p. 3. The four
 * research categories and agnostic research's extra 31 percentage points, p. 4. Data mining's out-of-sample returns,
 * Table 1, Panel (a): equal-weighted bin 1 earns −59.0 bps a month in sample (t = −4.20) and −47.3 bps the next year, a
 * decay of 19.8%, pp. 8–9. The Chen–Zimmermann dataset and its filters (212 predictors; five dropped for fewer than nine
 * years of post-sample returns; at most two per paper, those with the largest in-sample t), p. 12. The matched
 * benchmark (same sample, weights and t > 2 filter; about 6,000 mined strategies per published predictor) and the
 * CAPM-adjusted retention of 60% against 52%, with the abnormal return of eq. (2), p. 13. Post-sample performance by
 * theory, Table 4, whose Overall row reports 56, 60 and 68 bps for published predictors (raw, CAPM, FF3 + momentum)
 * and 5, 8 and −8 bps more than data mining, p. 19. The model of Appendix A, eqs. (3)–(7), pp. 28–29. The paper cites
 * McLean & Pontiff (2016) and Harvey, Liu & Zhu (2016); nothing here goes beyond what it says about them.
 *
 * Notation follows docs/STYLE_GUIDE.md §3, Part XVII. The paper's r̄^IS_i and r̄^PS_i are R̄^IS_i and R̄^PS_i (lower-case
 * r is a log return in §3), its r^a_{i,t} = r_{i,t} − β̂^(s)_i f_t is R^a_{i,t} = R_{i,t} − β̂^IS_i' f_t in the original
 * sample and R_{i,t} − β̂^PS_i' f_t after it, and its D and P are the sets 𝒟 and 𝒫.
 *
 * Units. Means are decimals per month (0.01 is 1% a month) unless a name says bps; OSAP and French returns arrive in
 * percent per month. A retention is the ratio R̄^PS_i / R̄^IS_i (1 is 100%), the decay is d = 1 − retention, and
 * "normalised" means scaled so that the in-sample mean is 100 bps a month.
 *
 * Limits of the shortcuts:
 * - Published predictors are the 165 OSAP "1_clear" predictors of the October 2025 release in their original-paper
 *   construction (docs/DATA.md); CLZ use 212 predictors of the October 2024 release. The 47 "2_likely" predictors are
 *   not committed, so they cannot enter.
 * - Windows are calendar years of each predictor's own paper, so in-sample and post-sample windows differ in length
 *   from predictor to predictor; the original sample is cut to the data's 1963-01 start, as `signalSummaries` does.
 * - "One paper" is OSAP's authors and publication year, a proxy for CLZ's paper identity.
 * - The data-mined side is a seeded universe drawn from the model of Appendix A, standing in for the 29,000 accounting
 *   ratios, which are not posted in a form the repo can commit. Every mined signal has the volatility
 *   `strategyVolatility` of multipleTesting.ts, and its in-sample t uses that known volatility, not a sample one.
 */
import type { OsapSignal } from '../data/osap-signals';
import { getColumn, type Series, type SeriesRow } from '../data/series';
import { cdf, invCdf, pdf } from '../math/normal';
import { normalRng, type Rng } from '../math/rng';
import { normalNormalUpdate } from '../stats/bayes';
import { discoveryCounts, strategyVolatility, type DiscoveryCounts } from '../stats/multipleTesting';
import { ols } from '../stats/ols';
import { minimumMonths, signalSummaries, type SignalSummary, type WindowSummary } from './zoo';

/** Keep a signal when its in-sample t exceeds 2 (pdf pp. 12–13); mined signals use |t|, then flip the sign. */
export const selectionCutoff = 2;
/** CLZ drop predictors with fewer than nine years of post-sample returns (pdf p. 12). */
export const minimumPostSampleMonths = 108;
/** CLZ keep at most two predictors per paper, those with the largest in-sample t (pdf p. 12). */
export const predictorsPerPaper = 2;
/** Figure 1 plots trailing five-year means (pdf p. 3). */
export const trailingMonths = 60;
/** Figure 1's event months, from 360 before the original sample ends to 300 after it (pdf p. 3). */
export const eventMonths = { first: -360, last: 300 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Published predictors.

/** Raw long–short returns, CAPM abnormal returns, or abnormal returns on the three Fama–French factors and momentum. */
export type DecayModel = 'raw' | 'capm' | 'ff3-mom';

/**
 * Which betas eq. (2) subtracts. 'by-window', the paper's choice (pdf p. 13; Table 4, p. 19): β̂^IS_i from the original
 * sample in the original sample and β̂^PS_i from the post-sample after it. 'original': β̂^IS_i in both windows, so the
 * post-sample abnormal return uses no post-sample information.
 */
export type BetaSample = 'by-window' | 'original';

/** French factors, percent per month, for the adjusted models; `betas` defaults to 'by-window'. */
export type DecayOptions = (
  | { model: 'raw' }
  | { model: 'capm'; ff3: Series<'ff3-monthly'> }
  | { model: 'ff3-mom'; ff3: Series<'ff3-monthly'>; mom: Series<'mom-monthly'> }
) & { betas?: BetaSample };

/** How many predictors each filter of pdf p. 12 removes, in the order applied. */
export interface DecayFilters {
  /** Predictors in the input. */
  signals: number;
  /** Fewer than `minimumPostSampleMonths` post-sample months. */
  shortPostSample: number;
  /** Beyond `predictorsPerPaper` per paper, ranked by the raw in-sample t. */
  perPaper: number;
  /** In-sample t of the model's return not above `selectionCutoff`, or fewer than `minimumMonths` in-sample months. */
  belowCutoff: number;
  kept: number;
}

/** One kept predictor. Means are those of the model's return: raw, or abnormal (eq. 2). */
export interface PredictorDecay {
  acronym: string;
  inSampleMonths: number;
  postSampleMonths: number;
  /** R̄^IS_i, decimal per month; positive, since the predictor passed t > 2. */
  inSampleMean: number;
  /** In-sample t of R̄^IS_i, r̄ / (s/√T). For abnormal returns it ignores the error in β̂ and divides by T − 1. */
  inSampleT: number;
  /** R̄^PS_i, decimal per month. */
  postSampleMean: number;
  /** R̄^PS_i on the scale where R̄^IS_i is 100 bps: 100 × retention, bps per month. */
  postSampleBps: number;
  /** R̄^PS_i / R̄^IS_i. */
  retention: number;
}

export interface PublishedDecay {
  model: DecayModel;
  betas: BetaSample;
  /** Kept predictors, in input order. */
  predictors: PredictorDecay[];
  /** Mean of the predictors' retentions, each predictor weighted equally. */
  meanRetention: number;
  /**
   * Standard error of `meanRetention`, clustered by calendar month: a weighted regression of the normalised
   * post-sample returns on a constant, each predictor's months weighted by one over their number. CLZ cluster by month
   * and predictor; two-way clusters can give `ols` a negative variance, so this keeps the month only.
   */
  standardError: number;
  /** Calendar months (clusters) in the post-sample panel. */
  months: number;
  filters: DecayFilters;
}

interface MonthValue {
  date: string;
  window: 'original' | 'post';
  /** Percent per month, raw or abnormal. */
  value: number;
}

interface Measured {
  summary: SignalSummary & { original: WindowSummary; post: WindowSummary };
  monthly: MonthValue[];
}

// `signalSummaries`' window rule, which zoo.ts does not export: January of sampleStartYear to December of
// sampleEndYear is the original sample, later months the post-sample.
function windowOf(date: string, { sampleStartYear, sampleEndYear }: OsapSignal): 'original' | 'post' | null {
  const year = Number(date.slice(0, 4));
  return year > sampleEndYear ? 'post' : year >= sampleStartYear ? 'original' : null;
}

/** Months since December of the last in-sample year: 0 is the last in-sample month, 1 the first post-sample month. */
function eventMonth(date: string, { sampleEndYear }: OsapSignal): number {
  return (Number(date.slice(0, 4)) - sampleEndYear) * 12 + Number(date.slice(5, 7)) - 12;
}

function columnIndex(returns: Series<'osap-ls-monthly'>, acronym: string): number {
  const index = returns.columns.findIndex(({ name }) => name === acronym);
  if (index < 1) throw new RangeError(`peerReview: no return column for ${acronym}`);
  return index;
}

/** Factor returns by date, percent per month, in the model's order; null for raw returns. */
function factorsByDate(options: DecayOptions): Map<string, number[]> | null {
  if (options.model === 'raw') return null;
  const columns = [getColumn(options.ff3, 'Mkt-RF')];
  if (options.model === 'ff3-mom') columns.push(getColumn(options.ff3, 'SMB'), getColumn(options.ff3, 'HML'));
  const dates = options.ff3.rows.map(([date]) => date);
  const momentum = options.model === 'ff3-mom' ? new Map(options.mom.rows.map(([date, value]) => [date, value])) : null;
  const byDate = new Map<string, number[]>();
  dates.forEach((date, t) => {
    const values = columns.map((column) => column[t]);
    if (momentum) values.push(momentum.get(date) ?? null);
    if (values.every((value) => value !== null)) byDate.set(date, values as number[]);
  });
  return byDate;
}

// The panel both published functions read: the dataset filters of pdf p. 12, the model's monthly returns, their
// window summaries through `signalSummaries`, and the t > 2 filter on the model's return (pdf p. 13).
function measure(returns: Series<'osap-ls-monthly'>, signals: readonly OsapSignal[], options: DecayOptions) {
  const raw = signalSummaries(returns, signals, { construction: 'original' });
  const longEnough = signals.filter((_, i) => (raw[i].post?.months ?? 0) >= minimumPostSampleMonths);
  const rawT = new Map(raw.map((s) => [s.acronym, s.original?.t ?? -Infinity]));
  const papers = new Map<string, OsapSignal[]>();
  for (const s of longEnough) {
    const key = `${s.authors}|${s.publicationYear}`;
    papers.set(key, [...(papers.get(key) ?? []), s]);
  }
  const top = new Set([...papers.values()].flatMap((group) =>
    [...group].sort((a, b) => rawT.get(b.acronym)! - rawT.get(a.acronym)!).slice(0, predictorsPerPaper)));
  const dataset = longEnough.filter((s) => top.has(s));

  const factors = factorsByDate(options);
  const betas = options.betas ?? 'by-window';
  // The model's returns, as an osap-ls-monthly-shaped series that `signalSummaries` reads; raw returns are the input.
  const rows = factors ? returns.rows.map(([date]) => [date, ...Array<number | null>(returns.columns.length - 1).fill(null)]) : null;
  const monthly = dataset.map((signal) => {
    const index = columnIndex(returns, signal.acronym);
    const months: (MonthValue & { row: number })[] = [];
    returns.rows.forEach((row, t) => {
      const value = row[index] as number | null;
      const window = windowOf(row[0], signal);
      if (value === null || window === null) return;
      if (factors && !factors.has(row[0])) throw new RangeError(`peerReview: no factor returns for ${row[0]}`);
      months.push({ date: row[0], window, value, row: t });
    });
    if (factors) {
      // Eq. (2): subtract β̂' f_t, with β̂ from an OLS of the window's returns on a constant and the factors.
      const slopes = (window: 'original' | 'post'): number[] | null => {
        const inWindow = months.filter((m) => m.window === window);
        if (inWindow.length < minimumMonths) return null;
        const f = inWindow.map((m) => factors.get(m.date)!);
        return ols(inWindow.map((m) => m.value), f[0].map((_, k) => f.map((ft) => ft[k]))).coefficients.slice(1);
      };
      const original = slopes('original');
      const fitted = { original, post: betas === 'original' ? original : slopes('post') };
      for (const m of months) {
        const b = fitted[m.window];
        m.value = b === null ? NaN : m.value - factors.get(m.date)!.reduce((sum, ft, k) => sum + b[k] * ft, 0);
      }
    }
    const kept = months.filter((m) => Number.isFinite(m.value));
    if (rows) for (const m of kept) rows[m.row][index] = m.value;
    return kept;
  });
  const modelReturns = rows ? { ...returns, rows: rows as unknown as SeriesRow[] } : returns;
  const summaries = signalSummaries(modelReturns, dataset, { construction: 'original' });
  const kept: Measured[] = [];
  summaries.forEach((summary, i) => {
    if (summary.original && summary.post && summary.original.t > selectionCutoff) {
      kept.push({ summary: summary as Measured['summary'], monthly: monthly[i] });
    }
  });
  const filters: DecayFilters = {
    signals: signals.length,
    shortPostSample: signals.length - longEnough.length,
    perPaper: longEnough.length - dataset.length,
    belowCutoff: dataset.length - kept.length,
    kept: kept.length,
  };
  return { kept, filters, betas };
}

/**
 * The post-sample retention of each published predictor with in-sample t > 2, and its average, for raw returns or
 * the abnormal returns of eq. (2) (pdf p. 13). Filters of pdf p. 12 applied: fewer than nine post-sample years, then at
 * most two predictors per paper (OSAP's authors and year) by raw in-sample t, then t > 2 on the model's return, which
 * the paper also applies to abnormal returns. Not applicable to the committed data: CLZ's 212-predictor universe
 * (only 165 "1_clear" predictors are committed) and its October 2024 release. A predictor passes t > 2 in its paper's
 * direction, as OSAP signs it, so its in-sample mean is positive and needs no flip. Windows come from
 * `signalSummaries`. `returns` is `osap-ls-monthly`; `signals` is `osap-signals`' list.
 */
export function publishedDecay(
  returns: Series<'osap-ls-monthly'>, signals: readonly OsapSignal[], options: DecayOptions,
): PublishedDecay {
  const { kept, filters, betas } = measure(returns, signals, options);
  if (kept.length === 0) throw new RangeError('publishedDecay: no predictor passes the filters');
  const predictors = kept.map(({ summary: { acronym, original, post } }) => ({
    acronym,
    inSampleMonths: original.months,
    postSampleMonths: post.months,
    inSampleMean: original.mean,
    inSampleT: original.t,
    postSampleMean: post.mean,
    postSampleBps: (100 * post.mean) / original.mean,
    retention: post.mean / original.mean,
  }));
  // Weighted least squares through `ols`: regressing √w·y on √w without an intercept gives Σwy / Σw, the mean of the
  // retentions when w = 1/T^PS_i, and clustered scores w (y − b).
  const y: number[] = [];
  const root: number[] = [];
  const dates: string[] = [];
  kept.forEach(({ summary, monthly }) => {
    const w = Math.sqrt(1 / summary.post.months);
    for (const m of monthly) {
      if (m.window !== 'post') continue;
      y.push((w * m.value) / 100 / summary.original.mean);
      root.push(w);
      dates.push(m.date);
    }
  });
  const fit = ols(y, [root], { intercept: false, errors: 'cluster', clusters: [dates] });
  return {
    model: options.model,
    betas,
    predictors,
    meanRetention: fit.coefficients[0],
    standardError: fit.standardErrors[0],
    months: new Set(dates).size,
    filters,
  };
}

export interface EventTimePath {
  /** Event months, `eventMonths.first` to `eventMonths.last`; 0 is the last month of the original sample. */
  months: number[];
  /** Mean across predictors of the trailing 60-month normalised mean, bps per month; null where no predictor has one. */
  meanBps: (number | null)[];
  /** Predictors averaged in each month: those with all 60 trailing months inside their original and post-sample. */
  predictors: number[];
}

/**
 * Figure 1 (pdf p. 3): each kept predictor's return (raw or abnormal, as in `publishedDecay`) normalised so that its
 * in-sample mean is 100 bps a month, its trailing 60-month mean in event time, and the mean of that across predictors.
 * Before month 0 every window lies in the original sample, so the path hovers around 100 bps by construction; a
 * predictor whose original sample is shorter than 60 months plus the distance to month 0 drops out of that month.
 * Months before the original sample are not used, and a trailing window with a missing month is skipped.
 */
export function eventTimePath(
  returns: Series<'osap-ls-monthly'>, signals: readonly OsapSignal[], options: DecayOptions,
): EventTimePath {
  const { kept } = measure(returns, signals, options);
  const span = eventMonths.last - eventMonths.first + 1;
  const sums = new Array<number>(span).fill(0);
  const counts = new Array<number>(span).fill(0);
  const bySignal = new Map(signals.map((s) => [s.acronym, s]));
  for (const { summary, monthly } of kept) {
    const signal = bySignal.get(summary.acronym)!;
    const normalised = new Map(monthly.map((m) => [eventMonth(m.date, signal), m.value / summary.original.mean]));
    for (let k = 0; k < span; k++) {
      const end = eventMonths.first + k;
      let sum = 0;
      let j = 0;
      while (j < trailingMonths && normalised.has(end - j)) sum += normalised.get(end - j++)!;
      if (j < trailingMonths) continue;
      sums[k] += sum / trailingMonths;
      counts[k]++;
    }
  }
  return {
    months: Array.from({ length: span }, (_, k) => eventMonths.first + k),
    meanBps: sums.map((sum, k) => (counts[k] ? sum / counts[k] : null)),
    predictors: counts,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The model of Appendix A and a seeded universe of data-mined signals.

/** A normal prior for the stable means across signals, μ_i ~ N(μ̄, σ_μ²), decimal per month. */
export interface MeanPrior {
  /** μ̄. */
  mean: number;
  /** σ_μ. */
  sd: number;
}

/**
 * σ_e, the standard deviation of a T-month sample mean of a signal with annualised volatility `volatility`, decimal
 * per month: (volatility / √12) / √T.
 */
export function meanNoise(months: number, volatility = strategyVolatility): number {
  if (!(months > 0)) throw new RangeError('meanNoise: months must be positive');
  if (!(volatility >= 0)) throw new RangeError('meanNoise: volatility must be nonnegative');
  return volatility / Math.sqrt(12) / Math.sqrt(months);
}

/** CLZ's t > 2 filter keeps roughly 6,000 of the 29,000 ratios for each published predictor (pdf p. 13). */
export const minedSelectionShare = 6000 / 29000;
/** CLZ's data-mined retention: Table 4, Overall, long–short return, 56 bps minus the 5 bps published predictors earn
 * above data mining, so 51 bps of 100 (pdf p. 19). */
export const minedRetention = 0.51;
/** Median original-sample length of the 132 published predictors `publishedDecay` keeps on raw returns, in months. */
export const calibrationMonths = 336;
/** Median post-sample length of the same predictors, in months. */
export const calibrationPostMonths = 276;

/**
 * The default prior: μ̄ = 0, because the sign of a mined ratio is arbitrary, and σ_μ set so that |t| > 2 keeps
 * `minedSelectionShare` of a universe with `calibrationMonths` in-sample months. With μ̄ = 0, R̄^IS_i ~ N(0, σ_μ² + σ_e²),
 * so the share is 2Φ(−2σ_e / √(σ_μ² + σ_e²)), and σ_μ = σ_e √((2/z)² − 1) with z = Φ⁻¹(1 − share/2).
 */
export const defaultPrior: MeanPrior = (() => {
  const z = invCdf(1 - minedSelectionShare / 2);
  return { mean: 0, sd: meanNoise(calibrationMonths) * Math.sqrt((selectionCutoff / z) ** 2 - 1) };
})();

/**
 * The default share of μ_i lost after the sample: shrinkage alone keeps σ_μ²/(σ_μ² + σ_e²) of a selected mean when
 * μ̄ = 0, and the rest of CLZ's mined decay is put on Δμ_i, so 1 − `minedRetention` (σ_μ² + σ_e²)/σ_μ².
 */
export const defaultLostShare = (() => {
  const noise = meanNoise(calibrationMonths);
  return 1 - (minedRetention * (defaultPrior.sd ** 2 + noise ** 2)) / defaultPrior.sd ** 2;
})();

/** The seed the chapter's universe uses. */
export const defaultSeed = 65;

export interface MinedOptions {
  /** Number of signals; CLZ mine 29,000 ratios (pdf p. 2). */
  count?: number;
  inSampleMonths?: number;
  postSampleMonths?: number;
  prior?: MeanPrior;
  /** The share of the stable mean lost after the sample: Δμ_i = −lostShare × μ_i. */
  lostShare?: number;
  /** Annualised volatility of every signal; 0 removes the sampling noise. */
  volatility?: number;
}

/** A universe of signals, one entry per signal in each array; means are decimals per month. */
export interface MinedSignals {
  /** μ_i. */
  stable: number[];
  /** Δμ_i. */
  unstable: number[];
  /** R̄^IS_i = μ_i + ε̄^IS_i, eq. (3). */
  inSampleMean: number[];
  /** R̄^PS_i = μ_i + Δμ_i + ε̄^PS_i, eq. (4). */
  postSampleMean: number[];
  /** R̄^IS_i / σ_e with the known σ_e of `meanNoise`; ±Infinity, or NaN at a zero mean, without noise. */
  inSampleT: number[];
}

interface Draw {
  count: number;
  inSampleMonths: number;
  postSampleMonths: number;
  prior: MeanPrior;
  lostShare: number;
  volatility: number;
}

function requireDraw({ count, inSampleMonths, postSampleMonths, prior, lostShare, volatility }: Draw, name: string): void {
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`${name}: count must be a positive integer`);
  if (![inSampleMonths, postSampleMonths].every((T) => Number.isInteger(T) && T >= 1)) {
    throw new RangeError(`${name}: months must be positive integers`);
  }
  if (!Number.isFinite(prior.mean) || !(prior.sd >= 0 && Number.isFinite(prior.sd))) {
    throw new RangeError(`${name}: the prior needs a finite mean and a nonnegative sd`);
  }
  if (!Number.isFinite(lostShare)) throw new RangeError(`${name}: lostShare must be finite`);
  if (!(volatility >= 0 && Number.isFinite(volatility))) throw new RangeError(`${name}: volatility must be nonnegative`);
}

// Eqs. (3)–(4), drawn as sample means: a T-month mean of i.i.d. normal returns is N(μ, σ²/T), so no monthly path is
// needed. The shortcut: Δμ_i = −lostShare × μ_i is a fixed share of the stable mean, where the paper lets it be any change.
function draw(z: Rng, { count, inSampleMonths, postSampleMonths, prior, lostShare, volatility }: Draw, out: MinedSignals): void {
  const inNoise = meanNoise(inSampleMonths, volatility);
  const postNoise = meanNoise(postSampleMonths, volatility);
  for (let i = 0; i < count; i++) {
    const stable = prior.mean + prior.sd * z();
    const unstable = -lostShare * stable;
    const inSample = stable + inNoise * z();
    out.stable.push(stable);
    out.unstable.push(unstable);
    out.inSampleMean.push(inSample);
    out.postSampleMean.push(stable + unstable + postNoise * z());
    out.inSampleT.push(inSample / inNoise);
  }
}

function drawOptions(options: MinedOptions): Draw {
  return {
    count: options.count ?? 29000,
    inSampleMonths: options.inSampleMonths ?? calibrationMonths,
    postSampleMonths: options.postSampleMonths ?? calibrationPostMonths,
    prior: options.prior ?? defaultPrior,
    lostShare: options.lostShare ?? defaultLostShare,
    volatility: options.volatility ?? strategyVolatility,
  };
}

/**
 * A seeded universe 𝒟 of data-mined signals from eqs. (3)–(4) (pdf p. 28): stable means μ_i from the prior, an
 * unstable change Δμ_i = −lostShare × μ_i after the sample, and sampling noise ε̄^IS_i ~ N(0, σ_e²) and ε̄^PS_i with the
 * volatility of `strategyVolatility`. Defaults: 29,000 signals, `calibrationMonths` in sample, `calibrationPostMonths`
 * after, `defaultPrior` and `defaultLostShare`.
 */
export function simulateMinedSignals(seed: number, options: MinedOptions = {}): MinedSignals {
  const settings = drawOptions(options);
  requireDraw(settings, 'simulateMinedSignals');
  const out: MinedSignals = { stable: [], unstable: [], inSampleMean: [], postSampleMean: [], inSampleT: [] };
  draw(normalRng(seed), settings, out);
  return out;
}

export interface MinedSelection {
  /** Indices of the signals with |t| > cutoff, ascending. */
  selected: number[];
  /** Selected over all signals. */
  share: number;
  /** For each selected signal, R̄^PS_i on the scale where its signed R̄^IS_i is 100 bps: 100 R̄^PS_i / R̄^IS_i, bps per month. */
  postSampleBps: number[];
  /** Mean of R̄^PS_i / R̄^IS_i over the selected signals, each weighted equally. */
  retention: number;
  /** s / √n of those ratios: the signals are independent draws. */
  standardError: number;
  /** `discoveryCounts` at the cutoff, a signal counting as true when μ_i ≠ 0. */
  counts: DiscoveryCounts;
}

/**
 * CLZ's treatment of mined signals (pdf p. 13): keep |t| > cutoff, sign each so that its in-sample mean is positive,
 * scale it to 100 bps in sample, and report the post-sample retention. Flipping the sign of R̄^IS_i also flips R̄^PS_i,
 * so the normalised post-sample mean is 100 R̄^PS_i / R̄^IS_i either way.
 */
export function selectAndNormalise(signals: MinedSignals, cutoff = selectionCutoff): MinedSelection {
  const { stable, inSampleMean, postSampleMean, inSampleT } = signals;
  const selected = inSampleT.flatMap((t, i) => (Math.abs(t) > cutoff ? [i] : []));
  if (selected.length < 2) throw new RangeError('selectAndNormalise: fewer than two signals pass the cutoff');
  const ratios = selected.map((i) => postSampleMean[i] / inSampleMean[i]);
  const retention = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
  const variance = ratios.reduce((sum, r) => sum + (r - retention) ** 2, 0) / (ratios.length - 1);
  return {
    selected,
    share: selected.length / inSampleT.length,
    postSampleBps: ratios.map((r) => 100 * r),
    retention,
    standardError: Math.sqrt(variance / ratios.length),
    counts: discoveryCounts(inSampleT, stable.map((mu) => mu !== 0), cutoff),
  };
}

export interface MatchOptions {
  /** Mined signals drawn for each published predictor; CLZ select about 6,000 of 29,000 per predictor (pdf p. 13). */
  perPredictor?: number;
  prior?: MeanPrior;
  lostShare?: number;
  volatility?: number;
}

/**
 * The matched benchmark of pdf p. 13: for each published predictor, `perPredictor` mined signals (default 1,000) with
 * its in-sample and post-sample lengths, so that selection and normalisation treat both sets alike. Signals come in
 * the order of `published`, `perPredictor` at a time. The paper also matches stock weights, which a seeded universe
 * has no counterpart for.
 */
export function matchToPublished(
  seed: number,
  published: readonly Pick<PredictorDecay, 'inSampleMonths' | 'postSampleMonths'>[],
  { perPredictor = 1000, ...rest }: MatchOptions = {},
): MinedSignals {
  if (published.length === 0) throw new RangeError('matchToPublished: no published predictors');
  const z = normalRng(seed);
  const out: MinedSignals = { stable: [], unstable: [], inSampleMean: [], postSampleMean: [], inSampleT: [] };
  for (const { inSampleMonths, postSampleMonths } of published) {
    const settings = drawOptions({ ...rest, count: perPredictor, inSampleMonths, postSampleMonths });
    requireDraw(settings, 'matchToPublished');
    draw(z, settings, out);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Shrinkage.

/**
 * E[μ_i | R̄^IS_i] = μ̄ + (1 − σ_e²/(σ_e² + σ_μ²))(R̄^IS_i − μ̄): the posterior mean of a signal's stable mean under the
 * prior N(μ̄, σ_μ²), given an estimate with sampling standard deviation σ_e (`noise`). It is `normalNormalUpdate` with
 * one observation: μ_0 = μ̄, τ_0 = σ_μ, and σ = σ_e. With σ_e = 0 it returns the estimate and with σ_μ = 0 the prior
 * mean, the two limits `normalNormalUpdate` (which needs both positive) does not take. Decimal per month.
 */
export function shrinkMean(estimate: number, prior: MeanPrior, noise: number): number {
  if (!Number.isFinite(estimate)) throw new RangeError('shrinkMean: the estimate must be finite');
  if (!(noise >= 0 && Number.isFinite(noise))) throw new RangeError('shrinkMean: noise must be nonnegative');
  if (!(prior.sd >= 0 && Number.isFinite(prior.mean))) throw new RangeError('shrinkMean: the prior needs a finite mean and a nonnegative sd');
  if (noise === 0) return estimate;
  if (prior.sd === 0) return prior.mean;
  return normalNormalUpdate({ mean: prior.mean, variance: prior.sd ** 2 }, { mean: estimate, count: 1, sigma: noise }).mean;
}

export interface ImpliedDecay {
  /** E[E[μ_i | R̄^IS_i] / R̄^IS_i | |t_i| > cutoff]: the retention shrinkage alone predicts. */
  retention: number;
  /** d = 1 − retention. */
  decay: number;
  /** 1 − the measured retention. */
  measuredDecay: number;
  /** measuredDecay − decay: the part left for Δμ_i. */
  unstableDecay: number;
}

const simpsonIntervals = 2000;

function simpson(f: (x: number) => number, a: number, b: number): number {
  const h = (b - a) / simpsonIntervals;
  let sum = f(a) + f(b);
  for (let k = 1; k < simpsonIntervals; k++) sum += (k % 2 ? 4 : 2) * f(a + k * h);
  return (sum * h) / 3;
}

/**
 * The decay shrinkage alone implies for signals selected on |t| > cutoff, with Δμ_i = 0, beside a measured retention.
 * For one σ_e, R̄^IS_i ~ N(μ̄, s²) with s² = σ_μ² + σ_e², and the expected retention of a selected signal is
 * ∫_{|r| > cσ_e} (shrinkMean(r)/r) φ((r − μ̄)/s)/s dr over the selection probability, by Simpson's rule out to 12 s.
 * With several σ_e (`noise`, one per group of equally many signals, as `matchToPublished` draws them) the groups are
 * weighted by their selection probabilities. With μ̄ = 0 the ratio is σ_μ²/(σ_μ² + σ_e²) for every r.
 */
export function impliedDecay(
  prior: MeanPrior, noise: readonly number[], measuredRetention: number, cutoff = selectionCutoff,
): ImpliedDecay {
  if (noise.length === 0) throw new RangeError('impliedDecay: noise needs at least one value');
  if (!Number.isFinite(measuredRetention)) throw new RangeError('impliedDecay: the measured retention must be finite');
  if (!(cutoff >= 0)) throw new RangeError('impliedDecay: the cutoff must be nonnegative');
  let mass = 0;
  let kept = 0;
  for (const sigma of noise) {
    if (sigma === 0) {
      // Without noise every signal with μ_i ≠ 0 passes and keeps all of its mean.
      mass += 1;
      kept += 1;
      continue;
    }
    const s = Math.hypot(prior.sd, sigma);
    const density = (r: number) => (pdf((r - prior.mean) / s) / s) * (shrinkMean(r, prior, sigma) / r);
    const edge = cutoff * sigma;
    const upper = prior.mean + 12 * s;
    const lower = prior.mean - 12 * s;
    mass += cdf((-edge - prior.mean) / s) + 1 - cdf((edge - prior.mean) / s);
    if (upper > edge) kept += simpson(density, edge, upper);
    if (lower < -edge) kept += simpson(density, lower, -edge);
  }
  const retention = kept / mass;
  return { retention, decay: 1 - retention, measuredDecay: 1 - measuredRetention, unstableDecay: retention - measuredRetention };
}
