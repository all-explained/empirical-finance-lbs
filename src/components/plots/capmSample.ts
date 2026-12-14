import { getColumn, loadSeries, type ColumnName, type Series } from '../../lib/data/series';
import { betas, frontier, frontierFunds, marketSplit, maxSharpeSquared, sampleCovariance, sampleMeans, securityMarketLine, tangencyWeights, varianceTerms, type FrontierPoint } from '../../lib/finance/portfolio';
import { arithmeticMean, excessReturn, sampleVariance } from '../../lib/finance/returns';
import { annualiseMean, annualiseVolatility, meanStandardError } from '../../lib/stats/moments';
import { ols } from '../../lib/stats/ols';
import { useLoaded } from './seriesSample';

export type Portfolio = ColumnName<'ff25-size-bm-monthly'>;
export type Period = 'full' | 'post1963';
export const PERIODS: Record<Period, { start: string; label: string }> = {
  full: { start: '1926-07-01', label: '1926–2026' },
  post1963: { start: '1963-07-01', label: '1963–2026' },
};

/** Monthly decimal excess returns of the 25 portfolios and the market from one start date to the end. */
export interface CapmSample {
  dates: string[];
  names: Portfolio[];
  /** T × 25 excess returns, R_i − R^f. */
  assets: number[][];
  market: number[];
  rf: number[];
}

export function capmSample(ff3: Series<'ff3-monthly'>, ff25: Series<'ff25-size-bm-monthly'>, start: string): CapmSample {
  const names = ff25.columns.slice(1).map((c) => c.name as Portfolio);
  const first = ff3.rows.findIndex(([date]) => date >= start);
  if (first < 0 || ff25.rows[first]?.[0] !== ff3.rows[first][0]) throw new RangeError('ff3 and ff25 dates do not line up');
  const rf = getColumn(ff3, 'RF').slice(first).map((v) => (v as number) / 100);
  const market = getColumn(ff3, 'Mkt-RF').slice(first).map((v) => (v as number) / 100);
  const columns = names.map((name) => getColumn(ff25, name).slice(first));
  const assets = rf.map((r, t) => columns.map((col) => excessReturn((col[t] as number) / 100, r)));
  return { dates: ff3.rows.slice(first).map(([date]) => date), names, assets, market, rf };
}

/** Annualised betas, mean excess returns and CAPM alphas of the 25 portfolios, and the fitted SML. */
export function smlView(s: CapmSample) {
  const beta = betas(s.assets, s.market);
  const meanExcess = sampleMeans(s.assets).map((m) => annualiseMean(m));
  const meanSE = s.names.map((_, j) => annualiseMean(meanStandardError(s.assets.map((row) => row[j]))));
  // The CAPM alpha is the intercept of each time-series regression on the market.
  const fits = s.names.map((_, j) => ols(s.assets.map((row) => row[j]), [s.market]));
  const alpha = fits.map((f) => annualiseMean(f.coefficients[0]));
  const alphaT = fits.map((f) => f.tStats[0]);
  const premium = annualiseMean(arithmeticMean(s.market));
  return { beta, meanExcess, meanSE, alpha, alphaT, premium, fit: securityMarketLine(beta, meanExcess) };
}

/** Annual moments of a few portfolios: mean total return, excess mean, and the covariance of excess returns. */
export function annualMoments(s: CapmSample, picks: readonly Portfolio[]) {
  const idx = picks.map((name) => s.names.indexOf(name));
  const excess = s.assets.map((row) => idx.map((j) => row[j]));
  const rf = annualiseMean(arithmeticMean(s.rf));
  const meanExcess = sampleMeans(excess).map((m) => annualiseMean(m));
  // Under i.i.d. months a covariance scales with the horizon, like a mean.
  const Sigma = sampleCovariance(excess).map((row) => row.map((c) => annualiseMean(c)));
  const marketSd = annualiseVolatility(Math.sqrt(sampleVariance(s.market)));
  const marketMean = rf + annualiseMean(arithmeticMean(s.market));
  return { rf, mean: meanExcess.map((m) => rf + m), Sigma, market: { mean: marketMean, volatility: marketSd } };
}

export interface FrontierView {
  /** Minimum-variance frontier of the risky assets; empty when it is a single point. */
  curve: FrontierPoint[];
  /** Tangency portfolio, or null when 1'Σ⁻¹μᵉ ≤ 0 and no risky portfolio touches the upper CML. */
  tangency: (FrontierPoint & { sharpe: number }) | null;
}

