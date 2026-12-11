/**
 * Entropy across horizons for Part XIII (Chapter 48): the entropy per period I(n) and the horizon dependence
 * H(n) = I(n) − I(1) of a loglinear SDF written as a moving average, the representative-agent models of Backus,
 * Chernov and Zin mapped into that form (power utility, recursive preferences, ratio and difference habits,
 * Campbell–Cochrane and jumps), and H(n) in the data from the mean slope of the GSW curve.
 *
 * Units: one period is one month. Every parameter is in Backus, Chernov and Zin's monthly units; entropies, yields
 * and H(n) are per month.
 *
 * Source. Backus, Chernov and Zin (2014), "Sources of entropy in representative agent models", Journal of Finance
 * 69(1), 51–99. Pages are those of the working-paper pdf of 11 July 2011, whose printed page is the pdf page − 1.
 * That version calls H(n) "time dependence" and writes T(n) (eq. (9), pdf p. 7); the published article and the
 * curriculum call it "horizon dependence", H(n), the name used here.
 *
 * Symbols follow docs/STYLE_GUIDE.md §3 (table "Part XIII"). The paper writes the log SDF as
 * log m_t = log m̄ + Σ_j a_j w_{t−j} = log m̄ + a(B) w_t; here m_t = m̄ + Σ_j ω_j ε_{t−j}, with weights ω_j, partial
 * sums Ω_j = ω_0 + … + ω_j and i.i.d. N(0, 1) shocks ε_t. Its preference parameters translate as α = 1 − γ
 * (risk aversion), ρ = 1 − 1/ψ (intertemporal substitution; under power utility ρ = 1 − γ) and β = δ; its v^{1/2},
 * γ_j, χ_j, b_1, φ_g, φ_x, φ_s, h_t, η_0 and φ_h are σ_N, ω_{c,j}, ω_{X,j}, ρ_U, φ_x, φ_X, φ_s, π_{J,t}, ω_{J,0}
 * and φ_J.
 */
import type { Series } from '../data/series';
import { serialCovariance } from '../stats/ols';
import { gswMonthlyCurve } from './bonds';
import { jumpEntropy, lognormalEntropy, type Estimate } from './entropy';
import { arithmeticMean } from './returns';

function requireFinite(...values: number[]): void {
  if (!values.every(Number.isFinite)) throw new RangeError('Expected finite numbers');
}

function requireHorizon(n: number): void {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('The horizon n must be a positive integer of months');
}

function requirePersistence(phi: number, name: string): void {
  if (!(phi >= 0 && phi < 1)) throw new RangeError(`${name} must lie in [0, 1)`);
}

/** The longest horizon of Chapter 48, in months. Model weights run to lag maxHorizon − 1, so H(n) is exact to it. */
export const maxHorizon = 120;

// ---------------------------------------------------------------------------------------------------------------
// The moving-average SDF
// ---------------------------------------------------------------------------------------------------------------

/** Entropy across horizons, per month: what every model preset returns. */
export interface HorizonProfile {
  /** One-period entropy E[L_t(M_{t+1})] = I(1). */
  entropy: number;
  /** Entropy per period I(n) = n^{−1} E[L_t(M_{t,t+n})]. */
  entropyPerPeriod(n: number): number;
  /** Horizon dependence H(n) = I(n) − I(1). */
  horizonDependence(n: number): number;
}

/** A loglinear SDF m_t = m̄ + Σ_j ω_j ε_{t−j} with the weights given, and zero weights beyond them. */
export interface MaSdf extends HorizonProfile {
  /** Weights ω_0, ω_1, …. */
  weights: number[];
  /** Partial sums Ω_j = ω_0 + … + ω_j. */
  partialSums: number[];
  /** Multiperiod entropy E[L_t(M_{t,t+n})] = Σ_{j=1}^{n} Ω_{j−1}²/2. */
  multiperiodEntropy(n: number): number;
  /** Mean log excess return of the n-month bond held one month, E[r^(n)_{t+1} − y^(1)_t] = (Ω_0² − Ω_{n−1}²)/2. */
  meanExcessReturn(n: number): number;
  /** Mean yield spread E[y^(n)_t − y^(1)_t] = n^{−1} Σ_{j=1}^{n} (Ω_0² − Ω_{j−1}²)/2 = −H(n). */
  meanYieldSpread(n: number): number;
}

