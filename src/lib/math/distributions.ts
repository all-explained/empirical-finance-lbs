// The gamma and beta special functions and the F, chi-square and Student t distributions, for test p-values
// and Bayesian predictive distributions.
import { bisection } from './rootFind';

// Lanczos coefficients for g = 7, n = 9 (Godfrey's set); relative error below 1e-15 for x > 0.
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/** log Γ(x) for x > 0, by the Lanczos approximation (reflection Γ(x)Γ(1-x) = π/sin πx below 0.5). */
export function logGamma(x: number): number {
  if (!(x > 0)) throw new RangeError('logGamma: x must be positive');
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let sum = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) sum += LANCZOS[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(sum);
}

// Continued fraction for I_x(a, b) by the modified Lentz method (Numerical Recipes, section 6.4).
// It converges fast for x < (a + 1)/(a + b + 2); the caller uses symmetry otherwise.
function betaFraction(x: number, a: number, b: number): number {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - (a + b) * x / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  const step = (num: number): number => {
    d = 1 + num * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + num / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    return d * c;
  };
  for (let m = 1; m <= 10000; m++) {
    const m2 = 2 * m;
    // Even coefficient d_{2m}, then odd coefficient d_{2m+1}.
    step(m * (b - m) * x / ((a + m2 - 1) * (a + m2)));
    const delta = step(-(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1)));
    if (Math.abs(delta - 1) < 1e-15) return h;
  }
  throw new Error('regularizedBeta: continued fraction did not converge');
}

/** The regularized incomplete beta function I_x(a, b) = B(x; a, b)/B(a, b), for 0 ≤ x ≤ 1 and a, b > 0. */
export function regularizedBeta(x: number, a: number, b: number): number {
  if (!(a > 0 && b > 0)) throw new RangeError('regularizedBeta: a and b must be positive');
  if (!(x >= 0 && x <= 1)) throw new RangeError('regularizedBeta: x must lie in [0, 1]');
  if (x === 0 || x === 1) return x;
  // x^a (1-x)^b / (a B(a, b)) is the leading factor of the continued fraction.
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  if (x < (a + 1) / (a + b + 2)) return front * betaFraction(x, a, b) / a;
  // I_x(a, b) = 1 - I_{1-x}(b, a).
  return 1 - front * betaFraction(1 - x, b, a) / b;
}

function checkDegrees(d1: number, d2: number): void {
  if (!(d1 > 0 && d2 > 0)) throw new RangeError('F distribution: degrees of freedom must be positive');
}

/** P(F ≤ x) for F ~ F(d1, d2): I_{d1 x/(d1 x + d2)}(d1/2, d2/2). */
export function fCdf(x: number, d1: number, d2: number): number {
  checkDegrees(d1, d2);
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 0;
  if (x === Infinity) return 1;
  return regularizedBeta(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2);
}

/** P(F > x) = I_{d2/(d2 + d1 x)}(d2/2, d1/2), computed directly so small p-values keep their digits. */
export function fSurvival(x: number, d1: number, d2: number): number {
  checkDegrees(d1, d2);
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 1;
  if (x === Infinity) return 0;
  return regularizedBeta(d2 / (d2 + d1 * x), d2 / 2, d1 / 2);
}

// The regularized incomplete gamma functions P(a, x) and Q(a, x) = 1 - P(a, x) (Numerical Recipes,
// section 6.2): the series for P converges fast when x < a + 1, the continued fraction for Q otherwise.
function gammaSeries(a: number, x: number): number {
  let term = 1 / a;
  let sum = term;
  for (let n = 1; n <= 10000; n++) {
    term *= x / (a + n);
    sum += term;
    if (Math.abs(term) < Math.abs(sum) * 1e-16) return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  throw new Error('chi-square: series did not converge');
}

// Q(a, x) by the modified Lentz method.
function gammaFraction(a: number, x: number): number {
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let n = 1; n <= 10000; n++) {
    const an = -n * (n - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-16) return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  }
  throw new Error('chi-square: continued fraction did not converge');
}

function checkChiSquare(df: number): void {
  if (!(df > 0)) throw new RangeError('chi-square: degrees of freedom must be positive');
}

