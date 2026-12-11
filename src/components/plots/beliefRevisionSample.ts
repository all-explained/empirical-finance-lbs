import {
  anticipatedUtilityPrices, ar1Learner, fixedParameters, historicalPrior, jlmPricing, learningSample, lookAheadPrior, simulateLearningEconomy,
  type Ar1Parameters, type Ar1Prior, type Ar1Step, type AnticipatedUtilityPrices,
} from '../../lib/finance/consumptionLearning';
import { annualConsumption, quarterlySample, type ConsumptionSample } from '../../lib/finance/consumptionPuzzle';
import type { QuarterlyConsumptionData } from './consumptionSample';

export type Source = 'seeded' | 'data';
export type PriorName = 'historical' | 'lookAhead' | 'fixed';

export const DEFAULT_SEED = 1;
/** A seeded economy is as long as JLM's window on our data: 228 quarters, 1952-Q2 to 2009-Q1. */
export const SEEDED_QUARTERS = 228;

/** What every path needs from the data: the quarterly sample, the historical prior and the seeded economy's truth. */
export interface LearningInputs {
  sample: ConsumptionSample;
  historical: Ar1Prior;
  /** The seeded economy's true AR(1): the full-sample OLS fit of our quarterly growth over JLM's window. */
  truth: Ar1Parameters;
}

export function learningInputs(data: QuarterlyConsumptionData): LearningInputs {
  const sample = quarterlySample(data.cay, data.goyalWelchMonthly);
  const truth = fixedParameters(learningSample(sample, 'jlm').dc);
  if (truth.kind !== 'fixed') throw new Error('fixedParameters gives a point mass');
  return { sample, historical: historicalPrior(annualConsumption(data.consumption)), truth: truth.params };
}

/** One learning path: quarterly growth, the beliefs after each quarter, prices, and the cumulative surprise. */
export interface BeliefPath {
  /** First day of each quarter for the data; null for a seeded path, whose quarters are counted from 0. */
  dates: string[] | null;
  dc: number[];
  beliefs: Ar1Step[];
  prices: AnticipatedUtilityPrices;
  /**
   * Realised minus ex-ante log excess return of the levered claim, summed from the first quarter up to quarter t:
   * entry 0 is 0 and entry t adds r_{m,s+1} − r^f_s − E_s[r_{m,s+1} − r^f_s] for s < t. Quarterly log points.
   */
  surprise: number[];
}

/** The prior a path learns from. The look-ahead and fixed priors use the very growth series they then learn from. */
function priorFor(name: PriorName, inputs: LearningInputs, dc: readonly number[]): Ar1Prior {
  if (name === 'historical') return inputs.historical;
  return name === 'lookAhead' ? lookAheadPrior(dc) : fixedParameters(dc);
}

function cumulative(prices: AnticipatedUtilityPrices): number[] {
  let sum = 0;
  return [0, ...prices.excess.map((excess, t) => (sum += excess - prices.exAnte[t]))];
}

/**
 * The beliefs and prices of `prior` on our quarterly growth (1952-Q2 to the last committed quarter) or on a
 * seeded economy of SEEDED_QUARTERS quarters whose growth follows `inputs.truth`. Every path prices with JLM's
 * γ = 10, ψ = 1.5, δ = 0.998³ and leverage 4.5. A seed gives the same growth under every prior.
 */
export function beliefPath(inputs: LearningInputs, source: Source, prior: PriorName, seed = DEFAULT_SEED): BeliefPath {
  const { preferences, leverage } = jlmPricing;
  const economy = (dcPrior: Ar1Prior) => ({ truth: inputs.truth, prior: dcPrior, preferences, leverage });
  if (source === 'seeded') {
    // The growth does not depend on the prior, so a first run at the truth gives the path that the priors need.
    const { dc } = simulateLearningEconomy(seed, economy({ kind: 'fixed', params: inputs.truth }), SEEDED_QUARTERS);
    const path = simulateLearningEconomy(seed, economy(priorFor(prior, inputs, dc)), SEEDED_QUARTERS);
    return { dates: null, ...path, surprise: cumulative(path.prices) };
  }
  const { dc, dates } = inputs.sample;
  const beliefs = ar1Learner(priorFor(prior, inputs, dc), dc);
  const prices = anticipatedUtilityPrices(beliefs, preferences, leverage);
  return { dates, dc, beliefs, prices, surprise: cumulative(prices) };
}
