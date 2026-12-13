import { Line, Point, Polyline } from 'mafs';
import { useState } from 'react';
import { bartlettShareOverlap, bartlettWeights, overlapCorrelation } from '../../lib/stats/autocorr';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { PlotFrame } from './PlotFrame';

type View = 'true' | 'classical' | 'nw';

/** Rows and columns drawn: the first 24 rows of a long sample. */
const N = 24;
const CELL = 14;
const PAD = 22;
const GRID = N * CELL;
/** The row whose covariances the readout adds up. */
const ROW = 12;
const MAX_L = 48;
const CURVE_HEIGHT = 190;

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const num = (v: number, digits = 1) => v.toFixed(digits);

/** Weight the estimator gives to a pair of rows j apart. */
function kept(view: View, j: number, L: number): number {
  if (view === 'true') return 1;
  if (view === 'classical') return j === 0 ? 1 : 0;
  return j <= L ? bartlettWeights(L)[j] : 0;
}

/**
 * Chapter 4: the T × T grid of pairs of rows (t, s) of a regression on overlapping k-month returns of independent
 * months. Each cell is shaded by the true correlation of the two errors, 1 − |t − s|/k, so the band along the
 * diagonal is the MA(k − 1). The classical view keeps only the diagonal; the Newey–West view keeps each diagonal
 * j ≤ L times its Bartlett weight, and shows faintly what it drops. Below: the share of the true standard error
 * that each L recovers when the true covariances are plugged in (bartlettShareOverlap), a large-sample figure.
 */
