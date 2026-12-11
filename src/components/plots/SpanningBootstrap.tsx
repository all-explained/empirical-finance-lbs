import { Line, Polygon } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BOOTSTRAP_SAMPLES, simulatedSpanning, spanningBootstrap, spanningRegression, type SpanningBootstrap as Bootstrap,
} from '../../lib/finance/spanning';
import { histogram } from '../../lib/stats/moments';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { SAMPLE_KINDS, SAMPLE_RANGES, shareAtOrAbove, useSpanningSamples, WORLD_SAMPLES, type SampleKind } from './spanningSample';

const HEIGHT = 300;
const BINS = 40;
const DEFAULT_SEED = 1;
const DEFAULT_PERSISTENCE = 0.98;

const VIEWS = ['world', 'bootstrap'] as const;
type View = (typeof VIEWS)[number];
const VIEW_NAMES: Record<View, string> = { world: 'Seeded world', bootstrap: 'Bootstrap on our data' };
const MATURITIES = ['2', '10'] as const;
type Maturity = (typeof MATURITIES)[number];
const SAMPLE_NAMES: Record<SampleKind, string> = { full: '1985–2025', shared: '1985–2007' };

const num = (v: number, digits = 3) => v.toFixed(digits);
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const pValue = (p: number) => (p < 0.001 ? '< 0.001' : p.toFixed(3));

/**
 * Chapter 45: the distribution of the R² gain from adding macro predictors to the yield-curve components, under the
 * spanning null, with the data's gain marked. Two views: a seeded world whose macro persistence the reader moves
 * (`simulatedSpanning`), and Bauer and Hamilton's bootstrap on gsw-zero-coupon and fred-macro-monthly
 * (`spanningBootstrap`). Each bootstrap takes one to two seconds, so it runs once per sample, maturity and seed and
 * is kept.
 */
