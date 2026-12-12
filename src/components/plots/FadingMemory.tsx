import { Line, Point, Polygon, Polyline, useTransformContext, vec } from 'mafs';
import { useDeferredValue, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { predictorNames, quarterlyMemory, type PredictorName } from '../../lib/finance/subjectivePremia';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { clamp, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import {
  beliefs, lastAtOrBefore, NU_RANGE, quarterEnd, realTimeAt, slopeRatio, snapshot, surveyPremia, useSubjectivePremia, yearOf, yearWeights,
} from './subjectivePremiaSample';

type View = 'beliefs' | 'premia';

const HEIGHT = 360;
const TOP = 230;
const VIEWS: { value: View; label: string }[] = [
  { value: 'beliefs', label: 'Beliefs' },
  { value: 'premia', label: 'Premia' },
];
const PREDICTORS = predictorNames.map((name) => ({ value: name, label: name }));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pct = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(100 * v).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const nuText = (v: number) => (v.toFixed(3) === quarterlyMemory.toFixed(3) ? `${v.toFixed(3)}, Nagel & Xu` : v.toFixed(3));
const monthText = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const quarterText = (date: string) => `${date.slice(0, 4)} Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`;

/** Padded y range rounded to its ticks, always holding `floor`. */
function yAxis(values: number[], floor: number, target = 5): { range: [number, number]; ticks: number[] } {
  const lo = Math.min(floor, ...values);
  const hi = Math.max(floor, ...values);
  const pad = 0.06 * (hi - lo || 1);
  const ticks = niceTicks(lo < floor ? lo - pad : lo, hi + pad, target);
  const step = ticks[1] - ticks[0];
  return { range: [Math.floor((lo < floor ? lo - pad : lo) / step) * step, Math.ceil((hi + pad) / step) * step], ticks };
}

/** Polylines through the non-null points, broken where a value is missing. */
function runs(points: [number, number | null][]): [number, number][][] {
  const out: [number, number][][] = [];
  let current: [number, number][] = [];
  for (const [x, y] of points) {
    if (y == null) {
      if (current.length > 1) out.push(current);
      current = [];
    } else current.push([x, y]);
  }
  if (current.length > 1) out.push(current);
  return out;
}

/**
 * Picks the date under the pointer: one transparent layer over the data area maps the pointer's x to the nearest of
 * `xs`. It is one focusable slider for the keyboard (arrows: one step; Shift: ten; Home, End).
 */
function TimePicker({ xs, x, y, selected, onSelect, label, valueText }: {
  xs: number[]; x: [number, number]; y: [number, number]; selected: number; onSelect: (i: number) => void;
  label: string; valueText: string;
}) {
  const [focused, setFocused] = useState(false);
  const { viewTransform, userTransform } = useTransformContext();
  const toPx = (px: number, py: number) => vec.transform([px, py], vec.matrixMult(viewTransform, userTransform));
  const [left, top] = toPx(x[0], y[1]);
  const [right, bottom] = toPx(x[1], y[0]);
  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = x[0] + ((event.clientX - box.left) / Math.max(box.width, 1)) * (x[1] - x[0]);
    let best = 0;
    xs.forEach((value, i) => {
      if (Math.abs(value - at) < Math.abs(xs[best] - at)) best = i;
    });
    onSelect(best);
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const step = event.shiftKey ? 10 : 1;
    const last = xs.length - 1;
    const next = { ArrowLeft: selected - step, ArrowDown: selected - step, ArrowRight: selected + step, ArrowUp: selected + step, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(clamp(next, 0, last));
  };
  const [cx] = toPx(xs[selected], 0);
  return (
    <g tabIndex={0} role="slider" aria-label={label} aria-valuemin={1} aria-valuemax={xs.length} aria-valuenow={selected + 1}
      aria-valuetext={valueText} onKeyDown={onKeyDown} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ outline: 'none' }}>
      {/* Mafs's stylesheet blanks fills, so set them inline. */}
      <rect x={left} y={top} width={Math.max(right - left, 1)} height={bottom - top} style={{ fill: 'transparent', touchAction: 'pan-y' }}
        onPointerMove={pick} onPointerDown={pick} />
      {focused && <rect x={cx - 6} y={top} width={12} height={bottom - top} style={{ fill: 'none', stroke: 'var(--ui-accent)', strokeWidth: 2 }} />}
    </g>
  );
}

