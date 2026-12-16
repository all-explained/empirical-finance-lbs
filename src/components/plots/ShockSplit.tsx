import { Line, Point } from 'mafs';
import { useEffect, useState } from 'react';
import { loadSeries } from '../../lib/data/series';
import { Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { dataShocks, type DataShocks } from './stambaughSample';

const HEIGHT = 330;
const X: [number, number] = [-0.7, 0.7];
const Y: [number, number] = [-0.8, 0.7];
export const SHOCK_SPLIT_YEAR = 2008;

const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 12: the two shocks of the predictive system on goyal-welch-annual, one dot per year: the surprise in the
 * log dividend–price ratio v̂ across, the surprise in the log excess return û up. The cloud tilts down (12.2). The
 * least-squares line through the origin has slope β̂_{u,v}, and for the chosen year the return shock splits into the
 * part on the line, β̂ v̂, and the gap ê (12.4).
 */
export default function ShockSplit({ initialYear = SHOCK_SPLIT_YEAR }: { initialYear?: number }) {
  const [data, setData] = useState<DataShocks | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState(initialYear);
  useEffect(() => {
    loadSeries('goyal-welch-annual').then((series) => setData(dataShocks(series)), () => setFailed(true));
  }, []);

  if (!data) {
    const message = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
    return <WidgetFrame title="The two shocks of each year" ariaLabel="A scatter of the return shock against the ratio shock, loading." plotHeight={HEIGHT} plot={message} />;
  }

  const T = data.u.length;
  const i = Math.max(0, data.years.indexOf(year));
  const [v, u, e] = [data.v[i], data.u[i], data.e[i]];
  const onLine = data.beta * v;
  // The line inside the plotted box: clip its ends where it leaves the vertical range.
  const clip = (x: number) => Math.min(Math.max(data.beta * x, Y[0]), Y[1]) / data.beta;
  const lineX = data.beta === 0 ? X : [clip(X[0]), clip(X[1])];
  const cross = (a: number[], b: number[]) => a.reduce((sum, value, t) => sum + value * b[t], 0) / (T - 2);
  const [suu, suv, svv] = [cross(data.u, data.u), cross(data.u, data.v), cross(data.v, data.v)];
  const corr = suv / Math.sqrt(suu * svv);

  return (
    <WidgetFrame
      title="The two shocks of each year"
      ariaLabel={`One dot per year from ${data.years[0]} to ${data.years.at(-1)}: the shock to the log dividend–price ratio across and the shock to the log excess return up. The cloud slopes down, with correlation ${num(corr, 2)}. The least-squares line through the origin has slope ${num(data.beta, 2)}. In ${year} the ratio shock was ${num(v)} and the return shock ${num(u)}: ${num(onLine)} on the line and a gap of ${num(e)}.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={X} y={Y} height={HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(Y[0], Y[1], 6)}
          formatX={(t) => num(t, 1)} formatY={(t) => num(t, 1)} baseline={0}
          xLabel="ratio shock v̂ (log units)" yLabel="return shock û (log units)">
          <Line.Segment point1={[0, Y[0]]} point2={[0, Y[1]]} color="var(--axis)" weight={1.5} />
          {data.v.map((x, t) => (
            <Point key={t} x={x} y={data.u[t]} color="var(--c-error)" opacity={0.5} svgCircleProps={{ r: 3 }} />
          ))}
          <Line.Segment point1={[lineX[0], data.beta * lineX[0]]} point2={[lineX[1], data.beta * lineX[1]]} color="var(--c-model)" weight={2.5} />
          <Label x={-0.3} y={0.45} attach="e" attachDistance={0} size={12} color="var(--c-model)">slope β̂ = {num(data.beta, 2)}</Label>
          <Line.Segment point1={[v, 0]} point2={[v, onLine]} color="var(--c-model)" weight={3} />
          <Line.Segment point1={[v, onLine]} point2={[v, u]} color="var(--c-error)" weight={3} style="dashed" />
          <Point x={v} y={u} color="var(--c-error)" svgCircleProps={{ r: 6, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--c-error)' } }} />
          <Label x={v} y={u} attach={v > 0 ? 'e' : 'w'} attachDistance={10} size={12} color="var(--c-error)">{year}</Label>
        </PlotFrame>
      }
      controls={
        <Slider label="Year $t + 1$" value={year} min={data.years[0]} max={data.years.at(-1)!} step={1} onChange={setYear} />
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-error)' }}>● years</span>
            {' · '}<span style={{ color: 'var(--c-model)' }}>— line, and the part on it</span>
            {' · '}<span style={{ color: 'var(--c-error)' }}>– – the gap ê</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{`Shocks in ${year}: $\\hat v$, $\\hat u$`}</RichText></dt>
            <dd>{num(v)}, {num(u)}</dd>
            <dt><RichText>{'On the line $\\hat\\beta_{u,v}\\hat v$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(onLine)}</dd>
            <dt><RichText>{'Gap $\\hat e = \\hat u - \\hat\\beta_{u,v}\\hat v$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{num(e)}</dd>
            <dt><RichText>{'$\\hat\\sigma_u^2$, $\\hat\\sigma_{uv}$, $\\hat\\sigma_v^2$'}</RichText></dt>
            <dd>{num(suu, 4)}, {num(suv, 4)}, {num(svv, 4)}</dd>
            <dt><RichText>{'$\\widehat{\\operatorname{corr}}(u, v)$; $\\hat\\beta_{u,v} = \\hat\\sigma_{uv}/\\hat\\sigma_v^2$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(corr, 2)}; {num(data.beta, 3)}</dd>
          </dl>
        </>
      }
      caption={`Data: goyal-welch-annual. Residuals of the two OLS regressions of (12.1) on the same ${T} pairs: the log dividend–price ratio at the end of ${data.years[0] - 1}–${data.years.at(-1)! - 1} and the log excess return of the CRSP value-weighted index over Treasury bills in the following year. Variances and the covariance divide by $T - 2 = ${T - 2}$.`}
    />
  );
}
