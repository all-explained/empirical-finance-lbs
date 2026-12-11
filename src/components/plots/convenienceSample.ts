import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import {
  convenienceRanges, convenienceRegression, convenienceSample, exponentialDemand, type ConvenienceRegression,
  type ConvenienceSample, type DemandParams, type ExponentialDemand,
} from '../../lib/finance/convenience';
import { useSeriesData } from './seriesSample';

const IDS = ['goyal-welch-annual', 'fred-debt-gdp-annual', 'fred-treasury-monthly'] as const;
export type ConvenienceData = { [K in (typeof IDS)[number]]: Series<K> };

/** The two presets of `convenienceSample`: the paper's years (1939–2005 here) and every year of our data. */
export type Preset = keyof typeof convenienceRanges;
export const PRESETS = Object.keys(convenienceRanges) as Preset[];

/** One preset's sample, with the check against the 20-year yield, and its two fits without controls. */
export interface ConvenienceView {
  sample: ConvenienceSample;
  /** Table I, column (1): cs_t on log dg_t. */
  log: ConvenienceRegression;
  /** Table VII, column (1): cs_t on e^{b_cy dg_t}. */
  exponential: ExponentialDemand;
}

export function convenienceView(data: ConvenienceData, preset: Preset): ConvenienceView {
  const sample = convenienceSample(data['goyal-welch-annual'], data['fred-debt-gdp-annual'], {
    range: preset, treasury: data['fred-treasury-monthly'],
  });
  return { sample, log: convenienceRegression(sample), exponential: exponentialDemand(sample) };
}

/** Load the three series once and build both presets. Chapter 46 and its numbers test share it. */
export function useConvenienceViews(): { views: Record<Preset, ConvenienceView> | null; failed: boolean } {
  const { data, failed } = useSeriesData(IDS);
  const views = useMemo(
    () => (data ? Object.fromEntries(PRESETS.map((p) => [p, convenienceView(data, p)])) as Record<Preset, ConvenienceView> : null),
    [data],
  );
  return { views, failed };
}

export type DemandForm = 'log' | 'exponential';

/** The fitted demand curve of a view in either form, shifted by the strength of safety demand ξ. */
export function fittedDemand(view: ConvenienceView, form: DemandForm, shifter = 1): DemandParams {
  return form === 'log'
    ? { form, intercept: view.log.intercept.estimate, semiElasticity: view.log.semiElasticity.estimate, shifter }
    : { form, ...view.exponential.params, shifter };
}
