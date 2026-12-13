import { Line, Point, Polygon, Polyline } from 'mafs';
import { Fragment, useMemo, useState } from 'react';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { WidgetFrame } from '../ui/WidgetFrame';
import { DEMAND_DEFAULTS, demandView, INVESTORS, SHOCK_RANGE, XI0_RANGE } from './demandSystemSample';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

type View = 'demand' | 'shock';

const HEIGHT = 340;
const PANEL = HEIGHT / 2;
const ASSETS = 8;
/** Line styles that tell the investors apart without colour, in INVESTORS order. */
const DASH = ['2 4', '8 5', '12 4 2 4'];
const SHORT = ['trader', 'picker', 'fund'];

const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const signed = (v: number, digits = 3) => `${v > 0 ? '+' : ''}${num(v, digits)}`;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
/** Slider steps of 0.05 and 0.02 can land a hair off; keep the values on their grid. */
const onGrid = (v: number) => Math.round(v * 100) / 100;
/** Widen a range by `below` and `above` of its span; the extra room keeps the axis title clear of the data. */
const pad = ([lo, hi]: [number, number], below = 0.08, above = below): [number, number] => {
  const span = hi - lo || 0.01;
  return [lo - span * below, hi + span * above];
};

/**
 * Chapter 61: three investors with characteristics-based demand (Koijen & Yogo 2019) for eight assets. "Demand" draws
 * each investor's demand curve for the chosen asset and the aggregate curve against the supply line; "Shock" raises the
 * float of that asset and shows every asset's log price before and after, and the change that the asset's own
 * aggregate elasticity alone predicts. Everything comes from demandSystem.ts through demandSystemSample.ts.
 */
