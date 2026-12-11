import { describe, expect, it } from 'vitest';
import { chiSquareCdf, chiSquareSurvival, fCdf, fSurvival, logGamma, regularizedBeta, studentTCdf, studentTPdf, studentTQuantile } from './distributions';
import { normalExpectation } from './quadrature';

describe('logGamma', () => {
  it('matches log Γ at 0.5, 1, 5 and 10.5', () => {
    // log √π; log 0! = 0; log 4! = log 24; Python math.lgamma(10.5) = 13.940625219403762.
    expect(logGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 13);
    expect(logGamma(1)).toBeCloseTo(0, 13);
    expect(logGamma(5)).toBeCloseTo(Math.log(24), 13);
    expect(logGamma(10.5)).toBeCloseTo(13.940625219403762, 12);
  });

  it('rejects non-positive arguments', () => {
    expect(() => logGamma(0)).toThrow(RangeError);
  });
});

describe('regularizedBeta', () => {
  it('matches scipy.special.betainc on both sides of the symmetry switch', () => {
    expect(regularizedBeta(0.3, 2.5, 3.5)).toBeCloseTo(0.2967529892956663, 13);
    expect(regularizedBeta(0.9, 0.5, 0.5)).toBeCloseTo(0.7951672353008665, 13);
    expect(regularizedBeta(0.4, 50, 60)).toBeCloseTo(0.12470685834310061, 12);
    // I_x(1, 1) = x, and the end points are exact.
    expect(regularizedBeta(0.37, 1, 1)).toBeCloseTo(0.37, 14);
    expect([regularizedBeta(0, 2, 3), regularizedBeta(1, 2, 3)]).toEqual([0, 1]);
  });
});

describe('fCdf and fSurvival', () => {
  it('give the tabulated quantiles', () => {
    // Standard F tables: F_0.95(2, 10) = 4.1028, F_0.99(5, 20) = 4.1027.
    // Large d2: scipy.stats.f.ppf(0.95, 25, 1000) = 1.5171299547023487.
    expect(fCdf(4.1028210151304, 2, 10)).toBeCloseTo(0.95, 12);
    expect(fCdf(4.102684630584731, 5, 20)).toBeCloseTo(0.99, 12);
    expect(fCdf(1.5171299547023487, 25, 1000)).toBeCloseTo(0.95, 11);
    expect(fCdf(1.3, 7, 15)).toBeCloseTo(0.684714768810958, 12);
  });

  it('keep a tiny upper tail: scipy.stats.f.sf(40, 25, 500) = 1.8521442693780627e-102', () => {
    expect(fSurvival(40, 25, 500) / 1.8521442693780627e-102).toBeCloseTo(1, 9);
  });

  it('add up to one', () => {
    for (const [x, d1, d2] of [[0.2, 1, 1], [1, 3, 7], [4.1028, 2, 10], [2.5, 25, 733], [12, 10, 40]]) {
      expect(fCdf(x, d1, d2) + fSurvival(x, d1, d2)).toBeCloseTo(1, 13);
    }
    expect([fCdf(0, 2, 3), fSurvival(0, 2, 3), fCdf(Infinity, 2, 3), fSurvival(Infinity, 2, 3)]).toEqual([0, 1, 1, 0]);
  });
});

