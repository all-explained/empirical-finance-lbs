// SDF pricing on a finite set of states. Each argument is a list with one value per
// state, weighted by the state probabilities. Moments are population moments, not
// sample estimates. Returns are decimals, and R^f is the net rate, as in the style guide.
function requireFinite(value: number): void {
  if (!Number.isFinite(value)) throw new RangeError('Expected a finite number');
}

function requireStates(probabilities: readonly number[], ...series: (readonly number[])[]): void {
  if (probabilities.length === 0) throw new RangeError('Need at least one state');
  if (series.some((values) => values.length !== probabilities.length)) {
    throw new RangeError('Every state needs one value and one probability');
  }
  series.flat().forEach(requireFinite);
  probabilities.forEach(requireFinite);
  if (probabilities.some((p) => p < 0)) throw new RangeError('Probabilities must be nonnegative');
  const total = probabilities.reduce((sum, p) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-9) throw new RangeError('Probabilities must sum to one');
}

function expectation(values: readonly number[], probabilities: readonly number[]): number {
  return values.reduce((sum, value, s) => sum + probabilities[s] * value, 0);
}

function covariance(x: readonly number[], y: readonly number[], probabilities: readonly number[]): number {
  const meanX = expectation(x, probabilities);
  const meanY = expectation(y, probabilities);
  return expectation(x.map((value, s) => (value - meanX) * (y[s] - meanY)), probabilities);
}

/** Power-utility SDF M = β G^(-γ), where G = C_{t+1}/C_t is gross consumption growth. */
export function crraSdf(beta: number, gamma: number, consumptionGrowth: number): number {
  [beta, gamma, consumptionGrowth].forEach(requireFinite);
  if (beta <= 0) throw new RangeError('Time discount factor must be positive');
  if (consumptionGrowth <= 0) throw new RangeError('Gross consumption growth must be positive');
  return beta * consumptionGrowth ** -gamma;
}

/** Price p = E[M x] of a payoff x. */
export function price(payoff: readonly number[], sdf: readonly number[], probabilities: readonly number[]): number {
  requireStates(probabilities, payoff, sdf);
  return expectation(payoff.map((x, s) => x * sdf[s]), probabilities);
}

/** Net risk-free rate R^f = 1/E[M] - 1, since a riskless unit payoff costs E[M]. */
export function riskFreeRate(sdf: readonly number[], probabilities: readonly number[]): number {
  requireStates(probabilities, sdf);
  const meanSdf = expectation(sdf, probabilities);
  if (meanSdf <= 0) throw new RangeError('E[M] must be positive');
  return 1 / meanSdf - 1;
}

/** E[R^e] = -(1 + R^f) Cov(M, R^e), from 0 = E[M R^e]. */
export function riskPremiumFromCovariance(
  sdf: readonly number[], excessReturn: readonly number[], probabilities: readonly number[],
): number {
  const grossRiskFree = 1 + riskFreeRate(sdf, probabilities);
  requireStates(probabilities, excessReturn);
  return -grossRiskFree * covariance(sdf, excessReturn, probabilities);
}

/** Hansen–Jagannathan bound σ(M)/E[M]: no excess return has a larger |Sharpe ratio|. */
export function hjBoundSharpe(sdfMean: number, sdfStd: number): number {
  [sdfMean, sdfStd].forEach(requireFinite);
  if (sdfMean <= 0) throw new RangeError('E[M] must be positive');
  if (sdfStd < 0) throw new RangeError('σ(M) must be nonnegative');
  return sdfStd / sdfMean;
}

/** Lowest admissible σ(M) at each E[M] on the grid, E[M] |SR|, for an asset with Sharpe ratio SR. */
export function hjRegion(meanGrid: readonly number[], sharpe: number): number[] {
  requireFinite(sharpe);
  return meanGrid.map((sdfMean) => {
    requireFinite(sdfMean);
    if (sdfMean <= 0) throw new RangeError('E[M] must be positive');
    return sdfMean * Math.abs(sharpe);
  });
}

/**
 * Beta representation E[R^e] = β λ_M, with β = Cov(R^e, M)/Var(M) and the price of
 * risk λ_M = -Var(M)/E[M]. β is the slope of R^e on M; it is the same for R and R^e.
 */
export function betaPricing(
  sdf: readonly number[], excessReturn: readonly number[], probabilities: readonly number[],
): { beta: number; lambda: number } {
  requireStates(probabilities, sdf, excessReturn);
  const sdfVariance = covariance(sdf, sdf, probabilities);
  if (sdfVariance === 0) throw new RangeError('Beta needs an SDF that varies across states');
  const meanSdf = expectation(sdf, probabilities);
  if (meanSdf <= 0) throw new RangeError('E[M] must be positive');
  return { beta: covariance(excessReturn, sdf, probabilities) / sdfVariance, lambda: -sdfVariance / meanSdf };
}