/**
 * Entropy, horizon dependence and mean bond returns and spreads of the loglinear SDF of eq. (11) (pdf p. 8),
 * m_t = m̄ + Σ_{j≥0} ω_j ε_{t−j}, eqs. (12)–(14) (pdf p. 9) and Appendix A.4 (pdf p. 31). Conditional entropy is
 * constant, ω_0²/2, a lognormal entropy; multiperiod entropy is Σ_{j=1}^{n} Ω_{j−1}²/2, because the shock ε_{t+i}
 * moves m_{t+i}, …, m_{t+n} by Ω_{n−i}. So H(n) = n^{−1} Σ_{j=1}^{n} (Ω_{j−1}² − Ω_0²)/2, eq. (14), the mirror
 * image of the mean yield spread: H(n) = −E[y^(n)_t − y^(1)_t], eq. (10) (pdf p. 8). An i.i.d. SDF (ω_j = 0 for
 * j ≥ 1) has H(n) = 0. Weights beyond the vector are zero; H(n) uses only ω_0, …, ω_{n−1}.
 */
export function maSdf(weights: readonly number[]): MaSdf {
  if (weights.length === 0) throw new RangeError('maSdf needs at least the weight ω_0');
  requireFinite(...weights);
  const partialSums: number[] = [];
  weights.reduce((sum, w) => {
    partialSums.push(sum + w);
    return sum + w;
  }, 0);
  const last = partialSums.length - 1;
  const Omega = (j: number) => partialSums[Math.min(j, last)];
  // squares[n] = Σ_{j=1}^{n} Ω_{j−1}², kept to the last weight; past it every term is Ω_last².
  const squares = [0, ...partialSums.map((A) => A ** 2)];
  for (let j = 1; j < squares.length; j++) squares[j] += squares[j - 1];
  const sumSquares = (n: number) => {
    requireHorizon(n);
    return n < squares.length ? squares[n] : squares[last + 1] + (n - last - 1) * partialSums[last] ** 2;
  };
  const entropy = lognormalEntropy(Math.abs(weights[0]));
  const multiperiodEntropy = (n: number) => sumSquares(n) / 2;
  const entropyPerPeriod = (n: number) => multiperiodEntropy(n) / n;
  const horizonDependence = (n: number) => entropyPerPeriod(n) - entropy;
  return {
    weights: weights.slice(),
    partialSums,
    entropy,
    multiperiodEntropy,
    entropyPerPeriod,
    horizonDependence,
    meanExcessReturn: (n) => {
      requireHorizon(n);
      return (Omega(0) ** 2 - Omega(n - 1) ** 2) / 2;
    },
    meanYieldSpread: (n) => -horizonDependence(n),
  };
}

/**
 * The weights of an ARMA(1,1) log SDF, ω_0, ω_1 and ω_{j+1} = φ ω_j for j ≥ 1 (pdf p. 10; Appendix A.3, pdf p. 30),
 * up to lag maxJ. Truncation at maxJ leaves H(n) exact for n ≤ maxJ + 1.
 */
export function arma11Coefficients(omega0: number, omega1: number, phi: number, maxJ: number): number[] {
  requireFinite(omega0, omega1, phi);
  if (!(Math.abs(phi) < 1)) throw new RangeError('φ must lie in (−1, 1)');
  if (!Number.isSafeInteger(maxJ) || maxJ < 1) throw new RangeError('maxJ must be a positive integer');
  return Array.from({ length: maxJ + 1 }, (_, j) => (j === 0 ? omega0 : omega1 * phi ** (j - 1)));
}

/** What the Vasicek calibration matches: the short rate's AR(1) and the mean spread at one maturity. */
export interface VasicekTarget {
  /** φ, monthly autocorrelation of the short rate. */
  phi: number;
  /** Standard deviation of the monthly short rate. */
  shortRateSd: number;
  /** Mean yield spread E[y^(n)_t − y^(1)_t] per month at the maturity below; positive for an upward slope. */
  spread: number;
  /** Maturity n of the spread, in months. */
  maturity: number;
}

/** Backus, Chernov and Zin's targets (pdf p. 10): φ = 0.85, a short-rate s.d. of 0.02/12, and 0.001 at 60 months. */
export const bczVasicekTarget: Readonly<VasicekTarget> = Object.freeze({
  phi: 0.85, shortRateSd: 0.02 / 12, spread: 0.001, maturity: 60,
});

export interface VasicekCalibration {
  omega0: number;
  omega1: number;
  phi: number;
  /** ω_1/ω_0, which the paper writes θ. */
  ratio: number;
}

