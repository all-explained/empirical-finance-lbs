import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import type { YieldCurve } from '../../lib/finance/bonds';
import { macroPredictors, spanningInputs, spanningRanges, type SpanningInputs } from '../../lib/finance/spanning';
import { useBondView } from './bondSample';
import { useSeriesData } from './seriesSample';

const IDS = ['fred-macro-monthly'] as const;

/** The two samples of `spanningRanges`: the full GSW sample and the months shared with Bauer and Hamilton. */
export const SAMPLE_KINDS = ['full', 'shared'] as const;
export type SampleKind = (typeof SAMPLE_KINDS)[number];
export const SAMPLE_RANGES: Record<SampleKind, (typeof spanningRanges)[number]> = { full: spanningRanges[0], shared: spanningRanges[1] };

export type SpanningSamples = Record<SampleKind, SpanningInputs>;

/** Samples per redraw of the seeded world: `simulatedSpanning`'s default, about 40 ms on the full sample. */
export const WORLD_SAMPLES = 200;

/** Share of the gains at or above the data's, as `spanningBootstrap` counts its p-value. */
export function shareAtOrAbove(gains: readonly number[], data: number): number {
  return gains.filter((g) => g >= data).length / gains.length;
}

/** The regression data of Chapter 45 on both samples: PC_t from the GSW curve, mac_t from fred-macro-monthly. */
export function spanningSamples(curve: YieldCurve, macro: Series<'fred-macro-monthly'>): SpanningSamples {
  const predictors = macroPredictors(macro);
  return {
    full: spanningInputs(curve, predictors, { range: SAMPLE_RANGES.full }),
    shared: spanningInputs(curve, predictors, { range: SAMPLE_RANGES.shared }),
  };
}

/** Load the GSW curve (through useBondView) and fred-macro-monthly once; null while loading. */
export function useSpanningSamples(): { samples: SpanningSamples | null; failed: boolean } {
  const { view, failed: curveFailed } = useBondView();
  const { data, failed } = useSeriesData(IDS);
  const samples = useMemo(() => (view && data ? spanningSamples(view.curve, data['fred-macro-monthly']) : null), [view, data]);
  return { samples, failed: curveFailed || failed };
}
