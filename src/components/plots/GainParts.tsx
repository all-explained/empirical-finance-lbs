import { Line, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import type { GoyalWelchPredictorName } from '../../lib/finance/outOfSample';
import { Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { DEFAULT_FIRST_YEAR, FIRST_YEAR_MAX, FIRST_YEAR_MIN, PREDICTORS, raceParts, useAnnualPredictors } from './oosSample';

const HEIGHT = 320;
type View = 'errors' | 'parts' | 'cw' | 'weights';
const VIEWS: { value: View; label: string }[] = [
  { value: 'errors', label: 'squared errors' },
  { value: 'parts', label: 'reward and penalty' },
  { value: 'cw', label: 'Clark–West' },
  { value: 'weights', label: 'weights' },
];
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const running = (values: number[]) => {
  let sum = 0;
  return values.map((v) => (sum += v));
};

/**
 * Chapter 13: one predictor's annual race, without rules, taken apart.
 * "errors": the running sums of the mean's and the model's squared errors, (13.3) and (13.4); their gap is CSED.
 * "parts": each year's gain as a reward bar 2ê0(r̂ − r̄) and a penalty bar −(r̂ − r̄)², (13.5), their running sums,
 * and the penalty that noise alone would cost, σ̂²_t lev_t of (13.6).
 * "cw": the Clark–West terms cw_t, their mean and its one-sided 5% bar, (13.8) and (13.9).
 * "weights": the mean–variance weights of the model's and the mean's investors, (13.11) and (13.12).
 */
export default function GainParts({ initialView = 'errors' }: { initialView?: View }) {
  const { data, failed } = useAnnualPredictors();
  const [view, setView] = useState<View>(initialView);
  const [key, setKey] = useState<GoyalWelchPredictorName>('dp');
  const [firstYear, setFirstYear] = useState(DEFAULT_FIRST_YEAR);
  const p = useMemo(() => (data ? raceParts(data, key, firstYear) : null), [data, key, firstYear]);

  const lines = useMemo(() => {
    if (!p) return null;
    const sq = (v: number[]) => v.map((e) => e * e);
    return {
      sseMean: running(sq(p.meanError)),
      sseModel: running(sq(p.modelError)),
      reward: running(p.reward),
      penalty: running(p.penalty.map((v) => -v)),
      gain: running(p.gain),
      nullPenalty: running(p.nullPenalty.map((v) => -v)),
    };
  }, [p]);

  const n = p ? p.x.length : 1;
  const cwMean = p ? p.reward.reduce((a, b) => a + b, 0) / n : 0;
  const cwSe = p && p.clarkWest.statistic !== 0 ? cwMean / p.clarkWest.statistic : 0;
  let lo = 0;
  let hi = 1;
  if (p && lines) {
    const all = view === 'errors' ? [0, ...lines.sseMean, ...lines.sseModel]
      : view === 'parts' ? [0, ...p.reward, ...p.penalty.map((v) => -v), ...lines.reward, ...lines.penalty, ...lines.nullPenalty]
        : view === 'cw' ? [0, ...p.reward, cwMean + 1.645 * cwSe]
          : [0, 1.5, ...p.model.weights, ...p.mean.weights];
    [lo, hi] = extent(all);
  }
  const pad = (hi - lo) * 0.08 || 0.01;
  const bottom = useTweened(lo - pad);
  const top = useTweened(hi + 3 * pad);
  const title = 'Taking one race apart, year by year';

  if (!p || !lines) {
    const waiting = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame title={title} ariaLabel="One predictor's race against the historical mean, taken apart year by year. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{waiting}</p>} readout={<p>{waiting}</p>} />
    );
  }

  const x0 = firstYear - 0.6;
  const x1 = 2025.6;
  const yTicks = niceTicks(bottom, top, 5);
  const digits = Math.max(0, -Math.floor(Math.log10((yTicks[1] - yTicks[0]) || 1)));
  const bar = (x: number, h: number, color: string, key: string, width = 0.36) => (
    <Polygon key={key} points={[[x - width, 0], [x + width, 0], [x + width, h], [x - width, h]]} color={color} weight={0} fillOpacity={0.5} />
  );
  const curve = (values: number[], color: string, weight: number, dashed = false) => (
    <Polyline points={p.x.map((x, i) => [x, values[i]])} color={color} weight={weight} fillOpacity={0} strokeStyle={dashed ? 'dashed' : 'solid'} />
  );
  const yLabel = view === 'errors' ? 'running sum of squared errors'
    : view === 'parts' ? 'gain of the year, and running sums'
      : view === 'cw' ? 'Clark–West term of the year' : 'weight on stocks';

  const plot = (
    <PlotFrame x={[x0, x1]} y={[bottom, top]} height={HEIGHT} xTicks={niceTicks(firstYear, 2025, 6)} yTicks={yTicks}
      formatY={(v) => (v === 0 ? '0' : num(v, digits))} xLabel="year forecast" yLabel={yLabel} baseline={0} marginLeft={52}>
      {view === 'errors' && (
        <>
          {curve(lines.sseMean, 'var(--c-data)', 2.5, true)}
          {curve(lines.sseModel, 'var(--c-model)', 2.5)}
          <Line.Segment point1={[2025.3, lines.sseMean.at(-1)!]} point2={[2025.3, lines.sseModel.at(-1)!]} color="var(--c-error)" weight={4} />
        </>
      )}
      {view === 'parts' && (
        <>
          {p.x.map((x, i) => bar(x, p.reward[i], 'var(--c-signal)', `r${i}`))}
          {p.x.map((x, i) => bar(x, -p.penalty[i], 'var(--c-error)', `p${i}`))}
          {curve(lines.reward, 'var(--c-signal)', 2)}
          {curve(lines.penalty, 'var(--c-error)', 2)}
          {curve(lines.nullPenalty, 'var(--c-error)', 1.5, true)}
          {curve(lines.gain, 'var(--text)', 3)}
        </>
      )}
      {view === 'cw' && (
        <>
          {p.x.map((x, i) => bar(x, p.reward[i], 'var(--c-signal)', `c${i}`))}
          <Line.Segment point1={[x0, cwMean]} point2={[x1, cwMean]} color="var(--text)" weight={2} />
          <Line.Segment point1={[x0, 1.645 * cwSe]} point2={[x1, 1.645 * cwSe]} color="var(--text-muted)" weight={1.5} style="dashed" />
          <Label x={x1} y={1.645 * cwSe} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">mean needed at 5%</Label>
          <Label x={x0} y={cwMean} attach={cwMean >= 0 ? 'se' : 'ne'} attachDistance={6} size={12}>mean</Label>
        </>
      )}
      {view === 'weights' && (
        <>
          <Line.Segment point1={[x0, 1.5]} point2={[x1, 1.5]} color="var(--text-muted)" weight={1} style="dashed" />
          {curve(p.mean.weights, 'var(--c-data)', 2.5, true)}
          {curve(p.model.weights, 'var(--c-model)', 2.5)}
          <Label x={x1} y={1.5} attach="sw" attachDistance={4} size={12} color="var(--text-muted)">cap 1.5</Label>
        </>
      )}
    </PlotFrame>
  );

  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const span = `${p.first.slice(0, 4)}–${p.last.slice(0, 4)}`;
  const aria = view === 'errors'
    ? `Two rising lines over ${n} annual forecasts of ${key}, ${span}: the running sum of the historical mean's squared errors (dashed), ending at ${num(p.sseMean)}, and of the model's (solid), ending at ${num(p.sseModel)}. Their gap at the end, ${num(p.sseMean - p.sseModel)}, is the cumulative squared-error difference; one minus their ratio is the out-of-sample R squared, ${pct(p.r2, 2)}.`
    : view === 'parts'
      ? `Bars for each of ${n} years of ${key}, ${span}: a reward bar above or below zero, two times the mean's error times the gap between the forecasts, summing to ${num(sum(p.reward))}, and a penalty bar below zero, the squared gap, summing to −${num(sum(p.penalty))}. A thick line is the running gain, reward minus penalty, ending at ${num(sum(p.gain))}. A dashed line is the penalty that noise alone would cost, ending at −${num(sum(p.nullPenalty))}.`
      : view === 'cw'
        ? `Bars of the Clark–West term of each of ${n} years of ${key}, ${span}. Their mean is ${num(cwMean, 4)}; a dashed line at ${num(1.645 * cwSe, 4)} is the mean the one-sided 5% test would need. The statistic is ${num(p.clarkWest.statistic, 2)}, p-value ${p.clarkWest.pValue.toFixed(3)}.`
        : `Two lines over ${n} years of ${key}, ${span}: the stock weight of a mean–variance investor with gamma 3 who uses the model's forecast (solid) and one who uses the historical mean (dashed), each between 0 and the cap of 1.5. The model's investor holds no stocks in ${p.model.weights.filter((w) => w === 0).length} years. Realised utility ${pct(p.model.utility, 2)} against ${pct(p.mean.utility, 2)}, a certainty-equivalent gain of ${pct(p.ceGain, 2)} a year.`;

  const readout = view === 'errors' ? (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>
        <span style={{ color: 'var(--c-data)' }}>– – mean's</span> · <span style={{ color: 'var(--c-model)' }}>— model's</span> ·{' '}
        <span style={{ color: 'var(--c-error)' }}>▮ gap at the end</span>
      </p>
      <dl className="readout-grid">
        <dt><RichText>{'$\\mathit{SSE}_{\\bar r}$, the mean'}</RichText></dt>
        <dd>{num(p.sseMean, 4)}</dd>
        <dt><RichText>{'$\\mathit{SSE}_{\\hat r}$, the model'}</RichText></dt>
        <dd>{num(p.sseModel, 4)}</dd>
        <dt><RichText>{'$\\mathit{CSED}$ at the end'}</RichText></dt>
        <dd>{num(p.sseMean - p.sseModel, 4)}</dd>
        <dt><RichText>{'$R^2_{OS}$'}</RichText></dt>
        <dd className={p.r2 > 0 ? 'good' : p.r2 < 0 ? 'bad' : undefined}>{pct(p.r2, 2)}</dd>
      </dl>
    </>
  ) : view === 'parts' ? (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>
        <span style={{ color: 'var(--c-signal)' }}>■ reward</span> · <span style={{ color: 'var(--c-error)' }}>■ penalty, – – noise alone</span> · <span>— gain</span>
      </p>
      <dl className="readout-grid">
        <dt>Sum of the rewards</dt>
        <dd>{num(sum(p.reward), 4)}</dd>
        <dt>Sum of the penalties</dt>
        <dd>{num(sum(p.penalty), 4)}</dd>
        <dt>Gain, reward − penalty</dt>
        <dd className={sum(p.gain) > 0 ? 'good' : 'bad'}>{num(sum(p.gain), 4)}</dd>
        <dt><RichText>{'Noise alone, $\\sum_t \\hat\\sigma^2_t\\,\\mathit{lev}_t$'}</RichText></dt>
        <dd>{num(sum(p.nullPenalty), 4)}</dd>
        <dt><RichText>{'$R^2_{OS}$ · no-predictability value (13.7)'}</RichText></dt>
        <dd>{pct(p.r2, 2)} · {pct(p.nullR2, 2)}</dd>
      </dl>
    </>
  ) : view === 'cw' ? (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>
        <span style={{ color: 'var(--c-signal)' }}>■ <RichText>{'$\\mathit{cw}_t$'}</RichText></span> · <span>— mean</span> · <span style={{ color: 'var(--text-muted)' }}>– – 1.645 standard errors</span>
      </p>
      <dl className="readout-grid">
        <dt><RichText>{'Mean $\\overline{\\mathit{cw}}$'}</RichText></dt>
        <dd>{num(cwMean, 5)}</dd>
        <dt><RichText>{'Its standard error $s_{\\mathit{cw}}/\\sqrt{T_{OS}}$'}</RichText></dt>
        <dd>{num(cwSe, 5)}</dd>
        <dt><RichText>{'$\\mathit{CW}$ · one-sided p-value'}</RichText></dt>
        <dd>{num(p.clarkWest.statistic, 2)} · {p.clarkWest.pValue.toFixed(3)}</dd>
        <dt><RichText>{'$R^2_{OS}$'}</RichText></dt>
        <dd className={p.r2 > 0 ? 'good' : p.r2 < 0 ? 'bad' : undefined}>{pct(p.r2, 2)}</dd>
      </dl>
    </>
  ) : (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>
        <span style={{ color: 'var(--c-model)' }}>— with the model's forecast</span> · <span style={{ color: 'var(--c-data)' }}>– – with the mean</span>
      </p>
      <dl className="readout-grid">
        <dt>Years with no stocks, model · mean</dt>
        <dd>{p.model.weights.filter((w) => w === 0).length} · {p.mean.weights.filter((w) => w === 0).length}</dd>
        <dt><RichText>{'Model: mean · variance → $\\bar u_{\\hat r}$'}</RichText></dt>
        <dd>{pct(p.model.mean, 2)} · {num(p.model.variance, 4)} → {pct(p.model.utility, 2)}</dd>
        <dt><RichText>{'Mean: mean · variance → $\\bar u_{\\bar r}$'}</RichText></dt>
        <dd>{pct(p.mean.mean, 2)} · {num(p.mean.variance, 4)} → {pct(p.mean.utility, 2)}</dd>
        <dt>Certainty-equivalent gain, per year</dt>
        <dd className={p.ceGain > 0 ? 'good' : p.ceGain < 0 ? 'bad' : undefined}>{pct(p.ceGain, 2)}</dd>
      </dl>
    </>
  );

  return (
    <WidgetFrame
      title={title}
      ariaLabel={aria}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Show" value={view} onChange={setView} options={VIEWS} />
          <Select label="Predictor" value={key} onChange={setKey} options={PREDICTORS.map((q) => ({ value: q.key, label: q.name }))} />
          <Slider label="First forecast year" value={firstYear} min={FIRST_YEAR_MIN} max={FIRST_YEAR_MAX} onChange={setFirstYear} />
        </>
      }
      readout={readout}
      caption={`Data: goyal-welch-annual, 1926–2025. Annual real-time forecasts as in the race above, with no rules, scored from the first forecast year. ${
        view === 'errors' ? 'The two lines add up $\\Err{\\hat e_{0,t+1}}^2$ and $\\Err{\\hat e_{1,t+1}}^2$, the sums of (13.3); the red bar at the right is their difference, $\\mathit{CSED}$ of (13.4).'
          : view === 'parts' ? 'Each year’s gain $\\Err{\\hat e_{0,t+1}}^2 - \\Err{\\hat e_{1,t+1}}^2$ is a reward $2\\Err{\\hat e_{0,t+1}}(\\Model{\\hat r^e_{t+1}} - \\Data{\\bar r^e_t})$ minus a penalty $(\\Model{\\hat r^e_{t+1}} - \\Data{\\bar r^e_t})^2$, (13.5). The dashed red line adds up $\\hat\\sigma^2_t\\,\\mathit{lev}_t$, the penalty that (13.6) expects when the true slope is zero, with the return variance known at each date.'
            : view === 'cw' ? 'The bars are $\\mathit{cw}_t$ of (13.8), the reward alone. The statistic (13.9) divides their mean by its standard error, which treats the terms as uncorrelated; the dashed line is the mean the one-sided 5% test would need.'
              : 'Weights (13.11) of an investor with $\\gamma = 3$, clipped to [0, 1.5], with the return variance known at each date; realised utility and the certainty-equivalent gain, (13.12), use the log excess returns, an approximation.'
      }`}
    />
  );
}
