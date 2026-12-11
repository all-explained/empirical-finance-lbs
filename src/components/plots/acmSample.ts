import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import { acmEstimate, acmFit, acmInputs, acmSamples, type AcmEstimate, type AcmFit, type AcmInputs, type AcmSample } from '../../lib/finance/acm';
import { useSeriesData } from './seriesSample';

const IDS = ['gsw-svensson-parameters'] as const;

/** The two sample presets, in the order the widgets offer them. */
export const ACM_SAMPLES: { value: AcmSample; label: string }[] = [
  { value: 'paper', label: '1987–2011' },
  { value: 'all', label: 'All months' },
];

/** The annual maturities 1 to 10 years, in months, at which the widgets read the fit. */
export const ACM_FIT_MONTHS: readonly number[] = Array.from({ length: 10 }, (_, i) => 12 * (i + 1));

/** Chapter 44's RegressionLab presets, one per step of the estimator. */
export const ACM_STEPS = { 'acm-var': 1, 'acm-returns': 2, 'acm-cross-section': 3 } as const;
export type AcmPreset = keyof typeof ACM_STEPS;

/** The five-factor Adrian–Crump–Moench estimate on one sample, and what it implies at ACM_FIT_MONTHS. */
export interface AcmView {
  inputs: AcmInputs;
  estimate: AcmEstimate;
  fit: AcmFit;
}

export type AcmViews = Record<AcmSample, AcmView>;

/** Estimate the model on each sample preset. */
export function acmViews(params: Series<'gsw-svensson-parameters'>): AcmViews {
  const views = {} as AcmViews;
  (Object.keys(acmSamples) as AcmSample[]).forEach((sample) => {
    const inputs = acmInputs(params, { sample });
    const estimate = acmEstimate(inputs);
    views[sample] = { inputs, estimate, fit: acmFit(inputs, estimate, ACM_FIT_MONTHS) };
  });
  return views;
}

// The loaded series is one module object, so every widget of the page shares one estimate.
const cache = new WeakMap<Series<'gsw-svensson-parameters'>, AcmViews>();

/** Load gsw-svensson-parameters once and estimate the model on both samples; null while loading. */
export function useAcmViews(): { views: AcmViews | null; failed: boolean } {
  const { data, failed } = useSeriesData(IDS);
  const views = useMemo(() => {
    if (!data) return null;
    const params = data['gsw-svensson-parameters'];
    if (!cache.has(params)) cache.set(params, acmViews(params));
    return cache.get(params) as AcmViews;
  }, [data]);
  return { views, failed };
}
