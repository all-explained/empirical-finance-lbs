/**
 * Chapter 57 helpers for BenchmarkDemand, RDPlot and tests/chapter57-numbers.test.ts. Every number comes from
 * benchmarking.ts and rd.ts: prices and holdings from benchmarkEquilibrium and priceEffectOfInclusion, the seeded
 * stocks around the cut-off from simulateIndexCutoff (which draws from rng.ts), and the estimates from sharpRD,
 * fuzzyRD and localPolynomial. Returns are decimals per period (per month in the cut-off sample).
 */
import {
  benchmarkEquilibrium, benchmarkExample, indexCutoffDefaults, indexWeights, priceEffectOfInclusion,
  simulateIndexCutoff, type BenchmarkEconomy, type IndexCutoffSample,
} from '../../lib/finance/benchmarking';
import { arithmeticMean, sampleVariance } from '../../lib/finance/returns';
import { binnedMeans, fuzzyRD, localPolynomial, sharpRD, type RDOrder, type RDSide } from '../../lib/stats/rd';

/** Stocks in the market of BenchmarkDemand: ten copies of the stock of benchmarkExample. */
export const STOCKS = 10;
/** Stocks in the benchmark, the asset included, when the asset is in it: its benchmark weight is then 1/members. */
export const DEFAULT_MEMBERS = 5;
export const MIN_MEMBERS = 2;
export const DEFAULT_SHARE = benchmarkExample.benchmarkedShare;
export const DEFAULT_TILT = benchmarkExample.tilt;
/** ω_B from 0 to 1 on the x-axis of BenchmarkDemand. */
export const SHARE_GRID = Array.from({ length: 41 }, (_, i) => i / 40);

/**
 * Ten stocks alike in all but benchmark membership, each the stock of benchmarkExample: a payoff of $108 a share with
 * a standard deviation of $20, correlation 0.3, one share, R^f = 1%, γ = 3, and $100 of wealth per stock. Stock 0 is
 * the asset the widget follows; stocks 1 to members − 1 are in the benchmark, and stock 0 is in it when inBenchmark.
 * With identical stocks, every member has the same price, so the asset's benchmark weight is exactly 1/members.
 */
export function stockEconomy(members: number, inBenchmark: boolean, share: number, tilt: number): BenchmarkEconomy {
  if (!Number.isInteger(members) || members < MIN_MEMBERS || members > STOCKS) {
    throw new RangeError(`stockEconomy: members must be an integer from ${MIN_MEMBERS} to ${STOCKS}`);
  }
  const ex = benchmarkExample;
  const variance = ex.payoffCovariance[0][0];
  const covariance = ex.payoffCovariance[0][1];
  return {
    ...ex,
    payoffMean: Array(STOCKS).fill(ex.payoffMean[0]),
    payoffCovariance: Array.from({ length: STOCKS }, (_, i) => Array.from({ length: STOCKS }, (_, j) => (i === j ? variance : covariance))),
    supply: Array(STOCKS).fill(ex.supply[0]),
    wealth: ex.wealth / ex.payoffMean.length * STOCKS,
    benchmarkedShare: share,
    tilt,
    benchmark: Array.from({ length: STOCKS }, (_, i) => (i === 0 ? inBenchmark : i < members)),
  };
}

export interface AssetState {
  /** Price of one share of the asset, $. */
  price: number;
  /** Its expected net return over the period, a decimal. */
  expectedReturn: number;
  /** Shares held by benchmarked managers over shares outstanding: above 1 when direct investors are short. */
  managerShare: number;
  /** Its weight in the benchmark, 0 when out. */
  weight: number;
}

/** The asset (stock 0) in the equilibrium of stockEconomy. */
export function assetState(members: number, inBenchmark: boolean, share: number, tilt: number): AssetState {
  const economy = stockEconomy(members, inBenchmark, share, tilt);
  const eq = benchmarkEquilibrium(economy);
  return {
    price: eq.prices[0],
    expectedReturn: eq.expectedReturns[0],
    managerShare: eq.managerHoldings[0] / economy.supply[0],
    weight: eq.benchmarkWeights[0],
  };
}