export default function CovarianceGrid({ initialView = 'true', initialK = 12, initialL = 12 }: { initialView?: View; initialK?: number; initialL?: number }) {
  const [view, setView] = useState<View>(initialView);
  const [k, setK] = useState(initialK);
  const [L, setL] = useState(initialL);

  const lag = view === 'classical' ? 0 : L;
  const share = view === 'true' ? 1 : bartlettShareOverlap(k, lag);
  const curve = Array.from({ length: MAX_L + 1 }, (_, l) => [l, Math.sqrt(bartlettShareOverlap(k, l))] as [number, number]);

  const cells = [];
  for (let t = 1; t <= N; t++) {
    for (let s = 1; s <= N; s++) {
      const j = Math.abs(t - s);
      const corr = overlapCorrelation(k, j);
      if (corr === 0) continue;
      const weight = kept(view, j, L);
      const x = PAD + (s - 1) * CELL;
      const y = PAD + (t - 1) * CELL;
      cells.push(
        <rect key={`f${t}-${s}`} x={x} y={y} width={CELL} height={CELL} style={{ fill: 'var(--c-error)', fillOpacity: 0.12 * corr }} />,
      );
      if (weight > 0) {
        cells.push(
          <rect key={`k${t}-${s}`} x={x} y={y} width={CELL} height={CELL} style={{ fill: 'var(--c-error)', fillOpacity: 0.85 * corr * weight }} />,
        );
      }
    }
  }
  const lines = Array.from({ length: N + 1 }, (_, i) => PAD + i * CELL);

  const grid = (
    <svg viewBox={`0 0 ${GRID + PAD + 4} ${GRID + PAD + 4}`} style={{ display: 'block', width: '100%', maxWidth: 380, margin: '0 auto' }} aria-hidden="true">
      {cells}
      {lines.map((v) => (
        <g key={`g${v}`}>
          <line x1={PAD} y1={v} x2={PAD + GRID} y2={v} style={{ stroke: 'var(--grid)', strokeWidth: 0.5 }} />
          <line x1={v} y1={PAD} x2={v} y2={PAD + GRID} style={{ stroke: 'var(--grid)', strokeWidth: 0.5 }} />
        </g>
      ))}
      <rect x={PAD} y={PAD} width={GRID} height={GRID} style={{ fill: 'none', stroke: 'var(--axis)', strokeWidth: 1 }} />
      <rect x={PAD} y={PAD + (ROW - 1) * CELL} width={GRID} height={CELL} style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 1.5, strokeDasharray: '4 3' }} />
      <text x={PAD + GRID / 2} y={PAD - 8} textAnchor="middle" style={{ fill: 'var(--text-muted)', fontSize: 11 }}>row s = 1 … 24</text>
      <text x={PAD - 8} y={PAD + GRID / 2} textAnchor="middle" transform={`rotate(-90 ${PAD - 8} ${PAD + GRID / 2})`} style={{ fill: 'var(--text-muted)', fontSize: 11 }}>row t = 1 … 24</text>
    </svg>
  );

  const plot = (
    <div>
      {grid}
      <PlotFrame
        x={[0, MAX_L]}
        y={[0, 1.22]}
        height={CURVE_HEIGHT}
        xTicks={[0, 8, 16, 24, 32, 40, 48]}
        yTicks={[0, 0.25, 0.5, 0.75, 1]}
        formatY={(v) => `${Math.round(v * 100)}%`}
        xLabel="lag length L"
        yLabel="standard error kept, share of the true one"
      >
        <Line.Segment point1={[0, 1]} point2={[MAX_L, 1]} color="var(--text)" weight={1.5} style="dashed" />
        <Polyline points={curve} color="var(--c-model)" weight={2} fillOpacity={0} />
        {view !== 'true' && <Point x={lag} y={Math.sqrt(share)} color="var(--c-model)" />}
      </PlotFrame>
    </div>
  );

  const rowSum = k * k;
  const estimator = view === 'true' ? 'the truth' : view === 'classical' ? 'the classical formula' : `Newey–West with L = ${L}`;
  return (
    <WidgetFrame
      title="Every pair of rows, and which ones an estimator counts"
      ariaLabel={`A 24 by 24 grid of pairs of rows of a regression on overlapping ${k}-month returns of independent months. Cells are shaded by the correlation of the two errors, which falls from 1 on the diagonal to 0 at a distance of ${k} rows. View: ${estimator}, which counts ${pct(share)} of the covariances in one row. Below, the share of the true standard error that Newey–West keeps rises with the lag length L, from ${pct(Math.sqrt(bartlettShareOverlap(k, 0)))} at L = 0 to ${pct(Math.sqrt(bartlettShareOverlap(k, MAX_L)))} at L = ${MAX_L}.`}
      plotHeight={GRID + PAD + CURVE_HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Show" value={view} onChange={setView} options={[
            { value: 'true', label: 'true covariances' },
            { value: 'classical', label: 'classical keeps' },
            { value: 'nw', label: 'Newey–West keeps' },
          ]} />
          <Slider label="Window $k$" value={k} min={1} max={ROW} onChange={setK} format={(v) => `${v} month${v === 1 ? '' : 's'}`} />
          <Slider label="Lag length $L$" value={L} min={0} max={MAX_L} onChange={setL} format={(v) => `${v} months`} />
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-error)' }}>▮ darker: counted</span> · <span>faint: dropped</span> · <span>– – dashed row: row {ROW}</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Covariances in one row, in units of $\\sigma^2$'}</RichText></dt>
            <dd>{rowSum} = {k}²</dd>
            <dt>{view === 'true' ? 'Counted: every pair' : `Counted by ${estimator}`}</dt>
            <dd>{num(rowSum * share)} ({pct(share)})</dd>
            <dt>Standard error, share of the true one</dt>
            <dd style={{ color: view === 'true' ? undefined : 'var(--c-model)' }}>{pct(Math.sqrt(share))}</dd>
            {view === 'nw' && L < k - 1 && (
              <>
                <dt>Lags with a covariance but no weight</dt>
                <dd>{L + 1} to {k - 1}</dd>
              </>
            )}
          </dl>
        </>
      }
      caption="Theory, no data: months are independent with variance $\sigma^2$, so two $k$-month errors $j$ rows apart have covariance $(k - j)\sigma^2$ and correlation $1 - j/k$. The grid shows the first 24 rows of a long sample. The readout and the lower chart treat the sample as long, plug in the true covariances and use the Bartlett weights $1 - j/(L + 1)$; the dashed line at 100% is the true standard error."
    />
  );
}
