import { Polyline } from 'mafs';
import { Fragment, useMemo, useState } from 'react';
import { simulateAffine } from '../../lib/finance/affine';
import { arithmeticMean, sampleVariance } from '../../lib/finance/returns';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { axisRange, MODEL_ADJECTIVES, MODEL_KINDS, MODEL_NAMES, modelOf, type ModelKind } from './affineSample';
import { niceTicks, percent } from './format';
import { PlotFrame } from './PlotFrame';

const HEIGHT = 280;
/** 50 years of months, the default sample length of style guide §5. */
const MONTHS = 600;
/** The 30 annual maturities, in months. */
const MATURITIES = Array.from({ length: 30 }, (_, i) => 12 * (i + 1));
const BASE_RANGE: [number, number] = [0, 0.06];

/**
 * Yields of a fitted model on real months, for a preset in place of the seeded path. Each row is one month and
 * holds the 30 annual maturities 1 to 30 years, as `YieldCurve.y` does; yields are decimal per year.
 */
export interface TermPremiumSeries {
  /** End-of-month dates, ISO, one per row. */
  dates: string[];
  /** Fitted yields, months × 30. */
  yields: number[][];
  /** Risk-neutral yields of the same model, months × 30. */
  riskNeutralYields: number[][];
  /** Term premia, fitted minus risk-neutral yields as `termPremium` returns them, months × 30. */
  termPremia: number[][];
  /** Caption: the model, the dataset ID and the sample period. */
  caption: string;
}

const pct = (v: number) => percent(v, 2).replace('+', '');
const sd = (values: number[]) => Math.sqrt(sampleVariance(values));
const decimalYear = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 0.5) / 12;

/**
 * Chapter 43: a seeded path of the n-year yield of a one- or two-factor Gaussian affine model, its risk-neutral yield
 * and the gap between them, the model term premium, with the mean and standard deviation of each line. Every number
 * comes from affine.ts.
 *
 * `series` (optional): an estimated model's yields on real months, drawn in place of the seeded path. Chapter 44
 * passes the Adrian–Crump–Moench fit on gsw-zero-coupon here; the model and seed controls then disappear.
 */
export default function TermPremium({ series }: { series?: TermPremiumSeries }) {
  const [kind, setKind] = useState<ModelKind>('one');
  const [seed, setSeed] = useState(1);
  const [years, setYears] = useState(10);
  const j = years - 1;

  const simulation = useMemo(
    () => (series ? null : simulateAffine(seed, modelOf(kind), MONTHS, { maturities: MATURITIES })),
    [series, kind, seed],
  );
  const times = useMemo(
    () => (series ? series.dates.map(decimalYear) : Array.from({ length: MONTHS }, (_, t) => t / 12)),
    [series],
  );

  const source = series ?? simulation!;
  const yields = source.yields.map((row) => row[j]);
  const riskNeutral = source.riskNeutralYields.map((row) => row[j]);
  const premia = source.termPremia.map((row) => row[j]);
  const lines = [
    { name: `${years}-year yield`, short: 'Yield', values: yields },
    { name: 'risk-neutral yield', short: 'Risk-neutral', values: riskNeutral },
    { name: 'term premium', short: 'Term premium', values: premia },
  ].map((line) => ({ ...line, mean: arithmeticMean(line.values), sd: sd(line.values) }));

  const { range, ticks } = axisRange([...yields, ...riskNeutral, ...premia], BASE_RANGE);
  const x0 = times[0];
  const x1 = times[times.length - 1];
  const xTicks = series ? niceTicks(x0, x1, 5).filter((v) => v >= x0 && v <= x1) : [0, 10, 20, 30, 40, 50];
  const points = (values: number[]) => values.map((v, t): [number, number] => [times[t], v]);

  const plot = (
    <PlotFrame
      x={[x0, x1]}
      y={range}
      height={HEIGHT}
      xTicks={xTicks}
      yTicks={ticks}
      formatY={(v) => `${Math.round(v * 100)}%`}
      xLabel={series ? 'year' : 'years since the start'}
      yLabel="% a year"
      baseline={0}
      marginLeft={40}
    >
      <Polyline points={points(riskNeutral)} color="var(--c-rf)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={points(yields)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      <Polyline points={points(premia)} color="var(--text-muted)" weight={1.5} fillOpacity={0} />
    </PlotFrame>
  );

  const span = series
    ? `${series.dates[0].slice(0, 7)} to ${series.dates[series.dates.length - 1].slice(0, 7)}`
    : `${MONTHS / 12} simulated years, seed ${seed}`;

  return (
    <WidgetFrame
      title="A yield, its expected short rates and the term premium"
      ariaLabel={
        `${span}: the ${lines[0].name} (solid), its ${lines[1].name} (dashed) and the gap between them, the ${lines[2].name} (thin line).`
        + lines.map((line) => ` The ${line.name} has mean ${pct(line.mean)} and standard deviation ${pct(line.sd)}.`).join('')
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          {!series && (
            <Segmented label="Model" value={kind} onChange={setKind} options={MODEL_KINDS.map((k) => ({ value: k, label: MODEL_NAMES[k] }))} />
          )}
          <Slider label="Maturity" value={years} min={1} max={30} onChange={setYears} format={(v) => `${v} ${v === 1 ? 'year' : 'years'}`} />
          {!series && <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>}
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>— thick: <RichText>{`$y^{(${12 * years})}_t$`}</RichText>, {years}-year yield</span>
            <span style={{ color: 'var(--c-rf)', display: 'block' }}>– – dashed: risk-neutral yield</span>
            <span className="muted" style={{ display: 'block' }}>— thin: term premium, the gap</span>
          </p>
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
        </>
      }
      caption={
        series?.caption
        ?? `Model: the ${MODEL_ADJECTIVES[kind]} model of the widget above at its defaults, simulated month by month from the mean state with seed ${seed}.`
          + ' Risk-neutral yield: the same model with both prices of risk set to zero, the average expected short rate over the bond’s life less a small Jensen term.'
          + ' Term premium: the yield minus the risk-neutral yield. Means and standard deviations are over the months shown.'
      }
    />
  );
}
