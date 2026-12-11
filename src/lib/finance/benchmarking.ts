/**
 * Benchmarking and index inclusion (Part XV, Chapter 57): the demand of a manager judged against a benchmark, the
 * prices of a one-period market where part of the money is benchmarked, the jump in index weights at a size
 * cut-off, and a seeded cross-section of stocks around that cut-off for the regression discontinuity of
 * src/lib/stats/rd.ts.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XV): θ_B is a benchmarked manager's holding, c_B the benchmark tilt, w_B the
 * benchmark weights and ω_B the share of wealth run by benchmarked managers. In the cross-section, rank_it is the
 * end-of-May size rank, cut the cut-off rank and member_it membership of the bottom index.
 *
 * Reading: Chang, Hong & Liskovich (2015, Review of Financial Studies), NBER working paper 19290 (August 2013,
 * revised October 2013), cited by its pdf pages (printed page = pdf page − 2). Benchmarked demand: Chang, Hong &
 * Liskovich name theories of benchmarking only in passing (pdf p. 7), and the models behind the curriculum's demand
 * are not among our readings, so benchmarkedDemand derives it as a textbook result.
 *
 * What the cross-section takes from the paper: the end-of-May ranking and the June reconstitution (pdf p. 8);
 * banding from 2007 (pdf p. 9); weights that jump ten- to fifteen-fold at rank 1000 (Figures 3 and 4, pdf pp. 11–12);
 * about $100 billion tracking the Russell 2000 and stocks of $1.4 billion at the cut-off, so 7% if prices moved one
 * for one with index buying, an upper bound (pdf pp. 14–15); first stages of 0.785 for additions and 0.705 for
 * deletions (Table 3, pdf p. 47; text pdf pp. 19–20); a June addition effect of 0.05 at a bandwidth of 100 ranks and
 * p = 1, 0.11 at p = 2, and no effect in May (Table 4, pdf p. 48; text pdf pp. 20–21); and a deletion effect of
 * 0.054 (Table 5, pdf p. 49; text pdf pp. 22–23). The simulation builds an addition design only.
 */
import { solve } from '../math/linalg';
import { mulberry32, normalRng } from '../math/rng';

export interface BenchmarkedDemand {
  /** θ_B = meanVariance + hedge, dollars held in each risky asset per dollar of the manager's wealth. */
  theta: number[];
  /** (1/γ)Σ⁻¹μ, the mean–variance part: a multiple of the tangency portfolio of Chapter 7. */
  meanVariance: number[];
  /** c_B·w_B, the benchmark hedge. */
  hedge: number[];
}

/**
 * The demand of a benchmarked manager, θ_B = (1/γ)Σ⁻¹μ + c_B·w_B, in dollars per dollar of wealth (the rest is in
 * the risk-free asset). μ is the N-vector of mean excess returns and Σ their covariance, both per period; γ is
 * relative risk aversion, c_B ≥ 0 the tilt to the benchmark and w_B the benchmark's weights.
 *
 * Derivation: the manager maximises E[θ'R^e] − (γ/2)·Var((θ − c_B·w_B)'R^e), mean–variance utility in which the
 * risk is measured relative to c_B times the benchmark (c_B = 0 is a plain investor, c_B = 1 penalises tracking
 * error only). The first-order condition μ − γΣ(θ − c_B·w_B) = 0 gives θ_B, and −γΣ is negative definite, so it is
 * the maximum. The mean–variance part does not depend on c_B; the benchmark adds c_B·w_B whatever the prices.
 */
export function benchmarkedDemand(
  mu: readonly number[], Sigma: readonly (readonly number[])[], gamma: number, c: number, wB: readonly number[],
): BenchmarkedDemand {
  if (!(gamma > 0) || !Number.isFinite(gamma)) throw new RangeError('benchmarkedDemand: γ must be positive');
  if (!Number.isFinite(c)) throw new RangeError('benchmarkedDemand: c_B must be finite');
  if (wB.length !== mu.length || !wB.every(Number.isFinite)) {
    throw new RangeError('benchmarkedDemand: w_B needs one finite weight per asset');
  }
  if (Sigma.length !== mu.length) throw new RangeError('benchmarkedDemand: Σ must be N × N for N means');
  const meanVariance = solve(Sigma, mu).map((value) => value / gamma);
  const hedge = wB.map((weight) => c * weight);
  return { theta: meanVariance.map((value, i) => value + hedge[i]), meanVariance, hedge };
}

