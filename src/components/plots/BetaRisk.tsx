import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import { Segmented, Select } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { capmSample, PERIODS, splitView, useCapmData, type Portfolio } from './capmSample';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

export type BetaRiskView = 'split' | 'monthly';
type Zoom = 'all' | 'means';
const HEIGHT = 340;
const SIZE = ['small', 'size 2', 'size 3', 'size 4', 'big'];
const BM = ['growth', 'B/M 2', 'B/M 3', 'B/M 4', 'value'];
const describe = (name: Portfolio) => {
  const [, me, bm] = name.match(/ME(\d)-BM(\d)/)!.map(Number);
  return `${SIZE[me - 1]}, ${BM[bm - 1]}`;
};
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
/** The part of the line y = a + b x inside the box X × Y, as two end points, or null when it misses the box. */
function clip(a: number, b: number, X: [number, number], Y: [number, number]): [[number, number], [number, number]] | null {
  const xs = [X[0], X[1], ...(b === 0 ? [] : [(Y[0] - a) / b, (Y[1] - a) / b])]
    .filter((x) => x >= X[0] && x <= X[1])
    .filter((x) => { const y = a + b * x; return y >= Y[0] - 1e-12 && y <= Y[1] + 1e-12; })
    .sort((p, q) => p - q);
  return xs.length < 2 ? null : [[xs[0], a + b * xs[0]], [xs.at(-1)!, a + b * xs.at(-1)!]];
}
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 7: one portfolio's risk against the market, 1963–2026.
 * "risk split" (7.9)–(7.10): each of the 25 size–B/M portfolios at its systematic volatility β̂σ̂_m (across) and its
 * residual volatility σ̂_ε (up); the ringed one draws its two legs. The CAPM pays only the horizontal leg, at the
 * market's Sharpe ratio.
 * "monthly regression" (7.11)–(7.12): the ringed portfolio's 758 monthly excess returns against the market's, the
 * OLS line, the line through the origin with the same slope, and the gap between them at the point of means: alpha.
 */
