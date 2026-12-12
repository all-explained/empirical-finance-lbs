import type { Series } from '../../lib/data/series';
import { arithmeticMean } from '../../lib/finance/returns';
import {
  crossSectionalZeroBeta, DI_TELLA_SAMPLE, smlWithIntercept, zeroBetaPanel, type ZeroBetaAssets, type ZeroBetaData,
} from '../../lib/finance/zeroBeta';
import { annualiseMean } from '../../lib/stats/moments';

export const ZERO_BETA_SERIES = [
  'ff5-monthly', 'ff25-size-beta-monthly', 'ff25-size-bm-monthly', 'ff30-industry-monthly', 'goyal-welch-monthly',
  'fed-ebp-monthly', 'fred-unrate-monthly',
] as const;
export type ZeroBetaSeries = { [K in (typeof ZERO_BETA_SERIES)[number]]: Series<K> };

export type AssetChoice = ZeroBetaAssets | 'all';
export const ASSET_CHOICES: Record<AssetChoice, { label: string; sets: readonly ZeroBetaAssets[] }> = {
  'size-beta': { label: 'Size–beta', sets: ['size-beta'] },
  'size-bm': { label: 'Size–value', sets: ['size-bm'] },
  industry: { label: 'Industries', sets: ['industry'] },
  all: { label: 'All 80', sets: ['size-beta', 'size-bm', 'industry'] },
};

export type ZeroBetaPeriod = 'paper' | 'recent' | 'all';
// The panel needs every instrument a month before each return month: fed-ebp-monthly starts in January 1973, and
// fred-unrate-monthly has no value for October 2025, so return months stop at October 2025.
export const ZERO_BETA_PERIODS: Record<ZeroBetaPeriod, { start: string; end: string; label: string }> = {
  paper: { ...DI_TELLA_SAMPLE, label: '1973–2020' },
  recent: { start: '2001-01-01', end: '2025-10-01', label: '2001–2025' },
  all: { start: DI_TELLA_SAMPLE.start, end: '2025-10-01', label: '1973–2025' },
};

/** The loaded series under the names zeroBetaPanel expects. */
export const asZeroBetaData = (data: ZeroBetaSeries): ZeroBetaData => ({
  ff5: data['ff5-monthly'],
  sizeBeta: data['ff25-size-beta-monthly'],
  sizeBm: data['ff25-size-bm-monthly'],
  industry: data['ff30-industry-monthly'],
  goyalWelch: data['goyal-welch-monthly'],
  ebp: data['fed-ebp-monthly'],
  unemployment: data['fred-unrate-monthly'],
});

/**
 * Chapter 66's security market line with a free intercept: CAPM betas and mean raw returns of the chosen test assets
 * (smlWithIntercept), the intercept R̂⁰ with its Fama–MacBeth and Shanken standard errors (crossSectionalZeroBeta on
 * excess returns, whose intercept plus the mean bill is the same R̂⁰), the mean bill rate and the mean market return
 * that fix the CAPM line. Every rate is annualised (× 12); betas are not.
 */
export function zeroBetaView(data: ZeroBetaSeries, assets: AssetChoice, period: ZeroBetaPeriod) {
  const { start, end } = ZERO_BETA_PERIODS[period];
  const panel = zeroBetaPanel(asZeroBetaData(data), { start, end, assets: ASSET_CHOICES[assets].sets });
  const sml = smlWithIntercept(panel.returns, panel.market, panel.riskFree);
  const excess = panel.returns.map((row, t) => row.map((value) => value - panel.riskFree[t]));
  const marketExcess = panel.market.map((m, t) => [m - panel.riskFree[t]]);
  const cs = crossSectionalZeroBeta(excess, marketExcess, { kind: 'excess', riskFree: panel.riskFree });
  return {
    names: panel.names,
    beta: sml.beta,
    meanReturn: sml.meanReturn.map((m) => annualiseMean(m)),
    zeroBeta: annualiseMean(cs.zeroBeta),
    fmbSE: annualiseMean(cs.fmbSE),
    shankenSE: annualiseMean(cs.shankenSE),
    slope: annualiseMean(cs.lambda[0]),
    riskFree: annualiseMean(cs.riskFree),
    spread: annualiseMean(cs.spread),
    market: annualiseMean(arithmeticMean(panel.market)),
    first: panel.dates[0].slice(0, 7),
    last: panel.dates.at(-1)!.slice(0, 7),
    months: panel.dates.length,
  };
}
export type ZeroBetaView = ReturnType<typeof zeroBetaView>;
