import { Line, Plot, Point } from 'mafs';
import { useMemo, useState } from 'react';
import { linearisationConstants, logOnePlusExp } from '../../lib/finance/presentValue';
import { Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { TANGENT_RATIO, usePresentValueData } from './presentValueSample';

const HEIGHT = 300;
const GAP_HEIGHT = 170;
const X: [number, number] = [2, 4.8];
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 10: the one non-linear term of the return identity, f(pd) = log(1 + e^pd), and its tangent line at the
 * sample mean, κ + ρ pd. The top panel shows that the two nearly coincide where the data live (ticks at the bottom);
 * the bottom panel magnifies the gap, which is never negative because f curves upward.
 */
export default function TangentLine() {
  const { data, failed } = usePresentValueData();
  const [ratio, setRatio] = useState(TANGENT_RATIO);

  const constants = useMemo(() => (data ? linearisationConstants(data.meanPd) : null), [data]);
  const title = 'Replacing a curve by its tangent';
  if (!data || !constants) {
    return (
      <WidgetFrame title={title} ariaLabel="The curve log(1 + e^pd) and its tangent line at the mean. The data is loading." plotHeight={HEIGHT + GAP_HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }
  const { rho, kappa } = constants;
  const mean = data.meanPd;
  const tangent = (x: number) => kappa + rho * x;
  const gap = (x: number) => logOnePlusExp(x) - tangent(x);
  const x = Math.log(ratio);
  const [y0, y1] = [1.8, 5];
  const gapTop = Math.ceil(Math.max(gap(X[0]), gap(X[1])) * 100) / 100;

  const curve = (
    <PlotFrame x={X} y={[y0, y1]} height={HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(y0, y1, 5)}
      formatX={(v) => v.toFixed(1)} formatY={(v) => v.toFixed(1)} xLabel="log price–dividend ratio pd" yLabel="f(pd) = log(1 + e^pd)">
      {data.pd.map((p, i) => <Line.Segment key={i} point1={[p, y0]} point2={[p, y0 + 0.12]} color="var(--c-signal)" weight={1} opacity={0.6} />)}
      <Plot.OfX y={logOnePlusExp} color="var(--c-return)" weight={2.5} />
      <Plot.OfX y={tangent} color="var(--c-model)" weight={2} style="dashed" />
      <Point x={mean} y={logOnePlusExp(mean)} color="var(--text)" svgCircleProps={{ r: 5.5, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--text)' } }} />
      <Label x={mean} y={logOnePlusExp(mean)} attach="nw" attachDistance={10} size={12} color="var(--text)">touches at the mean</Label>
      <Point x={x} y={logOnePlusExp(x)} color="var(--c-return)" svgCircleProps={{ r: 5 }} />
    </PlotFrame>
  );
  const gapPanel = (
    <PlotFrame x={X} y={[0, gapTop]} height={GAP_HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(0, gapTop, 3)}
      formatX={(v) => v.toFixed(1)} formatY={(v) => pct(v, 0)} xLabel="log price–dividend ratio pd" yLabel="gap: curve − tangent, magnified">
      <Plot.OfX y={gap} color="var(--c-error)" weight={2} />
      <Line.Segment point1={[x, 0]} point2={[x, gap(x)]} color="var(--c-error)" weight={2} style="dashed" />
      <Point x={x} y={gap(x)} color="var(--c-error)" svgCircleProps={{ r: 5 }} />
    </PlotFrame>
  );

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`The convex curve log(1 + e^pd) and its tangent line at the mean log ratio ${num(mean, 2)}, a price–dividend ratio of ${Math.exp(mean).toFixed(1)}. The tangent has slope rho = ${num(rho)} and intercept kappa = ${num(kappa)}. Below, the gap between curve and tangent: zero at the mean, positive elsewhere. At a ratio of ${ratio}, the gap is ${pct(gap(x), 2)}.`}
      plotHeight={HEIGHT + GAP_HEIGHT}
      plot={<>{curve}{gapPanel}</>}
      controls={<Slider label="Next year's price–dividend ratio" value={ratio} min={10} max={90} step={1} onChange={setRatio} format={(v) => `${v} (pd = ${Math.log(v).toFixed(2)})`} color="var(--c-signal)" />}
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-return)' }}>solid: exact curve</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>– – dashed: tangent</span> ·{' '}
            <span style={{ color: 'var(--c-signal)' }}>ticks: every year's pd</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Touch point $\\overline{pd}$'}</RichText></dt>
            <dd>{num(mean)} (ratio {Math.exp(mean).toFixed(1)})</dd>
            <dt><RichText>{'Slope $\\rho = e^{\\overline{pd}}/(1 + e^{\\overline{pd}})$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(rho)}</dd>
            <dt><RichText>{'Intercept $\\kappa = f(\\overline{pd}) - \\rho\\,\\overline{pd}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(kappa)}</dd>
            <dt>Gap at the chosen ratio</dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(gap(x), 2)}</dd>
          </dl>
        </>
      }
      caption="Data: goyal-welch-annual, S&P composite Index and D12, pd at the end of 1872 to 2025; the mean log ratio sets the touch point. $f(pd) = \log(1 + e^{pd})$ is the first term of the exact return identity, and $\kappa + \rho\,pd$ is its tangent line. The gap is the error of the approximation in a year whose ratio ends at the chosen value."
    />
  );
}
