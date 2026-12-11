/**
 * The intermediary asset pricing economy of He & Krishnamurthy (2013, American Economic Review), Chapter 58, cited by
 * the pdf pages of NBER working paper 14517 (December 2008, revised July 2010); printed page = pdf page − 1.
 * Time is in years, and every rate, premium and volatility is a decimal a year. The code and these comments keep the
 * paper's letters; chapters write them as the Part XVI table of the style guide does (m is χ, λ is ω_bond, g and σ
 * are μ_d and σ_d, Z is B, ρ is −log δ, l is ι, y is y^H, F is PD, w is E, α^I is w^I, α^h is ω^H, θ_s and θ̂_b are
 * h^risky and h^bond).
 *
 * Dividends follow dD_t/D_t = g dt + σ dZ_t, eq. (1), and the risky asset's return is dR_t = (D_t dt + dP_t)/P_t,
 * eq. (2), pdf p. 7. Specialists maximise E∫e^{−ρt} c_t^{1−γ}/(1 − γ) dt, eq. (3), pdf p. 8, and run intermediaries
 * whose return is r_t dt + α^I_t(dR_t − r_t dt), eq. (4); households put at most m times the specialists' wealth w_t
 * into them, H_t ≤ m w_t, eq. (5), pdf p. 9. The specialist's problem is eq. (6) and the households' eqs. (7)–(10),
 * pdf pp. 12–14: households are log, consume ρ w^h_t, earn labour income l D_t, and a share λ of them only hold
 * bonds. Markets clear by eqs. (11)–(12), and w_t + w^h_t = P_t, pdf pp. 14–15 (the worked example with m = 1 is on
 * pdf pp. 15–16).
 *
 * The state is household wealth scaled by dividends, y_t = w^h_t/D_t, and P_t = D_t F(y_t), eq. (13). Specialists
 * consume c_t = D_t(1 + l − ρ y_t), eq. (14), and price the asset: E_t[dR_t] − r_t dt = γ Cov_t(dc_t/c_t, dR_t),
 * eq. (15), with r_t from eq. (16), pdf pp. 16–17. When the constraint binds, α^h = m(F − y)/((1 − λ)y) and
 * α^I = F/((1 + m)(F − y)), eqs. (17)–(18); otherwise α^h = 1 and α^I = F/(F − λy), eq. (19), pdf pp. 17–18.
 * The cut-off solves y^c = m F(y^c)/(1 + m − λ), pdf p. 18. The paper's text there says the constraint binds for
 * y < y^c, but its condition (1 − λ)w^h_t ≥ m w_t holds for large y, and Appendix A (pdf p. 49) puts the
 * unconstrained region at 0 < y ≤ y^c: the constraint binds above y^c, where the capital share w/P = (F − y)/F is
 * below (1 − λ)/(1 + m − λ). Specialist consumption is positive only below y^b = (1 + l)/ρ, where F(y^b) = y^b,
 * eq. (20), pdf pp. 18–19.
 *
 * Appendix A, pdf pp. 47–49: dy = μ_y dt + σ_y dZ, eq. (21); the household holds θ_s shares and θ̂_b D in bonds,
 * eqs. (23)–(25), with θ_s = (1 − λ)y/(F − λy), θ̂_b = λy(F − y)/(F − λy) unconstrained and θ_s = m/(1 + m),
 * θ̂_b = y − mF/(1 + m) constrained; σ_y = −θ̂_b σ G and μ_y = G[θ_s + l + (r + σ² − g)θ̂_b − ρy + ½θ_s F''σ_y²],
 * with G = 1/(1 − θ_s F'). The ODE (26) for F follows. At y = 0, F(0) = (1 + F'(0) l)/(ρ + g(γ − 1) + γ(1 − γ)σ²/2
 * − lγρ/(1 + l)), eq. (27), which needs the denominator positive, restriction (28).
 *
 * Here the ODE is not typed out as eq. (26). At each (y, F, F') the code solves the three equations it combines,
 * all linear in (F'', μ_y, r): the drift of y above, the interest rate (16) and the Euler equation (15) written as
 * μ_R − r = γσ_c σ_R, with σ_c = σ − ρσ_y/(1 + l − ρy) the volatility of dc/c and σ_R = σ + σ_y F'/F that of dR.
 * At y = 0 that system gives eq. (27) exactly.
 */
