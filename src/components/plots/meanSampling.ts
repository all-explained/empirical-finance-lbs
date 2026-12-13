import { useEffect, useState } from 'react';
import { loadSeries, type Series } from '../../lib/data/series';
import { arithmeticMean, excessReturn, ff3MarketReturns, sampleVariance } from '../../lib/finance/returns';
import { normalRng } from '../../lib/math/rng';
import {
  annualiseMean, annualiseSharpe, annualiseVolatility, meanStandardError, sharpeRatio,
} from '../../lib/stats/moments';

export const DEFAULT_SEED = 1;
export const SAMPLES = 1000;
export const MAX_T = 1200;
/** Style guide default market excess return: 0.5% mean, 4.5% volatility a month. */
export const TRUE_MEAN = 0.005;
export const TRUE_VOL = 0.045;

/** Monthly market excess returns (decimals) from ff3-monthly: (Mkt-RF + RF) − RF. */
export function marketExcess(series: Series<'ff3-monthly'>): { dates: string[]; excess: number[] } {
  const { dates, market, rf } = ff3MarketReturns(series);
  return { dates, excess: market.map((m, i) => excessReturn(m, rf[i])) };
}

/** Load ff3-monthly once and return its market excess returns, or null while loading. */
export function useMarketExcess(): { data: ReturnType<typeof marketExcess> | null; failed: boolean } {
  const [data, setData] = useState<ReturnType<typeof marketExcess> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadSeries('ff3-monthly').then((series) => setData(marketExcess(series)), () => setFailed(true));
  }, []);
  return { data, failed };
}

/**
 * SAMPLES seeded samples of MAX_T monthly returns, independent and normal with the true mean and
 * volatility. A sample of T months is the first T draws of a row, so a longer sample extends a shorter one.
 */
export function simulateSamples(seed: number): number[][] {
  const z = normalRng(seed);
  return Array.from({ length: SAMPLES }, () => Array.from({ length: MAX_T }, () => TRUE_MEAN + TRUE_VOL * z()));
}

/** Sample mean and sample volatility of the first T months of every simulated sample. */
export function sampleMoments(samples: number[][], T: number): { means: number[]; vols: number[] } {
  const firstT = samples.map((row) => row.slice(0, T));
  return { means: firstT.map(arithmeticMean), vols: firstT.map((x) => Math.sqrt(sampleVariance(x))) };
}

/** Sample lengths of the "spread vs T" view: 60, 120, …, 1,200 months. */
export const SPREAD_TS = Array.from({ length: MAX_T / 60 }, (_, i) => 60 * (i + 1));

/**
 * For each T in SPREAD_TS, the spread (standard deviation across samples) of the sample means over the true mean,
 * and of the sample volatilities over the true volatility: the simulated versions of σ/(μ√T) and 1/√(2T).
 */
export function relativeSpreads(samples: number[][]): { T: number; mean: number; vol: number }[] {
  return SPREAD_TS.map((T) => {
    const { means, vols } = sampleMoments(samples, T);
    return { T, mean: Math.sqrt(sampleVariance(means)) / TRUE_MEAN, vol: Math.sqrt(sampleVariance(vols)) / TRUE_VOL };
  });
}

/**
 * The chapter's headline numbers for a series of monthly excess returns: mean, volatility and standard error a
 * month; the same annualised; the Sharpe ratio a month and a year, and the standard error 1/√(T/12) of the annual
 * Sharpe ratio that treats the volatility as known.
 */
export function summariseExcess(excess: readonly number[]) {
  const T = excess.length;
  const mean = arithmeticMean(excess);
  const sd = Math.sqrt(sampleVariance(excess));
  const se = meanStandardError(excess);
  const sr = sharpeRatio(excess);
  return {
    T, years: T / 12, mean, sd, se,
    annMean: annualiseMean(mean), annSe: annualiseMean(se), annVol: annualiseVolatility(sd),
    sr, srAnn: annualiseSharpe(sr), srAnnSe: 1 / Math.sqrt(T / 12),
  };
}