/**
 * The ARMA(1,1) log SDF of section 3.2 (pdf p. 10). The short rate is AR(1) with autocorrelation φ and variance
 * Σ_{j≥1} ω_j² = ω_1²/(1 − φ²), which gives |ω_1|. With Ω_{j−1} = ω_0 + c_j, c_j = ω_1 (1 − φ^{j−1})/(1 − φ), the
 * spread n^{−1} Σ_j (Ω_0² − Ω_{j−1}²)/2 = −n^{−1} Σ_j c_j (2ω_0 + c_j)/2 is linear in ω_0, so ω_0 has a closed form;
 * an upward slope needs ω_1 < 0 < ω_0. With bczVasicekTarget, ω_0 = 0.1950: the paper prints 0.1953, the value
 * for a spread of 0.0010018, which rounds to its 0.001. |ω_1| = 8.78 × 10^{−4} and ω_1/ω_0 = −0.0045 match.
 */
export function vasicekCalibration(target: VasicekTarget = bczVasicekTarget): VasicekCalibration {
  const { phi, shortRateSd, spread, maturity } = target;
  requireFinite(phi, shortRateSd, spread);
  requirePersistence(phi, 'φ');
  requireHorizon(maturity);
  if (!(shortRateSd > 0) || !(spread > 0) || maturity < 2) {
    throw new RangeError('The short-rate s.d. and the spread must be positive, at a maturity of 2 months or more');
  }
  const omega1 = -shortRateSd * Math.sqrt(1 - phi ** 2);
  const c = Array.from({ length: maturity }, (_, j) => (omega1 * (1 - phi ** j)) / (1 - phi));
  const sumC = c.reduce((s, x) => s + x, 0);
  const sumC2 = c.reduce((s, x) => s + x ** 2, 0);
  const omega0 = -(maturity * spread + sumC2 / 2) / sumC;
  return { omega0, omega1, phi, ratio: omega1 / omega0 };
}

// ---------------------------------------------------------------------------------------------------------------
// Model presets
// ---------------------------------------------------------------------------------------------------------------

/**
 * Weights of ARMA(1,1) consumption growth with ω_{c,0} = 1: Δc_t = μ_c + σ_N Σ_j ω_{c,j} ε_{t−j}, with
 * ω_{c,j+1} = φ_x ω_{c,j} for j ≥ 1 (pdf p. 14). The paper writes γ_j and φ_g.
 */
function consumptionWeights(omegaC1: number, phiX: number): number[] {
  return arma11Coefficients(1, omegaC1, phiX, maxHorizon - 1);
}

/**
 * ρ_U, the paper's b_1: the loglinearisation constant of scaled utility, eq. (21) (pdf p. 13), found as in Appendix
 * A.9 (pdf p. 40) by iterating from ρ_U = δ. Eq. (21) with the mean of the value function, log u = b_0 + b_1 log μ,
 * reduces to ρ_U = δ e^{ρK}, where ρ = 1 − 1/ψ and K is the mean of log μ_t(g_{t+1}u_{t+1}) − log u_t, which itself
 * depends on ρ_U. At ψ = 1 (ρ = 0) the approximation is exact and ρ_U = δ.
 */
function utilityConstant(delta: number, psi: number, meanCertaintyEquivalent: (rhoU: number) => number): number {
  const rho = 1 - 1 / psi;
  let rhoU = delta;
  for (let i = 0; i < 1000; i++) {
    const next = delta * Math.exp(rho * meanCertaintyEquivalent(rhoU));
    if (!(next > 0 && next < 1)) throw new RangeError('The utility constant ρ_U leaves (0, 1)');
    if (Math.abs(next - rhoU) < 1e-15) return next;
    rhoU = next;
  }
  throw new RangeError('The utility constant ρ_U did not converge');
}

/** Power utility with persistent consumption growth: Backus, Chernov and Zin's Table 2, column 1 (pdf p. 45). */
export interface PowerUtilityParams {
  /** γ = 1 − ρ, relative risk aversion. */
  gamma: number;
  /** σ_N, standard deviation of the shock to monthly log consumption growth (their v^{1/2}). */
  sigmaN: number;
  /** ω_{c,1}, the first lagged weight of consumption growth (their γ_1). */
  omegaC1: number;
  /** φ_x, the persistence of consumption growth, the slider (their φ_g). */
  phiX: number;
}

/** Table 2, column 1: ρ = α = −9, γ_1 = 0.1246, φ_g = 0.975, v^{1/2} = 0.0072. */
export const powerUtilityParams: Readonly<PowerUtilityParams> = Object.freeze({
  gamma: 10, sigmaN: 0.0072, omegaC1: 0.1246, phiX: 0.975,
});

