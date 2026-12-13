import { Line, Plot, Point } from 'mafs';
import { useState } from 'react';
import { logReturn, logReturnQuadratic, meanLogApprox, twoPointMeanLog } from '../../lib/finance/returns';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

export type LogCurveView = 'log' | 'parabola' | 'updown';
const HEIGHT = 330;
const X: [number, number] = [-0.7, 1];
const Y: [number, number] = [-1.25, 1];
const pct = (v: number, digits = 1) => (v === -Infinity ? '−∞' : `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`);

/**
 * Chapter 1: the curve r = log(1 + R) that turns a simple return into a log return.
 * "log return" (1.3): the curve lies below the line r = R and touches it at zero.
 * "parabola" (1.7): near zero the curve is close to the parabola R − R²/2; the gap is about R³/3.
 * "up and down" (1.8): a return of μ + σ or μ − σ, equally likely. The mean of the two log returns sits on the
 * chord, below the curve at μ: that drop is the volatility drag, close to σ²/2.
 */
export default function LogCurve({ initialView = 'log', initialR = 0.1, initialMean = 0, initialSd = 0.5 }: {
  initialView?: LogCurveView; initialR?: number; initialMean?: number; initialSd?: number;
}) {
  const [view, setView] = useState<LogCurveView>(initialView);
  const [R, setR] = useState(initialR);
  const [mu, setMu] = useState(initialMean);
  const [sd, setSd] = useState(initialSd);

  const r = logReturn(R);
  const quad = logReturnQuadratic(R);
  // μ ≥ −10% and σ ≤ 60% keep the down move at −70% or above, inside the plot and above a total loss.
  const s = sd;
  const lo = mu - s;
  const hi = mu + s;
  const meanLog = twoPointMeanLog(mu, s);
  const approx = meanLogApprox(mu, s * s);
  const atMean = logReturn(mu);

  const updown = view === 'updown';
  const plot = (
    <PlotFrame x={X} y={Y} height={HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(Y[0], Y[1], 5)}
      formatX={(v) => pct(v, 0)} formatY={(v) => pct(v, 0)} xLabel="simple return R" yLabel="log return r = log(1 + R)">
      <Line.Segment point1={[X[0], 0]} point2={[X[1], 0]} color="var(--axis)" weight={1} opacity={0.6} />
      <Line.Segment point1={[0, Y[0]]} point2={[0, Y[1]]} color="var(--axis)" weight={1} opacity={0.6} />
      {view === 'log' && <Plot.OfX y={(x) => x} domain={X} color="var(--text-muted)" weight={2} style="dashed" />}
      {view === 'parabola' && <Plot.OfX y={logReturnQuadratic} domain={X} color="var(--c-model)" weight={2} style="dashed" />}
      <Plot.OfX y={(x) => Math.log1p(x)} domain={X} color="var(--c-return)" weight={2.5} />
      {view === 'log' && (
        <>
          <Line.Segment point1={[R, r]} point2={[R, R]} color="var(--text-muted)" weight={2} />
          <Point x={R} y={R} color="var(--text-muted)" svgCircleProps={{ r: 4 }} />
          <Point x={R} y={r} color="var(--c-return)" svgCircleProps={{ r: 5.5 }} />
          <Label x={0.62} y={0.72} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">r = R</Label>
        </>
      )}
      {view === 'parabola' && (
        <>
          <Line.Segment point1={[R, r]} point2={[R, quad]} color="var(--c-error)" weight={3} />
          <Point x={R} y={quad} color="var(--c-model)" svgCircleProps={{ r: 4.5 }} />
          <Point x={R} y={r} color="var(--c-return)" svgCircleProps={{ r: 5.5 }} />
          <Label x={0.95} y={logReturnQuadratic(0.95)} attach="sw" attachDistance={6} size={12} color="var(--c-model)">R − R²/2</Label>
        </>
      )}
      {updown && (
        <>
          <Line.Segment point1={[lo, logReturn(lo)]} point2={[hi, logReturn(hi)]} color="var(--text-muted)" weight={2} style="dashed" />
          <Line.Segment point1={[mu, meanLog]} point2={[mu, atMean]} color="var(--text)" weight={3} />
          <Line.Segment point1={[mu - 0.05, approx]} point2={[mu + 0.05, approx]} color="var(--c-model)" weight={3} />
          <Point x={lo} y={logReturn(lo)} color="var(--c-return)" svgCircleProps={{ r: 5.5 }} />
          <Point x={hi} y={logReturn(hi)} color="var(--c-return)" svgCircleProps={{ r: 5.5 }} />
          <Point x={mu} y={atMean} color="var(--c-return)" svgCircleProps={{ r: 4, style: { fill: 'var(--bg-inset)', strokeWidth: 2, stroke: 'var(--c-return)' } }} />
          <Point x={mu} y={meanLog} color="var(--text)" svgCircleProps={{ r: 5 }} />
          <Label x={hi} y={logReturn(hi)} attach="se" attachDistance={8} size={12} color="var(--c-return)">up: μ + σ</Label>
          <Label x={lo} y={logReturn(lo)} attach="nw" attachDistance={8} size={12} color="var(--c-return)">down: μ − σ</Label>
        </>
      )}
    </PlotFrame>
  );

  const legend = view === 'log'
    ? <><span style={{ color: 'var(--c-return)' }}>solid: log return</span> · <span style={{ color: 'var(--text-muted)' }}>– – dashed: r = R</span></>
    : view === 'parabola'
      ? <><span style={{ color: 'var(--c-return)' }}>solid: log return</span> · <span style={{ color: 'var(--c-model)' }}>– – dashed: parabola R − R²/2</span> · <span style={{ color: 'var(--c-error)' }}>red bar: its error</span></>
      : <><span style={{ color: 'var(--c-return)' }}>dots: the two returns</span> · <span style={{ color: 'var(--text-muted)' }}>– – chord: their average</span> · <span>vertical bar: drag</span> · <span style={{ color: 'var(--c-model)' }}>tick: μ − σ²/2</span></>;

  const readout = view === 'log' ? (
    <dl className="readout-grid">
      <dt><RichText>{'Simple return $\\Ret{R}$'}</RichText></dt><dd>{pct(R, 1)}</dd>
      <dt><RichText>{'Log return $\\Ret{r} = \\log(1 + \\Ret{R})$'}</RichText></dt><dd style={{ color: 'var(--c-return)' }}>{pct(r, 2)}</dd>
      <dt><RichText>{'Gap $\\Ret{R} - \\Ret{r}$'}</RichText></dt><dd>{pct(R - r, 2)}</dd>
    </dl>
  ) : view === 'parabola' ? (
    <dl className="readout-grid">
      <dt><RichText>{'Simple return $\\Ret{R}$'}</RichText></dt><dd>{pct(R, 1)}</dd>
      <dt><RichText>{'Log return $\\log(1 + \\Ret{R})$'}</RichText></dt><dd style={{ color: 'var(--c-return)' }}>{pct(r, 2)}</dd>
      <dt><RichText>{'Parabola $\\Ret{R} - \\tfrac12\\Ret{R}^2$'}</RichText></dt><dd style={{ color: 'var(--c-model)' }}>{pct(quad, 2)}</dd>
      <dt>Error: log return − parabola</dt><dd style={{ color: 'var(--c-error)' }}>{pct(r - quad, 2)}</dd>
      <dt><RichText>{'Next Taylor term $\\tfrac13\\Ret{R}^3$'}</RichText></dt><dd>{pct(R ** 3 / 3, 2)}</dd>
    </dl>
  ) : (
    <dl className="readout-grid">
      <dt><RichText>{'Average simple return $\\mu$'}</RichText></dt><dd>{pct(mu, 1)}</dd>
      <dt><RichText>{'Average log return $\\tfrac12[\\log(1 + \\mu + \\sigma) + \\log(1 + \\mu - \\sigma)]$'}</RichText></dt><dd>{pct(meanLog, 2)}</dd>
      <dt><RichText>{'Approximation $\\mu - \\tfrac12\\sigma^2$, (1.8)'}</RichText></dt><dd style={{ color: 'var(--c-model)' }}>{pct(approx, 2)}</dd>
      <dt><RichText>{'Drag: $\\log(1 + \\mu)$ − average log return'}</RichText></dt><dd>{pct(atMean - meanLog, 2)}</dd>
    </dl>
  );

  const ariaLabel = view === 'log'
    ? `The curve r = log(1 + R) and the line r = R. The curve lies below the line and touches it at zero. At a simple return of ${pct(R)}, the log return is ${pct(r, 2)}.`
    : view === 'parabola'
      ? `The curve log(1 + R) and the parabola R − R²/2, which hug each other near zero and drift apart for big returns. At R = ${pct(R)}, the curve is ${pct(r, 2)} and the parabola ${pct(quad, 2)}.`
      : `Two equally likely returns, ${pct(lo)} and ${pct(hi)}, on the log curve. The chord between them has its midpoint at an average log return of ${pct(meanLog, 2)}, below the curve's value ${pct(atMean, 2)} at the average simple return ${pct(mu)}. The approximation mu minus sigma squared over two gives ${pct(approx, 2)}.`;

  return (
    <WidgetFrame
      title="The log curve: from simple to log returns"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'log', label: 'log return' },
            { value: 'parabola', label: 'parabola' },
            { value: 'updown', label: 'up and down' },
          ]} />
          {updown ? (
            <>
              <Slider label="Average simple return $\mu$" value={mu} min={-0.1} max={0.2} step={0.01} onChange={setMu} format={(v) => pct(v, 0)} color="var(--c-return)" />
              <Slider label="Standard deviation $\sigma$" value={s} min={0} max={0.6} step={0.01} onChange={setSd} format={(v) => pct(v, 0)} color="var(--c-return)" />
            </>
          ) : (
            <Slider label="Simple return $R$" value={R} min={-0.6} max={1} step={0.01} onChange={setR} format={(v) => pct(v, 0)} color="var(--c-return)" />
          )}
        </>
      }
      readout={<><p style={{ margin: '0 0 0.5rem' }}>{legend}</p>{readout}</>}
      caption={updown
        ? 'A return of μ + σ or μ − σ, each with probability one half, has mean μ and standard deviation σ. The filled dot on the vertical bar is the average of the two log returns: the middle of the chord. The open dot above it is the log of the average gross return. Because the curve bends down, the chord lies below it.'
        : 'Both axes in percent. The log return is the natural log of the gross return 1 + R; it is never above R and falls to minus infinity as R approaches −100%.'}
    />
  );
}
