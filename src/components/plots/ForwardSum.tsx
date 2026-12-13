import { Line, Polygon } from 'mafs';
import { useMemo, useState } from 'react';
import { forwardDecomposition, linearisationConstants } from '../../lib/finance/presentValue';
import { Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { FORWARD_HORIZON, FORWARD_START, usePresentValueData } from './presentValueSample';

const HEIGHT = 330;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 10: the k-year identity on what really happened after year t. A waterfall adds the constant, the
 * discounted dividend growth, minus the discounted returns and the discounted ratio k years on; the last bar is
 * pd_t itself. The two ends differ only by the discounted linearisation errors.
 */
export default function ForwardSum() {
  const { data, failed } = usePresentValueData();
  const [start, setStart] = useState(FORWARD_START);
  const [k, setK] = useState(FORWARD_HORIZON);

  const parts = useMemo(() => {
    if (!data) return null;
    const { rho, kappa } = linearisationConstants(data.meanPd);
    const last = data.years.at(-1)!;
    const kk = Math.min(k, last - start);
    const t = data.years.indexOf(start);
    return { rho, kk, ...forwardDecomposition(data.pd, data.r, data.dd, t, kk, rho, kappa) };
  }, [data, start, k]);

  const title = "What today's ratio is made of, after the fact";
  if (!data || !parts) {
    return (
      <WidgetFrame title={title} ariaLabel="A waterfall that adds up the future of the price–dividend ratio. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }
  const { constant, dividends, returns, future, pd, error, rho, kk } = parts;
  const steps = [
    { name: 'constant', value: constant, color: 'var(--text-muted)' },
    { name: 'dividend growth', value: dividends, color: 'var(--c-factor)' },
    { name: '− returns', value: -returns, color: 'var(--c-return)' },
    { name: 'future ratio', value: future, color: 'var(--c-signal)' },
  ];
  let running = 0;
  const bars = steps.map((s) => {
    const from = running;
    running += s.value;
    return { ...s, from, to: running };
  });
  const total = running;
  const levels = [0, ...bars.map((b) => b.to), pd];
  const lo = Math.min(0, ...levels);
  const hi = Math.max(...levels);
  const y0 = Math.floor(lo * 2) / 2;
  const y1 = Math.ceil(hi * 2) / 2 + 0.5;
  const w = 0.34;
  const end = start + kk;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`Waterfall for the end of ${start}, over ${kk} years. Start at zero, add the constant ${num(constant)}, the discounted dividend growth ${num(dividends)}, minus the discounted returns ${num(-returns)}, and the discounted log ratio of ${end}, ${num(future)}. The total, ${total.toFixed(2)}, is next to the log ratio of ${start}, ${pd.toFixed(2)}; the gap is the linearisation error, ${error.toFixed(3)}.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={[-0.6, 4.6]} y={[y0, y1]} height={HEIGHT} xTicks={[]} yTicks={niceTicks(y0, y1, 6)} formatY={(v) => v.toFixed(1)} yLabel="log units" baseline={0}>
          {bars.map((b, i) => (
            <g key={b.name}>
              <Polygon points={[[i - w, b.from], [i + w, b.from], [i + w, b.to], [i - w, b.to]]} color={b.color} weight={1.5} fillOpacity={0.35} />
              {i < bars.length - 1 && <Line.Segment point1={[i + w, b.to]} point2={[i + 1 - w, b.to]} color="var(--text-muted)" weight={1} style="dashed" />}
              <Label x={i} y={y0} attach="s" attachDistance={8} size={11} color={b.color}>{b.name}</Label>
              <Label x={i} y={Math.max(b.from, b.to)} attach="n" attachDistance={4} size={11} color="var(--text)">{num(b.value)}</Label>
            </g>
          ))}
          <Line.Segment point1={[3 + w, total]} point2={[4 - w, total]} color="var(--text-muted)" weight={1} style="dashed" />
          <Polygon points={[[4 - w, 0], [4 + w, 0], [4 + w, pd], [4 - w, pd]]} color="var(--c-signal)" weight={2} fillOpacity={0.6} />
          <Label x={4} y={y0} attach="s" attachDistance={8} size={11} color="var(--c-signal)">{`pd in ${start}`}</Label>
          <Label x={4} y={pd} attach="n" attachDistance={4} size={11} color="var(--text)">{pd.toFixed(2)}</Label>
        </PlotFrame>
      }
      controls={
        <>
          <Slider label="End of year $t$" value={start} min={data.years[0]} max={data.years.at(-1)! - 1} onChange={setStart} format={String} color="var(--c-signal)" />
          <Slider label="Horizon $k$" value={k} min={1} max={30} onChange={setK} format={(v) => `${Math.min(v, data.years.at(-1)! - start)} years`} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{`$pd_t$ at the end of ${start}`}</RichText></dt>
          <dd style={{ color: 'var(--c-signal)' }}>{pd.toFixed(3)} (ratio {Math.exp(pd).toFixed(1)})</dd>
          <dt>Sum of the four bars</dt>
          <dd>{total.toFixed(3)}</dd>
          <dt>Gap: linearisation error</dt>
          <dd style={{ color: 'var(--c-error)' }}>{error.toFixed(3)}</dd>
          <dt><RichText>{`Weight on year $t+${kk}$: $\\rho^{${kk - 1}}$`}</RichText></dt>
          <dd>{(rho ** (kk - 1)).toFixed(2)}; on the future ratio, <RichText>{`$\\rho^{${kk}}$`}</RichText> = {(rho ** kk).toFixed(2)}</dd>
        </dl>
      }
      caption={`Data: goyal-welch-annual, S&P composite Index and D12. Bars: $\\kappa(1 - \\rho^k)/(1 - \\rho)$; $\\sum_{j=1}^k \\rho^{j-1}\\Delta d_{t+j}$; $-\\sum_{j=1}^k \\rho^{j-1} r_{t+j}$; $\\rho^k\\,pd_{t+k}$, with $\\rho = ${rho.toFixed(3)}$ and $\\kappa$ at the full-sample mean. Realised values from ${start + 1} to ${end}, total log returns. The horizon stops at 2025.`}
    />
  );
}
