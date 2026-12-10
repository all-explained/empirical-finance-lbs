import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import { populationSlope, yieldChangeRegression } from '../../lib/finance/expectationsHypothesis';
import { forwardSums, predictiveRegression, type PredictiveOptions } from '../../lib/finance/predictive';
import { arithmeticMean } from '../../lib/finance/returns';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { expectationsWorld, SPREAD_OPTIONS, useExpectationsCurve, type Premium } from './expectationsSample';
import { PlotFrame } from './PlotFrame';
import { useHabitPredictiveSample, type PredictiveView } from './habitSample';
import { DEFAULT_SEED, type Source } from './predictiveSample';

type Errors = NonNullable<PredictiveOptions['errors']>;
const HEIGHT = 340;
const ERROR_NAMES: Record<Errors, string> = {
  'newey-west': 'Newey–West',
  'hansen-hodrick': 'Hansen–Hodrick',
  classical: 'classical OLS',
};

const years = (k: number) => `${k} year${k === 1 ? '' : 's'}`;
const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 3) => (Number.isFinite(v) ? `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}` : 'not available');

/** Every predictor-specific string, so dp renders exactly as in chapter 9. The sim* strings replace their
 * data versions in the simulation when the simulated predictor is a different series. */
const TEXT: Record<PredictiveView, {
  title: string; name: string; when: string; xLabel: string; xDigits: number; years: string; data: string; sim: string;
  simName?: string; simXLabel?: string; simYears?: string; simOption?: string;
}> = {
  dp: {
    title: "Does today's dividend–price ratio forecast returns?",
    name: 'log dividend–price ratio',
    when: 'at the end of each year',
    xLabel: 'dp at the end of year t',
    xDigits: 1,
    years: 'dp years',
    data: 'Data: goyal-welch-annual (Welch and Goyal (2008), with Amit Goyal\'s update), 1926–2025. $\\Signal{dp_t}$ = log(D12) − log(Index) at the end of year $t$. Return = log(1 + CRSP_SPvw) − log(1 + Rfree), summed over years $t+1$ to $t+k$. Overlapping $k$-year windows; standard errors use $k$ lags.',
    sim: 'Simulated (seeded): 100 years of an AR(1) $\\Signal{dp_t}$ with the persistence, one-year slope and shock sizes estimated on goyal-welch-annual, 1926–2025, centred on the data\'s mean $\\Signal{dp}$. Return and $\\Signal{dp}$ shocks are independent. Re-roll for a new seed.',
  },
  cay: {
    title: "Does this year's cay forecast returns?",
    name: 'consumption–wealth–income ratio cay',
    when: 'of each year',
    xLabel: 'cay of year t',
    xDigits: 2,
    years: 'cay years',
    data: 'Data: goyal-welch-annual (Welch and Goyal (2008), with Amit Goyal\'s update), 1945–2025. $\\Signal{cay_t}$ = the source column cay, the annual series published by Lettau and Ludvigson, with weights estimated on their full sample. Return = log(1 + CRSP_SPvw) − log(1 + Rfree), summed over years $t+1$ to $t+k$. Overlapping $k$-year windows; standard errors use $k$ lags.',
    sim: 'Simulated (seeded): 81 years of an AR(1) $\\Signal{cay_t}$ with the persistence, one-year slope and shock sizes estimated on goyal-welch-annual, 1945–2025, centred on the data\'s mean $\\Signal{cay}$. Return and $\\Signal{cay}$ shocks are independent. Re-roll for a new seed.',
  },
  habit: {
    title: 'Does the price ratio forecast returns, in the data and in the habit model?',
    name: 'log price–dividend ratio',
    when: 'at the end of each year',
    xLabel: 'pd at the end of year t',
    xDigits: 1,
    years: 'pd years',
    data: 'Data: goyal-welch-annual (Welch and Goyal (2008), with Amit Goyal\'s update), 1926–2025. $\\Signal{pd_t}$ = log(Index) − log(D12) at the end of year $t$, the negative of chapter 9\'s $\\Signal{dp_t}$. Return = log(1 + CRSP_SPvw) − log(1 + Rfree), summed over years $t+1$ to $t+k$. Overlapping $k$-year windows; standard errors use $k$ lags.',
    sim: 'Simulated (seeded): 100 years of the Campbell–Cochrane (1999) model at its Table 1 parameters, run monthly and summed to years. $\\Signal{pc_t}$ = log of the consumption claim\'s price at the end of year $t$ over that year\'s consumption. Return = the claim\'s log excess return, summed over years $t+1$ to $t+k$. Overlapping $k$-year windows; standard errors use $k$ lags. Re-roll for a new seed.',
    simName: 'log price–consumption ratio of the habit model',
    simXLabel: 'pc at the end of year t',
    simYears: 'model years',
    simOption: 'habit model',
  },
};

