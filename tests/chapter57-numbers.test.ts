/**
 * Every number in the prose of chapter 57, recomputed through benchmarking.ts and rd.ts by way of the widgets' helpers
 * in benchmarkingSample.ts: the ten-stock market of BenchmarkDemand, the index weights of the simulated universe, and
 * the seeded cut-off sample of RDPlot on seed 7 (and seeds 1 to 100 for the spread). Chang, Hong & Liskovich's
 * estimates are theirs and are not recomputed, except where the simulation's defaults take them over (the first stage
 * of 0.785, the June effect of 5% and the $1.4 billion stock at the cut-off). Page numbers are citations.
 */
import { describe, expect, test } from 'vitest';
import {
  assetState, BIN_WIDTH, CUT, CUTOFF_PARAMS, cutoffSample, cutoffWeights, DEFAULT_MEMBERS, DEFAULT_SHARE,
  DEFAULT_TILT, estimateSpread, inclusionGap, RD_SEED, rdView, SPREAD_SEEDS, STOCKS, stockEconomy,
} from '../src/components/plots/benchmarkingSample';

/** Percent with `digits` decimals, as the chapter prints it. */
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const sample = cutoffSample(RD_SEED);

describe('chapter 57 prose numbers', () => {
  test('the market of BenchmarkDemand: ten stocks, 25% benchmarked, tilt 1, weight 20%, safe rate 1%', () => {
    expect([STOCKS, pct(DEFAULT_SHARE, 0), DEFAULT_TILT, pct(1 / DEFAULT_MEMBERS, 0)]).toEqual([10, '25', 1, '20']);
    expect(pct(stockEconomy(DEFAULT_MEMBERS, true, DEFAULT_SHARE, DEFAULT_TILT).riskFree, 0)).toBe('1');
  });

  test('Intuition, Try this: prices, expected returns and holdings in and out of the benchmark', () => {
    for (const inside of [true, false]) {
      const none = assetState(DEFAULT_MEMBERS, inside, 0, DEFAULT_TILT);
      expect([none.price.toFixed(2), pct(none.expectedReturn, 2)]).toEqual(['102.53', '5.33']);
    }
    const member = assetState(DEFAULT_MEMBERS, true, DEFAULT_SHARE, DEFAULT_TILT);
    const outsider = assetState(DEFAULT_MEMBERS, false, DEFAULT_SHARE, DEFAULT_TILT);
    expect([member.price.toFixed(2), pct(member.expectedReturn, 2), outsider.price.toFixed(2), pct(outsider.expectedReturn, 2)])
      .toEqual(['103.79', '4.05', '103.39', '4.46']);
    expect([pct(member.managerShare, 0), pct(outsider.managerShare, 0)]).toEqual(['61', '25']);
    expect(pct(inclusionGap(DEFAULT_MEMBERS, DEFAULT_SHARE, DEFAULT_TILT).priceChange, 2)).toBe('0.39');
    expect(pct(inclusionGap(DEFAULT_MEMBERS, 1, DEFAULT_TILT).priceChange, 2)).toBe('1.47');
    // A weight of 50% is 2 members, 10% is all 10.
    expect([pct(inclusionGap(2, DEFAULT_SHARE, DEFAULT_TILT).priceChange, 2), pct(inclusionGap(10, DEFAULT_SHARE, DEFAULT_TILT).priceChange, 2)])
      .toEqual(['0.97', '0.19']);
  });

  test('index weights at rank 1000 and 1001, and the back-of-the-envelope with $100 billion and a $1.4 billion stock', () => {
    const weights = cutoffWeights();
    expect([pct(weights.weights[CUT - 1], 4), pct(weights.weights[CUT], 4), weights.jumpRatio.toFixed(1)]).toEqual(['0.0090', '0.0960', '10.7']);
    expect(CUTOFF_PARAMS.capAtCutoff).toBe(1.4);
    expect(pct(weights.jump, 3)).toBe('0.087');
    const buying = weights.jump * 100e3; // $ million, from $100 billion tracking the bottom index
    expect([buying.toFixed(0), pct(buying / 1e3 / CUTOFF_PARAMS.capAtCutoff)]).toEqual(['87', '6.2']);
  });

  test('the simulation plants the paper\'s first stage and June effect; dots are means over ten ranks', () => {
    expect([CUTOFF_PARAMS.firstStage, pct(CUTOFF_PARAMS.effect, 0), CUT, BIN_WIDTH]).toEqual([0.785, '5', 1000, 10]);
  });

  test('seed 7 at a bandwidth of 100, linear: the jump, the first stage, sharp and fuzzy', () => {
    expect(RD_SEED).toBe(7);
    const fuzzy = rdView(sample, 'june', 'fuzzy', 100, 1);
    const sharp = rdView(sample, 'june', 'sharp', 100, 1);
    expect(fuzzy.nobs).toBe(1042);
    expect(fuzzy.firstStage!.toFixed(3)).toBe('0.826');
    expect([pct(sharp.estimate), pct(sharp.standardError)]).toEqual(['4.7', '1.5']);
    expect(pct(fuzzy.returnFit.right.limit - fuzzy.returnFit.left.limit)).toBe('4.7');
    expect([fuzzy.memberFit.left.limit.toFixed(2), fuzzy.memberFit.right.limit.toFixed(2)]).toEqual(['0.09', '0.92']);
    expect([pct(fuzzy.estimate), pct(fuzzy.standardError)]).toEqual(['5.7', '1.8']);
  });

  test('quiz 2: 4.7% over 0.826, and the distractor 4.7% times 0.826', () => {
    expect([pct(0.047 / 0.826), pct(0.047 * 0.826)]).toEqual(['5.7', '3.9']);
  });

  test('bandwidth: mean and spread of the fuzzy estimate over seeds 1 to 100', () => {
    expect(SPREAD_SEEDS).toBe(100);
    const spread = [50, 100, 300].map((bw) => estimateSpread(bw, 1));
    expect(spread.map((s) => pct(s.mean))).toEqual(['5.1', '5.0', '5.1']);
    expect(spread.map((s) => pct(s.sd))).toEqual(['2.6', '2.0', '1.2']);
    expect(pct(estimateSpread(100, 2).sd)).toBe('2.8');
  });

  test('the May placebo on seed 7', () => {
    const may = rdView(sample, 'may', 'fuzzy', 100, 1);
    expect([pct(may.estimate), pct(may.standardError)]).toEqual(['0.1', '1.9']);
  });

  test('playground: bandwidths of 300 and 50, and the quadratic at 300', () => {
    const wide = rdView(sample, 'june', 'fuzzy', 300, 1);
    expect([wide.nobs, pct(wide.estimate), pct(wide.standardError)]).toEqual([3134, '6.3', '1.1']);
    const narrow = rdView(sample, 'june', 'fuzzy', 50, 1);
    expect([narrow.nobs, pct(narrow.estimate), pct(narrow.standardError)]).toEqual([503, '7.7', '2.8']);
    const quadratic = rdView(sample, 'june', 'fuzzy', 300, 2);
    expect([pct(quadratic.estimate), pct(quadratic.standardError)]).toEqual(['5.8', '1.6']);
  });
});
