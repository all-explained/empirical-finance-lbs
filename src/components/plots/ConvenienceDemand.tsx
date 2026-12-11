import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { demandCurve, equilibriumSpread } from '../../lib/finance/convenience';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { fittedDemand, useConvenienceViews, type DemandForm, type Preset } from './convenienceSample';
import { Label, PlotFrame } from './PlotFrame';

const HEIGHT = 360;
/** Debt to GDP in percent on the x axis, the spread in percentage points on the y axis. */
const X: [number, number] = [15, 115];
const Y: [number, number] = [-0.25, 2.25];
const X_TICKS = [20, 40, 60, 80, 100];
const Y_TICKS = [0, 0.5, 1, 1.5, 2];
/** Years after the paper's sample show as rings, so colour is not the only cue that marks them. */
const PAPER_LAST = 2005;

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const signed = (v: number, digits = 2) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;

/** A demand curve in plot units, cut to the y range; the curve is monotone, so what is left is one piece. */
function curvePoints(curve: { debtToGdp: number; spread: number }[]): [number, number][] {
  return curve
    .map(({ debtToGdp, spread }) => [debtToGdp * 100, spread * 100] as [number, number])
    .filter(([, y]) => y >= Y[0] && y <= Y[1]);
}

/**
 * Chapter 46: the demand for Treasuries as the corporate–Treasury spread cs against debt to GDP dg, fitted to the
 * yearly data in the log form of Table I or the exponential form of Table VII, a vertical supply line, and a shifter ξ
 * for the strength of safety demand. The readout gives the equilibrium spread, the convenience yield and the change
 * in the spread for one more point of debt to GDP.
 */
