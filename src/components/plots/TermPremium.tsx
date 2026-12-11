import { Line, Point, Polyline } from 'mafs';
import { Fragment, useMemo, useState } from 'react';
import { simulateAffine } from '../../lib/finance/affine';
import { monthNumber } from '../../lib/finance/bonds';
import { arithmeticMean, sampleVariance } from '../../lib/finance/returns';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { ACM_SAMPLES, useAcmViews, type AcmView } from './acmSample';
import { axisRange, MODEL_ADJECTIVES, MODEL_KINDS, MODEL_NAMES, modelOf, type ModelKind } from './affineSample';
import { niceTicks, percent } from './format';
import { PlotFrame } from './PlotFrame';

const HEIGHT = 280;
const TITLE = 'A yield, its expected short rates and the term premium';
/** 50 years of months, the default sample length of style guide §5. */
const MONTHS = 600;
/** The 30 annual maturities, in months. */
const MATURITIES = Array.from({ length: 30 }, (_, i) => 12 * (i + 1));
const BASE_RANGE: [number, number] = [0, 0.06];

/**
 * Yields of a fitted model on real months, for a preset in place of the seeded path. Each row is one month and
 * holds the annual maturities 1, 2, … years, as many as the row is long; yields are decimal per year.
 */
export interface TermPremiumSeries {
  /** Name of the sample, on the control that picks among several series. */
  label: string;
  /** End-of-month dates, ISO, one per row. */
  dates: string[];
  /** Fitted yields. */
  yields: number[][];
  /** Risk-neutral yields of the same model. */
  riskNeutralYields: number[][];
  /** Term premia, fitted minus risk-neutral yields as `termPremium` returns them. */
  termPremia: number[][];
  /** Observed yields at the same maturities, for the yield pricing error, observed minus fitted. */
  observed: number[][];
  /** Caption: the model, the dataset ID and the sample period. */
  caption: string;
}