import { dormandPrince } from '../math/ode';
import { normalRng } from '../math/rng';
import { bisection } from '../math/rootFind';

/** Parameters of the economy, a year as the unit of time. */
export interface HkParams {
  /** m, the most households invest per unit of specialist wealth, eq. (5); the paper's intermediation multiplier. */
  m: number;
  /** λ, the share of households that hold only bonds (the paper's debt ratio), in [0, 1). */
  lambda: number;
  /** g, mean dividend growth, a decimal a year. */
  g: number;
  /** σ, dividend volatility, a decimal a year. */
  sigma: number;
  /** ρ, the time-discount rate of specialists and households, a decimal a year. */
  rho: number;
  /** γ, the specialists' relative risk aversion. */
  gamma: number;
  /** l, household labour income per unit of dividend. */
  l: number;
}

/**
 * Table 2, pdf p. 23: m = 4, λ = 0.6, g = 1.84%, σ = 9%, ρ = 5%, γ = 2 and l = 1.3, rates a year. They meet
 * restriction (28): `hkRestriction(hkParams)` = 0.00378 > 0.
 */
export const hkParams: Readonly<HkParams> = Object.freeze({ m: 4, lambda: 0.6, g: 0.0184, sigma: 0.09, rho: 0.05, gamma: 2, l: 1.3 });

/**
 * The left side of restriction (28), pdf p. 49, a decimal a year: ρ + g(γ − 1) + γ(1 − γ)σ²/2 − lγρ/(1 + l).
 * It must be positive for the price–dividend ratio F(0) of eq. (27) to be finite; the paper states it on pdf p. 23.
 */
export function hkRestriction(params: HkParams): number {
  const { g, sigma, rho, gamma, l } = params;
  return rho + g * (gamma - 1) + (gamma * (1 - gamma) * sigma ** 2) / 2 - (l * gamma * rho) / (1 + l);
}

function requireParams(params: HkParams): void {
  const { m, lambda, g, sigma, rho, gamma, l } = params;
  if (![m, lambda, g, sigma, rho, gamma, l].every(Number.isFinite)) throw new RangeError('Expected finite parameters');
  if (!(m > 0 && sigma > 0 && rho > 0 && gamma > 0 && l > 0)) throw new RangeError('m, σ, ρ, γ and l must be positive');
  if (!(lambda >= 0 && lambda < 1)) throw new RangeError('λ must lie in [0, 1)');
  if (!(hkRestriction(params) > 0)) throw new RangeError('Restriction (28) fails: F(0) is not finite');
}

/** Everything the model implies at one state y_t; rates, premia and volatilities are decimals a year. */
export interface HkState {
  /** y = w^h/D, household wealth scaled by dividends. */
  y: number;
  /** F(y) = P/D, the price–dividend ratio, and its first two derivatives in y. */
  F: number;
  dF: number;
  d2F: number;
  /** True when the equity constraint (5) binds, y > y^c. */
  constrained: boolean;
  /** θ_s, shares held by the households, and θ̂_b, their bonds per unit of dividend, eqs. (24)–(25). */
  thetaS: number;
  thetaB: number;
  /** α^I, the intermediary's (and specialist's) portfolio share in the risky asset, eqs. (18)–(19). */
  alphaI: number;
  /** α^h, the risky-asset household's share of wealth in the intermediary, eq. (17), or 1. */
  alphaH: number;
  /** μ_y and σ_y, drift and diffusion of y, eq. (21), per year. */
  muY: number;
  sigmaY: number;
  /** r, the interest rate, eq. (16). */
  interestRate: number;
  /** E_t[dR_t]/dt − r_t = γσ_cσ_R, eq. (15). */
  riskPremium: number;
  /** σ_R, the volatility of the risky asset's return (of its excess return: r is locally riskless). */
  volatility: number;
  /** The Sharpe ratio, riskPremium/volatility. */
  sharpe: number;
  /** w/P = (F − y)/F, specialist wealth as a share of the assets intermediaries hold, pdf p. 24. */
  capitalShare: number;
  /** (α^I − 1)/α^I, the intermediary's debt over its assets (Table 3's debt/assets ratio). */
  debtToAssets: number;
}

/**
 * The state at (y, F, F'). Without `d2F` it solves for F'' from the ODE, which is singular at y = 0 and y = y^b;
 * with `d2F` (the line below ε, where F'' = 0) it takes that value.
 */
