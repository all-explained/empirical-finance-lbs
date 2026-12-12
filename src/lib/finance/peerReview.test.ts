import { describe, expect, it } from 'vitest';
import { loadOsapSignals, type OsapSignal } from '../data/osap-signals';
import { loadSeries, type Series } from '../data/series';
import { cdf, invCdf } from '../math/normal';
import { discoveryCounts, simulateStrategySearch, strategyVolatility } from '../stats/multipleTesting';
import {
  calibrationMonths, calibrationPostMonths, defaultLostShare, defaultPrior, defaultSeed, eventMonths, eventTimePath,
  impliedDecay, matchToPublished, meanNoise, minedRetention, minedSelectionShare, publishedDecay, selectAndNormalise,
  shrinkMean, simulateMinedSignals, trailingMonths, type DecayOptions,
} from './peerReview';
import { signalSummaries } from './zoo';

const [returns, documentation, ff3, mom] = await Promise.all([
  loadSeries('osap-ls-monthly'), loadOsapSignals(), loadSeries('ff3-monthly'), loadSeries('mom-monthly'),
]);
const { signals } = documentation;
const raw = publishedDecay(returns, signals, { model: 'raw' });
const capm = publishedDecay(returns, signals, { model: 'capm', ff3 });
const ff4 = publishedDecay(returns, signals, { model: 'ff3-mom', ff3, mom });

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

// A hand-made panel, 2000-01 to 2014-12 (180 months), percent per month. The market factor is f_t = 1 + 3(−1)^t, mean 1;
// the noise e_t = ±0.5 in blocks (+, +, −, −) has mean zero and is orthogonal to f in every year, so OLS on a year or
// more recovers the slopes exactly. Signal A: sample 2000–2001; r = 1 + 2f + e in sample, so R̄^IS = 3% and the CAPM
// alpha is 1%; r = 0.2 + f + e after, so R̄^PS = 1.2% and the alpha is 0.2%.
const dates = Array.from({ length: 180 }, (_, t) => `${2000 + Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-01`);
const market = dates.map((_, t) => 1 + 3 * (t % 2 ? -1 : 1));
const noise = dates.map((_, t) => (t % 4 < 2 ? 0.5 : -0.5));
const handA = dates.map((_, t) => (t < 24 ? 1 + 2 * market[t] + noise[t] : 0.2 + market[t] + noise[t]));
const series = <I extends 'osap-ls-monthly' | 'ff3-monthly'>(id: I, names: string[], columns: (number | null)[][]) => ({
  id, title: '', source: '', url: '', citation: '', retrieved: '', frequency: 'monthly',
  columns: ['date', ...names].map((name) => ({ name, unit: '', description: '', required: false })),
  rows: dates.map((date, t) => [date, ...columns.map((column) => column[t])]),
}) as unknown as Series<I>;
const handReturns = series('osap-ls-monthly', ['A'], [handA]);
const handFactors = series('ff3-monthly', ['Mkt-RF', 'SMB', 'HML', 'RF'], [market, market.map(() => 0), market.map(() => 0), market.map(() => 0)]);
const handSignal = { acronym: 'A', authors: 'Hand', publicationYear: 2003, sampleStartYear: 2000, sampleEndYear: 2001 } as OsapSignal;

