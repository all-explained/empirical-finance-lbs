import { Line, Point, Polygon } from 'mafs';
import { useMemo, useState } from 'react';
import { invCdf } from '../../lib/math/normal';
import { ols } from '../../lib/stats/ols';
import { tStatistic } from '../../lib/stats/leastSquares';
import { Segmented } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { Label, PlotFrame } from './PlotFrame';
import { PORTFOLIO, useMarketSample } from './regressionSample';

type Errors = 'classical' | 'white';
type Hypothesis = '1' | '0';
const HEIGHT = 190;
const CRITICAL = invCdf(0.975);
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 3: a t-statistic is a distance measured with a ruler whose unit is one standard error. The ruler starts
 * at the hypothesised β₀; β̂ sits t units along it; beyond ±1.96 units (shaded) the hypothesis is rejected at 5%.
 */
export default function TRuler() {
  const { data, failed } = useMarketSample();
  const [errors, setErrors] = useState<Errors>('classical');
  const [hypothesis, setHypothesis] = useState<Hypothesis>('1');
  const fit = useMemo(() => (data ? ols(data.y, [data.x], { errors }) : null), [data, errors]);
  const beta0 = Number(hypothesis);
  const se = useTweened(fit ? fit.standardErrors[1] : 0.1);

  const title = 'A t-statistic is a distance in standard errors';
  if (!fit || !data) {
    return (
      <WidgetFrame title={title} ariaLabel="A ruler in units of one standard error. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }
  const b = fit.coefficients[1];
  const t = tStatistic(b, beta0, fit.standardErrors[1]);
  const lo = Math.min(beta0 - 2.6 * se, b - 0.6 * se);
  const hi = Math.max(beta0 + 2.6 * se, b + 0.6 * se);
  const units = Math.floor((hi - beta0) / se);
  const ticks = Array.from({ length: units + Math.floor((beta0 - lo) / se) + 1 }, (_, i) => beta0 + (i - Math.floor((beta0 - lo) / se)) * se);
  const step = (hi - lo) / se > 8 ? 0.5 : 0.25;
  const axisTicks = Array.from({ length: Math.floor(hi / step) - Math.ceil(lo / step) + 1 }, (_, i) => (Math.ceil(lo / step) + i) * step);
  const reject = (from: number, to: number) => (
    <Polygon points={[[from, 0.2], [to, 0.2], [to, 0.8], [from, 0.8]]} color="var(--text-muted)" weight={0} fillOpacity={0.12} />
  );
  const name = errors === 'white' ? 'White' : 'classical';

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`A number line for beta. The hypothesis beta = ${hypothesis} is at zero on a ruler whose unit is one ${name} standard error, ${num(fit.standardErrors[1], 3)}. The estimate ${num(b)} is ${num(t)} units along, so t = ${num(t)}. ${Math.abs(t) > CRITICAL ? 'It lies beyond 1.96 units, in the shaded zone: the hypothesis is rejected at 5%.' : 'It lies within 1.96 units: the hypothesis is not rejected at 5%.'}`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={[lo, hi]} y={[0, 1]} height={HEIGHT} xTicks={axisTicks} yTicks={[]} formatX={(v) => num(v)} xLabel="value of beta">
          {reject(lo, beta0 - CRITICAL * se)}
          {reject(beta0 + CRITICAL * se, hi)}
          <Line.Segment point1={[lo, 0.5]} point2={[hi, 0.5]} color="var(--axis)" weight={1.5} />
          {ticks.map((v, i) => (
            <Line.Segment key={i} point1={[v, 0.43]} point2={[v, 0.57]} color="var(--text-muted)" weight={1.5} />
          ))}
          <Line.Segment point1={[beta0, 0.68]} point2={[b, 0.68]} color="var(--c-model)" weight={2} />
          <Point x={beta0} y={0.5} color="var(--text)" svgCircleProps={{ r: 6, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--text)' } }} />
          <Point x={b} y={0.5} color="var(--c-model)" svgCircleProps={{ r: 6.5 }} />
          <Label x={beta0} y={0.36} attach="s" attachDistance={2} size={12} color="var(--text)">{`β₀ = ${hypothesis}`}</Label>
          <Label x={b} y={0.36} attach="s" attachDistance={2} size={12} color="var(--c-model)">{`β̂ = ${num(b)}`}</Label>
          <Label x={(beta0 + b) / 2} y={0.72} attach="n" attachDistance={4} size={12} color="var(--c-model)">{`t = ${num(t)} units`}</Label>
        </PlotFrame>
      }
      controls={
        <>
          <Segmented label="Hypothesis" value={hypothesis} onChange={setHypothesis} options={[
            { value: '1', label: 'β₀ = 1' },
            { value: '0', label: 'β₀ = 0' },
          ]} />
          <Segmented label="Standard errors" value={errors} onChange={setErrors} options={[
            { value: 'classical', label: 'classical' },
            { value: 'white', label: 'White' },
          ]} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'One unit $= \\mathrm{se}(\\hat\\beta)$'}</RichText></dt>
          <dd>{num(fit.standardErrors[1], 3)} ({name})</dd>
          <dt><RichText>{'$t = (\\hat\\beta - \\beta_0)/\\mathrm{se}$'}</RichText></dt>
          <dd style={{ color: 'var(--c-model)' }}>({num(b)} − {hypothesis}) / {num(fit.standardErrors[1], 3)} = {num(t)}</dd>
          <dt>At 5%</dt>
          <dd>{Math.abs(t) > CRITICAL ? `rejected: |t| > ${num(CRITICAL)}` : `not rejected: |t| ≤ ${num(CRITICAL)}`}</dd>
        </dl>
      }
      caption={`Data: ff25-size-bm-monthly (portfolio ${PORTFOLIO}) and ff3-monthly, Kenneth French Data Library, ${data.dates[0].slice(0, 7)} to ${data.dates.at(-1)!.slice(0, 7)}. Ticks are one standard error apart, starting at $\\beta_0$. Shaded: more than 1.96 standard errors from $\\beta_0$, where the test rejects at the 5% level.`}
    />
  );
}