// Reference values from scipy 1.18.1 (numpy 2.5.4): scipy.stats.chi2.ppf, .cdf and .sf.
describe('chiSquareCdf and chiSquareSurvival', () => {
  it('give the tabulated 5% critical values: chi2.ppf(0.95, 1) = 3.8414588206941205, chi2.ppf(0.95, 10) = 18.307038053275146', () => {
    expect(chiSquareCdf(3.8414588206941205, 1)).toBeCloseTo(0.95, 13);
    expect(chiSquareCdf(18.307038053275146, 10)).toBeCloseTo(0.95, 13);
    expect(chiSquareSurvival(3.841459, 1)).toBeCloseTo(0.05, 7);
    expect(chiSquareSurvival(18.307038, 10)).toBeCloseTo(0.05, 7);
  });

  it('match scipy on both sides of the series/continued-fraction switch', () => {
    // chi2.cdf(0.3, 5) = 0.0023569137394711423; chi2.cdf(7.5, 3) = 0.9424415480273636;
    // chi2.cdf(100.5, 90) = 0.7891156998339218.
    expect(chiSquareCdf(0.3, 5)).toBeCloseTo(0.0023569137394711423, 14);
    expect(chiSquareCdf(7.5, 3)).toBeCloseTo(0.9424415480273636, 13);
    expect(chiSquareCdf(100.5, 90)).toBeCloseTo(0.7891156998339218, 12);
  });

  it('equal the closed form 1 - exp(-x/2) with 2 degrees of freedom', () => {
    for (const x of [0.01, 0.5, 2, 2.9, 3.1, 10, 40]) {
      expect(chiSquareCdf(x, 2)).toBeCloseTo(1 - Math.exp(-x / 2), 14);
      expect(chiSquareSurvival(x, 2) / Math.exp(-x / 2)).toBeCloseTo(1, 12);
    }
  });

  it('keep a tiny upper tail: chi2.sf(150, 4) = 2.035764090974152e-31', () => {
    expect(chiSquareSurvival(150, 4) / 2.035764090974152e-31).toBeCloseTo(1, 11);
  });

  it('handle the end points and reject non-positive degrees of freedom', () => {
    expect([chiSquareCdf(0, 3), chiSquareSurvival(-1, 3), chiSquareCdf(Infinity, 3), chiSquareSurvival(Infinity, 3)]).toEqual([0, 1, 1, 0]);
    expect(() => chiSquareCdf(1, 0)).toThrow(RangeError);
  });
});

// Tabled t values. Closed forms: with ν = 1 (Cauchy) P(T ≤ x) = ½ + arctan(x)/π, so t_{0.975} = tan(0.475π); with
// ν = 2, P(T ≤ x) = ½ + x/(2√(2 + x²)), so t_p = (2p − 1)/√(2p(1 − p)). The rest from scipy 1.13.1 (stats.t.ppf,
// .cdf, .pdf), which match the printed tables: t_{0.975} = 2.571 (ν = 5), 2.042 (ν = 30); t_{0.995} = 3.169 (ν = 10).
describe('studentTQuantile', () => {
  it('gives the tabled t_{0.975} with 1, 2, 5 and 30 degrees of freedom, and t_{0.995} with 10, to 1e-8', () => {
    expect(studentTQuantile(0.975, 1)).toBeCloseTo(Math.tan(0.475 * Math.PI), 8);
    expect(studentTQuantile(0.975, 2)).toBeCloseTo(0.95 / Math.sqrt(2 * 0.975 * 0.025), 8);
    expect(studentTQuantile(0.975, 5)).toBeCloseTo(2.570581835636314, 8);
    expect(studentTQuantile(0.975, 30)).toBeCloseTo(2.0422724563012373, 8);
    expect(studentTQuantile(0.995, 10)).toBeCloseTo(3.16927267261695, 8);
    // Lower tail: scipy stats.t.ppf(0.05, 4) = -2.13184678632665; stats.t.ppf(1e-10, 3) = -2225.769284683084.
    expect(studentTQuantile(0.05, 4)).toBeCloseTo(-2.13184678632665, 8);
    expect(studentTQuantile(1e-10, 3) / -2225.769284683084).toBeCloseTo(1, 10);
  });

  it('applies location and scale: scipy stats.t.ppf(0.9, 6, loc=0.01, scale=0.05) = 0.08198778736288846', () => {
    expect(studentTQuantile(0.9, 6, 0.01, 0.05)).toBeCloseTo(0.08198778736288846, 12);
  });

  it('inverts studentTCdf and handles the end points', () => {
    for (const [p, nu] of [[0.001, 1], [0.3, 2.5], [0.5, 7], [0.8, 0.5], [0.999999, 40]]) {
      expect(studentTCdf(studentTQuantile(p, nu), nu)).toBeCloseTo(p, 12);
    }
    expect([studentTQuantile(0, 3), studentTQuantile(1, 3), studentTQuantile(0.5, 3, 2)]).toEqual([-Infinity, Infinity, 2]);
    expect(studentTQuantile(1.2, 3)).toBeNaN();
  });
});

