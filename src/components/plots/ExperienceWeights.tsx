import { Line, Point, Polyline, useTransformContext, vec } from 'mafs';
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cohortExperience, experienceWeights } from '../../lib/finance/expectations';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { AGES, MN_LAMBDA, useExpectationsSurvey } from './expectationsSurveySample';
import { clamp, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';

type View = 'weights' | 'cohorts';

const HEIGHT = 320;
const VIEWS: { value: View; label: string }[] = [
  { value: 'weights', label: 'Weights by lag' },
  { value: 'cohorts', label: 'Cohorts in one year' },
];
const pct = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(100 * v).toFixed(digits)}%`;
const lambdaText = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(3)}`;

/** The y range of a curve, padded and rounded to its ticks, always holding `floor` (0 for weights). */
function yAxis(values: number[], floor: number): { range: [number, number]; ticks: number[] } {
  const lo = Math.min(floor, ...values);
  const hi = Math.max(floor, ...values);
  const pad = 0.08 * (hi - lo || 1);
  const ticks = niceTicks(lo - (lo < floor ? pad : 0), hi + pad, 5);
  const step = ticks[1] - ticks[0];
  return { range: [Math.floor((lo - (lo < floor ? pad : 0)) / step) * step, Math.ceil((hi + pad) / step) * step], ticks };
}

/**
 * Picks the cohort under the pointer: one transparent layer over the data area maps the pointer's x to the nearest
 * birth year. It is one focusable slider for the keyboard (arrows: one year; Shift: ten; Home, End).
 */
function CohortPicker({ x, y, birth, onSelect, valueText }: {
  x: [number, number]; y: [number, number]; birth: number; onSelect: (birth: number) => void; valueText: string;
}) {
  const [focused, setFocused] = useState(false);
  const { viewTransform, userTransform } = useTransformContext();
  const toPx = (px: number, py: number) => vec.transform([px, py], vec.matrixMult(viewTransform, userTransform));
  const [left, top] = toPx(x[0], y[1]);
  const [right, bottom] = toPx(x[1], y[0]);
  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / Math.max(box.width, 1);
    onSelect(clamp(Math.round(x[0] + share * (x[1] - x[0])), x[0], x[1]));
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const step = event.shiftKey ? 10 : 1;
    const next = { ArrowLeft: birth - step, ArrowDown: birth - step, ArrowRight: birth + step, ArrowUp: birth + step, Home: x[0], End: x[1] }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(clamp(next, x[0], x[1]));
  };
  const [cx] = toPx(birth, 0);
  return (
    <g tabIndex={0} role="slider" aria-label="Birth year of the cohort" aria-valuemin={x[0]} aria-valuemax={x[1]} aria-valuenow={birth}
      aria-valuetext={valueText} onKeyDown={onKeyDown} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ outline: 'none' }}>
      {/* Mafs's stylesheet blanks fills, so set them inline. */}
      <rect x={left} y={top} width={Math.max(right - left, 1)} height={bottom - top} style={{ fill: 'transparent', touchAction: 'pan-y' }}
        onPointerMove={pick} onPointerDown={pick} />
      {focused && <rect x={cx - 6} y={top} width={12} height={bottom - top} style={{ fill: 'none', stroke: 'var(--ui-accent)', strokeWidth: 2 }} />}
    </g>
  );
}

/**
 * Chapter 54: Malmendier & Nagel's experience weights. "Weights by lag" draws ω(k) for lags 1 to age − 1 at the
 * chosen λ_MN, with equal weights (λ_MN = 0) dashed. "Cohorts in one year" draws the experienced real S&P return of
 * every cohort aged 20 to 80 in the chosen year, from shiller-monthly. All maths lives in
 * src/lib/finance/expectations.ts.
 */
