/**
 * Characteristics-based demand (Koijen & Yogo 2019, "A demand system approach to asset pricing", Journal of
 * Political Economy 127(4), 1475–1515), for Chapter 61: portfolio weights exponential-linear in log market equity
 * and characteristics, demand elasticities, market clearing as a fixed point in log prices, the coliquidity matrix,
 * the investment-universe instrument, and the variance decomposition, all on seeded economies (13F holdings are
 * licensed and not supplied). Pages are those of NBER working paper 21749 (November 2015, revised July 2019) in
 * source/papers/KoijenYogo2019.pdf: printed page = pdf page − 1.
 *
 * The economy. Investor i splits its wealth between the assets of its investment universe N_i and an outside asset,
 * with no short sales of either (eqs. (1)–(3), pdf p. 7); the outside asset is all wealth outside the N assets.
 *
 * Units. Wealth A_i and market equity ME(n) are in one money unit (think $ billions); the default economy has a
 * total wealth of 100. Supply s(n) is log shares outstanding, in units of a reference share count, so a share
 * count is normalised as the paper does: only market equity enters demand (pdf p. 12). A price p(n) is the log of
 * market equity per share, p(n) = me(n) − s(n), with me(n) = log ME(n). Weights are shares of an investor's
 * wealth. Elasticities and coliquidities are unitless: log changes per log change.
 *
 * Notation. The code and comments keep the paper's letters: investor i, asset n, universe N_i, wealth A_i,
 * coefficients β_{0,i} (on me), β_{k,i} (on characteristic k) and β_{K,i} (the intercept), latent demand ε_i(n),
 * characteristics x(n), log shares outstanding s, log shares held q_i, and the matrices G_i and H. Chapters use
 * the symbols of docs/STYLE_GUIDE.md §3, Part XVII, which lists each replacement and the clash it avoids.
 */
import { inverse, matMul, solve } from '../math/linalg';
import { minimize } from '../math/optimize';
import { mulberry32, normalRng } from '../math/rng';
import { gmm } from '../stats/gmm';
import { ols } from '../stats/ols';

/** One investor of eq. (10). */
export interface DemandInvestor {
  /** A_i: assets under management, in money units. */
  wealth: number;
  /** β_{0,i}: coefficient on log market equity; Assumption 2 asks for β_{0,i} < 1. */
  beta0: number;
  /** β_{k,i}, k = 1, …, K − 1: coefficients on the characteristics, one per column of x. */
  beta: number[];
  /** β_{K,i}: the intercept, the coefficient on the constant characteristic x_K(n) = 1 (pdf p. 12). */
  intercept: number;
  /** 1_i(n): true when asset n is in the investment universe N_i. */
  universe: boolean[];
  /** ε_i(n) ≥ 0: latent demand, one entry per asset; entries outside the universe are ignored. */
  latent: number[];
}

/** N assets and I investors. */
export interface DemandEconomy {
  /** s(n): log shares outstanding. */
  supply: number[];
  /** x(n): N rows of K − 1 characteristics other than log market equity and the constant. */
  characteristics: number[][];
  investors: DemandInvestor[];
}

/** The coefficients of eq. (10) for one investor. */
export type DemandCoefficients = Pick<DemandInvestor, 'beta0' | 'beta' | 'intercept'>;

export interface DemandWeights {
  /** w_i(n), eq. (11), for every asset; 0 outside the universe and where ε_i(n) = 0. A share of wealth. */
  weights: number[];
  /** w_i(0), eq. (12): the weight on the outside asset. */
  outside: number;
}

