import { describe, expect, it } from 'vitest';
import { loadSeries, type Series } from '../data/series';
import { loadSpfRates, type SpfRow } from '../data/spf';
import { steadyStateVariance } from '../stats/bayes';
import { ols } from '../stats/ols';
import {
  annualRealReturns, cgCoefficients, cgRegression, cohortExperience, diagnosticForecasters, diagnosticPresets, experiencedReturn,
  experienceWeights, quarterlyActuals, type DiagnosticParams, type SurveyPanel,
} from './expectations';

const shiller = await loadSeries('shiller-monthly');
const treasury = await loadSeries('fred-treasury-monthly');
const spf = await loadSpfRates();
const returns = annualRealReturns(shiller);
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: readonly number[]) => sum(values) / values.length;

describe('experienceWeights (Malmendier & Nagel 2011, eq. 1, pdf pp. 13–14)', () => {
  it.each([-0.2, 0, 1, 1.466, 3])('sums to one over lags 1 to age − 1 at λ = %s', (lambda) => {
    const weights = experienceWeights(50, lambda);
    expect(weights).toHaveLength(49);
    expect(sum(weights)).toBeCloseTo(1, 14);
  });

  it('is flat at λ = 0: every year since birth weighs 1/(age − 1)', () => {
    for (const w of experienceWeights(50, 0)) expect(w).toBeCloseTo(1 / 49, 15);
  });

  it('falls linearly at λ = 1: w(k) = (age − k)/Σ_k (age − k) = (50 − k)/1225 at age 50', () => {
    experienceWeights(50, 1).forEach((w, j) => expect(w).toBeCloseTo((50 - (j + 1)) / 1225, 15));
  });

  it('falls with the lag for λ > 0 and rises for λ < 0, as Figure 2 shows', () => {
    const falling = experienceWeights(50, 3);
    const rising = experienceWeights(50, -0.2);
    for (let j = 1; j < 49; j++) {
      expect(falling[j]).toBeLessThan(falling[j - 1]);
      expect(rising[j]).toBeGreaterThan(rising[j - 1]);
    }
  });

  it('rejects an age below 2, a fractional age and a non-finite λ', () => {
    expect(() => experienceWeights(1, 1)).toThrow(/age/);
    expect(() => experienceWeights(30.5, 1)).toThrow(/age/);
    expect(() => experienceWeights(30, NaN)).toThrow(/finite/);
  });
});

describe('annualRealReturns', () => {
  // Raw shiller-monthly cells: price and CPI of January y and January y + 1, and the twelve annualised dividends of y.
  // R_y = (P_{Jan, y+1} + Σ_m D_m/12)/P_{Jan, y} × CPI_{Jan, y}/CPI_{Jan, y+1} − 1.
  const raw: [number, number, number, number, number, number[]][] = [
    [1881, 6.19, 9.41942, 5.92, 10.18058, [0.265, 0.27, 0.275, 0.28, 0.285, 0.29, 0.295, 0.3, 0.305, 0.31, 0.315, 0.32]],
    [1931, 15.98, 15.9, 8.3, 14.3, [0.9667, 0.9533, 0.94, 0.9267, 0.9133, 0.9, 0.8867, 0.8733, 0.86, 0.8467, 0.8333, 0.82]],
    [2008, 1378.76, 211.08, 865.58, 211.143,
      [27.92, 28.11, 28.3, 28.436667, 28.573333, 28.71, 28.756667, 28.803333, 28.85, 28.696667, 28.543333, 28.39]],
  ];

  it.each(raw)('matches the return of %i computed by hand from the raw rows', (year, p0, cpi0, p1, cpi1, dividends) => {
    const expected = (p1 + sum(dividends) / 12) / p0 * cpi0 / cpi1 - 1;
    expect(returns.returns[returns.years.indexOf(year)]).toBeCloseTo(expected, 14);
  });

  it('runs from 1881 to 2022 without gaps, as the extract runs from 1881-01 to 2023-06', () => {
    expect(returns.years[0]).toBe(1881);
    expect(returns.years.at(-1)).toBe(2022);
    returns.years.forEach((year, j) => expect(year).toBe(1881 + j));
  });
});