describe('publishedDecay', () => {
  it('recovers the hand-made retentions for raw returns and both CAPM beta samples', () => {
    // Raw: 1.2/3 = 0.4. CAPM by window: 0.2/1 = 0.2. CAPM with β̂^IS = 2 after the sample: 0.2 + f − 2f has mean −0.8.
    const handRaw = publishedDecay(handReturns, [handSignal], { model: 'raw' });
    expect(handRaw.predictors[0].inSampleMean).toBeCloseTo(0.03, 14);
    expect(handRaw.predictors[0].postSampleMean).toBeCloseTo(0.012, 14);
    expect(handRaw.predictors[0].retention).toBeCloseTo(0.4, 12);
    expect(handRaw.predictors[0].postSampleBps).toBeCloseTo(40, 10);
    expect(handRaw.meanRetention).toBeCloseTo(0.4, 12);
    expect(handRaw.months).toBe(156);
    const byWindow = publishedDecay(handReturns, [handSignal], { model: 'capm', ff3: handFactors });
    expect(byWindow.betas).toBe('by-window');
    expect(byWindow.predictors[0].inSampleMean).toBeCloseTo(0.01, 12);
    expect(byWindow.predictors[0].postSampleMean).toBeCloseTo(0.002, 12);
    expect(byWindow.meanRetention).toBeCloseTo(0.2, 10);
    const original = publishedDecay(handReturns, [handSignal], { model: 'capm', ff3: handFactors, betas: 'original' });
    expect(original.meanRetention).toBeCloseTo(-0.8, 10);
  });

  it('applies the filters of pdf p. 12 that the committed data allow', () => {
    // 165 committed predictors: 3 have fewer than 108 post-sample months, 24 exceed two per paper, 6 fail t > 2.
    expect(raw.filters).toEqual({ signals: 165, shortPostSample: 3, perPaper: 24, belowCutoff: 6, kept: 132 });
    expect(capm.filters.kept).toBe(129);
    expect(ff4.filters.kept).toBe(117);
    // Heston and Sadka (2008) has nine predictors; the two with the largest raw in-sample t stay.
    const summaries = signalSummaries(returns, signals, { construction: 'original' });
    const heston = summaries.filter((_, i) => signals[i].authors === 'Heston and Sadka');
    const topTwo = heston.sort((a, b) => b.original!.t - a.original!.t).slice(0, 2).map((s) => s.acronym).sort();
    const hestonKept = raw.predictors.filter((p) => heston.some((s) => s.acronym === p.acronym)).map((p) => p.acronym).sort();
    expect(hestonKept).toEqual(topTwo);
    expect(raw.predictors.every((p) => p.inSampleT > 2 && p.postSampleMonths >= 108)).toBe(true);
  });

  it('averages the retentions equally and clusters the standard error by month', () => {
    expect(raw.meanRetention).toBeCloseTo(mean(raw.predictors.map((p) => p.retention)), 12);
    // Reference: Var = G/(G − 1) Σ_g (Σ_{i,t ∈ g} w_i (y_{i,t} − b))² / (Σ w)², with y the normalised post-sample return and
    // w_i = 1 / T^PS_i, rebuilt here from the raw OSAP columns.
    const b = raw.meanRetention;
    const byMonth = new Map<string, number>();
    let weight = 0;
    for (const p of raw.predictors) {
      const signal = signals.find((s) => s.acronym === p.acronym)!;
      const column = returns.columns.findIndex(({ name }) => name === p.acronym);
      for (const row of returns.rows) {
        const value = row[column] as number | null;
        if (value === null || Number(row[0].slice(0, 4)) <= signal.sampleEndYear) continue;
        const w = 1 / p.postSampleMonths;
        byMonth.set(row[0], (byMonth.get(row[0]) ?? 0) + w * (value / 100 / p.inSampleMean - b));
        weight += w;
      }
    }
    const G = byMonth.size;
    const variance = (G / (G - 1)) * [...byMonth.values()].reduce((sum, s) => sum + s * s, 0) / weight ** 2;
    expect(raw.months).toBe(G);
    expect(raw.standardError).toBeCloseTo(Math.sqrt(variance), 12);
  });

  it('gives a raw retention between 0.3 and 0.8, beside CLZ\'s "about 50%" (pdf p. 2) and 56 bps (Table 4, p. 19)', () => {
    expect(raw.meanRetention).toBeGreaterThan(0.3);
    expect(raw.meanRetention).toBeLessThan(0.8);
    expect(raw.meanRetention).toBeCloseTo(0.5027, 4);
    expect(raw.standardError).toBeCloseTo(0.0697, 4);
  });

  it('reports the gap of the CAPM retention to CLZ\'s 60% (pdf p. 13) and pins FF3 + momentum (CLZ: 68 bps, p. 19)', () => {
    // CAPM: 0.5712 here against 0.60, a gap of −0.029, under one standard error (0.054).
    expect(capm.meanRetention).toBeCloseTo(0.5712, 4);
    expect(capm.standardError).toBeCloseTo(0.0542, 4);
    expect(capm.meanRetention - 0.6).toBeCloseTo(-0.0288, 4);
    expect(Math.abs(capm.meanRetention - 0.6)).toBeLessThan(capm.standardError);
    // FF3 + momentum: 0.6077 against 0.68.
    expect(ff4.meanRetention).toBeCloseTo(0.6077, 4);
    expect(ff4.standardError).toBeCloseTo(0.0442, 4);
    // With β̂^IS kept after the sample instead.
    const options: DecayOptions = { model: 'ff3-mom', ff3, mom, betas: 'original' };
    expect(publishedDecay(returns, signals, options).meanRetention).toBeCloseTo(0.6458, 4);
  });
});

