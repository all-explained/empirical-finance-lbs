import type { Series } from '../../lib/data/series';
import { hkmQuarterly, intermediaryTest, quarterlyPanel } from '../../lib/finance/intermediaryFactors';
import { capitalShockPath, hkParams, riskPremiumApprox, solveHk, type HkParams } from '../../lib/finance/intermediaryModel';
import { annualiseMean } from '../../lib/stats/moments';

/** He–Krishnamurthy's economy at Table 2's values with the multiplier χ (the library's m) replaced. */
export const modelParams = (chi: number): HkParams => ({ ...hkParams, m: chi });

/** Capital share E/P just before the loss, near the median of the stationary distribution. */
export const START_SHARE = 0.15;
export const DEFAULT_LOSS = 0.1;
export const DEFAULT_SEED = 1;
export const SHOCK_YEARS = 20;
/** Capital shares E/P on the Premium view's axis. */
export const SHARE_RANGE: [number, number] = [0.01, 0.4];

export interface PremiumCurve {
  share: number[];
  premium: number[];
  approximate: number[];
  sharpe: number[];
  /** E/P at which the constraint starts to bind, (1 − ω_bond)/(1 + χ − ω_bond). */
  cutoffShare: number;
}

/** The premium, its approximation γ w^I σ_R² and the Sharpe ratio on a grid of capital shares, decimals a year. */
export function premiumCurve(chi: number, points = 160): PremiumCurve {
  const solution = solveHk(modelParams(chi));
  const [lo, hi] = SHARE_RANGE;
  const share = Array.from({ length: points + 1 }, (_, i) => lo + ((hi - lo) * i) / points);
  const states = share.map((s) => solution.yAtShare(s));
  const exact = states.map((y) => riskPremiumApprox(y, solution));
  return {
    share,
    premium: exact.map((e) => e.exact),
    approximate: exact.map((e) => e.approximate),
    sharpe: states.map((y) => solution.state(y).sharpe),
    cutoffShare: solution.cutoffShare,
  };
}

/** The seeded monthly path after intermediary equity loses `loss` of the assets it holds, from E/P = START_SHARE. */
export const shockPath = (chi: number, loss: number, seed: number) =>
  capitalShockPath(modelParams(chi), START_SHARE, loss, SHOCK_YEARS, seed);

/** He, Kelly & Manela's sample, 1970Q1–2012Q4. */
export const HKM_SAMPLE = { start: '1970-01-01', end: '2012-10-01' } as const;
export type IntermediaryFactor = 'capital' | 'aem';
const FACTOR_COLUMN = { capital: 'intermediary_capital_risk_factor', aem: 'aem_leverage_factor' } as const;
export const INTERMEDIARY_SERIES = ['ff3-monthly', 'ff25-size-bm-monthly', 'hkm-capital-quarterly'] as const;
export type IntermediaryData = {
  'ff3-monthly': Series<'ff3-monthly'>;
  'ff25-size-bm-monthly': Series<'ff25-size-bm-monthly'>;
  'hkm-capital-quarterly': Series<'hkm-capital-quarterly'>;
};

/**
 * The two-pass test of a published intermediary factor on the 25 size and book-to-market portfolios, quarterly,
 * 1970Q1–2012Q4, with an intercept and with or without the market, annualised (× 4). `y` is each portfolio's mean
 * excess return less its market part β̂_{i,W}λ̂_W, so that `y` − (λ̂_0 + λ̂ β̂_i) is the pricing error α̂_i and the
 * fitted line is exact in the factor beta alone.
 */
export function capitalBetaView(data: IntermediaryData, factor: IntermediaryFactor, withMarket: boolean) {
  const series = hkmQuarterly(data['hkm-capital-quarterly'], FACTOR_COLUMN[factor]);
  const panel = quarterlyPanel({ ff3: data['ff3-monthly'], ff25: data['ff25-size-bm-monthly'] }, series, { assets: ['equity'], ...HKM_SAMPLE });
  const test = intermediaryTest(panel, { market: withMarket, intercept: true });
  const yearly = (v: number) => annualiseMean(v, 4);
  const marketPart = test.beta.map((b) => (test.market ? b[1] * test.market.lambda : 0));
  return {
    test,
    names: panel.names,
    beta: test.beta.map((b) => b[0]),
    meanExcess: test.meanExcess.map(yearly),
    y: test.meanExcess.map((m, i) => yearly(m - marketPart[i])),
    alpha: test.alpha.map(yearly),
    intercept: yearly(test.intercept!.lambda),
    slope: yearly(test.factor.lambda),
    first: panel.dates[0],
    last: panel.dates.at(-1)!,
  };
}