function stateAt(p: HkParams, y: number, F: number, dF: number, d2F?: number): HkState {
  const { m, lambda, g, sigma, rho, gamma, l } = p;
  const x = 1 + l - rho * y; // c/D, eq. (14)
  const constrained = (1 - lambda) * y > m * (F - y);
  const alphaH = constrained ? (m * (F - y)) / ((1 - lambda) * y) : 1;
  const alphaI = constrained ? F / ((1 + m) * (F - y)) : F / (F - lambda * y);
  const thetaS = constrained ? m / (1 + m) : ((1 - lambda) * y) / (F - lambda * y);
  const thetaB = y - thetaS * F; // eq. (25)
  const G = 1 / (1 - thetaS * dF);
  const sigmaY = -thetaB * sigma * G;
  const sigmaC = sigma - (rho * sigmaY) / x;
  const sigmaR = sigma + (dF * sigmaY) / F;
  // r = a0 + a1 μ_y, eq. (16) with E[dc/c]/dt = g − ρ(μ_y + σσ_y)/x.
  const a1 = (-gamma * rho) / x;
  const a0 = rho + gamma * g - (gamma * rho * sigma * sigmaY) / x - 0.5 * gamma * (gamma + 1) * sigmaC ** 2;
  // μ_y = c0 + c1 F'', the drift of y with r substituted.
  const den = 1 - G * thetaB * a1;
  const c0 = (G * (thetaS + l + (sigma ** 2 - g) * thetaB - rho * y + thetaB * a0)) / den;
  const c1 = (0.5 * G * thetaS * sigmaY ** 2) / den;
  // Euler equation: g + (F'/F)(μ_y + σσ_y) + ½(F''/F)σ_y² + 1/F − r = γσ_cσ_R.
  const premium = gamma * sigmaC * sigmaR;
  const q = dF / F - a1;
  const curvature = d2F ?? (premium - g - 1 / F - (dF / F) * sigma * sigmaY + a0 - q * c0) / (q * c1 + (0.5 * sigmaY ** 2) / F);
  const muY = c0 + c1 * curvature;
  const interestRate = a0 + a1 * muY;
  return {
    y, F, dF, d2F: curvature, constrained, thetaS, thetaB, alphaI, alphaH, muY, sigmaY, interestRate,
    riskPremium: premium, volatility: Math.abs(sigmaR), sharpe: premium / Math.abs(sigmaR),
    capitalShare: (F - y) / F, debtToAssets: (alphaI - 1) / alphaI,
  };
}

export interface HkSolveOptions {
  /** ε: below it F is the line from (0, F(0)) to (ε, F(ε)), as on pdf p. 50; 0.1 by default, the paper's value. */
  lowerOffset?: number;
  /** η: F(y^b − η) = y^b − η stands in for F(y^b) = y^b; 1e-4 by default (the paper uses 0.001). */
  upperOffset?: number;
  /** Intervals of the equally spaced grid on [ε, y^b − η]; 4000 by default. */
  gridSize?: number;
  /** Relative and absolute tolerance per step of the ODE solver; 1e-10 by default. */
  tolerance?: number;
}

/** The solved economy. */
export interface HkSolution {
  params: Readonly<HkParams>;
  /** y^b = (1 + l)/ρ, pdf p. 19. */
  upperBoundary: number;
  /** F(0) of eq. (27) and the slope F'(0) = (F(ε) − F(0))/ε that the shooting found. */
  lowerValue: number;
  lowerSlope: number;
  /** y^c, where the constraint starts to bind, and the capital share w/P there, (1 − λ)/(1 + m − λ). */
  cutoff: number;
  cutoffShare: number;
  /** The grid on [ε, y^b − η], with F and F' at each point. */
  y: readonly number[];
  F: readonly number[];
  dF: readonly number[];
  /** F at any y in [0, y^b]: the line below ε, cubic Hermite on the grid, and the line with slope F'(y^b − η) above it. */
  priceDividend: (y: number) => number;
  /** The state at any y in [0, y^b − η]. */
  state: (y: number) => HkState;
  /** The y at which w/P equals `share`, in ((F(y^b − η) − y^b + η)/F(y^b − η), 1]; w/P falls strictly in y (pdf pp. 49–50). */
  yAtShare: (share: number) => number;
}

