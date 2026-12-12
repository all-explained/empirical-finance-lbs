/**
 * Every number of ours in the prose of chapter 56, recomputed through skill.ts by the widgets' helpers: the two funds
 * of skillSample.ts on seeds 1 and 3, the seeded Berk–Green panel (seed 1) for the averages and the persistence sorts,
 * and factorTestSample.ts on the committed ff3-monthly, ff5-monthly, mom-monthly and ff25-size-bm-monthly for the
 * AlphaBars preset. Numbers from Berk & van Binsbergen's tables are theirs and page numbers are citations; neither is
 * recomputed here.
 */
import { describe, expect, test } from 'vitest';
import ff3Json from '../src/data/series/ff3-monthly.json';
import ff5Json from '../src/data/series/ff5-monthly.json';
import momJson from '../src/data/series/mom-monthly.json';
import ff25Json from '../src/data/series/ff25-size-bm-monthly.json';
import type { Series } from '../src/lib/data/series';
import { annualiseMean } from '../src/lib/stats/moments';
import { factorTest } from '../src/components/plots/factorTestSample';
import { benchmarkReturns, skillRatio, valueAdded } from '../src/lib/finance/skill';
import {
  DEFAULT_SEED, HORIZON_YEARS, panelSummary, persistence, seededPanel, TWO_FUNDS, twoFunds,
} from '../src/components/plots/skillSample';

const data = {
  ff3: ff3Json as unknown as Series<'ff3-monthly'>,
  ff5: ff5Json as unknown as Series<'ff5-monthly'>,
  mom: momJson as unknown as Series<'mom-monthly'>,
  ff25: ff25Json as unknown as Series<'ff25-size-bm-monthly'>,
};
/** Percent with `digits` decimals, as the chapter prints it. */
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const year = (v: number, digits = 2) => pct(annualiseMean(v), digits);
const panel = seededPanel();