export default function DemandSystem({ initialView = 'demand' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [shock, setShock] = useState<number>(DEMAND_DEFAULTS.shock);
  const [xi0, setXi0] = useState(DEMAND_DEFAULTS.xi0);
  const [asset, setAsset] = useState<number>(DEMAND_DEFAULTS.asset);
  const [seed, setSeed] = useState(DEMAND_DEFAULTS.seed);

  const model = useMemo(() => demandView(xi0, seed, asset, shock), [xi0, seed, asset, shock]);
  const { before, after, change, elasticityOnly, curves } = model;
  const reset = () => {
    setShock(DEMAND_DEFAULTS.shock); setXi0(DEMAND_DEFAULTS.xi0); setAsset(DEMAND_DEFAULTS.asset); setSeed(DEMAND_DEFAULTS.seed);
  };
  const name = `asset ${asset + 1}`;
  const float = model.supply + shock;

  // Demand view: log shares held across, log price up, so the supply line is vertical.
  const held = curves.all.map(([q]) => q);
  curves.each.forEach((curve) => curve?.forEach(([q]) => held.push(q)));
  const qRange = pad(extent([...held, model.supply, float]), 0.3, 0.08);
  const pRange = pad(extent([...curves.all.map(([, p]) => p), after[asset]]));
  const demandPlot = (
    <PlotFrame
      x={qRange} y={pRange} height={HEIGHT}
      xTicks={niceTicks(qRange[0], qRange[1], 5)} yTicks={niceTicks(pRange[0], pRange[1], 5)}
      formatX={(v) => num(v, 1)} formatY={(v) => num(v, 1)}
      xLabel={`log shares held of ${name}`} yLabel="log price" marginLeft={40}
    >
      {curves.each.map((curve, i) => curve && (
        <g key={INVESTORS[i]}>
          <Polyline points={curve} color="var(--text-muted)" weight={2} fillOpacity={0} svgPolylineProps={{ style: { strokeDasharray: DASH[i] } }} />
          <Label x={curve[0][0]} y={curve[0][1]} attach="ne" attachDistance={4} size={12} color="var(--text-muted)">{SHORT[i]}</Label>
        </g>
      ))}
      <Polyline points={curves.all} color="var(--c-model)" weight={3} fillOpacity={0} />
      <Label x={curves.all[0][0]} y={curves.all[0][1]} attach="ne" attachDistance={4} size={12} color="var(--c-model)">all</Label>
      <Line.Segment point1={[model.supply, pRange[0]]} point2={[model.supply, pRange[1]]} color="var(--text)" weight={1.5} />
      <Line.Segment point1={[float, pRange[0]]} point2={[float, pRange[1]]} color="var(--text)" weight={1.5} style="dashed" />
      <Point x={model.supply} y={before[asset]} color="var(--c-model)" svgCircleProps={{ r: 6, style: { fill: 'none', stroke: 'var(--c-model)', strokeWidth: 2 } }} />
      <Point x={float} y={after[asset]} color="var(--c-model)" svgCircleProps={{ r: 5 }} />
    </PlotFrame>
  );

  // Shock view: every asset's log price before and after (top), and the change in log points (bottom).
  const xs: [number, number] = [0.4, ASSETS + 0.6];
  const assetTicks = Array.from({ length: ASSETS }, (_, n) => n + 1);
  const levelRange = pad(extent([...before, ...after]), 0.12, 0.35);
  const changes = [...change, elasticityOnly[asset], 0];
  const changeRange = pad(extent(changes), 0.15, 0.35);
  const shockPlot = (
    <>
      <PlotFrame
        x={xs} y={levelRange} height={PANEL} xTicks={assetTicks} yTicks={niceTicks(levelRange[0], levelRange[1], 4)}
        formatY={(v) => num(v, 1)} yLabel="log price" marginLeft={40}
      >
        {before.map((p, n) => (
          <g key={n}>
            <Line.Segment point1={[n + 1, p]} point2={[n + 1, after[n]]} color="var(--c-model)" weight={2} />
            <Point x={n + 1} y={p} color="var(--text-muted)" svgCircleProps={{ r: 5, style: { fill: 'none', stroke: 'var(--text-muted)', strokeWidth: 2 } }} />
            <Point x={n + 1} y={after[n]} color="var(--c-model)" svgCircleProps={{ r: 3.5 }} />
          </g>
        ))}
      </PlotFrame>
      <PlotFrame
        x={xs} y={changeRange} height={PANEL} xTicks={assetTicks} yTicks={niceTicks(changeRange[0], changeRange[1], 4)}
        formatY={(v) => num(v, 2)} xLabel="asset" yLabel="change in log price" baseline={0} marginLeft={40}
      >
        {change.map((c, n) => (
          <Polygon key={n} points={[[n + 0.7, 0], [n + 1.3, 0], [n + 1.3, c], [n + 0.7, c]]} color="var(--c-model)" fillOpacity={n === asset ? 0.6 : 0.3} weight={1} />
        ))}
        <Line.Segment point1={[asset + 0.55, elasticityOnly[asset]]} point2={[asset + 1.45, elasticityOnly[asset]]} color="var(--text)" weight={2} style="dashed" />
      </PlotFrame>
    </>
  );

  const holders = INVESTORS.map((who, i) => `${who} ${pct(model.holdings[i])}`).join(', ');
  const aria = view === 'demand'
    ? `Demand curves for ${name}: log price against log shares held, with the other prices at their clearing values. The aggregate curve (solid) sums the investors' curves (dashed and dotted) and crosses the supply line at a log price of ${num(before[asset])}. A float shock of ${signed(shock, 2)} moves the supply line, and the price to ${num(after[asset])}. Holders: ${holders}.`
    : `Log prices of the eight assets before (hollow) and after (filled) a float shock of ${signed(shock, 2)} to ${name}, and the changes as bars. Asset ${asset + 1} moves by ${signed(change[asset])}; its own aggregate elasticity of ${num(model.elasticity)} alone predicts ${signed(elasticityOnly[asset])}.`;

  return (
    <WidgetFrame
      title="Three investors, one market"
      ariaLabel={aria}
      plotHeight={HEIGHT}
      plot={view === 'demand' ? demandPlot : shockPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'demand', label: 'Demand' },
            { value: 'shock', label: 'Shock' },
          ]} />
          <Slider
            label="Float shock, log shares" value={shock} min={SHOCK_RANGE.min} max={SHOCK_RANGE.max} step={SHOCK_RANGE.step}
            onChange={(v) => setShock(onGrid(v))} format={(v) => signed(v, 2)}
          />
          <Slider
            label="Trader's $\xi_{0,1}$" value={xi0} min={XI0_RANGE.min} max={XI0_RANGE.max} step={XI0_RANGE.step}
            onChange={(v) => setXi0(onGrid(v))} format={(v) => num(v, 2)}
          />
          <Select
            label="Shocked asset" value={String(asset)} onChange={(v) => setAsset(Number(v))}
            options={Array.from({ length: ASSETS }, (_, n) => ({ value: String(n), label: `Asset ${n + 1}` }))}
          />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
            <Button onClick={reset}>Reset</Button>
          </div>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            {view === 'demand' ? (
              <>
                <span style={{ color: 'var(--c-model)' }}>— thick: all investors</span>
                <span style={{ color: 'var(--text-muted)' }}>dotted, dashed: each</span>
                <span>vertical: supply, dashed after</span>
              </>
            ) : (
              <>
                <span style={{ color: 'var(--text-muted)' }}>○ before</span>
                <span style={{ color: 'var(--c-model)' }}>● after</span>
                <span>– – elasticity alone</span>
              </>
            )}
          </p>
          <dl className="readout-grid">
            <dt>Seed</dt>
            <dd>{seed}</dd>
            <dt>{`Δ log price, ${name}`}</dt>
            <dd style={{ color: 'var(--c-model)' }}>{signed(change[asset])}</dd>
            <dt>Δ log price, own elasticity alone</dt>
            <dd>{signed(elasticityOnly[asset])}</dd>
            <dt>{`Aggregate elasticity, ${name}`}</dt>
            <dd>{num(model.elasticity)}</dd>
            <dt>Solver steps</dt>
            <dd>{model.steps}</dd>
            {INVESTORS.map((who, i) => (
              <Fragment key={who}>
                <dt>{`Held by ${SHORT[i]}`}</dt>
                <dd>{model.holdings[i] > 0 ? pct(model.holdings[i]) : '0%, outside'}</dd>
              </Fragment>
            ))}
          </dl>
        </>
      }
      caption={`Simulated (seed ${seed}): Koijen & Yogo's characteristics-based demand for eight assets, one characteristic and three investors: the elastic trader with $\\xi_{0,1}$ on the slider (assets 1–5, wealth 30), the stock picker with $\\xi_{0,2} = 0.5$ (assets 4–8, wealth 30) and the broad fund with $\\xi_{0,3} = 0.7$ (all eight, wealth 40). New seed redraws latent demand; the market re-clears on every change. The shock raises the shares investors must hold (the float) by the slider's log amount; shares outstanding in market equity stay put. Curves hold the other prices at their values before the shock.`}
    />
  );
}
