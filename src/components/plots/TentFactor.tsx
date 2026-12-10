import { Line, Point, Polyline } from 'mafs';
import { Fragment, useMemo, useState } from 'react';
import { Segmented } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useBondView } from './bondSample';
import { extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import { tentRanges, type TentRange } from './tentSample';

type Overlay = 'tent' | 'bonds';
const HEIGHT = 340;
/** x positions of y^(1), f^(2), …, f^(5). */
const POSITIONS = [1, 2, 3, 4, 5];
const TICKS = ['y⁽¹⁾', 'f⁽²⁾', 'f⁽³⁾', 'f⁽⁴⁾', 'f⁽⁵⁾'];
/** One dash pattern per maturity n = 2, …, 5, so colour is not the only cue between them. */
const DASHES = [
  { dash: '1 4', word: 'dotted' },
  { dash: '7 4', word: 'dashed' },
  { dash: '12 4 2 4', word: 'dash-dot' },
  { dash: undefined, word: 'thin solid' },
];

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
/** The full sample (the first default range) is "all", so the three labels fit one row at 360px; the readout gives its dates. */
const rangeLabel = (r: TentRange, i: number) => (i === 0 ? 'all' : `${r.first.slice(0, 4)}–${r.last.slice(0, 4)}`);
/** Each maturity's unrestricted coefficients on y^(1), f^(2), …, f^(5), divided by its loading b^(n). */
const scaled = (r: TentRange) => r.loadings.map((l) => l.unrestricted.slice(1).map((v) => v / l.b));

/**
 * Chapter 42: the weights ϑ_1, …, ϑ_5 of the return-forecasting factor cp_t = ϑ'𝐟_t with ±2 Hansen–Hodrick standard
 * errors, on each default range of `subsampleTents`. A second toggle overlays each bond's unrestricted coefficients
 * divided by its loading b^(n): under the single-factor model all four lie on the tent.
 */
export default function TentFactor() {
  const { view, failed } = useBondView();
  const ranges = useMemo(() => (view ? tentRanges(view.curve) : null), [view]);
  const [index, setIndex] = useState('0');
  const [overlay, setOverlay] = useState<Overlay>('tent');
  const range = ranges?.[Number(index)];

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  let ariaLabel = 'Weights of the return-forecasting factor on the forward rates. The data is loading.';
  if (range) {
    const weights = range.tent.weights.slice(1);
    const se = range.tent.standardErrors.slice(1);
    const bonds = scaled(range);
    // The axis depends on the range only, so the overlay toggle never rescales it.
    const [lo, hi] = extent([0, ...weights.flatMap((w, j) => [w - 2 * se[j], w + 2 * se[j]]), ...bonds.flat()]);
    const pad = 0.06 * (hi - lo);
    const y: [number, number] = [lo - pad, hi + pad];
    plot = (
      <PlotFrame
        x={[0.6, 5.4]} y={y} height={HEIGHT}
        xTicks={POSITIONS} yTicks={niceTicks(y[0], y[1], 6)}
        formatX={(v) => TICKS[v - 1]} formatY={(v) => num(v, 0)}
        xLabel="forward rate (maturity in years)"
        yLabel="weight"
        baseline={0}
      >
        {weights.map((w, j) => (
          <Line.Segment key={`se${j}`} point1={[POSITIONS[j], w - 2 * se[j]]} point2={[POSITIONS[j], w + 2 * se[j]]} color="var(--c-signal)" weight={2} opacity={0.45} />
        ))}
        {overlay === 'bonds' && bonds.map((coefficients, i) => (
          <Polyline
            key={`n${i}`}
            points={coefficients.map((v, j) => [POSITIONS[j], v] as [number, number])}
            color="var(--c-return)" weight={1.75} fillOpacity={0}
            svgPolylineProps={{ style: { strokeDasharray: DASHES[i].dash } }}
          />
        ))}
        <Polyline points={weights.map((w, j) => [POSITIONS[j], w] as [number, number])} color="var(--c-signal)" weight={3} fillOpacity={0} />
        {weights.map((w, j) => <Point key={`w${j}`} x={POSITIONS[j]} y={w} color="var(--c-signal)" />)}
      </PlotFrame>
    );
    ariaLabel = `Weights of the return-forecasting factor on the 1-year yield and the 2- to 5-year forward rates, ${range.first} to ${range.last}: ${weights.map((w) => num(w)).join(', ')}, with bars of two Hansen–Hodrick standard errors from ${num(Math.min(...se))} to ${num(Math.max(...se))} wide on each side.${overlay === 'bonds' ? ` Four ${DASHES.map((d) => d.word).join(', ')} lines show the unrestricted coefficients of the 2-, 3-, 4- and 5-year bonds divided by their loadings.` : ''}`;
  }

  const b = range?.loadings.map((l) => l.b) ?? [];
  return (
    <WidgetFrame
      title="One tent for every bond?"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Range of t" value={index} onChange={setIndex} options={(ranges ?? []).map((r, i) => ({ value: String(i), label: rangeLabel(r, i) }))} />
          <Segmented label="Lines" value={overlay} onChange={setOverlay} options={[
            { value: 'tent', label: 'tent alone' },
            { value: 'bonds', label: 'tent and each bond' },
          ]} />
        </>
      }
      readout={
        range ? (
          <>
            <p style={{ margin: '0 0 0.5rem', color: 'var(--c-signal)' }}>● thick line: weights, bars ±2 s.e.</p>
            <dl className="readout-grid">
              {/* The key of the thin lines, two maturities a row, so no line wraps at 360px. */}
              {overlay === 'bonds' && [0, 2].map((i) => (
                <Fragment key={`key${i}`}>
                  <dt>n = {i + 2}, {i + 3}</dt>
                  <dd style={{ color: 'var(--c-return)' }}>{DASHES[i].word}, {DASHES[i + 1].word}</dd>
                </Fragment>
              ))}
              <dt>Range of t</dt>
              <dd>{range.first} to {range.last}</dd>
              <dt>Months</dt>
              <dd>{range.tent.nobs}</dd>
              <dt><RichText>{'$R^2$ of $\\Signal{\\mathit{cp}_t}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-signal)' }}>{num(range.tent.r2, 3)}</dd>
              <dt><RichText>{'$R^2$, level'}</RichText></dt>
              <dd>{num(range.factors.r2.level, 3)}</dd>
              <dt><RichText>{'$R^2$, + slope'}</RichText></dt>
              <dd>{num(range.factors.r2.levelSlope, 3)}</dd>
              <dt><RichText>{'$R^2$, + curvature'}</RichText></dt>
              <dd>{num(range.factors.r2.levelSlopeCurvature, 3)}</dd>
              <dt><RichText>{'$b^{(2)}$, $b^{(3)}$'}</RichText></dt>
              <dd>{num(b[0])}, {num(b[1])}</dd>
              <dt><RichText>{'$b^{(4)}$, $b^{(5)}$'}</RichText></dt>
              <dd>{num(b[2])}, {num(b[3])}</dd>
              <dt>Mean loading</dt>
              <dd>{num(b.reduce((sum, v) => sum + v, 0) / b.length)}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: gsw-zero-coupon (Gürkaynak, Sack and Wright (2007)), month-end 1- to 5-year zero-coupon yields; $t$ runs over the chosen range and each return ends twelve months later. Thick line: the weights on $y^{(1)}_t, f^{(2)}_t, \\dots, f^{(5)}_t$ in the regression of $\\Ret{rx^{\\text{avg}}_{t+1}}$ on $\\mathbf{f}_t$; bars span ±2 Hansen–Hodrick standard errors with 12 lags. Thin lines: each bond's own coefficients on the same rates, divided by its loading $b^{(n)}$. The $R^2$ of level, slope and curvature uses the first 1, 2 and 3 principal components of the 1- to 5-year yields in the same months.`}
    />
  );
}