/** The asset's price and expected return along SHARE_GRID, in and out of the benchmark. */
export function demandCurves(members: number, tilt: number) {
  const along = (inBenchmark: boolean) => SHARE_GRID.map((share) => assetState(members, inBenchmark, share, tilt));
  return { inside: along(true), outside: along(false) };
}

/** P_in/P_out − 1 and E[R_in] − E[R_out] for the asset at share ω_B (priceEffectOfInclusion). */
export function inclusionGap(members: number, share: number, tilt: number) {
  return priceEffectOfInclusion(stockEconomy(members, false, share, tilt), 0);
}

/** The seed of the chapter's cut-off sample. Its June estimate at the defaults is close to the planted 5%. */
export const RD_SEED = 7;
/** The library's defaults: 17 years, cut-off 1000, ±300 ranks, first stage 0.785 and a planted June effect of 0.05. */
export const CUTOFF_PARAMS = indexCutoffDefaults;
export const CUT = CUTOFF_PARAMS.cutoff;
export const WINDOW = CUTOFF_PARAMS.window;
export const DEFAULT_BANDWIDTH = 100;
/** Ranks per bin of the RD plot's dots. */
export const BIN_WIDTH = 10;
/** Seeds 1 to SPREAD_SEEDS give the spread of the estimate across samples quoted in the chapter. */
export const SPREAD_SEEDS = 100;

export type Month = 'june' | 'may';
export type Design = 'sharp' | 'fuzzy';

export interface RDView {
  /** Stock-years with |rank − cut| ≤ bw. */
  nobs: number;
  estimate: number;
  standardError: number;
  /** Jump in membership at the cut-off; null for the sharp design, which does not use it. */
  firstStage: number | null;
  /** Fits of the month's return on each side, within the bandwidth. */
  returnFit: { left: RDSide; right: RDSide };
  /** Fits of membership on each side, within the bandwidth. */
  memberFit: { left: RDSide; right: RDSide };
}

/** The cut-off sample of a seed, with the library's defaults (an addition design at rank 1000, no banding). */
export const cutoffSample = (seed: number): IndexCutoffSample => simulateIndexCutoff(seed);

/** The RD estimate of the month's return at the cut-off, sharp (crossing as treatment) or fuzzy (membership). */
export function rdView(sample: IndexCutoffSample, month: Month, design: Design, bandwidth: number, order: RDOrder): RDView {
  const y = sample[month];
  const fuzzy = design === 'fuzzy' ? fuzzyRD(sample.rank, y, sample.member, CUT, bandwidth, order) : null;
  const fit = fuzzy ?? sharpRD(sample.rank, y, CUT, bandwidth, order);
  return {
    nobs: fit.nobs,
    estimate: fit.estimate,
    standardError: fit.standardError,
    firstStage: fuzzy ? fuzzy.firstStage : null,
    returnFit: localPolynomial(sample.rank, y, CUT, bandwidth, order),
    memberFit: localPolynomial(sample.rank, sample.member, CUT, bandwidth, order),
  };
}

/** Mean of y (a return or membership) in bins of BIN_WIDTH ranks, with no bin straddling the cut-off. */
export const rankBins = (sample: IndexCutoffSample, y: readonly number[]) => binnedMeans(sample.rank, y, BIN_WIDTH, CUT);

/** The side's fitted polynomial at `rank`, from localPolynomial's coefficients on (rank − cut)^k. */
export const sideValue = (side: RDSide, rank: number) =>
  side.coefficients.reduce((sum, coefficient, power) => sum + coefficient * (rank - CUT) ** power, 0);

/** Mean and n − 1 standard deviation of the fuzzy June estimate over seeds 1 to SPREAD_SEEDS. */
export function estimateSpread(bandwidth: number, order: RDOrder = 1) {
  const estimates = Array.from({ length: SPREAD_SEEDS }, (_, i) => {
    const sample = cutoffSample(i + 1);
    return fuzzyRD(sample.rank, sample.june, sample.member, CUT, bandwidth, order).estimate;
  });
  return { mean: arithmeticMean(estimates), sd: Math.sqrt(sampleVariance(estimates)) };
}

/** Index weights of the simulated universe at the Russell 1000/2000 cut-off (indexWeights on capByRank). */
export const cutoffWeights = () => indexWeights(cutoffSample(RD_SEED).capByRank, CUT, CUTOFF_PARAMS.universe);