describe('eventTimePath', () => {
  it('is exactly 100 bps before month 0 when the in-sample returns average 1% over every window', () => {
    // Sample 2000–2005 (72 months; 108 after it) earns 1 + e, whose mean over any 60 consecutive months is 1% (e cancels every 4 months
    // and 60 is a multiple of 4); the post-sample earns 0.4 + e. Months −12 to 0 have 60 in-sample months behind them.
    const long = { ...handSignal, sampleEndYear: 2005 };
    const flat = series('osap-ls-monthly', ['A'], [dates.map((_, t) => (t < 72 ? 1 : 0.4) + noise[t])]);
    const path = eventTimePath(flat, [long], { model: 'raw' });
    expect(path.months[0]).toBe(eventMonths.first);
    expect(path.months.at(-1)).toBe(eventMonths.last);
    const at = (month: number) => path.meanBps[month - eventMonths.first];
    for (let month = -12; month <= 0; month++) expect(at(month)).toBeCloseTo(100, 10);
    expect(at(-13)).toBeNull();
    expect(at(trailingMonths)).toBeCloseTo(40, 10);
    expect(path.predictors[-eventMonths.first]).toBe(1);
  });

  it('hovers around 100 bps before month 0 on the committed data and falls after it', () => {
    const path = eventTimePath(returns, signals, { model: 'raw' });
    const before = path.meanBps.filter((v, k) => path.months[k] <= 0 && v !== null) as number[];
    expect(Math.abs(mean(before) - 100)).toBeLessThan(5);
    // AnalystRevision has 58 in-sample months, too few for a 60-month window: 131 of the 132 kept predictors.
    expect(path.predictors[-eventMonths.first]).toBe(raw.filters.kept - 1);
    expect(path.meanBps[-eventMonths.first]).toBeCloseTo(112.2, 1);
    expect(path.meanBps[-eventMonths.first + 60]).toBeCloseTo(67.1, 1);
  });
});

describe('meanNoise', () => {
  it('is (0.15/√12)/√T', () => {
    expect(meanNoise(calibrationMonths)).toBeCloseTo(strategyVolatility / Math.sqrt(12 * calibrationMonths), 15);
    expect(meanNoise(100, 0.12)).toBeCloseTo(0.0034641016151377544, 15);
  });
});

describe('the default calibration', () => {
  it('uses the medians of the published predictors kept on raw returns', () => {
    expect(median(raw.predictors.map((p) => p.inSampleMonths))).toBe(calibrationMonths);
    expect(median(raw.predictors.map((p) => p.postSampleMonths))).toBe(calibrationPostMonths);
  });

  it('pins the prior and the lost share', () => {
    // σ_μ = σ_e √((2/z)² − 1), z = Φ⁻¹(1 − 3/29); shrinkage keeps k = 1 − (z/2)² = 0.602, so δ = 1 − 0.51/k.
    const z = invCdf(1 - minedSelectionShare / 2);
    expect(defaultPrior.mean).toBe(0);
    expect(defaultPrior.sd).toBeCloseTo(meanNoise(calibrationMonths) * Math.sqrt(4 / z ** 2 - 1), 15);
    expect(defaultPrior.sd).toBeCloseTo(0.0029037, 7);
    expect(defaultLostShare).toBeCloseTo(1 - minedRetention / (1 - (z / 2) ** 2), 12);
    expect(defaultLostShare).toBeCloseTo(0.1525, 4);
  });
});

