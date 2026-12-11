import { Line, Point, Polyline, useTransformContext, vec } from 'mafs';
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { r2Curve } from '../../lib/finance/bigDataLearning';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { PANEL_J, SIM, simGrid, usePortfolioPanels } from './bigDataSample';
import { clamp, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

type View = 'sim' | 'data';

const HEIGHT = 320;
const VIEWS: { value: View; label: string }[] = [
  { value: 'sim', label: 'Simulated economy' },
  { value: 'data', label: '25 portfolios' },
];
/** Assets in each month's cross-section of ff25-size-bm-monthly. */
const PORTFOLIOS = 25;
const pct = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(100 * v).toFixed(digits)}%`;
const times = (v: number) => `${v.toFixed(2)}×`;

/** A y range that holds every value and 0, rounded out to its ticks. */
function yAxis(values: number[]): { range: [number, number]; ticks: number[] } {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const ticks = niceTicks(lo, hi, 5);
  const step = ticks[1] - ticks[0];
  return { range: [Math.floor(lo / step) * step, Math.ceil((hi * 1.04) / step) * step], ticks };
}

/**
 * Picks the J under the pointer: one transparent layer over the data area maps the pointer's x to the nearest J on
 * the grid. It is one focusable slider for the keyboard (arrows: one grid step; Home, End).
 */
function JPicker({ grid, index, y, onSelect, valueText }: {
  grid: number[]; index: number; y: [number, number]; onSelect: (index: number) => void; valueText: string;
}) {
  const [focused, setFocused] = useState(false);
  const { viewTransform, userTransform } = useTransformContext();
  const toPx = (px: number, py: number) => vec.transform([px, py], vec.matrixMult(viewTransform, userTransform));
  const x: [number, number] = [0, grid.at(-1)!];
  const [left, top] = toPx(x[0], y[1]);
  const [right, bottom] = toPx(x[1], y[0]);
  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const J = x[0] + ((event.clientX - box.left) / Math.max(box.width, 1)) * (x[1] - x[0]);
    onSelect(grid.reduce((best, value, i) => (Math.abs(value - J) < Math.abs(grid[best] - J) ? i : best), 0));
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: grid.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(clamp(next, 0, grid.length - 1));
  };
  const [cx] = toPx(grid[index], 0);
  return (
    <g tabIndex={0} role="slider" aria-label="Number of predictors J" aria-valuemin={grid[0]} aria-valuemax={grid.at(-1)}
      aria-valuenow={grid[index]} aria-valuetext={valueText} onKeyDown={onKeyDown} onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)} style={{ outline: 'none' }}>
      {/* Mafs's stylesheet blanks fills, so set them inline. */}
      <rect x={left} y={top} width={Math.max(right - left, 1)} height={bottom - top} style={{ fill: 'transparent', touchAction: 'pan-y' }}
        onPointerMove={pick} onPointerDown={pick} />
      {focused && <rect x={cx - 6} y={top} width={12} height={bottom - top} style={{ fill: 'none', stroke: 'var(--ui-accent)', strokeWidth: 2 }} />}
    </g>
  );
}

/** One view's curves against J: in-sample, out-of-sample, and the corrected in-sample measure (dotted). */
interface Curves {
  J: number[];
  N: number;
  inSample: number[];
  outOfSample: number[];
  corrected: number[];
  correctedLabel: string;
}

/**
 * Chapter 53: in-sample and out-of-sample R² against the number of predictors J. "Simulated economy" runs
 * Martin & Nagel's economy through r2Curve, pooled over its seeded draws, with the reader's N, prior tightness and
 * seed; the dotted curve is the adjusted in-sample R². "25 portfolios" runs portfolioPanel on ff25-size-bm-monthly
 * with J lagged returns as predictors; the dotted curve is the cross-validated ridge fit. All maths lives in
 * src/lib/finance/bigDataLearning.ts.
 */
export default function BigDataLearner({ initialView = 'sim' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [N, setN] = useState(SIM.N);
  const [tightness, setTightness] = useState(0);
  const [seed, setSeed] = useState(SIM.seed);
  const [simPick, setSimPick] = useState(9);
  const [dataPick, setDataPick] = useState(PANEL_J.length - 1);
  const { panels, failed } = usePortfolioPanels(view === 'data');

  // tightness is log2 of the prior precision relative to the correct one, so priorScale = 2^(−tightness).
  const grid = useMemo(() => simGrid(N), [N]);
  const curve = useMemo(
    () => r2Curve(seed, { N, theta: SIM.theta, periods: SIM.periods }, grid, 2 ** -tightness),
    [seed, N, grid, tightness],
  );

  const curves: Curves | null = view === 'sim'
    ? { J: curve.J, N, inSample: curve.inSample, outOfSample: curve.outOfSample, corrected: curve.adjustedInSample, correctedLabel: 'adjusted' }
    : panels.length
      ? {
        J: panels.map((p) => p.J), N: PORTFOLIOS, inSample: panels.map((p) => p.inSampleR2),
        outOfSample: panels.map((p) => p.outOfSampleR2), corrected: panels.map((p) => p.ridgeR2), correctedLabel: 'ridge CV',
      }
      : null;
  const pick = view === 'sim' ? simPick : Math.min(dataPick, panels.length - 1);
  const setPick = view === 'sim' ? setSimPick : setDataPick;

  let plot;
  let ariaLabel;
  if (curves) {
    const { J, inSample, outOfSample, corrected } = curves;
    const axis = yAxis([...inSample, ...outOfSample, ...corrected]);
    const xMax = view === 'sim' ? N : PANEL_J.at(-1)!;
    const at = J[pick];
    const digits = view === 'sim' ? 0 : 1;
    const series = (values: number[]) => J.map((j, i) => [j, values[i]] as [number, number]);
    plot = (
      <PlotFrame x={[0, xMax]} y={axis.range} height={HEIGHT} xTicks={niceTicks(0, xMax, 6)} yTicks={axis.ticks}
        formatY={(v) => pct(v, digits)} xLabel={view === 'sim' ? 'predictors J (characteristics)' : 'predictors J (monthly lags)'}
        yLabel="R², share of the mean square" baseline={0} marginLeft={52}>
        <Line.Segment point1={[at, axis.range[0]]} point2={[at, axis.range[1]]} color="var(--axis)" weight={1} style="dashed" />
        <Polyline points={series(corrected)} color="var(--c-model)" weight={1.75} fillOpacity={0}
          svgPolylineProps={{ style: { strokeDasharray: '2 4' } }} />
        <Polyline points={series(outOfSample)} color="var(--c-return)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={series(inSample)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
        <Point x={at} y={inSample[pick]} color="var(--c-model)" />
        <Point x={at} y={outOfSample[pick]} color="var(--c-return)"
          svgCircleProps={{ r: 5, style: { fill: 'none', stroke: 'var(--c-return)', strokeWidth: 2 } }} />
        <Label x={J.at(-1)!} y={inSample.at(-1)!} attach="nw" attachDistance={6} size={12} color="var(--c-model)">in-sample</Label>
        <Label x={J.at(-1)!} y={outOfSample.at(-1)!} attach="sw" attachDistance={6} size={12} color="var(--c-return)">out-of-sample</Label>
        <Label x={J[Math.floor(J.length / 2)]} y={corrected[Math.floor(J.length / 2)]} attach="se" attachDistance={6} size={12}
          color="var(--c-model)">{curves.correctedLabel}</Label>
        <JPicker grid={J} index={pick} y={axis.range} onSelect={setPick}
          valueText={`J = ${at}: in-sample ${pct(inSample[pick], 2)}, out-of-sample ${pct(outOfSample[pick], 2)}`} />
      </PlotFrame>
    );
    ariaLabel = view === 'sim'
      ? `Simulated economy with ${N} assets and a prior ${times(2 ** tightness)} as tight as the correct one: as J rises from ${J[0]} to ${J.at(-1)}, the in-sample R² rises from ${pct(inSample[0], 1)} to ${pct(inSample.at(-1)!, 1)}, the adjusted in-sample R² ends at ${pct(corrected.at(-1)!, 1)}, and the out-of-sample R² ends at ${pct(outOfSample.at(-1)!, 1)}.`
      : `Twenty-five size and value portfolios, predicted by 1 to ${J.at(-1)} monthly lags of their returns: the in-sample R² rises from ${pct(inSample[0], 2)} to ${pct(inSample.at(-1)!, 2)}, the out-of-sample R² reaches ${pct(outOfSample.at(-1)!, 2)}, and the cross-validated ridge fit ${pct(corrected.at(-1)!, 2)}.`;
  } else {
    plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Fitting the portfolio panels…'}</p>;
    ariaLabel = 'In-sample and out-of-sample R² of the 25 portfolios. The data is loading.';
  }

  const at = curves && curves.J[pick];
  const value = (values: number[] | undefined) => (curves && values ? pct(values[pick], 2) : '…');
  const fitting = view === 'data' && panels.length < PANEL_J.length;
  const months = panels[0];

  return (
    <WidgetFrame
      title="Predictable in sample, not out of sample"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          {view === 'sim' && (
            <>
              <Slider label="Prior tightness" value={tightness} min={-2} max={3} step={0.25} onChange={setTightness}
                format={(v) => `${times(2 ** v)} correct`} />
              <Slider label="Assets $N$" value={N} min={20} max={100} step={10} onChange={setN} />
              <Button onClick={() => setSeed((s) => s + 1)}>New seed (now {seed})</Button>
            </>
          )}
          {/* Last: the data view hides the controls above, so the click-through must reach them first. */}
          <Segmented label="View" value={view} onChange={setView} options={VIEWS} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt>Predictors <RichText>{'$J$'}</RichText></dt>
          <dd>{at ?? '…'}</dd>
          {fitting && (
            <>
              <dt>Lag counts fitted</dt>
              <dd>{panels.length} of {PANEL_J.length}</dd>
            </>
          )}
          <dt><RichText>{'$J/N$'}</RichText></dt>
          <dd>{curves && at ? (at / curves.N).toFixed(2) : '…'}</dd>
          <dt style={{ color: 'var(--c-model)' }}>In-sample <RichText>{'$R^2$'}</RichText>, solid</dt>
          <dd style={{ color: 'var(--c-model)' }}>{value(curves?.inSample)}</dd>
          <dt style={{ color: 'var(--c-return)' }}>Out-of-sample <RichText>{'$R^2$'}</RichText>, dashed</dt>
          <dd style={{ color: 'var(--c-return)' }}>{value(curves?.outOfSample)}</dd>
          <dt>Gap, in − out</dt>
          <dd>{curves ? pct(curves.inSample[pick] - curves.outOfSample[pick], 2) : '…'}</dd>
          <dt style={{ color: 'var(--c-model)' }}>{view === 'sim' ? 'Adjusted' : 'Ridge CV'} <RichText>{'$R^2$'}</RichText>, dotted</dt>
          <dd style={{ color: 'var(--c-model)' }}>{value(curves?.corrected)}</dd>
        </dl>
      }
      caption={view === 'sim'
        ? `Martin & Nagel's (2022) economy with $\\theta_g = 1$ and one period of learning ($t = 1$), pooled over 40 seeded draws of $g$ and the shocks for each $J$; $X$ is drawn once per seed and keeps its columns as $J$ grows. "Correct" tightness is the prior $g$ is drawn from. The adjusted $R^2$ is $1 - (1 - R^2_{\\text{IS}})N/(N - J)$.`
        : `Data: ff25-size-bm-monthly (Kenneth French), the 25 size–value portfolios, predicting ${months ? `${months.start.slice(0, 7)} to ${months.end.slice(0, 7)}` : 'each month'} from their own returns 2 to $J + 1$ months back, demeaned across portfolios each month. In-sample: pooled OLS on all months. Out-of-sample: rolling 240-month OLS, from ${months ? months.outOfSampleStart.slice(0, 7) : '1956'}. Ridge: full-sample fit at the penalty chosen by leaving out one year at a time.`}
    />
  );
}