describe('experiencedReturn and cohortExperience', () => {
  it('at λ = 0 equal the plain average of the returns since birth', () => {
    const plain = mean(returns.returns.slice(returns.years.indexOf(1951), returns.years.indexOf(2008)));
    expect(experiencedReturn(returns, 1950, 2008, 0)).toBeCloseTo(plain, 15);
  });

  // Pinned on the committed shiller-monthly: experienced real returns in 2008 at λ = 1.466 (Malmendier & Nagel, pdf p. 20).
  it('pin the experience in 2008 of the cohorts born in 1930, 1950 and 1980 at λ = 1.466', () => {
    const cohorts = cohortExperience(returns, 2008, [1930, 1950, 1980], 1.466);
    [0.07714952429178248, 0.0750164006269375, 0.07195544141677272].forEach((value, j) => expect(cohorts[j]).toBeCloseTo(value, 13));
    expect(cohorts).toEqual([1930, 1950, 1980].map((birthYear) => experiencedReturn(returns, birthYear, 2008, 1.466)));
  });

  it('use the returns of the years from birth + 1 to year − 1 only', () => {
    const lastLag = experienceWeights(2, 1.466);
    expect(lastLag).toEqual([1]);
    expect(experiencedReturn(returns, 2006, 2008, 1.466)).toBe(returns.returns[returns.years.indexOf(2007)]);
  });

  it('reject a sample that does not cover every year since birth', () => {
    expect(() => experiencedReturn(returns, 1879, 1950, 1)).toThrow(/cover 1880 to 1949/);
    expect(() => experiencedReturn(returns, 2000, 2025, 1)).toThrow(/cover/);
  });
});

describe('quarterlyActuals', () => {
  // Raw fred-treasury-monthly cells: TB3MS for 1986-10..12 and 2008-10..12, GS10 for 1993-10..12.
  it('average the three monthly rates of a quarter', () => {
    const bill = quarterlyActuals(treasury, 'TBILL');
    const bond = quarterlyActuals(treasury, 'TBOND');
    expect(bill.get('1986-10-01')).toBeCloseTo((5.18 + 5.35 + 5.53) / 3, 14);
    expect(bill.get('2008-10-01')).toBeCloseTo((0.67 + 0.19 + 0.03) / 3, 14);
    expect(bond.get('1993-10-01')).toBeCloseTo((5.33 + 5.72 + 5.77) / 3, 14);
  });

  it('keep 1987:Q1 to 1993:Q3, where the extract holds TB3MS and GS10 but not GS20', () => {
    const bill = quarterlyActuals(treasury, 'TBILL');
    const bond = quarterlyActuals(treasury, 'TBOND');
    for (const quarter of ['1987-01-01', '1990-04-01', '1993-07-01']) expect(bill.has(quarter) && bond.has(quarter)).toBe(true);
  });
});

