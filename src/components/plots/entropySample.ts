import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import {
  entropyBoundEstimate, jumpEntropy, lognormalEntropy, logExcessReturns, logRiskFree, permanentBound, samplePresets,
  type EntropyBoundEstimate, type EquityColumn, type Estimate, type PermanentBound, type SamplePreset, type TermPremiumMeasure,
} from '../../lib/finance/entropy';
import { sampleVariance, simpleFromLog } from '../../lib/finance/returns';
import { meanStandardError, sharpeRatio } from '../../lib/stats/moments';
import { useSeriesData } from './seriesSample';

const IDS = ['ff3-monthly', 'ff25-size-bm-monthly', 'gsw-svensson-parameters'] as const;
export type EntropyData = { [K in (typeof IDS)[number]]: Series<K> };

export const PRESETS = Object.keys(samplePresets) as SamplePreset[];
/** The risky asset of the bound: the market, or the one of the market and the 25 portfolios with the largest mean. */
export const RISKY_ASSETS = ['market', 'largest'] as const;
export type RiskyAsset = (typeof RISKY_ASSETS)[number];

export interface AssetView {
  name: EquityColumn;
  /** Mean monthly log excess return E[r_{t+1} − r^f_t], with its Newey–West standard error: the entropy bound. */
  bound: Estimate;
  /** Monthly Sharpe ratio of the simple excess return R_{t+1} − R^f_t on the same months, with its standard error. */
  sharpe: Estimate;
}

export interface EntropyView {
  estimate: EntropyBoundEstimate;
  assets: Record<RiskyAsset, AssetView>;
}

export interface EntropyViews {
  presets: Record<SamplePreset, EntropyView>;
  /** The Alvarez–Jermann bound with the market as the risky asset, at 25 and 29 years, for each term-premium measure. */
  permanent: Record<TermPremiumMeasure, PermanentBound[]>;
}

/**
 * The monthly Sharpe ratio of an asset's simple excess return on the preset's months, R − R^f = e^{r^f}(e^{r − r^f} − 1),
 * rebuilt from the library's log returns. Its standard error is s.e.(mean)/sd, which ignores the error in sd.
 */
function sharpeOf(data: EntropyData, name: EquityColumn, preset: SamplePreset): Estimate {
  const { start } = samplePresets[preset];
  const rows = { ff3: data['ff3-monthly'], ff25: data['ff25-size-bm-monthly'] };
  const rf = logRiskFree(rows.ff3).values;
  const { dates, values } = logExcessReturns(rows, name);
  const excess = values.flatMap((rx, t) => (start === null || dates[t] >= start ? [simpleFromLog(rx + rf[t]) - simpleFromLog(rf[t])] : []));
  return { value: sharpeRatio(excess), se: meanStandardError(excess) / Math.sqrt(sampleVariance(excess)) };
}

function presetView(data: EntropyData, preset: SamplePreset): EntropyView {
  const estimate = entropyBoundEstimate({ ff3: data['ff3-monthly'], ff25: data['ff25-size-bm-monthly'] }, { preset });
  const asset = (name: EquityColumn, bound: Estimate): AssetView => ({ name, bound, sharpe: sharpeOf(data, name, preset) });
  return {
    estimate,
    assets: { market: asset('Mkt', estimate.market), largest: asset(estimate.largest.name, estimate.largest) },
  };
}

/** Every number Chapter 47 shows from the data, computed once. The chapter's widgets and its numbers test share it. */
export function entropyViews(data: EntropyData): EntropyViews {
  const ff3 = data['ff3-monthly'];
  const market = logExcessReturns({ ff3, ff25: data['ff25-size-bm-monthly'] }, 'Mkt');
  const permanent = (termPremium: TermPremiumMeasure) => permanentBound(market, data['gsw-svensson-parameters'], logRiskFree(ff3), { termPremium });
  return {
    presets: Object.fromEntries(PRESETS.map((p) => [p, presetView(data, p)])) as Record<SamplePreset, EntropyView>,
    permanent: { holding: permanent('holding'), yield: permanent('yield') },
  };
}

// Both widgets sit in one chapter but hydrate as separate islands; the loaded series objects are shared module
// chunks, so keying on one of them lets the second island reuse the first island's result.
const cache = new WeakMap<object, EntropyViews>();

/** Load the three series once and compute the views once per page. */
export function useEntropyViews(): { views: EntropyViews | null; failed: boolean } {
  const { data, failed } = useSeriesData(IDS);
  const views = useMemo(() => {
    if (!data) return null;
    const key = data['ff3-monthly'];
    if (!cache.has(key)) cache.set(key, entropyViews(data));
    return cache.get(key)!;
  }, [data]);
  return { views, failed };
}

export const ASSET_LABELS: Record<RiskyAsset, string> = { market: 'Market', largest: 'Largest mean' };

/** The years of a preset's sample, such as "1926–2026", for a Segmented label. */
export function presetLabel(views: EntropyViews, preset: SamplePreset): string {
  const { start, end } = views.presets[preset].estimate;
  return `${start.slice(0, 4)}–${end.slice(0, 4)}`;
}

/** An asset's name in a sentence: "the market", or the portfolio's column, such as "ME1-BM5". */
export function assetName(name: EquityColumn): string {
  return name === 'Mkt' ? 'the market' : name;
}

/** σ(log M) a month, or σ of its normal part: the range of both widgets' slider and x-axis, and the curves' grid. */
export const SIGMA: [number, number] = [0, 0.2];
export const SIGMA_STEP = 0.005;
export const SIGMA_TICKS = [0, 0.05, 0.1, 0.15, 0.2];
export const DEFAULT_SIGMA = 0.1;
export const SIGMA_GRID = Array.from({ length: 81 }, (_, k) => (SIGMA[1] * k) / 80);

/**
 * Backus, Chernov & Zin's (2014) jump model, Table 4 column 2 (working paper pdf p. 47): γ = 5, one jump a century on
 * average, each a normal draw with mean −0.3 and standard deviation 0.15 in log consumption growth.
 */
export const JUMPS = { gamma: 5, jumpIntensity: 0.01 / 12, jumpMean: -0.3, jumpSd: 0.15 } as const;
export const SDF_SHAPES = ['normal', 'jumps'] as const;
export type SdfShape = (typeof SDF_SHAPES)[number];

/**
 * Entropy of an SDF whose normal part of log M has standard deviation σ: σ²/2 when log M is normal, plus the jump term
 * of `jumpEntropy` when JUMPS are added. The normal part of m is −γ times that of Δc, so σ_N = σ/γ.
 */
export function sdfEntropy(sigma: number, shape: SdfShape): number {
  return shape === 'normal' ? lognormalEntropy(sigma) : jumpEntropy({ ...JUMPS, sigmaN: sigma / JUMPS.gamma }).total;
}