/** A one-period CARA–normal market of N risky assets in fixed supply and a risk-free asset in elastic supply. */
export interface BenchmarkEconomy {
  /** m: mean payoff of one share at the end of the period, in dollars. */
  payoffMean: readonly number[];
  /** V: covariance of the payoffs per share over the period, in dollars squared. */
  payoffCovariance: readonly (readonly number[])[];
  /** s: shares outstanding of each asset. */
  supply: readonly number[];
  /** R^f: risk-free rate over the period, a decimal. */
  riskFree: number;
  /** γ: relative risk aversion of every investor and manager. */
  riskAversion: number;
  /** W: wealth of all investors together, in dollars. Only γ/W and the dollars benchmarked, ω_B·W, matter. */
  wealth: number;
  /** ω_B: share of W run by benchmarked managers, from 0 to 1. The rest is invested directly. */
  benchmarkedShare: number;
  /** c_B ≥ 0: the managers' tilt to the benchmark. */
  tilt: number;
  /** Which assets are in the benchmark, a value-weighted index of their shares outstanding. */
  benchmark: readonly boolean[];
}

export interface BenchmarkEquilibrium {
  /** P: price of one share, in dollars. */
  prices: number[];
  /** E[R_i] = m_i/P_i − 1, the expected net return over the period. */
  expectedReturns: number[];
  /** μ = E[R] − R^f, the expected excess returns over the period. */
  excessReturns: number[];
  /** Σ_ij = V_ij/(P_i P_j), the covariance of returns over the period. */
  returnCovariance: number[][];
  /** w_B: value weights of the benchmark at the equilibrium prices (zero outside it). */
  benchmarkWeights: number[];
  /** Shares held by direct investors, (1 − ω_B)·W·(1/γ)Σ⁻¹μ / P. */
  directHoldings: number[];
  /** Shares held by benchmarked managers, ω_B·W·θ_B / P. */
  managerHoldings: number[];
  /** k = c_B·ω_B·W / P's_B: the fraction of each benchmark stock's shares that the managers' hedge buys. */
  hedgeFraction: number;
}

function requireEconomy(params: BenchmarkEconomy): void {
  const { payoffMean, payoffCovariance, supply, riskFree, riskAversion, wealth, benchmarkedShare, tilt, benchmark } = params;
  const N = payoffMean.length;
  if (N === 0 || payoffCovariance.length !== N || supply.length !== N || benchmark.length !== N) {
    throw new RangeError('benchmarkEquilibrium: m, V, s and the benchmark need one entry per asset');
  }
  if (!payoffMean.every(Number.isFinite) || !supply.every((value) => value > 0 && Number.isFinite(value))) {
    throw new RangeError('benchmarkEquilibrium: payoffs must be finite and supplies positive');
  }
  if (!(riskFree > -1) || !(riskAversion > 0) || !(wealth > 0)) {
    throw new RangeError('benchmarkEquilibrium: needs R^f > −1, γ > 0 and W > 0');
  }
  if (!(benchmarkedShare >= 0 && benchmarkedShare <= 1)) throw new RangeError('benchmarkEquilibrium: ω_B must be in [0, 1]');
  if (!(tilt >= 0) || !Number.isFinite(tilt)) throw new RangeError('benchmarkEquilibrium: c_B must be non-negative');
  if (tilt * benchmarkedShare > 0 && !benchmark.some(Boolean)) {
    throw new RangeError('benchmarkEquilibrium: benchmarked money needs at least one asset in the benchmark');
  }
}

function dot(x: readonly number[], y: readonly number[]): number {
  return x.reduce((sum, value, i) => sum + value * y[i], 0);
}