describe('simulateMinedSignals and selectAndNormalise', () => {
  it('follows eqs. (3)–(4) on every signal', () => {
    const u = simulateMinedSignals(1, { count: 50 });
    u.stable.forEach((mu, i) => {
      expect(u.unstable[i]).toBeCloseTo(-defaultLostShare * mu, 15);
      expect(u.inSampleT[i]).toBeCloseTo(u.inSampleMean[i] / meanNoise(calibrationMonths), 10);
    });
    expect(simulateMinedSignals(1, { count: 50 })).toEqual(u);
  });

  it('selects 2Φ(−2) of a universe with no true means and retains about 0%', () => {
    const u = simulateMinedSignals(2, { prior: { mean: 0, sd: 0 }, lostShare: 0 });
    const s = selectAndNormalise(u);
    // 29,000 nulls: share 2Φ(−2) = 0.0455 ± 0.0012 (one binomial s.e.); retention 0 within three standard errors.
    expect(s.share).toBeCloseTo(2 * cdf(-2), 2);
    expect(Math.abs(s.retention)).toBeLessThan(3 * s.standardError);
    expect(s.standardError).toBeLessThan(0.02);
    expect(s.counts.falseDiscoveries).toBe(s.selected.length);
    expect(s.counts.trueDiscoveries).toBe(0);
    // The known-σ t here and the sample-s t of simulateStrategySearch select the same share of nulls (5,000 × 120 months).
    const search = simulateStrategySearch(3, { count: 5000, trueShare: 0, sharpe: 0, T: 120 });
    const nullShare = discoveryCounts(search.t, search.isTrue, 2).falseDiscoveries / 5000;
    expect(Math.abs(nullShare - s.share)).toBeLessThan(3 * Math.sqrt((2 * cdf(-2) * (1 - 2 * cdf(-2))) / 5000));
  });

  it('retains 100% without noise or instability', () => {
    const s = selectAndNormalise(simulateMinedSignals(4, { count: 1000, volatility: 0, lostShare: 0 }));
    expect(s.share).toBe(1);
    expect(s.retention).toBeCloseTo(1, 12);
    expect(s.postSampleBps.every((bps) => Math.abs(bps - 100) < 1e-10)).toBe(true);
  });

  it('pins the default seeded universe: share near 6,000/29,000 and retention near CLZ\'s mined 51%', () => {
    const s = selectAndNormalise(simulateMinedSignals(defaultSeed));
    expect(s.selected.length).toBe(Math.round(s.share * 29000));
    expect(Math.abs(s.share - minedSelectionShare)).toBeLessThan(3 * Math.sqrt((minedSelectionShare * (1 - minedSelectionShare)) / 29000));
    expect(Math.abs(s.retention - minedRetention)).toBeLessThan(3 * s.standardError);
    expect(s.retention).toBeCloseTo(0.5146, 4);
    expect(s.standardError).toBeCloseTo(0.0064, 4);
  });
});