/**
 * Chapter 9: the log dividend–price ratio at the end of a year against the log
 * excess return over the next k years, with the OLS line and its residuals.
 * Chapter 14 passes predictor="cay" for the published annual cay instead.
 * Real data (goyal-welch-annual) or a seeded simulation calibrated to it.
 * Chapter 37 passes predictor="habit": the data as pd = −dp, and the simulation is a seeded
 * century of the Campbell–Cochrane model, with its log price–consumption ratio as the predictor.
 * Chapter 41 passes predictor="spread" for the yield-change regression of SpreadRegression.
 */
export default function PredictiveRegression({ initialHorizon = 1, initialMaturity = 10, predictor = 'dp' }: {
  initialHorizon?: number; initialMaturity?: number; predictor?: PredictiveView | 'spread';
}) {
  return predictor === 'spread'
    ? <SpreadRegression initialMaturity={initialMaturity} />
    : <ReturnRegression initialHorizon={initialHorizon} predictor={predictor} />;
}

function ReturnRegression({ initialHorizon, predictor }: { initialHorizon: number; predictor: PredictiveView }) {
  const text = TEXT[predictor];
  const [k, setK] = useState(initialHorizon);
  const [source, setSource] = useState<Source>('data');
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [errors, setErrors] = useState<Errors>('newey-west');
  const sim = source === 'sim';
  const { sample, failed } = useHabitPredictiveSample(source, seed, predictor);

  const view = useMemo(() => {
    if (!sample) return null;
    const y = forwardSums(sample.r, k);
    const x = sample.dp.slice(0, y.length);
    const fit = predictiveRegression(sample.r, sample.dp, k, { errors });
    return { x, y, fit, first: sample.years[0], last: sample.years[y.length - 1] };
  }, [sample, k, errors]);

  const [xLo, xHi] = view ? extent(view.x) : [-4.5, -2.3];
  const [yLo, yHi] = view ? extent(view.y) : [-0.5, 0.5];
  const pad = (yHi - yLo) * 0.06;
  const bottom = useTweened(yLo - pad);
  // Extra headroom keeps the axis title clear of the highest dots.
  const top = useTweened(yHi + 3 * pad);
  const x0 = xLo - 0.05;
  const x1 = xHi + 0.05;
  const line = (x: number) => (view ? view.fit.intercept + view.fit.slope * x : 0);

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 5)}
      yTicks={niceTicks(bottom, top, 6)}
      formatX={(v) => num(v, text.xDigits)}
      formatY={(v) => pct(v)}
      xLabel={<tspan style={{ fill: 'var(--c-signal)' }}>{(sim && text.simXLabel) || text.xLabel}</tspan>}
      yLabel={`log excess return over the next ${years(k)}`}
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
      marginLeft={52}
    >
      {view.x.map((x, i) => (
        <Line.Segment key={`e${i}`} point1={[x, view.y[i]]} point2={[x, line(x)]} color="var(--c-error)" weight={1} opacity={0.45} />
      ))}
      {view.x.map((x, i) => (
        <Point key={`p${i}`} x={x} y={view.y[i]} color="var(--c-return)" opacity={0.85} svgCircleProps={{ r: 3.5 }} />
      ))}
      <Line.Segment point1={[x0, line(x0)]} point2={[x1, line(x1)]} color="var(--c-model)" weight={2.5} />
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const name = source === 'data' ? 'the goyal-welch-annual data' : `the simulation with seed ${seed}`;
  const predictorName = (sim && text.simName) || text.name;
  return (
    <WidgetFrame
      title={text.title}
      ariaLabel={
        view
          ? `Scatter of ${view.x.length} points from ${name}: the ${predictorName} ${text.when} from ${view.first} to ${view.last}, against the log excess return over the next ${years(k)}. The fitted line has slope ${num(view.fit.slope)}, ${ERROR_NAMES[errors]} t-statistic ${num(view.fit.tStat, 2)} and R-squared ${pct(view.fit.r2, 1)}. Thin vertical lines show the residuals.`
          : `Scatter of the ${predictorName} against future returns. The data is loading.`
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Horizon $k$" value={k} min={1} max={10} onChange={setK} format={years} />
          <Segmented label="Data" value={source} onChange={setSource} options={[
            { value: 'data', label: 'goyal-welch-annual' },
            { value: 'sim', label: text.simOption ?? 'simulated (seeded)' },
          ]} />
          <Button onClick={() => { setSource('sim'); setSeed((s) => s + 1); }}>Re-roll simulation</Button>
          <Select label="Standard errors" value={errors} onChange={setErrors} options={[
            { value: 'newey-west', label: 'Newey–West' },
            { value: 'hansen-hodrick', label: 'Hansen–Hodrick' },
            { value: 'classical', label: 'classical OLS (ignores overlap)' },
          ]} />
        </>
      }
      readout={
        view ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-return)' }}>● dots: returns</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>thick line: fitted line</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>thin lines: residuals</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Slope $b_k$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(view.fit.slope)}</dd>
            <dt>Standard error ({ERROR_NAMES[errors]})</dt>
            <dd>{num(view.fit.standardError)}</dd>
            <dt><RichText>{'$t$-statistic'}</RichText></dt>
            <dd>{num(view.fit.tStat, 2)}</dd>
            <dt><RichText>{'$R^2$'}</RichText></dt>
            <dd>{pct(view.fit.r2, 1)}</dd>
            <dt>Observations</dt>
            <dd>{view.fit.nobs}</dd>
            <dt>{(sim && text.simYears) || text.years}</dt>
            <dd>{view.first}–{view.last}</dd>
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
      caption={source === 'data' ? text.data : text.sim}
    />
  );
}