describe('studentTCdf', () => {
  it('gives the tabled CDF at 0, ±1 and ±2 with 1, 3, 5 and 30 degrees of freedom, to 1e-8', () => {
    // ν = 1: closed form ½ + arctan(x)/π. Others: scipy stats.t.cdf.
    for (const x of [-2, -1, 0, 1, 2]) expect(studentTCdf(x, 1)).toBeCloseTo(0.5 + Math.atan(x) / Math.PI, 8);
    const table: [number, number[]][] = [
      [3, [0.06966298427942155, 0.19550110947788527, 0.5, 0.8044988905221148, 0.9303370157205785]],
      [5, [0.05096973941492916, 0.18160873382456127, 0.5, 0.8183912661754387, 0.9490302605850709]],
      [30, [0.027312522481491554, 0.16265430771301492, 0.5, 0.8373456922869851, 0.9726874775185085]],
    ];
    for (const [nu, values] of table) [-2, -1, 0, 1, 2].forEach((x, i) => expect(studentTCdf(x, nu)).toBeCloseTo(values[i], 8));
  });

  it('keeps a far tail and applies location and scale', () => {
    // scipy: stats.t.cdf(-40, 3) = 1.719034039457927e-05; stats.t.cdf(0.03, 6, loc=0.01, scale=0.05) = 0.6484958842481161.
    expect(studentTCdf(-40, 3) / 1.719034039457927e-5).toBeCloseTo(1, 12);
    expect(studentTCdf(0.03, 6, 0.01, 0.05)).toBeCloseTo(0.6484958842481161, 13);
    expect([studentTCdf(-Infinity, 3), studentTCdf(Infinity, 3)]).toEqual([0, 1]);
    expect(() => studentTCdf(0, 0)).toThrow(RangeError);
    expect(() => studentTCdf(0, 3, 0, -1)).toThrow(RangeError);
  });
});

describe('studentTPdf', () => {
  it('matches scipy: stats.t.pdf(0.7, 4) = 0.2809088317119511, stats.t.pdf(0.03, 6, loc=0.01, scale=0.05) = 6.981078646317886', () => {
    expect(studentTPdf(0.7, 4)).toBeCloseTo(0.2809088317119511, 14);
    expect(studentTPdf(0.03, 6, 0.01, 0.05)).toBeCloseTo(6.981078646317886, 12);
    // ν = 1 is the Cauchy density 1/(π(1 + x²)).
    expect(studentTPdf(2, 1)).toBeCloseTo(1 / (5 * Math.PI), 15);
  });

  it('integrates to one by Gauss–Hermite quadrature', () => {
    // ∫ f(x) dx = E[f(g(Z)) g'(Z)/φ(Z)] for Z ~ N(0, 1) and any increasing g. g(z) = m + s z(1 + (z² + 1)/(4ν)), the
    // first term of Fisher's expansion of the t quantile in the normal one, makes the ratio nearly flat, so 40
    // nodes suffice; many more nodes reach far tails where the ratio grows like e^{z²/2} and the sum breaks down.
    const phi = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    for (const [nu, m, s] of [[5, 0, 1], [30, 0, 1], [30, 0.01, 0.05]]) {
      const g = (z: number) => m + s * z * (1 + (z * z + 1) / (4 * nu));
      const dg = (z: number) => s * (1 + (3 * z * z + 1) / (4 * nu));
      expect(normalExpectation((z) => studentTPdf(g(z), nu, m, s) * dg(z) / phi(z), 40)).toBeCloseTo(1, 8);
    }
  });
});
