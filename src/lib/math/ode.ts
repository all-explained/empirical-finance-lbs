/**
 * Explicit Runge–Kutta solvers for systems of ordinary differential equations u' = f(x, u), where u is a vector.
 * Both solvers run forwards (x1 > x0) or backwards (x1 < x0).
 *
 * Step-size limit: both methods are explicit, so they are stable only while h times the largest |eigenvalue| of the
 * Jacobian ∂f/∂u stays small (about 2.8 for RK4 on a real negative eigenvalue, 3.3 for Dormand–Prince). A stiff
 * system forces tiny steps; neither solver is meant for one. `dormandPrince` stops early, and says so, when the step
 * it needs falls below `minStep` or f stops being finite, which is how it meets a singular point.
 */

/** Right-hand side f(x, u) of u' = f(x, u). It must return a new array of the same length as u. */
export type OdeRhs = (x: number, u: readonly number[]) => number[];

/** A solution sampled at increasing (or, backwards, decreasing) points x[k], with u[k] the state at x[k]. */
export interface OdeSolution {
  x: number[];
  u: number[][];
}

function requireStart(u0: readonly number[], x0: number, x1: number): void {
  if (u0.length === 0) throw new RangeError('u0 must have at least one entry');
  if (![x0, x1, ...u0].every(Number.isFinite)) throw new RangeError('Expected finite numbers');
}

/** u + h Σ_j a_j k_j. */
function combine(u: readonly number[], h: number, a: readonly number[], k: readonly (readonly number[])[]): number[] {
  return u.map((ui, i) => {
    let sum = 0;
    for (let j = 0; j < a.length; j++) if (a[j] !== 0) sum += a[j] * k[j][i];
    return ui + h * sum;
  });
}

/**
 * The classical fourth-order Runge–Kutta method with `steps` equal steps from x0 to x1. Returns every node,
 * steps + 1 of them. The global error falls like h⁴, h = (x1 − x0)/steps; see the step-size limit above.
 */
export function rk4(f: OdeRhs, u0: readonly number[], x0: number, x1: number, steps: number): OdeSolution {
  requireStart(u0, x0, x1);
  if (!Number.isSafeInteger(steps) || steps < 1) throw new RangeError('steps must be a positive integer');
  const h = (x1 - x0) / steps;
  const out: OdeSolution = { x: [x0], u: [[...u0]] };
  let u = [...u0];
  for (let n = 0; n < steps; n++) {
    const x = x0 + n * h;
    const k1 = f(x, u);
    const k2 = f(x + h / 2, combine(u, h, [0.5], [k1]));
    const k3 = f(x + h / 2, combine(u, h, [0, 0.5], [k1, k2]));
    const k4 = f(x + h, combine(u, h, [0, 0, 1], [k1, k2, k3]));
    u = combine(u, h, [1 / 6, 1 / 3, 1 / 3, 1 / 6], [k1, k2, k3, k4]);
    out.x.push(n + 1 === steps ? x1 : x0 + (n + 1) * h);
    out.u.push(u);
  }
  return out;
}

export interface DormandPrinceOptions {
  /** Relative tolerance on each component per step; 1e-10 by default. */
  rtol?: number;
  /** Absolute tolerance on each component per step; 1e-12 by default. */
  atol?: number;
  /** First trial step, as a positive length; 1% of |x1 − x0| by default. */
  initialStep?: number;
  /** Smallest step allowed, as a positive length; 1e-12 |x1 − x0| by default. Below it the solver stops. */
  minStep?: number;
  /** Most steps, accepted or rejected, before the solver stops; 100 000 by default. */
  maxSteps?: number;
  /**
   * Points at which to report the solution, between x0 and x1 and ordered from x0 towards x1. The solver fills them
   * by the method's continuous extension (dense output), so they do not shorten its steps. By default the solution
   * holds the accepted steps instead.
   */
  grid?: readonly number[];
}

export interface DormandPrinceSolution extends OdeSolution {
  /** True when the solver reached x1; false when it stopped early (see `xEnd`). */
  completed: boolean;
  /** The last point reached: x1, or where the step fell below `minStep`, f stopped being finite or `maxSteps` ran out. */
  xEnd: number;
  /** The state at `xEnd`. */
  uEnd: number[];
  /** Accepted and rejected steps. */
  accepted: number;
  rejected: number;
}

// Dormand & Prince (1980) RK5(4)7M tableau. B5 is the fifth-order solution (the last row of A), and E = B5 − B4
// estimates the local error of the fourth-order one. D gives Hairer's fourth-order continuous extension (DOPRI5).
const C = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const B5 = A[6];
const E = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40];
const D = [
  -12715105075 / 11282082432, 0, 87487479700 / 32700410799, -10690763975 / 1880347072,
  701980252875 / 199316789632, -1453857185 / 822651844, 69997945 / 29380423,
];

