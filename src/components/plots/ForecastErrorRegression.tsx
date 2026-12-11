import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import type { SpfVariable } from '../../lib/data/spf';
import { diagnosticPresets } from '../../lib/finance/expectations';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { HORIZON, SIM, simulatedCg, useExpectationsSurvey, type CgFit, type Level } from './expectationsSurveySample';
import { count, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';

type Source = 'sim' | 'spf';

const HEIGHT = 330;
const SOURCES: { value: Source; label: string }[] = [
  { value: 'sim', label: 'Seeded forecasters' },
  { value: 'spf', label: 'SPF data' },
];
const RATES: { value: SpfVariable; label: string }[] = [
  { value: 'TBILL', label: '3-month rate' },
  { value: 'TBOND', label: '10-year rate' },
];
const LEVELS: { value: Level; label: string }[] = [
  { value: 'consensus', label: 'Consensus' },
  { value: 'individual', label: 'Individual' },
];
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/** Over- or under-reaction only when the slope differs from zero at 5%; otherwise the data cannot tell. */
function reading(fit: CgFit): string {
  if (!(fit.pValue < 0.05)) return 'not significant';
  return fit.slope < 0 ? 'over-reaction' : 'under-reaction';
}

/** A symmetric range around zero that holds every point, rounded to its ticks. */
function axis(values: number[]): { range: [number, number]; ticks: number[] } {
  const reach = Math.max(...values.map(Math.abs), 0.1) * 1.05;
  const ticks = niceTicks(-reach, reach, 5);
  const step = ticks[1] - ticks[0];
  const edge = Math.ceil(reach / step) * step;
  return { range: [-edge, edge], ticks: ticks.filter((t) => Math.abs(t) <= edge + 1e-9) };
}

/**
 * Chapter 54: the CG regression of forecast errors on forecast revisions, y_{t+h} − ŷ_{t+h|t} = a + b FR_{t,h} + e,
 * three quarters ahead. Seeded forecasters (diagnostic Kalman filters on private signals, with θ_DE and σ_ε/σ_u on
 * sliders) or the SPF's 3-month and 10-year rates; the consensus or the pooled individual forecasts. All maths lives
 * in src/lib/finance/expectations.ts, through expectationsSurveySample.ts.
 */
export default function ForecastErrorRegression({ initialSource = 'sim', initialLevel = 'consensus', initialRate = 'TBOND' }: {
  initialSource?: Source; initialLevel?: Level; initialRate?: SpfVariable;
}) {
  const { data, failed } = useExpectationsSurvey();
  const [source, setSource] = useState<Source>(initialSource);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [rate, setRate] = useState<SpfVariable>(initialRate);
  const [theta, setTheta] = useState(diagnosticPresets.TBOND.theta);
  const [noise, setNoise] = useState(Number((diagnosticPresets.TBOND.noiseSd / diagnosticPresets.TBOND.shockSd).toFixed(2)));
  const [seed, setSeed] = useState(SIM.seed);

  const sim = useMemo(() => (source === 'sim' ? simulatedCg(seed, theta, noise, level) : null), [source, seed, theta, noise, level]);
  const fit: CgFit | null = source === 'sim' ? sim : data ? data.spf[rate][level] : null;
  const xAxis = fit ? axis(fit.revisions) : axis([1]);
  const yAxis = fit ? axis(fit.errors) : axis([1]);
  const individual = level === 'individual';
  const slopeName = individual ? '$b^p$' : '$b$';
  const what = source === 'sim' ? `${SIM.forecasters} seeded forecasters` : `SPF forecasts of the ${RATES.find((r) => r.value === rate)!.label}`;

  const plot = fit ? (
    <PlotFrame x={xAxis.range} y={yAxis.range} height={HEIGHT} xTicks={xAxis.ticks} yTicks={yAxis.ticks}
      formatX={(v) => num(v, 1)} formatY={(v) => num(v, 1)} xLabel="revision FR, pp" yLabel="forecast error, pp" baseline={0} marginLeft={44}>
      <Line.Segment point1={[0, yAxis.range[0]]} point2={[0, yAxis.range[1]]} color="var(--axis)" weight={1} />
      {fit.revisions.map((x, i) => (
        <Point key={i} x={x} y={fit.errors[i]} color="var(--c-data)" svgCircleProps={{ r: individual ? 1.6 : 2.6, style: { opacity: individual ? 0.35 : 0.7 } }} />
      ))}
      <Line.Segment point1={[xAxis.range[0], fit.intercept + fit.slope * xAxis.range[0]]} point2={[xAxis.range[1], fit.intercept + fit.slope * xAxis.range[1]]}
        color="var(--c-model)" weight={2.5} />
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const verdict = fit ? reading(fit) : null;

  return (
    <WidgetFrame
      title="Do forecasters over-react?"
      ariaLabel={fit
        ? `Forecast errors three quarters ahead against forecast revisions for ${what}, ${level} level: ${count(fit.nobs)} points and a fitted line with slope ${num(fit.slope)} (standard error ${num(fit.standardError)}), at 5%: ${verdict}.`
        : 'Forecast errors against forecast revisions. The data is loading.'}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Forecasts" value={source} onChange={setSource} options={SOURCES} />
          {source === 'sim' ? (
            <>
              <Slider label="Diagnostic $\theta_{\text{DE}}$" value={theta} min={0} max={2} step={0.01} onChange={setTheta} format={(v) => v.toFixed(2)} />
              <Slider label="Signal noise $\sigma_\varepsilon/\sigma_u$" value={noise} min={0.25} max={4} step={0.01} onChange={setNoise} format={(v) => v.toFixed(2)} />
              <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
            </>
          ) : (
            <Segmented label="Rate" value={rate} onChange={setRate} options={RATES} />
          )}
          <Segmented label="Level" value={level} onChange={setLevel} options={LEVELS} />
        </>
      }
      readout={fit ? (
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● dots: forecasts</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>line: OLS fit</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{`Slope ${slopeName}`}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(fit.slope)}</dd>
            <dt>{individual ? 'Std. error, clustered' : 'Std. error, Newey–West'}</dt>
            <dd>{num(fit.standardError)}</dd>
            <dt>p-value</dt>
            <dd>{fit.pValue.toFixed(3)}</dd>
            <dt>{individual ? 'Forecaster-quarters' : 'Quarters'}</dt>
            <dd>{count(fit.nobs)}</dd>
            {sim && (
              <>
                <dt><RichText>{`Model ${slopeName}`}</RichText></dt>
                <dd>{num(sim.theory)}</dd>
                <dt>Seed</dt>
                <dd>{seed}</dd>
              </>
            )}
            <dt>Reading at 5%</dt>
            <dd>{verdict}</dd>
          </dl>
        </>
      ) : (
        <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
      )}
      caption={source === 'sim'
        ? `Simulated: ${SIM.forecasters} forecasters over ${SIM.quarters} quarters (seed ${seed}). The state is an AR(1) with the 10-year rate's persistence $\\phi = ${diagnosticPresets.TBOND.persistence}$ and shock $\\sigma_u = ${diagnosticPresets.TBOND.shockSd}$ pp a quarter; each forecaster runs a Kalman filter on a private noisy signal and moves $1 + \\theta_{\\text{DE}}$ times as far as it on news. Forecasts are ${HORIZON} quarters ahead. "Model" is the population slope of Bordalo et al. (2020), Proposition 2, for this panel.`
        : `Data: spf-rates-quarterly (Survey of Professional Forecasters, TBILL and TBOND) and fred-treasury-monthly (quarterly means of TB3MS and GS10). Survey quarters 1981:Q3 (3-month) or 1992:Q1 (10-year) to 2014:Q4, Bordalo et al.'s (2020) window; forecasts ${HORIZON} quarters ahead. The consensus averages the forecasters of each quarter.`}
    />
  );
}
