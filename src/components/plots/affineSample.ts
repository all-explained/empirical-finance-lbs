import {
  oneFactorDefaults, oneFactorModel, twoFactorDefaults, twoFactorModel, type AffineModel, type OneFactorParams,
} from '../../lib/finance/affine';
import { extent, niceTicks } from './format';

/** The two seeded models of Chapter 43, shared by AffineCurve and TermPremium. */
export const MODEL_KINDS = ['one', 'two'] as const;
export type ModelKind = (typeof MODEL_KINDS)[number];
export const MODEL_NAMES: Record<ModelKind, string> = { one: 'One factor', two: 'Two factors' };
/** The model's name inside a sentence, as in "the one-factor model". */
export const MODEL_ADJECTIVES: Record<ModelKind, string> = { one: 'one-factor', two: 'two-factor' };

/** The parameters the widgets let the reader move; the others keep the library's defaults. */
export type ModelSettings = Pick<OneFactorParams, 'persistence' | 'priceOfRisk' | 'priceOfRiskSlope'>;

export const defaultsOf = (kind: ModelKind) => (kind === 'one' ? oneFactorDefaults : twoFactorDefaults);

export function modelOf(kind: ModelKind, settings: Partial<ModelSettings> = {}): AffineModel {
  return kind === 'one' ? oneFactorModel(settings) : twoFactorModel(settings);
}

/**
 * The state for an annualised short rate and, in the two-factor model, a slope factor x₂: the library's short rate
 * is x₁ + x₂, so x₁ is what the short rate leaves for the level.
 */
export function stateOf(kind: ModelKind, shortRate: number, slopeFactor = 0): number[] {
  return kind === 'one' ? [shortRate] : [shortRate - slopeFactor, slopeFactor];
}

/** A y-axis range that covers `values` and at least `base`, with ends on round ticks. */
export function axisRange(values: number[], base: [number, number]): { range: [number, number]; ticks: number[] } {
  const [lo, hi] = extent([...values, ...base]);
  const rough = niceTicks(lo, hi, 5);
  const step = rough[1] - rough[0];
  const range: [number, number] = [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step];
  return { range, ticks: niceTicks(range[0], range[1], 5) };
}
