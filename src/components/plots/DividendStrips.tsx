import { Line, Point, Polygon, Polyline, useTransformContext, vec } from 'mafs';
import { Fragment, useMemo, useState, type KeyboardEvent } from 'react';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  CHAIN_INDEX, CYCLE_CENTRE, cyclesOf, DEFAULT_SEED, EXPIRIES, LONG_N, MATURITIES, MAX_N, MODELS, QUOTE_NOISE,
  recoveredStrips, stripView, twoFactor, type StripModel,
} from './dividendStripsSample';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { useValuation } from './persistenceSample';

type View = 'prices' | 'premia' | 'options';
const HEIGHT = 320;
const MONTH_TICKS = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120];
const EXPIRY_X: [number, number] = [0, 26];
/** Pixel offsets that keep in-plot legends below PlotFrame's y-axis title, which sits in the top-left corner. */
const LEGEND_LINE_1 = 26;
const LEGEND_LINE_2 = 42;

const pct = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const signed = (v: number, digits = 2) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const yearOf = (n: number) => Math.ceil(n / 12);

/** y range covering [lo, hi] and 0, with round ticks. */
function axis(lo: number, hi: number): { range: [number, number]; ticks: number[] } {
  const low = Math.min(0, lo);
  const high = Math.max(0, hi);
  const pad = 0.08 * (high - low || 1);
  const ticks = niceTicks(low - (low < 0 ? pad : 0), high + pad, 5);
  const step = ticks[1] - ticks[0];
  return { range: [Math.floor((low - (low < 0 ? pad : 0)) / step) * step, Math.ceil((high + pad) / step) * step], ticks };
}

/**
 * Invisible columns that pick a maturity under the pointer, inside one focusable group the arrow keys move through
 * (Shift: 12 steps; Home, End). `columns` are [x0, x1] in data units; a ring marks the chosen one while focused.
 */
function Picker({ columns, y, selected, onSelect, label, valueText }: {
  columns: [number, number][]; y: [number, number]; selected: number; onSelect: (i: number) => void; label: string; valueText: string;
}) {
  const [focused, setFocused] = useState(false);
  const { viewTransform, userTransform } = useTransformContext();
  const toPx = (x: number, v: number) => vec.transform([x, v], vec.matrixMult(viewTransform, userTransform));
  const box = ([x0, x1]: [number, number]) => {
    const [a, top] = toPx(x0, y[1]);
    const [b, bottom] = toPx(x1, y[0]);
    return { x: a, y: top, width: Math.max(b - a, 1), height: bottom - top };
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 12 : 1;
    const next = { ArrowLeft: selected - step, ArrowDown: selected - step, ArrowRight: selected + step, ArrowUp: selected + step, Home: 0, End: columns.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(Math.min(Math.max(next, 0), columns.length - 1));
  };
  return (
    <g tabIndex={0} role="slider" aria-label={label} aria-valuemin={1} aria-valuemax={columns.length} aria-valuenow={selected + 1}
      aria-valuetext={valueText} onKeyDown={onKeyDown} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ outline: 'none' }}>
      {columns.map((c, i) => (
        // Mafs's stylesheet blanks fills, so set them inline.
        <rect key={i} {...box(c)} style={{ fill: 'transparent' }} onPointerEnter={() => onSelect(i)} onPointerDown={() => onSelect(i)} />
      ))}
      {focused && <rect {...box(columns[selected])} style={{ fill: 'none', stroke: 'var(--ui-accent)', strokeWidth: 2 }} />}
    </g>
  );
}

/**
 * Chapter 49: the index as a sum of dividend strips. Three views: the price of the first n months of dividends as a
 * share of the index (n = 1 to 120, shaded by year); the term structure of expected strip returns, split into the
 * dividend-risk and discount-rate-risk premia; and the first strips recovered from a seeded option chain by
 * put–call parity. A Select picks the model, a slider moves Gormsen's price of discount-rate risk x^D_t along the
 * grid of shillerCycle, and the readout places the model's index d_t − p_t in shiller-monthly. All maths lives in
 * src/lib/finance/dividendStrips.ts.
 */