function times(A: readonly (readonly number[])[], x: readonly number[]): number[] {
  return A.map((row) => dot(row, x));
}

/**
 * Market-clearing prices, expected returns and holdings in closed form. Direct investors hold (1/γ)Σ⁻¹μ per dollar
 * and benchmarked managers θ_B = (1/γ)Σ⁻¹μ + c_B·w_B (benchmarkedDemand); returns are per period. In shares, with
 * s_B the supply of benchmark stocks (zero outside it), demand is (W/γ)V⁻¹(m − (1 + R^f)P) + k·s_B, where
 * k = c_B·ω_B·W/(P's_B) is the fraction of the benchmark bought by the hedge. Clearing every market gives
 *   (1 + R^f)P = m − (γ/W)·V(s − k·s_B),
 * and k solves (γ/W)(s_B'Vs_B)k² + (m's_B − (γ/W)s'Vs_B)k − c_B·ω_B·W(1 + R^f) = 0, whose root is
 * k = 2C/(B + √(B² + 4AC)) in the obvious notation. With ω_B = 0 this is the CAPM of Chapter 7: μ_i = β_i·μ_m for
 * the market of shares s. The hedge bids up every asset that covaries with the benchmark, its members most.
 */
export function benchmarkEquilibrium(params: BenchmarkEconomy): BenchmarkEquilibrium {
  requireEconomy(params);
  const { payoffMean: m, payoffCovariance: V, supply: s, riskFree, riskAversion: gamma, wealth: W } = params;
  const sB = s.map((value, i) => (params.benchmark[i] ? value : 0));
  const scale = gamma / W;
  const VsB = times(V, sB);
  const A = scale * dot(sB, VsB);
  const B = dot(m, sB) - scale * dot(s, VsB);
  const C = params.tilt * params.benchmarkedShare * W * (1 + riskFree);
  if (C > 0 && !(B > 0)) throw new RangeError('benchmarkEquilibrium: the benchmark has no positive value without the hedge');
  const k = C === 0 ? 0 : 2 * C / (B + Math.sqrt(B * B + 4 * A * C));
  const net = times(V, s.map((value, i) => value - k * sB[i]));
  const prices = m.map((value, i) => (value - scale * net[i]) / (1 + riskFree));
  if (!prices.every((price) => price > 0)) throw new RangeError('benchmarkEquilibrium: a price is not positive');
  const expectedReturns = m.map((value, i) => value / prices[i] - 1);
  const excessReturns = expectedReturns.map((value) => value - riskFree);
  const returnCovariance = V.map((row, i) => row.map((value, j) => value / (prices[i] * prices[j])));
  const benchmarkValue = dot(prices, sB);
  const benchmarkWeights = sB.map((value, i) => (benchmarkValue > 0 ? prices[i] * value / benchmarkValue : 0));
  const direct = benchmarkedDemand(excessReturns, returnCovariance, gamma, 0, benchmarkWeights).theta;
  const manager = benchmarkedDemand(excessReturns, returnCovariance, gamma, params.tilt, benchmarkWeights).theta;
  const omega = params.benchmarkedShare;
  return {
    prices, expectedReturns, excessReturns, returnCovariance, benchmarkWeights,
    directHoldings: direct.map((theta, i) => (1 - omega) * W * theta / prices[i]),
    managerHoldings: manager.map((theta, i) => omega * W * theta / prices[i]),
    hedgeFraction: k,
  };
}

export interface InclusionEffect {
  priceOut: number;
  priceIn: number;
  /** P_in/P_out − 1, a decimal. */
  priceChange: number;
  /** Expected net returns over the period, out of and in the benchmark. */
  expectedReturnOut: number;
  expectedReturnIn: number;
  /** E[R_in] − E[R_out], a decimal per period. */
  expectedReturnChange: number;
}

/**
 * The change in one asset's price and expected return (per period) when it enters the benchmark, at the economy's
 * benchmarked share ω_B: benchmarkEquilibrium with the asset left out of the benchmark against with it in. Both are
 * zero when ω_B = 0 or c_B = 0, and the price effect grows with ω_B.
 */
