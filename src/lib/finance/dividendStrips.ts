/**
 * Dividend strips for Chapter 49: claims to a single month's dividend, the short-term asset that options price by
 * put–call parity, the Lucas benchmark, and Gormsen's two-factor model of the equity term structure.
 *
 * Sources. van Binsbergen, Brandt and Koijen (2012), "On the timing and pricing of dividends", American Economic
 * Review 102(4), 1596–1618; pages below are those of the working-paper pdf (NBER working paper 16455, October
 * 2010), whose printed page is the pdf page − 2. Gormsen (2021), "Time variation of the equity term structure",
 * Journal of Finance 76(4), 1959–1999; pages below are those of the published pdf, whose journal page is the pdf
 * page + 1958.
 *
 * Units. One period is one month and every maturity n is a number of months. Rates inside the models (r^f, μ_c,
 * μ_d, premia) are decimal log rates per month. Functions annualise yields, premia and the dividend yield of the
 * index by 12 on output, and say so where they do.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XIII table; the papers' symbols in brackets): P^{D,(n)}_t is the price of
 * the claim to the dividend D_{t+n} [Gormsen's P^n_t], P^{D,(1:n)}_t = Σ_{j≤n} P^{D,(j)}_t the short-term asset
 * [van Binsbergen et al.'s P_{t,T}], K a strike [X], ey^{(n)}_t an equity yield [e^n_t]. Gormsen's model keeps his
 * letters with a superscript D: z^D_t [z_t], x^D_t [x_t], x^D_d [x_d], A^D_n, B^{D,z}_n, B^{D,x}_n [A_n, B^z_n,
 * B^x_n], and bold row vectors σ_d, σ_z, σ_x and shock vector ε_{t+1}.
 */