export default function DividendStrips({ initialView = 'prices', initialModel = 'two-factor' }: { initialView?: View; initialModel?: StripModel }) {
  const { data, failed } = useValuation();
  const [view, setView] = useState<View>(initialView);
  const [model, setModel] = useState<StripModel>(initialModel);
  const [cycle, setCycle] = useState(CYCLE_CENTRE);
  const [month, setMonth] = useState(12);
  const [expiry, setExpiry] = useState(1);
  const [seed, setSeed] = useState(DEFAULT_SEED);

  const cycles = useMemo(() => (data ? cyclesOf(data) : null), [data]);
  const x = cycles ? cycles.grid[cycle] : twoFactor.xBar;
  const strips = useMemo(() => stripView(model, x), [model, x]);
  const average = useMemo(() => stripView(model, twoFactor.xBar), [model]);
  const recovered = useMemo(() => (view === 'options' ? recoveredStrips(strips, seed) : null), [view, strips, seed]);
  const modelName = MODELS.find((m) => m.value === model)!.label;
  const rank = cycles?.[model]?.percentile[cycle];
  const hasCycle = model === 'two-factor' || model === 'discount-rate-risk';

  const cumulative = useMemo(() => {
    const out: number[] = [];
    strips.share.reduce((sum, s) => (out.push(sum + s), sum + s), 0);
    return out;
  }, [strips]);
  const first10 = cumulative[MAX_N - 1];

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading shiller-monthly…'}</p>;
  let ariaLabel = 'Dividend strips: the data for the cycle slider is loading.';
  if (cycles && view === 'prices') {
    const yAxis = axis(0, first10 * 100);
    plot = (
      <PlotFrame x={[0, MAX_N]} y={yAxis.range} height={HEIGHT} xTicks={MONTH_TICKS} yTicks={yAxis.ticks} formatX={String}
        formatY={(v) => `${v}%`} xLabel="maturity n, months" yLabel="first n months, % of index">
        {cumulative.map((c, i) => (
          <Polygon key={i} points={[[i, 0], [i + 1, 0], [i + 1, c * 100], [i, c * 100]]} color="var(--c-return)" weight={0}
            fillOpacity={i === month - 1 ? 0.95 : yearOf(i + 1) % 2 ? 0.55 : 0.28} />
        ))}
        <Label x={0} y={yAxis.range[1]} attach="se" attachDistance={LEGEND_LINE_1} size={12} color="var(--text-muted)">
          {`months 1–120: ${pct(first10, 1)}; later: ${pct(1 - first10, 1)}`}
        </Label>
        <Picker columns={MATURITIES.map((n) => [n - 1, n])} y={yAxis.range} selected={month - 1} onSelect={(i) => setMonth(i + 1)}
          label="Maturity in months" valueText={`month ${month}`} />
      </PlotFrame>
    );
    ariaLabel = `${modelName}: bars for maturities 1 to 120 months, shaded by year, showing the price of the first n months of dividends as a share of the index. The first 120 months are worth ${pct(first10, 1)} of the index; the dividends after them hold the other ${pct(1 - first10, 1)}. Focus the plot and use the arrow keys to pick a maturity.`;
  } else if (cycles && view === 'premia') {
    const all = [...strips.dividendPremium, ...strips.expected, ...average.expected].map((v) => v * 100);
    const yAxis = axis(Math.min(...all), Math.max(...all));
    const at = (v: number[]) => MATURITIES.map((n, i) => [n, v[i] * 100] as [number, number]);
    const dividend = at(strips.dividendPremium);
    const total = at(strips.expected);
    const zero = MATURITIES.map((n) => [n, 0] as [number, number]);
    const labelAt = Math.round(MAX_N * 0.7);
    const meanLabelAt = Math.round(MAX_N * 0.85);
    plot = (
      <PlotFrame x={[0, MAX_N]} y={yAxis.range} height={HEIGHT} xTicks={MONTH_TICKS} yTicks={yAxis.ticks} formatX={String}
        formatY={(v) => `${v}%`} xLabel="maturity n, months" yLabel="expected excess return, % a year" baseline={0}>
        <Polygon points={[...zero, ...dividend.slice().reverse()]} color="var(--c-return)" fillOpacity={0.22} weight={0} />
        <Polygon points={[...dividend, ...total.slice().reverse()]} color="var(--c-signal)" fillOpacity={0.3} weight={0} />
        <Polyline points={dividend} color="var(--c-return)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
        {model !== 'lucas' && <Polyline points={at(average.expected)} color="var(--text-muted)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />}
        <Polyline points={total} color="var(--c-return)" weight={2.5} fillOpacity={0} />
        <Line.Segment point1={[month, yAxis.range[0]]} point2={[month, yAxis.range[1]]} color="var(--axis)" weight={1} />
        <Point x={month} y={strips.expected[month - 1] * 100} color="var(--c-return)" />
        <Label x={labelAt} y={total[labelAt - 1][1]} attach="n" attachDistance={8} size={12} color="var(--c-return)">— total</Label>
        <Label x={meanLabelAt} y={average.expected[meanLabelAt - 1] * 100} attach="s" attachDistance={8} size={12} color="var(--text-muted)">
          {model === 'lucas' ? 'all dividend risk' : '– – at mean x'}
        </Label>
        <Picker columns={MATURITIES.map((n) => [n - 0.5, n + 0.5])} y={yAxis.range} selected={month - 1} onSelect={(i) => setMonth(i + 1)}
          label="Maturity in months" valueText={`month ${month}`} />
      </PlotFrame>
    );
    ariaLabel = `${modelName}: expected excess returns of strips of maturity 1 to 120 months, in percent a year, split into a dividend-risk band and a discount-rate-risk band above it. The 1-month strip earns ${pct(strips.expected[0])}, the 120-month strip ${pct(strips.expected[LONG_N - 1])}, a slope of ${signed(strips.slope * 100)} points.${model === 'lucas' ? '' : ' A dashed line shows the curve at the mean price of discount-rate risk.'} Focus the plot and use the arrow keys to pick a maturity.`;
  } else if (cycles && recovered) {
    const points = recovered.chain.flatMap((c) => c.perStrike);
    const curve = recovered.cumulative.map((v, i) => [i + 1, v] as [number, number]);
    const yAxis = axis(0, Math.max(...points, ...recovered.cumulative));
    const chosen = recovered.chain[expiry];
    plot = (
      <PlotFrame x={EXPIRY_X} y={yAxis.range} height={HEIGHT} xTicks={[0, 6, 12, 18, 24]} yTicks={yAxis.ticks} formatX={String}
        formatY={(v) => String(v)} xLabel="option expiry n, months" yLabel={`first n months, index points (index ${CHAIN_INDEX})`}>
        <Polyline points={[[0, 0], ...curve]} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        {recovered.chain.map((c) => c.perStrike.map((v, k) => <Point key={`${c.T}-${k}`} x={c.T} y={v} color="var(--c-data)" opacity={0.45} svgCircleProps={{ r: 3 }} />))}
        {recovered.chain.map((c) => (
          <Line.Segment key={c.T} point1={[c.T - 1.4, c.median]} point2={[c.T + 1.4, c.median]} color="var(--c-data)" weight={3} />
        ))}
        <Label x={0} y={yAxis.range[1]} attach="se" attachDistance={LEGEND_LINE_1} size={12} color="var(--c-model)">– – model strips</Label>
        <Label x={0} y={yAxis.range[1]} attach="se" attachDistance={LEGEND_LINE_2} size={12} color="var(--c-data)">• parity, — median</Label>
        <Picker columns={EXPIRIES.map((T) => [T - 3, T + 3])} y={yAxis.range} selected={expiry} onSelect={setExpiry}
          label="Option expiry" valueText={`${chosen.T} months`} />
      </PlotFrame>
    );
    ariaLabel = `${modelName}: the price of the first n months of dividends on an index at ${CHAIN_INDEX}, recovered by put–call parity at 13 strikes for options of 6, 12, 18 and 24 months, with the median at each expiry, against the model's strips as a dashed line. At ${chosen.T} months the median is ${num(chosen.median)} index points against ${num(recovered.cumulative[chosen.T - 1])} in the model. Focus the plot and use the arrow keys to pick an expiry.`;
  }

  const n = month;
  const chosen = recovered?.chain[expiry];
  const rows: [string, string, string?][] = view === 'options' && chosen && recovered
    ? [
      ['Expiry', `${chosen.T} months`],
      ['Parity, median', `${num(chosen.median)} points`, 'var(--c-data)'],
      ['Model', `${num(recovered.cumulative[chosen.T - 1])} points`, 'var(--c-model)'],
      ['Gap', `${signed(chosen.median - recovered.cumulative[chosen.T - 1])} points`],
      ['Share of index', pct(recovered.cumulative[chosen.T - 1] / CHAIN_INDEX)],
      ['Quote seed', String(seed)],
    ]
    : [
      ['Maturity', `month ${n} (year ${yearOf(n)})`],
      ['Share of index', pct(strips.share[n - 1], 3)],
      ['First n months', pct(cumulative[n - 1])],
      ['Premium', `${pct(strips.expected[n - 1])} a year`, 'var(--c-return)'],
      ['Slope 120 − 1', `${signed(strips.slope * 100)} points`],
    ];

  return (
    <WidgetFrame
      title="The index as a stack of dividend strips"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'prices', label: 'Prices' },
            { value: 'premia', label: 'Premia' },
            { value: 'options', label: 'From options' },
          ]} />
          <Select label="Model" value={model} onChange={setModel} options={MODELS} />
          <Slider label="Price of discount-rate risk $\Signal{x^D_t}$" value={cycle} min={0} max={60} step={1}
            format={() => (cycles ? `${num(x, 3)}${cycle === CYCLE_CENTRE ? ' (mean)' : ''}` : '…')} color="var(--c-signal)" onChange={setCycle} />
          {view === 'options' && <Button onClick={() => setSeed((s) => s + 1)}>New quote noise</Button>}
        </>
      }
      readout={
        <dl className="readout-grid">
          {rows.map(([label, value, color]) => (
            <Fragment key={label}><dt>{label}</dt><dd style={color ? { color } : undefined}>{value}</dd></Fragment>
          ))}
          <dt><RichText>{'Index $\\Signal{d_t - p_t}$'}</RichText></dt>
          <dd style={{ color: 'var(--c-signal)' }}>{`${num(strips.indexDividendPrice)} (${pct(Math.exp(strips.indexDividendPrice))})`}</dd>
          <dt>Shiller rank</dt>
          <dd>{!hasCycle ? 'fixed: no cycle' : rank === undefined ? (failed ? 'did not load' : 'loading…') : `${ordinal(Math.round(rank))} percentile`}</dd>
        </dl>
      }
      caption={`Simulated, not market data: real strip prices come from licensed option and dividend-futures data that the course does not have. Lucas: $\\gamma$ is 2, $\\delta$ is 0.998, $\\mu_c$ is 0.15% a month and $\\sigma_c$ is 1% a month. Gormsen (2021): Table X, Panel A, with $z^D_t = 0$; "dividend risk only" sets $\\bar x^D = 0$ and $\\boldsymbol{\\sigma}_x = 0$, "discount-rate risk only" sets $x^D_d = 0$. Premia are $\\mathbb{E}_t[r^{D,(n)}_{t+1}] - r^f + \\tfrac12\\mathrm{Var}_t(r^{D,(n)}_{t+1})$, monthly ×12. The slider spans ±3 stationary standard deviations of $x^D_t$ around $\\bar x^D = ${twoFactor.xBar}$; the rank places the model's $d_t - p_t$, less its value at $\\bar x^D$, among shiller-monthly's ${data ? `${data.dates[0].slice(0, 4)}–${data.dates.at(-1)!.slice(0, 4)}` : ''} values less their mean. Options: Black–Scholes on a seeded smile, 13 strikes from 70% to 130% of the index, quote noise of ${QUOTE_NOISE} index points per price.`}
    />
  );
}