export function priceEffectOfInclusion(params: BenchmarkEconomy, asset: number): InclusionEffect {
  if (!Number.isInteger(asset) || asset < 0 || asset >= params.benchmark.length) {
    throw new RangeError('priceEffectOfInclusion: asset must index an asset of the economy');
  }
  const withMembership = (member: boolean) => benchmarkEquilibrium({
    ...params, benchmark: params.benchmark.map((value, i) => (i === asset ? member : value)),
  });
  const out = withMembership(false);
  const inside = withMembership(true);
  return {
    priceOut: out.prices[asset],
    priceIn: inside.prices[asset],
    priceChange: inside.prices[asset] / out.prices[asset] - 1,
    expectedReturnOut: out.expectedReturns[asset],
    expectedReturnIn: inside.expectedReturns[asset],
    expectedReturnChange: inside.expectedReturns[asset] - out.expectedReturns[asset],
  };
}

/**
 * Three stocks alike in all but benchmark membership, for Chapter 57: payoffs of $108 a share with a standard
 * deviation of $20 and correlation 0.3, one share each, R^f = 1% and γ = 3 for the period, W = $300, c_B = 1.
 * Stocks 0 and 1 are in the benchmark and stock 2 is the candidate for inclusion. Our choice, not calibrated.
 */
export const benchmarkExample: BenchmarkEconomy = {
  payoffMean: [108, 108, 108],
  payoffCovariance: [[400, 120, 120], [120, 400, 120], [120, 120, 400]],
  supply: [1, 1, 1],
  riskFree: 0.01,
  riskAversion: 3,
  wealth: 300,
  benchmarkedShare: 0.25,
  tilt: 1,
  benchmark: [true, true, false],
};

export interface IndexWeights {
  /** Market capitalisations sorted from largest (rank 1) down. */
  caps: number[];
  /** Each stock's weight in its own index: the top index for ranks 1 to cutoff, the bottom index for the next. */
  weights: number[];
  /** Index of each stock: 'top', 'bottom', or 'none' past the bottom index. */
  index: ('top' | 'bottom' | 'none')[];
  /** Weight of rank cutoff + 1 (bottom index) minus weight of rank cutoff (top index). */
  jump: number;
  /** Weight of rank cutoff + 1 over weight of rank cutoff. */
  jumpRatio: number;
}

/**
 * Value weights in a top index (ranks 1 to cutoff) and a bottom index (ranks cutoff + 1 to bottomEnd), the
 * Russell 1000 and 2000 with cutoff 1000 and bottomEnd 3000 (pdf p. 8 of Chang, Hong & Liskovich). Each index's
 * weights sum to one, so a stock that drops just below the cut-off becomes one of the largest stocks of the
 * smaller index and its weight jumps: ten- to fifteen-fold at rank 1000 in their Figures 3 and 4 (pdf pp. 11–12).
 * Caps are in any positive unit and any order. Float adjustment is ignored.
 */
export function indexWeights(caps: readonly number[], cutoff: number, bottomEnd = caps.length): IndexWeights {
  if (!caps.every((cap) => cap > 0 && Number.isFinite(cap))) throw new RangeError('indexWeights: caps must be positive');
  if (!Number.isInteger(cutoff) || !Number.isInteger(bottomEnd) || cutoff < 1 || bottomEnd <= cutoff || bottomEnd > caps.length) {
    throw new RangeError('indexWeights: needs integer ranks 1 ≤ cutoff < bottomEnd ≤ number of stocks');
  }
  const sorted = [...caps].sort((a, b) => b - a);
  const index = sorted.map((_, i) => (i < cutoff ? 'top' : i < bottomEnd ? 'bottom' : 'none') as IndexWeights['index'][number]);
  const total = (name: 'top' | 'bottom') => sorted.reduce((sum, cap, i) => sum + (index[i] === name ? cap : 0), 0);
  const totals = { top: total('top'), bottom: total('bottom') };
  const weights = sorted.map((cap, i) => (index[i] === 'none' ? 0 : cap / totals[index[i] as 'top' | 'bottom']));
  return {
    caps: sorted, weights, index,
    jump: weights[cutoff] - weights[cutoff - 1],
    jumpRatio: weights[cutoff] / weights[cutoff - 1],
  };
}