describe('cgRegression', () => {
  // A hand-built panel at h = 1. Actuals: 2 in 2001:Q2, 3 in Q3, 5 in Q4, 4 in 2002:Q1 (constant within each quarter).
  // Rows are [quarter, id, industry, h0, h1, h2, h3, h4]: the h1 forecast in t is ŷ_{t+1|t}, the h2 forecast in t − 1 is ŷ_{t+1|t−1}.
  const months = ['2001-04', '2001-05', '2001-06', '2001-07', '2001-08', '2001-09', '2001-10', '2001-11', '2001-12', '2002-01', '2002-02', '2002-03'];
  const levels = [2, 2, 2, 3, 3, 3, 5, 5, 5, 4, 4, 4];
  const rows: SpfRow[] = [
    ['2001-01-01', 1, null, null, 1.0, 2.0, null, null],
    ['2001-01-01', 2, null, null, 1.5, 2.5, null, null],
    ['2001-04-01', 1, null, null, 2.5, 3.0, null, null],
    ['2001-04-01', 2, null, null, 3.5, null, null, null],
    ['2001-04-01', 3, null, null, 2.0, null, null, null],
    ['2001-07-01', 1, null, null, 4.0, 4.8, null, null],
    ['2001-07-01', 2, null, null, 4.0, 5.5, null, null],
    ['2001-10-01', 1, null, null, 4.5, null, null, null],
    ['2001-10-01', 2, null, null, 5.0, null, null, null],
  ];
  const toy: SurveyPanel = {
    spf: { ...spf, variables: { ...spf.variables, TBILL: { description: 'hand-built', rows } } },
    treasury: { ...treasury, rows: months.map((month, j) => [`${month}-01`, null, null, null, null, null, null, null, null, levels[j]]) } as Series<'fred-treasury-monthly'>,
  };

  it('builds individual errors and revisions by hand: one quarter back, same forecaster', () => {
    const fit = cgRegression(toy, 'TBILL', 1, 'individual');
    expect(fit.quarters).toEqual(['2001-04-01', '2001-04-01', '2001-07-01', '2001-10-01', '2001-10-01']);
    // Q2: id 1 revises 2.5 − 2.0 and misses 3 − 2.5; id 2 revises 3.5 − 2.5 and misses 3 − 3.5; id 3 has no earlier forecast.
    // Q3: id 1 revises 4.0 − 3.0, misses 5 − 4.0; id 2 had no h2 in Q2. Q4: 4.5 − 4.8 and 5.0 − 5.5 against 4.
    [0.5, 1.0, 1.0, -0.3, -0.5].forEach((value, j) => expect(fit.revisions[j]).toBeCloseTo(value, 14));
    expect(fit.errors).toEqual([0.5, -0.5, 1.0, -0.5, -1.0]);
    expect(fit.clusterCounts).toEqual([2, 3]);
    const reference = ols(fit.errors, [fit.revisions], { errors: 'cluster', clusters: [[1, 2, 1, 1, 2], fit.quarters] });
    expect(fit.coefficients).toEqual(reference.coefficients);
    expect(fit.standardErrors).toEqual(reference.standardErrors);
  });

  it('builds the consensus as Bordalo et al. do: mean forecast over all, mean revision over those with both quarters', () => {
    const fit = cgRegression(toy, 'TBILL', 1, 'consensus');
    expect(fit.quarters).toEqual(['2001-04-01', '2001-07-01', '2001-10-01']);
    [0.75, 1.0, -0.4].forEach((value, j) => expect(fit.revisions[j]).toBeCloseTo(value, 14));
    [3 - 8 / 3, 5 - 4, 4 - 4.75].forEach((value, j) => expect(fit.errors[j]).toBeCloseTo(value, 14));
    expect(fit.lags).toBe(1);
    const slope = sum(fit.revisions.map((r, j) => (r - mean(fit.revisions)) * (fit.errors[j] - mean(fit.errors))))
      / sum(fit.revisions.map((r) => (r - mean(fit.revisions)) ** 2));
    expect(fit.coefficients[1]).toBeCloseTo(slope, 13);
  });

  it('rejects horizons without a forecast one quarter earlier', () => {
    expect(() => cgRegression(toy, 'TBILL', 4, 'consensus')).toThrow(/at most 3/);
    expect(() => cgRegression(toy, 'TBILL', 1.5, 'consensus')).toThrow(/integer/);
  });

  // Pinned on the committed spf-rates-quarterly and fred-treasury-monthly at h = 3: [a, b], standard errors and p-values.
  const pinned = [
    ['TBILL', 'bordalo', 'consensus', [-0.41043425759277735, 0.7112158466364353], [0.153497583876753, 0.17321638498390748], [0.007497907477773902, 0.000040267638613089574], 133],
    ['TBILL', 'bordalo', 'individual', [-0.5057502932351349, 0.24373476820831205], [0.09673387836252283, 0.09371968321278172], [1.711086898836811e-7, 0.009303959325536404], 3407],
    ['TBILL', 'full', 'consensus', [-0.2659599760583984, 0.8958249255887165], [0.12994871736367578, 0.1993120247490296], [0.040692133911077066, 0.00000697056099574489], 177],
    ['TBILL', 'full', 'individual', [-0.3209941084143405, 0.38507955886413625], [0.08420013468373005, 0.09852601478194575], [0.0001376932904142425, 0.00009290750545987159], 4693],
    ['TBOND', 'bordalo', 'consensus', [-0.5012189712069968, -0.009836051348890143], [0.13123061225292104, 0.19045095199896844], [0.0001337900238487233, 0.9588106756467574], 91],
    ['TBOND', 'bordalo', 'individual', [-0.5398794408925187, -0.1834052173541693], [0.07969610934311804, 0.09838801287927315], [1.2507328506217164e-11, 0.06230748767176619], 2624],
    ['TBOND', 'full', 'consensus', [-0.35180684189135464, 0.1748639073406195], [0.11181840614163911, 0.14499114890112333], [0.0016538777440677777, 0.22780530624694872], 135],
    ['TBOND', 'full', 'individual', [-0.3884413541802046, -0.08001670843823405], [0.06927282412196076, 0.08297018640946066], [2.0537285205790567e-8, 0.33484384775301046], 3947],
  ] as const;

  it.each(pinned)('pins %s, %s sample, %s level', (variable, sample, level, coefficients, standardErrors, pValues, nobs) => {
    const fit = cgRegression({ spf, treasury }, variable, 3, level, sample);
    expect(fit.nobs).toBe(nobs);
    coefficients.forEach((value, j) => expect(fit.coefficients[j]).toBeCloseTo(value, 12));
    standardErrors.forEach((value, j) => expect(fit.standardErrors[j]).toBeCloseTo(value, 12));
    pValues.forEach((value, j) => expect(fit.pValues[j]).toBeCloseTo(value, 12));
    expect(fit.quarters.at(-1)).toBe(sample === 'bordalo' ? '2014-10-01' : '2025-10-01');
  });
});