export default function ExperienceWeights({ initialView = 'weights', initialYear = 1982, initialAge = 50 }: {
  initialView?: View; initialYear?: number; initialAge?: number;
}) {
  const { data, failed } = useExpectationsSurvey();
  const [view, setView] = useState<View>(initialView);
  const [lambda, setLambda] = useState(MN_LAMBDA);
  const [year, setYear] = useState(initialYear);
  const [age, setAge] = useState(initialAge);
  const birth = year - age;

  const weights = useMemo(() => experienceWeights(age, lambda), [age, lambda]);
  const equal = useMemo(() => experienceWeights(age, 0), [age]);
  const births = useMemo(() => Array.from({ length: AGES[1] - AGES[0] + 1 }, (_, j) => year - AGES[1] + j), [year]);
  const cohorts = useMemo(() => (data ? cohortExperience(data.returns, year, births, lambda) : null), [data, year, births, lambda]);
  const cohortsEqual = useMemo(() => (data ? cohortExperience(data.returns, year, births, 0) : null), [data, year, births]);
  const selected = births.indexOf(birth);

  const lags = weights.map((_, j) => j + 1);
  const weightAxis = yAxis([...weights, ...equal], 0);
  const returnAxis = cohorts && cohortsEqual ? yAxis([...cohorts, ...cohortsEqual], 0) : { range: [0, 0.1] as [number, number], ticks: [0, 0.05, 0.1] };
  const cohortX: [number, number] = [births[0], births.at(-1)!];

  let plot;
  if (view === 'weights') {
    plot = (
      <PlotFrame x={[0, age]} y={weightAxis.range} height={HEIGHT} xTicks={niceTicks(0, age, 6)} yTicks={weightAxis.ticks}
        formatY={(v) => pct(v, 1)} xLabel="lag k, years back" yLabel="weight ω(k)" marginLeft={48}>
        <Polyline points={lags.map((k, j) => [k, equal[j]])} color="var(--text-muted)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={lags.map((k, j) => [k, weights[j]])} color="var(--c-prob)" weight={2.5} fillOpacity={0} />
        <Point x={1} y={weights[0]} color="var(--c-prob)" />
      </PlotFrame>
    );
  } else if (cohorts && cohortsEqual) {
    plot = (
      <PlotFrame x={cohortX} y={returnAxis.range} height={HEIGHT} xTicks={niceTicks(cohortX[0], cohortX[1], 6)} yTicks={returnAxis.ticks}
        formatY={(v) => pct(v, 0)} xLabel="birth year" yLabel="experienced real return, a year" baseline={0} marginLeft={48}>
        <Line.Segment point1={[birth, returnAxis.range[0]]} point2={[birth, returnAxis.range[1]]} color="var(--axis)" weight={1} style="dashed" />
        <Polyline points={births.map((b, j) => [b, cohortsEqual[j]])} color="var(--text-muted)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={births.map((b, j) => [b, cohorts[j]])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
        <Point x={birth} y={cohorts[selected]} color="var(--c-return)" />
        <CohortPicker x={cohortX} y={returnAxis.range} birth={birth} onSelect={(b) => setAge(year - b)}
          valueText={`born ${birth}, ${pct(cohorts[selected])} a year`} />
      </PlotFrame>
    );
  } else {
    plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  }

  const experienced = cohorts?.[selected];
  const experiencedEqual = cohortsEqual?.[selected];
  const ariaLabel = view === 'weights'
    ? `Experience weights at age ${age} with lambda ${lambdaText(lambda)}: the latest year gets ${pct(weights[0])} and the year after birth ${pct(weights.at(-1)!, 3)}; equal weights would give each year ${pct(equal[0])}.`
    : cohorts
      ? `Experienced real S&P return in ${year} of cohorts born ${births[0]} to ${births.at(-1)}, with lambda ${lambdaText(lambda)}: from ${pct(Math.min(...cohorts))} to ${pct(Math.max(...cohorts))} a year. The cohort born ${birth} has ${pct(cohorts[selected])}.`
      : 'Experienced returns of cohorts. The data is loading.';

  return (
    <WidgetFrame
      title="Whose history counts?"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={VIEWS} />
          <Slider label="Shape $\lambda_{\text{MN}}$" value={lambda} min={-0.5} max={3} step={0.002} onChange={setLambda} format={lambdaText} />
          {view === 'weights' ? (
            <Slider label="Age" value={age} min={AGES[0]} max={AGES[1]} onChange={setAge} format={(v) => `${v} years`} />
          ) : (
            <Slider label="Year" value={year} min={data?.years[0] ?? 1960} max={data?.years[1] ?? 2023}
              onChange={(v) => setYear(v)} format={String} color="var(--c-return)" />
          )}
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: view === 'weights' ? 'var(--c-prob)' : 'var(--c-return)' }}>solid: {lambdaText(lambda)}</span> ·{' '}
            <span style={{ color: 'var(--text-muted)' }}>dashed: equal</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'$\\lambda_{\\text{MN}}$'}</RichText></dt>
            <dd>{lambdaText(lambda)}</dd>
            <dt>Cohort</dt>
            <dd>born {birth}</dd>
            <dt>Age in {year}</dt>
            <dd>{age}</dd>
            <dt>Experienced return</dt>
            <dd style={{ color: 'var(--c-return)' }}>{experienced === undefined ? '…' : `${pct(experienced)} a year`}</dd>
            <dt>With equal weights</dt>
            <dd>{experiencedEqual === undefined ? '…' : `${pct(experiencedEqual)} a year`}</dd>
            <dt>Weight on {year - 1}</dt>
            <dd>{pct(weights[0])}</dd>
          </dl>
        </>
      }
      caption={`Data: shiller-monthly (Shiller), annual real S&P total returns from January to January, ${data ? `${data.returns.years[0]} to ${data.returns.years.at(-1)}` : '1881 to 2022'}. The experienced return in a year weights the returns of the years since birth, the current year excluded, by $\\omega(k) \\propto (\\text{age} - k)^{\\lambda_{\\text{MN}}}$ (Malmendier & Nagel 2011, eq. 1). It opens at their estimate, $\\lambda_{\\text{MN}} = 1.466$.`}
    />
  );
}