/**
 * Power utility, eqs. (15)–(16) (pdf pp. 11–12): m_{t+1} = log δ − γ Δc_{t+1}, so ω_j = −γ σ_N ω_{c,j} and entropy
 * and H(n) both scale with γ². Table 2, column 1 prints 0.0026 and H(60) = 0.0305; this gives 0.0026 and 0.0304.
 * In Chapter 38's long-run risks model (`bkyParameters` of longRunRisk.ts) σ_N is σ̄ = 0.0072 and φ_x is the same
 * φ_x = 0.975; the univariate ω_{c,1} = 0.1246 stands for the state x_t, but the recipe of Appendix A.9 (pdf p. 39)
 * gives about 0.02 from Bansal, Kiku and Yaron's φ_e = 0.038, so the paper's x_t is larger than Chapter 38's.
 */
export function powerUtilitySdf({ gamma, sigmaN, omegaC1, phiX }: PowerUtilityParams): MaSdf {
  requireFinite(gamma, sigmaN, omegaC1);
  requirePersistence(phiX, 'φ_x');
  return maSdf(consumptionWeights(omegaC1, phiX).map((w) => -gamma * sigmaN * w));
}

/** Recursive (Epstein–Zin) preferences with persistent consumption growth: Table 2, column 2 (pdf p. 45). */
export interface RecursiveParams extends PowerUtilityParams {
  /** ψ = 1/(1 − ρ), the elasticity of intertemporal substitution. */
  psi: number;
  /** δ, the monthly time-discount factor (their β). */
  delta: number;
  /** μ_c, mean log consumption growth per month (their log g). */
  muC: number;
}

/** Table 2, column 2 (Bansal–Yaron, version 1): α = −9, ρ = 1/3, β = 0.9970, log g = 0.0015. */
export const recursiveParams: Readonly<RecursiveParams> = Object.freeze({
  ...powerUtilityParams, psi: 1.5, delta: 0.997, muC: 0.0015,
});

/**
 * Bansal–Yaron's case I with ARMA(1,1) consumption growth, eq. (23) (pdf p. 14): only ω_0 differs from power
 * utility, ω_0 = [(ρ − 1) + (α − ρ)ω_c(ρ_U)]σ_N = [−1/ψ + (1/ψ − γ)ω_c(ρ_U)]σ_N, ω_j = −σ_N ω_{c,j}/ψ, where
 * ω_c(ρ_U) = Σ_j ρ_U^j ω_{c,j} = 1 + ρ_U ω_{c,1}/(1 − ρ_U φ_x) (pdf p. 14), and the mean certainty equivalent of
 * `utilityConstant` is K = μ_c + ½(1 − γ)ω_c(ρ_U)²σ_N² (Appendix A.6, pdf pp. 33–34). Table 2, column 2 prints
 * b_1 = 0.9954, γ(b_1) = 5.2054, entropy 0.0631 and H(60) = 0.0042; this gives 0.9954, 5.2062, 0.0629 and 0.0041.
 * Columns 3–4 add stochastic volatility. Their closed forms are those of the linear volatility of Appendices A.6 and
 * A.8; Appendix A.7, the square-root version, gives only the value function, with no entropy or H(n) to check them
 * against, so they are left out. Mapping to `bkyParameters` of longRunRisk.ts: γ = 10 and ψ = 1.5 are the same, μ_c
 * is the same 0.0015, and δ is 0.9989 there against 0.9970 here.
 */
export function recursiveSdf(params: RecursiveParams): MaSdf & { utilityConstant: number; omegaCAtRhoU: number } {
  const { gamma, psi, delta, muC, sigmaN, omegaC1, phiX } = params;
  requireFinite(gamma, psi, delta, muC, sigmaN, omegaC1);
  requirePersistence(phiX, 'φ_x');
  if (!(psi > 0) || !(delta > 0 && delta < 1)) throw new RangeError('ψ must be positive and δ in (0, 1)');
  const omegaC = (rhoU: number) => 1 + (rhoU * omegaC1) / (1 - rhoU * phiX);
  const rhoU = utilityConstant(delta, psi, (r) => muC + ((1 - gamma) / 2) * (omegaC(r) * sigmaN) ** 2);
  const weights = consumptionWeights(omegaC1, phiX).map((w) => (-sigmaN * w) / psi);
  weights[0] = (-1 / psi + (1 / psi - gamma) * omegaC(rhoU)) * sigmaN;
  return { ...maSdf(weights), utilityConstant: rhoU, omegaCAtRhoU: omegaC(rhoU) };
}

