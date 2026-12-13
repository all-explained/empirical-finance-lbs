import { Line, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { momentContributions, momentTails, normalMomentDensity } from '../../lib/stats/precision';
import { Segmented } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { useMarketExcess } from './meanSampling';

type Power = '3' | '4';
type Period = 'all' | 'pre' | 'post';
const HEIGHT = 320;
const SPLIT = '1947-01-01';
const WIDTH = 0.5;
/** Bins of z from −6 to 8, half a standard deviation wide. */
export const TAIL_EDGES = Array.from({ length: 29 }, (_, i) => -6 + i * WIDTH);
const CUT = 3;

const plain = (v: number, digits = 2) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;
const monthYear = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Chapter 2: where skewness and kurtosis come from. Each bar is one bin of standardised returns
 * ẑ = (R − R̄)/ŝ (ŝ with divisor T), and its height is the bin's share of (1/T) Σ zᵏ, so the bars add up to the sample skewness
 * (k = 3) or kurtosis (k = 4). The dashed curve is what a normal puts in each bin, zᵏ φ(z) × bin width.
 */
export default function TailWeights({ initialPower = '4' }: { initialPower?: Power }) {
  const { data, failed } = useMarketExcess();
  const [power, setPower] = useState<Power>(initialPower);
  const [period, setPeriod] = useState<Period>('all');
  const k = Number(power);

  const stats = useMemo(() => {
    if (!data) return null;
    const keep = data.dates.map((d) => (period === 'all' ? true : period === 'pre' ? d < SPLIT : d >= SPLIT));
    const dates = data.dates.filter((_, i) => keep[i]);
    const x = data.excess.filter((_, i) => keep[i]);
    const { z, contributions, total } = momentContributions(x, k, TAIL_EDGES);
    const top = z.reduce((b, v, i) => (Math.abs(v) ** k > Math.abs(z[b]) ** k ? i : b), 0);
    return {
      dates, T: x.length, contributions, total,
      tails: momentTails(z, k, CUT),
      top: { date: dates[top], z: z[top], share: z[top] ** k / x.length },
    };
  }, [data, period, k]);

  const normalBin = (z: number) => normalMomentDensity(z, k) * WIDTH;
  const curve = Array.from({ length: 281 }, (_, i) => {
    const z = TAIL_EDGES[0] + (i * (TAIL_EDGES.at(-1)! - TAIL_EDGES[0])) / 280;
    return [z, normalBin(z)] as [number, number];
  });
  const biggest = stats ? Math.max(...stats.contributions.map(Math.abs), ...curve.map((p) => Math.abs(p[1]))) : 1;
  const top = useTweened(biggest * 1.15);
  const y: [number, number] = k === 3 ? [-top, top] : [0, top];

  const plot = stats ? (
    <PlotFrame
      x={[TAIL_EDGES[0], TAIL_EDGES.at(-1)!]}
      y={y}
      height={HEIGHT}
      xTicks={[-6, -4, -2, 0, 2, 4, 6, 8]}
      yTicks={niceTicks(y[0], y[1], k === 3 ? 6 : 4)}
      formatY={(v) => v.toFixed(Math.abs(top) < 1 ? 2 : 1)}
      xLabel="standardised return z, in standard deviations"
      yLabel={k === 3 ? 'share of skewness' : 'share of kurtosis'}
    >
      {k === 3 && <Line.Segment point1={[TAIL_EDGES[0], 0]} point2={[TAIL_EDGES.at(-1)!, 0]} color="var(--text-muted)" weight={1} />}
      {stats.contributions.map((c, i) => (c === 0 ? null : (
        <Polygon
          key={i}
          points={[[TAIL_EDGES[i], 0], [TAIL_EDGES[i + 1], 0], [TAIL_EDGES[i + 1], c], [TAIL_EDGES[i], c]]}
          color="var(--c-data)" fillOpacity={0.4} weight={1}
        />
      )))}
      <Polyline points={curve} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      {[-CUT, CUT].map((c) => (
        <g key={c}>
          <Line.Segment point1={[c, y[0]]} point2={[c, y[1]]} color="var(--text-muted)" weight={1} style="dashed" />
          <Label x={c} y={y[1] * 0.9} attach={c < 0 ? 'w' : 'e'} attachDistance={5} size={12} color="var(--text-muted)">{c < 0 ? '−3 SD' : '+3 SD'}</Label>
        </g>
      ))}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const name = k === 3 ? 'skewness' : 'kurtosis';
  const range = stats ? `${monthYear(stats.dates[0])}–${monthYear(stats.dates.at(-1)!)}` : '';
  return (
    <WidgetFrame
      title="Where skewness and kurtosis come from"
      ariaLabel={
        stats
          ? `Bars: each bin's share of the sample ${name} of monthly market excess returns, ${range}, against the standardised return. They add up to ${stats.total.toFixed(2)}; a normal gives ${k === 3 ? 0 : 3}. The ${stats.tails.nLeft + stats.tails.nRight} months beyond three standard deviations supply ${plain(stats.tails.left + stats.tails.right)} of it. Dashed curve: what a normal puts in each bin.`
          : `Bars: each bin's share of the sample ${name}. The data is loading.`
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Moment" value={power} onChange={setPower} options={[
            { value: '3', label: 'skewness, z³' },
            { value: '4', label: 'kurtosis, z⁴' },
          ]} />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={[
            { value: 'all', label: 'all months' },
            { value: 'pre', label: 'before 1947' },
            { value: 'post', label: '1947 on' },
          ]} />
        </>
      }
      readout={
        stats ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>▮ bars: each bin’s share of the data’s {name}</span>
              {' · '}<span style={{ color: 'var(--c-model)' }}>– – dashed: a normal’s share</span>
            </p>
            <dl className="readout-grid">
              <dt>Sample</dt>
              <dd>{range}, {stats.T.toLocaleString('en-US')} months</dd>
              <dt><RichText>{k === 3 ? 'All bars: $\\tfrac1T\\sum_t \\hat z_t^3$ (normal: 0)' : 'All bars: $\\tfrac1T\\sum_t \\hat z_t^4$ (normal: 3)'}</RichText></dt>
              <dd>{stats.total.toFixed(2)}</dd>
              <dt>Below −3 SD</dt>
              <dd>{stats.tails.nLeft} months: {plain(stats.tails.left)}</dd>
              <dt>Within ±3 SD</dt>
              <dd>{(stats.T - stats.tails.nLeft - stats.tails.nRight).toLocaleString('en-US')} months: {plain(stats.tails.middle)}</dd>
              <dt>Above +3 SD</dt>
              <dd>{stats.tails.nRight} months: {plain(stats.tails.right)}</dd>
              {k === 4 && (
                <>
                  <dt>Share from beyond ±3 SD</dt>
                  <dd>{Math.round((100 * (stats.tails.left + stats.tails.right)) / stats.total)}%</dd>
                </>
              )}
              <dt>Largest single month</dt>
              <dd>{monthYear(stats.top.date)}, z = {plain(stats.top.z, 1)}: {plain(stats.top.share)}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption="Data: ff3-monthly (Kenneth French Data Library), Mkt-RF. Each month's standardised return is $\hat z_t = (R^e_t - \bar R^e)/\hat s$, with $\hat s$ the volatility with divisor $T$, as in the skewness and kurtosis estimates. A bar is the sum of $\hat z_t^k/T$ over the months in its bin, half a standard deviation wide; months beyond the axis fall in the end bins. Dashed: $z^k\varphi(z)$ times the bin width, a normal's share."
    />
  );
}
