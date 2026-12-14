import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import {
  ar1VarianceRatio, horizonSlopeTerms, impliedHorizonSlope, predictiveRegression,
} from '../../lib/finance/predictive';
import { overlapCorrelation } from '../../lib/stats/autocorr';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { DEFAULT_SEED, usePredictiveSample } from './predictiveSample';

type View = 'slope' | 'overlap';
const HEIGHT = 320;
const K_MAX = 20;
const BAR = 0.36;
/** Whole-number ticks from lo to hi, every step, with step chosen so that at most about 10 show. */
const intTicks = (lo: number, hi: number) => {
  const step = Math.max(1, Math.ceil((hi - lo) / 10));
  return Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
};
/** Lag ticks symmetric about 0, at most about 11 of them, always including 0. */
const lagTicks = (k: number) => {
  const step = Math.max(1, Math.ceil((k - 1) / 5));
  const half = Math.floor((k - 1) / step);
  return Array.from({ length: 2 * half + 1 }, (_, i) => (i - half) * step);
};
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 9: what the AR(1) does to a k-year regression, from two one-year numbers.
 * "slope": a waterfall of the k terms b1 φ^{j−1} of (9.4), which climb to b_k = b1 (1 − φ^k)/(1 − φ) of (9.5), between
 * the bounds b1 (φ = 0) and j b1 (φ = 1), with the OLS estimate on the data at the horizon k.
 * "overlap": the terms (1 − |j|/k) φ^{|j|} at every lag j between two observations of the k-year regression; they
 * add up to the variance ratio VR(k) of (9.7) and (9.8), by which overlap inflates the variance of the slope.
 * The data set the one-year slope, the persistence and the sample length; the φ slider moves away from the estimate.
 */