/**
 * The adaptive Dormand–Prince 5(4) method with step-size control: each step keeps the error estimate of the
 * fourth-order solution below atol + rtol |u| (root mean square over the components), and the fifth-order solution
 * is carried forwards. Between steps, `grid` points take Hairer's fourth-order dense output. The solver stops early,
 * with `completed` false, when the step it needs falls below `minStep` or f returns a value that is not finite;
 * see the step-size limit above.
 */
export function dormandPrince(
  f: OdeRhs,
  u0: readonly number[],
  x0: number,
  x1: number,
  options: DormandPrinceOptions = {},
): DormandPrinceSolution {
  requireStart(u0, x0, x1);
  if (x0 === x1) {
    const x = options.grid ?? [x0];
    if (x.some((v) => v !== x0)) throw new RangeError('grid must run from x0 towards x1, inside [x0, x1]');
    return { x: [...x], u: x.map(() => [...u0]), completed: true, xEnd: x0, uEnd: [...u0], accepted: 0, rejected: 0 };
  }
  const span = Math.abs(x1 - x0);
  const { rtol = 1e-10, atol = 1e-12, initialStep = 0.01 * span, minStep = 1e-12 * span, maxSteps = 100_000, grid } = options;
  if (!(rtol > 0 && atol > 0 && initialStep > 0 && minStep > 0)) throw new RangeError('Tolerances and steps must be positive');
  const dir = x1 >= x0 ? 1 : -1;
  if (grid) {
    for (let k = 0; k < grid.length; k++) {
      const inside = dir * (grid[k] - x0) >= 0 && dir * (x1 - grid[k]) >= 0;
      if (!Number.isFinite(grid[k]) || !inside || (k > 0 && dir * (grid[k] - grid[k - 1]) < 0)) {
        throw new RangeError('grid must run from x0 towards x1, inside [x0, x1]');
      }
    }
  }
  const out: DormandPrinceSolution = { x: [], u: [], completed: false, xEnd: x0, uEnd: [...u0], accepted: 0, rejected: 0 };
  let next = 0;
  const emit = (x: number, u: number[]) => {
    out.x.push(x);
    out.u.push(u);
  };
  if (grid) {
    while (next < grid.length && grid[next] === x0) emit(grid[next++], [...u0]);
  } else {
    emit(x0, [...u0]);
  }
  const finite = (v: readonly number[]) => v.every(Number.isFinite);
  let x = x0;
  let u = [...u0];
  let k1 = f(x, u);
  if (!finite(k1)) return out;
  let h = Math.min(initialStep, span);
  while (out.accepted + out.rejected < maxSteps) {
    const last = dir * (x + dir * h - x1) >= 0;
    const step = last ? x1 - x : dir * h;
    const k: number[][] = [k1];
    for (let s = 1; s < 7; s++) {
      const ks = f(x + C[s] * step, combine(u, step, A[s], k));
      if (!finite(ks)) break;
      k.push(ks);
    }
    let err = Infinity;
    let uNew: number[] = u;
    if (k.length === 7) {
      uNew = combine(u, step, B5, k);
      let sum = 0;
      for (let i = 0; i < u.length; i++) {
        let e = 0;
        for (let s = 0; s < 7; s++) e += E[s] * k[s][i];
        const scale = atol + rtol * Math.max(Math.abs(u[i]), Math.abs(uNew[i]));
        sum += ((step * e) / scale) ** 2;
      }
      err = Math.sqrt(sum / u.length);
    }
    if (err <= 1) {
      const xNew = last ? x1 : x + step;
      if (grid) {
        // Hairer's dense output on [x, xNew], θ = (t − x)/step.
        const r2 = uNew.map((v, i) => v - u[i]);
        const r3 = u.map((_, i) => step * k[0][i] - r2[i]);
        const r4 = u.map((_, i) => r2[i] - step * k[6][i] - r3[i]);
        const r5 = combine(u.map(() => 0), step, D, k);
        while (next < grid.length && dir * (grid[next] - xNew) <= 0) {
          const t = (grid[next] - x) / step;
          emit(grid[next++], u.map((v, i) => v + t * (r2[i] + (1 - t) * (r3[i] + t * (r4[i] + (1 - t) * r5[i])))));
        }
      } else {
        emit(xNew, uNew);
      }
      out.accepted++;
      x = xNew;
      u = uNew;
      k1 = k[6]; // first same as last: the seventh stage is f at the new point
      out.xEnd = x;
      out.uEnd = [...u];
      if (last) {
        out.completed = true;
        return out;
      }
    } else {
      out.rejected++;
    }
    const factor = err === 0 ? 5 : Number.isFinite(err) ? Math.min(5, Math.max(0.2, 0.9 * err ** -0.2)) : 0.2;
    h = Math.min(span, Math.abs(step) * factor);
    if (h < minStep) return out;
  }
  return out;
}
