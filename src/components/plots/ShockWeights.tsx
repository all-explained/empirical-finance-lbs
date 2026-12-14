import { Line, Polygon, Polyline } from 'mafs';
import { useState } from 'react';
import { ar1Autocorrelation, ar1ForecastErrorVariance, ar1Variance } from '../../lib/stats/var';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

export type ShockWeightsView = 'weights' | 'variance';
const HEIGHT = 300;
export const SHOCK_WEIGHTS_DEFAULT = { phi: 0.9, k: 24 };

const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 5: what the AR(1) remembers. "weights": the gap k months after t is φ^k times today's gap plus the shocks
 * since, the one j months before weighted by φ^j (equation 5.4). "variance": each shock adds φ^{2j}σ² to the
 * variance, and the running total climbs towards σ²/(1 − φ²) (equation 5.6). Bars in units of σ_ε or σ_ε².
 */
export default function ShockWeights({ view: initialView = 'weights' }: { view?: ShockWeightsView }) {
  const [view, setView] = useState<ShockWeightsView>(initialView);
  const [phi, setPhi] = useState(SHOCK_WEIGHTS_DEFAULT.phi);
  const [k, setK] = useState(SHOCK_WEIGHTS_DEFAULT.k);
  const w = 0.36;
  const weights = Array.from({ length: k }, (_, j) => ar1Autocorrelation(phi, j));
  const start = ar1Autocorrelation(phi, k);
  const partial = ar1ForecastErrorVariance(phi, 1, k);
  const limit = ar1Variance(phi, 1);
  const bar = (x: number, h: number, color: string, opacity: number) => (
    <Polygon key={x} points={[[x - w, 0], [x + w, 0], [x + w, h], [x - w, h]]} color={color} weight={0} fillOpacity={opacity} />
  );
  const xTicks = niceTicks(0, k, 6).filter((t) => t >= 0 && t <= k);

  let plot;
  if (view === 'weights') {
    plot = (
      <PlotFrame x={[-0.6, k + 0.6]} y={[0, 1.15]} height={HEIGHT} xTicks={xTicks} yTicks={[0, 0.25, 0.5, 0.75, 1]} formatY={(v) => v.toFixed(2)}
        xLabel="months before t + k" yLabel="weight in the gap at t + k">
        {weights.map((v, j) => bar(j, v, 'var(--c-error)', 0.6))}
        {bar(k, start, 'var(--c-signal)', 0.85)}
        <Label x={k} y={start} attach={start > 0.85 ? 'w' : 'n'} attachDistance={8} size={12} color="var(--c-signal)">today's gap</Label>
        <Label x={0.45} y={1} attach="e" attachDistance={6} size={12} color="var(--c-error)">newest shock</Label>
      </PlotFrame>
    );
  } else {
    let running = 0;
    const cumulative = weights.map((v, j) => {
      running += v * v;
      return [j, running] as [number, number];
    });
    const top = Math.max(1.2, limit * 1.12);
    plot = (
      <PlotFrame x={[-0.6, k + 0.6]} y={[0, top]} height={HEIGHT} xTicks={xTicks} yTicks={niceTicks(0, top, 5).filter((t) => t <= top)} formatY={(v) => v.toFixed(1)}
        xLabel="months back j" yLabel="variance, in units of σ²">
        {weights.map((v, j) => bar(j, v * v, 'var(--c-error)', 0.6))}
        <Polyline points={cumulative} color="var(--text)" weight={2} fillOpacity={0} />
        <Line.Segment point1={[-0.6, limit]} point2={[k + 0.6, limit]} color="var(--text-muted)" weight={1.5} style="dashed" />
        <Label x={k + 0.6} y={limit} attach="nw" attachDistance={5} size={12} color="var(--text-muted)">1/(1 − φ²)</Label>
        <Label x={cumulative[Math.floor(k * 0.55)][0]} y={cumulative[Math.floor(k * 0.55)][1]} attach="se" attachDistance={6} size={12} color="var(--text)">running total</Label>
      </PlotFrame>
    );
  }

  return (
    <WidgetFrame
      title={view === 'weights' ? 'How much each past shock still counts' : 'Shocks pile up into the variance'}
      ariaLabel={view === 'weights'
        ? `Bars for the ${k} shocks between t and t + ${k}: the newest has weight 1, the one j months back weight ${num(phi, 2)} to the power j. A last bar shows today's gap, weight ${num(start)}.`
        : `Bars of ${num(phi, 2)} to the power 2j for the last ${k} shocks, in units of the shock variance, and their running total ${num(partial, 2)}, which approaches 1/(1 − phi²) = ${num(limit, 2)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'weights', label: 'weights' },
            { value: 'variance', label: 'variance' },
          ]} />
          <Slider label="Persistence $\phi$" value={phi} min={0} max={0.95} step={0.01} onChange={setPhi} format={(v) => v.toFixed(2)} />
          <Slider label="Months ahead $k$" value={k} min={1} max={60} step={1} onChange={setK} />
        </>
      }
      readout={
        view === 'weights' ? (
          <dl className="readout-grid">
            <dt><RichText>{`Weight of today's gap $\\phi^{${k}}$`}</RichText></dt>
            <dd style={{ color: 'var(--c-signal)' }}>{num(start)}</dd>
            <dt><RichText>{'Weight of the shock 12 months back, $\\phi^{12}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{k > 12 ? num(ar1Autocorrelation(phi, 12)) : `— (needs k > 12)`}</dd>
          </dl>
        ) : (
          <dl className="readout-grid">
            <dt><RichText>{`Running total $1 + \\phi^2 + \\dots + \\phi^{2(k-1)}$`}</RichText></dt>
            <dd>{num(partial, 2)}</dd>
            <dt><RichText>{'Limit $1/(1 - \\phi^2)$'}</RichText></dt>
            <dd>{num(limit, 2)}</dd>
            <dt>Share of the limit reached</dt>
            <dd>{(100 * partial / limit).toFixed(0)}%</dd>
            <dt><RichText>{'Standard deviation, in units of $\\sigma_\\varepsilon$'}</RichText></dt>
            <dd>{num(Math.sqrt(limit), 2)}</dd>
          </dl>
        )
      }
      caption={view === 'weights'
        ? 'Equation (5.4): $\\tilde x_{t+k} = \\phi^k\\tilde x_t + \\sum_{j=0}^{k-1}\\phi^j\\varepsilon_{t+k-j}$. Red bars: the weight $\\phi^j$ of the shock $j$ months before $t + k$. Green bar: the weight $\\phi^k$ of today\'s gap $\\tilde x_t$. No data: the bars follow from $\\phi$ alone.'
        : 'Equation (5.6): each shock $j$ months back adds $\\phi^{2j}\\sigma_\\varepsilon^2$ to the variance. Bars in units of $\\sigma_\\varepsilon^2$; the line adds them up and approaches $1/(1 - \\phi^2)$ (dashed). Near $\\phi = 1$ the limit grows without bound, so the slider stops at 0.95.'}
    />
  );
}