/** An external habit with i.i.d. consumption growth: Table 3, columns 2 and 3 (pdf p. 46). */
export interface HabitMaParams {
  /** γ = 1 − ρ, the curvature of utility. */
  gamma: number;
  /** σ_N, standard deviation of i.i.d. monthly log consumption growth (their v^{1/2}). */
  sigmaN: number;
  /**
   * φ_X, persistence of the log habit, the slider (their φ_x): log X_{t+1} = const + Σ_j ω_{X,j} c_{t−j} with
   * ω_{X,j} = (1 − φ_X) φ_X^j, Chan and Kogan's weights, which sum to one (pdf p. 18).
   */
  phiHabit: number;
}

/** Table 3, column 2: ρ = −9, v^{1/2} = 0.0135, χ_0 = 0.25, φ_x = 0.75. */
export const ratioHabitParams: Readonly<HabitMaParams> = Object.freeze({ gamma: 10, sigmaN: 0.0135, phiHabit: 0.75 });

function habitWeights(phiHabit: number): number[] {
  requirePersistence(phiHabit, 'φ_X');
  return Array.from({ length: maxHorizon - 1 }, (_, j) => (1 - phiHabit) * phiHabit ** j);
}

/**
 * The ratio habit, eqs. (28)–(29) (pdf p. 18): m_{t+1} = log δ + (ρ − 1)Δc_{t+1} − ρ Δlog X_{t+1}. The habit is
 * known a period ahead, so ω_0 = −γσ_N and the entropy is power utility's; the habit adds ω_j = (γ − 1)ω_{X,j−1}σ_N
 * for j ≥ 1 (pdf p. 19), of the opposite sign, so H(n) < 0. ω_1/ω_0 = −0.2250, as Table 3 prints (the text's
 * θ = ρχ_0/(ρ − 1) drops the sign). With ω_{X,0} = 1 − φ_X = 0.25 this gives H(60) = −0.0086, Table 3's value;
 * the text on pdf p. 19 says −0.0025 for the same ω_{X,0}, which ω_{X,0} ≈ 0.043 would give instead. Chapter 37's
 * simple habit X_t = hC_{t−1} is the case φ_X = 0 with ω_{X,0} = h, which these weights do not cover.
 */
export function ratioHabitSdf({ gamma, sigmaN, phiHabit }: HabitMaParams): MaSdf {
  requireFinite(gamma, sigmaN);
  return maSdf([-gamma * sigmaN, ...habitWeights(phiHabit).map((w) => (gamma - 1) * w * sigmaN)]);
}

/** The loglinear difference habit adds the steady-state surplus ratio. */
export interface DifferenceHabitParams extends HabitMaParams {
  /** S̄, the surplus ratio (C − X)/C around which the model is linearised (their s). */
  surplus: number;
}

/** Table 3, column 3: column 2 with s = 0.5. */
export const differenceHabitParams: Readonly<DifferenceHabitParams> = Object.freeze({
  ...ratioHabitParams, surplus: 0.5,
});

/**
 * The difference habit, linearised around the surplus ratio S̄ (pdf pp. 19–20): ω_0 = −γσ_N/S̄ and
 * ω_j = γ(1 − S̄)/S̄ ω_{X,j−1}σ_N for j ≥ 1, so the habit raises entropy by 1/S̄² and H(n) with it. Table 3,
 * column 3 prints 0.0365 and H(60) = −0.0258, which this reproduces (the text on pdf p. 20 says entropy rises "to
 * 0.0104", which no parameter of the column gives). S̄ is the steady-state surplus ratio of Chapter 37's
 * `steadyStateSurplus`, which is 0.057 at `campbellCochraneParameters`, not 0.5.
 */
export function differenceHabitSdf({ gamma, sigmaN, phiHabit, surplus }: DifferenceHabitParams): MaSdf {
  requireFinite(gamma, sigmaN);
  if (!(surplus > 0 && surplus <= 1)) throw new RangeError('S̄ must lie in (0, 1]');
  const habit = habitWeights(phiHabit).map((w) => ((gamma * (1 - surplus)) / surplus) * w * sigmaN);
  return maSdf([(-gamma * sigmaN) / surplus, ...habit]);
}

/** Campbell and Cochrane's model: Table 3, column 4 (pdf p. 46). */
export interface CampbellCochraneParams {
  /** γ = 1 − ρ, the curvature of utility over C_t − X_t. */
  gamma: number;
  /** φ_s, the monthly persistence of the log surplus ratio s_t, the slider (φ of Chapter 37). */
  phiS: number;
}