const solutions = new Map<string, HkSolution>();
const CACHE_SIZE = 8;

/**
 * Solves for the price–dividend ratio F(y) on [0, y^b] and every quantity of `HkState` as a function of y.
 *
 * Method (pdf p. 50, "forward shooting and line connecting"): for a trial F(0), the slope F'(0) follows from eq. (27),
 * F is the line F(0) + F'(0)y up to ε, and the adaptive Dormand–Prince solver carries (F, F') from ε to y^b − η.
 * Bisection on F(0) sets F(y^b − η) = y^b − η, which stands in for F(y^b) = y^b, eq. (20); F'(y^b − η) then comes
 * out close to 1, as pdf p. 49 says it must (1 − F' is about 6e-5 at Table 2's values). The bracket starts at
 * [y^b, 2y^b] and doubles its top until the end value changes sign.
 * Limits: (i) below ε the line is not the ODE's solution, so quantities there are approximate; the stationary
 * distribution puts no weight there (w/P > 0.99; on 100 000 seeded years w/P stayed below 0.6). (ii) Above y^b − η
 * the solution is a line; the economy never reaches y^b (pdf p. 19) and paths stop at y^b − η. (iii) Between grid
 * points F and F' are cubic Hermite interpolants, and F'' comes from the ODE at the interpolated (y, F, F'), so it
 * is accurate to about the solver's tolerance away from y^b and degrades as 1 + l − ρy → 0. The paper reports ODE
 * errors of 3e-5 with ε = 0.1 and η = 0.001.
 *
 * Results are cached for the last few parameter and option sets, as the widgets call this on every slider move;
 * the arrays returned are frozen.
 */
export function solveHk(params: HkParams = hkParams, options: HkSolveOptions = {}): HkSolution {
  requireParams(params);
  const { lowerOffset: eps = 0.1, upperOffset: eta = 1e-4, gridSize = 4000, tolerance = 1e-10 } = options;
  const { m, lambda, g, sigma, rho, gamma, l } = params;
  const key = JSON.stringify([m, lambda, g, sigma, rho, gamma, l, eps, eta, gridSize, tolerance]);
  const cached = solutions.get(key);
  if (cached) return cached;
  const p: Readonly<HkParams> = Object.freeze({ ...params });
  const yb = (1 + p.l) / p.rho;
  const top = yb - eta;
  if (!(eps > 0 && eta > 0 && eps < top)) throw new RangeError('Need 0 < ε < y^b − η');
  if (!Number.isSafeInteger(gridSize) || gridSize < 2) throw new RangeError('gridSize must be an integer of at least 2');
  const D0 = hkRestriction(p);
  const rhs = (y: number, u: readonly number[]) => [u[1], stateAt(p, y, u[0], u[1]).d2F];
  const slopeAt = (F0: number) => (F0 * D0 - 1) / p.l; // eq. (27) solved for F'(0)
  const shoot = (F0: number, grid?: number[]) => {
    const slope = slopeAt(F0);
    return dormandPrince(rhs, [F0 + eps * slope, slope], eps, top, { rtol: tolerance, atol: tolerance, maxSteps: 200_000, grid });
  };
  // F − y where the path ends; a path that stops early (F' blows up) is scored where it stopped.
  const miss = (F0: number) => {
    const s = shoot(F0);
    return s.uEnd[0] - s.xEnd;
  };
  let lo = yb;
  let hi = 2 * yb;
  while (miss(lo) > 0) {
    lo /= 2;
    if (lo < 1e-6) throw new Error('solveHk: no bracket for F(0)');
  }
  while (miss(hi) < 0) {
    hi *= 2;
    if (hi > 1e8) throw new Error('solveHk: no bracket for F(0)');
  }
  const lowerValue = bisection(miss, lo, hi, { tol: 1e-9 });
  const h = (top - eps) / gridSize;
  const ys = Array.from({ length: gridSize + 1 }, (_, i) => (i === gridSize ? top : eps + i * h));
  const solved = shoot(lowerValue, ys);
  if (!solved.completed) throw new Error('solveHk: the ODE solver stopped before y^b − η');
  const Fs = solved.u.map((u) => u[0]);
  const dFs = solved.u.map((u) => u[1]);
  const d2Fs = ys.map((y, i) => stateAt(p, y, Fs[i], dFs[i]).d2F);
  const lowerSlope = slopeAt(lowerValue);
  const hermite = (y: number): [number, number] => {
    const i = Math.min(gridSize - 1, Math.max(0, Math.floor((y - eps) / h)));
    const H = ys[i + 1] - ys[i];
    const t = (y - ys[i]) / H;
    const [h00, h10, h01, h11] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2];
    return [
      h00 * Fs[i] + h10 * H * dFs[i] + h01 * Fs[i + 1] + h11 * H * dFs[i + 1],
      h00 * dFs[i] + h10 * H * d2Fs[i] + h01 * dFs[i + 1] + h11 * H * d2Fs[i + 1],
    ];
  };
  const requireY = (y: number, upper: number) => {
    if (!(Number.isFinite(y) && y >= 0 && y <= upper)) throw new RangeError(`y must lie in [0, ${upper}]`);
  };
  const priceDividend = (y: number) => {
    requireY(y, yb);
    if (y <= eps) return lowerValue + lowerSlope * y;
    if (y >= top) return Fs[gridSize] + dFs[gridSize] * (y - top);
    return hermite(y)[0];
  };
  const state = (y: number) => {
    requireY(y, top);
    if (y <= eps) return stateAt(p, y, lowerValue + lowerSlope * y, lowerSlope, 0);
    const [F, dF] = hermite(y);
    return stateAt(p, y, F, dF);
  };
  const share = (y: number) => 1 - y / priceDividend(y);
  const minShare = share(top);
  const yAtShare = (s: number) => {
    if (!(Number.isFinite(s) && s >= minShare && s <= 1)) throw new RangeError(`w/P must lie in [${minShare}, 1]`);
    return s === 1 ? 0 : bisection((y) => share(y) - s, 0, top, { tol: 1e-13 * yb });
  };
  const cutoff = bisection((y) => (1 - p.lambda) * y - p.m * (priceDividend(y) - y), eps, top, { tol: 1e-13 * yb });
  const solution: HkSolution = Object.freeze({
    params: p, upperBoundary: yb, lowerValue, lowerSlope, cutoff, cutoffShare: share(cutoff),
    y: Object.freeze(ys), F: Object.freeze(Fs), dF: Object.freeze(dFs), priceDividend, state, yAtShare,
  });
  if (solutions.size >= CACHE_SIZE) solutions.delete(solutions.keys().next().value as string);
  solutions.set(key, solution);
  return solution;
}

