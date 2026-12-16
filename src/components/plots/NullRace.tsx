import { Line, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { pdf } from '../../lib/math/normal';
import { histogram } from '../../lib/stats/moments';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { NULL_RACE, race, predictorRun, raceParts, raceWorld, simulatedRaces, useAnnualPredictors } from './oosSample';

const HEIGHT = 320;
const BINS = 30;
type View = 'r2' | 'cw';
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;

/**
 * Chapter 13: 1,000 races on simulated returns, with the real dp path held fixed and a true slope b that the reader
 * sets. "r2": the histogram of R²_OS, with its no-predictability value (13.7) and the real race. "cw": the histogram
 * of the Clark–West statistic (13.9) against the standard normal, with the one-sided 5% critical value 1.645.
 * Seeded through normalRng; "Re-roll" draws a new set of histories.
 */
export default function NullRace({ initialView = 'r2' }: { initialView?: View }) {
  const { data, failed } = useAnnualPredictors();
  const [view, setView] = useState<View>(initialView);
  const [b, setB] = useState(0);
  const [seed, setSeed] = useState(NULL_RACE.seed);
  const world = useMemo(() => (data ? raceWorld(data) : null), [data]);
  const real = useMemo(() => {
    if (!data) return null;
    const run = race(predictorRun(data, NULL_RACE.key, 'annual', { slope: false, floor: false }), NULL_RACE.firstYear, 'annual');
    return { r2: run.r2, cw: run.clarkWest.statistic, nullR2: raceParts(data, NULL_RACE.key, NULL_RACE.firstYear).nullR2 };
  }, [data]);
  const sims = useMemo(() => (world ? simulatedRaces(world, b, seed) : null), [world, b, seed]);

  const values = sims ? (view === 'r2' ? sims.r2 : sims.clarkWest) : [0];
  const hist = histogram(values, BINS);
  const share = hist.counts.map((c) => c / values.length);
  const width = hist.edges[1] - hist.edges[0];
  const [lo, hi] = view === 'r2' ? [Math.min(hist.edges[0], -0.05), Math.max(hist.edges[BINS], 0.05)] : [Math.min(hist.edges[0], -3), Math.max(hist.edges[BINS], 3)];
  const x0 = useTweened(lo);
  const x1 = useTweened(hi);
  const peak = Math.max(...share, view === 'cw' ? pdf(0) * width : 0);
  const top = useTweened(peak * 1.25);
  const title = 'A thousand races where we know the true slope';

  if (!sims || !world || !real) {
    const waiting = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame title={title} ariaLabel="Histograms of out-of-sample statistics from simulated races. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{waiting}</p>} readout={<p>{waiting}</p>} />
    );
  }

  const n = values.length;
  const mean = values.reduce((a, v) => a + v, 0) / n;
  const above = sims.r2.filter((v) => v > 0).length / n;
  const reject = sims.clarkWest.filter((v) => v > 1.645).length / n;
  const below = sims.r2.filter((v) => v < real.r2).length / n;
  const xTicks = niceTicks(x0, x1, 6);
  // A vertical line with its label at the top, or lower down (`at` < 1) when two lines sit close together.
  const marker = (x: number, color: string, label: string, attach: 'ne' | 'nw', dashed = false, at = 1) => (
    <>
      <Line.Segment point1={[x, 0]} point2={[x, top]} color={color} weight={2} style={dashed ? 'dashed' : 'solid'} />
      <Label x={x} y={top * at} attach={attach === 'ne' ? 'se' : 'sw'} attachDistance={4} size={12} color={color}>{label}</Label>
    </>
  );
  const plot = (
    <PlotFrame x={[x0, x1]} y={[0, top]} height={HEIGHT} xTicks={xTicks} yTicks={niceTicks(0, top, 4)}
      formatX={(v) => (view === 'r2' ? pct(v, 0) : num(v, 1))} formatY={(v) => `${Math.round(v * 100)}%`}
      xLabel={view === 'r2' ? 'out-of-sample R² of one history' : 'Clark–West statistic of one history'} yLabel="share of the 1,000 histories" baseline={0}>
      {hist.counts.map((_, i) => (
        <Polygon key={i} points={[[hist.edges[i], 0], [hist.edges[i + 1], 0], [hist.edges[i + 1], share[i]], [hist.edges[i], share[i]]]}
          color={view === 'r2' ? 'var(--c-model)' : 'var(--c-signal)'} weight={1} fillOpacity={0.4} />
      ))}
      {view === 'r2' ? (
        <>
          {marker(0, 'var(--text-muted)', 'zero', 'ne', true)}
          {b === 0 && marker(real.nullR2, 'var(--c-model)', '(13.7)', 'nw', true, 0.88)}
          {marker(real.r2, 'var(--c-data)', 'data', 'ne', false, 0.97)}
        </>
      ) : (
        <>
          <Polyline points={Array.from({ length: 121 }, (_, i) => { const z = x0 + (x1 - x0) * i / 120; return [z, pdf(z) * width] as [number, number]; })}
            color="var(--c-prob)" weight={2} fillOpacity={0} />
          {marker(1.645, 'var(--text-muted)', '1.645', 'ne', true)}
          {marker(real.cw, 'var(--c-data)', 'data', 'nw')}
        </>
      )}
    </PlotFrame>
  );

  const aria = view === 'r2'
    ? `Histogram of the out-of-sample R squared of 1,000 simulated races, with the real path of dp and a true slope of ${num(b)}, forecasts scored from 1965 to 2025. Their mean is ${pct(mean, 1)} and ${pct(above, 1)} of them are above zero.${b === 0 ? ` The no-predictability value of (13.7), ${pct(real.nullR2, 1)}, is marked dashed.` : ''} The real race, ${pct(real.r2, 1)}, is marked solid.`
    : `Histogram of the Clark–West statistic of 1,000 simulated races, with a true slope of ${num(b)}, against the standard normal density. ${pct(reject, 1)} of them exceed 1.645, the one-sided 5% critical value. The real race's statistic, ${num(real.cw, 2)}, is marked.`;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={aria}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Show" value={view} onChange={setView} options={[
            { value: 'r2', label: 'R²_OS' },
            { value: 'cw', label: 'Clark–West' },
          ]} />
          <Slider label="True slope $b$" value={b} min={0} max={0.15} step={0.005} onChange={setB} format={(v) => num(v)} color="var(--c-signal)" />
          <Button onClick={() => setB(world.slope)} disabled={b === world.slope}>Full-sample estimate</Button>
          <Button onClick={() => setB(0)} disabled={b === 0}>No predictability</Button>
          <Button onClick={() => setSeed((s) => s + 1)}>Re-roll the histories</Button>
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt>True slope · seed</dt>
          <dd>{num(b, 4)} · {seed}</dd>
          <dt><RichText>{'Mean $R^2_{OS}$'}</RichText></dt>
          <dd>{pct(sims.r2.reduce((a, v) => a + v, 0) / n, 2)}</dd>
          <dt><RichText>{'Histories with $R^2_{OS} > 0$'}</RichText></dt>
          <dd>{pct(above, 1)}</dd>
          <dt><RichText>{'Histories with $\\mathit{CW} > 1.645$'}</RichText></dt>
          <dd>{pct(reject, 1)}</dd>
          <dt><RichText>{'Histories below the data’s $R^2_{OS}$'}</RichText></dt>
          <dd>{pct(below, 1)}</dd>
          <dt><RichText>{'Data: $R^2_{OS}$ · $\\mathit{CW}$'}</RichText></dt>
          <dd style={{ color: 'var(--c-data)' }}>{pct(real.r2, 1)} · {num(real.cw, 2)}</dd>
          <dt>(13.7) with no predictability</dt>
          <dd>{pct(real.nullR2, 2)}</dd>
        </dl>
      }
      caption={`Simulated, seeded. Each history keeps the real path of $\\Signal{dp_t}$ from goyal-welch-annual (1926–2025) and draws new returns $\\Ret{r^e_{t+1}} = a + b\\,\\Signal{dp_t} + \\Err{\\varepsilon_{t+1}}$, with independent normal errors of standard deviation $\\sigma = ${num(world.sigma)}$, the residual standard deviation of the full-sample regression, and $a$ set so the mean return matches the data. Each history then runs the same race as the data: expanding windows from 20 years, scored from 1965 to 2025. The predictor path is fixed, so there is no Stambaugh bias (Chapter 12) in these histories.`}
    />
  );
}
