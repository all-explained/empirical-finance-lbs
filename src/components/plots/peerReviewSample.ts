import { loadOsapSignals, type OsapSignal } from '../../lib/data/osap-signals';
import { loadSeries, type Series } from '../../lib/data/series';
import {
  defaultLostShare, defaultPrior, defaultSeed, impliedDecay, matchToPublished, meanNoise, publishedDecay,
  selectAndNormalise, type DecayModel, type PublishedDecay,
} from '../../lib/finance/peerReview';
import { strategyVolatility } from '../../lib/stats/multipleTesting';
import { useLoaded } from './seriesSample';

// Settings that the MultipleTesting preset "peer-review" and tests/chapter65-numbers.test.ts share.
export const PEER_REVIEW_SEED = defaultSeed;
/** Annualised volatility of every seeded signal (its noise), and the share of μ_i lost after the sample. */
export const DEFAULT_VOLATILITY = strategyVolatility;
export const VOLATILITY_RANGE: [number, number] = [0.05, 0.3];
export const DEFAULT_LOST_SHARE = defaultLostShare;
export const LOST_SHARE_RANGE: [number, number] = [0, 0.6];
/** Selected data-mined signals drawn in the plot; the readout uses all of them. */
export const SHOWN_MINED = 400;

export const MODELS: { value: DecayModel; label: string }[] = [
  { value: 'raw', label: 'Raw' },
  { value: 'capm', label: 'CAPM' },
  { value: 'ff3-mom', label: 'FF3 + Mom' },
];

export interface PeerReviewData {
  returns: Series<'osap-ls-monthly'>;
  signals: readonly OsapSignal[];
  ff3: Series<'ff3-monthly'>;
  mom: Series<'mom-monthly'>;
}

const loadPeerReviewData = () => Promise.all([loadSeries('osap-ls-monthly'), loadOsapSignals(), loadSeries('ff3-monthly'), loadSeries('mom-monthly')])
  .then(([returns, documentation, ff3, mom]) => ({ returns, signals: documentation.signals, ff3, mom }));

/** Load osap-ls-monthly, the OSAP documentation, ff3-monthly and mom-monthly once. */
export function usePeerReviewData(): { data: PeerReviewData | null; failed: boolean } {
  return useLoaded(loadPeerReviewData);
}

/** The published predictors' decay for one model: raw, CAPM or FF3 + momentum, with eq. (2)'s betas by window. */
export function published({ returns, signals, ff3, mom }: PeerReviewData, model: DecayModel): PublishedDecay {
  if (model === 'raw') return publishedDecay(returns, signals, { model });
  return model === 'capm' ? publishedDecay(returns, signals, { model, ff3 }) : publishedDecay(returns, signals, { model, ff3, mom });
}

/** One point of the scatter: in-sample and post-sample mean, bps per month. */
export interface MeanPoint {
  inSample: number;
  postSample: number;
}

export interface MinedView {
  /** Every `step`-th selected mined signal, signed so that its in-sample mean is positive. */
  points: MeanPoint[];
  /** Mean retention of the selected signals. */
  retention: number;
  /** Signals with |t| > 2. */
  selected: number;
  /** Signals drawn: `perPredictor` (1,000) for each published predictor. */
  drawn: number;
}

const bps = (v: number) => v * 10000;

/** Each published predictor's in-sample and post-sample mean. */
export function publishedPoints(decay: PublishedDecay): MeanPoint[] {
  return decay.predictors.map((p) => ({ inSample: bps(p.inSampleMean), postSample: bps(p.postSampleMean) }));
}

/**
 * A seeded universe matched to the published predictors' sample lengths (`matchToPublished`), selected on |t| > 2
 * and normalised as the paper does (`selectAndNormalise`).
 */
export function minedView(decay: PublishedDecay, seed: number, volatility: number, lostShare: number): MinedView {
  const mined = matchToPublished(seed, decay.predictors, { volatility, lostShare });
  const selection = selectAndNormalise(mined);
  const step = Math.max(1, Math.ceil(selection.selected.length / SHOWN_MINED));
  return {
    points: selection.selected.filter((_, k) => k % step === 0).map((i) => {
      const sign = Math.sign(mined.inSampleMean[i]);
      return { inSample: bps(sign * mined.inSampleMean[i]), postSample: bps(sign * mined.postSampleMean[i]) };
    }),
    retention: selection.retention,
    selected: selection.selected.length,
    drawn: mined.inSampleMean.length,
  };
}

/**
 * The retention that shrinkage of the in-sample mean alone implies (`impliedDecay`), under the seeded universe's prior
 * and each published predictor's σ_e at the given volatility, beside the published predictors' measured retention.
 */
export function shrinkageView(decay: PublishedDecay, volatility: number) {
  const noise = decay.predictors.map((p) => meanNoise(p.inSampleMonths, volatility));
  return impliedDecay(defaultPrior, noise, decay.meanRetention);
}