/** The exact premium at y beside its approximation, both decimals a year. */
export interface PremiumApprox {
  /** γ α^I σ_R², which takes the shock to dc/c to be that to the specialist's wealth, α^I σ_R dZ. */
  approximate: number;
  /** γσ_cσ_R, eq. (15). */
  exact: number;
}

/**
 * The risk premium at the state y, exactly and by the approximation of pdf pp. 24–25. The paper's step is
 * Var_t(dc_t/c_t) ≈ (α^I_t)² Var_t(dR_t): to first order the specialist's consumption moves with the specialist's
 * wealth, whose return loads α^I_t on dR_t. Then Cov_t(dc_t/c_t, dR_t) ≈ α^I_t Var_t(dR_t), and the premium γ Cov_t
 * is about γ α^I_t Var_t(dR_t)/dt. The paper prints γ(α^I_t)² Var_t(dR_t), which squares α^I once too often: at Table 2's
 * values it gives about 7% a year at w/P = 0.15, where the exact premium is 3.2%. Either way the premium rises with
 * α^I_t while the return variance stays nearly flat, which is the paper's point.
 */
export function riskPremiumApprox(y: number, solution: HkSolution): PremiumApprox {
  const s = solution.state(y);
  return { approximate: solution.params.gamma * s.alphaI * s.volatility ** 2, exact: s.riskPremium };
}

/** A monthly path: dates t = 0, 1/12, …, in years, with one entry per date in every array. */
export interface HkPath {
  t: number[];
  y: number[];
  /** w/P, the capital share. */
  capitalShare: number[];
  riskPremium: number[];
  sharpe: number[];
  interestRate: number[];
  constrained: boolean[];
}

export interface HkSimulationOptions {
  /** Years simulated, in months of 1/12 year; 100 by default. */
  years?: number;
  /** Starting state y_0; y^c by default, as on pdf p. 24. */
  y0?: number;
  /** Options passed to `solveHk`. */
  solve?: HkSolveOptions;
}