export default function SpanningBootstrap() {
  const { samples, failed } = useSpanningSamples();
  const [view, setView] = useState<View>('world');
  const [maturity, setMaturity] = useState<Maturity>('10');
  const [sample, setSample] = useState<SampleKind>('full');
  const [persistence, setPersistence] = useState(DEFAULT_PERSISTENCE);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [boots, setBoots] = useState<Record<string, Bootstrap>>({});
  const n = Number(maturity) as 2 | 10;
  const key = `${sample}-${maturity}-${seed}`;

  const fit = useMemo(() => (samples ? spanningRegression(samples[sample], n) : null), [samples, sample, n]);
  const world = useMemo(
    () => (samples && view === 'world' ? simulatedSpanning(seed, { persistence }, { inputs: samples[sample], n, samples: WORLD_SAMPLES }) : null),
    [samples, view, seed, persistence, sample, n],
  );
  const boot = boots[key];
  // Paint "Bootstrapping…" first, then run the one-off computation.
  useEffect(() => {
    if (!samples || view !== 'bootstrap' || boot) return;
    const id = setTimeout(() => setBoots((b) => ({ ...b, [key]: spanningBootstrap(seed, samples[sample], n) })), 30);
    return () => clearTimeout(id);
  }, [samples, view, boot, key, seed, sample, n]);

  const shown = useMemo(() => {
    if (!fit) return null;
    if (view === 'world' && world) {
      return { gains: world.r2Gains, critical: world.critical, share: shareAtOrAbove(world.r2Gains, fit.r2Gain), count: WORLD_SAMPLES };
    }
    if (view === 'bootstrap' && boot) {
      return { gains: boot.r2Gains, critical: boot.r2GainCritical, share: boot.r2GainPValue, count: boot.samples };
    }
    return null;
  }, [fit, view, world, boot]);

  const bars = useMemo(() => {
    if (!shown || !fit) return null;
    const top = Math.max(...shown.gains, fit.r2Gain) * 1.08;
    const ticks = niceTicks(0, top, 5);
    const xMax = Math.max(ticks[ticks.length - 1], top);
    const { edges, counts } = histogram(shown.gains, BINS);
    const width = edges[1] - edges[0];
    const list = counts.map((c, i) => ({ left: edges[i], right: edges[i + 1], height: c / (shown.gains.length * width) }));
    return { list, xMax, ticks, yMax: Math.max(...list.map((b) => b.height)) * 1.7 };
  }, [shown, fit]);

  const where = `${n}-year bond, ${SAMPLE_RANGES[sample].first} to ${SAMPLE_RANGES[sample].last}`;
  const pending = view === 'bootstrap' && !boot;
  const message = failed ? 'The data did not load.' : !samples ? 'Loading the GSW curve and fred-macro-monthly…'
    : `Bootstrapping ${DEFAULT_BOOTSTRAP_SAMPLES.toLocaleString('en-US')} samples…`;

  const side = (x: number) => (bars && x > bars.xMax * 0.6 ? 'w' : 'e');
  const plot = bars && fit && shown ? (
    <PlotFrame
      x={[0, bars.xMax]}
      y={[0, bars.yMax]}
      height={HEIGHT}
      xTicks={bars.ticks}
      yTicks={[]}
      formatX={(v) => num(v, 2)}
      xLabel="R² gain from adding macro, ΔR²"
      yLabel="share of samples"
    >
      {bars.list.map((b, i) => (
        <Polygon key={i} points={[[b.left, 0], [b.right, 0], [b.right, b.height], [b.left, b.height]]}
          color="var(--c-prob)" fillOpacity={0.25} weight={1} />
      ))}
      <Line.Segment point1={[shown.critical, 0]} point2={[shown.critical, bars.yMax * 0.68]} color="var(--c-model)" weight={2.5} />
      <Label x={shown.critical} y={bars.yMax * 0.68} attach={side(shown.critical)} attachDistance={4} size={12} color="var(--c-model)">95th percentile</Label>
      <Line.Segment point1={[fit.r2Gain, 0]} point2={[fit.r2Gain, bars.yMax * 0.86]} color="var(--c-data)" weight={2.5} style="dashed" />
      <Label x={fit.r2Gain} y={bars.yMax * 0.86} attach={side(fit.r2Gain)} attachDistance={4} size={12} color="var(--c-data)">data</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{message}</p>
  );

  const source = view === 'world'
    ? `${WORLD_SAMPLES} samples of a seeded world with macro persistence ${num(persistence)}`
    : `${DEFAULT_BOOTSTRAP_SAMPLES.toLocaleString('en-US')} bootstrap samples of our data under the null`;

  return (
    <WidgetFrame
      title="How big an R² gain can chance produce?"
      ariaLabel={
        shown && fit
          ? `Histogram of the R² gain in ${source}, ${where}. The 95th percentile is ${num(shown.critical)}.`
            + ` The data's gain, ${num(fit.r2Gain)}, is marked by a dashed line; ${pct(shown.share)} of samples reach it.`
            + ` The asymptotic Wald p-value is ${pValue(fit.waldPValue)}.`
          : `Histogram of the R² gain under the spanning null. ${message}`
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={VIEWS.map((v) => ({ value: v, label: VIEW_NAMES[v] }))} />
          <Segmented label="Maturity" value={maturity} onChange={setMaturity} options={MATURITIES.map((m) => ({ value: m, label: `${m}-year bond` }))} />
          <Segmented label="Sample" value={sample} onChange={setSample} options={SAMPLE_KINDS.map((s) => ({ value: s, label: SAMPLE_NAMES[s] }))} />
          {view === 'world' && (
            <Slider label="Persistence of $\mathit{mac}_t$, a month" value={persistence} min={0} max={0.999} step={0.001} onChange={setPersistence} format={(v) => num(v)} />
          )}
          <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-prob)', display: 'block' }}>▮ bars: samples under the null</span>
            <span style={{ color: 'var(--c-data)', display: 'block' }}>– – dashed: the data's gain</span>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>— solid: 95th percentile</span>
          </p>
          {fit ? (
            <dl className="readout-grid">
              <dt><RichText>{`Data $\\Delta R^2$, ${n}-year`}</RichText></dt>
              <dd style={{ color: 'var(--c-data)' }}>{num(fit.r2Gain)}</dd>
              <dt>Samples at or above</dt>
              <dd>{shown && !pending ? pct(shown.share) : '…'}</dd>
              <dt>95th percentile</dt>
              <dd style={{ color: 'var(--c-model)' }}>{shown && !pending ? num(shown.critical) : '…'}</dd>
              <dt>Asymptotic p (Wald)</dt>
              <dd>{pValue(fit.waldPValue)}</dd>
              <dt>Null samples</dt>
              <dd>{(view === 'world' ? WORLD_SAMPLES : DEFAULT_BOOTSTRAP_SAMPLES).toLocaleString('en-US')}</dd>
              <dt>Seed</dt>
              <dd>{seed}</dd>
            </dl>
          ) : (
            <p>{message}</p>
          )}
        </>
      }
      caption={
        'Data: gsw-zero-coupon (Gürkaynak, Sack and Wright, Federal Reserve Board), 1- to 10-year zero yields, and fred-macro-monthly'
        + ' (CFNAI and CPI, from FRED). Months $t$ from 1985-11 to 2025-09 (455 returns) or to 2007-12 (252 returns, the months shared with'
        + ' Bauer & Hamilton). One-year excess returns, observed monthly, regressed on $\\Signal{\\mathit{PC}_t}$ and'
        + ' $\\Signal{\\mathit{mac}_t} = [\\mathit{gro}_t, \\mathit{infl}_t]\'$; the Wald test uses Hansen–Hodrick errors with 12 lags.'
        + ' Seeded world: the components follow the VAR(1) fitted to the data, returns move only with their shocks, and one'
        + ' independent AR(1) macro variable is added, so its gains come from one regressor where the data add two.'
        + ' Bootstrap: Bauer & Hamilton\'s simple bootstrap, with VAR(1)s for both sets of predictors and yields rebuilt from the components alone.'
      }
    />
  );
}
