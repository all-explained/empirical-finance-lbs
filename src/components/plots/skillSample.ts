/**
 * Chapter 56 helpers for ValueAdded and for tests/chapter56-numbers.test.ts. Every measure comes from skill.ts:
 * value added, gross and net alpha and the skill estimate of the two funds, and the averages and persistence sorts of
 * the seeded Berk–Green panel (simulateFundPanel, which draws from rng.ts). Returns are monthly decimal excess returns
 * over the risk-free rate; sizes are in $ millions, so value added is in $ millions a month.
 */
import { bgParams } from '../../lib/finance/fundFlows';
import {
  averageSkill, grossAlpha, netAlpha, panelValueAdded, persistenceSort, simulateFundPanel, skillEstimate, valueAdded,
  type FundAlpha, type FundPanel, type PersistenceSort,
} from '../../lib/finance/skill';
import { normalRng } from '../../lib/math/rng';

export const DEFAULT_SEED = 1;

/**
 * The two funds: 10 years of months. The benchmark is the default market of the style guide (mean 0.5%, volatility
 * 4.5% a month). Both funds run the same strategy, so they earn the same gross return: the benchmark plus a gross
 * alpha equal to the fee, 1% a year, plus a residual with volatility 1% a month. Net alpha is then zero, as in
 * Berk & Green. Limit: sizes stay fixed for the 10 years and the alpha does not fall with size, which Chapter 55 says
 * a real fund cannot do; the point is only what each measure counts.
 */
export const TWO_FUNDS = {
  months: 120,
  benchmarkMean: 0.005,
  benchmarkSd: 0.045,
  fee: 0.01 / 12,
  grossAlpha: 0.01 / 12,
  residualSd: 0.01,
  smallSize: 50,
  largeSize: { min: 100, max: 5000, step: 100, initial: 1000 },
} as const;

export interface FundView {
  /** q_i, $ millions, the same every month. */
  size: number;
  /** Fee income q_i f, $ millions a month: the expected value added, since net alpha is zero. */
  feeIncome: number;
  /** V_{i,t}, $ millions a month. */
  valueAdded: number[];
  /** Ŝ_i over months 1, …, t, for t = 1, …, T; the first entry is the first month's V_{i,t}. */
  runningMean: number[];
  /** Ŝ_i over all months, with its standard error. */
  skill: number;
  skillSE: number;
  /** α^g_i and α^n_i, per month. */
  gross: FundAlpha;
  net: FundAlpha;
}

export interface TwoFunds {
  benchmark: number[];
  gross: number[];
  net: number[];
  small: FundView;
  large: FundView;
}

/** The two seeded funds, the small one at TWO_FUNDS.smallSize and the large one at `largeSize`, $ millions. */
export function twoFunds(seed: number, largeSize: number): TwoFunds {
  const { months, benchmarkMean, benchmarkSd, fee, grossAlpha: alpha, residualSd, smallSize } = TWO_FUNDS;
  const z = normalRng(seed);
  const benchmark: number[] = [];
  const gross: number[] = [];
  for (let t = 0; t < months; t++) {
    const b = benchmarkMean + benchmarkSd * z();
    benchmark.push(b);
    gross.push(b + alpha + residualSd * z());
  }
  const net = gross.map((r) => r - fee);
  const view = (size: number): FundView => {
    const values = valueAdded(new Array<number>(months).fill(size), gross, benchmark);
    const whole = skillEstimate(values);
    return {
      size,
      feeIncome: size * fee,
      valueAdded: values,
      runningMean: values.map((v, t) => (t === 0 ? v : skillEstimate(values.slice(0, t + 1)).skill)),
      skill: whole.skill,
      skillSE: whole.standardError,
      gross: grossAlpha(gross, benchmark),
      net: netAlpha(net, benchmark),
    };
  };
  return { benchmark, gross, net, small: view(smallSize), large: view(largeSize) };
}

/** The seeded panel of the chapter: seed 1, Berk & Green's Table 1 run monthly, 2,000 funds over 35 years. */
export const PANEL_SEED = 1;
export const seededPanel = (): FundPanel => simulateFundPanel(PANEL_SEED, bgParams({ periodsPerYear: 12 }));

/** Measurement horizons of the persistence sort, in years, as in Berk & van Binsbergen's Table 4. */
export const HORIZON_YEARS = [3, 4, 5, 6, 7, 8, 9, 10] as const;
export type SortOn = PersistenceSort['sortOn'];

/** Deciles on the skill ratio (or on net alpha) with value added (or net alpha) measured over the next `years`. */
export const persistence = (panel: FundPanel, years: number, sortOn: SortOn): PersistenceSort =>
  persistenceSort(panel, { horizon: 12 * years, sortOn });

/** Table 3's averages on the panel: value added, net abnormal return and fee income, equal- and time-weighted. */
export function panelSummary(panel: FundPanel) {
  const funds = panelValueAdded(panel);
  const valueAddedSeries = funds.map((f) => f.valueAdded);
  const netSeries = funds.map((f) => f.netAbnormal);
  const feeSeries = funds.map((f) => panel.funds[f.fund].sizePrev.map((q, t) => q * panel.funds[f.fund].fee[t]));
  return {
    funds: funds.length,
    valueAdded: { equal: averageSkill(valueAddedSeries, 'equal'), time: averageSkill(valueAddedSeries, 'time') },
    netAlpha: { equal: averageSkill(netSeries, 'equal'), time: averageSkill(netSeries, 'time') },
    fees: { equal: averageSkill(feeSeries, 'equal'), time: averageSkill(feeSeries, 'time') },
  };
}
