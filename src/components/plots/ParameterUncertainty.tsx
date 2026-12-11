import { Line, Point, Polyline, useTransformContext, vec } from 'mafs';
import { useMemo, useState, type PointerEvent } from 'react';
import {
  estimationRiskWeights, horizonPredictive, iidPredictive, myopicWeight, type MonthlyMarket,
} from '../../lib/finance/bayesPortfolio';
import type { NormalInverseGamma } from '../../lib/stats/bayes';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { clamp, extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import { useMonthlyMarket } from './oosSample';

type Utility = 'power' | 'mean-variance';
const HEIGHT = 320;
const MAX_K = 120;
const HORIZONS = Array.from({ length: MAX_K }, (_, i) => i + 1);
const X_TICKS = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120];
/** V_0⁻¹ = 0 and ν_0 = 0: the prior adds nothing, so V_T = 1/T, ν_T = T and the posterior mean is the sample mean. */
const NO_PRIOR: NormalInverseGamma = { mean: [0], precision: [[0]], shape: 0, scale: 0 };
const UTILITY_OPTIONS: { value: Utility; label: string }[] = [
  { value: 'power', label: 'power' },
  { value: 'mean-variance', label: 'mean–variance' },
];

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const monthCount = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
/** "1 month", "6 months", "12 months (1 year)", "30 months (2.5 years)". */
const months = (n: number) => (n < 12 ? monthCount(n) : `${n} months (${Number((n / 12).toFixed(1))} ${n === 12 ? 'year' : 'years'})`);

/** A transparent layer over the plot that picks the horizon under the pointer (a tap picks it on touch screens). */
function HorizonPointer({ y, onPick }: { y: [number, number]; onPick: (k: number) => void }) {
  const { viewTransform, userTransform } = useTransformContext();
  const toPx = (x: number, v: number) => vec.transform([x, v], vec.matrixMult(viewTransform, userTransform));
  const [left, top] = toPx(0, y[1]);
  const [right, bottom] = toPx(MAX_K, y[0]);
  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onPick(clamp(Math.round(((event.clientX - box.left) / box.width) * MAX_K), 1, MAX_K));
  };
  // Mafs's stylesheet blanks fills, so set the fill inline.
  return <rect x={left} y={top} width={right - left} height={bottom - top} style={{ fill: 'transparent' }} onPointerMove={pick} onPointerDown={pick} />;
}

/** The weights at every horizon for an investor who uses the last T months, with and without estimation risk. */
function weightCurves(market: MonthlyMarket, T: number, gamma: number, utility: Utility) {
  const returns = market.r.slice(-T);
  if (utility === 'power') {
    const grid = estimationRiskWeights(NO_PRIOR, market.r, gamma, HORIZONS, [T]);
    return { bayesian: grid.bayesian[0], plugIn: grid.plugIn[0], returns };
  }
  const bayesian: number[] = [];
  const plugIn: number[] = [];
  for (const k of HORIZONS) {
    const h = horizonPredictive(NO_PRIOR, returns, k);
    bayesian.push(myopicWeight(h, gamma));
    plugIn.push(myopicWeight(h.plugIn, gamma));
  }
  return { bayesian, plugIn, returns };
}

/**
 * Chapter 51: the weight on stocks of an investor at the end of goyal-welch-monthly who has seen only the last T
 * months, with estimation risk (the predictive Student t) and without it (the plug-in normal), at horizons of 1 to
 * 120 months, under power or mean–variance utility. All maths lives in src/lib/finance/bayesPortfolio.ts.
 */