import { matMul, transpose, type Matrix } from '../math/linalg';
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';
import { blackScholes, seededSmile, smileVolatility } from './optionBound';
import type { Valuation } from '../../components/plots/persistenceSample';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requireMaturity(n: number, min: number, name: string): void {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError(`${name}: maturities must be integers of at least ${min} months`);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ---------------------------------------------------------------------------------------------------------------
// The Lucas benchmark (van Binsbergen et al., eqs. 5–9, pdf pp. 8–9)
// ---------------------------------------------------------------------------------------------------------------

/** A Lucas economy with i.i.d. log consumption growth Δc_{t+1} ~ N(μ_c, σ_c²) and D_t = C_t; monthly units. */
export interface LucasParams {
  /** δ: subjective time-discount factor per month [their β]. */
  delta: number;
  /** γ: relative risk aversion. */
  gamma: number;
  /** μ_c: mean log consumption growth per month [their g]. */
  muC: number;
  /** σ_c: standard deviation of monthly log consumption growth [their σ]. */
  sigmaC: number;
}

/** About 2.4% a year of time discount, γ = 2, and consumption growth of 1.8% a year with 3.5% volatility. */
export const lucasDefaults: LucasParams = { delta: 0.998, gamma: 2, muC: 0.0015, sigmaC: 0.01 };

export interface LucasStrips {
  /** P^{D,(n)}_t / D_t for n = 1, …, maxN (entry n − 1). */
  strips: number[];
  /** P^{D,(1:k)}_t / D_t, the first k strips, eq. 9, for k = 1, …, maxN (entry k − 1). */
  shortTermAssets: number[];
  /** G = exp(log δ + (1 − γ)μ_c + ½(1 − γ)²σ_c²): each strip is worth G times the one before. */
  growthFactor: number;
  /** P_t / D_t = Σ_{n≥1} Gⁿ = G/(1 − G), finite only when G < 1; Infinity otherwise. */
  priceDividend: number;
  /** r^f = −log δ + γμ_c − ½γ²σ_c², log per month. */
  riskFreeRate: number;
  /** E_t[r^{D,(n)}_{t+1}] − r^f + ½Var_t(r^{D,(n)}_{t+1}) = γσ_c², log per month, the same at every maturity. */
  expectedExcessReturn: number;
}

/**
 * Strip prices in the Lucas economy, eq. 9 (pdf p. 9). With M_{t,t+n} = δⁿ(C_{t+n}/C_t)^{−γ} (eq. 8) and D = C,
 * P^{D,(n)}_t/D_t = E_t[δⁿ e^{(1−γ)(Δc_{t+1}+…+Δc_{t+n})}] = Gⁿ, so the short-term asset is Σ_{s≤k} G^s and the
 * index is the geometric sum G/(1 − G), finite only when G < 1.
 *
 * Why every strip earns the same premium: a strip that is n months from paying is worth Gⁿ D_t, so its one-month
 * return is P^{D,(n−1)}_{t+1}/P^{D,(n)}_t = G^{−1} D_{t+1}/D_t, and its log return is Δc_{t+1} − log G at every n.
 * All strips carry the same single shock, the shock to consumption, so the covariance with m_{t+1} = log δ −
 * γΔc_{t+1} is −γσ_c² at every maturity: E_t[r] − r^f + ½Var_t(r) = −Cov_t(r, m) = γσ_c². The i.i.d. growth leaves
 * no news about later dividends, so a distant claim is no riskier per month than a near one: the term structure of
 * expected strip returns is flat.
 */
export function lucasStrips(params: LucasParams, maxN: number): LucasStrips {
  const { delta, gamma, muC, sigmaC } = params;
  requireFinite([delta, gamma, muC, sigmaC], 'lucasStrips');
  if (delta <= 0 || sigmaC < 0) throw new RangeError('lucasStrips: delta must be positive and sigmaC >= 0');
  requireMaturity(maxN, 1, 'lucasStrips');
  const logG = Math.log(delta) + (1 - gamma) * muC + 0.5 * (1 - gamma) ** 2 * sigmaC ** 2;
  const strips = Array.from({ length: maxN }, (_, i) => Math.exp((i + 1) * logG));
  const shortTermAssets: number[] = [];
  strips.reduce((sum, p) => (shortTermAssets.push(sum + p), sum + p), 0);
  const G = Math.exp(logG);
  return {
    strips,
    shortTermAssets,
    growthFactor: G,
    priceDividend: G < 1 ? G / (1 - G) : Infinity,
    riskFreeRate: -Math.log(delta) + gamma * muC - 0.5 * gamma ** 2 * sigmaC ** 2,
    expectedExcessReturn: gamma * sigmaC ** 2,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The short-term asset from options and futures (van Binsbergen et al., eqs. 1–4 and 10–12, pdf pp. 7–11)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Put–call parity for an index that pays dividends, eq. 3 (pdf p. 7): P^{D,(1:T)}_t = put − call + S − K e^{−rT},
 * the price of the dividends paid in the next T months. Options settle on the ex-dividend index, so the parity gap
 * is exactly the present value of those dividends. r is the log rate per month and T a number of months.
 */
export function shortTermAsset(put: number, call: number, S: number, K: number, r: number, T: number): number {
  requireFinite([put, call, S, K, r, T], 'shortTermAsset');
  return put - call + S - K * Math.exp(-r * T);
}

/** Cost of carry, eq. 4 (pdf p. 7): P^{D,(1:T)}_t = S − e^{−rT} F for the index futures price F; monthly units. */
export function shortTermAssetFromFutures(S: number, F: number, r: number, T: number): number {
  requireFinite([S, F, r, T], 'shortTermAssetFromFutures');
  return S - Math.exp(-r * T) * F;
}

/** One maturity's put and call at strike K, with the log rate r per month to their expiry in T months. */
export interface ParityLeg {
  put: number;
  call: number;
  K: number;
  r: number;
  T: number;
}

/**
 * The dividend steepener, eq. 10 (pdf p. 10): the claim to the dividends paid after `near.T` and up to `far.T`,
 * P^{D,(T_1+1:T_2)}_t = P^{D,(1:T_2)}_t − P^{D,(1:T_1)}_t = put_2 − put_1 − call_2 + call_1 − (K_2e^{−r_2T_2} − K_1e^{−r_1T_1}).
 * The index S cancels, so the steepener needs no position in the index. The paper uses one strike for both legs.
 */
export function steepener(near: ParityLeg, far: ParityLeg): number {
  if (!(near.T < far.T)) throw new RangeError('steepener: the near leg must expire first');
  return shortTermAsset(far.put, far.call, 0, far.K, far.r, far.T) - shortTermAsset(near.put, near.call, 0, near.K, near.r, near.T);
}

export interface StripStrategyReturns {
  /** R_{1,t+1} of eq. 11: buy the T-month short-term asset at t, collect D_{t+1} and sell what is left at t + 1. */
  shortTermAsset: number[];
  /** R_{2,t+1} of eq. 12: buy the steepener on months T_1 + 1 to T_2 and sell it a month later; it pays nothing. */
  steepener: number[];
}

/**
 * The two monthly strategy returns of eqs. 11–12 (pdf p. 11), as net simple returns (the paper writes the gross
 * return 1 + R): 1 + R_{1,t+1} = (P^{D,(1:T−1)}_{t+1} + D_{t+1})/P^{D,(1:T)}_t and
 * 1 + R_{2,t+1} = P^{D,(T_1:T_2−1)}_{t+1}/P^{D,(T_1+1:T_2)}_t.
 * `prices[t][n − 1]` is P^{D,(n)}_t, the price at month t of the claim to D_{t+n}, and `dividends[t]` is D_t, paid at
 * month t. Returns run from t = 0 to the last month; entry t is the return from t to t + 1.
 */
export function stripStrategyReturns(
  prices: readonly (readonly number[])[],
  dividends: readonly number[],
  horizons: { T: number; T1: number; T2: number },
): StripStrategyReturns {
  const { T, T1, T2 } = horizons;
  requireMaturity(T, 1, 'stripStrategyReturns');
  requireMaturity(T1, 1, 'stripStrategyReturns');
  if (!(T2 > T1)) throw new RangeError('stripStrategyReturns: T2 must exceed T1');
  if (prices.length !== dividends.length || prices.some((row) => row.length < Math.max(T, T2))) {
    throw new RangeError('stripStrategyReturns: one row of at least max(T, T2) strip prices per dividend');
  }
  const sum = (row: readonly number[], from: number, to: number) => row.slice(from - 1, to).reduce((a, b) => a + b, 0);
  const out: StripStrategyReturns = { shortTermAsset: [], steepener: [] };
  for (let t = 0; t + 1 < prices.length; t++) {
    out.shortTermAsset.push((sum(prices[t + 1], 1, T - 1) + dividends[t + 1]) / sum(prices[t], 1, T) - 1);
    out.steepener.push(sum(prices[t + 1], T1, T2 - 1) / sum(prices[t], T1 + 1, T2) - 1);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// A seeded option chain with a planted dividend stream
// ---------------------------------------------------------------------------------------------------------------

export interface OptionChainSpec {
  /** Index level S. */
  S: number;
  /** Log risk-free rate per month, the same at every maturity. */
  r: number;
  /** Option expiries in months. */
  maturities: number[];
  /** Strikes as multiples of S. */
  moneyness: number[];
  /** Planted cash dividends: entry n − 1 is paid in month n; it must cover the longest maturity. */
  dividends: number[];
  /** At-the-money implied volatility, annualised, around which `seededSmile` draws the smile. */
  volatility: number;
  /** Standard deviation of the seeded quote noise added to every price, in index points; 0 for clean quotes. */
  noise: number;
}

/** A 2% dividend yield paid monthly and growing at 4% a year, on an index at 1000. */
const chainDefaults: OptionChainSpec = {
  S: 1000,
  r: 0.04 / 12,
  maturities: [12, 24],
  moneyness: Array.from({ length: 13 }, (_, i) => 0.7 + 0.05 * i),
  dividends: Array.from({ length: 24 }, (_, i) => (1000 * 0.02) / 12 * Math.exp((0.04 * (i + 1)) / 12)),
  volatility: 0.2,
  noise: 0,
};

export interface ChainSlice {
  /** Expiry in months. */
  T: number;
  strikes: number[];
  puts: number[];
  calls: number[];
  /** The planted P^{D,(1:T)}_t: the present value Σ_{n≤T} D_n e^{−rn} of the planted dividends. */
  plantedShortTermAsset: number;
}

export interface OptionChain {
  S: number;
  r: number;
  slices: ChainSlice[];
}

/**
 * Puts and calls on a dividend-paying index at several strikes and expiries. Pricing assumption: the escrowed-
 * dividend model. The dividends are known, so the index splits into their present value and a risky remainder
 * S − Σ_{n≤T} D_n e^{−rn}, and each option is `blackScholes` on that remainder, with the volatility of a
 * `seededSmile(seed, volatility)` at its log-moneyness. Put and call at one strike share a volatility, so put–call
 * parity holds exactly and recovers the planted present value. With `noise > 0`, each price gets an independent
 * N(0, noise²) error from `normalRng(seed + 1)`.
 */
export function seededOptionChain(seed: number, spec: Partial<OptionChainSpec> = {}): OptionChain {
  const { S, r, maturities, moneyness, dividends, volatility, noise } = { ...chainDefaults, ...spec };
  requireFinite([S, r, volatility, noise, ...moneyness, ...dividends], 'seededOptionChain');
  maturities.forEach((T) => requireMaturity(T, 1, 'seededOptionChain'));
  if (Math.max(...maturities) > dividends.length) throw new RangeError('seededOptionChain: dividends must cover the longest maturity');
  if (noise < 0) throw new RangeError('seededOptionChain: noise must be >= 0');
  const smile = seededSmile(seed, volatility);
  const draw = normalRng(seed + 1);
  const quote = (price: number) => (noise > 0 ? price + noise * draw() : price);
  const slices = maturities.map((T) => {
    const planted = dividends.slice(0, T).reduce((pv, D, i) => pv + D * Math.exp(-r * (i + 1)), 0);
    const exDividend = S - planted;
    const Rf = Math.exp(r * T);
    const strikes = moneyness.map((k) => k * S);
    const sigmas = strikes.map((K) => smileVolatility(Math.log(K / (exDividend * Rf)), smile));
    return {
      T,
      strikes,
      puts: strikes.map((K, i) => quote(blackScholes('put', exDividend, K, T / 12, Rf, sigmas[i]))),
      calls: strikes.map((K, i) => quote(blackScholes('call', exDividend, K, T / 12, Rf, sigmas[i]))),
      plantedShortTermAsset: planted,
    };
  });
  return { S, r, slices };
}

export interface ChainStrips {
  T: number;
  /** P^{D,(1:T)}_t from put–call parity (eq. 3) at each strike. */
  perStrike: number[];
  /** Their median, as van Binsbergen et al. take across matched quotes (pdf p. 10). */
  median: number;
}

/** The short-term asset of each expiry: eq. 3 at every strike, then the median across strikes (pdf p. 10). */
export function stripFromChain(chain: OptionChain): ChainStrips[] {
  return chain.slices.map(({ T, strikes, puts, calls }) => {
    const perStrike = strikes.map((K, i) => shortTermAsset(puts[i], calls[i], chain.S, K, chain.r, T));
    return { T, perStrike, median: median(perStrike) };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Gormsen's two-factor model (Gormsen 2021, Section VI, eqs. 11–28, pdf pp. 28–31)
// ---------------------------------------------------------------------------------------------------------------

type Row3 = [number, number, number];

/**
 * Gormsen's model, eqs. 11–14 (pdf p. 28), in monthly units:
 *   Δd_{t+1} = μ_d + z^D_t + σ_d ε_{t+1},                 z^D_{t+1} = φ^D_z z^D_t + σ_z ε_{t+1},
 *   x^D_{t+1} = (1 − φ^D_x) x̄^D + φ^D_x x^D_t + σ_x ε_{t+1},
 *   m_{t+1} = −r^f − ½((x^D_d)² + (x^D_t)²) − x^D_d σ_d ε_{t+1}/‖σ_d‖ + x^D_t σ_x ε_{t+1}/‖σ_x‖,
 * with ε_{t+1} three independent N(0, 1) shocks, σ_d, σ_z, σ_x row vectors with σ_d σ_x' = 0, x^D_d the price of
 * dividend risk and x^D_t the price of discount-rate risk.
 */
export interface GormsenParams {
  /** μ_d: mean log dividend growth per month [μ_g; Table X, Panel A, writes g × 100 = 0.27]. */
  muD: number;
  /** φ^D_z: monthly persistence of expected dividend growth z^D_t [ϕ_z]. */
  phiZ: number;
  /** φ^D_x: monthly persistence of the price of discount-rate risk x^D_t [ϕ_x]. */
  phiX: number;
  /** x̄^D: long-run mean of x^D_t [x̄]. */
  xBar: number;
  /** x^D_d: price of dividend risk [x_d]. */
  xD: number;
  /** r^f: constant log risk-free rate per month. */
  rf: number;
  /** σ_d: loadings of dividend growth on the three shocks, eq. 28 (pdf p. 30). */
  sigmaD: Row3;
  /** σ_z: loadings of z^D_{t+1} on the three shocks. */
  sigmaZ: Row3;
  /** σ_x: loadings of x^D_{t+1} on the three shocks. */
  sigmaX: Row3;
}

/**
 * Table X, Panel A (pdf p. 31): x̄ = 0.04, ϕ_z = 0.94, ϕ_x = 0.85, g = 0.27/100, σ_{z,1} = −0.18/100, σ_{z,2} =
 * 0.22/100, σ_{x,2} = −2.99/100, σ_{x,3} = 12.55/100 (the panel prints the growth rate and the volatilities times
 * 100). Fixed values on pdf p. 31: σ_{d,1} = 10% a year, so 0.10/√12 a month; x_d = 0.1, so the one-month claim
 * earns x_d σ_{d,1} ≈ 3.5% a year (footnote 23); r^f = 4.5% a year. The third fixed value, a long-run futures
 * return on the market of 3% a year, restricts the estimation and is no parameter: `gormsenStrips` returns the
 * model's own value as `longRunPremium` to check it (2.8% a year at these defaults).
 * Rounding: the estimation imposes a positive dividend-risk premium at every maturity (pdf p. 31), which needs
 * σ_{d,1} + B^{D,z}_∞σ_{z,1} ≥ 0, that is σ_{z,1} ≥ −(1 − ϕ_z)σ_{d,1} = −0.173/100. The printed −0.18 is past that bound,
 * so with these defaults the dividend-risk premium turns slightly negative from n = 54 months, to −0.14% a year at
 * the long end. We keep the printed values; the constraint was binding in the estimate.
 */
export const gormsenDefaults: GormsenParams = {
  muD: 0.0027,
  phiZ: 0.94,
  phiX: 0.85,
  xBar: 0.04,
  xD: 0.1,
  rf: 0.045 / 12,
  sigmaD: [0.1 / Math.sqrt(12), 0, 0],
  sigmaZ: [-0.0018, 0.0022, 0],
  sigmaX: [0, -0.0299, 0.1255],
};

export interface GormsenModel extends GormsenParams {
  /** Gram matrix of the rows σ_d, σ_z, σ_x: entry (i, j) is the inner product of rows i and j. */
  gram: Matrix;
}

/** Gormsen's model with the defaults of Table X and pdf p. 31, after checking the conditions of pdf p. 28. */
export function gormsenModel(params: Partial<GormsenParams> = {}): GormsenModel {
  const p: GormsenParams = { ...gormsenDefaults, ...params };
  const rows = [p.sigmaD, p.sigmaZ, p.sigmaX];
  requireFinite([p.muD, p.phiZ, p.phiX, p.xBar, p.xD, p.rf, ...rows.flat()], 'gormsenModel');
  if (rows.some((row) => row.length !== 3)) throw new RangeError('gormsenModel: sigmaD, sigmaZ and sigmaX need 3 entries');
  const gram = matMul(rows, transpose(rows));
  if (gram[0][0] <= 0) throw new RangeError('gormsenModel: sigmaD must not be zero');
  if (Math.abs(gram[0][2]) > 1e-14) throw new RangeError('gormsenModel: the model assumes sigmaD sigmaX\' = 0');
  if (!(p.phiZ > 0 && p.phiZ < 1)) throw new RangeError('gormsenModel: phiZ must lie in (0, 1)');
  if (!(p.phiX > 0 && p.phiX < 1 - Math.sqrt(gram[2][2]))) throw new RangeError('gormsenModel: phiX must lie in (0, 1 − ‖sigmaX‖)');
  return { ...p, sigmaD: [...p.sigmaD], sigmaZ: [...p.sigmaZ], sigmaX: [...p.sigmaX], gram };
}

/**
 * The widget's model selector. 'two-factor' is Gormsen's model, the "This paper" row of Table I (pdf p. 4):
 * downward average slope, countercyclical term premium, procyclical yield spread.
 * 'dividend-risk' sets the price of discount-rate risk to zero (x̄^D = 0 and σ_x = 0, so x^D_t ≡ 0). The premium
 * is x^D_d σ^{D,(n)}σ_d'/‖σ_d‖ alone: it falls with maturity, because shocks to dividends partly revert, as in the
 * Lettau and Wachter (2007) row, but it never moves, so the term premium has no cycle at all, where Lettau and
 * Wachter's, with a price of dividend risk that moves, is procyclical.
 * 'discount-rate-risk' sets x^D_d = 0. Only discount-rate risk is priced, so the premium rises with maturity and
 * with x^D_t, as in the habit and long-run-risk rows: upward on average and countercyclical.
 */
export type GormsenVariant = 'two-factor' | 'dividend-risk' | 'discount-rate-risk';

export function gormsenVariant(model: GormsenModel, variant: GormsenVariant): GormsenModel {
  if (variant === 'dividend-risk') return gormsenModel({ ...model, xBar: 0, sigmaX: [0, 0, 0] });
  if (variant === 'discount-rate-risk') return gormsenModel({ ...model, xD: 0 });
  return gormsenModel(model);
}

export interface GormsenLoadings {
  /** A^D_n for n = 0, …, maxN, with A^D_0 = 0. */
  A: number[];
  /** B^{D,z}_n for n = 0, …, maxN, with B^{D,z}_0 = 0. */
  Bz: number[];
  /** B^{D,x}_n for n = 0, …, maxN, with B^{D,x}_0 = 0. */
  Bx: number[];
  /** x^D_d σ^{D,(n)}σ_d'/‖σ_d‖ for n = 1, …, maxN (entry 0 is NaN): the dividend-risk premium of eq. 25, per month. */
  dividendPremium: number[];
  /** −σ^{D,(n)}σ_x'/‖σ_x‖ for n = 1, …, maxN (entry 0 is NaN): the discount-rate-risk premium is x^D_t times this. */
  discountRateExposure: number[];
  /** ½‖σ^{D,(n)}‖² for n = 1, …, maxN (entry 0 is NaN): half the conditional variance of the n-month strip's log return. */
  halfVariance: number[];
}

/** σ^{D,(n)} = σ_d + B^{D,z}_{n−1}σ_z + B^{D,x}_{n−1}σ_x, Gormsen's V^{n−1}, through the Gram matrix: its inner
 * products with σ_d and σ_x (unit-normalised) and its squared norm. */
function exposures(model: GormsenModel, Bz: number, Bx: number): { d: number; x: number; norm2: number } {
  const w = [1, Bz, Bx];
  const G = model.gram;
  const inner = (j: number) => w[0] * G[0][j] + w[1] * G[1][j] + w[2] * G[2][j];
  const normX = Math.sqrt(G[2][2]);
  return {
    d: inner(0) / Math.sqrt(G[0][0]),
    x: normX > 0 ? inner(2) / normX : 0,
    norm2: w[0] * inner(0) + w[1] * inner(1) + w[2] * inner(2),
  };
}

/**
 * Eqs. 20–22 (pdf p. 29), from A^D_0 = B^{D,z}_0 = B^{D,x}_0 = 0, with V = σ^{D,(n)} the loading of the n-month strip's
 * one-month log return on ε_{t+1}:
 *   A^D_n = A^D_{n−1} − r^f + μ_d − x^D_d Vσ_d'/‖σ_d‖ + B^{D,x}_{n−1}(1 − φ^D_x)x̄^D + ½VV',
 *   B^{D,x}_n = B^{D,x}_{n−1}φ^D_x + Vσ_x'/‖σ_x‖,        B^{D,z}_n = 1 + φ^D_z B^{D,z}_{n−1} = (1 − (φ^D_z)ⁿ)/(1 − φ^D_z).
 * Matching coefficients needs σ_d σ_x' = 0, which `gormsenModel` checks. Monthly units.
 */
export function gormsenLoadings(model: GormsenModel, maxN: number): GormsenLoadings {
  if (!Number.isSafeInteger(maxN) || maxN < 0) throw new RangeError('gormsenLoadings: maxN must be an integer >= 0');
  const out: GormsenLoadings = { A: [0], Bz: [0], Bx: [0], dividendPremium: [NaN], discountRateExposure: [NaN], halfVariance: [NaN] };
  for (let n = 1; n <= maxN; n++) {
    const V = exposures(model, out.Bz[n - 1], out.Bx[n - 1]);
    out.dividendPremium.push(model.xD * V.d);
    out.discountRateExposure.push(-V.x);
    out.halfVariance.push(0.5 * V.norm2);
    out.A.push(out.A[n - 1] - model.rf + model.muD - model.xD * V.d + out.Bx[n - 1] * (1 - model.phiX) * model.xBar + 0.5 * V.norm2);
    out.Bx.push(out.Bx[n - 1] * model.phiX + V.x);
    out.Bz.push(1 + model.phiZ * out.Bz[n - 1]);
  }
  return out;
}

/**
 * The explicit part of the index sum, 100 years. Beyond it the loadings have converged, so A^D_n grows by the same
 * ΔA^D_∞ each month and the remaining strips form a geometric series that `indexTail` sums in closed form.
 * B^{D,z}_n reaches its limit like (φ^D_z)ⁿ and B^{D,x}_n like max(φ^D_z, φ^D_x + ‖σ_x‖)ⁿ, as eq. 21 feeds B^{D,x}_{n−1}
 * back through V σ_x'/‖σ_x‖ = B^{D,z}_{n−1}σ_zσ_x'/‖σ_x‖ + B^{D,x}_{n−1}‖σ_x‖. At the defaults that rate is 0.979, so
 * the gap left at 1200 months is about 1e-11, and the tests check the index against a plain sum over 40,000 months.
 */
export const INDEX_TRUNCATION = 1200;

interface IndexTail {
  /** ΔA^D_∞ = lim (A^D_n − A^D_{n−1}): the log price of a far strip changes by this much per month of maturity. */
  growth: number;
  /** Limits of B^{D,z}_n and B^{D,x}_n. */
  Bz: number;
  Bx: number;
  /** Long-run strip premium x^D_d V∞σ_d'/‖σ_d‖ − x̄^D V∞σ_x'/‖σ_x‖ at x^D_t = x̄^D, per month. */
  premium: number;
}

function indexTail(model: GormsenModel): IndexTail {
  const Bz = 1 / (1 - model.phiZ);
  const base = exposures(model, Bz, 0);
  const unit = exposures(model, 0, 1);
  const Bx = base.x / (1 - model.phiX - (unit.x - exposures(model, 0, 0).x));
  const V = exposures(model, Bz, Bx);
  return {
    growth: -model.rf + model.muD - model.xD * V.d + Bx * (1 - model.phiX) * model.xBar + 0.5 * V.norm2,
    Bz,
    Bx,
    premium: model.xD * V.d - model.xBar * V.x,
  };
}

/** P_t/D_t = Σ_{n≥1} e^{A^D_n + B^{D,z}_n z + B^{D,x}_n x}: explicit to INDEX_TRUNCATION, then the geometric tail. */
function indexPriceDividend(loadings: GormsenLoadings, tail: IndexTail, z: number, x: number): number {
  let sum = 0;
  for (let n = 1; n <= INDEX_TRUNCATION; n++) sum += Math.exp(loadings.A[n] + loadings.Bz[n] * z + loadings.Bx[n] * x);
  const last = Math.exp(loadings.A[INDEX_TRUNCATION] + tail.Bz * z + tail.Bx * x);
  return sum + (last * Math.exp(tail.growth)) / (1 - Math.exp(tail.growth));
}

export interface GormsenState {
  /** z^D_t, expected dividend growth less μ_d, per month. */
  z: number;
  /** x^D_t, the price of discount-rate risk. */
  x: number;
}

export interface GormsenStrips {
  maturities: number[];
  /** P^{D,(n)}_t / D_t = e^{A^D_n + B^{D,z}_n z^D_t + B^{D,x}_n x^D_t}, eq. 18. */
  priceDividend: number[];
  /** λ^{D,(n)}_d [λ_d] of eq. 25, x^D_d σ^{D,(n)}σ_d'/‖σ_d‖, annualised (× 12). */
  dividendPremium: number[];
  /** λ^{D,(n)}_{x,t} [λ_{x,t}] of eq. 25, −x^D_t σ^{D,(n)}σ_x'/‖σ_x‖, annualised (× 12). */
  discountRatePremium: number[];
  /** Their sum, E_t[r^{D,(n)}_{t+1}] − r^f + ½Var_t(r^{D,(n)}_{t+1}) of eqs. 23–24, annualised (× 12). */
  expectedExcessReturn: number[];
  /** ey^{(n)}_t = −(A^D_n + B^{D,z}_n z^D_t + B^{D,x}_n x^D_t)/n − r^f, eq. 27 without its error, annualised (× 12). */
  equityYield: number[];
  /** P_t/D_t of the index, the sum of all strips, over the month's dividend. */
  indexPriceDividend: number;
  /** The index's log dividend yield on a year's dividends, d_t − p_t = log(12 D_t/P_t), as in shiller-monthly. */
  indexDividendPrice: number;
  /** ΔA^D_∞, the change of a far strip's log price per month of maturity; the index is finite only when it is < 0. */
  tailGrowth: number;
  /** The premium of a far strip at x^D_t = x̄^D, annualised (× 12): Gormsen restricts the market's to 3% a year. */
  longRunPremium: number;
}

/**
 * Strip prices, premia and equity yields at one state (eqs. 18, 24–25 and 27, pdf pp. 29–30), and the index as the
 * sum of all strips. The index sum runs explicitly to INDEX_TRUNCATION = 1200 months and adds the rest as a
 * geometric series with the limiting growth ΔA^D_∞. At the defaults ΔA^D_∞ ≈ −0.0009 a month, so strips beyond 100
 * years hold about a third of the index and a plain truncation would miss them. Throws when ΔA^D_∞ ≥ 0, where the
 * index is infinite.
 *
 * The two equity yields agree by construction. Eq. 3 defines ey^{(n)}_t = (d_t − f^{(n)}_t)/n with the log futures
 * price f^{(n)}_t = p^{D,(n)}_t + n r^f, which with eq. 18 is eq. 27. Eq. 4 writes the same yield as the average
 * monthly futures log return over the strip's life less the average dividend growth; the futures returns telescope
 * to d_{t+n} − f^{(n)}_t and the growth to d_{t+n} − d_t, so eq. 4 equals eq. 3 along every path. The tests check
 * it on a simulated path.
 */
export function gormsenStrips(model: GormsenModel, state: GormsenState, maturities: readonly number[]): GormsenStrips {
  requireFinite([state.z, state.x], 'gormsenStrips');
  maturities.forEach((n) => requireMaturity(n, 1, 'gormsenStrips'));
  const tail = indexTail(model);
  if (!(tail.growth < 0)) throw new RangeError('gormsenStrips: far strips do not shrink with maturity, so the index is infinite');
  const L = gormsenLoadings(model, Math.max(INDEX_TRUNCATION, ...maturities));
  const logPD = (n: number) => L.A[n] + L.Bz[n] * state.z + L.Bx[n] * state.x;
  const dividendPremium = maturities.map((n) => 12 * L.dividendPremium[n]);
  const discountRatePremium = maturities.map((n) => 12 * state.x * L.discountRateExposure[n]);
  const index = indexPriceDividend(L, tail, state.z, state.x);
  return {
    maturities: [...maturities],
    priceDividend: maturities.map((n) => Math.exp(logPD(n))),
    dividendPremium,
    discountRatePremium,
    expectedExcessReturn: dividendPremium.map((d, i) => d + discountRatePremium[i]),
    equityYield: maturities.map((n) => 12 * (-logPD(n) / n - model.rf)),
    indexPriceDividend: index,
    indexDividendPrice: Math.log(12 / index),
    tailGrowth: tail.growth,
    longRunPremium: 12 * tail.premium,
  };
}

/** m_{t+1} of eq. 13 (pdf p. 28) at price of discount-rate risk x^D_t = x and shock vector ε_{t+1} = eps. */
export function gormsenLogSdf(model: GormsenModel, x: number, eps: readonly number[]): number {
  const unit = (row: Row3, norm2: number) => (norm2 > 0 ? row.reduce((s, v, i) => s + v * eps[i], 0) / Math.sqrt(norm2) : 0);
  return -model.rf - 0.5 * (model.xD ** 2 + x ** 2) - model.xD * unit(model.sigmaD, model.gram[0][0]) + x * unit(model.sigmaX, model.gram[2][2]);
}

export interface GormsenPath {
  /** The strip maturities, in months, of the per-maturity arrays below. */
  maturities: number[];
  /** z^D_t and x^D_t for t = 0, …, months. */
  z: number[];
  x: number[];
  /** Log dividend d_t for t = 0, …, months, with d_0 = 0. */
  d: number[];
  /** Index d_t − p_t = log(12 D_t/P_t) for t = 0, …, months. */
  dp: number[];
  /** log(P^{D,(n)}_t / D_t) for each maturity, t = 0, …, months. */
  logPriceDividend: number[][];
  /** ey^{(n)}_t, annualised, for each maturity, t = 0, …, months. */
  equityYield: number[][];
  /** R^{D,(n)}_{t→t+12} − R^f_{t→t+12} for each maturity of at least 12 months, t = 0, …, months − 12; NaN rows below 12. */
  stripExcess: number[][];
  /** R_{t→t+12} − R^f_{t→t+12} of the index, dividends reinvested monthly, t = 0, …, months − 12. */
  marketExcess: number[];
}

/**
 * A seeded path of Gormsen's model. (z^D_0, x^D_0) is drawn from the stationary distribution of eq. 26, then each month
 * draws ε_{t+1} from `normalRng(seed)`. One-year returns are simple returns over months t to t + 12, in excess of
 * the one-year riskless return e^{12r^f} − 1, as Gormsen's Table X measures them (pdf p. 31). A strip of maturity n
 * bought at t is the (n − 12)-month strip at t + 12, so its return is P^{D,(n−12)}_{t+12}/P^{D,(n)}_t − 1. These are
 * claims to one month's dividend; the paper's data are claims to a year's.
 */
export function simulateGormsen(seed: number, model: GormsenModel, months: number, maturities: readonly number[] = [12, 24, 48, 60]): GormsenPath {
  requireMaturity(months, 13, 'simulateGormsen');
  maturities.forEach((n) => requireMaturity(n, 1, 'simulateGormsen'));
  const tail = indexTail(model);
  if (!(tail.growth < 0)) throw new RangeError('simulateGormsen: the index is infinite at these parameters');
  const L = gormsenLoadings(model, Math.max(INDEX_TRUNCATION, ...maturities));
  const draw = normalRng(seed);
  const G = model.gram;
  const varZ = G[1][1] / (1 - model.phiZ ** 2);
  const varX = G[2][2] / (1 - model.phiX ** 2);
  const cov = G[1][2] / (1 - model.phiZ * model.phiX);
  const sdZ = Math.sqrt(varZ);
  const e1 = draw();
  const e2 = draw();
  const path: GormsenPath = {
    maturities: [...maturities], z: [sdZ * e1], x: [], d: [0], dp: [], logPriceDividend: maturities.map(() => []),
    equityYield: maturities.map(() => []), stripExcess: maturities.map(() => []), marketExcess: [],
  };
  path.x.push(model.xBar + (sdZ > 0 ? (cov / sdZ) * e1 : 0) + Math.sqrt(Math.max(varX - (sdZ > 0 ? cov ** 2 / varZ : 0), 0)) * e2);
  const indexPD: number[] = [];
  const dot = (row: Row3, e: number[]) => row[0] * e[0] + row[1] * e[1] + row[2] * e[2];
  for (let t = 0; ; t++) {
    const z = path.z[t];
    const x = path.x[t];
    indexPD.push(indexPriceDividend(L, tail, z, x));
    path.dp.push(Math.log(12 / indexPD[t]));
    maturities.forEach((n, k) => {
      const logPD = L.A[n] + L.Bz[n] * z + L.Bx[n] * x;
      path.logPriceDividend[k].push(logPD);
      path.equityYield[k].push(12 * (-logPD / n - model.rf));
    });
    if (t === months) break;
    const e = [draw(), draw(), draw()];
    path.d.push(path.d[t] + model.muD + z + dot(model.sigmaD, e));
    path.z.push(model.phiZ * z + dot(model.sigmaZ, e));
    path.x.push((1 - model.phiX) * model.xBar + model.phiX * x + dot(model.sigmaX, e));
  }
  const riskFree = Math.exp(12 * model.rf) - 1;
  for (let t = 0; t + 12 <= months; t++) {
    let gross = 1;
    for (let s = t; s < t + 12; s++) gross *= ((indexPD[s + 1] + 1) * Math.exp(path.d[s + 1] - path.d[s])) / indexPD[s];
    path.marketExcess.push(gross - 1 - riskFree);
    maturities.forEach((n, k) => {
      if (n < 12) {
        path.stripExcess[k].push(NaN);
        return;
      }
      const later = n === 12 ? 0 : L.A[n - 12] + L.Bz[n - 12] * path.z[t + 12] + L.Bx[n - 12] * path.x[t + 12];
      path.stripExcess[k].push(Math.exp(later + path.d[t + 12] - path.d[t] - path.logPriceDividend[k][t]) - 1 - riskFree);
    });
  }
  return path;
}

function returnsAt(path: GormsenPath, n: number | 'market'): number[] {
  if (n === 'market') return path.marketExcess;
  const k = path.maturities.indexOf(n);
  if (k < 0 || n < 12) throw new RangeError(`The path has no one-year returns at maturity ${n}`);
  return path.stripExcess[k];
}

function yieldsAt(path: GormsenPath, n: number): number[] {
  const k = path.maturities.indexOf(n);
  if (k < 0) throw new RangeError(`The path has no equity yields at maturity ${n}`);
  return path.equityYield[k];
}

export interface TermPremiumRegression {
  /** a and b_{ΔR} in R^{D,(n)}_{t→t+12} − R^{D,(m)}_{t→t+12} = a + b_{ΔR} dp_t + ε_{t+12}, eq. 2 [β^{n,m}_0, β^{n,m}_1]. */
  intercept: number;
  slope: number;
  /** Newey–West standard error of the slope with 12 lags, for the overlapping one-year returns. */
  slopeStandardError: number;
  /** Average realised term premium over the sample, per year. */
  mean: number;
  /** Averages in good times and bad times, bad times being months with d_t − p_t in its top quintile (Figure 1). */
  goodTimes: number;
  badTimes: number;
}

/**
 * Eq. 2 (pdf p. 6) on a simulated path: the one-year return of the n-month strip (or the market, n = 'market') less
 * that of the m-month strip, regressed on the index's d_t − p_t, on overlapping monthly observations as Gormsen's
 * rolling regressions. A positive slope means a countercyclical term premium.
 */
export function termPremiumRegression(path: GormsenPath, n: number | 'market', m: number): TermPremiumRegression {
  const long = returnsAt(path, n);
  const short = returnsAt(path, m);
  const spread = long.map((r, t) => r - short[t]);
  const dp = path.dp.slice(0, spread.length);
  const fit = ols(spread, [dp], { errors: 'newey-west', lags: 12 });
  const cutoff = [...dp].sort((a, b) => a - b)[Math.floor(0.8 * dp.length)];
  const bad = spread.filter((_, t) => dp[t] >= cutoff);
  const good = spread.filter((_, t) => dp[t] < cutoff);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return {
    intercept: fit.coefficients[0],
    slope: fit.coefficients[1],
    slopeStandardError: fit.standardErrors[1],
    mean: mean(spread),
    goodTimes: mean(good),
    badTimes: mean(bad),
  };
}

export interface YieldSpreadRegression {
  /**
   * b_{ys}, the slope of ys^{(n,m)}_t = ey^{(n)}_t − ey^{(m)}_t on dp_t, eq. 8 (pdf p. 7) [φ^{n,m}_1]; negative means
   * procyclical.
   */
  cyclicality: number;
  /**
   * b_{Δey}, the slope of ey^{(n−m)}_{t+m} − ey^{(n)}_t on ys^{(n,m)}_t m/(n − m), Table II's regression (pdf p. 8),
   * which equals the yield share of the variance decomposition, eqs. 6–7 [γ^{n,m}_1]; 1 under the expectations
   * hypothesis.
   */
  yieldShare: number;
}

/** Gormsen's two yield-spread regressions on a simulated path, for maturities n > m months; yields are annualised. */
export function yieldSpreadRegression(path: GormsenPath, n: number, m: number): YieldSpreadRegression {
  if (!(n > m)) throw new RangeError('yieldSpreadRegression: n must exceed m');
  const long = yieldsAt(path, n);
  const short = yieldsAt(path, m);
  const later = yieldsAt(path, n - m);
  const spread = long.map((y, t) => y - short[t]);
  const T = spread.length - m;
  const change = Array.from({ length: T }, (_, t) => later[t + m] - long[t]);
  return {
    cyclicality: ols(spread, [path.dp]).coefficients[1],
    yieldShare: ols(change, [spread.slice(0, T).map((s) => (s * m) / (n - m))]).coefficients[1],
  };
}

export interface ShillerCycle {
  /** A grid of x^D_t from x̄^D − 3 to x̄^D + 3 stationary standard deviations, with z^D_t = 0. */
  x: number[];
  /** The model's index d_t − p_t = log(12 D_t/P_t) at each x. */
  dp: number[];
  /** Percent of shiller-monthly months (0–100) whose d_t − p_t, less its sample mean, is at or below the model's
   * d_t − p_t less its value at x̄^D. */
  percentile: number[];
}

/**
 * Maps the model's price of discount-rate risk to the place of its index d_t − p_t in Shiller's monthly history, for
 * the chapter's cycle slider. Bad times are high x^D_t, a high dividend yield and a high percentile.
 * Limit: the slider places the cycle, not the level. At the defaults the model's index yields 1.1% at x̄^D, below
 * almost every month since 1881 (3.8% at the mean d_t − p_t), so levels would put the whole grid of ±3 standard
 * deviations in Shiller's bottom 4%. The function therefore ranks deviations: the model's d_t − p_t less its value at
 * (z^D_t, x^D_t) = (0, x̄^D) against Shiller's d_t − p_t less its sample mean. shiller-monthly's dividend is the year's
 * dividend, so the model's dividend yield is taken on 12 months of the current dividend.
 */
export function shillerCycle(valuation: Valuation, model: GormsenModel, points = 61): ShillerCycle {
  if (!Number.isSafeInteger(points) || points < 2) throw new RangeError('shillerCycle: points must be an integer >= 2');
  const centre = valuation.dp.reduce((a, b) => a + b, 0) / valuation.dp.length;
  const history = valuation.dp.map((v) => v - centre).sort((a, b) => a - b);
  const sd = Math.sqrt(model.gram[2][2] / (1 - model.phiX ** 2));
  const x = Array.from({ length: points }, (_, i) => model.xBar + sd * (-3 + (6 * i) / (points - 1)));
  const dp = x.map((xi) => gormsenStrips(model, { z: 0, x: xi }, [1]).indexDividendPrice);
  const modelCentre = gormsenStrips(model, { z: 0, x: model.xBar }, [1]).indexDividendPrice;
  const rank = (v: number) => {
    let lo = 0;
    let hi = history.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (history[mid] <= v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return { x, dp, percentile: dp.map((v) => (100 * rank(v - modelCentre)) / history.length) };
}