/**
 * One Euler step of dy = μ_y dt + σ_y dW from the state s over dt, kept inside (0, y^b − η). A step that would
 * leave is split into two half steps, each taking half of dW, and so on. Near y^b the drift diverges like
 * −1/(1 + l − ρy) (pdf p. 51), so a whole month's step there overshoots past 0. Limits: halving dW is not a Brownian
 * bridge, and after 40 halvings the step is clamped to the interval. Splitting is rare at Table 2's values; on 50 000
 * seeded years, four or thirty equal steps a month moved the region averages of the premium by less than
 * 0.03 percentage points and the unconstrained share by about one point, its seed-to-seed noise.
 */
function eulerStep(solution: HkSolution, s: HkState, dt: number, dW: number, depth = 0): HkState {
  const top = solution.y[solution.y.length - 1];
  const next = s.y + s.muY * dt + s.sigmaY * dW;
  if (next > 0 && next < top) return solution.state(next);
  if (depth === 40) return solution.state(Math.min(Math.max(next, 0), top));
  const half = eulerStep(solution, s, dt / 2, dW / 2, depth + 1);
  return eulerStep(solution, half, dt / 2, dW / 2, depth + 1);
}

/** A month's step, dt = 1/12 year, with the standard normal draw z. */
function monthStep(solution: HkSolution, s: HkState, z: number): HkState {
  return eulerStep(solution, s, 1 / 12, Math.sqrt(1 / 12) * z);
}

function pathFrom(states: HkState[]): HkPath {
  return {
    t: states.map((_, i) => i / 12),
    y: states.map((s) => s.y),
    capitalShare: states.map((s) => s.capitalShare),
    riskPremium: states.map((s) => s.riskPremium),
    sharpe: states.map((s) => s.sharpe),
    interestRate: states.map((s) => s.interestRate),
    constrained: states.map((s) => s.constrained),
  };
}

function requireMonths(years: number): number {
  const months = Math.round(12 * years);
  if (!(Number.isFinite(years) && years > 0 && Math.abs(12 * years - months) < 1e-9)) {
    throw new RangeError('years must be a positive whole number of months');
  }
  return months;
}

/** A seeded monthly path of y_t from `normalRng(seed)`, with w/P, the premium, the Sharpe ratio, r and the region. */
export function simulateHk(seed: number, params: HkParams = hkParams, options: HkSimulationOptions = {}): HkPath {
  const { years = 100, solve } = options;
  const months = requireMonths(years);
  const solution = solveHk(params, solve);
  const draw = normalRng(seed);
  const states = [solution.state(options.y0 ?? solution.cutoff)];
  for (let n = 0; n < months; n++) states.push(monthStep(solution, states[n], draw()));
  return pathFrom(states);
}

/** Averages over months, rates and ratios as decimals a year. */
export interface HkAverages {
  riskPremium: number;
  sharpe: number;
  interestRate: number;
  /** σ_R, the return volatility. */
  volatility: number;
  debtToAssets: number;
}

export interface HkStationary {
  /** Edges of the w/P bins, bins + 1 of them from 0 to 1, and the share of months in each bin. */
  edges: number[];
  shares: number[];
  /**
   * Share of months in the unconstrained region (Table 3's probability). Table 3 (pdf p. 29) prints 64.45% for
   * m = 4 and the text below it says 66.45%. The table's 64.45 and 33.55 sum to 98, and with 66.45% as the weight its
   * region averages give its unconditional ones (50.26% and 65.24% debt/assets average to 55.29%), so the text's
   * figure looks right; the tests still compare with the table's.
   */
  unconstrainedShare: number;
  /** Averages over all months, the unconstrained months and the constrained months (Table 3, Panel A). */
  all: HkAverages;
  unconstrained: HkAverages;
  constrained: HkAverages;
  /** Share of months with a premium above 3%, 6%, 9% and 12% (Table 3, Panel B's thresholds). */
  premiumAbove: { threshold: number; share: number }[];
  /** Months averaged, after the burn-in. */
  months: number;
}

export interface HkStationaryOptions {
  /** Seed of the path; 1 by default. */
  seed?: number;
  /** Years kept; 100 000 by default. */
  years?: number;
  /** Years dropped first, from y_0 = y^c; 1000 by default, as on pdf p. 24. */
  burnIn?: number;
  /** Bins of w/P on [0, 1]; 100 by default. */
  bins?: number;
  solve?: HkSolveOptions;
}

