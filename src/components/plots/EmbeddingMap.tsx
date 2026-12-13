import { Line, Polygon, useTransformContext, vec } from 'mafs';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useElementWidth } from './animation';
import {
  benchmarks, DEFAULT_NOISE, DEFAULT_TASTE_SPREAD, EMBEDDING_SEED, embeddingView, K, neighbours, NOISE_RANGE,
  TASTE_RANGE, type Benchmarks,
} from './embeddingSample';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

type View = 'map' | 'fit';

const HEIGHT = 340;
const PANEL = HEIGHT / 2;
const MARGIN_LEFT = 40;
/** PlotFrame's other margins: right 30, top 14, bottom 44. */
const MARGIN_X = MARGIN_LEFT + 30;
const MARGIN_Y = 14 + 44;
/** Milliseconds a setting must rest before the Fit view reruns its two benchmarks, which take about half a second. */
const BENCHMARK_DELAY = 200;
/** Below this plot width the R² bars carry no value labels, which would overlap; the y axis still reads them. */
const LABEL_WIDTH = 420;

/** One shape and one colour per planted cluster, so colour is never the only cue. */
const CLUSTER_STYLE = [
  { shape: 'circle', glyph: '●', color: 'var(--c-data)' },
  { shape: 'square', glyph: '■', color: 'var(--c-rf)' },
  { shape: 'triangle', glyph: '▲', color: 'var(--c-factor)' },
  { shape: 'diamond', glyph: '◆', color: 'var(--c-signal)' },
] as const;
const MODELS = [
  { key: 'embeddings', label: 'embeddings' },
  { key: 'characteristics', label: 'characteristics' },
  { key: 'placebo', label: 'placebo' },
] as const;

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${num(v * 100, digits)}%`;
/** Slider steps of 0.1 and 0.25 can land a hair off; keep the settings on their grid. */
const onGrid = (v: number) => Math.round(v * 100) / 100;

/** A cluster's marker at a data point, drawn in pixels so the shape keeps its size on any plot range. */
function Marker({ x, y, cluster, size = 5 }: { x: number; y: number; cluster: number; size?: number }) {
  const { viewTransform, userTransform } = useTransformContext();
  const [cx, cy] = vec.transform([x, y], vec.matrixMult(viewTransform, userTransform));
  const { shape, color } = CLUSTER_STYLE[cluster % CLUSTER_STYLE.length];
  const style = { fill: color, fillOpacity: 0.85, stroke: 'var(--bg)', strokeWidth: 0.8 };
  if (shape === 'circle') return <circle cx={cx} cy={cy} r={size} style={style} />;
  if (shape === 'square') return <rect x={cx - size * 0.9} y={cy - size * 0.9} width={size * 1.8} height={size * 1.8} style={style} />;
  const corners = shape === 'triangle'
    ? [[0, -1.2], [1.1, 0.8], [-1.1, 0.8]]
    : [[0, -1.3], [1.1, 0], [0, 1.3], [-1.1, 0]];
  return <polygon points={corners.map(([dx, dy]) => `${cx + dx * size},${cy + dy * size}`).join(' ')} style={style} />;
}

/** A ring around the chosen asset. */
function Ring({ x, y }: { x: number; y: number }) {
  const { viewTransform, userTransform } = useTransformContext();
  const [cx, cy] = vec.transform([x, y], vec.matrixMult(viewTransform, userTransform));
  return <circle cx={cx} cy={cy} r={10} style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 2 }} />;
}

/** A bar from 0 to `value`, centred on `at`. */
function Bar({ at, width, value, color, outline = false }: { at: number; width: number; value: number; color: string; outline?: boolean }) {
  const [left, right] = [at - width / 2, at + width / 2];
  return (
    <Polygon
      points={[[left, 0], [right, 0], [right, value], [left, value]]}
      color={color} fillOpacity={outline ? 0.12 : 0.75} weight={outline ? 2 : 1} strokeStyle={outline ? 'dashed' : 'solid'}
    />
  );
}

/**
 * Chapter 64: seeded investors and assets from assetEmbeddings.ts (Gabaix, Koijen, Richmond & Yogo 2024). "Map" shows
 * the fitted two-dimensional asset embeddings, with the chosen asset joined to its three nearest neighbours by cosine
 * similarity; "Fit" shows the share of the variance of log holdings that each dimension explains, and the
 * out-of-sample R² of the valuation and comovement benchmarks for the embeddings, the characteristics and a placebo.
 */
export default function EmbeddingMap({ initialView = 'map' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [asset, setAsset] = useState('0');
  const [noise, setNoise] = useState(DEFAULT_NOISE);
  const [taste, setTaste] = useState(DEFAULT_TASTE_SPREAD);
  const [seed, setSeed] = useState(EMBEDDING_SEED);
  const [ref, width] = useElementWidth<HTMLDivElement>();

  const model = useMemo(() => embeddingView(seed, noise, taste), [seed, noise, taste]);
  const { economy, fit, masked } = model;
  const chosen = Number(asset);
  const near = neighbours(model, chosen);
  const x = fit.embeddings;
  const twoDimensions = fit.share[0] + fit.share[1];

  // The benchmarks run only on the Fit view, once a setting has rested: dragging a slider stays smooth.
  const [scores, setScores] = useState<{ key: string; result: Benchmarks } | null>(null);
  const key = `${seed}:${noise}:${taste}`;
  useEffect(() => {
    if (view !== 'fit' || scores?.key === key) return;
    const id = setTimeout(() => setScores({ key, result: benchmarks(model) }), BENCHMARK_DELAY);
    return () => clearTimeout(id);
  }, [view, key, model, scores?.key]);
  const current = scores?.key === key ? scores.result : null;

  // One data unit is the same number of pixels across and up, so the angles that cosine similarity measures look right.
  const reach = 1.15 * Math.max(...x.flat().map(Math.abs));
  const w = Math.max(width - MARGIN_X, 1);
  const h = HEIGHT - MARGIN_Y;
  const unit = Math.max((2 * reach) / w, (2 * reach) / h);
  const xRange: [number, number] = [(-w * unit) / 2, (w * unit) / 2];
  const yRange: [number, number] = [(-h * unit) / 2, (h * unit) / 2];
  const [ax, ay] = x[chosen];
  const length = Math.hypot(ax, ay) || 1;
  const ray: [number, number] = [(ax / length) * reach * 1.5, (ay / length) * reach * 1.5];

  const mapPlot = width > 0 && (
    <PlotFrame
      x={xRange} y={yRange} height={HEIGHT} marginLeft={MARGIN_LEFT}
      xTicks={niceTicks(xRange[0], xRange[1], 5)} yTicks={niceTicks(yRange[0], yRange[1], 5)}
      formatX={(v) => num(v, 0)} formatY={(v) => num(v, 0)}
      xLabel="embedding dimension 1" yLabel="dimension 2"
    >
      <Line.Segment point1={[0, 0]} point2={ray} color="var(--text-muted)" weight={1} style="dashed" opacity={0.8} />
      {near.map((n) => (
        <Line.Segment key={n.index} point1={x[chosen] as [number, number]} point2={x[n.index] as [number, number]} color="var(--text)" weight={1.5} />
      ))}
      {x.map(([px, py], a) => <Marker key={a} x={px} y={py} cluster={economy.cluster[a]} />)}
      <Ring x={ax} y={ay} />
      <Label x={ax} y={ay} attach={ax >= 0 ? 'nw' : 'ne'} attachDistance={12} size={12}>{economy.assetNames[chosen]}</Label>
    </PlotFrame>
  );

  const shareBars = [
    { label: 'fixed effects', value: fit.fixedEffectShare, color: 'var(--text-muted)' },
    { label: 'dim. 1', value: fit.share[0], color: 'var(--c-model)' },
    { label: 'dim. 2', value: fit.share[1], color: 'var(--c-model)' },
  ];
  const r2 = current ? MODELS.flatMap((m) => [current.valuation.r2[m.key], current.comovement.r2[m.key]]) : [];
  const r2Low = Math.min(-0.1, ...r2.map((v) => v - 0.05));
  const fitPlot = (
    <>
      <PlotFrame
        x={[-0.6, 2.6]} y={[0, 1.15]} height={PANEL} marginLeft={MARGIN_LEFT}
        xTicks={[0, 1, 2]} yTicks={[0, 0.5, 1]} formatX={(v) => shareBars[v]?.label ?? ''} formatY={(v) => num(v * 100, 0)}
        yLabel="share of variance, %"
      >
        {shareBars.map((b, i) => <Bar key={b.label} at={i} width={0.55} value={b.value} color={b.color} />)}
        {shareBars.map((b, i) => <Label key={b.label} x={i} y={b.value} attach="n" attachDistance={4} size={12}>{pct(b.value)}</Label>)}
      </PlotFrame>
      <PlotFrame
        x={[-0.6, 2.6]} y={[r2Low, 1.15]} height={PANEL} marginLeft={MARGIN_LEFT}
        xTicks={[0, 1, 2]} yTicks={[0, 0.5, 1]} formatX={(v) => MODELS[v]?.label ?? ''} formatY={(v) => num(v, 1)}
        yLabel="out-of-sample R²" baseline={0}
      >
        {current ? MODELS.map((m, i) => (
          <g key={m.key}>
            <Bar at={i - 0.17} width={0.3} value={current.valuation.r2[m.key]} color="var(--c-model)" />
            <Bar at={i + 0.17} width={0.3} value={current.comovement.r2[m.key]} color="var(--c-model)" outline />
            {width >= LABEL_WIDTH && (
              <>
                <Label x={i - 0.17} y={Math.max(0, current.valuation.r2[m.key])} attach="n" attachDistance={4} size={11}>{num(current.valuation.r2[m.key])}</Label>
                <Label x={i + 0.17} y={Math.max(0, current.comovement.r2[m.key])} attach="n" attachDistance={4} size={11}>{num(current.comovement.r2[m.key])}</Label>
              </>
            )}
          </g>
        )) : <Label x={1} y={0.5} size={12} color="var(--text-muted)">computing the benchmarks…</Label>}
      </PlotFrame>
    </>
  );

  const clusterNames = economy.clusterNames.map((name, c) => `${CLUSTER_STYLE[c].glyph} ${name}`).join(', ');
  const ariaLabel = view === 'map'
    ? `Scatter of the fitted two-dimensional embeddings of ${x.length} assets, seed ${seed}, noise ${num(noise, 1)}, taste spread ${num(taste)}.`
      + ` Planted clusters by shape and colour: ${clusterNames}. ${economy.assetNames[chosen]} is ringed and joined to its three nearest neighbours: `
      + near.map((n) => `${economy.assetNames[n.index]} (cosine ${num(n.similarity, 3)})`).join(', ') + '.'
    : `Two bar charts. Top: share of the variance of log holdings explained by the fixed effects (${pct(fit.fixedEffectShare)}), dimension 1 (${pct(fit.share[0])}) and dimension 2 (${pct(fit.share[1])}).`
      + (current
        ? ` Bottom: out-of-sample R² of the valuation (solid) and comovement (dashed) benchmarks: ${MODELS.map((m) => `${m.label} ${num(current.valuation.r2[m.key])} and ${num(current.comovement.r2[m.key])}`).join('; ')}.`
        : ' Bottom: the benchmarks are being computed.');

  const assetOptions = economy.assetNames.map((name, a) => ({ value: String(a), label: name }));
  const newSeed = () => setSeed((s) => s + 1);

  return (
    <WidgetFrame
      title="Asset embeddings learned from holdings"
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT}
      plot={<div ref={ref}>{view === 'map' ? mapPlot : fitPlot}</div>}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'map', label: 'Map' },
            { value: 'fit', label: 'Fit' },
          ]} />
          <Select label="Asset" value={asset} onChange={setAsset} options={assetOptions} />
          <Slider
            label="Noise in holdings, SD of $\xi_{ia}$" value={noise} min={NOISE_RANGE.min} max={NOISE_RANGE.max} step={NOISE_RANGE.step}
            onChange={(v) => setNoise(onGrid(v))} format={(v) => num(v, 1)}
          />
          <Slider
            label="How much investors differ" value={taste} min={TASTE_RANGE.min} max={TASTE_RANGE.max} step={TASTE_RANGE.step}
            onChange={(v) => setTaste(onGrid(v))} format={(v) => (v === 0 ? '0 (identical)' : num(v))}
          />
          <Button onClick={newSeed}>New seed</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            {view === 'map' ? economy.clusterNames.map((name, c) => (
              <span key={name} style={{ color: CLUSTER_STYLE[c].color }}>{CLUSTER_STYLE[c].glyph} {name}</span>
            )) : (
              <>
                <span style={{ color: 'var(--c-model)' }}>solid: valuation</span>
                <span style={{ color: 'var(--c-model)' }}>dashed: comovement</span>
              </>
            )}
          </p>
          <dl className="readout-grid">
            <dt>Asset</dt>
            <dd>{economy.assetNames[chosen]}</dd>
            {near.map((n, k) => (
              <Fragment key={k}>
                <dt>{['Nearest', '2nd', '3rd'][k]} (cos)</dt>
                <dd>{economy.assetNames[n.index]}, {num(n.similarity, 3)}</dd>
              </Fragment>
            ))}
            <dt>{K} dims explain</dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(twoDimensions)}</dd>
            <dt>Masked stock ranked first</dt>
            <dd>{masked.ranks.filter((r) => r === 1).length} of {masked.ranks.length} funds</dd>
          </dl>
        </>
      }
      caption={`Simulated (seed ${seed}): ${economy.wealth.length} investors and ${x.length} assets in four planted clusters, with $K = ${K}$ embedding dimensions. A third of the investors hold every asset; the others hold their 15 favourites. The embeddings are fitted by eq. (4) with $\\eta_\\lambda = \\eta_x = 1$ and are fixed only up to a rotation, so the axes have no names. Cosine similarity compares directions from the origin (dashed ray). The masked test hides each test fund's second-largest position and ranks the candidates by cosine similarity to the mean embedding of what the fund still holds. The characteristics are four noisy observed proxies of the planted embeddings.`}
    />
  );
}