export default function BetaRisk({ initialView = 'split' }: { initialView?: BetaRiskView }) {
  const { data, failed } = useCapmData();
  const [view, setView] = useState<BetaRiskView>(initialView);
  const [pick, setPick] = useState<Portfolio>('ME1-BM1');
  const [zoom, setZoom] = useState<Zoom>('all');

  const v = useMemo(() => {
    if (!data) return null;
    const s = capmSample(data.ff3, data.ff25, PERIODS.post1963.start);
    return { s, ...splitView(s), first: s.dates[0].slice(0, 7), last: s.dates.at(-1)!.slice(0, 7) };
  }, [data]);

  const j = v ? v.s.names.indexOf(pick) : -1;
  const row = v ? v.rows[j] : null;
  const sg = v ? v.s.names.indexOf('ME1-BM1') : -1;
  const sv = v ? v.s.names.indexOf('ME1-BM5') : -1;

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  if (v && row) {
    if (view === 'split') {
      const X: [number, number] = [0, 0.3];
      const Y: [number, number] = [0, 0.25];
      plot = (
        <PlotFrame x={X} y={Y} height={HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(Y[0], Y[1], 5).filter((t) => t < Y[1])}
          formatX={(t) => pct(t, 0)} formatY={(t) => pct(t, 0)}
          xLabel={<tspan style={{ fill: 'var(--c-factor)' }}>market leg (moves with the market), % a year</tspan>}
          yLabel={<tspan style={{ fill: 'var(--c-error)' }}>residual leg, % a year</tspan>} marginLeft={44}>
          {v.rows.map((r, i) => (
            <Point key={i} x={r.systematicVol} y={r.idiosyncraticVol} color="var(--c-data)" opacity={0.85} svgCircleProps={{ r: 4 }} />
          ))}
          <Line.Segment point1={[0, 0]} point2={[row.systematicVol, 0]} color="var(--c-factor)" weight={4} />
          <Line.Segment point1={[row.systematicVol, 0]} point2={[row.systematicVol, row.idiosyncraticVol]} color="var(--c-error)" weight={3} />
          <Line.Segment point1={[0, 0]} point2={[row.systematicVol, row.idiosyncraticVol]} color="var(--c-return)" weight={2} style="dashed" />
          <Point x={row.systematicVol} y={row.idiosyncraticVol} color="var(--c-data)" svgCircleProps={{ r: 9, style: { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 } }} />
          <Label x={v.rows[sg].systematicVol} y={v.rows[sg].idiosyncraticVol} attach="e" attachDistance={12} size={12} color="var(--text-muted)">small growth</Label>
          <Label x={v.rows[sv].systematicVol} y={v.rows[sv].idiosyncraticVol} attach="n" attachDistance={12} size={12} color="var(--text-muted)">small value</Label>
        </PlotFrame>
      );
    } else {
      const x = v.s.market;
      const y = v.s.assets.map((a) => a[j]);
      const near = zoom === 'means';
      // Near the means: a window of ±2 points a month around the point of means, where the gap alpha is visible.
      const [xLo, xHi] = near ? [row.meanMarket - 0.02, row.meanMarket + 0.02] : extent(x);
      const [yLo, yHi] = near ? [row.meanAsset - 0.02, row.meanAsset + 0.02] : extent(y);
      const X: [number, number] = [xLo - 0.005, xHi + 0.005];
      const Y: [number, number] = [yLo - 0.005, yHi + 0.01];
      const through = (t: number) => row.beta * t;
      const fittedLine = clip(row.alpha, row.beta, X, Y);
      const throughLine = clip(0, row.beta, X, Y);
      plot = (
        <PlotFrame x={X} y={Y} height={HEIGHT} xTicks={niceTicks(X[0], X[1], 6)} yTicks={niceTicks(Y[0], Y[1], 6)}
          formatX={(t) => pct(t, near ? 1 : 0)} formatY={(t) => pct(t, near ? 1 : 0)}
          xLabel={<tspan style={{ fill: 'var(--c-return)' }}>market excess return, % a month</tspan>}
          yLabel={<tspan style={{ fill: 'var(--c-return)' }}>portfolio excess return, % a month</tspan>} marginLeft={48}>
          {x.map((xt, t) => (near && (xt < X[0] || xt > X[1] || y[t] < Y[0] || y[t] > Y[1]) ? null : (
            <Point key={t} x={xt} y={y[t]} color="var(--c-return)" opacity={0.3} svgCircleProps={{ r: near ? 3.5 : 2.2 }} />
          )))}
          {throughLine && <Line.Segment point1={throughLine[0]} point2={throughLine[1]} color="var(--text)" weight={1.5} style="dashed" opacity={0.7} />}
          {fittedLine && <Line.Segment point1={fittedLine[0]} point2={fittedLine[1]} color="var(--c-model)" weight={2.5} />}
          <Line.Segment point1={[row.meanMarket, through(row.meanMarket)]} point2={[row.meanMarket, row.meanAsset]} color="var(--c-error)" weight={4} />
          <Point x={row.meanMarket} y={row.meanAsset} color="var(--c-data)" svgCircleProps={{ r: 6 }} />
          {near && <Label x={row.meanMarket} y={row.meanAsset} attach="nw" attachDistance={10} size={12} color="var(--c-data)">point of means</Label>}
        </PlotFrame>
      );
    }
  }

  const legend = view === 'split'
    ? <><span style={{ color: 'var(--c-data)' }}>● the 25 portfolios</span> · <span style={{ color: 'var(--c-factor)' }}>thick: market leg</span> · <span style={{ color: 'var(--c-error)' }}>upright: residual leg</span> · <span style={{ color: 'var(--c-return)' }}>– – total</span></>
    : <><span style={{ color: 'var(--c-return)' }}>dots: months</span> · <span style={{ color: 'var(--c-model)' }}>solid: OLS line</span> · <span>– – same slope through zero</span> · <span style={{ color: 'var(--c-error)' }}>red bar: alpha</span> · <span style={{ color: 'var(--c-data)' }}>● point of means</span></>;

  const readout = v && row ? (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>{legend}</p>
      <dl className="readout-grid">
        <dt>Ringed: {pick}</dt><dd>{describe(pick)}</dd>
        <dt><RichText>{'Beta $\\Model{\\hat\\beta_i}$'}</RichText></dt><dd style={{ color: 'var(--c-model)' }}>{num(row.beta)}</dd>
        {view === 'split' ? (
          <>
            <dt><RichText>{'Volatility $\\hat\\sigma_i$'}</RichText></dt><dd style={{ color: 'var(--c-return)' }}>{pct(row.totalVol)}</dd>
            <dt><RichText>{'Market leg $\\hat\\beta_i\\hat\\sigma_m$'}</RichText></dt><dd style={{ color: 'var(--c-factor)' }}>{pct(row.systematicVol)}</dd>
            <dt><RichText>{'Residual leg $\\hat\\sigma_{\\varepsilon,i}$'}</RichText></dt><dd style={{ color: 'var(--c-error)' }}>{pct(row.idiosyncraticVol)}</dd>
            <dt>CAPM premium: market leg × market Sharpe ratio {num(v.marketSharpe)}</dt><dd style={{ color: 'var(--c-model)' }}>{pct(row.prediction)}</dd>
            <dt><RichText>{'Average excess return $\\Data{\\bar R^e_i}$'}</RichText></dt><dd style={{ color: 'var(--c-data)' }}>{pct(12 * row.meanAsset)}</dd>
          </>
        ) : (
          <>
            <dt><RichText>{'Means $\\bar R^e_m$, $\\Data{\\bar R^e_i}$'}</RichText></dt><dd>{pct(row.meanMarket, 2)}, <span style={{ color: 'var(--c-data)' }}>{pct(row.meanAsset, 2)}</span> a month</dd>
            <dt><RichText>{'Same slope through zero at the means, $\\hat\\beta_i\\bar R^e_m$'}</RichText></dt><dd>{pct(row.beta * row.meanMarket, 2)} a month</dd>
            <dt><RichText>{'Alpha $\\Err{\\hat\\alpha_i}$, a month and ×12'}</RichText></dt><dd style={{ color: 'var(--c-error)' }}>{pct(row.alpha, 2)}, {pct(12 * row.alpha)} a year</dd>
          </>
        )}
      </dl>
    </>
  ) : <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;

  const ariaLabel = v && row
    ? view === 'split'
      ? `Scatter of the 25 size and book-to-market portfolios: the part of their volatility that moves with the market across, the residual part up. ${pick} (${describe(pick)}) has a market leg of ${pct(row.systematicVol)}, a residual leg of ${pct(row.idiosyncraticVol)} and a total volatility of ${pct(row.totalVol)}. The CAPM premium is the market leg times ${num(v.marketSharpe)}, ${pct(row.prediction)}; its average excess return was ${pct(12 * row.meanAsset)}.`
      : `Scatter of the ${v.s.dates.length} monthly excess returns of ${pick} against the market's, with the OLS line of slope ${num(row.beta)} and, dashed, the line through zero with the same slope. At the point of means the OLS line sits ${pct(row.alpha, 2)} a month from the dashed line: the alpha.`
    : 'One portfolio against the market. The data is loading.';

  return (
    <WidgetFrame
      title="What part of the risk does the market pay for?"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'split', label: 'risk split' },
            { value: 'monthly', label: 'monthly regression' },
          ]} />
          <Select label="Ringed portfolio" value={pick} onChange={setPick} options={(v?.s.names ?? ['ME1-BM1' as Portfolio]).map((name) => ({ value: name, label: `${name}: ${describe(name)}` }))} />
          {view === 'monthly' && (
            <Segmented label="Zoom" value={zoom} onChange={setZoom} options={[
              { value: 'all', label: 'all months' },
              { value: 'means', label: 'near the means' },
            ]} />
          )}
        </>
      }
      readout={readout}
      caption={`Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), ${v ? `${v.first} to ${v.last}` : PERIODS.post1963.label}. Excess returns over RF. The beta, alpha and residuals come from the OLS regression of each portfolio's monthly excess return on the market's. Volatilities are sample standard deviations ×√12, means ×12; the market's Sharpe ratio is its mean excess return over its volatility.`}
    />
  );
}
