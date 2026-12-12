/**
 * Every number in the prose of chapter 65, recomputed through peerReview.ts, directly or through the widget's helpers
 * in peerReviewSample.ts. Published predictors come from the committed osap-ls-monthly and osap-signals, with
 * ff3-monthly and mom-monthly for abnormal returns; data-mined signals are seeded with PEER_REVIEW_SEED (65). Numbers
 * that the chapter quotes from Chen, Lopez-Lira & Zimmermann (2024) are citations, as are page and equation numbers,
 * and are not recomputed here, except where the library stores them as calibration targets.
 */
import { describe, expect, test } from 'vitest';
import { loadOsapSignals } from '../src/lib/data/osap-signals';
import { loadSeries } from '../src/lib/data/series';
import {
  calibrationMonths, defaultPrior, eventTimePath, meanNoise, minedRetention, minedSelectionShare, minimumPostSampleMonths,
  selectAndNormalise, shrinkMean, simulateMinedSignals,
} from '../src/lib/finance/peerReview';
import {
  DEFAULT_LOST_SHARE, DEFAULT_VOLATILITY, minedView, PEER_REVIEW_SEED, published, shrinkageView,
} from '../src/components/plots/peerReviewSample';

const [returns, documentation, ff3, mom] = await Promise.all([
  loadSeries('osap-ls-monthly'), loadOsapSignals(), loadSeries('ff3-monthly'), loadSeries('mom-monthly'),
]);
const data = { returns, signals: documentation.signals, ff3, mom };
const raw = published(data, 'raw');
const capm = published(data, 'capm');
const ff4 = published(data, 'ff3-mom');
const pct = (v: number, digits = 1) => (100 * v).toFixed(digits);
const bps = (v: number, digits = 1) => (10000 * v).toFixed(digits);
const view = (decay = raw, volatility = DEFAULT_VOLATILITY, lostShare = DEFAULT_LOST_SHARE) =>
  minedView(decay, PEER_REVIEW_SEED, volatility, lostShare);

describe('chapter 65 prose numbers: published predictors', () => {
  test('hook: 165 predictors, 132 kept, 50.3 bps of 100 after the sample, s.e. 7.0 bps', () => {
    expect(documentation.signals.length).toBe(165);
    expect(raw.predictors.length).toBe(132);
    expect(bps(raw.meanRetention / 100)).toBe('50.3');
    expect(bps(raw.standardError / 100)).toBe('7.0');
  });

  test('filters: 3 short, 24 per paper, 6 below t = 2, 576 months; nine years is 108 months', () => {
    expect(minimumPostSampleMonths).toBe(108);
    expect(raw.filters).toEqual({ signals: 165, shortPostSample: 3, perPaper: 24, belowCutoff: 6, kept: 132 });
    expect(raw.months).toBe(576);
  });

  test('table: raw 50.3% (7.0), CAPM 57.1% (5.4), FF3 + momentum 60.8% (4.4); kept 132, 129, 117', () => {
    expect([raw, capm, ff4].map((d) => `${pct(d.meanRetention)} (${pct(d.standardError)}) ${d.predictors.length}`))
      .toEqual(['50.3 (7.0) 132', '57.1 (5.4) 129', '60.8 (4.4) 117']);
  });

  test('every gap to the paper (56, 60 and 68 bps) is within two of our standard errors', () => {
    [[raw, 0.56], [capm, 0.6], [ff4, 0.68]].forEach(([d, theirs]) => {
      const decay = d as typeof raw;
      expect(Math.abs(decay.meanRetention - (theirs as number))).toBeLessThan(2 * decay.standardError);
    });
  });

  test('sample: January 1963 to December 2024', () => {
    expect([returns.rows[0][0], returns.rows.at(-1)![0]]).toEqual(['1963-01-01', '2024-12-01']);
  });

  test('event time: 98.6 bps on average before month 0, 112 at month 0, 67 at month 60, 48 at month 120', () => {
    const path = eventTimePath(returns, documentation.signals, { model: 'raw' });
    const at = (month: number) => path.meanBps[path.months.indexOf(month)]!;
    const before = path.meanBps.filter((v, k) => path.months[k] < 0 && v !== null) as number[];
    expect((before.reduce((sum, v) => sum + v, 0) / before.length).toFixed(1)).toBe('98.6');
    expect([at(0), at(60), at(120)].map((v) => v.toFixed(0))).toEqual(['112', '67', '48']);
  });
});

describe('chapter 65 prose numbers: the seeded data-mined signals and shrinkage', () => {
  test('widget default: 1,000 per predictor, 26,946 of 132,000 kept, 51.2%; shrinkage alone 60.7%', () => {
    const mined = view();
    expect([mined.drawn, mined.selected, pct(mined.retention)]).toEqual([132000, 26946, '51.2']);
    expect(pct(shrinkageView(raw, DEFAULT_VOLATILITY).retention)).toBe('60.7');
  });

  test('try this: no change in means gives 60.5%; noise at 30% a year gives 23.8%', () => {
    expect(pct(view(raw, DEFAULT_VOLATILITY, 0).retention)).toBe('60.5');
    expect(pct(view(raw, 0.3).retention)).toBe('23.8');
  });

  test('playground: CAPM mined 50.9%; noise at 5% a year puts the shrinkage line at 92.5%', () => {
    expect(pct(view(capm).retention)).toBe('50.9');
    expect(pct(shrinkageView(raw, 0.05).retention)).toBe('92.5');
  });

  test('shrinkage at 336 months: sigma_mu 29 bps, sigma_e 23.6 bps at 15% a year, retention 60.2%, 60 bps to 36', () => {
    expect(DEFAULT_VOLATILITY).toBe(0.15);
    expect(calibrationMonths).toBe(336);
    const noise = meanNoise(calibrationMonths);
    expect([bps(defaultPrior.sd, 0), bps(noise)]).toEqual(['29', '23.6']);
    expect(defaultPrior.mean).toBe(0);
    expect(pct(defaultPrior.sd ** 2 / (defaultPrior.sd ** 2 + noise ** 2))).toBe('60.2');
    expect(bps(shrinkMean(0.006, defaultPrior, noise), 0)).toBe('36');
  });

  test('implied decay 39.3% against measured 49.7%, so 10.4 points for the change in means', () => {
    const implied = shrinkageView(raw, DEFAULT_VOLATILITY);
    expect([pct(implied.decay), pct(implied.measuredDecay), pct(implied.unstableDecay)]).toEqual(['39.3', '49.7', '10.4']);
  });

  test('calibration: 6,000 of 29,000; the universe of 29,000 keeps 20.8%; lost share 15.2%; 51 bps', () => {
    expect(minedSelectionShare).toBe(6000 / 29000);
    const universe = simulateMinedSignals(PEER_REVIEW_SEED);
    expect(universe.inSampleMean.length).toBe(29000);
    expect(pct(selectAndNormalise(universe).share)).toBe('20.8');
    expect(pct(DEFAULT_LOST_SHARE)).toBe('15.2');
    expect(minedRetention).toBe(0.51);
  });
});
