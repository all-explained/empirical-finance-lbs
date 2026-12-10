/**
 * Gaussian affine term structure models for Part XII: the bond pricing recursions for A_n and B_n, model and
 * risk-neutral yields, the model term premium tp^(n)_t, expected excess returns, a seeded simulation, the state
 * implied by yields, and one- and two-factor models set by readable parameters.
 *
 * Source: Adrian, Crump and Moench (2013), "Pricing the term structure with linear regressions", Journal of
 * Financial Economics 110(1), 110–138. Pages below are those of the working-paper pdf (New York Fed Staff Report
 * 340, revised April 2013), whose printed page is the pdf page − 2.
 *
 * Units: one period is one month. Rates inside the model (the short rate, A_n, B_n, expected excess returns) are
 * decimal log rates per month. Functions that return yields annualise them by 12.
 *
 * The model, in the symbols of docs/STYLE_GUIDE.md §3 (the paper's in brackets):
 *   state         x_{t+1} = μ_x + Φ x_t + v_{t+1},  v_{t+1} ~ N(0, Σ_v)        [X_t, µ, Φ, Σ; eqs. 1–2, pdf p. 6]
 *   short rate    y^(1)_t = −A_1 − B_1'x_t                                      [r_t = δ_0 + δ_1'X_t; pdf p. 11]
 *   log SDF       m_{t+1} = −y^(1)_t − ½ (Λ_0 + Λ_1x_t)'Σ_v^{-1}(Λ_0 + Λ_1x_t) − (Λ_0 + Λ_1x_t)'Σ_v^{-1}v_{t+1}
 *                                                    [eqs. 4–5 with λ_t = Σ^{-1/2}(λ_0 + λ_1X_t), pdf p. 7]
 *   log price     p^(n)_t = A_n + B_n'x_t                                        [eq. 21, pdf p. 11]
 * Λ_0 and Λ_1 enter the recursions only through the risk-adjusted dynamics μ_x − Λ_0 and Φ − Λ_1. They are prices
 * per unit of v; the paper's λ_t, a price per unit of standard shock, is not named here because §3 keeps λ for
 * factor risk premia.
 *
 * The curriculum's form (Chapter 43's Key math) is the same model. It writes the shock as Σ_v^{1/2} ε_{t+1} (its Σ),
 * with ε_{t+1} ~ N(0, I) and Σ_v^{1/2} any invertible K × K matrix with Σ_v^{1/2}Σ_v^{1/2}' = Σ_v, such as the
 * Cholesky factor; the SDF as exp(−y^(1)_t − ½ λ_t'λ_t − λ_t'ε_{t+1}) with its prices per unit of ε,
 * λ_t = λ_0 + λ_1 x_t (the curriculum's letters, quoted as the paper's are); and the recursions with
 * μ_x − Σ_v^{1/2}λ_0, Φ − Σ_v^{1/2}λ_1 and ½B_n'Σ_v^{1/2}Σ_v^{1/2}'B_n. Set v_{t+1} = Σ_v^{1/2}ε_{t+1} and let
 * Λ_0 = Σ_v^{1/2}λ_0 and Λ_1 = Σ_v^{1/2}λ_1, so Λ_0 + Λ_1x_t = Σ_v^{1/2}λ_t. Then
 *   (i)  the recursions agree term by term, since Σ_v^{1/2}Σ_v^{1/2}' = Σ_v;
 *   (ii) the SDFs agree, since Σ_v^{-1} = (Σ_v^{1/2}')^{-1}(Σ_v^{1/2})^{-1} gives
 *        (Λ_0 + Λ_1x_t)'Σ_v^{-1}v_{t+1} = λ_t'Σ_v^{1/2}'Σ_v^{-1}Σ_v^{1/2}ε_{t+1} = λ_t'ε_{t+1}, and likewise
 *        (Λ_0 + Λ_1x_t)'Σ_v^{-1}(Λ_0 + Λ_1x_t) = λ_t'λ_t.
 * So the paper's prices of risk are the curriculum's premultiplied by the root Σ_v^{1/2} of the shock covariance;
 * the symmetric root of eq. 5 is one choice. `modelFromShockPrices` does the mapping.
 */