const pct = (v: number) => percent(v, 2).replace('+', '');
const bp = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v * 1e4).toFixed(1)} bp`;
const sd = (values: number[]) => Math.sqrt(sampleVariance(values));
const decimalYear = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 0.5) / 12;
const month = (date: string) => date.slice(0, 7);

/** The Adrian–Crump–Moench fit of one sample as a series for the widget. */
function acmSeries({ inputs, fit }: AcmView, label: string): TermPremiumSeries {
  const columns = fit.maturities.map((n) => inputs.yieldMonths.indexOf(n));
  const [first, last] = [fit.dates[0], fit.dates[fit.dates.length - 1]];
  const skipped = monthNumber(last) - monthNumber(first) + 1 - fit.dates.length;
  return {
    label,
    dates: fit.dates,
    yields: fit.fitted,
    riskNeutralYields: fit.riskNeutral,
    termPremia: fit.termPremium,
    observed: inputs.yields.map((row) => columns.map((j) => row[j])),
    caption: `Data: gsw-svensson-parameters (Federal Reserve; Gürkaynak, Sack and Wright, 2007), ${month(first)} to ${month(last)},`
      + ` ${fit.dates.length} months (the file skips ${skipped}; the lines join across them).`
      + ' Model: the five-factor Adrian–Crump–Moench (2013) estimate on this sample, from three rounds of OLS, with the recursions of Chapter 43.'
      + ' Observed yield: the GSW curve rebuilt from its Svensson parameters. Risk-neutral yield: the same model with both prices of risk set to zero.'
      + ' Term premium: the fitted minus the risk-neutral yield. Pricing error: the observed minus the fitted yield.',
  };
}

/**
 * Chapter 43: a seeded path of the n-year yield of a one- or two-factor Gaussian affine model, its risk-neutral yield
 * and the gap between them, the model term premium, with the mean and standard deviation of each line. Every number
 * comes from affine.ts.
 *
 * `series` (optional): an estimated model's yields on real months, one entry per sample, drawn in place of the seeded
 * path; with two or more entries a control picks the sample. The model and seed controls then give way to a month
 * slider, and the readout gives that month's values and the yield pricing error.
 * `preset="acm"` (Chapter 44) passes the Adrian–Crump–Moench fit on gsw-svensson-parameters through `series`, on the
 * paper's sample and on all months (acmSample.ts).
 */
export default function TermPremium({ series, preset }: { series?: readonly TermPremiumSeries[]; preset?: 'acm' }) {
  return preset === 'acm' ? <AcmTermPremium /> : <TermPremiumChart series={series} />;
}

function AcmTermPremium() {
  const { views, failed } = useAcmViews();
  const series = useMemo(() => views && ACM_SAMPLES.map(({ value, label }) => acmSeries(views[value], label)), [views]);
  if (!series) {
    const note = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame title={TITLE} ariaLabel={`The 10-year yield, its risk-neutral yield and the term premium of the estimated model. ${note}`}
        plotHeight={HEIGHT} plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{note}</p>} readout={<p>{note}</p>} />
    );
  }
  return <TermPremiumChart series={series} />;
}

function TermPremiumChart({ series }: { series?: readonly TermPremiumSeries[] }) {
  const [kind, setKind] = useState<ModelKind>('one');
  const [seed, setSeed] = useState(1);
  const [years, setYears] = useState(10);
  const [sample, setSample] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const active = series?.[sample];
  const maxYears = active ? active.yields[0].length : MATURITIES.length;
  const j = Math.min(years, maxYears) - 1;

  const simulation = useMemo(
    () => (active ? null : simulateAffine(seed, modelOf(kind), MONTHS, { maturities: MATURITIES })),
    [active, kind, seed],
  );
  const times = useMemo(
    () => (active ? active.dates.map(decimalYear) : Array.from({ length: MONTHS }, (_, t) => t / 12)),
    [active],
  );

  const source = active ?? simulation!;
  const yields = source.yields.map((row) => row[j]);
  const riskNeutral = source.riskNeutralYields.map((row) => row[j]);
  const premia = source.termPremia.map((row) => row[j]);
  const lines = [
    { name: `${j + 1}-year yield`, short: 'Yield', values: yields },
    { name: 'risk-neutral yield', short: 'Risk-neutral', values: riskNeutral },
    { name: 'term premium', short: 'Term premium', values: premia },
  ].map((line) => ({ ...line, mean: arithmeticMean(line.values), sd: sd(line.values) }));

  // The chosen month: kept across samples when both hold it, otherwise the last month.
  const last = times.length - 1;
  const t = active && date !== null && active.dates.includes(date) ? active.dates.indexOf(date) : last;
  const error = active ? active.observed[t][j] - yields[t] : 0;

  const fitted = axisRange([...yields, ...riskNeutral, ...premia], BASE_RANGE);
  const { ticks } = fitted;
  // Real yields start at their peak in the top-left corner, where the axis label sits: give the label a band of its
  // own, one tick step high.
  const range: [number, number] = active ? [fitted.range[0], fitted.range[1] + ticks[1] - ticks[0]] : fitted.range;
  const x0 = times[0];
  const x1 = times[last];
  const xTicks = active ? niceTicks(x0, x1, 5).filter((v) => v >= x0 && v <= x1) : [0, 10, 20, 30, 40, 50];
  const points = (values: number[]) => values.map((v, s): [number, number] => [times[s], v]);

  const plot = (
    <PlotFrame
      x={[x0, x1]}
      y={range}
      height={HEIGHT}
      xTicks={xTicks}
      yTicks={ticks}
      formatY={(v) => `${Math.round(v * 100)}%`}
      xLabel={active ? 'year' : 'years since the start'}
      yLabel="% a year"
      baseline={0}
      marginLeft={40}
    >
      {active && <Line.Segment point1={[times[t], range[0]]} point2={[times[t], range[1]]} color="var(--text-muted)" weight={1} opacity={0.6} style="dashed" />}
      <Polyline points={points(riskNeutral)} color="var(--c-rf)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={points(yields)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      <Polyline points={points(premia)} color="var(--text-muted)" weight={1.5} fillOpacity={0} />
      {active && (
        <>
          <Point x={times[t]} y={riskNeutral[t]} color="var(--c-rf)" svgCircleProps={{ r: 4 }} />
          <Point x={times[t]} y={yields[t]} color="var(--c-model)" svgCircleProps={{ r: 4 }} />
          <Point x={times[t]} y={premia[t]} color="var(--text-muted)" svgCircleProps={{ r: 4 }} />
        </>
      )}
    </PlotFrame>
  );

  const span = active
    ? `${month(active.dates[0])} to ${month(active.dates[last])}`
    : `${MONTHS / 12} simulated years, seed ${seed}`;
  const chosen = active
    ? ` In ${month(active.dates[t])} the fitted yield is ${pct(yields[t])}, the risk-neutral yield ${pct(riskNeutral[t])}, the term premium ${pct(premia[t])} and the pricing error ${bp(error)}.`
    : '';

  return (
    <WidgetFrame
      title={TITLE}
      ariaLabel={
        `${span}: the ${lines[0].name} (solid), its ${lines[1].name} (dashed) and the gap between them, the ${lines[2].name} (thin line).`
        + lines.map((line) => ` The ${line.name} has mean ${pct(line.mean)} and standard deviation ${pct(line.sd)}.`).join('')
        + chosen
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          {!active && (
            <Segmented label="Model" value={kind} onChange={setKind} options={MODEL_KINDS.map((k) => ({ value: k, label: MODEL_NAMES[k] }))} />
          )}
          {series && series.length > 1 && (
            <Segmented label="Sample" value={String(sample)} onChange={(v) => setSample(Number(v))}
              options={series.map((s, i) => ({ value: String(i), label: s.label }))} />
          )}
          <Slider label="Maturity" value={j + 1} min={1} max={maxYears} onChange={setYears} format={(v) => `${v} ${v === 1 ? 'year' : 'years'}`} />
          {active && <Slider label="Month" value={t} min={0} max={last} onChange={(s) => setDate(active.dates[s])} format={(s) => month(active.dates[s])} />}
          {!active && <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>}
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>— thick: <RichText>{`$y^{(${12 * (j + 1)})}_t$`}</RichText>, {j + 1}-year yield</span>
            <span style={{ color: 'var(--c-rf)', display: 'block' }}>– – dashed: risk-neutral yield</span>
            <span className="muted" style={{ display: 'block' }}>— thin: term premium, the gap</span>
          </p>
          {active ? (
            <dl className="readout-grid">
              <dt>Month</dt>
              <dd>{month(active.dates[t])}</dd>
              <dt>Fitted yield</dt>
              <dd style={{ color: 'var(--c-model)' }}>{pct(yields[t])}</dd>
              <dt>Risk-neutral</dt>
              <dd style={{ color: 'var(--c-rf)' }}>{pct(riskNeutral[t])}</dd>
              <dt>Term premium</dt>
              <dd>{pct(premia[t])}</dd>
              <dt>Pricing error</dt>
              <dd style={{ color: 'var(--c-error)' }}>{bp(error)}</dd>
            </dl>
          ) : (
            <dl className="readout-grid">
              <dt />
              <dd className="muted">mean · sd, % a year</dd>
              {lines.map((line) => (
                <Fragment key={line.short}>
                  <dt>{line.short}</dt>
                  <dd>{pct(line.mean)} · {pct(line.sd)}</dd>
                </Fragment>
              ))}
            </dl>
          )}
        </>
      }
      caption={
        active?.caption
        ?? `Model: the ${MODEL_ADJECTIVES[kind]} model of the widget above at its defaults, simulated month by month from the mean state with seed ${seed}.`
          + ' Risk-neutral yield: the same model with both prices of risk set to zero, the average expected short rate over the bond’s life less a small Jensen term.'
          + ' Term premium: the yield minus the risk-neutral yield. Means and standard deviations are over the months shown.'
      }
    />
  );
}