/**
 * Chapter 62: beliefs with fading memory and the premia they imply. "Beliefs" draws real S&P dividend growth from
 * shiller-monthly (the mean of each year's quarters) and the fading-memory belief Ẽ_t[Δd_{t+1}] for the chosen ν, with
 * the belief's weights on past years as bars. "Premia" draws the Livingston subjective premium at every survey against
 * the objective premium of the chosen predictor, fitted in sample and forecast in real time with weights ν. All maths
 * lives in src/lib/finance/subjectivePremia.ts, run through subjectivePremiaSample.ts.
 */
export default function FadingMemory({ initialView = 'beliefs', initialPredictor = 'D/P' }: {
  initialView?: View; initialPredictor?: PredictorName;
}) {
  const { data, failed } = useSubjectivePremia();
  const [view, setView] = useState<View>(initialView);
  const [nu, setNu] = useState(quarterlyMemory);
  const [predictor, setPredictor] = useState<PredictorName>(initialPredictor);
  /** The month whose information the readout shows; null is the last date of the view. */
  const [info, setInfo] = useState<string | null>(null);
  // The real-time forecasts take a few hundred milliseconds per ν; let the belief follow the slider first.
  const slowNu = useDeferredValue(nu);

  const belief = useMemo(() => (data ? beliefs(data.growth, nu) : null), [data, nu]);
  const realTime = useMemo(() => (data ? realTimeAt(data, slowNu) : null), [data, slowNu]);
  const premia = useMemo(() => (data && realTime ? surveyPremia(data, realTime, predictor) : null), [data, realTime, predictor]);

  const reset = () => {
    setNu(quarterlyMemory);
    setPredictor(initialPredictor);
    setInfo(null);
  };

  if (!data || !belief || !realTime || !premia) {
    return (
      <WidgetFrame
        title="Memory, beliefs and premia"
        ariaLabel="Fading-memory beliefs and risk premia. The data is loading."
        plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        controls={
          <>
            <Segmented label="View" value={view} onChange={setView} options={VIEWS} />
            <Slider label="Memory $\nu$, a quarter" value={nu} min={NU_RANGE[0]} max={NU_RANGE[1]} step={0.001} onChange={setNu} format={nuText} />
            <Select label="Predictor of the objective premium" value={predictor} options={PREDICTORS} onChange={setPredictor} />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
      />
    );
  }

  const quarterEnds = data.growth.dates.map(quarterEnd);
  const lastQuarter = data.growth.dates.length - 1;
  // Each view snaps the picked month to its own grid: quarters, or surveys (by the month before each survey).
  const quarterIndex = info === null ? lastQuarter : Math.max(snapshot(data, realTime, premia, predictor, info).quarter, 0);
  const surveyIndex = info === null ? premia.length - 1 : Math.max(lastAtOrBefore(premia.map((p) => p.info), info), 0);
  const month = view === 'beliefs' ? quarterEnds[quarterIndex] : premia[surveyIndex].info;
  const now = snapshot(data, realTime, premia, predictor, month);
  const weights = yearWeights(data.growth, nu, quarterIndex);

  const surveyRatio = slopeRatio(data.subjective[predictor].single.slope, data.objective[predictor].single.slope, predictor);
  const realTimeRatio = slopeRatio(realTime.slopes.shrink[predictor], data.objective[predictor].single.slope, predictor);

  let plot;
  let ariaLabel;
  if (view === 'beliefs') {
    const x: [number, number] = [yearOf(data.growth.dates[0]), yearOf(quarterEnds[lastQuarter]) + 0.5];
    const xTicks = niceTicks(x[0], x[1], 7).filter((t) => t >= x[0] && t <= x[1]);
    const qx = quarterEnds.map(yearOf);
    const growthAxis = yAxis([...data.yearlyGrowth.map(([, g]) => g), ...belief.belief], 0);
    const weightAxis = yAxis(weights.map(([, w]) => w), 0, 3);
    const chosen = qx[quarterIndex];
    plot = (
      <>
        <PlotFrame x={x} y={growthAxis.range} height={TOP} xTicks={xTicks} yTicks={growthAxis.ticks} baseline={0}
          formatY={(v) => pct(v, 0)} yLabel="real dividend growth, log, a quarter" marginLeft={44}>
          <Polyline points={data.yearlyGrowth.map(([year, g]) => [year + 0.5, g])} color="var(--c-data)" weight={1.25} fillOpacity={0} />
          <Polyline points={qx.map((q, i) => [q, belief.belief[i]])} color="var(--c-model)" weight={2.5} fillOpacity={0} />
          <Line.Segment point1={[chosen, growthAxis.range[0]]} point2={[chosen, growthAxis.range[1]]} color="var(--axis)" weight={1} style="dashed" />
          <Point x={chosen} y={belief.belief[quarterIndex]} color="var(--c-model)" />
          <TimePicker xs={qx} x={x} y={growthAxis.range} selected={quarterIndex} onSelect={(i) => setInfo(quarterEnds[i])}
            label="Quarter of the belief" valueText={`${quarterText(data.growth.dates[quarterIndex])}, belief ${pct(belief.belief[quarterIndex])} a quarter`} />
        </PlotFrame>
        <PlotFrame x={x} y={weightAxis.range} height={HEIGHT - TOP} xTicks={xTicks} yTicks={weightAxis.ticks}
          formatY={(v) => pct(v, 0)} yLabel="weight on each year" marginLeft={44}>
          {weights.map(([year, w]) => (
            <Polygon key={year} points={[[year, 0], [year + 1, 0], [year + 1, w], [year, w]]} color="var(--c-prob)" fillOpacity={0.45} weight={0.5} />
          ))}
          <Line.Segment point1={[chosen, weightAxis.range[0]]} point2={[chosen, weightAxis.range[1]]} color="var(--axis)" weight={1} style="dashed" />
        </PlotFrame>
      </>
    );
    ariaLabel = `Top: real S&P dividend growth, the mean of each year's quarters, from ${data.yearlyGrowth[0][0]} to ${data.yearlyGrowth.at(-1)![0]}, and the fading-memory belief with memory ${nu.toFixed(3)} a quarter, a half-life of ${num(belief.halfLifeYears, 1)} years. At ${quarterText(data.growth.dates[quarterIndex])} the belief is ${pct(belief.belief[quarterIndex])} a quarter. Bottom: the weights of that belief on each past year; the latest year gets ${pct(weights.at(-1)![1], 1)}.`;
  } else {
    const x: [number, number] = [yearOf(premia[0].date) - 0.5, yearOf(premia.at(-1)!.date) + 0.5];
    const xTicks = niceTicks(x[0], x[1], 7).filter((t) => t >= x[0] && t <= x[1]);
    const px = premia.map((p) => yearOf(p.date));
    const values = premia.flatMap((p) => [p.survey, p.inSample, p.realTime]).filter((v): v is number => v != null);
    const axis = yAxis(values, 0, 8);
    const chosen = px[surveyIndex];
    plot = (
      <PlotFrame x={x} y={axis.range} height={HEIGHT} xTicks={xTicks} yTicks={axis.ticks} baseline={0}
        formatY={(v) => pct(v, 0)} yLabel="premium, a year" marginLeft={44}>
        <Line.Segment point1={[chosen, axis.range[0]]} point2={[chosen, axis.range[1]]} color="var(--axis)" weight={1} style="dashed" />
        {runs(premia.map((p, i) => [px[i], p.inSample])).map((points, j) => (
          <Polyline key={`in${j}`} points={points} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        ))}
        {runs(premia.map((p, i) => [px[i], p.realTime])).map((points, j) => (
          <Polyline key={`rt${j}`} points={points} color="var(--c-model)" weight={2.5} fillOpacity={0} />
        ))}
        <Polyline points={premia.map((p, i) => [px[i], p.survey])} color="var(--c-data)" weight={1.25} fillOpacity={0} />
        {premia.map((p, i) => <Point key={p.date} x={px[i]} y={p.survey} color="var(--c-data)" svgCircleProps={{ r: 2.5 }} />)}
        <TimePicker xs={px} x={x} y={axis.range} selected={surveyIndex} onSelect={(i) => setInfo(premia[i].info)}
          label="Survey date" valueText={`survey of ${monthText(premia[surveyIndex].date)}, premium ${pct(premia[surveyIndex].survey)}`} />
      </PlotFrame>
    );
    ariaLabel = `The Livingston subjective premium at each survey from ${monthText(premia[0].date)} to ${monthText(premia.at(-1)!.date)}, as dots, against the objective premium from ${predictor}, fitted in sample (dashed) and forecast in real time with memory ${slowNu.toFixed(3)} a quarter (solid). The survey's slope on ${predictor} is ${num(surveyRatio)} times the objective slope; the real-time forecasts' slope is ${num(realTimeRatio)} times.`;
  }

  return (
    <WidgetFrame
      title="Memory, beliefs and premia"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={VIEWS} />
          <Slider label="Memory $\nu$, a quarter" value={nu} min={NU_RANGE[0]} max={NU_RANGE[1]} step={0.001} onChange={setNu} format={nuText} />
          <Select label="Predictor of the objective premium" value={predictor} options={PREDICTORS} onChange={setPredictor} />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      readout={
        <>
          {view === 'beliefs' ? (
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>thin: growth</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>thick: belief</span> · <span>bars: weights</span>
            </p>
          ) : (
            <>
              <p style={{ color: 'var(--c-data)' }}>dots: survey premium</p>
              <p style={{ margin: '0.35rem 0 0.5rem' }}>
                <span style={{ color: 'var(--c-model)' }}>dashed: in sample</span> ·{' '}
                <span style={{ color: 'var(--c-model)' }}>solid: real time</span>
              </p>
            </>
          )}
          <dl className="readout-grid">
            <dt>{view === 'beliefs' ? 'Quarter' : 'Survey'}</dt>
            <dd>{view === 'beliefs' ? quarterText(data.growth.dates[quarterIndex]) : monthText(premia[surveyIndex].date)}</dd>
            <dt>Belief, a quarter</dt>
            <dd style={{ color: 'var(--c-model)' }}>{now.quarter < 0 ? 'none yet' : pct(belief.belief[now.quarter])}</dd>
            <dt>Half-life</dt>
            <dd>{num(belief.halfLifeYears, 1)} years</dd>
            <dt>Survey premium</dt>
            <dd style={{ color: 'var(--c-data)' }}>{now.survey ? pct(now.survey.survey) : 'none yet'}</dd>
            <dt>In-sample premium</dt>
            <dd style={{ color: 'var(--c-model)' }}>{now.inSample == null ? 'none yet' : pct(now.inSample)}</dd>
            <dt>Real-time premium</dt>
            <dd style={{ color: 'var(--c-model)' }}>{now.realTime == null ? 'none yet' : pct(now.realTime)}</dd>
            <dt><RichText>{'Survey slope $\\div\\, \\hat b_k$'}</RichText></dt>
            <dd>{num(surveyRatio)}</dd>
            <dt><RichText>{'Real-time slope $\\div\\, \\hat b_k$'}</RichText></dt>
            <dd>{num(realTimeRatio)}</dd>
          </dl>
        </>
      }
      caption={`Data: shiller-monthly (Shiller), real S&P dividend growth by quarter, ${quarterText(data.growth.dates[0])} to ${quarterText(data.growth.dates[lastQuarter])}; livingston-sp500-semiannual (Philadelphia Fed, Livingston Survey), ${monthText(premia[0].date)} to ${monthText(premia.at(-1)!.date)}; goyal-welch-monthly, fred-treasury-monthly, fred-macro-monthly and fred-cay-quarterly for returns, yields and predictors. The belief is $\\tilde{\\mathbb{E}}_t[\\Delta d_{t+1}] = (1 - \\nu)\\sum_{j \\ge 0}\\nu^j\\Delta d_{t-j}$, renormalised at the start of the data. Each premium is the latest known at the date: the objective premia use the month before each survey, as forecasters do. The survey slope uses the surveys of Jun 1952 to Dec 2020 and the real-time slope the quarters of those years; each is divided by $\\hat b_k$, the slope of the dashed line, fitted on the months of Dec 1926 to Dec 2019. The slider sets the belief and the weights of the real-time forecasts; EXPD keeps $\\nu = 0.982$.`}
    />
  );
}