export interface IndexCutoffParams {
  /** Years in the panel, each with its own end-of-May ranking. 17 as in 1996–2012, Table 4 (pdf p. 48). */
  years: number;
  /** Rank of the last stock in the top index, 1000 (pdf p. 8). */
  cutoff: number;
  /** Ranks in the two indices together, 3000 (pdf p. 8). */
  universe: number;
  /** Market capitalisation at rank cutoff, $ billion: 1.4 near the cut-off (pdf p. 15). */
  capAtCutoff: number;
  /** Size falls with rank as cap(rank) = capAtCutoff·(rank/cutoff)^(−sizeExponent). Our 1.1 gives a weight jump of
   * about 10.6 times at the cut-off, inside the ten- to fifteen-fold range of pdf p. 11. */
  sizeExponent: number;
  /** Ranks kept on each side of the cut-off, 300, the widest bandwidth of Table 4. */
  window: number;
  /** Share of the ranks in the window held by last year's top-index stocks, the sample of an addition design.
   * 0.31 makes the sample at a bandwidth of 100 ranks about the 1057 stocks of Table 4. */
  sampleShare: number;
  /** Jump in the probability of bottom-index membership at the cut-off, 0.785 (Table 3, pdf p. 47; pdf p. 19).
   * Ranking errors move stocks both ways equally: membership has probability (1 ± firstStage)/2 on each side. */
  firstStage: number;
  /** Planted effect of membership on the June return, a decimal per month: 0.05, the baseline of the text on
   * Table 4 (pdf p. 21) and the table's 0.050 with t = 2.65 (pdf p. 48). The introduction (pdf p. 6) quotes 5.6%
   * with the same t = 2.65 for the same specification; we use the table and its text. */
  effect: number;
  /** Mean June and May return at the cut-off without membership, a decimal per month. */
  meanAtCutoff: number;
  /** Smooth trend of June and May returns in rank, a decimal per month per rank. */
  trendPerRank: number;
  /** Standard deviation of a stock's monthly return, a decimal per month. */
  returnVol: number;
  /** Banding (from 2007, pdf p. 9): last year's top-index stocks leave only below a cumulative-size band. */
  banding: boolean;
  /** Width of the band below the cut-off, as a share of the universe's total cap: 0.025 (pdf p. 9). */
  bandShare: number;
}

/** Defaults of simulateIndexCutoff, an addition design at the Russell 1000/2000 cut-off. */
export const indexCutoffDefaults: IndexCutoffParams = {
  years: 17,
  cutoff: 1000,
  universe: 3000,
  capAtCutoff: 1.4,
  sizeExponent: 1.1,
  window: 300,
  sampleShare: 0.31,
  firstStage: 0.785,
  effect: 0.05,
  meanAtCutoff: -0.01,
  trendPerRank: -0.00005,
  returnVol: 0.12,
  banding: false,
  bandShare: 0.025,
};

export interface IndexCutoffSample {
  /** Calendar position of each stock-year, 1 to years. */
  year: number[];
  /** End-of-May size rank, 1 the largest. */
  rank: number[];
  /** 1 if the stock is in the bottom index after June reconstitution, else 0. */
  member: number[];
  /** June return, a decimal per month: trend + effect·member + noise. */
  june: number[];
  /** May return, a decimal per month: trend + noise, with no jump (the placebo). */
  may: number[];
  /** End-of-May cap of each rank 1 to universe, $ billion. */
  capByRank: number[];
  /** The rank at which membership switches (the RD cut-off): cutoff, or the banded rank with banding. */
  switchRank: number;
}