function requireFinite(values: readonly number[], name: string, what: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: ${what} must be finite numbers`);
}

function requireEconomy(economy: DemandEconomy, name: string): void {
  const N = economy.supply.length;
  if (N === 0) throw new RangeError(`${name}: the economy needs at least one asset`);
  requireFinite(economy.supply, name, 'log shares outstanding');
  if (economy.characteristics.length !== N) throw new RangeError(`${name}: x needs one row per asset`);
  const K1 = economy.characteristics[0].length;
  if (economy.characteristics.some((row) => row.length !== K1 || !row.every(Number.isFinite))) {
    throw new RangeError(`${name}: every row of x needs the same number of finite characteristics`);
  }
  if (economy.investors.length === 0) throw new RangeError(`${name}: the economy needs at least one investor`);
  for (const investor of economy.investors) {
    if (!(investor.wealth > 0) || !Number.isFinite(investor.wealth)) throw new RangeError(`${name}: wealth must be positive`);
    if (investor.beta.length !== K1) throw new RangeError(`${name}: each investor needs one β_k per characteristic`);
    if (investor.universe.length !== N || investor.latent.length !== N) {
      throw new RangeError(`${name}: each investor needs a universe flag and a latent demand per asset`);
    }
  }
  const held = economy.supply.map((_, n) => economy.investors.some((inv) => inv.universe[n] && inv.latent[n] > 0));
  if (!held.every(Boolean)) {
    throw new RangeError(`${name}: every asset needs an investor whose universe holds it with positive latent demand`);
  }
}

/**
 * Eqs. (10)–(12), pdf pp. 11–12: δ_i(n) = exp(β_{0,i} me(n) + Σ_k β_{k,i} x_k(n) + β_{K,i}) ε_i(n) for n in N_i,
 * w_i(n) = δ_i(n)/(1 + Σ_{m∈N_i} δ_i(m)) and w_i(0) = 1/(1 + Σ_{m∈N_i} δ_i(m)). The weights and w_i(0) sum to one.
 * With β_0 = 1, β_k = 0 and ε = 1 this is the index fund of eq. (13), whose weights are proportional to ME(n).
 * Latent demand must be non-negative, as the paper restricts it (pdf p. 12); ε_i(n) = 0 is a zero holding.
 */
export function demandWeights(
  investor: DemandCoefficients,
  logMe: readonly number[],
  characteristics: readonly (readonly number[])[],
  latent: readonly number[],
  universe: readonly boolean[],
): DemandWeights {
  const N = logMe.length;
  requireFinite(logMe, 'demandWeights', 'log market equity');
  if (characteristics.length !== N || latent.length !== N || universe.length !== N) {
    throw new RangeError('demandWeights: x, ε and the universe need one entry per asset');
  }
  if (!latent.every((value, n) => !universe[n] || (value >= 0 && Number.isFinite(value)))) {
    throw new RangeError('demandWeights: latent demand must be non-negative and finite');
  }
  // log δ_i(n), −∞ outside the universe or at a zero holding.
  const logDelta = logMe.map((me, n) => {
    if (!universe[n] || latent[n] === 0) return -Infinity;
    const index = investor.beta.reduce((sum, b, k) => sum + b * characteristics[n][k], investor.beta0 * me + investor.intercept);
    return index + Math.log(latent[n]);
  });
  // Scale by e^{-top} so no exponential overflows: w(n) = e^{logδ(n) − top}/(e^{−top} + Σ e^{logδ(m) − top}).
  const top = Math.max(0, ...logDelta);
  const scaled = logDelta.map((value) => Math.exp(value - top));
  const denominator = Math.exp(-top) + scaled.reduce((sum, value) => sum + value, 0);
  return { weights: scaled.map((value) => value / denominator), outside: Math.exp(-top) / denominator };
}

function logMarketEquity(economy: DemandEconomy, prices: readonly number[]): number[] {
  return prices.map((p, n) => p + economy.supply[n]);
}

function allWeights(economy: DemandEconomy, prices: readonly number[]): number[][] {
  const me = logMarketEquity(economy, prices);
  return economy.investors.map((inv) => demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe).weights);
}

/** H(n) = Σ_i A_i w_i(n), the money each asset draws, the diagonal of H in eq. (15). */
function holdings(economy: DemandEconomy, weights: readonly (readonly number[])[]): number[] {
  return economy.supply.map((_, n) => economy.investors.reduce((sum, inv, i) => sum + inv.wealth * weights[i][n], 0));
}

/** Σ_i c_i A_i H⁻¹ G_i with G_i = diag(w_i) − w_i w_i' (pdf p. 13), an N × N matrix. */
function weightedG(economy: DemandEconomy, weights: readonly (readonly number[])[], scale: readonly number[]): number[][] {
  const H = holdings(economy, weights);
  const N = H.length;
  const out = Array.from({ length: N }, () => new Array<number>(N).fill(0));
  economy.investors.forEach((inv, i) => {
    const c = scale[i] * inv.wealth;
    if (c === 0) return;
    const w = weights[i];
    for (let n = 0; n < N; n++) {
      if (w[n] === 0) continue;
      const row = out[n];
      const factor = c * w[n] / H[n];
      for (let m = 0; m < N; m++) row[m] -= factor * w[m];
      row[n] += factor;
    }
  });
  return out;
}

export interface Elasticity {
  /** The elasticity matrix, rows and columns in the order of assets. */
  matrix: number[][];
  /** Its diagonal: own-price elasticities. */
  diagonal: number[];
}

export interface IndividualElasticity extends Elasticity {
  /** The assets with w_i(n) > 0, the subvector over which eq. (14) is defined. */
  assets: number[];
}

/**
 * Eq. (14), pdf p. 13: −∂q_i/∂p' = I − β_{0,i} diag(w_i)⁻¹G_i over the assets investor i holds (w_i(n) > 0), with
 * q_i = log(A_i w_i) − p its log shares held. Since diag(w_i)⁻¹G_i = I − 1w_i', the matrix is
 * (1 − β_{0,i})I + β_{0,i}1w_i', and its diagonal is 1 − β_{0,i}(1 − w_i(n)): positive when β_{0,i} < 1, and
 * equal to w_i(n) for an index fund (β_{0,i} = 1), whose demand in shares does not move with its own price.
 */
export function demandElasticity(economy: DemandEconomy, prices: readonly number[], investor: number): IndividualElasticity {
  requireEconomy(economy, 'demandElasticity');
  if (!Number.isInteger(investor) || investor < 0 || investor >= economy.investors.length) {
    throw new RangeError('demandElasticity: investor must index an investor of the economy');
  }
  const inv = economy.investors[investor];
  const w = demandWeights(inv, logMarketEquity(economy, prices), economy.characteristics, inv.latent, inv.universe).weights;
  const assets = w.flatMap((value, n) => (value > 0 ? [n] : []));
  const b = inv.beta0;
  const matrix = assets.map((_, r) => assets.map((m, c) => (r === c ? 1 - b : 0) + b * w[m]));
  return { assets, matrix, diagonal: matrix.map((row, r) => row[r]) };
}

/**
 * Eq. (15), pdf p. 13: −∂q/∂p' = I − Σ_i β_{0,i} A_i H⁻¹G_i, with q = log(Σ_i A_i w_i) − p the log shares held by
 * all investors and H = Σ_i A_i diag(w_i). Every asset is held by someone, so the matrix is N × N. Its diagonal is
 * 1 − Σ_i β_{0,i}A_i w_i(n)(1 − w_i(n))/Σ_i A_i w_i(n): strictly positive when every β_{0,i} < 1 (Assumption 2).
 */
export function aggregateElasticity(economy: DemandEconomy, prices: readonly number[]): Elasticity {
  requireEconomy(economy, 'aggregateElasticity');
  const weights = allWeights(economy, prices);
  const J = weightedG(economy, weights, economy.investors.map((inv) => inv.beta0));
  const matrix = J.map((row, n) => row.map((value, m) => (n === m ? 1 : 0) - value));
  return { matrix, diagonal: matrix.map((row, n) => row[n]) };
}

/** Eq. (17): f(p) = log(Σ_i A_i w_i(p)) − s, whose fixed point clears every market; s is replaced by the float
 * when the investors must hold a different number of shares (ClearMarketOptions.float). */
function fixedPointMap(economy: DemandEconomy, weights: readonly (readonly number[])[], float: readonly number[]): number[] {
  return holdings(economy, weights).map((value, n) => Math.log(value) - float[n]);
}

export interface ClearMarketOptions {
  /** Starting log prices. Defaults to the prices at which ME(n) = Σ_i A_i 1_i(n)/(1 + |N_i|), the market equity
   * if every investor held an equal-weighted portfolio of its universe and the outside asset. */
  start?: readonly number[];
  /** 'diagonal' (the default): the step of Appendix C. 'full': Newton with the full Jacobian, a check for small
   * economies; each step solves an N × N system. */
  method?: 'diagonal' | 'full';
  /** Stop when max_n |f(p)(n) − p(n)| ≤ tol. Defaults to 1e-12. */
  tol?: number;
  /** Cap on the steps. Defaults to 10,000. */
  maxIter?: number;
  /** Log shares the investors must hold, when it differs from the share count s that defines market equity in
   * demand (supplyShock). Defaults to s, eq. (17) itself. */
  float?: readonly number[];
}

export interface ClearMarketResult {
  /** p, the log prices that solve eq. (17), log money units per share. */
  prices: number[];
  /** Steps taken from the start. */
  iterations: number;
  /** max_n |f(p)(n) − p(n)| at the returned prices, in log points. */
  residual: number;
}

/** Log prices at which every investor's equal-weighted holding clears the market, the default start. */
function equalWeightPrices(economy: DemandEconomy): number[] {
  return economy.supply.map((s, n) => {
    const money = economy.investors.reduce((sum, inv) => {
      const size = inv.universe.filter(Boolean).length;
      return sum + (inv.universe[n] ? inv.wealth / (1 + size) : 0);
    }, 0);
    return Math.log(money) - s;
  });
}

/**
 * The log price vector p = f(p) of eq. (17), pdf p. 14, by the algorithm of Appendix C, pdf pp. 56–57. Newton's
 * step is p ← p + (I − ∂f/∂p')⁻¹(f(p) − p), and ∂f/∂p' = Σ_i β_{0,i}A_i H⁻¹G_i, so I − ∂f/∂p' is the aggregate
 * elasticity of eq. (15). The diagonal method keeps only the diagonal of ∂f/∂p', capped at zero as the paper does,
 * d(n) = min(Σ_i β_{0,i}A_i w_i(n)(1 − w_i(n))/Σ_i A_i w_i(n), 0), and steps p(n) ← p(n) + (f(p)(n) − p(n))/(1 − d(n)).
 *
 * Limits of the diagonal step. The cap keeps 1 − d(n) ≥ 1, so the step never explodes, but with every β_0 ≥ 0 it is
 * the plain fixed-point step p ← f(p), which converges linearly at a rate close to the largest d(n) before the cap:
 * an economy dominated by inelastic investors (β_0 near 1) needs many steps, and one with β_{0,i} > 1 can diverge.
 * The step ignores cross-price effects, which are small when each weight is small, as in the paper's thousands of
 * stocks. Proposition 2 promises a unique fixed point under Assumption 2 (every β_{0,i} < 1), and in R^N when every
 * asset has an investor with β_{0,i} ∈ (−1, 1); an index fund with β_0 = 1 is allowed when others hold its assets.
 *
 * Throws when the steps do not meet tol within maxIter (or leave the finite numbers); the message names Assumption 2
 * when an investor breaks it.
 */
export function clearMarket(economy: DemandEconomy, options: ClearMarketOptions = {}): ClearMarketResult {
  requireEconomy(economy, 'clearMarket');
  const { method = 'diagonal', tol = 1e-12, maxIter = 10000 } = options;
  if (method !== 'diagonal' && method !== 'full') throw new RangeError('clearMarket: method must be diagonal or full');
  if (!(tol > 0)) throw new RangeError('clearMarket: tol must be positive');
  if (!Number.isInteger(maxIter) || maxIter < 1) throw new RangeError('clearMarket: maxIter must be a positive integer');
  let p = options.start ? [...options.start] : equalWeightPrices(economy);
  if (p.length !== economy.supply.length) throw new RangeError('clearMarket: the start needs one price per asset');
  requireFinite(p, 'clearMarket', 'starting prices');
  const float = options.float ?? economy.supply;
  if (float.length !== economy.supply.length) throw new RangeError('clearMarket: the float needs one entry per asset');
  requireFinite(float, 'clearMarket', 'the float');
  const beta0 = economy.investors.map((inv) => inv.beta0);
  let iterations = 0;
  for (;;) {
    const weights = allWeights(economy, p);
    const gap = fixedPointMap(economy, weights, float).map((value, n) => value - p[n]);
    const residual = Math.max(...gap.map(Math.abs));
    if (!Number.isFinite(residual)) break;
    if (residual <= tol) return { prices: p, iterations, residual };
    if (iterations === maxIter) break;
    if (method === 'full') {
      const J = weightedG(economy, weights, beta0);
      const step = solve(J.map((row, n) => row.map((value, m) => (n === m ? 1 : 0) - value)), gap);
      p = p.map((value, n) => value + step[n]);
    } else {
      const H = holdings(economy, weights);
      p = p.map((value, n) => {
        const slope = economy.investors.reduce((sum, inv, i) => sum + inv.beta0 * inv.wealth * weights[i][n] * (1 - weights[i][n]), 0) / H[n];
        return value + gap[n] / (1 - Math.min(slope, 0));
      });
    }
    iterations++;
  }
  const broken = economy.investors.some((inv) => !(inv.beta0 < 1));
  throw new Error(`clearMarket: no convergence in ${maxIter} steps${broken ? '; Assumption 2 (β_0 < 1) fails for an investor' : ''}`);
}

/**
 * The coliquidity matrix ∂p/∂log ε_i', eq. (23), pdf p. 25, for one investor:
 * (I − Σ_j β_{0,j}A_j H⁻¹G_j)⁻¹ A_i H⁻¹G_i; without an investor, the aggregate coliquidity of eq. (24), pdf p. 26,
 * the same with Σ_i A_i H⁻¹G_i on the right. Entry (n, m) is the elasticity of the price of asset n with respect to
 * latent demand for asset m, at the given (clearing) prices. A latent demand of zero has no log, and its column is
 * zero, since a zero weight does not move.
 */
export function coliquidity(economy: DemandEconomy, prices: readonly number[], investor?: number): number[][] {
  requireEconomy(economy, 'coliquidity');
  if (investor !== undefined && (!Number.isInteger(investor) || investor < 0 || investor >= economy.investors.length)) {
    throw new RangeError('coliquidity: investor must index an investor of the economy');
  }
  const weights = allWeights(economy, prices);
  const elasticity = aggregateElasticity(economy, prices).matrix;
  const right = weightedG(economy, weights, economy.investors.map((_, i) => (investor === undefined || i === investor ? 1 : 0)));
  return matMul(inverse(elasticity), right);
}

export interface DemandEconomyOptions {
  /** N, the number of assets. Defaults to 40. */
  assets?: number;
  /** K − 1, the characteristics other than me and the constant, each standard normal. Defaults to 2. */
  characteristics?: number;
  /** Narrow investors, each with a universe of a random share narrowShare of the assets. Defaults to 4. */
  narrow?: number;
  /** Broad investors, each with every asset in its universe. Defaults to 2; at least one. */
  broad?: number;
  /** Share of the assets in a narrow universe, rounded to a count of at least one. Defaults to 0.25. */
  narrowShare?: number;
  /** The index fund's share of total wealth. Defaults to 0.2. */
  indexShare?: number;
  /** σ, the standard deviation of log latent demand. Defaults to 0.5. */
  latentSd?: number;
  /** Share of the variance of log latent demand common to every active investor. Defaults to 0.5. */
  latentCommon?: number;
  /** Range of β_0 drawn uniformly for each active investor. Defaults to [0.2, 0.7]. */
  beta0Range?: [number, number];
}

/** Total wealth of the seeded economies, in money units. */
export const TOTAL_WEALTH = 100;
/** The seed of the default economy, of the estimation sample and of the panel. */
export const DEFAULT_SEED = 61;
/** The estimation sample: simulateDemandEconomy(DEFAULT_SEED, ESTIMATION_OPTIONS), 1,500 assets and 12 narrow
 * investors, so a broad investor's universe has 1,500 assets and the instrument varies across many universes. */
export const ESTIMATION_OPTIONS: DemandEconomyOptions = { assets: 1500, narrow: 12 };
/** The investor estimated in that sample: the first broad investor. */
export const ESTIMATION_INVESTOR = 12;

/** The intercept β_K that makes Σ_{n∈N_i} exp(β_0 me⁰(n) + β'x(n) + β_K) = 2 at the start prices p⁰ of clearMarket,
 * so the inside weight would be 2/3 at those prices with ε = 1. */
function interceptFor(beta0: number, beta: readonly number[], universe: readonly boolean[], logMe0: readonly number[], x: readonly (readonly number[])[]): number {
  const sum = logMe0.reduce((acc, me, n) => acc + (universe[n] ? Math.exp(beta0 * me + beta.reduce((s, b, k) => s + b * x[n][k], 0)) : 0), 0);
  return Math.log(2 / sum);
}

/**
 * A seeded economy of N assets and narrow + broad active investors, plus an index fund when indexShare > 0 (the
 * defaults are stated in DemandEconomyOptions: 40 assets, 4 narrow and 2 broad investors and the fund). Draws, in
 * order from one seed:
 * - s(n) ~ N(0, 0.5²) log shares outstanding, and x_k(n) ~ N(0, 1) characteristics;
 * - for each active investor (narrow first, then broad): wealth ∝ exp(N(0, 1)), scaled so active wealth totals
 *   (1 − indexShare)·TOTAL_WEALTH; β_0 uniform on beta0Range; β_k ~ N(0, 0.3²); a narrow universe of a random
 *   round(narrowShare·N) assets; latent demand ε_i(n) = exp(σ(√c u(n) + √(1 − c) e_i(n)) − σ²/2) with c =
 *   latentCommon, u(n) one standard normal per asset shared by every active investor and e_i(n) its own, so
 *   E[ε] = 1, the normalisation of eq. (20) (pdf p. 20);
 * - the index fund, last: wealth indexShare·TOTAL_WEALTH, β_0 = 1, β_k = 0, ε = 1, every asset in its universe,
 *   the fund of eq. (13).
 * Each intercept makes the inside weight 2/3 at the start prices of clearMarket with ε = 1 (interceptFor).
 *
 * The common part u(n) is a factor in latent demand: it moves the prices of assets every investor likes, so ε_i
 * and me correlate in equilibrium, which biases nonlinear least squares under eq. (18) (pdf p. 18).
 * Limits: latent demand is lognormal, so no investor holds zero of an asset in its universe (the paper's 13F
 * holdings have many zeros, pdf p. 20); universes are drawn independently of everything else, the ideal of
 * pdf p. 19; broad universes hold every asset, so Proposition 2's condition for a unique price vector in R^N holds;
 * and the default N = 40 is a teaching size that clears in 72 diagonal steps and a few milliseconds, well under a
 * 16 ms frame, not the paper's thousands of stocks and institutions.
 */
export function simulateDemandEconomy(seed: number, options: DemandEconomyOptions = {}): DemandEconomy {
  const {
    assets: N = 40, characteristics: K1 = 2, narrow = 4, broad = 2, narrowShare = 0.25, indexShare = 0.2,
    latentSd: sigma = 0.5, latentCommon = 0.5, beta0Range = [0.2, 0.7],
  } = options;
  if (!Number.isInteger(N) || N < 2) throw new RangeError('simulateDemandEconomy: assets must be an integer of at least 2');
  if (!Number.isInteger(K1) || K1 < 0) throw new RangeError('simulateDemandEconomy: characteristics must be a non-negative integer');
  if (!Number.isInteger(narrow) || narrow < 0 || !Number.isInteger(broad) || broad < 1) {
    throw new RangeError('simulateDemandEconomy: narrow must be a non-negative integer and broad a positive one');
  }
  if (!(narrowShare > 0 && narrowShare <= 1)) throw new RangeError('simulateDemandEconomy: narrowShare must be in (0, 1]');
  if (!(indexShare >= 0 && indexShare < 1)) throw new RangeError('simulateDemandEconomy: indexShare must be in [0, 1)');
  if (!(sigma >= 0) || !(latentCommon >= 0 && latentCommon <= 1)) {
    throw new RangeError('simulateDemandEconomy: latentSd must be non-negative and latentCommon in [0, 1]');
  }
  if (!(beta0Range[0] <= beta0Range[1] && beta0Range[1] < 1)) {
    throw new RangeError('simulateDemandEconomy: beta0Range must be ordered and below 1 (Assumption 2)');
  }
  const seeds = mulberry32(seed);
  const z = normalRng(Math.floor(seeds() * 2 ** 32));
  const uniform = mulberry32(Math.floor(seeds() * 2 ** 32));
  const supply = Array.from({ length: N }, () => 0.5 * z());
  const characteristics = Array.from({ length: N }, () => Array.from({ length: K1 }, () => z()));
  const common = Array.from({ length: N }, () => z());
  const active = narrow + broad;
  const rawWealth = Array.from({ length: active }, () => Math.exp(z()));
  const wealthScale = (1 - indexShare) * TOTAL_WEALTH / rawWealth.reduce((sum, value) => sum + value, 0);
  const size = Math.max(1, Math.round(narrowShare * N));
  const drafts = rawWealth.map((raw, i) => {
    const beta0 = beta0Range[0] + (beta0Range[1] - beta0Range[0]) * uniform();
    const beta = Array.from({ length: K1 }, () => 0.3 * z());
    let universe = new Array<boolean>(N).fill(true);
    if (i < narrow) {
      // A random subset of `size` assets: the first `size` of a Fisher–Yates shuffle.
      const order = Array.from({ length: N }, (_, n) => n);
      for (let n = N - 1; n > 0; n--) {
        const m = Math.floor(uniform() * (n + 1));
        [order[n], order[m]] = [order[m], order[n]];
      }
      universe = new Array<boolean>(N).fill(false);
      order.slice(0, size).forEach((n) => { universe[n] = true; });
    }
    const latent = common.map((u) => Math.exp(sigma * (Math.sqrt(latentCommon) * u + Math.sqrt(1 - latentCommon) * z()) - sigma * sigma / 2));
    return { wealth: raw * wealthScale, beta0, beta, universe, latent };
  });
  const investors: Omit<DemandInvestor, 'intercept'>[] = [...drafts];
  if (indexShare > 0) {
    investors.push({
      wealth: indexShare * TOTAL_WEALTH, beta0: 1, beta: new Array<number>(K1).fill(0),
      universe: new Array<boolean>(N).fill(true), latent: new Array<number>(N).fill(1),
    });
  }
  const draft: DemandEconomy = { supply, characteristics, investors: investors.map((inv) => ({ ...inv, intercept: 0 })) };
  const logMe0 = logMarketEquity(draft, equalWeightPrices(draft));
  return {
    supply, characteristics,
    investors: investors.map((inv) => ({ ...inv, intercept: interceptFor(inv.beta0, inv.beta, inv.universe, logMe0, characteristics) })),
  };
}

export interface SupplyShock {
  /** Clearing log prices before the shock. */
  before: number[];
  /** Clearing log prices after the investors' float of the asset rises by the shock. */
  after: number[];
  /** after − before, in log points: the full response, cross-effects included. */
  change: number[];
  /** −shock/E_nn for the shocked asset and 0 for the others, with E_nn the own-price diagonal of the aggregate
   * elasticity (15) before the shock: the response if only the shocked asset's own elasticity mattered. */
  elasticityOnly: number[];
}

/**
 * The prices before and after the shares the investors must hold of one asset rise by `shock` log points (0.1 is
 * about 10.5% more shares), while the share count s that defines market equity in demand stays put: a holder outside
 * the I investors, such as insiders at the end of a lock-up or a central bank unwinding a purchase, sells shares that
 * were already outstanding. Both prices come from clearMarket (diagonal step by default), the second through the
 * option float = s + shock at the asset. Market clearing in shares is q(p) = float, so to first order
 * dp = −E⁻¹ d(float) with E the aggregate elasticity (15); elasticityOnly keeps only E's own-price diagonal, and its
 * gap to `change` is the cross-effects plus the curvature of a finite shock.
 *
 * Why not a change in s itself: demand depends on price only through market equity, me = p + s (pdf p. 12), so a
 * change in shares outstanding with nothing else moving leaves every me(n) where it was, and the price per share
 * falls one for one whatever the elasticities. That is the Δp(s) of varianceDecomposition, not a test of how
 * inelastic demand is.
 */
export function supplyShock(economy: DemandEconomy, asset: number, shock: number, options: Omit<ClearMarketOptions, 'start' | 'float'> = {}): SupplyShock {
  requireEconomy(economy, 'supplyShock');
  if (!Number.isInteger(asset) || asset < 0 || asset >= economy.supply.length) throw new RangeError('supplyShock: asset must index an asset');
  if (!Number.isFinite(shock)) throw new RangeError('supplyShock: the shock must be finite');
  const before = clearMarket(economy, options).prices;
  const float = economy.supply.map((s, n) => (n === asset ? s + shock : s));
  const after = clearMarket(economy, { ...options, start: before, float }).prices;
  const own = aggregateElasticity(economy, before).diagonal[asset];
  return {
    before, after,
    change: after.map((value, n) => value - before[n]),
    elasticityOnly: before.map((_, n) => (n === asset ? -shock / own : 0)),
  };
}

/** The demo's coefficients on log market equity, one per investor. */
export const DEMO_BETA0: [number, number, number] = [0.3, 0.5, 0.7];
/** The demo's default supply shock: log shares outstanding of asset 0 rise by 0.1. */
export const DEMO_SHOCK = { asset: 0, shock: 0.1 } as const;

/**
 * Chapter 61's widget economy: N = 8 assets with one characteristic and three investors whose β_0 the reader picks
 * (DEMO_BETA0 by default; each must be below 1). Investor 1 may hold assets 0–4, investor 2 assets 3–7, investor 3
 * every asset; their wealth is 30, 30 and 40 money units. From DEFAULT_SEED, in order: s(n) ~ N(0, 0.3²),
 * x(n) ~ N(0, 1), the slopes β_1 ~ N(0, 0.3²) of the three investors, and latent demand
 * ε_i(n) = exp(0.4 e_i(n) − 0.08), mean one. Each intercept is set as in simulateDemandEconomy, at the start prices,
 * so changing β_0 also moves the intercept and keeps the inside weight near 2/3. Feed it to supplyShock with
 * DEMO_SHOCK.
 */
export function threeInvestorDemo(beta0: readonly [number, number, number] = DEMO_BETA0): DemandEconomy {
  if (beta0.length !== 3 || !beta0.every((b) => b < 1 && Number.isFinite(b))) {
    throw new RangeError('threeInvestorDemo: give three finite β_0 below 1 (Assumption 2)');
  }
  const N = 8;
  const z = normalRng(DEFAULT_SEED);
  const supply = Array.from({ length: N }, () => 0.3 * z());
  const characteristics = Array.from({ length: N }, () => [z()]);
  const slopes = beta0.map(() => 0.3 * z());
  const universes = [(n: number) => n <= 4, (n: number) => n >= 3, () => true];
  const wealth = [30, 30, 40];
  const investors = beta0.map((b, i) => ({
    wealth: wealth[i], beta0: b, beta: [slopes[i]], intercept: 0,
    universe: Array.from({ length: N }, (_, n) => universes[i](n)),
    latent: Array.from({ length: N }, () => Math.exp(0.4 * z() - 0.08)),
  }));
  const draft: DemandEconomy = { supply, characteristics, investors };
  const logMe0 = logMarketEquity(draft, equalWeightPrices(draft));
  return {
    supply, characteristics,
    investors: investors.map((inv) => ({ ...inv, intercept: interceptFor(inv.beta0, inv.beta, inv.universe, logMe0, characteristics) })),
  };
}

/**
 * Eq. (19), pdf p. 19: the instrument for log market equity in investor i's demand,
 * me^_i(n) = log(Σ_{j≠i} A_j 1_j(n)/(1 + |N_j|)), the market equity of asset n if every other investor held an
 * equal-weighted portfolio of its universe (and the outside asset). It uses only other investors' universes and
 * wealth, which the paper takes as exogenous (pdf pp. 18–19). −Infinity where no other investor may hold the asset.
 * The paper's refinements (dropping households and institutions whose universe moves, pdf p. 21) have no
 * counterpart here: the seeded universes never move.
 */
export function instrument(economy: DemandEconomy, investor: number): number[] {
  requireEconomy(economy, 'instrument');
  if (!Number.isInteger(investor) || investor < 0 || investor >= economy.investors.length) {
    throw new RangeError('instrument: investor must index an investor of the economy');
  }
  const sizes = economy.investors.map((inv) => inv.universe.filter(Boolean).length);
  return economy.supply.map((_, n) => Math.log(economy.investors.reduce(
    (sum, inv, j) => sum + (j !== investor && inv.universe[n] ? inv.wealth / (1 + sizes[j]) : 0), 0)));
}

/** A cross-section to estimate from: the economy and its clearing log prices. */
export interface DemandSample {
  economy: DemandEconomy;
  prices: number[];
}

export interface DemandEstimate {
  /** (β_0, β_1, …, β_{K−1}, β_K): log market equity, the characteristics, then the intercept. */
  coefficients: number[];
  /** Their standard errors, from the GMM sandwich of src/lib/stats/gmm.ts (exactly identified). */
  standardErrors: number[];
  /** t-statistic on the instrument in the first stage, me(n) on me^_i(n), x(n) and a constant over N_i, with
   * White standard errors. Stock & Yogo's 5% critical value for a weak instrument is 4.05 (pdf p. 22). */
  firstStageT: number;
  /** Eq. (21), pdf pp. 22–23: the same estimator on a hypothetical index fund of the investor's universe, whose
   * weights are exact market weights, w(n)/w(0) = exp(me(n) + β_K). A valid estimator returns β_0 = 1 and β_k = 0. */
  indexFund: number[];
  /** Every minimisation met the tolerance of src/lib/math/optimize.ts. */
  converged: boolean;
  /** |N_i|, the assets in the investor's universe. */
  nobs: number;
}

/** Fit δ(n) = exp(X(n)θ)ε(n) on rows X(n) = (me(n), x(n)', 1) by 'nls' or by 'gmm' with instruments Z(n). */
function fitDemand(delta: readonly number[], X: readonly number[][], Z: readonly number[][], method: 'nls' | 'gmm') {
  // Scale δ to mean one so the residuals are of order one for the simplex search; the scale moves only β_K.
  const scale = delta.reduce((sum, value) => sum + value, 0) / delta.length;
  const y = delta.map((value) => value / scale);
  const K = X[0].length;
  // Start from OLS of log δ on X over the positive holdings, a log-linear fit that drops zeros (pdf p. 24).
  const positive = y.flatMap((value, n) => (value > 0 ? [n] : []));
  const start = ols(positive.map((n) => Math.log(y[n])), X[0].slice(0, K - 1).map((_, k) => positive.map((n) => X[n][k]))).coefficients;
  const index = (theta: readonly number[], n: number) => X[n].reduce((sum, value, k) => sum + value * theta[k], 0);
  let theta0 = [...start.slice(1), start[0]];
  let searched = true;
  if (method === 'nls') {
    // The first-order conditions below also vanish as exp(Xθ) → 0, a false root far from the minimum, so the search
    // minimises the sum of squares itself and gmm starts at its minimiser.
    const ssr = minimize((theta) => y.reduce((sum, value, n) => sum + (value - Math.exp(index(theta, n))) ** 2, 0), theta0);
    theta0 = ssr.x;
    searched = ssr.converged;
  }
  // NLS: the first-order conditions of min Σ(δ − exp(Xθ))², valid under E[ε | me, x] = 1, eq. (18).
  // GMM: E[(δ exp(−Xθ) − 1) Z] = 0, eq. (20), with ε = δ exp(−Xθ) and Z = (me^_i, x', 1). Both exactly identified.
  const moments = method === 'nls'
    ? (theta: number[]) => X.map((row, n) => {
      const fit = Math.exp(index(theta, n));
      return row.map((value) => (y[n] - fit) * fit * value);
    })
    : (theta: number[]) => X.map((_, n) => {
      const residual = y[n] * Math.exp(-index(theta, n)) - 1;
      return Z[n].map((value) => residual * value);
    });
  const fit = gmm(moments, theta0, { method: 'one-step' });
  const coefficients = [...fit.theta];
  coefficients[K - 1] += Math.log(scale);
  return { coefficients, standardErrors: fit.standardErrors, converged: searched && fit.converged };
}

/**
 * The coefficients of eq. (10) for one investor from the weights it holds at the sample's prices, over its
 * universe, zeros included as the paper estimates in levels (pdf p. 24): 'nls', nonlinear least squares under
 * eq. (18), pdf p. 18, which treats me(n) as exogenous; or 'gmm', GMM under eq. (20), pdf pp. 19–20, with the
 * instrument of eq. (19) in place of me(n). Both go through gmm (one-step, exactly identified, so the weighting does
 * not matter) with the Nelder–Mead search of src/lib/math/optimize.ts, started from a log-linear OLS fit; 'nls'
 * first minimises the sum of squares with minimize and starts gmm there, which gives its sandwich standard errors.
 * Also returns the first-stage t-statistic (pdf p. 22) and the index-fund check of eq. (21).
 * Limits: one investor's cross-section, no pooling of small institutions (pdf pp. 21–22); the standard errors treat
 * assets as independent; and Nelder–Mead suits the few coefficients of the seeded economies, not dozens.
 */
export function estimateDemand(sample: DemandSample, investor: number, method: 'nls' | 'gmm'): DemandEstimate {
  const { economy, prices } = sample;
  if (method !== 'nls' && method !== 'gmm') throw new RangeError('estimateDemand: method must be nls or gmm');
  const iv = instrument(economy, investor);
  const inv = economy.investors[investor];
  const me = logMarketEquity(economy, prices);
  const { weights, outside } = demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe);
  const rows = me.flatMap((_, n) => (inv.universe[n] ? [n] : []));
  if (rows.some((n) => !Number.isFinite(iv[n]))) {
    throw new RangeError('estimateDemand: every asset in the universe needs another investor who may hold it');
  }
  const K1 = economy.characteristics[0].length;
  if (rows.length <= K1 + 2) throw new RangeError('estimateDemand: the universe needs more assets than coefficients');
  const X = rows.map((n) => [me[n], ...economy.characteristics[n], 1]);
  const Z = rows.map((n) => [iv[n], ...economy.characteristics[n], 1]);
  const delta = rows.map((n) => weights[n] / outside);
  const firstStage = ols(rows.map((n) => me[n]), [rows.map((n) => iv[n]), ...economy.characteristics[0].map((_, k) => rows.map((n) => economy.characteristics[n][k]))], { errors: 'white' });
  const estimate = fitDemand(delta, X, Z, method);
  const index = fitDemand(rows.map((n) => Math.exp(me[n])), X, Z, method);
  return {
    coefficients: estimate.coefficients,
    standardErrors: estimate.standardErrors,
    firstStageT: firstStage.tStats[1],
    indexFund: index.coefficients,
    converged: estimate.converged && index.converged,
    nobs: rows.length,
  };
}

export interface PanelOptions extends DemandEconomyOptions {
  /** Standard deviation of the change in log shares outstanding. Defaults to 0.05. */
  supplySd?: number;
  /** Standard deviation of the change in each characteristic. Defaults to 0.2. */
  characteristicSd?: number;
  /** Standard deviation of the log change in each investor's wealth. Defaults to 0.1. */
  wealthSd?: number;
  /** Standard deviation of the change in each active investor's β_0 and β_k. Defaults to 0.05. */
  coefficientSd?: number;
  /** Correlation of an active investor's log latent demand across the two dates. Defaults to 0.8. */
  latentPersistence?: number;
}

/**
 * A seeded panel of two dates. Date t is simulateDemandEconomy(seed, options). Date t + 1, from a second stream of
 * the same seed: s(n) and x(n) move by normal changes; each wealth by a lognormal factor; each active investor's β_0
 * and β_k by normal changes (β_0 is capped at 0.95 to keep Assumption 2) while the index fund keeps β_0 = 1 and
 * β_k = 0; intercepts stay; and each active investor's standardised log latent demand
 * (log ε + σ²/2)/σ becomes ρ times itself plus √(1 − ρ²) times a new standard normal, so ε keeps mean one. Universes do
 * not change, so the extensive margin of latent demand is zero.
 */
export function simulateDemandPanel(seed: number, options: PanelOptions = {}): [DemandEconomy, DemandEconomy] {
  const { supplySd = 0.05, characteristicSd = 0.2, wealthSd = 0.1, coefficientSd = 0.05, latentPersistence: rho = 0.8, latentSd: sigma = 0.5, indexShare = 0.2 } = options;
  if (!(rho >= -1 && rho <= 1)) throw new RangeError('simulateDemandPanel: latentPersistence must be in [−1, 1]');
  const before = simulateDemandEconomy(seed, options);
  const z = normalRng(Math.floor(mulberry32(seed ^ 0x5bd1e995)() * 2 ** 32));
  const indexFund = indexShare > 0 ? before.investors.length - 1 : -1;
  const supply = before.supply.map((s) => s + supplySd * z());
  const characteristics = before.characteristics.map((row) => row.map((x) => x + characteristicSd * z()));
  const investors = before.investors.map((inv, i) => {
    const wealth = inv.wealth * Math.exp(wealthSd * z());
    if (i === indexFund) return { ...inv, wealth };
    return {
      ...inv,
      wealth,
      beta0: Math.min(0.95, inv.beta0 + coefficientSd * z()),
      beta: inv.beta.map((b) => b + coefficientSd * z()),
      latent: inv.latent.map((e) => {
        const old = sigma > 0 ? (Math.log(e) + sigma * sigma / 2) / sigma : 0;
        return Math.exp(sigma * (rho * old + Math.sqrt(1 - rho * rho) * z()) - sigma * sigma / 2);
      }),
    };
  });
  return [before, { supply, characteristics, investors }];
}

export interface VarianceDecomposition {
  /** r = p_{t+1} − p_t, the log capital gain of each asset (the seeded assets pay no dividends). */
  returns: number[];
  /** Δp(·) of each step, in log points; they add up to the returns. */
  components: { supply: number[]; characteristics: number[]; wealth: number[]; coefficients: number[]; latent: number[] };
  /** Cov(Δp(·), r)/Var(r) across assets; they add up to one. */
  shares: { supply: number; characteristics: number; wealth: number; coefficients: number; latent: number };
}

/**
 * The variance decomposition of eq. (25), pdf pp. 26–27: prices g(s, x, A, β, ε) of eq. (22), pdf p. 24, at five
 * counterfactual steps from date t to t + 1, each solved by clearMarket from the previous step's prices, switching
 * in turn shares outstanding, characteristics, wealth, coefficients (β_0, β_k and β_K together) and latent demand.
 * Each share is Cov(Δp(·), r)/Var(r) across assets.
 *
 * Which lines of Table 3 (pdf p. 40) the seeded version keeps: shares outstanding, stock characteristics, assets
 * under management, coefficients on characteristics, and latent demand. It drops the dividend yield, since the
 * seeded assets pay no dividends and r is the capital gain, and it has one latent-demand line, since the universes
 * do not change: the extensive margin is zero and all of it is the intensive margin.
 * Both dates need the same assets, investors and universes.
 */
export function varianceDecomposition(before: DemandEconomy, after: DemandEconomy, options: Omit<ClearMarketOptions, 'start' | 'float'> = {}): VarianceDecomposition {
  requireEconomy(before, 'varianceDecomposition');
  requireEconomy(after, 'varianceDecomposition');
  const N = before.supply.length;
  if (after.supply.length !== N || after.investors.length !== before.investors.length
    || before.investors.some((inv, i) => inv.universe.some((flag, n) => flag !== after.investors[i].universe[n]))) {
    throw new RangeError('varianceDecomposition: both dates need the same assets, investors and universes');
  }
  const steps: DemandEconomy[] = [before];
  steps.push({ ...steps[0], supply: after.supply });
  steps.push({ ...steps[1], characteristics: after.characteristics });
  steps.push({ ...steps[2], investors: steps[2].investors.map((inv, i) => ({ ...inv, wealth: after.investors[i].wealth })) });
  steps.push({
    ...steps[3],
    investors: steps[3].investors.map((inv, i) => {
      const { beta0, beta, intercept } = after.investors[i];
      return { ...inv, beta0, beta, intercept };
    }),
  });
  steps.push({ ...steps[4], investors: steps[4].investors.map((inv, i) => ({ ...inv, latent: after.investors[i].latent })) });
  const prices: number[][] = [];
  for (const economy of steps) prices.push(clearMarket(economy, { ...options, start: prices.at(-1) }).prices);
  const delta = (k: number) => prices[k + 1].map((value, n) => value - prices[k][n]);
  const returns = prices[5].map((value, n) => value - prices[0][n]);
  const mean = (v: readonly number[]) => v.reduce((sum, value) => sum + value, 0) / v.length;
  const rBar = mean(returns);
  const cov = (v: readonly number[]) => {
    const vBar = mean(v);
    return v.reduce((sum, value, n) => sum + (value - vBar) * (returns[n] - rBar), 0) / v.length;
  };
  const variance = cov(returns);
  const [supply, characteristics, wealth, coefficients, latent] = [0, 1, 2, 3, 4].map(delta);
  return {
    returns,
    components: { supply, characteristics, wealth, coefficients, latent },
    shares: {
      supply: cov(supply) / variance, characteristics: cov(characteristics) / variance, wealth: cov(wealth) / variance,
      coefficients: cov(coefficients) / variance, latent: cov(latent) / variance,
    },
  };
}