describe('shrinkMean', () => {
  it('equals μ̄ + (1 − σ_e²/(σ_e² + σ_μ²))(μ̂ − μ̄) to 1e-12', () => {
    for (const [estimate, prior, noise] of [
      [0.012, { mean: 0.002, sd: 0.003 }, 0.004], [-0.007, { mean: 0, sd: 0.0026 }, 0.0024], [0.03, { mean: -0.01, sd: 0.02 }, 0.001],
    ] as const) {
      const closed = prior.mean + (1 - noise ** 2 / (noise ** 2 + prior.sd ** 2)) * (estimate - prior.mean);
      expect(Math.abs(shrinkMean(estimate, prior, noise) - closed)).toBeLessThan(1e-12);
    }
  });

  it('returns the estimate without noise and the prior mean with a point prior', () => {
    expect(shrinkMean(0.012, { mean: 0.002, sd: 0.003 }, 0)).toBe(0.012);
    expect(shrinkMean(0.012, { mean: 0.002, sd: 0 }, 0.004)).toBe(0.002);
  });
});

describe('impliedDecay', () => {
  it('is σ_e²/(σ_μ² + σ_e²) for one σ_e when μ̄ = 0', () => {
    const sigma = meanNoise(calibrationMonths);
    const k = defaultPrior.sd ** 2 / (defaultPrior.sd ** 2 + sigma ** 2);
    const implied = impliedDecay(defaultPrior, [sigma], 0.5);
    expect(implied.retention).toBeCloseTo(k, 8);
    expect(implied.decay).toBeCloseTo(1 - k, 8);
    expect(implied.measuredDecay).toBeCloseTo(0.5, 15);
    expect(implied.unstableDecay).toBeCloseTo(k - 0.5, 8);
    expect(impliedDecay(defaultPrior, [0], 1).retention).toBe(1);
  });

  it('matches the measured retention of a matched universe with Δμ = 0 within three standard errors', () => {
    const noises = raw.predictors.map((p) => meanNoise(p.inSampleMonths));
    // μ̄ = 0: the closed form, weighted by selection probabilities.
    const matched = selectAndNormalise(matchToPublished(defaultSeed, raw.predictors, { lostShare: 0, perPredictor: 300 }));
    const implied = impliedDecay(defaultPrior, noises, matched.retention);
    expect(Math.abs(matched.retention - implied.retention)).toBeLessThan(3 * matched.standardError);
    // μ̄ ≠ 0 needs the integral: ratios shrink toward μ̄/R̄^IS, which favours positive signals.
    const tilted = { mean: 0.002, sd: 0.003 };
    const shifted = selectAndNormalise(matchToPublished(5, raw.predictors, { lostShare: 0, perPredictor: 300, prior: tilted }));
    const shiftedImplied = impliedDecay(tilted, noises, shifted.retention);
    expect(Math.abs(shifted.retention - shiftedImplied.retention)).toBeLessThan(3 * shifted.standardError);
    expect(shiftedImplied.unstableDecay).toBeCloseTo(shiftedImplied.retention - shifted.retention, 15);
  });

  it('pins the shrinkage-implied decay for the published predictors and the part left for Δμ', () => {
    const implied = impliedDecay(defaultPrior, raw.predictors.map((p) => meanNoise(p.inSampleMonths)), raw.meanRetention);
    expect(implied.decay).toBeCloseTo(0.3933, 4);
    expect(implied.measuredDecay).toBeCloseTo(0.4973, 4);
    expect(implied.unstableDecay).toBeCloseTo(0.1039, 4);
  });
});

describe('matchToPublished', () => {
  it('draws perPredictor signals with each predictor\'s lengths, in order', () => {
    const lengths = [{ inSampleMonths: 120, postSampleMonths: 200 }, { inSampleMonths: 480, postSampleMonths: 108 }];
    const u = matchToPublished(6, lengths, { perPredictor: 10, prior: { mean: 0, sd: 0 }, lostShare: 0 });
    expect(u.stable).toHaveLength(20);
    // With μ_i = 0, t = R̄^IS/σ_e(T), so σ_e is R̄^IS/t: the first ten use 120 months, the last ten 480.
    u.inSampleMean.forEach((r, i) => expect(r / u.inSampleT[i]).toBeCloseTo(meanNoise(i < 10 ? 120 : 480), 15));
    expect(matchToPublished(6, lengths, { perPredictor: 10, prior: { mean: 0, sd: 0 }, lostShare: 0 })).toEqual(u);
  });
});
