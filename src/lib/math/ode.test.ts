import { describe, expect, it } from 'vitest';
import { dormandPrince, rk4, type OdeRhs } from './ode';

const growth: OdeRhs = (_x, u) => [u[0]]; // u' = u, u(0) = 1: u = e^x
const oscillator: OdeRhs = (_x, u) => [u[1], -u[0]]; // u'' = −u, u(0) = 0, u'(0) = 1: u = sin x, u' = cos x
const grid = Array.from({ length: 11 }, (_, i) => i / 10);

describe('rk4', () => {
  it('solves u′ = u on [0, 1] to 1e-10: u(1) = e', () => {
    const s = rk4(growth, [1], 0, 1, 1000);
    expect(s.x).toHaveLength(1001);
    expect(s.x[1000]).toBe(1);
    s.u.forEach((u, k) => expect(Math.abs(u[0] - Math.exp(s.x[k]))).toBeLessThan(1e-10));
  });

  it('solves the harmonic oscillator on [0, 1] to 1e-10: (sin x, cos x)', () => {
    const s = rk4(oscillator, [0, 1], 0, 1, 1000);
    s.u.forEach((u, k) => {
      expect(Math.abs(u[0] - Math.sin(s.x[k]))).toBeLessThan(1e-10);
      expect(Math.abs(u[1] - Math.cos(s.x[k]))).toBeLessThan(1e-10);
    });
  });

  it('has a global error that falls 16-fold when the step halves, as a fourth-order method must', () => {
    const error = (steps: number) => Math.abs(rk4(growth, [1], 0, 1, steps).u[steps][0] - Math.E);
    expect(error(10) / error(20)).toBeGreaterThan(15);
    expect(error(10) / error(20)).toBeLessThan(17);
  });

  it('runs backwards: from u(1) = e to u(0) = 1', () => {
    const s = rk4(growth, [Math.E], 1, 0, 1000);
    expect(s.x[1000]).toBe(0);
    expect(Math.abs(s.u[1000][0] - 1)).toBeLessThan(1e-10);
  });

  it('rejects an empty state, a step count that is not a positive integer and values that are not finite', () => {
    expect(() => rk4(growth, [], 0, 1, 10)).toThrow(RangeError);
    expect(() => rk4(growth, [1], 0, 1, 0)).toThrow(RangeError);
    expect(() => rk4(growth, [1], 0, 1, 2.5)).toThrow(RangeError);
    expect(() => rk4(growth, [NaN], 0, 1, 10)).toThrow(RangeError);
  });
});

describe('dormandPrince', () => {
  it('solves u′ = u on [0, 1] to 1e-10, at its own steps and by dense output on a grid', () => {
    const steps = dormandPrince(growth, [1], 0, 1);
    expect(steps.completed).toBe(true);
    expect(steps.xEnd).toBe(1);
    steps.u.forEach((u, k) => expect(Math.abs(u[0] - Math.exp(steps.x[k]))).toBeLessThan(1e-10));
    const dense = dormandPrince(growth, [1], 0, 1, { grid });
    expect(dense.x).toEqual(grid);
    dense.u.forEach((u, k) => expect(Math.abs(u[0] - Math.exp(grid[k]))).toBeLessThan(1e-10));
  });

  it('solves the harmonic oscillator on [0, 1] to 1e-10 by dense output, with few steps', () => {
    const s = dormandPrince(oscillator, [0, 1], 0, 1, { grid });
    expect(s.completed).toBe(true);
    expect(s.accepted).toBeLessThan(100);
    s.u.forEach((u, k) => {
      expect(Math.abs(u[0] - Math.sin(grid[k]))).toBeLessThan(1e-10);
      expect(Math.abs(u[1] - Math.cos(grid[k]))).toBeLessThan(1e-10);
    });
  });

  it('meets a looser tolerance with fewer steps, still within it', () => {
    const loose = dormandPrince(growth, [1], 0, 1, { rtol: 1e-6, atol: 1e-6 });
    const tight = dormandPrince(growth, [1], 0, 1);
    expect(loose.accepted).toBeLessThan(tight.accepted);
    expect(Math.abs(loose.uEnd[0] - Math.E)).toBeLessThan(1e-5);
  });

  it('runs backwards on a decreasing grid: from u(1) = e down to u(0) = 1', () => {
    const back = [...grid].reverse();
    const s = dormandPrince(growth, [Math.E], 1, 0, { grid: back });
    expect(s.completed).toBe(true);
    s.u.forEach((u, k) => expect(Math.abs(u[0] - Math.exp(back[k]))).toBeLessThan(1e-10));
  });

  it('stops early at a singular point: u′ = u², u(0) = 1 is 1/(1 − x), which blows up at x = 1', () => {
    const s = dormandPrince((_x, u) => [u[0] ** 2], [1], 0, 2);
    expect(s.completed).toBe(false);
    expect(s.xEnd).toBeGreaterThan(0.999);
    expect(s.xEnd).toBeLessThan(1);
    expect(s.uEnd[0]).toBeGreaterThan(1e3);
  });

  it('stops early when f stops being finite: u′ = −1/√u from u(0) = 1 reaches 0 at x = 2/3', () => {
    const s = dormandPrince((_x, u) => [-1 / Math.sqrt(u[0])], [1], 0, 1);
    expect(s.completed).toBe(false);
    expect(Math.abs(s.xEnd - 2 / 3)).toBeLessThan(1e-3);
  });

  it('returns the start alone when x0 = x1, and rejects a grid outside [x0, x1] or out of order', () => {
    expect(dormandPrince(growth, [1], 0, 0)).toMatchObject({ x: [0], u: [[1]], completed: true });
    expect(() => dormandPrince(growth, [1], 0, 1, { grid: [0, 1.5] })).toThrow(RangeError);
    expect(() => dormandPrince(growth, [1], 0, 1, { grid: [0.5, 0.2] })).toThrow(RangeError);
    expect(() => dormandPrince(growth, [1], 0, 1, { rtol: 0 })).toThrow(RangeError);
  });
});