/** Table 3, column 4: ρ = −1 and φ_s = 0.87^{1/12} = 0.9885, as `campbellCochraneParameters` of habit.ts. */
export const campbellCochraneHorizonParams: Readonly<CampbellCochraneParams> = Object.freeze({
  gamma: 2, phiS: 0.87 ** (1 / 12),
});

/**
 * The Campbell–Cochrane model with b = 0 (pdf pp. 20–21). The conditional variance of m_{t+1} is
 * γ²σ_c²(1 + Λ(s_t))², and the sensitivity function sets it to γ(1 − φ_s)(1 − 2(s_t − s̄)), so the mean conditional
 * entropy is γ(1 − φ_s)/2. Backus, Chernov and Zin print [(1 − ρ)(1 − φ_s) − b/2] (pdf p. 20), without the ½ on the
 * first term, and so Table 3, column 4 reports 0.0231, twice the 0.0115 here; horizonDependence.test.ts checks this
 * against half the conditional variance of `habitLogSdf` at the steady state.
 * H(n) is zero by construction at every φ_s: the sensitivity function is built so that the risk-free rate is
 * constant (habit.ts, `habitRiskFree`), so every bond yield equals it, the mean yield curve is flat and
 * H(n) = −E[y^(n)_t − y^(1)_t] = 0, eq. (10). Moving φ_s rebuilds Λ(s_t) around it and keeps the rate constant.
 * Limit: Campbell and Cochrane's b ≠ 0 (a moving risk-free rate) would make H(n) nonzero; it is not modelled.
 */
export function campbellCochraneHorizon({ gamma, phiS }: CampbellCochraneParams): HorizonProfile {
  requireFinite(gamma);
  requirePersistence(phiS, 'φ_s');
  if (!(gamma > 0)) throw new RangeError('γ must be positive');
  const entropy = (gamma * (1 - phiS)) / 2;
  return {
    entropy,
    entropyPerPeriod: (n) => {
      requireHorizon(n);
      return entropy;
    },
    horizonDependence: (n) => {
      requireHorizon(n);
      return 0;
    },
  };
}

/** Jumps in consumption growth with a moving intensity: Table 4 (pdf p. 47). */
export interface JumpHorizonParams {
  /** γ = 1 − α, relative risk aversion. */
  gamma: number;
  /** ψ = 1/(1 − ρ), the elasticity of intertemporal substitution; ψ = 1/γ is power utility. */
  psi: number;
  /** δ, the monthly time-discount factor (their β). */
  delta: number;
  /** μ_c = E[Δc_t], mean monthly log consumption growth, jumps included. */
  muC: number;
  /** σ_N, standard deviation of the normal part of log consumption growth (their v^{1/2}). */
  sigmaN: number;
  /** π_J, the mean number of jumps a month (their h). */
  jumpIntensity: number;
  /** μ_J, mean of one jump (their θ). */
  jumpMean: number;
  /** σ_J, standard deviation of one jump (their δ). */
  jumpSd: number;
  /** ω_{J,0}, the monthly shock to the intensity, π_{J,t} = π_J + ω_{J,0} Σ_j φ_J^j ε_{J,t−j} (their η_0). */
  intensityShock: number;
  /** φ_J, the persistence of the jump intensity, the slider (their φ_h). */
  phiJ: number;
}

const jumpCommon = { muC: 0.0015, delta: 0.999, jumpMean: -0.3, jumpSd: 0.15 } as const;

/**
 * Table 4 (pdf p. 47), α = −4: column 1, power utility without jumps (ρ = −4, v^{1/2} = 0.0135); column 2, with
 * jumps (v^{1/2} = 0.0094, h = 0.01/12, θ = −0.3, δ = 0.15); column 3, persistent jump risk with ρ = 0, η_0 = 0.0033
 * and φ_h = 0.9934. Every column has β = 0.9990.
 */
export const jumpPresets: Readonly<Record<'noJump' | 'iidJump' | 'persistentJump', Readonly<JumpHorizonParams>>> =
  Object.freeze({
    noJump: { ...jumpCommon, gamma: 5, psi: 0.2, sigmaN: 0.0135, jumpIntensity: 0, intensityShock: 0, phiJ: 0 },
    iidJump: { ...jumpCommon, gamma: 5, psi: 0.2, sigmaN: 0.0094, jumpIntensity: 0.01 / 12, intensityShock: 0, phiJ: 0 },
    persistentJump: {
      ...jumpCommon, gamma: 5, psi: 1, sigmaN: 0.0094, jumpIntensity: 0.01 / 12, intensityShock: 0.0033, phiJ: 0.9934,
    },
  });