export default function HorizonBuildUp({ initialView = 'slope' }: { initialView?: View }) {
  const { sample, failed } = usePredictiveSample('data', DEFAULT_SEED);
  const [view, setView] = useState<View>(initialView);
  const [k, setK] = useState(10);
  const [phiSet, setPhi] = useState<number | null>(null);

  const phi = phiSet ?? sample?.phi ?? 0.9;
  const b1 = sample?.b1 ?? 0;
  const direct = useMemo(() => (sample ? predictiveRegression(sample.r, sample.dp, k).slope : NaN), [sample, k]);
  const terms = horizonSlopeTerms(b1, phi, k);
  const bk = impliedHorizonSlope(b1, phi, k);
  const lags = Array.from({ length: 2 * k - 1 }, (_, i) => i - (k - 1));
  const pieces = lags.map((j) => overlapCorrelation(k, j) * phi ** Math.abs(j));
  const vr = ar1VarianceRatio(phi, k);
  const nobs = sample ? sample.dp.length - k : NaN;

  const slopeTop = useTweened(Math.max(k * b1, Number.isFinite(direct) ? direct : 0, 0.05) * 1.12);
  const title = 'Building the k-year regression from one year';

  if (!sample) {
    return (
      <WidgetFrame title={title} ariaLabel="The one-year slope and persistence of dp, built up to a k-year slope and to the overlap penalty. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }

  let running = 0;
  const steps = terms.map((term, i) => {
    const from = running;
    running += term;
    return { j: i + 1, from, to: running };
  });

  const slopePlot = (
    <PlotFrame x={[0.3, k + 0.7]} y={[0, slopeTop]} height={HEIGHT} xTicks={intTicks(1, k)}
      yTicks={niceTicks(0, slopeTop, 5)} formatY={(v) => num(v, 2)} xLabel="year ahead j" yLabel="slope on dp" baseline={0}>
      <Line.Segment point1={[0.5, 0.5 * b1]} point2={[k + 0.5, (k + 0.5) * b1]} color="var(--text-muted)" weight={1.5} style="dashed" />
      <Line.Segment point1={[0.5, b1]} point2={[k + 0.5, b1]} color="var(--text-muted)" weight={1.5} style="dashed" />
      <Label x={k + 0.5} y={b1} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">φ = 0</Label>
      <Label x={k * 0.55} y={k * 0.55 * b1} attach="nw" attachDistance={6} size={12} color="var(--text-muted)">φ = 1</Label>
      {steps.map(({ j, from, to }) => (
        <Polygon key={j} points={[[j - BAR, from], [j + BAR, from], [j + BAR, to], [j - BAR, to]]} color="var(--c-model)" weight={1} fillOpacity={0.55} />
      ))}
      <Polyline points={steps.map(({ j, to }) => [j, to] as [number, number])} color="var(--text)" weight={1.5} fillOpacity={0} />
      {Number.isFinite(direct) && <Point x={k} y={direct} color="var(--c-data)" svgCircleProps={{ r: 6 }} />}
    </PlotFrame>
  );

  const overlapPlot = (
    <PlotFrame x={[-(k - 1) - 0.7, k - 1 + 0.7]} y={[0, 1.08]} height={HEIGHT}
      xTicks={lagTicks(k)} yTicks={[0, 0.25, 0.5, 0.75, 1]}
      formatX={(v) => (v < 0 ? `−${-v}` : String(v))} formatY={(v) => num(v, 2)} xLabel="lag j between two observations (years)" yLabel="weight of the lag" baseline={0}>
      {lags.map((j, i) => (
        <Polygon key={j} points={[[j - BAR, 0], [j + BAR, 0], [j + BAR, pieces[i]], [j - BAR, pieces[i]]]} color="var(--c-error)" weight={0} fillOpacity={0.45} />
      ))}
      <Polyline points={[[-k, 0], [0, 1], [k, 0]]} color="var(--c-error)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={lags.map((j) => [j, phi ** Math.abs(j)] as [number, number])} color="var(--c-signal)" weight={2.5} fillOpacity={0} />
      {lags.map((j) => <Point key={`p${j}`} x={j} y={phi ** Math.abs(j)} color="var(--c-signal)" svgCircleProps={{ r: 3 }} />)}
    </PlotFrame>
  );

  const aria = view === 'slope'
    ? `A staircase of ${k} bars. Bar j has height ${num(b1)} times phi to the power j − 1, with phi = ${num(phi, 2)}, from ${num(terms[0])} for the first year to ${num(terms[k - 1])} for year ${k}. The staircase climbs to the ${k}-year slope ${num(bk)}. A flat dashed line at ${num(b1)} is the slope with phi = 0 and a rising dashed line, j times ${num(b1)}, is the slope with phi = 1. A dot marks the OLS estimate on the data at ${k} years, ${num(direct)}.`
    : `Bars at lags −${k - 1} to ${k - 1} between two observations of the ${k}-year regression. A dashed tent, 1 − |j|/${k}, is the correlation of their errors; a solid curve, phi to the power |j| with phi = ${num(phi, 2)}, is the autocorrelation of dp. Each bar is their product, and the bars add up to the variance ratio ${num(vr, 2)}, against ${k} for the tent alone.`;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={aria}
      plotHeight={HEIGHT}
      plot={view === 'slope' ? slopePlot : overlapPlot}
      controls={
        <>
          <Segmented label="Show" value={view} onChange={setView} options={[
            { value: 'slope', label: 'slope' },
            { value: 'overlap', label: 'overlap' },
          ]} />
          <Slider label="Horizon $k$" value={k} min={1} max={K_MAX} onChange={setK} format={(v) => `${v} year${v === 1 ? '' : 's'}`} />
          <Slider label="Persistence $\phi$" value={phi} min={0} max={0.99} step={0.01} onChange={setPhi} format={(v) => num(v, 2)} color="var(--c-signal)" />
          <Button onClick={() => setPhi(null)} disabled={phiSet === null}>Back to the estimate</Button>
        </>
      }
      readout={
        view === 'slope' ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-model)' }}>■ <RichText>{'year $j$ adds $b_1\\phi^{j-1}$'}</RichText></span> · <span>— running total</span> ·{' '}
              <span style={{ color: 'var(--c-data)' }}>● OLS on the data</span>
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'One-year slope $\\Model{\\hat b_1}$'}</RichText></dt>
              <dd>{num(b1)}</dd>
              <dt><RichText>{'$\\phi$ (estimate $\\hat\\phi$)'}</RichText></dt>
              <dd>{num(phi)} ({num(sample.phi)})</dd>
              <dt><RichText>{`$1 + \\phi + \\dots + \\phi^{${k - 1}}$`}</RichText></dt>
              <dd>{num(bk / b1, 2)}</dd>
              <dt><RichText>{`AR(1) slope $b_{${k}}$`}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(bk)}</dd>
              <dt><RichText>{`OLS on the data, $\\Model{\\hat b_{${k}}}$`}</RichText></dt>
              <dd style={{ color: 'var(--c-data)' }}>{num(direct)}</dd>
            </dl>
          </>
        ) : (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-error)' }}>– – <RichText>{'error overlap $1 - |j|/k$'}</RichText></span> ·{' '}
              <span style={{ color: 'var(--c-signal)' }}>● <RichText>{'$dp$ autocorrelation $\\phi^{|j|}$'}</RichText></span> ·{' '}
              <span style={{ color: 'var(--c-error)' }}>■ product</span>
            </p>
            <dl className="readout-grid">
              <dt><RichText>{`Sum of the bars, $\\mathit{VR}_{dp}(${k})$`}</RichText></dt>
              <dd>{num(vr, 2)}</dd>
              <dt>Tent alone (φ = 1)</dt>
              <dd>{k}</dd>
              <dt><RichText>{'True s.e. ÷ classical, $\\sqrt{\\mathit{VR}}$'}</RichText></dt>
              <dd>{num(Math.sqrt(vr), 2)}</dd>
              <dt>Observations, worth about</dt>
              <dd>{nobs}, {num(nobs / vr, 1)} independent ones</dd>
            </dl>
          </>
        )
      }
      caption={
        view === 'slope'
          ? `Data: goyal-welch-annual, 1926–2025. The one-year OLS slope $\\Model{\\hat b_1}$ of $\\Ret{r^e_{t+1}}$ on $\\Signal{dp_t}$ and the AR(1) persistence $\\hat\\phi$ of $\\Signal{dp_t}$. Year $j$ adds $b_1\\phi^{j-1}$, (9.4); the staircase ends at $b_k$, (9.5). The dot is the direct OLS slope of the $k$-year regression (9.2) on the same data.`
          : `Data: goyal-welch-annual, 1926–2025, which sets $\\hat\\phi$ and the ${sample.dp.length} years. Under no predictability, two observations of the $k$-year regression $j$ years apart have errors with correlation $1 - |j|/k$, and the AR(1) gives $\\Signal{dp}$ the autocorrelation $\\phi^{|j|}$. The bars add up to $\\mathit{VR}_{dp}(k)$ of (9.7), by which overlap multiplies the classical variance of the slope, (9.8).`
      }
    />
  );
}
