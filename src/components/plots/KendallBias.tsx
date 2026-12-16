import { Line, Point, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { ar1Estimates, kendallBiasParts, simulateAR1Path } from '../../lib/stats/stambaugh';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { DEFAULT_SEED, KENDALL_GRID, KENDALL_SAMPLES, KENDALL_T, kendallPoint } from './stambaughSample';

export type KendallView = 'path' | 'bias';
const HEIGHT = 320;
const Y_LO = -5.5;
const Y_HI = 0.5;

const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const hollow = (color: string) => ({ r: 4.5, style: { fill: 'var(--bg-inset)', strokeWidth: 2, stroke: color } });

/**
 * Chapter 12: why OLS finds an AR(1) less persistent than it is. "path": one seeded path of a zero-mean AR(1) with
 * unit shocks, its true mean 0 and its sample mean, and φ̂ measured from each. "bias": T times the average φ̂ − φ
 * against φ, from simulation (dots) and from the first-order formulas −2φ (known mean) and −(1 + 3φ) (estimated mean,
 * (12.7)); the band between them is the mean part −(1 + φ). T = 99, as in the data.
 */
export default function KendallBias({ view: initialView = 'bias', initialPhi = 0.92 }: { view?: KendallView; initialPhi?: number }) {
  const [view, setView] = useState<KendallView>(initialView);
  const [phi, setPhi] = useState(initialPhi);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [grid, setGrid] = useState<ReturnType<typeof kendallPoint>[] | null>(null);
  const [here, setHere] = useState<ReturnType<typeof kendallPoint> | null>(null);

  // The grid takes a few hundred milliseconds: run it after the first paint, and only for the bias view.
  useEffect(() => {
    if (view !== 'bias' || grid) return;
    const id = setTimeout(() => setGrid(KENDALL_GRID.map((p) => kendallPoint(p))), 0);
    return () => clearTimeout(id);
  }, [view, grid]);
  useEffect(() => {
    if (view !== 'bias') return;
    const id = setTimeout(() => setHere(kendallPoint(phi)), 150);
    return () => clearTimeout(id);
  }, [view, phi]);

  const path = useMemo(() => simulateAR1Path(phi, KENDALL_T, seed), [phi, seed]);
  const fit = useMemo(() => ar1Estimates(path), [path]);
  const xbar = path.slice(0, -1).reduce((sum, x) => sum + x, 0) / KENDALL_T;
  const parts = kendallBiasParts(phi, KENDALL_T);

  const lo = Math.min(...path, xbar, 0);
  const hi = Math.max(...path, xbar, 0);
  const pad = 0.08 * (hi - lo);
  const pathPlot = (
    <PlotFrame x={[0, KENDALL_T]} y={[lo - pad, hi + pad]} height={HEIGHT} xTicks={niceTicks(0, KENDALL_T, 5)} yTicks={niceTicks(lo - pad, hi + pad, 5)}
      formatX={(v) => String(v)} formatY={(v) => num(v, 0)} xLabel="year t" yLabel="x, in shock units">
      <Line.Segment point1={[0, 0]} point2={[KENDALL_T, 0]} color="var(--text)" weight={1.5} style="dashed" />
      <Line.Segment point1={[0, xbar]} point2={[KENDALL_T, xbar]} color="var(--c-model)" weight={2.5} />
      <Polyline points={path.map((x, t) => [t, x] as [number, number])} color="var(--c-signal)" weight={2} fillOpacity={0} />
      <Label x={KENDALL_T} y={0} attach={xbar > 0 ? 'sw' : 'nw'} attachDistance={6} size={12} color="var(--text)">true mean 0</Label>
      <Label x={KENDALL_T} y={xbar} attach={xbar > 0 ? 'nw' : 'sw'} attachDistance={6} size={12} color="var(--c-model)">sample mean</Label>
    </PlotFrame>
  );

  const curve = (f: (p: number) => number) => Array.from({ length: 101 }, (_, i) => [i / 100, f(i / 100)] as [number, number]);
  const total = curve((p) => -(1 + 3 * p));
  const ratio = curve((p) => -2 * p);
  const band = [...ratio, ...[...total].reverse()];
  const biasPlot = (
    <PlotFrame x={[0, 1]} y={[Y_LO, Y_HI]} height={HEIGHT} xTicks={niceTicks(0, 1, 5)} yTicks={niceTicks(Y_LO, Y_HI, 6)}
      formatX={(v) => v.toFixed(1)} formatY={(v) => num(v, 0)} baseline={0}
      xLabel="true persistence φ" yLabel="T × average of φ̂ − φ">
      <Polygon points={band} color="var(--c-prob)" fillOpacity={0.25} weight={0} />
      <Polyline points={ratio} color="var(--text)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={total} color="var(--text)" weight={2.5} fillOpacity={0} />
      <Label x={0.3} y={-0.6} attach="ne" attachDistance={4} size={12} color="var(--text)">dashed, known mean: −2φ</Label>
      <Label x={0.03} y={-3.3} attach="e" attachDistance={0} size={12} color="var(--text)">solid, estimated mean: −(1 + 3φ)</Label>
      <Label x={0.12} y={-1.1} attach="e" attachDistance={0} size={12} color="var(--text-muted)">mean part</Label>
      <Line.Segment point1={[phi, Y_LO]} point2={[phi, Y_HI]} color="var(--ui-accent)" weight={1.5} />
      {grid?.map((g) => (
        <g key={g.phi}>
          <Point x={g.phi} y={KENDALL_T * g.knownMean} color="var(--c-model)" svgCircleProps={hollow('var(--c-model)')} />
          <Point x={g.phi} y={KENDALL_T * g.estimatedMean} color="var(--c-model)" svgCircleProps={{ r: 4.5 }} />
        </g>
      ))}
    </PlotFrame>
  );

  const ready = view === 'path' || grid;
  const aria = view === 'path'
    ? `One simulated AR(1) path of ${KENDALL_T} years with persistence ${num(phi, 2)}. Its sample mean is ${num(xbar, 2)} shock units, against a true mean of 0. Measured from the true mean, the estimated persistence is ${num(fit.knownMean)}; measured from the sample mean, it is ${num(fit.estimatedMean)}.`
    : `T times the average of the estimated persistence minus the true one, against the true persistence from 0 to 1, for T = ${KENDALL_T}. The dashed line −2φ is the formula with a known mean and the solid line −(1 + 3φ) the formula with an estimated mean; the shaded band between them is the mean part −(1 + φ). Simulated averages sit on the lines up to about φ = 0.8 and fall below them near 1. At φ = ${num(phi, 2)} the formula gives ${num(parts.mean + parts.ratio, 4)}${here ? ` and the simulation ${num(here.estimatedMean, 4)}` : ''}.`;

  return (
    <WidgetFrame
      title={view === 'path' ? 'A slow series and its sample mean' : 'How far OLS undershoots the persistence'}
      ariaLabel={ready ? aria : 'Simulating the bias of the estimated persistence.'}
      plotHeight={HEIGHT}
      plot={view === 'path' ? pathPlot : grid ? biasPlot : <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>Simulating…</p>}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'path', label: 'one path' },
            { value: 'bias', label: 'bias against φ' },
          ]} />
          <Slider label="Persistence $\phi$" value={phi} min={0} max={0.99} step={0.01} onChange={setPhi} format={(v) => num(v, 2)} color="var(--c-signal)" />
          {view === 'path' && <Button onClick={() => setSeed((s) => s + 1)}>Re-roll the path</Button>}
        </>
      }
      readout={
        view === 'path' ? (
          <dl className="readout-grid">
            <dt><RichText>{'Sample mean $\\bar x$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(xbar, 2)}</dd>
            <dt><RichText>{'$\\hat\\phi$ from the true mean'}</RichText></dt>
            <dd>{num(fit.knownMean)}</dd>
            <dt><RichText>{'$\\hat\\phi$ from the sample mean'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(fit.estimatedMean)}</dd>
            <dt>Path, seed</dt>
            <dd>{KENDALL_T} years, {seed}</dd>
          </dl>
        ) : (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-model)' }}>● estimated mean · ○ known mean (simulated)</span>
              {' · '}— formula · – – known-mean formula
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'Ratio part $-2\\phi/T$'}</RichText></dt>
              <dd>{num(parts.ratio, 4)}</dd>
              <dt><RichText>{'Mean part $-(1 + \\phi)/T$'}</RichText></dt>
              <dd>{num(parts.mean, 4)}</dd>
              <dt><RichText>{'Formula $-(1 + 3\\phi)/T$'}</RichText></dt>
              <dd>{num(parts.mean + parts.ratio, 4)}</dd>
              <dt><RichText>{'Simulated $\\hat\\phi - \\phi$, estimated mean'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{here && here.phi === phi ? num(here.estimatedMean, 4) : 'updating…'}</dd>
              <dt><RichText>{'Simulated, known mean'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{here && here.phi === phi ? num(here.knownMean, 4) : 'updating…'}</dd>
            </dl>
          </>
        )
      }
      caption={
        view === 'path'
          ? `Simulated (seeded): $x_{t+1} = \\phi\\,x_t + v_{t+1}$ with $v$ standard normal and $x_0$ drawn from the stationary distribution, so the true mean is 0; ${KENDALL_T} pairs of years, as in the data. $\\hat\\phi$ "from the true mean" is OLS through the origin; "from the sample mean" is OLS with an intercept, the estimator of the chapter.`
          : `Simulated (seeded): for each dot, ${KENDALL_SAMPLES.toLocaleString('en-US')} paths of ${KENDALL_T} pairs of years of a zero-mean AR(1) with standard normal shocks. Filled dots: OLS with an intercept, so $x$ is measured from its sample mean. Hollow dots: OLS through the origin, with the true mean known. The vertical axis is $T$ times the bias, so the formulas do not depend on $T$. The vertical line marks the slider's $\\phi$.`
      }
    />
  );
}