/**
 * A seeded cross-section of last year's top-index stocks around the size cut-off. Each year, stocks are ranked by
 * end-of-May size (pdf p. 8), and each rank within `window` of the switch rank holds a sample stock with probability
 * sampleShare. A stock right of the switch rank joins the bottom index with probability (1 + firstStage)/2, one left
 * of it with (1 − firstStage)/2. Its June return is meanAtCutoff + trendPerRank·(rank − cutoff) + effect·member +
 * returnVol·z, and its May return has the same trend and no jump. With banding, the switch rank is the last rank
 * whose cumulative cap share, counted from the smallest stock, is within bandShare of the cut-off stock's (pdf p. 9).
 *
 * Shortcuts, each a limit: sizes follow one deterministic curve every year; returns are independent across stocks
 * and years, so they have no year effects to cluster on; the effect is the same for every stock; and the banding
 * share is taken over the 3000 ranked stocks rather than the Russell 3000E. Uniform draws come from
 * mulberry32(seed) and normal draws from normalRng(seed + 1).
 */
export function simulateIndexCutoff(seed: number, overrides: Partial<IndexCutoffParams> = {}): IndexCutoffSample {
  const params = { ...indexCutoffDefaults, ...overrides };
  const { years, cutoff, universe, window } = params;
  if (![years, cutoff, universe, window].every((value) => Number.isInteger(value) && value > 0)) {
    throw new RangeError('simulateIndexCutoff: years, cutoff, universe and window must be positive integers');
  }
  if (!(params.sampleShare > 0 && params.sampleShare <= 1) || !(params.firstStage >= 0 && params.firstStage <= 1)) {
    throw new RangeError('simulateIndexCutoff: sampleShare must be in (0, 1] and firstStage in [0, 1]');
  }
  if (!(params.capAtCutoff > 0) || !(params.returnVol >= 0) || !(params.bandShare >= 0 && params.bandShare < 1)) {
    throw new RangeError('simulateIndexCutoff: needs capAtCutoff > 0, returnVol ≥ 0 and bandShare in [0, 1)');
  }
  const capByRank = Array.from({ length: universe }, (_, i) => params.capAtCutoff * ((i + 1) / cutoff) ** -params.sizeExponent);
  const switchRank = params.banding ? bandedRank(capByRank, cutoff, params.bandShare) : cutoff;
  if (switchRank - window < 1 || switchRank + window > universe) {
    throw new RangeError('simulateIndexCutoff: the window must fit inside the ranked universe');
  }
  const uniform = mulberry32(seed);
  const normal = normalRng(seed + 1);
  const sample: IndexCutoffSample = { year: [], rank: [], member: [], june: [], may: [], capByRank, switchRank };
  for (let year = 1; year <= years; year++) {
    for (let rank = switchRank - window; rank <= switchRank + window; rank++) {
      if (uniform() >= params.sampleShare) continue;
      const probability = (1 + (rank > switchRank ? 1 : -1) * params.firstStage) / 2;
      const member = uniform() < probability ? 1 : 0;
      const trend = params.meanAtCutoff + params.trendPerRank * (rank - cutoff);
      sample.year.push(year);
      sample.rank.push(rank);
      sample.member.push(member);
      sample.june.push(trend + params.effect * member + params.returnVol * normal());
      sample.may.push(trend + params.returnVol * normal());
    }
  }
  return sample;
}

// Cumulative cap share of rank r, counted from the smallest stock up: Σ_{q ≥ r} cap_q / Σ cap. A top-index stock
// leaves only when its share falls more than bandShare below the cut-off stock's, so the switch rank is the last
// rank still within the band.
function bandedRank(capByRank: readonly number[], cutoff: number, bandShare: number): number {
  const total = capByRank.reduce((sum, cap) => sum + cap, 0);
  const fromBottom = capByRank.map(() => 0);
  for (let i = capByRank.length - 1, running = 0; i >= 0; i--) {
    running += capByRank[i];
    fromBottom[i] = running / total;
  }
  const floor = fromBottom[cutoff - 1] - bandShare;
  let rank = cutoff;
  while (rank < capByRank.length && fromBottom[rank] >= floor) rank += 1;
  return rank;
}