describe('cgCoefficients (Bordalo et al. 2020, Proposition 2, pdf pp. 23–24 and 49–50)', () => {
  it('match the formulas by hand with no persistence: V̄ = σ_u², 𝒦 = 1/2, b = (1 − θ)/(1 + θ), b^p = −θ/(1 + θ)', () => {
    const { consensus, individual } = cgCoefficients({ persistence: 0, shockSd: 1, noiseSd: 1, theta: 0.5 }, 3);
    expect(consensus).toBeCloseTo(1 / 3, 14);
    expect(individual).toBeCloseTo(-1 / 3, 14);
  });

  it('give b = 0 at θ = σ_ε²/V̄, the edge of consensus under-reaction', () => {
    const params = diagnosticPresets.TBOND;
    const V = steadyStateVariance({ persistence: params.persistence, stateVariance: params.shockSd ** 2, observationVariance: params.noiseSd ** 2 });
    expect(cgCoefficients({ ...params, theta: params.noiseSd ** 2 / V }, 3).consensus).toBeCloseTo(0, 13);
  });

  it('give the individual coefficient for a consensus of one forecaster, and approach the continuum as forecasters grow', () => {
    for (const params of Object.values(diagnosticPresets)) {
      const { consensus, individual } = cgCoefficients(params, 3);
      expect(cgCoefficients(params, 3, 1).consensus).toBeCloseTo(individual, 13);
      expect(cgCoefficients(params, 3, 1e9).consensus).toBeCloseTo(consensus, 7);
    }
  });

  it('do not depend on the horizon h', () => {
    expect(cgCoefficients(diagnosticPresets.TBILL, 0)).toEqual(cgCoefficients(diagnosticPresets.TBILL, 3));
  });

  it('reject bad parameters', () => {
    expect(() => cgCoefficients({ ...diagnosticPresets.TBILL, persistence: 1 }, 3)).toThrow(/persistence/);
    expect(() => cgCoefficients({ ...diagnosticPresets.TBILL, theta: -0.1 }, 3)).toThrow(/theta/);
    expect(() => cgCoefficients(diagnosticPresets.TBILL, 3, 0)).toThrow(/forecasters/);
  });
});

describe('diagnosticPresets', () => {
  // Table 8 (pdf p. 38) for θ and σ_ε/σ_u; our AR(1) of the quarterly actuals on the survey quarters of Table 1 (pdf p. 9).
  it.each([['TBILL', '1981-07-01', 0.18, 1.11], ['TBOND', '1992-01-01', 0.59, 2.91]] as const)(
    '%s: Table 8 values and an AR(1) refit of the actuals to four decimals', (variable, start, theta, ratio) => {
      const preset = diagnosticPresets[variable];
      expect(preset.theta).toBe(theta);
      expect(preset.noiseSd / preset.shockSd).toBeCloseTo(ratio, 14);
      const actuals = quarterlyActuals(treasury, variable);
      const previous: number[] = [];
      const current: number[] = [];
      for (const [quarter, value] of actuals) {
        const [year, month] = [Number(quarter.slice(0, 4)), Number(quarter.slice(5, 7))];
        const before = month === 1 ? `${year - 1}-10-01` : `${year}-${String(month - 3).padStart(2, '0')}-01`;
        if (before < start || quarter > '2014-10-01' || !actuals.has(before)) continue;
        previous.push(actuals.get(before)!);
        current.push(value);
      }
      const fit = ols(current, [previous]);
      expect(fit.coefficients[1]).toBeCloseTo(preset.persistence, 4);
      expect(Math.sqrt(sum(fit.residuals.map((e) => e * e)) / (fit.nobs - 2))).toBeCloseTo(preset.shockSd, 4);
    },
  );
});