/**
 * Entropy and H(n) of the jump models of section 6 (pdf pp. 22–24), with recursive preferences and an AR(1) jump
 * intensity π_{J,t}. The SDF is not lognormal, so the profile comes in closed form rather than as weights. With
 * α = 1 − γ, ρ = 1 − 1/ψ, k(s) = e^{sμ_J + s²σ_J²/2} − 1, c = (α − ρ)k(α)/α and ω_J(ρ_U) = ω_{J,0}/(1 − ρ_U φ_J),
 * the log SDF loads (α − 1) on the jump, cρ_Uω_J(ρ_U) on the intensity shock at t + 1 and −cω_{J,0}φ_J^{j−1} on its
 * lag j (pdf p. 23). Entropy (pdf p. 23) is the `jumpEntropy` of the i.i.d. model plus [cρ_Uω_J(ρ_U)]²/2.
 * Multiperiod entropy (Appendix A.8, pdf pp. 37–38) adds, for each horizon j ≤ n, the square of the total loading
 * of one intensity shock, Ω_{J,j−1} + k(α − 1)S_{J,j−2}, where Ω_{J,j} sums the SDF's loadings and
 * S_{J,j} = ω_{J,0}(1 + φ_J + … + φ_J^j) the intensity's; the second part is the jump risk the shock adds to later
 * months. ρ_U is that of `utilityConstant`, with K = μ_c − π_Jμ_J + ½(1 − γ)(σ_N² + [k(α)ρ_Uω_J(ρ_U)/α]²) + π_J k(α)/α.
 *
 * Against Table 4: columns 1 and 2 have H(n) = 0, as printed; column 1's entropy is 0.0023, as printed, and column
 * 2's is 0.0040 against a printed 0.0051 (see `jumpEntropy`). In column 3, ψ = 1 makes ρ_U = δ = 0.999 exactly
 * (pdf p. 13), and ω_J(ρ_U) = 0.43 with entropy 0.84, while the table prints η(b_1) = 0.3419 and 0.5193, the values
 * at ρ_U = 0.997, Table 2's β. Its H(60) = −0.0002 is close to zero, which holds only if the intensity's own jump
 * term k(α − 1) is replaced by c = k(α) at ψ = 1: the short rate then ignores π_{J,t}. With the jump loading α − 1
 * of the SDF on pdf p. 23, the short rate falls when π_{J,t} rises and H(60) is large and positive (0.24).
 * Chapter 39's disasters (disasters.ts) are annual Bernoulli events with a fixed size b_D, not this monthly Poisson
 * mixture of normal jumps, so no parameter maps one to one.
 * Limit: the intensity is linear in normal shocks, so it can turn negative, as the paper notes (Appendix A.7, pdf p. 35).
 */