/** A value in percentage points, to `digits` decimals. */
const points = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}`;
/** Decimals that tell apart ticks `step` apart, in percentage points. */
const tickDigits = (step: number) => Math.max(0, -Math.floor(Math.log10(step * 100) + 1e-9));

/**
 * Chapter 41: the yield-change regression of the expectations hypothesis at one maturity n, the change of the bond's
 * yield over a year, y^(n-1)_{t+1} − y^(n)_t, against the change the hypothesis predicts, sp^(n)_t / (n − 1). The
 * data are gsw-zero-coupon; the simulation is a seeded path of the world fitted to it, where the hypothesis holds, or
 * holds but for a moving term premium. A dashed line of slope 1 through the means shows the hypothesis.
 */
function SpreadRegression({ initialMaturity }: { initialMaturity: number }) {
  const [n, setN] = useState(initialMaturity);
  const [source, setSource] = useState<Source>('data');
  const [premium, setPremium] = useState<Premium>('constant');
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const sim = source === 'sim';
  const { data, curve, failed } = useExpectationsCurve(source, seed, premium);

  const view = useMemo(() => {
    if (!data || !curve) return null;
    const fit = yieldChangeRegression(curve, n, SPREAD_OPTIONS);
    const x = fit.points.map((p) => p.x);
    const y = fit.points.map((p) => p.y);
    const implied = sim ? populationSlope(expectationsWorld(data, premium), n) : null;
    return { fit, x, y, xMean: arithmeticMean(x), yMean: arithmeticMean(y), implied };
  }, [data, curve, n, sim, premium]);

  const [xLo, xHi] = view ? extent(view.x) : [-0.002, 0.004];
  const [yLo, yHi] = view ? extent(view.y) : [-0.03, 0.03];
  const xPad = (xHi - xLo) * 0.04;
  const pad = (yHi - yLo) * 0.06;
  const x0 = useTweened(xLo - xPad);
  const x1 = useTweened(xHi + xPad);
  const bottom = useTweened(yLo - pad);
  // Extra headroom keeps the axis title clear of the highest dots.
  const top = useTweened(yHi + 3 * pad);
  const xTicks = niceTicks(x0, x1, 4);
  const yTicks = niceTicks(bottom, top, 6);
  const fitted = (x: number) => (view ? view.fit.intercept + view.fit.slope * x : 0);
  const hypothesis = (x: number) => (view ? view.yMean + (x - view.xMean) : 0);

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={xTicks}
      yTicks={yTicks}
      formatX={(v) => points(v, tickDigits(xTicks[1] - xTicks[0]))}
      formatY={(v) => points(v, tickDigits(yTicks[1] - yTicks[0]))}
      xLabel={<tspan style={{ fill: 'var(--c-signal)' }}>{`spread ÷ ${n - 1} at t, % points`}</tspan>}
      yLabel="yield change over the year, % points"
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
      marginLeft={52}
    >
      {view.x.map((x, i) => (
        <Point key={`p${i}`} x={x} y={view.y[i]} color="var(--c-data)" opacity={0.6} svgCircleProps={{ r: 2.5 }} />
      ))}
      <Line.Segment point1={[x0, hypothesis(x0)]} point2={[x1, hypothesis(x1)]} color="var(--text)" weight={2} opacity={0.7} style="dashed" />
      <Line.Segment point1={[x0, fitted(x0)]} point2={[x1, fitted(x1)]} color="var(--c-model)" weight={2.5} />
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const world = premium === 'moving' ? 'with a moving term premium' : 'where the hypothesis holds';
  const name = sim ? `the simulated world ${world}, seed ${seed}` : 'the gsw-zero-coupon data';
  const first = view?.fit.dates[0].slice(0, 7);
  const last = view?.fit.dates.at(-1)?.slice(0, 7);
  return (
    <WidgetFrame
      title="When the curve is steep, do long yields rise?"
      ariaLabel={
        view
          ? `Scatter of ${view.fit.nobs} months from ${name}: the spread of the ${years(n)} yield over the 1-year yield, divided by ${n - 1}, against the change in that bond's yield over the next year. The fitted line has slope ${num(view.fit.slope, 2)}, Hansen–Hodrick t-statistic against 1 of ${num(view.fit.tStatOne, 2)}. A dashed line of slope 1 shows the expectations hypothesis.`
          : 'Scatter of the yield spread against the next year\'s yield change. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Maturity $n$" value={n} min={2} max={20} onChange={setN} format={years} />
          <Segmented label="Data" value={source} onChange={setSource} options={[
            { value: 'data', label: 'gsw-zero-coupon' },
            { value: 'sim', label: 'simulated (seeded)' },
          ]} />
          <Segmented label="Term premium (simulation)" value={premium} onChange={(p) => { setPremium(p); setSource('sim'); }} options={[
            { value: 'constant', label: 'constant' },
            { value: 'moving', label: 'constant + moving' },
          ]} />
          <Button onClick={() => { setSource('sim'); setSeed((s) => s + 1); }}>Re-roll simulation</Button>
        </>
      }
      readout={
        view ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● months</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>solid: fit</span> ·{' '}
            <span>– – slope 1</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Slope $b_{\\Delta y}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(view.fit.slope, 2)}</dd>
            <dt>Hansen–Hodrick s.e.</dt>
            <dd>{num(view.fit.standardError, 2)} ({view.fit.lags} lags)</dd>
            <dt><RichText>{'$t$ against 1'}</RichText></dt>
            <dd>{num(view.fit.tStatOne, 2)}</dd>
            <dt><RichText>{'$R^2$'}</RichText></dt>
            <dd>{pct(view.fit.r2, 1)}</dd>
            {view.implied !== null && (
              <>
                <dt>True slope here</dt>
                <dd>{num(view.implied, 2)}</dd>
              </>
            )}
            <dt>Months</dt>
            <dd>{view.fit.nobs}</dd>
            {sim && (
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
        sim
          ? `Simulated (seeded): a path of a world fitted to gsw-zero-coupon, as many months long as the data. The 1-year yield is a monthly AR(1) estimated on the data, and each long yield is the average expected 1-year yield over its life plus a constant term premium${premium === 'moving' ? ' plus $(1 - 1/n)\\,\\mathit{tp}_t$, a moving premium with monthly persistence 0.95' : ''}. "True slope here" is the population slope of this world. Hansen–Hodrick standard errors with 11 lags. Re-roll for a new seed.`
          : `Data: gsw-zero-coupon (Gürkaynak, Sack and Wright (2007), Federal Reserve Board), end-of-month zero-coupon yields${first && last ? `, months $t$ from ${first} to ${last}` : ''}. Each dot is a month $t$: the spread $\\Signal{\\mathit{sp}^{(n)}_t} = y^{(n)}_t - y^{(1)}_t$ over $n - 1$ against $y^{(n-1)}_{t+1} - y^{(n)}_t$ twelve months later. The one-year changes overlap by eleven months, so the standard errors are Hansen–Hodrick with 11 lags.`
      }
    />
  );
}
