import { Line, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { linearisationConstants, longRunWeights, presentValueSlopes } from '../../lib/finance/presentValue';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { sampleData, usePresentValueData, type Sample } from './presentValueSample';

const HEIGHT = 320;
const YEARS = 40;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(0)}%`;

/**
 * Chapter 10: the long-run slopes as a sum. Year j adds b_r(ρφ)^{j−1} for returns and −b_d(ρφ)^{j−1} for dividend
 * growth; the bars shrink geometrically and the running total climbs towards (b_r − b_d)/(1 − ρφ), which the identity
 * puts close to 1. A slider moves φ away from its estimate to show how much 1/(1 − ρφ) depends on it.
 */
export default function LongRunSum() {
  const { data, failed } = usePresentValueData();
  const [sample, setSample] = useState<Sample>('full');
  const fit = useMemo(() => {
    if (!data) return null;
    const d = sampleData(data, sample);
    const { rho } = linearisationConstants(d.meanPd);
    return { rho, ...presentValueSlopes(d.dp, d.r, d.dd, rho), first: d.years[0] };
  }, [data, sample]);
  const [phi, setPhi] = useState<number | null>(null);
  useEffect(() => setPhi(null), [sample]);

  const title = 'One-year slopes, added up over the long run';
  if (!fit) {
    return (
      <WidgetFrame title={title} ariaLabel="Bars of the one-year slopes discounted year by year, and their running sum. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }
  const p = phi ?? fit.phi;
  const weights = longRunWeights(fit.rho, p, YEARS);
  const scale = 1 / (1 - fit.rho * p);
  const returnsLr = fit.br * scale;
  const dividendsLr = -fit.bd * scale;
  const pieces = weights.map((w) => [fit.br * w, -fit.bd * w] as const);
  let running = 0;
  const cumulative = pieces.map(([r, d], j) => {
    running += r + d;
    return [j + 1, running] as [number, number];
  });
  const top = Math.max(1.1, Math.ceil((Math.max(returnsLr + dividendsLr, running) + 0.1) * 5) / 5);
  const bottom = Math.min(0, ...pieces.map(([r, d]) => Math.min(r, d, r + d))) * 1.2;
  const w = 0.38;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`For the sample from ${fit.first}: bars for years 1 to ${YEARS} of the return part, ${num(fit.br, 3)} times (rho phi) to the power j − 1, and the dividend part, ${num(-fit.bd, 3)} times the same weight, with phi = ${num(p)}. The running total reaches ${num(running)} after ${YEARS} years and tends to ${num(returnsLr + dividendsLr)}: ${num(returnsLr)} from returns and ${num(dividendsLr)} from dividend growth.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={[0, YEARS + 1]} y={[bottom, top]} height={HEIGHT} xTicks={niceTicks(0, YEARS, 8)} yTicks={niceTicks(bottom, top, 6)}
          formatY={pct} xLabel="year ahead j" yLabel="share of Var(dp)" baseline={0}>
          {pieces.map(([r, d], j) => (
            <g key={j}>
              <Polygon points={[[j + 1 - w, 0], [j + 1 + w, 0], [j + 1 + w, r], [j + 1 - w, r]]} color="var(--c-return)" weight={0} fillOpacity={0.75} />
              <Polygon points={[[j + 1 - w, r], [j + 1 + w, r], [j + 1 + w, r + d], [j + 1 - w, r + d]]} color="var(--c-factor)" weight={0} fillOpacity={0.45} />
            </g>
          ))}
          <Polyline points={cumulative} color="var(--text)" weight={2} fillOpacity={0} />
          <Line.Segment point1={[0, 1]} point2={[YEARS + 1, 1]} color="var(--text-muted)" weight={1.5} style="dashed" />
          <Label x={YEARS + 1} y={1} attach="nw" attachDistance={5} size={12} color="var(--text-muted)">100%</Label>
          <Label x={YEARS * 0.55} y={cumulative[Math.floor(YEARS * 0.55)][1]} attach="se" attachDistance={6} size={12} color="var(--text)">running total</Label>
        </PlotFrame>
      }
      controls={
        <>
          <Segmented label="Sample" value={sample} onChange={setSample} options={[
            { value: 'full', label: 'from 1872' },
            { value: 'postwar', label: 'from 1946' },
          ]} />
          <Slider label="Persistence $\phi$" value={p} min={0.5} max={0.99} step={0.01} onChange={setPhi} format={(v) => num(v)} color="var(--c-signal)" />
          <Button onClick={() => setPhi(null)} disabled={phi === null}>Back to the estimate</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-return)' }}>■ returns</span> ·{' '}
            <span style={{ color: 'var(--c-factor)' }}>■ dividend growth</span> ·{' '}
            <span>— running total</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'One-year slopes $\\hat b_r$, $\\hat b_d$'}</RichText></dt>
            <dd>{num(fit.br, 3)}, {num(fit.bd, 3)}</dd>
            <dt><RichText>{'$\\phi$ (estimate)'}</RichText></dt>
            <dd>{num(p)} ({num(fit.phi)})</dd>
            <dt><RichText>{'Multiplier $1/(1 - \\rho\\phi)$'}</RichText></dt>
            <dd>{num(scale)}</dd>
            <dt><RichText>{'Long run: $\\hat b_r^{\\text{lr}}$, $-\\hat b_d^{\\text{lr}}$'}</RichText></dt>
            <dd><span style={{ color: 'var(--c-return)' }}>{pct(returnsLr)}</span>, <span style={{ color: 'var(--c-factor)' }}>{pct(dividendsLr)}</span></dd>
            <dt>Sum</dt>
            <dd>{pct(returnsLr + dividendsLr)}</dd>
          </dl>
        </>
      }
      caption={`Data: goyal-welch-annual, S&P composite Index and D12, dp at the end of ${fit.first} to 2024. One-year OLS slopes of $r_{t+1}$ and $\\Delta d_{t+1}$ on $dp_t$; year $j$'s bar is each slope times $(\\rho\\phi)^{j-1}$, with $\\rho = ${fit.rho.toFixed(3)}$. Only at the estimated $\\phi$ does the identity put the sum near 100%. Point estimates only: no standard errors.`}
    />
  );
}
