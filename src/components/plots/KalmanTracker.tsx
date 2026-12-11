import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { invCdf } from '../../lib/math/normal';
import { annualiseMean } from '../../lib/stats/moments';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  AR1_PERSISTENCE, DEFAULT_SEED, DEFAULT_SNR, RANDOM_WALK_START_SD, SIM_MONTHS, TRUE_MEAN, TRUE_VOL, trackerView,
  WEIGHT_MONTHS, type HiddenMean,
} from './bayesSample';
import { clamp, extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';

type View = 'path' | 'weights';
const RETURN_HEIGHT = 140;
const MEAN_HEIGHT = 240;
const HEIGHT = RETURN_HEIGHT + MEAN_HEIGHT;
/** Monthly returns axis; the few returns beyond it are drawn at its edge. */
const RETURN_RANGE: [number, number] = [-0.15, 0.15];
const Z = invCdf(0.975);
const YEARS: [number, number] = [0, SIM_MONTHS / 12];

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;

/**
 * Chapter 50: a seeded hidden mean (random walk or AR(1)) seen through noisy monthly returns, the Kalman filter's
 * estimate with its 95% band, the gain month by month and in the steady state, and the exponential weights the
 * steady-state filter puts on past returns. σ is TRUE_VOL; the slider sets σ_u/σ.
 */
export default function KalmanTracker({ initialKind = 'random-walk', initialView = 'path' }: { initialKind?: HiddenMean; initialView?: View }) {
  const [kind, setKind] = useState<HiddenMean>(initialKind);
  const [view, setView] = useState<View>(initialView);
  const [snr, setSnr] = useState(DEFAULT_SNR);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [month, setMonth] = useState(SIM_MONTHS);

  const v = useMemo(() => trackerView(kind, snr, seed), [kind, snr, seed]);
  const t = month - 1;
  const step = v.steps[t];
  const years = (i: number) => (i + 1) / 12;
  const band = v.steps.map((s) => Z * Math.sqrt(s.posteriorVariance));
  const estimate = (i: number) => annualiseMean(v.steps[i].posteriorMean);
  const [lo, hi] = extent([
    ...v.means.map((m) => annualiseMean(m)),
    ...v.steps.map((s, i) => annualiseMean(s.posteriorMean - band[i])),
    ...v.steps.map((s, i) => annualiseMean(s.posteriorMean + band[i])),
  ]);
  const yTicks = niceTicks(lo, hi, 5);
  const yRange: [number, number] = [Math.min(lo, yTicks[0]), Math.max(hi, yTicks.at(-1)!)];
  const shown = v.steps.slice(0, month);
  const halfLifeText = `${v.halfLife.toFixed(0)} months`;
  const weightTop = Math.max(v.weights[0], 1e-6) * 1.25;
  const kindText = kind === 'ar1' ? `an AR(1) with persistence ${AR1_PERSISTENCE}` : 'a random walk';

  const pathPlot = (
    <>
      <PlotFrame
        x={YEARS}
        y={RETURN_RANGE}
        height={RETURN_HEIGHT}
        xTicks={niceTicks(YEARS[0], YEARS[1], 6)}
        yTicks={[-0.1, 0, 0.1]}
        formatY={(y) => pct(y, 0)}
        yLabel={<tspan style={{ fill: 'var(--c-data)' }}>return, % a month</tspan>}
        baseline={0}
      >
        {v.returns.slice(0, month).map((r, i) => (
          <Point key={i} x={years(i)} y={clamp(r, RETURN_RANGE[0], RETURN_RANGE[1])} color="var(--c-data)" opacity={0.45} svgCircleProps={{ r: 1.6 }} />
        ))}
      </PlotFrame>
      <PlotFrame
        x={YEARS}
        y={yRange}
        height={MEAN_HEIGHT}
        xTicks={niceTicks(YEARS[0], YEARS[1], 6)}
        yTicks={yTicks}
        formatY={(y) => pct(y, 0)}
        xLabel="years"
        yLabel="mean, % a year"
        baseline={0}
      >
        <Polygon
          points={[
            ...shown.map((_, i) => [years(i), estimate(i) + annualiseMean(band[i])] as [number, number]),
            ...shown.map((_, i) => [years(i), estimate(i) - annualiseMean(band[i])] as [number, number]).reverse(),
          ]}
          color="var(--c-model)"
          fillOpacity={0.18}
          strokeOpacity={0}
        />
        <Polyline points={v.means.slice(0, month).map((m, i) => [years(i), annualiseMean(m)])} color="var(--text)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={shown.map((_, i) => [years(i), estimate(i)])} color="var(--c-model)" weight={2.5} fillOpacity={0} />
        <Line.Segment point1={[years(t), yRange[0]]} point2={[years(t), yRange[1]]} color="var(--text-muted)" weight={1} opacity={0.5} />
      </PlotFrame>
    </>
  );

  const weightsPlot = (
    <PlotFrame
      x={[0, WEIGHT_MONTHS]}
      y={[0, weightTop]}
      height={HEIGHT}
      xTicks={niceTicks(0, WEIGHT_MONTHS, 6)}
      yTicks={niceTicks(0, weightTop, 4)}
      formatY={(y) => pct(y, 2)}
      xLabel="months back, j"
      yLabel={<tspan style={{ fill: 'var(--c-model)' }}>weight on the return j months back</tspan>}
      marginLeft={56}
    >
      <Polygon points={[[0, 0], ...v.weights.map((w, j) => [j, w] as [number, number]), [WEIGHT_MONTHS - 1, 0]]} color="var(--c-model)" fillOpacity={0.25} strokeOpacity={0} />
      <Polyline points={v.weights.map((w, j) => [j, w])} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      <Line.Segment point1={[v.halfLife, 0]} point2={[v.halfLife, weightTop]} color="var(--text-muted)" weight={1} style="dashed" />
    </PlotFrame>
  );

  const weightsSum = v.weights.reduce((sum, w) => sum + w, 0);

  return (
    <WidgetFrame
      title="Tracking a mean that moves"
      ariaLabel={view === 'path'
        ? `Top: ${month} months of simulated returns, in percent a month. Bottom: the hidden mean, ${kindText}, dashed, and the Kalman filter's estimate with its 95% band, in percent a year. In month ${month} the hidden mean is ${pct(annualiseMean(v.means[t]))} and the estimate ${pct(estimate(t))}, plus or minus ${pct(annualiseMean(band[t]))}. The gain this month is ${step.gain.toFixed(4)}; the steady-state gain is ${v.gain.toFixed(4)}.`
        : `The weights of the steady-state filter on the returns of the last ${WEIGHT_MONTHS} months, starting at ${pct(v.weights[0], 2)} on this month's return and halving every ${halfLifeText}. Together they sum to ${pct(weightsSum, 0)}.`}
      plotHeight={HEIGHT}
      plot={view === 'path' ? pathPlot : weightsPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'path', label: 'Path' },
            { value: 'weights', label: 'Weights on past returns' },
          ]} />
          <Segmented label="Hidden mean" value={kind} onChange={setKind} options={[
            { value: 'random-walk', label: 'Random walk' },
            { value: 'ar1', label: `AR(1), φ = ${AR1_PERSISTENCE}` },
          ]} />
          <Slider label="Signal-to-noise $\sigma_u/\sigma$" value={snr} min={0.002} max={0.1} step={0.002} onChange={setSnr} format={(x) => x.toFixed(3)} color="var(--c-model)" />
          <Slider label="Month $t$" value={month} min={1} max={SIM_MONTHS} onChange={setMonth} format={(m) => `${m} of ${SIM_MONTHS}`} />
          <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
        </>
      }
      readout={
        <>
          {view === 'path' && (
            <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
              <span style={{ color: 'var(--c-data)' }}>● dots: returns</span>
              <span>– – dashed: hidden mean</span>
              <span style={{ color: 'var(--c-model)' }}>line, band: estimate</span>
            </p>
          )}
          <dl className="readout-grid">
            <dt>Month</dt>
            <dd>{month} of {SIM_MONTHS}</dd>
            <dt><RichText>{'Gain this month $\\mathcal{K}_t$'}</RichText></dt>
            <dd>{step.gain.toFixed(4)}</dd>
            <dt><RichText>{'Steady-state gain $\\mathcal{K}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{v.gain.toFixed(4)}</dd>
            <dt>Half-life of the weights</dt>
            <dd>{halfLifeText}</dd>
            <dt><RichText>{'Estimate $\\hat\\mu_{t\\mid t}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(estimate(t))} a year</dd>
            <dt>95% band, ±</dt>
            <dd>{pct(annualiseMean(band[t]))} a year</dd>
            <dt><RichText>{'Hidden mean $\\mu_t$'}</RichText></dt>
            <dd>{pct(annualiseMean(v.means[t]))} a year</dd>
            <dt>Seed</dt>
            <dd>{seed}</dd>
          </dl>
        </>
      }
      caption={`Simulated (seeded): the hidden monthly mean is ${kindText}${kind === 'ar1' ? ` around ${pct(TRUE_MEAN)} a month` : `, starting from a belief of ${pct(TRUE_MEAN)} ± ${pct(RANDOM_WALK_START_SD)} a month`}, with shocks of standard deviation $\\sigma_u$; returns add noise with $\\sigma = ${(TRUE_VOL * 100).toFixed(1)}\\%$ a month. The filter knows both. Means and bands are annualised: 12 × the monthly value. Weights view: $\\mathcal{K}((1 - \\mathcal{K})\\phi)^j$ for the last ${WEIGHT_MONTHS} months; the dashed line marks the half-life.`}
    />
  );
}
