/**
 * Every number in the prose of chapter 55, recomputed through fundFlows.ts, directly or through the widget's helpers
 * in berkGreenSample.ts, on seeds 1 and 5. The calibration the chapter quotes from Berk & Green's Table 1 (f, σ, α_0,
 * τ_0, α^min) and the minimum size of $5 million are checked as the library's values. Page and equation numbers are
 * citations, not numbers, and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import {
  activeAmount, activeShare, bgParams, criticalSize, exitBelief, expectedFlowByAge, minimumSize, newMoneyFlow,
  sizeFromBelief, skillAboveFeeShare, survivalCurve,
} from '../src/lib/finance/fundFlows';
import { DEFAULT_SEED, DEFAULT_SKILL, fundParams, fundYears, OPEN_YEAR, YEARS } from '../src/components/plots/berkGreenSample';

/** Percent with `digits` decimals, as the chapter prints it. */
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const p = bgParams();
/** The gain k_t on the t-th return. */
const gain = (t: number) => (1 / p.sigma ** 2) / (1 / p.priorSd ** 2 + t / p.sigma ** 2);

describe('chapter 55 prose numbers', () => {
  test('the calibration: Table 1, the costs it implies and the start size', () => {
    expect([p.fee, p.sigma, p.priorMean, p.priorSd, exitBelief(p)].map((v) => pct(v))).toEqual(['1.5', '20.0', '6.5', '6.0', '3.0']);
    expect([minimumSize(p), criticalSize(p)].map((v) => v.toFixed(1))).toEqual(['5.0', '5.0']);
    expect([p.costCoefficient.toFixed(3), p.fixedCost.toFixed(3), (p.fixedCost * 1e6).toFixed(0)]).toEqual(['0.003', '0.075', '75000']);
    const q0 = sizeFromBelief(p.priorMean, p);
    expect([q0.toFixed(1), (q0 / minimumSize(p)).toFixed(1), pct(activeShare(q0, p), 0)]).toEqual(['23.5', '4.7', '46']);
    expect((p.sigma ** 2 / p.priorSd ** 2).toFixed(1)).toBe('11.1');
  });

  test('the seeded fund of the Intuition: seed 1, true skill 10%, years 10 and 30', () => {
    expect([DEFAULT_SEED, pct(DEFAULT_SKILL, 0), OPEN_YEAR, YEARS]).toEqual([1, '10', 10, 30]);
    const { path, rows } = fundYears(DEFAULT_SEED, p, DEFAULT_SKILL);
    expect(path.closingPeriod).toBeNull();
    const at = (t: number) => rows[t];
    expect([pct(at(10).belief), at(10).size.toFixed(1), pct(at(10).share!, 0), pct(at(10).runningMean!)]).toEqual(['8.2', '37.5', '37', '1.1']);
    expect([pct(at(30).belief), at(30).size.toFixed(1), pct(at(30).share!, 0)]).toEqual(['10.8', '65.0', '28']);
    expect([pct(at(1).frozenNet!), pct(at(30).frozenNet!)]).toEqual(['1.6', '-0.2']);
  });

  test('the flow after a ±10% year at ages 2 and 10', () => {
    expect([gain(3).toFixed(3), gain(11).toFixed(3)]).toEqual(['0.071', '0.045']);
    const age2 = expectedFlowByAge(p, 2, [0.1, -0.1]);
    const age10 = expectedFlowByAge(p, 10, [0.1, -0.1]);
    expect([...age2, ...age10].map((v) => pct(v))).toEqual(['42.8', '-36.4', '22.4', '-19.6']);
    // A fund far above the exit belief stays open, and above q^c its flow does not depend on the belief.
    expect(pct(newMoneyFlow(0.2, -0.1, 2, p))).toBe('-31.7');
  });

  test('a skilled manager once her skill is known: size, active share, fees', () => {
    const q = sizeFromBelief(DEFAULT_SKILL, p);
    expect([q.toFixed(1), pct(activeShare(q, p), 0), (p.fee * q).toFixed(2), p.fixedCost.toFixed(3)]).toEqual(['55.6', '30', '0.83', '0.075']);
    // The value added beyond costs, q^act α − a_C (q^act)², equals the fees.
    const active = activeAmount(q, p);
    expect(active * DEFAULT_SKILL - p.costCoefficient * active ** 2).toBeCloseTo(p.fee * q, 12);
  });

  test('survival and the share of managers whose skill beats the fee', () => {
    const { survival } = survivalCurve(p, 5);
    expect([pct(survival[0]), pct(survival[4])]).toEqual(['97.9', '79.4']);
    expect(pct(skillAboveFeeShare(p))).toBe('79.8');
  });

  test('playground: a 3% fee, and priors of 3% and 12%', () => {
    expect(pct(expectedFlowByAge(bgParams({ fee: 0.03 }), 2, [0.1])[0])).toBe('19.9');
    const tight = bgParams({ priorSd: 0.03 });
    const loose = bgParams({ priorSd: 0.12 });
    expect([pct(expectedFlowByAge(tight, 2, [0.1])[0]), pct(survivalCurve(tight, 5).survival[4], 2)]).toEqual(['4.5', '99.99']);
    expect([pct(expectedFlowByAge(loose, 2, [0.1])[0]), pct(survivalCurve(loose, 5).survival[4])]).toEqual(['138.7', '48.8']);
  });

  test('playground: seed 5 closes in year 3 with a true skill of 10%', () => {
    const { path, rows } = fundYears(5, fundParams(0.015, 0.06), DEFAULT_SKILL);
    expect(path.closingPeriod).toBe(3);
    expect(rows.map((r) => pct(r.belief))).toEqual(['6.5', '5.4', '3.8', '2.5']);
  });
});