describe('diagnosticForecasters', () => {
  const [quarters, forecasters, runs] = [4000, 20, 10];

  // Mean and simulation standard error over seeded runs of the consensus and pooled individual CG slopes at h = 3.
  function simulatedSlopes(params: DiagnosticParams) {
    const consensus: number[] = [];
    const individual: number[] = [];
    for (let run = 0; run < runs; run++) {
      const sim = diagnosticForecasters(100 + run, params, quarters, forecasters);
      consensus.push(ols(sim.consensus.errors, [sim.consensus.revisions]).coefficients[1]);
      individual.push(ols(sim.forecasters.flatMap((path) => path.errors), [sim.forecasters.flatMap((path) => path.revisions)]).coefficients[1]);
    }
    const summary = (values: number[]) => ({
      mean: mean(values),
      se: Math.sqrt(sum(values.map((v) => (v - mean(values)) ** 2)) / (values.length - 1) / values.length),
    });
    return { consensus: summary(consensus), individual: summary(individual) };
  }

  it('at θ = 0 gives an individual coefficient of zero and a positive consensus coefficient', () => {
    const params = { ...diagnosticPresets.TBOND, theta: 0 };
    const theory = cgCoefficients(params, 3, forecasters);
    expect(theory.individual).toBeCloseTo(0, 15);
    expect(theory.consensus).toBeGreaterThan(0);
    const { consensus, individual } = simulatedSlopes(params);
    expect(Math.abs(individual.mean)).toBeLessThan(3 * individual.se);
    expect(consensus.mean - 3 * consensus.se).toBeGreaterThan(0);
    expect(Math.abs(consensus.mean - theory.consensus)).toBeLessThan(3 * consensus.se);
  });

  it.each(['TBILL', 'TBOND'] as const)('at the %s preset matches cgCoefficients within three simulation standard errors', (variable) => {
    const params = diagnosticPresets[variable];
    const theory = cgCoefficients(params, 3, forecasters);
    const { consensus, individual } = simulatedSlopes(params);
    expect(Math.abs(consensus.mean - theory.consensus)).toBeLessThan(3 * consensus.se);
    expect(Math.abs(individual.mean - theory.individual)).toBeLessThan(3 * individual.se);
    expect(theory.consensus).toBeGreaterThan(0);
    expect(theory.individual).toBeLessThan(0);
  });

  it('averages forecasters into the consensus and scores forecasts against the state h quarters later', () => {
    const h = 2;
    const sim = diagnosticForecasters(7, diagnosticPresets.TBILL, 30, 4, h);
    expect(sim.states).toHaveLength(30);
    sim.consensus.forecasts.forEach((value, t) => expect(value).toBeCloseTo(mean(sim.forecasters.map((path) => path.forecasts[t])), 14));
    sim.consensus.revisions.forEach((value, t) => expect(value).toBeCloseTo(mean(sim.forecasters.map((path) => path.revisions[t])), 14));
    for (let t = 0; t + h < 30; t++) {
      expect(sim.forecasters[0].errors[t]).toBeCloseTo(sim.states[t + h] - sim.forecasters[0].forecasts[t], 14);
      expect(sim.consensus.errors[t]).toBeCloseTo(sim.states[t + h] - sim.consensus.forecasts[t], 14);
    }
  });

  it('is reproducible, and one seed keeps the same states when only θ moves', () => {
    const a = diagnosticForecasters(3, diagnosticPresets.TBOND, 50, 5);
    expect(diagnosticForecasters(3, diagnosticPresets.TBOND, 50, 5)).toEqual(a);
    expect(diagnosticForecasters(3, { ...diagnosticPresets.TBOND, theta: 1.2 }, 50, 5).states).toEqual(a.states);
    expect(diagnosticForecasters(4, diagnosticPresets.TBOND, 50, 5).states).not.toEqual(a.states);
  });

  it('reports the steady-state gain 𝒦 = V̄/(V̄ + σ_ε²)', () => {
    const params = diagnosticPresets.TBILL;
    const V = steadyStateVariance({ persistence: params.persistence, stateVariance: params.shockSd ** 2, observationVariance: params.noiseSd ** 2 });
    expect(diagnosticForecasters(1, params, 5, 2).gain).toBeCloseTo(V / (V + params.noiseSd ** 2), 15);
  });

  it('rejects bad sizes', () => {
    expect(() => diagnosticForecasters(1, diagnosticPresets.TBILL, 0, 5)).toThrow(/quarters/);
    expect(() => diagnosticForecasters(1, diagnosticPresets.TBILL, 5, 0)).toThrow(/forecasters/);
  });
});
