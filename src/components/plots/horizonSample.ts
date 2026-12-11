import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import { entropyBoundEstimate, type EntropyBoundEstimate } from '../../lib/finance/entropy';
import {
  campbellCochraneHorizon, campbellCochraneHorizonParams, dataHorizonDependence, differenceHabitParams, differenceHabitSdf,
  horizonDependenceBand, jumpHorizon, jumpPresets, maxHorizon, powerUtilityParams, powerUtilitySdf, ratioHabitParams,
  ratioHabitSdf, recursiveParams, recursiveSdf, type DataHorizonDependence, type HorizonProfile, type HorizonSample,
} from '../../lib/finance/horizonDependence';
import { useSeriesData } from './seriesSample';

/** Horizons of Chapter 48, 1 to 120 months. */
export const HORIZONS = Array.from({ length: maxHorizon }, (_, k) => k + 1);

export type ModelName = 'power' | 'recursive' | 'ratioHabit' | 'differenceHabit' | 'campbellCochrane' | 'jumps';

export interface HorizonModel {
  label: string;
  /** TeX of the persistence the slider moves. */
  persistence: string;
  /** The persistence of the preset (Backus, Chernov & Zin's Tables 2–4). */
  preset: number;
  /** The largest persistence the slider reaches. */
  max: number;
  profile: (phi: number) => HorizonProfile;
}

/** The six models of the widget, each with its preset and the one persistence a slider moves. */
export const MODELS: Record<ModelName, HorizonModel> = {
  power: {
    label: 'Power utility',
    persistence: '\\phi_x',
    preset: powerUtilityParams.phiX,
    max: 0.999,
    profile: (phiX) => powerUtilitySdf({ ...powerUtilityParams, phiX }),
  },
  recursive: {
    label: 'Long-run risk',
    persistence: '\\phi_x',
    preset: recursiveParams.phiX,
    // Above φ_x = 0.995 the fixed point for ρ_U of recursiveSdf no longer converges.
    max: 0.995,
    profile: (phiX) => recursiveSdf({ ...recursiveParams, phiX }),
  },
  ratioHabit: {
    label: 'Ratio habit',
    persistence: '\\phi_X',
    preset: ratioHabitParams.phiHabit,
    max: 0.999,
    profile: (phiHabit) => ratioHabitSdf({ ...ratioHabitParams, phiHabit }),
  },
  differenceHabit: {
    label: 'Difference habit',
    persistence: '\\phi_X',
    preset: differenceHabitParams.phiHabit,
    max: 0.999,
    profile: (phiHabit) => differenceHabitSdf({ ...differenceHabitParams, phiHabit }),
  },
  campbellCochrane: {
    label: 'Campbell–Cochrane',
    persistence: '\\phi_s',
    preset: campbellCochraneHorizonParams.phiS,
    max: 0.999,
    profile: (phiS) => campbellCochraneHorizon({ ...campbellCochraneHorizonParams, phiS }),
  },
  jumps: {
    label: 'Jumps',
    persistence: '\\phi_{\\mathrm{J}}',
    preset: jumpPresets.persistentJump.phiJ,
    max: 0.999,
    profile: (phiJ) => jumpHorizon({ ...jumpPresets.persistentJump, phiJ }),
  },
};

export const MODEL_NAMES = Object.keys(MODELS) as ModelName[];

/**
 * The persistences a slider steps through: 0 to 0.75 by 0.05, 0.8 to 0.99 by 0.01, then by 0.001 up to the model's
 * max, finer where H(n) moves fastest, with the preset added so that the slider starts exactly on it.
 */
export function persistenceGrid({ preset, max }: HorizonModel): number[] {
  const coarse = Array.from({ length: 16 }, (_, k) => k / 20);
  const middle = Array.from({ length: 20 }, (_, k) => (80 + k) / 100);
  const fine = Array.from({ length: Math.round((max - 0.99) * 1000) }, (_, k) => (991 + k) / 1000);
  return [...new Set([...coarse, ...middle, ...fine, preset])].sort((a, b) => a - b);
}

const IDS = ['gsw-svensson-parameters', 'ff3-monthly', 'ff25-size-bm-monthly'] as const;
export type HorizonData = { [K in (typeof IDS)[number]]: Series<K> };

export interface HorizonView {
  /** H(n) at every horizon of HORIZONS, on each sample. */
  samples: Record<HorizonSample, DataHorizonDependence>;
  /** The entropy bound on the months of the GSW curve: the largest mean log excess return. */
  bound: EntropyBoundEstimate;
}

/** H(n) on both samples of `horizonSamples`, and the entropy bound from 1985-11, where the GSW curve starts. */
export function horizonView(data: HorizonData): HorizonView {
  const params = data['gsw-svensson-parameters'];
  return {
    samples: {
      all: dataHorizonDependence(params, HORIZONS, 'all'),
      bcz: dataHorizonDependence(params, HORIZONS, 'bcz'),
    },
    bound: entropyBoundEstimate({ ff3: data['ff3-monthly'], ff25: data['ff25-size-bm-monthly'] }, { preset: 'gsw' }),
  };
}

/** The two tests of the chapter: entropy at least the bound, and |H(60)| within the band. */
export function modelTests(profile: HorizonProfile, bound: number) {
  const h = profile.horizonDependence(horizonDependenceBand.maturity);
  return { entropy: profile.entropy, h, entropyPass: profile.entropy >= bound, horizonPass: Math.abs(h) <= horizonDependenceBand.bound };
}

/** Load the GSW parameters and the equity data once. */
export function useHorizonData(): { view: HorizonView | null; failed: boolean } {
  const { data, failed } = useSeriesData(IDS);
  const view = useMemo(() => (data ? horizonView(data) : null), [data]);
  return { view, failed };
}