import { identity, matMul, solve, symmetricEigen, type Matrix } from '../math/linalg';
import { normalRng } from '../math/rng';

/** A Gaussian affine model in Adrian, Crump and Moench's form, with K state variables; monthly units. */
export interface AffineModel {
  /** μ_x: intercept of the state's VAR, a K-vector. */
  mu: number[];
  /** Φ: K × K VAR matrix of the state, the VAR matrix A of Chapter 5. */
  Phi: Matrix;
  /** Σ_v: K × K covariance matrix of the state shocks v_{t+1}. */
  Sigma: Matrix;
  /** −A_1: the short rate when the state is 0, decimal per month (the paper's δ_0). */
  shortRateIntercept: number;
  /** −B_1: loadings of the short rate on the state, a K-vector (the paper's δ_1). */
  shortRateLoadings: number[];
  /** Λ_0: constant of the prices of risk, a K-vector. */
  Lambda0: number[];
  /** Λ_1: K × K slope of the prices of risk on the state. */
  Lambda1: Matrix;
  /**
   * σ²_pe: variance of the return pricing error pe^(n)_{t+1}, the part of every bond's one-month excess return
   * that is orthogonal to the state shocks, i.i.d. across maturities and months (the paper's σ², pdf pp. 8 and 12).
   * Its ½σ²_pe enters A_n from n = 2 on, in eq. 25. Default 0, the standard affine model.
   */
  pricingErrorVariance?: number;
}