export default function ConvenienceDemand() {
  const { views, failed } = useConvenienceViews();
  const [preset, setPreset] = useState<Preset>('paper');
  const [form, setForm] = useState<DemandForm>('log');
  const [debt, setDebt] = useState(37);
  const [shifter, setShifter] = useState(1);
  const view = views?.[preset];

  const picture = useMemo(() => {
    if (!view) return null;
    const range = { low: X[0] / 100, high: X[1] / 100 };
    const demand = fittedDemand(view, form, shifter);
    return {
      fitted: curvePoints(demandCurve(fittedDemand(view, form), range)),
      shifted: curvePoints(demandCurve(demand, range)),
      equilibrium: equilibriumSpread(demand, debt / 100),
    };
  }, [view, form, shifter, debt]);

  const fit = view?.exponential;
  // At its bound the exponential fit finds no decline, so its limit and convenience yield mean nothing.
  const atBound = form === 'exponential' && fit?.atBound;
  const limit = form === 'exponential' && fit && !atBound ? fit.params.limit * 100 : null;
  const shifted = shifter !== 1;

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  let ariaLabel = 'The demand curve for Treasuries: the corporate–Treasury spread against debt to GDP. The data is loading.';
  if (view && picture) {
    const { sample } = view;
    const eq = picture.equilibrium;
    const late = sample.years.filter((y) => y > PAPER_LAST).length;
    plot = (
      <PlotFrame
        x={X} y={Y} height={HEIGHT}
        xTicks={X_TICKS} yTicks={Y_TICKS}
        formatX={(v) => `${v}%`} formatY={(v) => num(v, 1)}
        xLabel="debt to GDP"
        yLabel="spread, points"
        baseline={0}
      >
        {sample.years.map((year, t) => (
          <Point
            key={year}
            x={sample.debtToGdp[t] * 100} y={sample.spread[t] * 100} color="var(--c-data)" opacity={0.85}
            svgCircleProps={{ r: 3.5, style: year > PAPER_LAST ? { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 1.5 } : undefined }}
          />
        ))}
        {limit !== null && limit >= Y[0] && (
          <Line.Segment point1={[X[0], limit]} point2={[X[1], limit]} color="var(--c-model)" weight={1.5} opacity={0.7} style="dashed" />
        )}
        {shifted && (
          <Polyline points={picture.fitted} color="var(--c-model)" weight={1.75} strokeOpacity={0.6} fillOpacity={0} svgPolylineProps={{ style: { strokeDasharray: '2 4' } }} />
        )}
        <Polyline points={picture.shifted} color="var(--c-model)" weight={3} fillOpacity={0} />
        <Line.Segment point1={[debt, Y[0]]} point2={[debt, Y[1]]} color="var(--text)" weight={1.5} opacity={0.6} style="dashed" />
        {/* At the foot of the line, below every spread, so it never meets the y-axis label at the top. */}
        <Label x={debt} y={Y[0]} attach={debt > 90 ? 'nw' : 'ne'} attachDistance={6} size={12} color="var(--text-muted)">supply</Label>
        {limit !== null && eq.spread * 100 <= Y[1] && (
          <Line.Segment point1={[debt, limit]} point2={[debt, eq.spread * 100]} color="var(--c-model)" weight={4} opacity={0.5} />
        )}
        {eq.spread * 100 >= Y[0] && eq.spread * 100 <= Y[1] && (
          <Point x={debt} y={eq.spread * 100} color="var(--c-model)" svgCircleProps={{ r: 7 }} />
        )}
      </PlotFrame>
    );
    ariaLabel = `Scatter of the Aaa corporate–Treasury spread against debt to GDP, one point per year from ${sample.years[0]} to ${sample.years.at(-1)}${late ? `, years after ${PAPER_LAST} as rings` : ''}, with the fitted ${form} demand curve${shifted ? ` and the curve shifted by a safety demand of ${shifter.toFixed(2)}` : ''}. A dashed vertical supply line at ${debt}% of GDP meets the demand curve at a spread of ${num(eq.spread * 100)} points.${limit !== null ? ` A dashed horizontal line marks the spread with no convenience, ${num(limit)} points.` : ''}`;
  }

  const eq = picture?.equilibrium;
  const check = view?.sample.check;
  return (
    <WidgetFrame
      title="The demand curve for Treasuries"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Years" value={preset} onChange={setPreset} options={[
            { value: 'paper', label: '1939–2005' },
            { value: 'ours', label: '1939–2025' },
          ]} />
          <Segmented label="Form of demand" value={form} onChange={setForm} options={[
            { value: 'log', label: 'log' },
            { value: 'exponential', label: 'exponential' },
          ]} />
          <Slider label="Supply $\mathit{dg}$" value={debt} min={20} max={110} step={1} onChange={setDebt} format={(v) => `${v}% of GDP`} />
          <Slider label="Safety demand $\xi$" value={shifter} min={0.5} max={2} step={0.05} onChange={setShifter} format={(v) => v.toFixed(2)} />
        </>
      }
      readout={
        view && eq ? (
          <>
            <p style={{ margin: '0 0 0.5rem', color: 'var(--c-model)' }}>● line: demand; ● big dot: equilibrium</p>
            <p style={{ margin: '0 0 0.5rem', color: 'var(--c-data)' }}>● dots: years{preset === 'ours' ? `; rings after ${PAPER_LAST}` : ''}</p>
            <dl className="readout-grid">
              <dt>Years</dt>
              <dd>{view.sample.years[0]}–{view.sample.years.at(-1)} ({view.sample.years.length})</dd>
              {form === 'log' ? (
                <>
                  <dt><RichText>{'Slope $b_{\\mathit{cs}}$'}</RichText></dt>
                  <dd>{num(view.log.semiElasticity.estimate * 100)} (t {num(view.log.semiElasticity.tStat)})</dd>
                </>
              ) : (
                <>
                  <dt><RichText>{'Decay $b_{\\mathit{cy}}$'}</RichText></dt>
                  <dd>{num(view.exponential.params.decay)}{atBound ? ', at bound' : ''}</dd>
                </>
              )}
              <dt><RichText>{'Spread $\\Model{\\mathit{cs}}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(eq.spread * 100)} points</dd>
              <dt><RichText>{'Convenience $\\mathit{cy}$'}</RichText></dt>
              <dd>{eq.convenienceYield === null ? 'none: log form' : atBound ? 'none: fit at bound' : `${num(eq.convenienceYield * 100)} points`}</dd>
              <dt>+1 point of debt</dt>
              <dd>{signed(eq.perPoint * 1e4)} bp</dd>
              {check && (
                <>
                  <dt>Corr. with Aaa − 20y</dt>
                  <dd>{num(check.decemberCorrelation)} ({check.years.length} years)</dd>
                </>
              )}
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption="Data: goyal-welch-annual (Welch and Goyal (2008), Amit Goyal's update), December yields, and fred-debt-gdp-annual (FRED FYPUGDA188S), debt held by the public over GDP; the check uses fred-treasury-monthly. Dots: the spread $\mathit{cs}_t$, Moody's Aaa yield minus the long Treasury yield lty, against $\mathit{dg}_t$. The source of lty changes: it tracks the 20-year yield until 2017, equals the 10-year yield from 2019, and the source builds its long-bond series from Bloomberg indices from 2022 (docs/DATA.md). Solid line: the demand curve fitted without controls, $\mathit{cs} = a + b_{\mathit{cs}}\log(\mathit{dg}/\xi)$ or $\mathit{cs}_\infty + \mathit{cy}_0 e^{b_{\mathit{cy}}\mathit{dg}/\xi}$; dotted: the fit at $\xi = 1$ when $\xi$ moves; dashed horizontal: the limit $\mathit{cs}_\infty$, with the convenience yield as the bar above it. Last row: correlation of $\mathit{cs}_t$ with Aaa minus the December 20-year yield."
    />
  );
}
