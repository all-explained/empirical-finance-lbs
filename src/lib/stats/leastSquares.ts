import { arithmeticMean } from '../finance/returns';

/**
 * The pieces of least squares with one regressor, y_t = a + b x_t + ε_t, written out term by term so that a
 * chapter can draw each formula. `ols` in ./ols.ts is the general estimator; these helpers give the same slope,
 * intercept and standard errors (the tests check that) through the sums the chapter writes by hand.
 */

function requireSample(x: readonly number[], y: readonly number[]): void {
  if (x.length !== y.length) throw new RangeError('x and y must have equal lengths');
  if (x.length < 3) throw new RangeError('Least squares with an intercept needs at least three observations');
  if (![...x, ...y].every(Number.isFinite)) throw new RangeError('Expected finite numbers');
}

/** Sums of one-regressor least squares: means, S_xx = Σ(x − x̄)², S_xy = Σ(x − x̄)(y − ȳ), S_yy = Σ(y − ȳ)². */
export function deviationSums(x: readonly number[], y: readonly number[]) {
  requireSample(x, y);
  const xBar = arithmeticMean(x);
  const yBar = arithmeticMean(y);
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  x.forEach((value, t) => {
    sxx += (value - xBar) ** 2;
    sxy += (value - xBar) * (y[t] - yBar);
    syy += (y[t] - yBar) ** 2;
  });
  if (sxx === 0) throw new RangeError('x does not vary');
  return { xBar, yBar, sxx, sxy, syy };
}

/** The line with slope b through the point of means, a = ȳ − b x̄, its residuals and their sum of squares.
 * For each b this a minimises the sum of squares, so sse(b) is the profile the slope is chosen on. */
export function lineThroughMeans(x: readonly number[], y: readonly number[], b: number) {
  const { xBar, yBar } = deviationSums(x, y);
  const a = yBar - b * xBar;
  const residuals = y.map((value, t) => value - a - b * x[t]);
  return { a, residuals, sse: residuals.reduce((sum, e) => sum + e * e, 0) };
}

/** OLS slope S_xy/S_xx and intercept ȳ − b̂ x̄. */
export function slopeAndIntercept(x: readonly number[], y: readonly number[]) {
  const { xBar, yBar, sxx, sxy } = deviationSums(x, y);
  const slope = sxy / sxx;
  return { slope, intercept: yBar - slope * xBar };
}

/** Products (x_t − x̄)(y_t − ȳ): signed rectangles whose sum is S_xy. */
export function crossProducts(x: readonly number[], y: readonly number[]): number[] {
  const { xBar, yBar } = deviationSums(x, y);
  return x.map((value, t) => (value - xBar) * (y[t] - yBar));
}

/** Weights w_t = (x_t − x̄)/S_xx with b̂ = b + Σ w_t ε_t: the slope is the truth plus a weighted sum of errors. */
export function slopeWeights(x: readonly number[]): number[] {
  const { xBar, sxx } = deviationSums(x, x);
  return x.map((value) => (value - xBar) / sxx);
}

/** Share of Σ w_t² carried by the months with the largest |w_t|: the top `fraction` of them (rounded up). */
export function topWeightShare(weights: readonly number[], fraction: number): number {
  if (!(fraction > 0 && fraction <= 1)) throw new RangeError('fraction must be in (0, 1]');
  const squares = weights.map((w) => w * w).sort((p, q) => q - p);
  const top = squares.slice(0, Math.ceil(fraction * squares.length)).reduce((sum, v) => sum + v, 0);
  return top / squares.reduce((sum, v) => sum + v, 0);
}

/**
 * The two noise levels behind the slope's standard errors, with K = 2 coefficients.
 * classical: σ̂ = √(Σ ε̂²/(T − 2)), the same noise in every month, so se = σ̂/√S_xx.
 * white: √(Σ (x − x̄)² ε̂² / S_xx), the noise averaged with weights (x − x̄)², so se = white/√S_xx (HC0).
 * Their ratio is se_White/se_classical exactly, which is why one picture shows both.
 */
export function noiseLevels(x: readonly number[], residuals: readonly number[]) {
  requireSample(x, residuals);
  const { xBar, sxx } = deviationSums(x, x);
  const sse = residuals.reduce((sum, e) => sum + e * e, 0);
  const weighted = x.reduce((sum, value, t) => sum + (value - xBar) ** 2 * residuals[t] ** 2, 0);
  const classical = Math.sqrt(sse / (x.length - 2));
  const white = Math.sqrt(weighted / sxx);
  return {
    classical,
    white,
    ratio: white / classical,
    seClassical: classical / Math.sqrt(sxx),
    seWhite: white / Math.sqrt(sxx),
  };
}

/** R² = 1 − SSE/SST, with SST = Σ(y − ȳ)² = Σ(ŷ − ȳ)² + SSE at the OLS line. */
export function rSquaredParts(x: readonly number[], y: readonly number[]) {
  const { syy } = deviationSums(x, y);
  const { slope } = slopeAndIntercept(x, y);
  const { sse } = lineThroughMeans(x, y, slope);
  return { sst: syy, sse, explained: syy - sse, r2: 1 - sse / syy };
}

/** t-statistic (b̂ − b₀)/se: how many standard errors b̂ lies from the hypothesised b₀. */
export function tStatistic(estimate: number, hypothesis: number, standardError: number): number {
  if (!(standardError > 0)) throw new RangeError('The standard error must be positive');
  return (estimate - hypothesis) / standardError;
}