/** P(χ² ≤ x) for χ² with df degrees of freedom: the regularized lower incomplete gamma P(df/2, x/2). */
export function chiSquareCdf(x: number, df: number): number {
  checkChiSquare(df);
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 0;
  if (x === Infinity) return 1;
  const a = df / 2;
  return x / 2 < a + 1 ? gammaSeries(a, x / 2) : 1 - gammaFraction(a, x / 2);
}

/** P(χ² > x) = Q(df/2, x/2), computed directly in the upper tail so small p-values keep their digits. */
export function chiSquareSurvival(x: number, df: number): number {
  checkChiSquare(df);
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 1;
  if (x === Infinity) return 0;
  const a = df / 2;
  return x / 2 < a + 1 ? 1 - gammaSeries(a, x / 2) : gammaFraction(a, x / 2);
}

// The Student t distribution with ν degrees of freedom, location m and scale s: (x − m)/s has density
// Γ((ν+1)/2) / (Γ(ν/2) √(νπ)) · (1 + z²/ν)^{−(ν+1)/2}. It is the predictive distribution of a Bayesian regression
// (src/lib/stats/bayes.ts). Every ν must be finite: the normal limit ν → ∞ lives in normal.ts.
function checkStudentT(degrees: number, scale: number): void {
  if (!(degrees > 0 && Number.isFinite(degrees))) throw new RangeError('Student t: degrees of freedom must be positive and finite');
  if (!(scale > 0 && Number.isFinite(scale))) throw new RangeError('Student t: scale must be positive and finite');
}

/** Density of the Student t with `degrees` ν, `location` m and `scale` s at x. */
export function studentTPdf(x: number, degrees: number, location = 0, scale = 1): number {
  checkStudentT(degrees, scale);
  const z = (x - location) / scale;
  const logNorm = logGamma((degrees + 1) / 2) - logGamma(degrees / 2) - 0.5 * Math.log(degrees * Math.PI);
  return Math.exp(logNorm - ((degrees + 1) / 2) * Math.log1p(z * z / degrees)) / scale;
}

// P(T ≤ −|z|) = ½ I_{ν/(ν+z²)}(ν/2, ½) for the standard t: computed directly, so a far tail keeps its digits.
function studentTLowerTail(z: number, degrees: number): number {
  return 0.5 * regularizedBeta(degrees / (degrees + z * z), degrees / 2, 0.5);
}

/** P(X ≤ x) for X Student t with `degrees` ν, `location` m and `scale` s, through regularizedBeta. */
export function studentTCdf(x: number, degrees: number, location = 0, scale = 1): number {
  checkStudentT(degrees, scale);
  if (Number.isNaN(x)) return NaN;
  const z = (x - location) / scale;
  if (z === -Infinity) return 0;
  if (z === Infinity) return 1;
  const tail = studentTLowerTail(z, degrees);
  return z <= 0 ? tail : 1 - tail;
}

/**
 * The p-quantile of the Student t with `degrees` ν, `location` m and `scale` s: it solves P(X ≤ x) = p by bisection
 * (rootFind.ts) on the lower tail of |z|, using the symmetry of t about m.
 * Limits: p = 0 and 1 give ∓∞. A lower tail p keeps full precision down to about 1e-300, but an upper p near 1 keeps
 * only the digits of 1 − p, so a quantile with 1 − p below about 1e-15 is coarse; use the symmetry −x(1 − p) there.
 * The bracket doubles up to 1e300: a quantile beyond it, which only ν < 1 and a tiny tail reach, returns ∓∞.
 */
export function studentTQuantile(p: number, degrees: number, location = 0, scale = 1): number {
  checkStudentT(degrees, scale);
  if (!(p >= 0 && p <= 1)) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return location;
  const tail = Math.min(p, 1 - p);
  const gap = (a: number) => studentTLowerTail(a, degrees) - tail;
  let hi = 1;
  while (gap(hi) > 0) {
    if (hi > 1e300) return p < 0.5 ? -Infinity : Infinity;
    hi *= 2;
  }
  // Relative tolerance: bisection halves the bracket until it is a few ulps of its upper end, about 50 steps.
  const a = bisection(gap, 0, hi, { tol: 4 * Number.EPSILON * hi });
  return location + scale * (p < 0.5 ? -a : a);
}
