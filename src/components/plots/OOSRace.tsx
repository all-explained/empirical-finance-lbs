import { Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import type { GoyalWelchPredictorName } from '../../lib/finance/outOfSample';
import { Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks, percent } from './format';
import { Label, PlotFrame } from './PlotFrame';
import {
  bayesianRaces, DEFAULT_FIRST_YEAR, FIRST_YEAR_MAX, FIRST_YEAR_MIN, INVESTOR_GAMMA, PREDICTORS, race, useBayesianInvestors,
  useRuns, yearPosition, type Frequency, type InvestorSample,
} from './oosSample';

const HEIGHT = 320;
type OnOff = 'off' | 'on';
// The Segmented label is only an aria-label, so each option names what it does.
const SLOPE_OPTIONS = [{ value: 'off' as const, label: 'any slope' }, { value: 'on' as const, label: 'expected slope sign' }];
const FLOOR_OPTIONS = [{ value: 'off' as const, label: 'negative forecasts' }, { value: 'on' as const, label: 'floor at zero' }];

const signed = (v: number, digits: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;
const tickFormat = (ticks: number[]) => {
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  const digits = Math.max(0, -Math.floor(Math.log10(step)));
  return (v: number) => (v === 0 ? '0' : signed(v, digits));
};

/**
 * Default (Chapter 13): the running sum of squared-error gains over the historical mean, one line per Goyal–Welch
 * predictor. `preset="bayes"` (Chapter 51): the Bayesian investor of bayesPortfolio.ts as one more racer on the
 * dividend yield, against the plug-in investor, with the weights and CE yields of both.
 */
export default function OOSRace({ initialPredictor = 'dp', preset }: { initialPredictor?: GoyalWelchPredictorName; preset?: 'bayes' }) {
  return preset === 'bayes' ? <BayesianRace /> : <PredictorRace initialPredictor={initialPredictor} />;
}

/**
 * Chapter 13: the running sum of squared-error gains over the historical mean, one line per
 * Goyal–Welch predictor, from the chosen first forecast year. A line that rises means the
 * predictor beat the mean in that period. One predictor is highlighted; the others are muted.
 */
function PredictorRace({ initialPredictor }: { initialPredictor: GoyalWelchPredictorName }) {
  const [highlight, setHighlight] = useState<GoyalWelchPredictorName>(initialPredictor);
  const [frequency, setFrequency] = useState<Frequency>('annual');
  const [firstYear, setFirstYear] = useState(DEFAULT_FIRST_YEAR);
  const [slope, setSlope] = useState<OnOff>('off');
  const [floor, setFloor] = useState<OnOff>('off');
  const { runs, done, failed } = useRuns(frequency, { slope: slope === 'on', floor: floor === 'on' });

  const view = useMemo(() => {
    if (!runs) return null;
    const races = runs.map((run) => race(run, firstYear, frequency));
    const i = PREDICTORS.findIndex((p) => p.key === highlight);
    const [lo, hi] = extent([0, ...races.flatMap((r) => r.gain)]);
    const ahead = races.filter((r) => r.gain.at(-1)! > 0).length;
    return { races, chosen: races[i], predictor: PREDICTORS[i], lo, hi, ahead };
  }, [runs, firstYear, frequency, highlight]);

  const pad = view ? (view.hi - view.lo) * 0.08 : 0.01;
  const bottom = useTweened((view?.lo ?? -0.1) - pad);
  // Extra headroom keeps the axis title clear of the highest line.
  const top = useTweened((view?.hi ?? 0.1) + 3 * pad);
  const x0 = firstYear;
  const x1 = 2026;
  const yTicks = niceTicks(bottom, top, 5);
  const waiting = failed ? 'The data did not load.' : `Computing the real-time forecasts… ${done} of ${PREDICTORS.length} predictors`;

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 6)}
      yTicks={yTicks}
      formatY={tickFormat(yTicks)}
      xLabel="year"
      yLabel="cumulative squared-error gain over the mean"
      baseline={0}
      marginLeft={52}
    >
      {view.races.map((r, i) => PREDICTORS[i].key === highlight ? null : (
        <Polyline key={PREDICTORS[i].key} points={r.x.map((x, t) => [x, r.gain[t]])} color="var(--axis)" weight={1} fillOpacity={0} />
      ))}
      <Polyline points={view.chosen.x.map((x, t) => [x, view.chosen.gain[t]])} color="var(--c-signal)" weight={3} fillOpacity={0} />
      <Label x={view.chosen.x.at(-1)!} y={view.chosen.gain.at(-1)!} attach="w" attachDistance={6} size={13} color="var(--c-signal)">
        {view.predictor.key}
      </Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{waiting}</p>
  );

  const restrictions = [slope === 'on' && 'the slope sign restriction', floor === 'on' && 'the zero floor'].filter(Boolean);
  const cw = view?.chosen.clarkWest;
  return (
    <WidgetFrame
      title="Which predictors beat the historical mean in real time?"
      ariaLabel={
        view
          ? `Line chart of the cumulative squared-error gain over the historical mean for 12 predictors, ${frequency} forecasts from ${view.chosen.first.slice(0, 7)} to ${view.chosen.last.slice(0, 7)}, ${restrictions.length ? `with ${restrictions.join(' and ')}` : 'with no restrictions'}. A rising line means the predictor forecast better than the mean. The highlighted ${view.predictor.name} ends at ${signed(view.chosen.gain.at(-1)!, 3)}, an out-of-sample R squared of ${percent(view.chosen.r2, 2)}. ${view.ahead} of 12 predictors end above zero.`
          : 'Line chart of cumulative squared-error gains of 12 predictors over the historical mean. The forecasts are being computed.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Select label="Highlighted predictor" value={highlight} onChange={setHighlight}
            options={PREDICTORS.map((p) => ({ value: p.key, label: p.name }))} />
          <Segmented label="Data frequency" value={frequency} onChange={setFrequency} options={[
            { value: 'annual', label: 'annual' },
            { value: 'monthly', label: 'monthly' },
          ]} />
          <Slider label="First forecast year" value={firstYear} min={FIRST_YEAR_MIN} max={FIRST_YEAR_MAX} onChange={setFirstYear} />
          <Segmented label="Slope sign restriction" value={slope} onChange={setSlope} options={SLOPE_OPTIONS} />
          <Segmented label="Forecast floor at zero" value={floor} onChange={setFloor} options={FLOOR_OPTIONS} />
        </>
      }
      readout={
        view ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-signal)' }}>thick line: {view.predictor.name}</span> · thin lines: the other 11
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'$R^2_{OS}$'}</RichText></dt>
              <dd className={view.chosen.r2 > 0 ? 'good' : view.chosen.r2 < 0 ? 'bad' : undefined}>{percent(view.chosen.r2, 2)}</dd>
              <dt>Clark–West statistic</dt>
              <dd>{signed(cw!.statistic, 2)}</dd>
              <dt>Its one-sided p-value</dt>
              <dd>{cw!.pValue.toFixed(3)}</dd>
              <dt>Certainty-equivalent gain, per year</dt>
              <dd className={view.chosen.ceGain > 0 ? 'good' : view.chosen.ceGain < 0 ? 'bad' : undefined}>{percent(view.chosen.ceGain, 2)}</dd>
              <dt>Forecasts</dt>
              <dd>{view.chosen.x.length}</dd>
              <dt>Years forecast</dt>
              <dd>{view.chosen.first.slice(0, 4)}–{view.chosen.last.slice(0, 4)}</dd>
              <dt>Predictors ending above zero</dt>
              <dd>{view.ahead} of 12</dd>
            </dl>
          </>
        ) : (
          <p>{waiting}</p>
        )
      }
      caption="Data: goyal-welch-annual and goyal-welch-monthly (Goyal & Welch (2008), with Amit Goyal's update to 2025). Log excess return of the CRSP S&P 500 over the risk-free rate, 1926–2025. At each date the forecast regresses $\Ret{r^e_{s+1}}$ on $\Signal{x_s}$ with only the data known then, from 20 years after the predictor's data begin; the benchmark is the mean return to date. The slope restriction uses the mean when the slope has the wrong sign (signs are our choice, in the predictor list of the chapter); the floor replaces a negative forecast by zero. Certainty-equivalent gain: mean–variance investor with $\gamma = 3$, weight in [0, 1.5], variance from the same past returns, annualised. Point estimates: the Clark–West p-value uses the normal approximation."
    />
  );
}

