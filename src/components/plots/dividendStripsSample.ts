import {
  gormsenModel, gormsenStrips, gormsenVariant, lucasDefaults, lucasStrips, seededOptionChain, shillerCycle, stripFromChain,
  type ChainStrips, type GormsenModel, type GormsenVariant, type ShillerCycle,
} from '../../lib/finance/dividendStrips';
import type { Valuation } from './persistenceSample';

/** The widget's models: the Lucas benchmark and Gormsen's model with both, one or the other priced risk. */
export type StripModel = 'lucas' | GormsenVariant;
export const MODELS: { value: StripModel; label: string }[] = [
  { value: 'lucas', label: 'Lucas (one risk, i.i.d. growth)' },
  { value: 'two-factor', label: 'Gormsen (two priced risks)' },
  { value: 'dividend-risk', label: 'Dividend risk only' },
  { value: 'discount-rate-risk', label: 'Discount-rate risk only' },
];

/** Strip maturities 1 to 120 months. */
export const MAX_N = 120;
export const MATURITIES = Array.from({ length: MAX_N }, (_, i) => i + 1);
/** The short and long ends of the slope: the 1-month and the 120-month strip. */
export const SHORT_N = 1;
export const LONG_N = MAX_N;
/** Option expiries of the seeded chain, in months, as the 6- to 24-month claims of van Binsbergen et al. (pdf p. 12). */
export const EXPIRIES = [6, 12, 18, 24];
/** The chain's index level and its quote noise in index points. */
export const CHAIN_INDEX = 1000;
export const QUOTE_NOISE = 0.5;
export const DEFAULT_SEED = 1;
/** Slider stop of x^D_t = x̄^D on the 61-point grid of shillerCycle. */
export const CYCLE_CENTRE = 30;

export const twoFactor: GormsenModel = gormsenModel();

/** Gormsen's model for a variant; null for Lucas. */
export function gormsenOf(model: StripModel): GormsenModel | null {
  return model === 'lucas' ? null : gormsenVariant(twoFactor, model);
}

export interface StripView {
  /** P^{D,(n)}_t / P_t for n = 1, …, 120: each strip's share of the index price. */
  share: number[];
  /** P^{D,(n)}_t / D_t for n = 1, …, 120. */
  priceDividend: number[];
  /** λ^{D,(n)}_d and λ^{D,(n)}_{x,t}, and their sum, annualised (Lucas: the one premium γσ_c² is all dividend risk). */
  dividendPremium: number[];
  discountRatePremium: number[];
  expected: number[];
  /** P_t / D_t and the index d_t − p_t = log(12 D_t / P_t). */
  indexPriceDividend: number;
  indexDividendPrice: number;
  /** Expected excess return of the 120-month strip less the 1-month strip's, a year. */
  slope: number;
  /** Log risk-free rate per month. */
  rf: number;
}

/** Strip prices, premia and yields of a model at the price of discount-rate risk x^D_t = x, with z^D_t = 0. */
export function stripView(model: StripModel, x: number): StripView {
  const g = gormsenOf(model);
  if (!g) {
    const lucas = lucasStrips(lucasDefaults, MAX_N);
    const premium = 12 * lucas.expectedExcessReturn;
    return {
      share: lucas.strips.map((p) => p / lucas.priceDividend),
      priceDividend: lucas.strips,
      dividendPremium: MATURITIES.map(() => premium),
      discountRatePremium: MATURITIES.map(() => 0),
      expected: MATURITIES.map(() => premium),
      indexPriceDividend: lucas.priceDividend,
      indexDividendPrice: Math.log(12 / lucas.priceDividend),
      slope: 0,
      rf: lucas.riskFreeRate,
    };
  }
  const s = gormsenStrips(g, { z: 0, x }, MATURITIES);
  return {
    share: s.priceDividend.map((p) => p / s.indexPriceDividend),
    priceDividend: s.priceDividend,
    dividendPremium: s.dividendPremium,
    discountRatePremium: s.discountRatePremium,
    expected: s.expectedExcessReturn,
    indexPriceDividend: s.indexPriceDividend,
    indexDividendPrice: s.indexDividendPrice,
    slope: s.expectedExcessReturn[LONG_N - 1] - s.expectedExcessReturn[SHORT_N - 1],
    rf: g.rf,
  };
}

/**
 * The cycle slider's grid of x^D_t and the place of each model's index d_t − p_t in Shiller's history. A model whose
 * index does not move with x^D_t (Lucas, dividend risk only) has no cycle: null.
 */
export function cyclesOf(valuation: Valuation): Record<StripModel, ShillerCycle | null> & { grid: number[] } {
  const two = shillerCycle(valuation, twoFactor);
  return {
    grid: two.x,
    lucas: null,
    'two-factor': two,
    'dividend-risk': null,
    'discount-rate-risk': shillerCycle(valuation, gormsenOf('discount-rate-risk')!),
  };
}

export interface RecoveredStrips {
  /** Put–call parity at every strike and the median, per expiry. */
  chain: ChainStrips[];
  /** The model's P^{D,(1:n)}_t for n = 1, …, 24, in index points: what the chain plants. */
  cumulative: number[];
}

/**
 * The first strips recovered from a seeded option chain. The chain plants the model's strips on an index at 1000:
 * the cash dividend of month n is P^{D,(n)}_t e^{r^f n}, so its present value at the riskless rate is the strip's price,
 * and each put and call carries quote noise of 0.5 index points.
 */
export function recoveredStrips(view: StripView, seed: number): RecoveredStrips {
  const last = EXPIRIES[EXPIRIES.length - 1];
  const prices = view.share.slice(0, last).map((s) => s * CHAIN_INDEX);
  const chain = seededOptionChain(seed, {
    S: CHAIN_INDEX,
    r: view.rf,
    maturities: EXPIRIES,
    dividends: prices.map((p, i) => p * Math.exp(view.rf * (i + 1))),
    noise: QUOTE_NOISE,
  });
  const cumulative: number[] = [];
  prices.reduce((sum, p) => (cumulative.push(sum + p), sum + p), 0);
  return { chain: stripFromChain(chain), cumulative };
}
