import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText, Tex } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { annualMoments, capmSample, MIX_ASSETS, mixView, PERIODS, useCapmData } from './capmSample';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

export type TwoAssetMixView = 'grid' | 'curve';
const HEIGHT = 330;
const W_MIN = -1.5;
const W_MAX = 2.5;
const CURVE_W = Array.from({ length: 161 }, (_, i) => W_MIN + (i / 160) * (W_MAX - W_MIN));
const X_MAX = 0.6;
const Y: [number, number] = [-0.15, 0.35];
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
// A variance in decimals a year, shown in squared percent: 0.0190 is 190 %².
const pct2 = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v * 1e4).toFixed(0)}`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const CODES = ['SG', 'SV'];

/**
 * Chapter 7: a mix of small growth and small value, the hook's two portfolios, 1963–2026.
 * "grid" (7.1)–(7.2): the four terms w_i w_j Σ_ij of w'Σw as squares whose areas are the terms; a negative term is
 * an outline. "curve" (7.2)–(7.3): every mix as a point of volatility and expected excess return, the straight chord
 * a correlation of one would give, and the steepest line from the origin, which touches the curve at the two
 * assets' tangency portfolio.
 */
export default function TwoAssetMix({ initialView = 'grid' }: { initialView?: TwoAssetMixView }) {
  const { data, failed } = useCapmData();
  const [view, setView] = useState<TwoAssetMixView>(initialView);
  const [w, setW] = useState(0.5);
  const [corr, setCorr] = useState<number | null>(null);

  const base = useMemo(() => {
    if (!data) return null;
    const s = capmSample(data.ff3, data.ff25, PERIODS.post1963.start);
    const m = annualMoments(s, MIX_ASSETS);
    const meanExcess = [m.mean[0] - m.rf, m.mean[1] - m.rf] as [number, number];
    const vol = [Math.sqrt(m.Sigma[0][0]), Math.sqrt(m.Sigma[1][1])] as [number, number];
    return { meanExcess, vol, corr: m.Sigma[0][1] / (vol[0] * vol[1]), first: s.dates[0].slice(0, 7), last: s.dates.at(-1)!.slice(0, 7) };
  }, [data]);

  // Until the reader moves the slider, the correlation is the sample's own, unrounded.
  const rho = corr ?? (base ? base.corr : 0);
  const mix = base ? mixView(base.meanExcess, base.vol, rho, w) : null;
  const curve = useMemo(() => (base ? CURVE_W.map((x) => mixView(base.meanExcess, base.vol, rho, x)) : []), [base, rho]);

  const legend = view === 'grid'
    ? <><span>filled square: a positive term</span> · <span>dashed outline: a negative term</span> · <span>area ∝ size</span></>
    : <><span style={{ color: 'var(--c-return)' }}>solid curve: every mix · ● the two assets · ○ your mix</span> · <span style={{ color: 'var(--text-muted)' }}>– – chord: correlation 1</span> · <span style={{ color: 'var(--c-model)' }}>– – steepest line · ● tangency</span></>;

  let plot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  if (base && mix) {
    if (view === 'grid') {
      const biggest = Math.max(...mix.terms.flat().map(Math.abs), 1e-9);
      const cell = 120;
      const x0 = 60;
      const y0 = 34;
      const side = (v: number) => (cell - 12) * Math.sqrt(Math.abs(v) / biggest);
      const labels: { x: number; y: number; tex: string }[] = [
        { x: x0 + cell / 2, y: 16, tex: `w_{\\text{SG}} = ${num(1 - w)}` },
        { x: x0 + 1.5 * cell + 8, y: 16, tex: `w_{\\text{SV}} = ${num(w)}` },
        { x: 30, y: y0 + cell / 2, tex: '\\text{SG}' },
        { x: 30, y: y0 + 1.5 * cell + 8, tex: '\\text{SV}' },
      ];
      plot = (
        <div style={{ position: 'relative', width: '100%', maxWidth: 360, margin: '0 auto', aspectRatio: '320 / 300' }}>
          <svg viewBox="0 0 320 300" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
            {[0, 1].map((i) => [0, 1].map((j) => {
              const cx = x0 + j * (cell + 8) + cell / 2;
              const cy = y0 + i * (cell + 8) + cell / 2;
              const v = mix.terms[i][j];
              const a = side(v);
              return (
                <g key={`${i}${j}`}>
                  <rect x={cx - cell / 2} y={cy - cell / 2} width={cell} height={cell} style={{ fill: 'none', stroke: 'var(--grid)', strokeWidth: 1.5 }} />
                  <rect x={cx - a / 2} y={cy - a / 2} width={a} height={a} style={v >= 0
                    ? { fill: i === j ? 'var(--text-muted)' : 'var(--c-return)', fillOpacity: 0.35, stroke: i === j ? 'var(--text-muted)' : 'var(--c-return)', strokeWidth: 1.5 }
                    : { fill: 'none', stroke: 'var(--c-return)', strokeWidth: 2, strokeDasharray: '5 4' }} />
                </g>
              );
            }))}
          </svg>
          {labels.map((l, k) => (
            <span key={k} className="diagram-label" style={{ left: `${(l.x / 320) * 100}%`, top: `${(l.y / 300) * 100}%`, transform: 'translate(-50%, -50%)' }}><Tex>{l.tex}</Tex></span>
          ))}
          {[0, 1].map((i) => [0, 1].map((j) => (
            <span key={`v${i}${j}`} className="diagram-label" style={{ left: `${((x0 + j * (cell + 8) + cell / 2) / 320) * 100}%`, top: `${((y0 + i * (cell + 8) + cell - 14) / 300) * 100}%`, transform: 'translate(-50%, -50%)', fontSize: '0.85rem' }}>
              <Tex>{`${i === j ? `w_{\\text{${CODES[i]}}}^2\\sigma_{\\text{${CODES[i]}}}^2` : '\\text{cov term}'} = ${pct2(mix.terms[i][j])}`}</Tex>
            </span>
          )))}
        </div>
      );
    } else {
      const t = mix.tangency;
      const lineEnd = t ? Math.min(X_MAX, (Y[1] * 0.92) / t.sharpe) : 0;
      const touch = t ? mixView(base.meanExcess, base.vol, rho, t.weights[1]) : null;
      plot = (
        <PlotFrame x={[0, X_MAX]} y={Y} height={HEIGHT} xTicks={niceTicks(0, X_MAX, 6)} yTicks={niceTicks(Y[0], Y[1], 5).filter((v) => v < Y[1])}
          formatX={(v) => pct(v, 0)} formatY={(v) => pct(v, 0)} xLabel="volatility σ, % a year"
          yLabel={<tspan style={{ fill: 'var(--c-return)' }}>expected excess return, % a year</tspan>} marginLeft={44} baseline={0}>
          <Polyline points={curve.filter((p) => p.volatility <= X_MAX).map((p) => [p.volatility, p.mean] as [number, number])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
          <Line.Segment point1={[base.vol[0], base.meanExcess[0]]} point2={[base.vol[1], base.meanExcess[1]]} color="var(--text-muted)" weight={1.5} style="dashed" />
          {t && <Line.Segment point1={[0, 0]} point2={[lineEnd, t.sharpe * lineEnd]} color="var(--c-model)" weight={2} style="dashed" />}
          {[0, 1].map((i) => (
            <g key={i}>
              <Point x={base.vol[i]} y={base.meanExcess[i]} color="var(--c-return)" svgCircleProps={{ r: 5 }} />
              <Label x={base.vol[i]} y={base.meanExcess[i]} attach={i === 0 ? 'se' : 'e'} attachDistance={8} size={12} color="var(--text-muted)">{CODES[i]}</Label>
            </g>
          ))}
          {touch && touch.volatility <= X_MAX && touch.mean <= Y[1] && (
            <>
              <Point x={touch.volatility} y={touch.mean} color="var(--c-model)" svgCircleProps={{ r: 6 }} />
              <Label x={touch.volatility} y={touch.mean} attach="se" attachDistance={10} size={12} color="var(--c-model)">tangency</Label>
            </>
          )}
          {mix.volatility <= X_MAX && mix.mean >= Y[0] && mix.mean <= Y[1] && (
            <Point x={mix.volatility} y={mix.mean} color="var(--c-return)" svgCircleProps={{ r: 7, style: { fill: 'var(--bg-inset)', stroke: 'var(--c-return)', strokeWidth: 2.5 } }} />
          )}
        </PlotFrame>
      );
    }
  }

  const readout = base && mix ? (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>{legend}</p>
      <dl className="readout-grid">
        <dt><RichText>{'Weights $w_{\\text{SG}}$, $w_{\\text{SV}}$'}</RichText></dt><dd>{pct(1 - w, 0)}, {pct(w, 0)}</dd>
        {view === 'grid' ? (
          <>
            <dt><RichText>{'Sum of the four terms $\\sigma_p^2 = \\vv{w}\'\\mm\\Sigma\\vv{w}$'}</RichText></dt><dd>{pct2(mix.variance)} %²</dd>
            <dt><RichText>{'Volatility $\\sigma_p$'}</RichText></dt><dd>{pct(mix.volatility)}</dd>
            <dt>With correlation 1 (no diversification)</dt><dd>{pct(Math.abs((1 - w) * base.vol[0] + w * base.vol[1]))}</dd>
          </>
        ) : (
          <>
            <dt><RichText>{'Expected excess return $\\mu^e_p$'}</RichText></dt><dd style={{ color: 'var(--c-return)' }}>{pct(mix.mean)}</dd>
            <dt><RichText>{'Volatility $\\sigma_p$'}</RichText></dt><dd>{pct(mix.volatility)}</dd>
            <dt>Sharpe ratio of the mix</dt><dd>{num(mix.sharpe)}</dd>
            <dt>Steepest line: Sharpe ratio, weight in SV</dt>
            <dd style={{ color: 'var(--c-model)' }}>{mix.tangency ? `${num(mix.tangency.sharpe)}, ${pct(mix.tangency.weights[1], 0)}` : 'none'}</dd>
          </>
        )}
        <dt>Correlation of SG and SV</dt><dd>{num(rho)}{corr === null ? ' (data)' : ''}</dd>
      </dl>
    </>
  ) : <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;

  const ariaLabel = base && mix
    ? view === 'grid'
      ? `A two by two grid for ${pct(1 - w, 0)} in small growth and ${pct(w, 0)} in small value, correlation ${num(rho)}. The cells are the terms of the portfolio variance: ${pct2(mix.terms[0][0])} and ${pct2(mix.terms[1][1])} squared percent on the diagonal, ${pct2(mix.terms[0][1])} twice off it. They add up to ${pct2(mix.variance)}, a volatility of ${pct(mix.volatility)}.`
      : `Expected excess return against volatility for every mix of small growth and small value with correlation ${num(rho)}. The curve bends left of the straight chord between the two assets. Your mix has volatility ${pct(mix.volatility)} and mean ${pct(mix.mean)}.${mix.tangency ? ` The steepest line from the origin touches the curve at a weight of ${pct(mix.tangency.weights[1], 0)} in small value, with Sharpe ratio ${num(mix.tangency.sharpe)}.` : ''}`
    : 'A mix of two portfolios. The data is loading.';

  return (
    <WidgetFrame
      title="Mixing two portfolios"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'grid', label: 'variance grid' },
            { value: 'curve', label: 'all mixes' },
          ]} />
          <Slider label="Weight in small value $w_{\text{SV}}$" value={w} min={W_MIN} max={W_MAX} step={0.01} onChange={setW} format={(v) => pct(v, 0)} color="var(--c-return)" />
          <Slider label="Correlation" value={rho} min={-0.99} max={0.99} step={0.01} onChange={setCorr} format={(v) => num(v)} />
          <Button onClick={() => setCorr(null)} disabled={corr === null}>Back to the data's correlation</Button>
        </>
      }
      readout={readout}
      caption={`Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), ${base ? `${base.first} to ${base.last}` : PERIODS.post1963.label}. SG = small growth (ME1-BM1), SV = small value (ME1-BM5). Expected excess returns are sample means ×12, volatilities sample standard deviations ×√12; the correlation slider changes only the covariance. The weight in small growth is one minus the weight in small value; a negative weight is a short sale. Variances in squared percent a year.`}
    />
  );
}