type BayesianPlot = 'race' | 'weights';
const SAMPLE_OPTIONS: { value: InvestorSample; label: string }[] = [
  { value: 'jkp', label: '1930–2007' },
  { value: 'full', label: '1930–2025' },
];
const PLOT_OPTIONS: { value: BayesianPlot; label: string }[] = [
  { value: 'race', label: 'forecast race' },
  { value: 'weights', label: 'weights' },
];
/** A CE yield in % a year; −∞ if wealth ever reached zero. */
const ceYield = (v: number) => (Number.isFinite(v) ? `${signed(v, 2)}% a year` : '−∞');

/**
 * Chapter 51: JKP's CV investor (Bayesian, dividend yield), CV-OLS (plug-in) and CV-CM (Bayesian, no predictor),
 * each choosing a one-month weight every month from 1930 with γ = 4. One view races the two dp forecasts against
 * the CV-CM mean as Chapter 13 does; the other plots the weights. The readout gives CE yields and Sharpe ratios.
 */
function BayesianRace() {
  const [sample, setSample] = useState<InvestorSample>('jkp');
  const [shown, setShown] = useState<BayesianPlot>('race');
  const { run, investors, failed } = useBayesianInvestors(sample);
  const races = useMemo(() => (run ? bayesianRaces(run, sample) : null), [run, sample]);
  const x = useMemo(() => investors?.dates.map(yearPosition) ?? [], [investors]);
  const waiting = failed ? 'The data did not load.' : 'Computing the Bayesian investor month by month…';

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{waiting}</p>;
  if (investors && races) {
    const x1 = Math.ceil(x.at(-1)!);
    const xTicks = niceTicks(1930, x1, 6);
    if (shown === 'race') {
      const [lo, hi] = extent([0, ...races.bayesian.gain, ...races.plugIn.gain]);
      const pad = (hi - lo) * 0.08;
      const yTicks = niceTicks(lo - pad, hi + 3 * pad, 5);
      plot = (
        <PlotFrame x={[1930, x1]} y={[lo - pad, hi + 3 * pad]} height={HEIGHT} xTicks={xTicks} yTicks={yTicks}
          formatY={tickFormat(yTicks)} xLabel="year" yLabel="cumulative squared-error gain over the mean" baseline={0} marginLeft={52}>
          <Polyline points={races.bayesian.x.map((v, t) => [v, races.bayesian.gain[t]])} color="var(--c-signal)" weight={4} fillOpacity={0} />
          <Polyline points={races.plugIn.x.map((v, t) => [v, races.plugIn.gain[t]])} color="var(--c-model)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
        </PlotFrame>
      );
    } else {
      const [lo, hi] = extent([0, ...investors.bayesian.weights, ...investors.ols.weights, ...investors.constantMean.weights]);
      const pad = (hi - lo) * 0.08;
      const yTicks = niceTicks(lo - pad, hi + 3 * pad, 5);
      const line = (weights: number[]) => weights.map((w, t) => [x[t], w] as [number, number]);
      plot = (
        <PlotFrame x={[1930, x1]} y={[lo - pad, hi + 3 * pad]} height={HEIGHT} xTicks={xTicks} yTicks={yTicks}
          formatY={tickFormat(yTicks)} xLabel="year" yLabel="weight on stocks" baseline={0} marginLeft={52}>
          <Polyline points={line(investors.constantMean.weights)} color="var(--c-return)" weight={1.5} fillOpacity={0} />
          <Polyline points={line(investors.ols.weights)} color="var(--c-model)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
          <Polyline points={line(investors.bayesian.weights)} color="var(--c-signal)" weight={2.5} fillOpacity={0} />
        </PlotFrame>
      );
    }
  }

  const span = investors ? `${investors.dates[0].slice(0, 4)}–${investors.dates.at(-1)!.slice(0, 4)}` : '';
  const ariaLabel = !(investors && races)
    ? 'Real-time investors on the dividend yield. The forecasts are being computed.'
    : shown === 'race'
      ? `Line chart of the cumulative squared-error gain over the Bayesian mean without a predictor, monthly from ${span}. A thick line for the Bayesian forecast on the dividend yield and a dashed line for the plug-in OLS forecast lie on top of each other and end at ${signed(races.bayesian.gain.at(-1)!, 3)}, an out-of-sample R squared of ${percent(races.bayesian.r2, 2)}.`
      : `Line chart of the monthly weight on stocks, ${span}, for three investors with risk aversion ${INVESTOR_GAMMA}: the Bayesian investor on the dividend yield (thick line, from ${investors.bayesian.weights[0].toFixed(2)} in the first month), the plug-in investor (dashed, from ${investors.ols.weights[0].toFixed(2)}) and the Bayesian investor without a predictor (thin line, from ${investors.constantMean.weights[0].toFixed(2)}).`;

  return (
    <WidgetFrame
      title="A Bayesian investor in real time"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Plot" value={shown} onChange={setShown} options={PLOT_OPTIONS} />
          <Segmented label="Sample" value={sample} onChange={setSample} options={SAMPLE_OPTIONS} />
        </>
      }
      readout={
        investors && races ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-signal)', display: 'block' }}>— thick: Bayesian, dp</span>
              <span style={{ color: 'var(--c-model)', display: 'block' }}>– – dashed: plug-in, dp</span>
              {shown === 'weights' && <span style={{ color: 'var(--c-return)', display: 'block' }}>— thin: Bayesian, no predictor</span>}
            </p>
            <dl className="readout-grid">
              <dt>Months</dt>
              <dd>{investors.dates.length}, {span}</dd>
              <dt><RichText>{'$R^2_{OS}$, both dp forecasts'}</RichText></dt>
              <dd className={races.bayesian.r2 > 0 ? 'good' : races.bayesian.r2 < 0 ? 'bad' : undefined}>{percent(races.bayesian.r2, 2)}</dd>
              <dt><RichText>{'$\\mathit{CE}$, Bayesian dp'}</RichText></dt>
              <dd style={{ color: 'var(--c-signal)' }}>{ceYield(investors.bayesian.powerCeYield)}</dd>
              <dt><RichText>{'$\\mathit{CE}$, plug-in dp'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{ceYield(investors.ols.powerCeYield)}</dd>
              <dt><RichText>{'$\\mathit{CE}$, no predictor'}</RichText></dt>
              <dd style={{ color: 'var(--c-return)' }}>{ceYield(investors.constantMean.powerCeYield)}</dd>
              <dt>Sharpe, Bayesian dp</dt>
              <dd style={{ color: 'var(--c-signal)' }}>{investors.bayesian.sharpe.toFixed(3)} a month</dd>
              <dt>Sharpe, plug-in dp</dt>
              <dd style={{ color: 'var(--c-model)' }}>{investors.ols.sharpe.toFixed(3)} a month</dd>
              <dt>Sharpe, no predictor</dt>
              <dd style={{ color: 'var(--c-return)' }}>{investors.constantMean.sharpe.toFixed(3)} a month</dd>
            </dl>
          </>
        ) : (
          <p>{waiting}</p>
        )
      }
      caption={`Data: goyal-welch-monthly (Goyal & Welch (2008), with Amit Goyal's update to 2025). Monthly log excess return of the CRSP S&P 500 over the T-bill, and its log dividend–price ratio dp. Each month from 1930 the Bayesian investor updates a regression of the return on a constant and dp, with a prior trained on 1927–1929, and holds the weight that maximises expected power utility over one month under the predictive Student t, with $\\gamma = ${INVESTOR_GAMMA}$ and the weight capped at −2 and 3, as in Johannes, Korteweg & Polson (2014). The plug-in investor treats the same regression's OLS estimates as the truth; the investor without a predictor learns only the mean. The race scores both dp forecasts against that investor's mean, as Chapter 13 does. $\\mathit{CE}$: the riskless return, in % a year (monthly ×12), with the same realised power utility. Sharpe ratio: monthly, of the portfolio's excess returns.`}
    />
  );
}