export default function ParameterUncertainty({ initialT = 360, initialGamma = 4 }: { initialT?: number; initialGamma?: number }) {
  const { market, failed } = useMonthlyMarket();
  const [T, setT] = useState(initialT);
  const [gamma, setGamma] = useState(initialGamma);
  const [utility, setUtility] = useState<Utility>('power');
  const [k, setK] = useState(MAX_K);

  const curves = useMemo(() => (market ? weightCurves(market, T, gamma, utility) : null), [market, T, gamma, utility]);
  const horizon = useMemo(() => (curves ? horizonPredictive(NO_PRIOR, curves.returns, k) : null), [curves, k]);
  const sampleMean = useMemo(() => (curves ? iidPredictive(NO_PRIOR, curves.returns).mean : 0), [curves]);

  const controls = (
    <>
      <Slider label="Sample length $T$" value={T} min={60} max={1200} step={12} format={months} onChange={setT} />
      <Slider label="Risk aversion $\gamma$" value={gamma} min={1} max={20} step={0.5} format={(v) => num(v, 1)} onChange={setGamma} />
      <Segmented label="Utility" value={utility} onChange={setUtility} options={UTILITY_OPTIONS} />
      <Slider label="Horizon $k$" value={k} min={1} max={MAX_K} step={1} format={monthCount} onChange={setK} />
    </>
  );

  if (!market || !curves || !horizon) {
    const message = failed ? 'The data did not load.' : 'Loading goyal-welch-monthly…';
    return (
      <WidgetFrame
        title="How much less stock when the mean is unknown?"
        ariaLabel="The weight on stocks against the horizon, with and without estimation risk. The data is loading."
        plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{message}</p>}
        controls={controls}
        readout={<p>{message}</p>}
      />
    );
  }

  const [lo, hi] = extent([0, ...curves.bayesian, ...curves.plugIn]);
  const pad = 0.08 * (hi - lo || 1);
  const Y: [number, number] = [lo - (lo < 0 ? pad : 0), hi + 3 * pad];
  const yTicks = niceTicks(Y[0], Y[1], 5);
  const at = (weights: number[]) => HORIZONS.map((h, i) => [h, weights[i]] as [number, number]);
  const wBayes = curves.bayesian[k - 1];
  const wPlug = curves.plugIn[k - 1];
  const ratio = wBayes / wPlug;
  const first = market.dates.at(-T)!.slice(0, 7);
  const last = market.dates.at(-1)!.slice(0, 7);
  const utilityName = utility === 'power' ? 'power' : 'mean–variance';

  return (
    <WidgetFrame
      title="How much less stock when the mean is unknown?"
      ariaLabel={`Line chart of the weight on stocks against the horizon, 1 to 120 months, for an investor with ${utilityName} utility and risk aversion ${num(gamma, 1)} who has seen the ${T} months from ${first} to ${last}. The dashed plug-in line ignores estimation risk and stays near ${num(curves.plugIn[0])}; the solid line counts it and falls from ${num(curves.bayesian[0])} at one month to ${num(curves.bayesian[MAX_K - 1])} at 120 months. At ${k} months the weights are ${num(wBayes)} and ${num(wPlug)}, a ratio of ${num(ratio)}. Move the pointer over the plot, or use the horizon slider, to pick a horizon.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={[0, MAX_K]} y={Y} height={HEIGHT} xTicks={X_TICKS} yTicks={yTicks} formatY={(v) => num(v, yTicks[1] - yTicks[0] < 0.1 ? 2 : 1)}
          xLabel="horizon k, months" yLabel="weight on stocks" baseline={0}>
          <Line.Segment point1={[k, Y[0]]} point2={[k, Y[1]]} color="var(--axis)" weight={1} />
          <Polyline points={at(curves.plugIn)} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
          <Polyline points={at(curves.bayesian)} color="var(--c-return)" weight={3} fillOpacity={0} />
          <Point x={k} y={wPlug} color="var(--c-model)" />
          <Point x={k} y={wBayes} color="var(--c-return)" />
          <HorizonPointer y={Y} onPick={setK} />
        </PlotFrame>
      }
      controls={controls}
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-return)', display: 'block' }}>— solid: with estimation risk</span>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>– – dashed: plug-in</span>
          </p>
          <dl className="readout-grid">
            <dt>Horizon</dt>
            <dd>{monthCount(k)}</dd>
            <dt>Weight with estimation risk</dt>
            <dd style={{ color: 'var(--c-return)' }}>{num(wBayes)}</dd>
            <dt>Weight, plug-in</dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(wPlug)}</dd>
            <dt>Ratio of weights</dt>
            <dd>{num(ratio)}</dd>
            <dt>Predictive variance a month</dt>
            <dd>{num(horizon.perMonthVariance / horizon.plugIn.perMonthVariance)} × plug-in</dd>
            <dt>Sample</dt>
            <dd>{first} to {last}</dd>
            <dt><RichText>{'Mean $\\Ret{r^e}$, a year'}</RichText></dt>
            <dd>{num(sampleMean * 1200, 1)}% (×12)</dd>
          </dl>
        </>
      }
      caption={`Data: goyal-welch-monthly (Goyal & Welch (2008), with Amit Goyal's update to 2025): monthly log excess returns of the CRSP S&P 500 over the T-bill, the last $T$ months to ${last}. The investor's prior adds nothing ($V_0^{-1} = 0$, $\\nu_0 = 0$), so after $T$ months $V_T = 1/T$ and $\\nu_T = T$. The weight is held for $k$ months and capped at −2 and 3, as in Johannes, Korteweg & Polson (2014). Power: expected utility of wealth after $k$ months, by 20-node Gauss–Hermite quadrature; wealth must stay positive at those 20 points, which caps a weight above 1 at long horizons (the exact normal and t would rule out any weight above 1). Mean–variance: $\\mathbb{E}/(\\gamma\\operatorname{Var})$ of the $k$-month log excess return, which leaves out the $\\sigma^2/2$ that power utility counts. The variance row is the predictive variance per month over the plug-in $s_T^2$. Means and variances are monthly; the mean is annualised ×12.`}
    />
  );
}