export function jumpHorizon(params: JumpHorizonParams): HorizonProfile & { utilityConstant: number } {
  const { gamma, psi, delta, muC, sigmaN, jumpIntensity, jumpMean, jumpSd, intensityShock, phiJ } = params;
  requireFinite(gamma, psi, delta, muC, sigmaN, jumpIntensity, jumpMean, jumpSd, intensityShock);
  requirePersistence(phiJ, 'φ_J');
  if (!(psi > 0) || !(delta > 0 && delta < 1)) throw new RangeError('ψ must be positive and δ in (0, 1)');
  const alpha = 1 - gamma;
  const rho = 1 - 1 / psi;
  const k = (s: number) => Math.expm1(s * jumpMean + (s * jumpSd) ** 2 / 2);
  const kAlphaOverAlpha = alpha === 0 ? jumpMean : k(alpha) / alpha;
  const c = (alpha - rho) * kAlphaOverAlpha;
  const intensityAt = (rhoU: number) => intensityShock / (1 - rhoU * phiJ);
  const rhoU = utilityConstant(delta, psi, (r) => muC - jumpIntensity * jumpMean
    + (alpha / 2) * (sigmaN ** 2 + (kAlphaOverAlpha * r * intensityAt(r)) ** 2) + jumpIntensity * kAlphaOverAlpha);
  const lead = c * rhoU * intensityAt(rhoU);
  const iid = jumpEntropy({ gamma, sigmaN, jumpIntensity, jumpMean, jumpSd }).total;
  const entropy = iid + lead ** 2 / 2;
  const kJump = k(alpha - 1);
  // excess[n] = Σ_{j=1}^{n} (loading_j² − lead²), loading_j = Ω_{J,j−1} + k(α − 1)S_{J,j−2}.
  const excess = [0];
  let intensitySum = 0;
  for (let j = 1; j <= maxHorizon; j++) {
    const loading = lead - c * intensitySum + kJump * intensitySum;
    excess.push(excess[j - 1] + loading ** 2 - lead ** 2);
    intensitySum += intensityShock * phiJ ** (j - 1);
  }
  const horizonDependence = (n: number) => {
    requireHorizon(n);
    if (n > maxHorizon) throw new RangeError(`jumpHorizon covers horizons up to ${maxHorizon} months`);
    return excess[n] / (2 * n);
  };
  return {
    entropy, utilityConstant: rhoU, horizonDependence, entropyPerPeriod: (n) => entropy + horizonDependence(n),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Horizon dependence in the data
// ---------------------------------------------------------------------------------------------------------------

/**
 * Backus, Chernov and Zin's band on the data (pdf p. 8): |H(60)| ≤ 0.001 a month, since mean yield spreads are small
 * next to the excess returns of other assets.
 */
export const horizonDependenceBand = Object.freeze({ maturity: 60, bound: 0.001 });

/** The two samples: every month of `gsw-svensson-parameters`, and the months up to the working paper's 2011. */
export type HorizonSample = 'all' | 'bcz';

/** First and last month of each sample, as ISO dates (null: the end of the data). */
export const horizonSamples: Record<HorizonSample, { label: string; start: string | null; end: string | null }> = {
  all: { label: 'All months', start: null, end: null },
  bcz: { label: '1985-11 to 2011-12', start: '1985-11-01', end: '2011-12-31' },
};

export interface DataHorizonOptions {
  /** Newey–West lags; default 36, since spreads are persistent (as `permanentBound` of entropy.ts). */
  lags?: number;
}

export interface DataHorizonDependence {
  sample: HorizonSample;
  start: string;
  end: string;
  months: number;
  lags: number;
  /** Maturities n in months, in the order asked. */
  maturities: number[];
  /** H(n) = −E[y^(n)_t − y^(1)_t] per month at each maturity, with its Newey–West standard error. */
  estimates: Estimate[];
}

/**
 * H(n) in the data through eq. (10) (pdf p. 8): minus the mean spread of the n-month yield over the one-month yield,
 * in monthly units (the GSW yield per year over 12), from `gswMonthlyCurve` on `gsw-svensson-parameters`, at
 * n = 1, …, 120 months. Each mean has a Newey–West standard error (Bartlett weights, `serialCovariance` of ols.ts).
 * Eq. (10) needs no model: it holds for any SDF that prices the bonds.
 * Limits:
 * - GSW fit the curve to coupon bonds, so the one-month yield, which every spread subtracts, is an extrapolation and
 *   the least reliable point of the curve (as `gswMonthlyCurve` in bonds.ts says).
 * - These are nominal yields, while the models price real bonds (pdf p. 4): inflation risk enters the spreads here.
 * - Missing GSW months are left out, which does not bias a mean of levels.
 */
export function dataHorizonDependence(
  params: Series<'gsw-svensson-parameters'>,
  maturities: readonly number[],
  sample: HorizonSample,
  options: DataHorizonOptions = {},
): DataHorizonDependence {
  if (!maturities.every((n) => Number.isSafeInteger(n) && n >= 1 && n <= maxHorizon)) {
    throw new RangeError(`Maturities must be integers from 1 to ${maxHorizon} months`);
  }
  const { start, end } = horizonSamples[sample];
  const curve = gswMonthlyCurve(params, [1, ...maturities]);
  const rows = curve.dates.flatMap((date, t) => (
    (start === null || date >= start) && (end === null || date <= end) ? [{ date, y: curve.y[t] }] : []));
  const lags = options.lags ?? 36;
  if (!Number.isSafeInteger(lags) || lags < 0 || lags >= rows.length) {
    throw new RangeError('Lags must be an integer from 0 to the number of months − 1');
  }
  const spreads = maturities.map((_, k) => rows.map(({ y }) => (y[k + 1] - y[0]) / 12));
  const means = spreads.map(arithmeticMean);
  const T = rows.length;
  const scores = rows.map((_, t) => spreads.map((column, k) => (column[t] - means[k]) / T));
  const V = serialCovariance(scores, lags, true);
  return {
    sample,
    start: rows[0].date,
    end: rows[T - 1].date,
    months: T,
    lags,
    maturities: maturities.slice(),
    estimates: means.map((mean, k) => ({ value: -mean, se: Math.sqrt(V[k][k]) })),
  };
}