/** Frontier over the target means, and the tangency portfolio, for total means `mean` and riskless rate rf. */
export function frontierView(mean: readonly number[], Sigma: readonly (readonly number[])[], rf: number, targets: readonly number[]): FrontierView {
  const muExcess = mean.map((m) => excessReturn(m, rf));
  let curve: FrontierPoint[] = [];
  // ponytail: one asset or equal means make the frontier a single point; draw no curve then.
  try { curve = frontier(mean, Sigma, targets); } catch { curve = []; }
  let weights: number[];
  try { weights = tangencyWeights(muExcess, Sigma); } catch { return { curve, tangency: null }; }
  const tMean = weights.reduce((sum, w, i) => sum + w * mean[i], 0);
  if (!(tMean > rf)) return { curve, tangency: null };
  const volatility = Math.sqrt(weights.reduce((sum, w, i) => sum + w * Sigma[i].reduce((acc, c, j) => acc + c * weights[j], 0), 0));
  return { curve, tangency: { mean: tMean, volatility, weights, sharpe: Math.sqrt(maxSharpeSquared(muExcess, Sigma)) } };
}

/** The two frontier funds of (7.4), or null when they do not exist (one asset or 1'Σ⁻¹μ = 0). */
export function fundsView(mean: readonly number[], Sigma: readonly (readonly number[])[]) {
  try { return frontierFunds(mean, Sigma); } catch { return null; }
}

/** Chapter 7's two-asset mix: small growth (first) and small value (second), as in the hook. */
export const MIX_ASSETS: readonly Portfolio[] = ['ME1-BM1', 'ME1-BM5'];

/**
 * A mix of two assets with weight `w` in the second and 1 − w in the first, when their correlation is `corr`
 * and their annual excess means and volatilities are fixed: the four terms of w'Σw (7.2), the mix's excess mean,
 * volatility and Sharpe ratio, and the tangency portfolio of the two (weights, Sharpe ratio), or null.
 */
export function mixView(meanExcess: readonly [number, number], vol: readonly [number, number], corr: number, w: number) {
  const cov = corr * vol[0] * vol[1];
  const Sigma = [[vol[0] ** 2, cov], [cov, vol[1] ** 2]];
  const weights = [1 - w, w];
  const terms = varianceTerms(weights, Sigma);
  const variance = terms.flat().reduce((sum, v) => sum + v, 0);
  const mean = weights[0] * meanExcess[0] + weights[1] * meanExcess[1];
  let tangency: { weights: number[]; sharpe: number } | null = null;
  try {
    const tw = tangencyWeights(meanExcess, Sigma);
    if (tw[0] * meanExcess[0] + tw[1] * meanExcess[1] > 0) tangency = { weights: tw, sharpe: Math.sqrt(maxSharpeSquared(meanExcess, Sigma)) };
  } catch { tangency = null; }
  return { Sigma, terms, variance, volatility: Math.sqrt(variance), mean, sharpe: mean / Math.sqrt(variance), tangency };
}

/** Annual CAPM split of each of the 25 portfolios (7.10)–(7.12): beta, alpha, and the three volatilities. */
export function splitView(s: CapmSample) {
  const premium = annualiseMean(arithmeticMean(s.market));
  const marketVol = annualiseVolatility(Math.sqrt(sampleVariance(s.market)));
  const rows = s.names.map((_, j) => {
    const fit = marketSplit(s.assets.map((row) => row[j]), s.market);
    return {
      ...fit,
      // Under i.i.d. months, variances scale with 12 like means, so volatilities with √12.
      totalVol: annualiseVolatility(Math.sqrt(fit.total)),
      systematicVol: annualiseVolatility(Math.sqrt(fit.systematic)),
      idiosyncraticVol: annualiseVolatility(Math.sqrt(fit.idiosyncratic)),
      prediction: fit.beta * premium,
    };
  });
  return { rows, premium, marketVol, marketSharpe: premium / marketVol };
}

const loadCapmData = () => Promise.all([loadSeries('ff3-monthly'), loadSeries('ff25-size-bm-monthly')])
  .then(([ff3, ff25]) => ({ ff3, ff25 }));

/** Load ff3-monthly and ff25-size-bm-monthly once. */
export function useCapmData(): { data: { ff3: Series<'ff3-monthly'>; ff25: Series<'ff25-size-bm-monthly'> } | null; failed: boolean } {
  return useLoaded(loadCapmData);
}