/**
 * The long-run distribution of w/P and the averages of Table 3, Panel A, from one long seeded monthly path (not the
 * Kolmogorov forward equation). The paper averages years 1000–5000 of 5000 paths (pdf p. 24), 20 million years in
 * all; one path of 100 000 years leaves seed-to-seed noise of about a point in the unconstrained share.
 */
export function stationaryDistribution(params: HkParams = hkParams, options: HkStationaryOptions = {}): HkStationary {
  const { seed = 1, years = 100_000, burnIn = 1000, bins = 100, solve } = options;
  const months = requireMonths(years);
  const burn = burnIn === 0 ? 0 : requireMonths(burnIn);
  if (!Number.isSafeInteger(bins) || bins < 1) throw new RangeError('bins must be a positive integer');
  const solution = solveHk(params, solve);
  const draw = normalRng(seed);
  const thresholds = [0.03, 0.06, 0.09, 0.12];
  const zero = () => ({ n: 0, riskPremium: 0, sharpe: 0, interestRate: 0, volatility: 0, debtToAssets: 0 });
  const sums = { unconstrained: zero(), constrained: zero() };
  const counts = new Array<number>(bins).fill(0);
  const above = thresholds.map(() => 0);
  let s = solution.state(solution.cutoff);
  for (let n = 0; n < burn + months; n++) {
    if (n >= burn) {
      const sum = s.constrained ? sums.constrained : sums.unconstrained;
      sum.n++;
      sum.riskPremium += s.riskPremium;
      sum.sharpe += s.sharpe;
      sum.interestRate += s.interestRate;
      sum.volatility += s.volatility;
      sum.debtToAssets += s.debtToAssets;
      counts[Math.min(bins - 1, Math.floor(s.capitalShare * bins))]++;
      thresholds.forEach((c, k) => { if (s.riskPremium > c) above[k]++; });
    }
    s = monthStep(solution, s, draw());
  }
  const fields = ['riskPremium', 'sharpe', 'interestRate', 'volatility', 'debtToAssets'] as const;
  const mean = (...parts: ReturnType<typeof zero>[]): HkAverages => {
    const n = parts.reduce((t, q) => t + q.n, 0);
    return Object.fromEntries(fields.map((f) => [f, n ? parts.reduce((t, q) => t + q[f], 0) / n : NaN])) as unknown as HkAverages;
  };
  return {
    edges: Array.from({ length: bins + 1 }, (_, i) => i / bins),
    shares: counts.map((c) => c / months),
    unconstrainedShare: sums.unconstrained.n / months,
    all: mean(sums.unconstrained, sums.constrained),
    unconstrained: mean(sums.unconstrained),
    constrained: mean(sums.constrained),
    premiumAbove: thresholds.map((threshold, k) => ({ threshold, share: above[k] / months })),
    months,
  };
}

/** A capital shock: the state just before it and the monthly path from the moment after it. */
export interface HkShockPath extends HkPath {
  before: HkState;
}

/**
 * Intermediary equity takes a one-time loss that lowers w/P from `startShare` to `startShare − shock`, then the
 * economy runs for `years`: with no further shocks (dZ = 0, the drift alone) by default, or with seeded shocks from
 * `normalRng(seed)`. The path's first entry, at t = 0, is the state just after the loss. Defaults: from w/P = 0.15,
 * near the median of the stationary distribution, a loss of 0.10 to w/P = 0.05, deep in the constrained region,
 * over 20 years, at Table 2's parameters.
 */
export function capitalShockPath(params: HkParams = hkParams, startShare = 0.15, shock = 0.1, years = 20, seed?: number): HkShockPath {
  if (!(Number.isFinite(shock) && shock >= 0 && startShare - shock > 0)) throw new RangeError('Need 0 ≤ shock < startShare');
  const months = requireMonths(years);
  const solution = solveHk(params);
  const before = solution.state(solution.yAtShare(startShare));
  const draw = seed === undefined ? () => 0 : normalRng(seed);
  const states = [solution.state(solution.yAtShare(startShare - shock))];
  for (let n = 0; n < months; n++) states.push(monthStep(solution, states[n], draw()));
  return { before, ...pathFrom(states) };
}