/** E[M] E[X] and Cov(M, X): the two parts of P = E[M X] = E[X]/(1 + R^f) + Cov(M, X). */
export function priceSplit(
  payoff: readonly number[], sdf: readonly number[], probabilities: readonly number[],
): { discounted: number; covariance: number } {
  requireStates(probabilities, payoff, sdf);
  return { discounted: expectation(sdf, probabilities) * expectation(payoff, probabilities), covariance: covariance(sdf, payoff, probabilities) };
}

/**
 * Each state's piece of Cov(x, y): π(s) (x(s) − E[x]) (y(s) − E[y]), with the deviations themselves.
 * The pieces add up to the covariance; a negative piece is a state where x and y sit on opposite sides of their means.
 */
export function covarianceTerms(
  x: readonly number[], y: readonly number[], probabilities: readonly number[],
): { dx: number[]; dy: number[]; terms: number[] } {
  requireStates(probabilities, x, y);
  const meanX = expectation(x, probabilities);
  const meanY = expectation(y, probabilities);
  const dx = x.map((v) => v - meanX);
  const dy = y.map((v) => v - meanY);
  return { dx, dy, terms: dx.map((d, s) => probabilities[s] * d * dy[s]) };
}

/** Power utility u(C) = C^{1−γ}/(1 − γ), and log C at γ = 1. */
export function powerUtility(consumption: number, gamma: number): number {
  [consumption, gamma].forEach(requireFinite);
  if (consumption <= 0) throw new RangeError('Consumption must be positive');
  return gamma === 1 ? Math.log(consumption) : consumption ** (1 - gamma) / (1 - gamma);
}

/** Marginal utility u'(C) = C^{−γ} of power utility. */
export function marginalUtility(consumption: number, gamma: number): number {
  [consumption, gamma].forEach(requireFinite);
  if (consumption <= 0) throw new RangeError('Consumption must be positive');
  return consumption ** -gamma;
}

/**
 * A saver who lives at t and t + 1, with income today and one income per state next period, buys ξ units of
 * an asset at a price, each unit paying one payoff per state (Chapter 8).
 */
export interface SavingProblem {
  delta: number;
  gamma: number;
  price: number;
  payoff: readonly number[];
  probabilities: readonly number[];
  incomeToday: number;
  incomeNext: readonly number[];
}

/** Consumption C_t = e_t − P ξ and C_{t+1}(s) = e_{t+1}(s) + X(s) ξ. */
export function savingConsumption(problem: SavingProblem, units: number): { today: number; next: number[] } {
  requireStates(problem.probabilities, problem.payoff, problem.incomeNext);
  return {
    today: problem.incomeToday - problem.price * units,
    next: problem.incomeNext.map((e, s) => e + problem.payoff[s] * units),
  };
}

/** Utility u(C_t) + δ E_t[u(C_{t+1})] at the holding ξ. */
export function savingUtility(problem: SavingProblem, units: number): number {
  const { today, next } = savingConsumption(problem, units);
  const later = next.map((c) => powerUtility(c, problem.gamma));
  return powerUtility(today, problem.gamma) + problem.delta * expectation(later, problem.probabilities);
}

/**
 * The two sides of the Euler equation at ξ: the cost P u'(C_t) of one more unit and its benefit
 * δ E_t[u'(C_{t+1}) X_{t+1}]. Utility rises with ξ while benefit > cost; they are equal at the best ξ.
 */
export function eulerSides(problem: SavingProblem, units: number): { cost: number; benefit: number } {
  const { today, next } = savingConsumption(problem, units);
  const { delta, gamma, price: p, payoff, probabilities } = problem;
  return {
    cost: p * marginalUtility(today, gamma),
    benefit: delta * expectation(next.map((c, s) => marginalUtility(c, gamma) * payoff[s]), probabilities),
  };
}

/** The investor's SDF M(s) = δ u'(C_{t+1}(s))/u'(C_t) at the holding ξ. */
export function investorSdf(problem: SavingProblem, units: number): number[] {
  const { today, next } = savingConsumption(problem, units);
  return next.map((c) => (problem.delta * marginalUtility(c, problem.gamma)) / marginalUtility(today, problem.gamma));
}

/** Holdings ξ that keep consumption positive at both dates: (lowest, highest), open at both ends. */
export function savingRange(problem: SavingProblem): [number, number] {
  const { price: p, payoff, incomeToday, incomeNext } = problem;
  if (p <= 0 || payoff.some((x) => x <= 0)) throw new RangeError('Price and payoffs must be positive');
  return [Math.max(...incomeNext.map((e, s) => -e / payoff[s])), incomeToday / p];
}

/**
 * The best holding ξ*: where the Euler equation holds, cost = benefit. Benefit − cost falls as ξ rises (u' falls),
 * so bisection on the open range finds the one root.
 */
export function optimalHolding(problem: SavingProblem): number {
  const [lo0, hi0] = savingRange(problem);
  let [lo, hi] = [lo0 + 1e-12 * (hi0 - lo0), hi0 - 1e-12 * (hi0 - lo0)];
  const gap = (units: number) => {
    const { cost, benefit } = eulerSides(problem, units);
    return benefit - cost;
  };
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
