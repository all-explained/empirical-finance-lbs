import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import {
  slopeDistribution, slopesByMaturity, type SlopeDistribution,
} from '../../lib/finance/expectationsHypothesis';
import { horizonSlopes, impliedHorizonR2, impliedHorizonSlope } from '../../lib/finance/predictive';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { expectationsWorld, SPREAD_MATURITIES, SPREAD_OPTIONS, useExpectationsCurve } from './expectationsSample';
import { extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import { DEFAULT_SEED, usePredictiveSample, type Source } from './predictiveSample';

type Measure = 'slope' | 'r2';
const HEIGHT = 320;
const HORIZONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 9: the predictive regression of PredictiveRegression run at every
 * horizon from 1 to 10 years. Slopes come with ±2 Newey–West standard errors and
 * the AR(1)-implied curve b1 (1 − φ^k)/(1 − φ); R² comes with the AR(1)-implied curve of `impliedHorizonR2`,
 * from the one-year R² (estimated on data, true in the simulation).
 * Chapter 41 passes predictor="spread" for SpreadHorizonCurve, with maturity in place of the horizon.
 */
export default function HorizonCurve({ initialSource = 'data', predictor = 'dp' }: { initialSource?: Source; predictor?: 'dp' | 'spread' }) {
  return predictor === 'spread' ? <SpreadHorizonCurve /> : <ReturnHorizonCurve initialSource={initialSource} />;
}

function ReturnHorizonCurve({ initialSource }: { initialSource: Source }) {
  const [measure, setMeasure] = useState<Measure>('slope');
  const [source, setSource] = useState<Source>(initialSource);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const { sample, failed } = usePredictiveSample(source, seed);

  const rows = useMemo(() => {
    if (!sample) return null;
    const fits = horizonSlopes(sample.r, sample.dp, HORIZONS);
    const r2One = sample.r2One ?? fits[0].r2;
    return fits.map((row) => ({
      ...row,
      implied: impliedHorizonSlope(sample.b1, sample.phi, row.k),
      impliedR2: impliedHorizonR2(r2One, sample.phi, row.k),
    }));
  }, [sample]);

  const values = rows
    ? measure === 'slope'
      ? rows.flatMap((row) => [row.slope - 2 * row.standardError, row.slope + 2 * row.standardError, row.implied, 0])
      : [0, ...rows.flatMap((row) => [row.r2, row.impliedR2])]
    : [0, 1];
  const [lo, hi] = extent(values);
  const pad = (hi - lo) * 0.06;
  const bottom = useTweened(lo - pad);
  // Extra headroom keeps the axis title clear of the highest bar.
  const top = useTweened(hi + 3 * pad);
  const estimate = rows ? rows.map((row) => [row.k, measure === 'slope' ? row.slope : row.r2] as [number, number]) : [];
  const last = rows?.at(-1);
  const modelName = measure === 'slope'
    ? (source === 'data' ? 'AR(1)-implied slope' : 'true AR(1) slope')
    : (source === 'data' ? 'AR(1)-implied R²' : 'true AR(1) R²');

  const plot = rows && last ? (
    <PlotFrame
      x={[0.5, 10.5]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={HORIZONS}
      yTicks={niceTicks(bottom, top, 5)}
      formatY={(v) => (measure === 'slope' ? num(v, 1) : pct(v))}
      xLabel="horizon k (years)"
      yLabel={measure === 'slope' ? 'slope on dp' : 'R² (share of variance explained)'}
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
    >
      {measure === 'slope' && rows.map((row) => (
        <Line.Segment
          key={`ci${row.k}`}
          point1={[row.k, row.slope - 2 * row.standardError]}
          point2={[row.k, row.slope + 2 * row.standardError]}
          color="var(--c-data)" weight={1.5} opacity={0.5}
        />
      ))}
      <Polyline
        points={rows.map((row) => [row.k, measure === 'slope' ? row.implied : row.impliedR2])}
        color="var(--c-model)" weight={2.5} strokeStyle="dashed" fillOpacity={0}
      />
      <Polyline points={estimate} color="var(--c-data)" weight={2} fillOpacity={0} />
      {estimate.map(([k, v]) => <Point key={`p${k}`} x={k} y={v} color="var(--c-data)" />)}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const name = source === 'data' ? 'goyal-welch-annual data' : `simulation with seed ${seed}`;
  return (
    <WidgetFrame
      title="Slopes and R² grow with the horizon"
      ariaLabel={
        rows && last
          ? measure === 'slope'
            ? `Estimated slope on dp at horizons 1 to 10 years for the ${name}, with bars of two Newey–West standard errors. The slope goes from ${num(rows[0].slope)} at one year to ${num(last.slope)} at ten years. A dashed ${modelName} curve goes from ${num(rows[0].implied)} to ${num(last.implied)}.`
            : `R-squared of the predictive regression at horizons 1 to 10 years for the ${name}. It goes from ${pct(rows[0].r2, 1)} at one year to ${pct(last.r2, 1)} at ten years. A dashed ${modelName} curve goes from ${pct(rows[0].impliedR2, 1)} to ${pct(last.impliedR2, 1)}.`
          : 'Slope and R-squared against horizon. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Show" value={measure} onChange={setMeasure} options={[
            { value: 'slope', label: 'slope' },
            { value: 'r2', label: 'R²' },
          ]} />
          <Segmented label="Data" value={source} onChange={setSource} options={[
            { value: 'data', label: 'goyal-welch-annual' },
            { value: 'sim', label: 'simulated (seeded)' },
          ]} />
          <Button onClick={() => { setSource('sim'); setSeed((s) => s + 1); }}>Re-roll simulation</Button>
        </>
      }
      readout={
        rows && last && sample ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● solid line: OLS estimate{measure === 'slope' ? ' ±2 standard errors' : ''}</span>
            {' · '}<span style={{ color: 'var(--c-model)' }}>– – dashed line: {modelName}</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Persistence $\\phi$ of $\\Signal{dp}$'}</RichText></dt>
            <dd>{num(sample.phi, 3)} {source === 'data' ? '(estimated)' : '(true)'}</dd>
            <dt><RichText>{'Slope at 1 year, $b_1$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{num(rows[0].slope, 3)} (t = {num(rows[0].tStat)})</dd>
            <dt><RichText>{'Slope at 10 years, $b_{10}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{num(last.slope, 3)} (t = {num(last.tStat)})</dd>
            <dt>{source === 'data' ? 'AR(1)-implied at 10 years' : 'True slope at 10 years'}</dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(last.implied, 3)}</dd>
            <dt><RichText>{'$R^2$ at 1 and 10 years'}</RichText></dt>
            <dd>{pct(rows[0].r2, 1)} and {pct(last.r2, 1)}</dd>
            <dt>{source === 'data' ? 'AR(1)-implied R² at 10 years' : 'True R² at 10 years'}</dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(last.impliedR2, 1)}</dd>
            {source === 'sim' && (
              <>
                <dt>Seed</dt>
                <dd>{seed}</dd>
              </>
            )}
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={
        source === 'data'
          ? 'Data: goyal-welch-annual (Welch and Goyal (2008), with Amit Goyal\'s update), 1926–2025. Solid line and dots: OLS slope of the log excess return over the next $k$ years on $\\Signal{dp_t}$; bars span ±2 Newey–West standard errors with $k$ lags. Dashed line: $b_1(1-\\phi^k)/(1-\\phi)$ with the estimated one-year slope and $\\phi$; in the $R^2$ view, the $R^2$ that the AR(1) model with independent shocks implies from the one-year $R^2$, (9.7).'
          : 'Simulated (seeded): 100 years in which the AR(1) story is true, calibrated to goyal-welch-annual, 1926–2025. Dashed line: the true slope $b_1(1-\\phi^k)/(1-\\phi)$, or in the $R^2$ view the true $R^2$ of (9.7). Solid line and dots: what OLS estimates from this one draw; bars span ±2 Newey–West standard errors.'
      }
    />
  );
}

type SpreadName = 'yieldChange' | 'excessReturn';
const SPREAD_TEXT: Record<SpreadName, { yLabel: string; slope: string; tLabel: string; regression: string }> = {
  yieldChange: {
    yLabel: 'slope on spread ÷ (n − 1)',
    slope: '$b^{(n)}_{\\Delta y}$',
    tLabel: '$t$ against 1',
    regression: 'the yield-change regression, $y^{(n-1)}_{t+1} - y^{(n)}_t$ on $\\Signal{\\mathit{sp}^{(n)}_t}/(n - 1)$, slope 1 under the hypothesis',
  },
  excessReturn: {
    yLabel: 'slope of rx on the forward spread',
    slope: '$b^{(n)}_{\\mathit{rx}}$',
    tLabel: '$t$ against 0',
    regression: 'the forward-spread regression, $\\Ret{rx^{(n)}_{t+1}}$ on $f^{(n)}_t - y^{(1)}_t$, slope 0 under the hypothesis',
  },
};
const BAND_HALF_WIDTH = 0.35;

/**
 * Chapter 41: the slope of an expectations-hypothesis regression at every maturity from 2 to 20 years on
 * gsw-zero-coupon, with ±2 Hansen–Hodrick standard errors and the hypothesis line. The button repeats the regression
 * on seeded samples as long as the data from the fitted world where the hypothesis holds, and shows the middle 90%.
 */
function SpreadHorizonCurve() {
  const [regression, setRegression] = useState<SpreadName>('yieldChange');
  const [n, setN] = useState(10);
  const [band, setBand] = useState<{ n: number; regression: SpreadName; observed: number; dist: SlopeDistribution } | null>(null);
  const { data, failed } = useExpectationsCurve('data', DEFAULT_SEED, 'constant');
  const rows = useMemo(() => data && slopesByMaturity(data, regression, SPREAD_MATURITIES, SPREAD_OPTIONS), [data, regression]);
  const text = SPREAD_TEXT[regression];
  const hypothesis = regression === 'yieldChange' ? 1 : 0;
  const shown = band && band.regression === regression ? band : null;
  const quantile = (p: number) => shown?.dist.quantiles.find((q) => q.p === p)?.value ?? NaN;
  const [q05, q50, q95] = [quantile(0.05), quantile(0.5), quantile(0.95)];
  const row = rows?.find((r) => r.n === n);

  const draw = () => {
    if (!data || !row) return;
    const dist = slopeDistribution(DEFAULT_SEED, expectationsWorld(data, 'constant'), n, {
      months: data.dates.length, regression, observed: row.slope,
    });
    setBand({ n, regression, observed: row.slope, dist });
  };

  const values = rows
    ? [...rows.flatMap((r) => [r.slope - 2 * r.standardError, r.slope + 2 * r.standardError]), hypothesis, 0, ...(shown ? [q05, q95] : [])]
    : [-2, 2];
  const [lo, hi] = extent(values);
  const pad = (hi - lo) * 0.06;
  const bottom = useTweened(lo - pad);
  // Extra headroom keeps the axis title clear of the highest bar.
  const top = useTweened(hi + 3 * pad);
  const [xMin, xMax] = [SPREAD_MATURITIES[0] - 0.5, SPREAD_MATURITIES[SPREAD_MATURITIES.length - 1] + 0.5];
  const estimate = rows ? rows.map((r) => [r.n, r.slope] as [number, number]) : [];
  // The share of samples further from the hypothesis than the data, on the data's side of it.
  const below = shown ? shown.observed < hypothesis : true;
  const beyond = shown?.dist.shareAtOrBelow == null ? NaN : below ? shown.dist.shareAtOrBelow : 1 - shown.dist.shareAtOrBelow;

  const plot = rows ? (
    <PlotFrame
      x={[xMin, xMax]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={SPREAD_MATURITIES.filter((m) => m % 2 === 0)}
      yTicks={niceTicks(bottom, top, 5)}
      formatY={(v) => num(v, 1)}
      xLabel="maturity n (years)"
      yLabel={text.yLabel}
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
    >
      {shown && (
        <>
          <Polygon
            points={[[shown.n - BAND_HALF_WIDTH, q05], [shown.n + BAND_HALF_WIDTH, q05], [shown.n + BAND_HALF_WIDTH, q95], [shown.n - BAND_HALF_WIDTH, q95]]}
            color="var(--c-prob)" fillOpacity={0.25} weight={1}
          />
          <Line.Segment point1={[shown.n - BAND_HALF_WIDTH, q50]} point2={[shown.n + BAND_HALF_WIDTH, q50]} color="var(--c-prob)" weight={2} />
        </>
      )}
      <Line.Segment point1={[xMin, hypothesis]} point2={[xMax, hypothesis]} color="var(--text)" weight={2} opacity={0.7} style="dashed" />
      {rows.map((r) => (
        <Line.Segment
          key={`ci${r.n}`}
          point1={[r.n, r.slope - 2 * r.standardError]}
          point2={[r.n, r.slope + 2 * r.standardError]}
          color="var(--c-data)" weight={1.5} opacity={0.5}
        />
      ))}
      <Polyline points={estimate} color="var(--c-data)" weight={2} fillOpacity={0} />
      {estimate.map(([m, v]) => <Point key={`p${m}`} x={m} y={v} color="var(--c-data)" />)}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const first = rows?.[0];
  const last = rows?.at(-1);
  const samples = shown?.dist.slopes.length;
  return (
    <WidgetFrame
      title="The slope at every maturity"
      ariaLabel={
        rows && first && last
          ? `Slope of ${regression === 'yieldChange' ? 'the yield change on the spread' : 'the excess return on the forward spread'} at maturities 2 to 20 years on the gsw-zero-coupon data, with bars of two Hansen–Hodrick standard errors. It goes from ${num(first.slope)} at 2 years to ${num(last.slope)} at 20 years. A dashed line marks the hypothesis value ${hypothesis}.${shown ? ` A shaded band at ${shown.n} years holds 90% of ${samples} simulated slopes, from ${num(q05)} to ${num(q95)}.` : ''}`
          : 'Slope of the expectations-hypothesis regression against maturity. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Regression" value={regression} onChange={setRegression} options={[
            { value: 'yieldChange', label: 'yield change' },
            { value: 'excessReturn', label: 'excess return' },
          ]} />
          <Slider label="Maturity $n$ for the band" value={n} min={SPREAD_MATURITIES[0]} max={SPREAD_MATURITIES[SPREAD_MATURITIES.length - 1]} onChange={setN} format={(v) => `${v} years`} />
          <Button onClick={draw} disabled={!rows}>Draw samples under the hypothesis</Button>
        </>
      }
      readout={
        rows && row ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● slope ±2 s.e.</span> ·{' '}
            <span>– – hypothesis</span>
            {shown && <> · <span style={{ color: 'var(--c-prob)' }}>▮ band</span></>}
          </p>
          <dl className="readout-grid">
            <dt><RichText>{`${text.slope}, $n = ${n}$`}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{num(row.slope)} (s.e. {num(row.standardError)})</dd>
            <dt><RichText>{text.tLabel}</RichText></dt>
            <dd>{num(regression === 'yieldChange' ? row.tStatOne : row.tStat)}</dd>
            <dt>{shown ? `90% band, n = ${shown.n}` : '90% band'}</dt>
            <dd>{shown ? `${num(q05)} to ${num(q95)}` : 'press the button'}</dd>
            {shown && (
              <>
                <dt>Median sample</dt>
                <dd>{num(q50)}</dd>
                <dt>{below ? 'Samples ≤ data' : 'Samples > data'}</dt>
                <dd>{pct(beyond, 1)} of {samples}</dd>
              </>
            )}
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: gsw-zero-coupon (Gürkaynak, Sack and Wright (2007), Federal Reserve Board), months $t$ ${first ? `from ${first.dates[0].slice(0, 7)} to ${first.dates.at(-1)?.slice(0, 7)}` : 'of the sample'}. Dots: OLS slope of ${text.regression}, at each maturity; bars span ±2 Hansen–Hodrick standard errors with 11 lags. Band: the middle 90% of the slopes of seeded samples as long as the data, drawn from a world where the hypothesis holds and the 1-year yield is a monthly AR(1) fitted to the data; the line inside is their median.`}
    />
  );
}