describe('chapter 56 prose numbers', () => {
  test('intuition: the two funds on seed 1, at $1,000 million and $5,000 million', () => {
    expect([DEFAULT_SEED, TWO_FUNDS.months, TWO_FUNDS.smallSize, TWO_FUNDS.largeSize.initial]).toEqual([1, 120, 50, 1000]);
    expect([pct(TWO_FUNDS.fee * 12, 0), pct(TWO_FUNDS.grossAlpha * 12, 0)]).toEqual(['1', '1']);
    expect(TWO_FUNDS.largeSize.initial / TWO_FUNDS.smallSize).toBe(20);
    const funds = twoFunds(DEFAULT_SEED, 1000);
    for (const fund of [funds.small, funds.large]) {
      expect([year(fund.gross.alpha), year(fund.net.alpha)]).toEqual(['1.08', '0.08']);
    }
    expect([funds.large.skill.toFixed(3), funds.small.skill.toFixed(3), funds.large.skillSE.toFixed(3)]).toEqual(['0.902', '0.045', '0.976']);
    expect(funds.large.skillSE).toBeGreaterThan(funds.large.skill);
    const big = twoFunds(DEFAULT_SEED, 5000);
    expect([year(big.large.gross.alpha), year(big.large.net.alpha), big.large.skill.toFixed(3)]).toEqual(['1.08', '0.08', '4.509']);
  });

  test('playground: seed 3 has a negative gross alpha and negative value added', () => {
    const funds = twoFunds(3, 1000);
    expect(year(funds.large.gross.alpha)).toBe('-0.23');
    expect(funds.large.skill).toBeLessThan(0);
    expect(funds.small.skill).toBeLessThan(0);
  });

  test('formalisation: ex-ante and ex-post averages on the seeded panel', () => {
    expect([panel.funds.length, panel.months / 12]).toEqual([2000, 35]);
    const s = panelSummary(panel);
    expect(s.funds).toBe(1952);
    const ew = s.valueAdded.equal;
    expect([ew.mean.toFixed(4), ew.standardError.toFixed(4), ew.tStat.toFixed(2)]).toEqual(['0.0087', '0.0031', '2.83']);
    expect(Math.round(ew.mean * 1e4) * 100).toBe(8700);
    expect([s.valueAdded.time.mean.toFixed(4), s.valueAdded.time.standardError.toFixed(4)]).toEqual(['0.0571', '0.0025']);
    expect(s.fees.time.mean.toFixed(4)).toBe('0.0550');
    expect(pct(ew.shareBelowZero)).toBe('47.3');
    expect([pct(s.netAlpha.equal.mean, 3), s.netAlpha.equal.tStat.toFixed(1)]).toEqual(['-0.233', '-15.9']);
    expect([pct(s.netAlpha.time.mean, 3), s.netAlpha.time.tStat.toFixed(2)]).toEqual(['0.003', '0.68']);
  });

  test('formalisation: the AlphaBars preset from 1963-07, four models', () => {
    const tests = (['capm', 'ff3', 'carhart', 'ff5'] as const).map((model) => factorTest(data, model, '1963-07-01'));
    for (const t of tests) expect([t.first, t.last, t.T]).toEqual(['1963-07', '2026-08', 758]);
    const meanAbs = tests.map((t) => pct(t.alpha.reduce((sum, a) => sum + Math.abs(a), 0) / t.N, 2));
    expect(meanAbs).toEqual(['2.36', '1.04', '0.96', '1.05']);
    expect(tests.map((t) => t.grs.pValue.toExponential(1))).toEqual(['7.4e-11', '8.3e-9', '2.8e-7', '2.6e-7']);
    expect(tests.every((t) => t.grs.pValue < 0.05)).toBe(true);
    expect(pct(tests[1].alpha[0], 2)).toBe('-5.58');
  });

  test('formalisation: persistence of value added and of net alpha at 3, 5 and 10 years', () => {
    const value = [3, 5, 10].map((years) => persistence(panel, years, 'valueAdded'));
    expect(value.map((r) => r.deciles[9].mean.toFixed(3))).toEqual(['0.120', '0.121', '0.095']);
    expect(value.map((r) => r.deciles[9].standardError.toFixed(3))).toEqual(['0.016', '0.012', '0.012']);
    expect(value.map((r) => pct(r.topBeatsBottom))).toEqual(['63.1', '65.1', '58.2']);
    const net = [3, 5, 10].map((years) => persistence(panel, years, 'netAlpha'));
    expect(net.map((r) => (r.spread.mean / r.spread.standardError).toFixed(2))).toEqual(['-0.76', '-0.28', '-0.29']);
  }, 60000);

  test('playground: at 5 years the bottom decile beats deciles 2 to 5, because half of it closes', () => {
    const value = persistence(panel, 5, 'valueAdded').deciles.map((d) => d.mean);
    expect(value[0].toFixed(3)).toBe('0.055');
    expect(Math.max(...value.slice(1, 5))).toBeLessThan(value[0]);
    // persistenceSort's ranking at each sort date, redone to follow the bottom decile's funds over the 5 years.
    const horizon = 60;
    const bottom = { funds: 0, closed: 0, alpha: 0, survivorAlpha: 0, survivorGrowth: 0 };
    for (let start = panel.months - horizon; start >= 24; start -= horizon) {
      const ranked = panel.funds
        .filter((fund) => start - fund.open >= 24 && fund.open + fund.sizePrev.length > start)
        .map((fund) => {
          const [gross, size] = [fund.gross.slice(0, start - fund.open), fund.sizePrev.slice(0, start - fund.open)];
          const { benchmark } = benchmarkReturns(gross, panel.indexReturns.map((series) => series.slice(fund.open, start)));
          return { fund, signal: skillRatio(valueAdded(size, gross, benchmark)) };
        })
        .sort((x, y) => x.signal - y.signal);
      for (const { fund } of ranked.slice(0, Math.ceil(ranked.length / 10))) {
        bottom.funds += 1;
        bottom.alpha += fund.alpha;
        const life = fund.open + fund.sizePrev.length;
        if (life < start + horizon) {
          bottom.closed += 1;
        } else {
          bottom.survivorAlpha += fund.alpha;
          bottom.survivorGrowth += fund.sizePrev[start + horizon - 1 - fund.open] / fund.sizePrev[start - fund.open];
        }
      }
    }
    const survivors = bottom.funds - bottom.closed;
    expect(pct(bottom.closed / bottom.funds, 0)).toBe('52');
    // The survivors are more skilled than the decile as a whole, and their funds grow as investors learn.
    expect(bottom.survivorAlpha / survivors).toBeGreaterThan(bottom.alpha / bottom.funds);
    expect(bottom.survivorGrowth / survivors).toBeGreaterThan(1.5);
  }, 60000);

  test('playground: at every horizon the top decile is highest and every decile adds value; net alpha sorts split', () => {
    expect([HORIZON_YEARS[0], HORIZON_YEARS.at(-1)]).toEqual([3, 10]);
    for (const years of HORIZON_YEARS) {
      const value = persistence(panel, years, 'valueAdded').deciles.map((d) => d.mean);
      expect(value.every((v) => v > 0)).toBe(true);
      expect(Math.max(...value)).toBe(value[9]);
      const net = persistence(panel, years, 'netAlpha');
      expect(net.topBeatsBottom).toBeGreaterThan(0.45);
      expect(net.topBeatsBottom).toBeLessThan(0.55);
    }
  }, 120000);
});
