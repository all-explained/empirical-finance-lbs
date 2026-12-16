import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import type { GoyalWelchPredictorName } from '../../lib/finance/outOfSample';
import { Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { forecastYears, oneForecast, PREDICTORS, useAnnualPredictors } from './oosSample';

const HEIGHT = 340;
type OnOff = 'off' | 'on';
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;

/**
 * Chapter 13: one real-time forecast. The dots are the window pairs (x_s, r_{s+1}) known at the forecast date; the
 * solid line is the window's OLS fit, (13.1), and the dashed line the mean of the same returns, the benchmark.
 * At today's predictor x_t the two forecasts differ by the gap b̂_t (x_t − x̄_t) of (13.2); the realised return
 * then scores both, (13.5). With the rules on, (13.10), the hollow dot is the raw forecast and the filled one the
 * forecast used.
 */
export default function ForecastWindow({ initialYear = 1996, initialRules = 'off' }: { initialYear?: number; initialRules?: OnOff }) {
  const { data, failed } = useAnnualPredictors();
  const [key, setKey] = useState<GoyalWelchPredictorName>('dp');
  const [year, setYear] = useState(initialYear);
  const [rules, setRules] = useState<OnOff>(initialRules);
  const span = useMemo(() => (data ? forecastYears(data, key) : null), [data, key]);
  const shownYear = span ? Math.min(Math.max(year, span[0]), span[1]) : year;
  const f = useMemo(
    () => (data ? oneForecast(data, key, shownYear, { slope: rules === 'on', floor: rules === 'on' }) : null),
    [data, key, shownYear, rules],
  );

  const xs = f ? [...f.pairs.map((p) => p.x), f.x] : [0, 1];
  const ys = f ? [...f.pairs.map((p) => p.r), f.actual, f.window.forecast, f.used, 0] : [-0.5, 0.5];
  const [xlo, xhi] = extent(xs);
  const [ylo, yhi] = extent(ys);
  // Room on both sides, so today's predictor, often at an edge of the window, keeps its marks and labels inside.
  const xpad = (xhi - xlo) * 0.12 || 0.01;
  const ypad = (yhi - ylo) * 0.06 || 0.01;
  const x0 = useTweened(xlo - xpad);
  const x1 = useTweened(xhi + xpad);
  const y0 = useTweened(ylo - ypad);
  const y1 = useTweened(yhi + 4 * ypad);
  const predictor = PREDICTORS.find((p) => p.key === key)!;
  const title = 'One real-time forecast: the window, the line and the mean';

  if (!f || !span) {
    const waiting = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame title={title} ariaLabel="A scatter of the predictor against the next year's return, with the window's fitted line and mean. The data is loading."
        plotHeight={HEIGHT} plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{waiting}</p>} readout={<p>{waiting}</p>} />
    );
  }

  const { window: w } = f;
  const e0 = f.actual - w.rMean;
  const used = f.used;
  const e1 = f.actual - used;
  const gap = used - w.rMean;
  const off = (x1 - x0) * 0.022;
  const xTicks = niceTicks(x0, x1, 5);
  const yTicks = niceTicks(y0, y1, 5);
  const changed = f.signRule || f.floored;
  // Labels go to the open side of today's predictor; the line's label sits at the far end of the plot.
  const side = f.x > (x0 + x1) / 2 ? 'w' : 'e';
  const far = side === 'e' ? x1 - (x1 - x0) * 0.02 : x0 + (x1 - x0) * 0.25;

  const plot = (
    <PlotFrame x={[x0, x1]} y={[y0, y1]} height={HEIGHT} xTicks={xTicks} yTicks={yTicks}
      formatX={(v) => num(v, xTicks.length > 1 && xTicks[1] - xTicks[0] < 0.1 ? 2 : 1)} formatY={(v) => pct(v, 0)}
      xLabel={`${key} at the end of year s`} yLabel="log excess return of year s + 1" baseline={0} marginLeft={50}>
      {f.pairs.map((p, i) => <Point key={i} x={p.x} y={p.r} color="var(--c-return)" opacity={0.45} svgCircleProps={{ r: 3 }} />)}
      <Line.Segment point1={[x0, w.intercept + w.slope * x0]} point2={[x1, w.intercept + w.slope * x1]} color="var(--c-model)" weight={2.5} />
      <Line.Segment point1={[x0, w.rMean]} point2={[x1, w.rMean]} color="var(--c-data)" weight={2} style="dashed" />
      <Line.Segment point1={[f.x, y0]} point2={[f.x, y1]} color="var(--c-signal)" weight={1} style="dashed" />
      <Line.Segment point1={[f.x - off, w.rMean]} point2={[f.x - off, f.actual]} color="var(--c-error)" weight={2} style="dashed" />
      <Line.Segment point1={[f.x + off, used]} point2={[f.x + off, f.actual]} color="var(--c-error)" weight={2} />
      <Line.Segment point1={[f.x, w.rMean]} point2={[f.x, used]} color="var(--c-model)" weight={7} />
      {changed && <Point x={f.x} y={w.forecast} color="var(--c-model)" svgCircleProps={{ r: 6, fill: 'none', strokeWidth: 2 }} />}
      <Point x={f.x} y={w.rMean} color="var(--c-data)" svgCircleProps={{ r: 6 }} />
      <Point x={f.x} y={used} color="var(--c-model)" svgCircleProps={{ r: 6 }} />
      <Point x={f.x} y={f.actual} color="var(--c-return)" svgCircleProps={{ r: 7 }} />
      <Label x={f.x} y={f.actual} attach={side} attachDistance={14} size={12} color="var(--c-return)">{`${shownYear} return`}</Label>
      {Math.abs(gap) > 0 && (
        <Label x={f.x} y={(w.rMean + used) / 2} attach={side === 'e' ? 'w' : 'e'} attachDistance={14} size={12} color="var(--c-model)">gap</Label>
      )}
      <Label x={x1} y={w.rMean} attach="nw" attachDistance={4} size={12} color="var(--c-data)">mean</Label>
      <Label x={far} y={w.intercept + w.slope * far} attach={w.slope > 0 ? 'nw' : 'sw'} attachDistance={6} size={12} color="var(--c-model)">OLS line</Label>
    </PlotFrame>
  );

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`Scatter of ${f.pairs.length} window pairs: ${predictor.name} at the end of each year from ${f.firstPair} to ${f.lastPair}, against the log excess return of the next year. A solid line is the window's OLS fit with slope ${num(w.slope)}; a dashed line is the mean return of the window, ${pct(w.rMean)}. At the predictor's value at the end of ${shownYear - 1}, ${num(f.x)}, the line forecasts ${pct(used)} for ${shownYear}${changed ? ` after the rules (raw forecast ${pct(w.forecast)})` : ''} and the mean forecasts ${pct(w.rMean)}. The realised return was ${pct(f.actual)}, so the mean's error is ${pct(e0)} and the model's ${pct(e1)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Select label="Predictor" value={key} onChange={setKey} options={PREDICTORS.map((p) => ({ value: p.key, label: p.name }))} />
          <Slider label="Year forecast" value={shownYear} min={span[0]} max={span[1]} onChange={setYear} />
          <Segmented label="Rules" value={rules} onChange={setRules} options={[
            { value: 'off', label: 'no rules' },
            { value: 'on', label: 'sign rule and floor' },
          ]} />
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-return)' }}>● pairs and the {shownYear} return</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>— OLS line, ▮ gap</span> ·{' '}
            <span style={{ color: 'var(--c-data)' }}>– – mean</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>errors: – – mean's, — model's</span>
          </p>
          <dl className="readout-grid">
            <dt>Window</dt>
            <dd>{w.pairs} pairs, {key} {f.firstPair}–{f.lastPair}</dd>
            <dt><RichText>{'Slope $\\Model{\\hat b_t}$'}</RichText></dt>
            <dd>{num(w.slope, 4)}</dd>
            <dt><RichText>{'$\\Signal{x_t} - \\bar x_t$'}</RichText></dt>
            <dd>{num(f.x - w.xMean, 4)}</dd>
            <dt><RichText>{'Gap $\\Model{\\hat r^e_{t+1}} - \\Data{\\bar r^e_t}$'}</RichText></dt>
            <dd>{pct(gap, 2)}</dd>
            <dt><RichText>{'Forecast $\\Model{\\hat r^e_{t+1}}$ · mean $\\Data{\\bar r^e_t}$'}</RichText></dt>
            <dd>{pct(used, 2)}{changed ? ` (raw ${pct(w.forecast, 2)}, ${f.signRule ? 'sign rule' : 'floor'})` : ''} · {pct(w.rMean, 2)}</dd>
            <dt><RichText>{'Realised $\\Ret{r^e_{t+1}}$'}</RichText></dt>
            <dd>{pct(f.actual, 2)}</dd>
            <dt><RichText>{'Errors $\\Err{\\hat e_{0,t+1}}$ · $\\Err{\\hat e_{1,t+1}}$'}</RichText></dt>
            <dd>{pct(e0, 2)} · {pct(e1, 2)}</dd>
            <dt>Gain = reward − penalty</dt>
            <dd className={e0 * e0 - e1 * e1 > 0 ? 'good' : e0 * e0 - e1 * e1 < 0 ? 'bad' : undefined}>
              {num(e0 * e0 - e1 * e1, 4)} = {num(2 * e0 * gap, 4)} − {num(gap * gap, 4)}
            </dd>
            <dt><RichText>{'Leverage $\\mathit{lev}_t$'}</RichText></dt>
            <dd>{num(w.leverage, 4)}</dd>
          </dl>
        </>
      }
      caption={`Data: goyal-welch-annual, 1926–2025. Each dot is a pair known at the end of year ${shownYear - 1}: $\\Signal{x_s}$ at the end of a year and $\\Ret{r^e_{s+1}}$ over the next. The solid line is the window's OLS fit (13.1), the dashed line the mean of the same returns; at $\\Signal{x_t}$ they differ by the gap (13.2). The big dot is the return that then happened, and the two red segments are the forecast errors that (13.5) scores. Rules (13.10): the mean when the slope has the wrong sign, then a floor at zero; the hollow dot is the raw forecast.`}
    />
  );
}