export interface AffineLoadings {
  /** A_n for n = 0, …, maxN, with A_0 = 0. */
  A: number[];
  /** B_n (K-vectors) for n = 0, …, maxN, with B_0 = 0. */
  B: number[][];
  /** A^RF_n: the same recursion with Λ_0 = 0 and Λ_1 = 0. */
  ARF: number[];
  /** B^RF_n: the same recursion with Λ_0 = 0 and Λ_1 = 0. */
  BRF: number[][];
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

function matVec(M: readonly (readonly number[])[], v: readonly number[]): number[] {
  return M.map((row) => dot(row, v));
}

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function checkModel(model: AffineModel): number {
  const K = model.mu.length;
  const square = (M: Matrix) => M.length === K && M.every((row) => row.length === K);
  if (K === 0 || !square(model.Phi) || !square(model.Sigma) || !square(model.Lambda1)
    || model.shortRateLoadings.length !== K || model.Lambda0.length !== K) {
    throw new RangeError('AffineModel: mu, shortRateLoadings and Lambda0 need K entries; Phi, Sigma and Lambda1 K × K');
  }
  requireFinite([
    ...model.mu, ...model.Phi.flat(), ...model.Sigma.flat(), model.shortRateIntercept, ...model.shortRateLoadings,
    ...model.Lambda0, ...model.Lambda1.flat(), model.pricingErrorVariance ?? 0,
  ], 'AffineModel');
  if ((model.pricingErrorVariance ?? 0) < 0) throw new RangeError('AffineModel: pricingErrorVariance must be >= 0');
  return K;
}

function checkMaturities(maturities: readonly number[], min: number): number {
  if (maturities.length === 0 || !maturities.every((n) => Number.isSafeInteger(n) && n >= min)) {
    throw new RangeError(`Maturities must be integers of at least ${min} months`);
  }
  return Math.max(...maturities);
}

/**
 * Eqs. 25–27 (pdf p. 11) for given prices of risk, from A_1 = −shortRateIntercept and B_1 = −shortRateLoadings:
 *   A_n = A_{n−1} + B_{n−1}'(μ_x − Λ_0) + ½(B_{n−1}'Σ_v B_{n−1} + σ²_pe) + A_1,
 *   B_n' = B_{n−1}'(Φ − Λ_1) + B_1'.
 * The recursion starts at n = 2: the one-month bond has no excess return, so no pricing error, and starting at
 * A_0 = 0 would add ½σ²_pe to A_1.
 */
function recursion(model: AffineModel, maxN: number, Lambda0: readonly number[], Lambda1: Matrix): { A: number[]; B: number[][] } {
  const K = model.mu.length;
  const mu = model.mu.map((m, i) => m - Lambda0[i]);
  const Phi = model.Phi.map((row, i) => row.map((value, j) => value - Lambda1[i][j]));
  const s2 = model.pricingErrorVariance ?? 0;
  const A = [0, -model.shortRateIntercept];
  const B = [Array<number>(K).fill(0), model.shortRateLoadings.map((d) => -d)];
  for (let n = 2; n <= maxN; n++) {
    const b = B[n - 1];
    A.push(A[n - 1] + dot(b, mu) + 0.5 * (dot(b, matVec(model.Sigma, b)) + s2) + A[1]);
    B.push(Phi[0].map((_, j) => b.reduce((sum, bi, i) => sum + bi * Phi[i][j], 0) + B[1][j]));
  }
  return { A: A.slice(0, maxN + 1), B: B.slice(0, maxN + 1) };
}

/**
 * A_n, B_n and the risk-neutral A^RF_n, B^RF_n for n = 0, …, maxN months, so that p^(n)_t = A_n + B_n'x_t
 * (eqs. 21 and 25–27, pdf p. 11; Λ_0 = Λ_1 = 0 for the risk-neutral pair, pdf p. 12). Monthly units.
 */
export function affineLoadings(model: AffineModel, maxN: number): AffineLoadings {
  const K = checkModel(model);
  if (!Number.isSafeInteger(maxN) || maxN < 0) throw new RangeError('affineLoadings: maxN must be an integer >= 0');
  const { A, B } = recursion(model, maxN, model.Lambda0, model.Lambda1);
  const zero = Array<number>(K).fill(0);
  const riskNeutral = recursion(model, maxN, zero, zero.map(() => zero));
  return { A, B, ARF: riskNeutral.A, BRF: riskNeutral.B };
}

function yieldsFrom(A: readonly number[], B: readonly (readonly number[])[], x: readonly number[], maturities: readonly number[]): number[] {
  return maturities.map((n) => (-12 * (A[n] + dot(B[n], x))) / n);
}

function checkState(model: AffineModel, x: readonly number[], name: string): void {
  if (x.length !== model.mu.length) throw new RangeError(`${name}: the state needs ${model.mu.length} entries`);
  requireFinite(x, name);
}

/** Model log yields y^(n)_t = −(A_n + B_n'x_t)/n at the given maturities in months, annualised (× 12). */
export function affineYields(model: AffineModel, x: readonly number[], maturities: readonly number[]): number[] {
  checkState(model, x, 'affineYields');
  const { A, B } = affineLoadings(model, checkMaturities(maturities, 1));
  return yieldsFrom(A, B, x, maturities);
}

/**
 * Risk-neutral log yields −(A^RF_n + B^RF_n'x_t)/n at the given maturities in months, annualised (× 12): the yields
 * investors who demand no premium would set. With Λ_0 = Λ_1 = 0, B^RF_n' = B_1'(I + Φ + … + Φ^{n−1}), and A^RF_n
 * adds up A_1 and B^RF_j'μ_x over j < n, where B^RF_j'μ_x is B_1' times the drift E_t[x_{t+j}] − Φ^j x_t of the
 * VAR. Since y^(1)_t = −A_1 − B_1'x_t,
 *   −(A^RF_n + B^RF_n'x_t)/n = (1/n) Σ_{j=0}^{n−1} E_t[y^(1)_{t+j}] − (1/n) Σ_{j=1}^{n−1} ½(B^RF_j'Σ_v B^RF_j + σ²_pe):
 * the average expected short rate over the bond's life, as the paper states (pdf p. 12), less a Jensen term from
 * pricing log rather than level payoffs. The Jensen term is a few basis points and vanishes as Σ_v and σ²_pe → 0.
 */
export function riskNeutralYields(model: AffineModel, x: readonly number[], maturities: readonly number[]): number[] {
  checkState(model, x, 'riskNeutralYields');
  const { ARF, BRF } = affineLoadings(model, checkMaturities(maturities, 1));
  return yieldsFrom(ARF, BRF, x, maturities);
}

/**
 * Model term premium tp^(n)_t at the given maturities in months, annualised: the model yield minus the risk-neutral
 * yield (pdf p. 12). It is 0 when Λ_0 = Λ_1 = 0; σ²_pe adds the same amount to both yields, so it never moves it.
 */
export function termPremium(model: AffineModel, x: readonly number[], maturities: readonly number[]): number[] {
  checkState(model, x, 'termPremium');
  const { A, B, ARF, BRF } = affineLoadings(model, checkMaturities(maturities, 1));
  const riskNeutral = yieldsFrom(ARF, BRF, x, maturities);
  return yieldsFrom(A, B, x, maturities).map((y, i) => y - riskNeutral[i]);
}

/**
 * E_t[rx^(n)_{t+1}], the expected one-month log excess return of the n-month bond (n ≥ 2), decimal per month, not
 * annualised. From eqs. 10 and 28 (pdf pp. 7 and 12), the bond's exposure to the state shocks is B_{n−1}, so
 *   E_t[rx^(n)_{t+1}] = B_{n−1}'(Λ_0 + Λ_1 x_t) − ½(B_{n−1}'Σ_v B_{n−1} + σ²_pe),
 * a risk premium plus a convexity term. The paper labels the return by the maturity at t + 1, rx^(n−1)_{t+1};
 * §3 labels it by the maturity at purchase.
 */
export function expectedExcessReturn(model: AffineModel, x: readonly number[], n: number): number {
  checkState(model, x, 'expectedExcessReturn');
  checkMaturities([n], 2);
  const b = affineLoadings(model, n - 1).B[n - 1];
  const price = model.Lambda0.map((l, i) => l + dot(model.Lambda1[i], x));
  return dot(b, price) - 0.5 * (dot(b, matVec(model.Sigma, b)) + (model.pricingErrorVariance ?? 0));
}

export interface AffineSimulationOptions {
  /** Maturities in months at which yields are reported. */
  maturities: number[];
  /** x_0; defaults to the unconditional mean (I − Φ)^{-1}μ_x. */
  start?: number[];
  /** Standard deviation of i.i.d. normal measurement error added to each yield, decimal per year. Default 0. */
  measurementError?: number;
}

export interface AffineSimulation {
  /** x_t for t = 0, …, months − 1. */
  x: number[][];
  maturities: number[];
  /** Model yields, annualised, plus the measurement error if any: months × maturities. */
  yields: number[][];
  /** Risk-neutral yields, annualised, without measurement error. */
  riskNeutralYields: number[][];
  /** Model term premia tp^(n)_t, annualised, without measurement error. */
  termPremia: number[][];
}

/** (I − Φ)^{-1}μ_x, the unconditional mean of a stationary state. */
function stateMean(model: AffineModel): number[] {
  const I = identity(model.mu.length);
  return solve(I.map((row, i) => row.map((value, j) => value - model.Phi[i][j])), model.mu);
}

/** Symmetric square root of a covariance matrix; eigenvalues below 0 by rounding are set to 0. */
function covarianceRoot(Sigma: Matrix): Matrix {
  const { values, vectors } = symmetricEigen(Sigma);
  const roots = values.map((v) => Math.sqrt(Math.max(v, 0)));
  return Sigma.map((_, i) => Sigma.map((__, j) => roots.reduce((sum, r, k) => sum + r * vectors[k][i] * vectors[k][j], 0)));
}

/**
 * A seeded path of `months` dates: x_0 is the unconditional mean unless `start` is given, then
 * x_{t+1} = μ_x + Φ x_t + Σ_v^{1/2} ε_{t+1} with ε from normalRng(seed). On each date it reports the yields, the
 * risk-neutral yields and the term premia at the chosen maturities. Measurement error, if asked, is drawn from
 * normalRng(seed + 1), so the state path is the same with or without it.
 */
export function simulateAffine(seed: number, model: AffineModel, months: number, options: AffineSimulationOptions): AffineSimulation {
  const K = checkModel(model);
  if (!Number.isSafeInteger(months) || months < 1) throw new RangeError('simulateAffine: months must be a positive integer');
  const { maturities, measurementError = 0 } = options;
  const { A, B, ARF, BRF } = affineLoadings(model, checkMaturities(maturities, 1));
  if (!(measurementError >= 0)) throw new RangeError('simulateAffine: measurementError must be >= 0');
  const start = options.start ?? stateMean(model);
  checkState(model, start, 'simulateAffine');
  const root = covarianceRoot(model.Sigma);
  const shock = normalRng(seed);
  const error = normalRng(seed + 1);
  const x = [start.slice()];
  for (let t = 1; t < months; t++) {
    const e = Array.from({ length: K }, () => shock());
    const drift = matVec(model.Phi, x[t - 1]);
    const v = matVec(root, e);
    x.push(model.mu.map((m, i) => m + drift[i] + v[i]));
  }
  const fitted = x.map((xt) => yieldsFrom(A, B, xt, maturities));
  const riskNeutral = x.map((xt) => yieldsFrom(ARF, BRF, xt, maturities));
  return {
    x,
    maturities: maturities.slice(),
    yields: fitted.map((row) => row.map((y) => (measurementError > 0 ? y + measurementError * error() : y))),
    riskNeutralYields: riskNeutral,
    termPremia: fitted.map((row, t) => row.map((y, i) => y - riskNeutral[t][i])),
  };
}

export interface ShockPriceSpec {
  mu: number[];
  Phi: Matrix;
  /** Σ_v^{1/2}: an invertible K × K root of Σ_v, with v_{t+1} = Σ_v^{1/2}ε_{t+1} and ε_{t+1} ~ N(0, I). */
  shockLoading: Matrix;
  shortRateIntercept: number;
  shortRateLoadings: number[];
  /** Constant of the prices of risk per unit of ε: the curriculum's λ_0. */
  shockPrice0: number[];
  /** Slope of the prices of risk per unit of ε: the curriculum's λ_1. */
  shockPrice1: Matrix;
  pricingErrorVariance?: number;
}

/**
 * The curriculum's form, with shocks Σ_v^{1/2}ε_{t+1} and prices of risk per unit of ε, mapped to the paper's:
 * Σ_v = Σ_v^{1/2}Σ_v^{1/2}', Λ_0 = Σ_v^{1/2} × (its λ_0) and Λ_1 = Σ_v^{1/2} × (its λ_1). The module comment shows
 * that the two give the same SDF and recursions.
 */
export function modelFromShockPrices(spec: ShockPriceSpec): AffineModel {
  const S = spec.shockLoading;
  const model: AffineModel = {
    mu: spec.mu.slice(),
    Phi: spec.Phi.map((row) => row.slice()),
    Sigma: matMul(S, S.map((_, i) => S.map((row) => row[i]))),
    shortRateIntercept: spec.shortRateIntercept,
    shortRateLoadings: spec.shortRateLoadings.slice(),
    Lambda0: matVec(S, spec.shockPrice0),
    Lambda1: matMul(S, spec.shockPrice1),
    pricingErrorVariance: spec.pricingErrorVariance,
  };
  checkModel(model);
  return model;
}

/**
 * Readable parameters of the one-factor model. The state is the short rate itself, annualised: x_t = 12 y^(1)_t,
 * decimal per year, so the short rate is x_t/12 a month.
 */
export interface OneFactorParams {
  /**
   * Mean of the short rate, decimal per year. Raising it shifts the whole average curve up by the same amount.
   */
  mean: number;
  /**
   * Monthly persistence φ of the short rate, in [0, 1). Closer to 1, a move in the short rate lasts longer and so
   * reaches further along the curve: long yields move almost one for one with the short rate.
   */
  persistence: number;
  /**
   * Standard deviation of the monthly shock to the annualised short rate. Larger shocks lower long yields through the
   * Jensen term and, with a price of risk, raise the term premium in proportion.
   */
  volatility: number;
  /**
   * Constant of the price of risk per unit of shock (a Sharpe ratio per month). Bonds lose when rates rise, so a
   * negative price makes investors demand a premium on long bonds: the curve slopes up. A positive one inverts it.
   */
  priceOfRisk: number;
  /**
   * Slope of the price of risk on the annualised short rate. Negative, the premium rises with the rate, and long
   * yields react more to a move in the short rate, as if it were more persistent (Φ − Λ_1 > Φ). Positive, the
   * premium falls as the rate rises and long yields react less, which bends the average curve down at long
   * maturities.
   */
  priceOfRiskSlope: number;
}

/**
 * Defaults. Persistence and volatility round the monthly AR(1) of the GSW one-year yield over 1985-11 to 2026-09
 * (0.9925 and 0.0025). The mean and the two prices of risk minimise, with `minimize`, the squared gaps of the
 * average curve (the curve at the mean state) to the mean GSW curve on the annual grid 1–30 years, then are rounded.
 * The fit is 5 basis points root mean square; affine.test.ts states the gaps at 1, 5 and 10 years.
 */
export const oneFactorDefaults: OneFactorParams = {
  mean: 0.0312, persistence: 0.99, volatility: 0.0025, priceOfRisk: -0.38, priceOfRiskSlope: 4.8,
};

function checkFactor(persistence: number, volatility: number, name: string): void {
  requireFinite([persistence, volatility], name);
  if (persistence < 0 || persistence >= 1) throw new RangeError(`${name}: persistence must be in [0, 1)`);
  if (volatility <= 0) throw new RangeError(`${name}: volatility must be positive`);
}

/** A one-factor (Gaussian AR(1) short rate) model from readable parameters; unspecified ones take the defaults. */
export function oneFactorModel(params: Partial<OneFactorParams> = {}): AffineModel {
  const p = { ...oneFactorDefaults, ...params };
  checkFactor(p.persistence, p.volatility, 'oneFactorModel');
  return modelFromShockPrices({
    mu: [(1 - p.persistence) * p.mean],
    Phi: [[p.persistence]],
    shockLoading: [[p.volatility]],
    shortRateIntercept: 0,
    shortRateLoadings: [1 / 12],
    shockPrice0: [p.priceOfRisk],
    shockPrice1: [[p.priceOfRiskSlope]],
  });
}

/**
 * Readable parameters of the two-factor model. The short rate is x_{1,t} + x_{2,t}, annualised: a persistent level
 * factor x_1 with the one-factor parameters, and a transitory slope factor x_2 with mean 0. Only the level shock
 * has a price of risk, linear in the annualised short rate x_1 + x_2; the slope shock shares it through the
 * correlation.
 */
export interface TwoFactorParams extends OneFactorParams {
  /**
   * Monthly persistence of the slope factor, in [0, 1), below that of the level. A rise in x_2 lifts short yields
   * and dies out before long bonds mature, so it flattens the curve; the lower the persistence, the more of the
   * curve it leaves alone.
   */
  slopePersistence: number;
  /** Standard deviation of the monthly shock to the slope factor, decimal per year. Wider swings in the slope. */
  slopeVolatility: number;
  /**
   * Correlation of the level and slope shocks, in (−1, 1). Negative, a rise in the level comes with a fall in the
   * slope factor, which holds short yields back: the curve flattens less, or steepens, when rates rise.
   */
  correlation: number;
}

/**
 * Defaults. The slope factor's parameters are set by hand: the average curve barely depends on them. Persistence and
 * volatility of the level are those of `oneFactorDefaults`; the mean and the prices of risk are refitted as there,
 * because the slope factor adds a Jensen term. The fit is 7 basis points root mean square.
 */
export const twoFactorDefaults: TwoFactorParams = {
  mean: 0.0321, persistence: 0.99, volatility: 0.0025, priceOfRisk: -0.4, priceOfRiskSlope: 5.3,
  slopePersistence: 0.9, slopeVolatility: 0.003, correlation: -0.3,
};

/** A two-factor model from readable parameters; unspecified ones take the defaults. */
export function twoFactorModel(params: Partial<TwoFactorParams> = {}): AffineModel {
  const p = { ...twoFactorDefaults, ...params };
  checkFactor(p.persistence, p.volatility, 'twoFactorModel');
  checkFactor(p.slopePersistence, p.slopeVolatility, 'twoFactorModel');
  if (!(Math.abs(p.correlation) < 1)) throw new RangeError('twoFactorModel: correlation must be in (−1, 1)');
  const s2 = p.slopeVolatility;
  return modelFromShockPrices({
    mu: [(1 - p.persistence) * p.mean, 0],
    Phi: [[p.persistence, 0], [0, p.slopePersistence]],
    // Cholesky factor of the shock covariance: ε_1 is the level shock, ε_2 the part of the slope shock orthogonal to it.
    shockLoading: [[p.volatility, 0], [p.correlation * s2, s2 * Math.sqrt(1 - p.correlation ** 2)]],
    shortRateIntercept: 0,
    shortRateLoadings: [1 / 12, 1 / 12],
    shockPrice0: [p.priceOfRisk, 0],
    shockPrice1: [[p.priceOfRiskSlope, p.priceOfRiskSlope], [0, 0]],
  });
}

export interface StateInversion {
  /** The state x_t the yields imply. */
  x: number[];
  /** 2-norm condition number of Q'ℬ: large values mean small yield errors move the state a lot. */
  conditionNumber: number;
}

/**
 * The state that K yield combinations imply. Stack the annualised yields at the maturities into y_t = 𝒜 + ℬ x_t,
 * with 𝒜_n = −12 A_n/n and row n of ℬ equal to −12 B_n'/n. Premultiplying by Q' (N × K weights) gives
 *   x_t = (Q'ℬ)^{-1}(Q'y_t − Q'𝒜),
 * which needs Q'ℬ invertible. `weights[k]` is column k of Q, a weight per maturity, for example the loading q_k of
 * the k-th principal component of the yields (`pca(...).loadings.slice(0, K)`). Returns null when Q'ℬ is singular.
 * The inversion is exact when the yields carry no measurement error.
 */
export function invertState(
  model: AffineModel, yields: readonly number[], maturities: readonly number[], weights: readonly (readonly number[])[],
): StateInversion | null {
  const K = checkModel(model);
  const { A, B } = affineLoadings(model, checkMaturities(maturities, 1));
  if (yields.length !== maturities.length) throw new RangeError('invertState: one yield per maturity');
  requireFinite(yields, 'invertState');
  if (weights.length !== K || weights.some((q) => q.length !== maturities.length)) {
    throw new RangeError(`invertState: need ${K} weight vectors with one weight per maturity`);
  }
  const intercept = maturities.map((n) => (-12 * A[n]) / n);
  const slope = maturities.map((n) => B[n].map((b) => (-12 * b) / n));
  const QB = weights.map((q) => slope[0].map((_, j) => q.reduce((sum, w, i) => sum + w * slope[i][j], 0)));
  const target = weights.map((q) => q.reduce((sum, w, i) => sum + w * (yields[i] - intercept[i]), 0));
  let x: number[];
  try {
    x = solve(QB, target);
  } catch {
    return null;
  }
  const QBt = QB[0].map((_, j) => QB.map((row) => row[j]));
  const { values } = symmetricEigen(matMul(QBt, QB));
  return { x, conditionNumber: Math.sqrt(values[0] / values[values.length - 1]) };
}
