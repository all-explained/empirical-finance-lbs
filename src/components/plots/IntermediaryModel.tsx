import { Line, Point, Polygon, Polyline } from 'mafs';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { usePrefersReducedMotion, useTweened } from './animation';
import { niceTicks } from './format';
import { DEFAULT_LOSS, DEFAULT_SEED, premiumCurve, SHARE_RANGE, SHOCK_YEARS, shockPath, START_SHARE } from './intermediarySample';
import { Label, PlotFrame } from './PlotFrame';

type View = 'premium' | 'shock';
const PANEL = 170;
const MONTHS = 12 * SHOCK_YEARS;
/** Milliseconds per month while playing. */
const TICK = 40;
const X_SHARE: [number, number] = [0, SHARE_RANGE[1]];
const X_TIME: [number, number] = [-1, SHOCK_YEARS];

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const years = (month: number) => (month / 12).toFixed(1);

/** Runs of consecutive constrained months, as [first, last] month indices. */
function constrainedRuns(flags: readonly boolean[]): [number, number][] {
  const runs: [number, number][] = [];
  flags.forEach((on, i) => {
    if (!on) return;
    const last = runs.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  });
  return runs;
}

/** A shaded band over x in [x0, x1] from y = 0 to top, the region where the constraint binds. */
const band = (x0: number, x1: number, top: number, key?: string) => (
  <Polygon key={key} points={[[x0, 0], [x1, 0], [x1, top], [x0, top]]} color="var(--text-muted)" fillOpacity={0.14} strokeOpacity={0} />
);

/**
 * Chapter 58: He & Krishnamurthy's intermediary economy. "Premium" plots the risk premium (with the approximation
 * γ w^I σ_R² dashed) and the Sharpe ratio against the capital share E/P, with the region where the equity constraint
 * binds shaded. "Shock" follows a seeded monthly path after intermediary equity loses part of the assets it holds.
 */
export default function IntermediaryModel({ initialView = 'premium' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [loss, setLoss] = useState(DEFAULT_LOSS);
  const [chiInput, setChi] = useState(4);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [month, setMonth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();
  // Re-solving the model takes about a tenth of a second, so the slider stays responsive while it runs.
  const chi = useDeferredValue(chiInput);

  const curve = useMemo(() => premiumCurve(chi), [chi]);
  const path = useMemo(() => shockPath(chi, loss, seed), [chi, loss, seed]);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setMonth((m) => {
      if (m >= MONTHS) { setPlaying(false); return m; }
      return m + 1;
    }), TICK);
    return () => clearInterval(id);
  }, [playing]);

  const t = Math.min(month, MONTHS);
  const now = {
    share: path.capitalShare[t], premium: path.riskPremium[t], sharpe: path.sharpe[t], constrained: path.constrained[t],
  };
  const cutoff = curve.cutoffShare;
  // useTweened can dip just below its start value on its first frame (GitHub issue 120); the clamps keep each axis positive.
  const premiumTop = Math.max(0.01, useTweened(1.1 * Math.max(...curve.premium)));
  const sharpeTop = Math.max(0.1, useTweened(1.1 * Math.max(...curve.sharpe)));
  // Headroom keeps each axis title clear of the path.
  const shareTop = Math.max(0.2, 1.3 * Math.max(...path.capitalShare));
  const pathPremiumTop = 1.4 * Math.max(path.before.riskPremium, ...path.riskPremium);
  const runs = constrainedRuns(path.constrained);
  const time = path.t;

  const timeBands = (top: number) => runs.map(([a, b]) => band(time[a], Math.min(SHOCK_YEARS, time[b] + 1 / 12), top, `b${a}`));
  const cursor = (top: number) => <Line.Segment point1={[t / 12, 0]} point2={[t / 12, top]} color="var(--text-muted)" weight={1} opacity={0.8} />;
  const series = (values: readonly number[], color: string) => {
    const all = values.map((v, i) => [time[i], v] as [number, number]);
    return (
      <>
        <Polyline points={all} color={color} weight={1.5} strokeOpacity={0.3} fillOpacity={0} />
        {t > 0 && <Polyline points={all.slice(0, t + 1)} color={color} weight={2.5} fillOpacity={0} />}
      </>
    );
  };

  const premiumPlot = (
    <>
      <PlotFrame
        x={X_SHARE} y={[0, premiumTop]} height={PANEL} xTicks={niceTicks(X_SHARE[0], X_SHARE[1], 5)} yTicks={niceTicks(0, premiumTop, 4)}
        formatX={(v) => pct(v, 0)} formatY={(v) => pct(v, 0)} marginLeft={44}
      >
        {band(0, cutoff, premiumTop)}
        {/* The curves are high at the left, so the axis title sits at the top right. */}
        <Label x={X_SHARE[1]} y={premiumTop} attach="sw" attachDistance={6} size={12} color="var(--c-return)">risk premium, % a year</Label>
        <Line.Segment point1={[cutoff, 0]} point2={[cutoff, premiumTop]} color="var(--text-muted)" weight={1.5} style="dashed" />
        <Label x={cutoff} y={premiumTop * 0.7} attach={cutoff > 0.2 ? 'w' : 'e'} attachDistance={6} size={12} color="var(--text-muted)">{`cut-off ${pct(cutoff)}`}</Label>
        {cutoff >= 0.05 && <Label x={cutoff / 2} y={0} attach="n" attachDistance={4} size={12} color="var(--text-muted)">binds</Label>}
        <Polyline points={curve.share.map((s, i) => [s, curve.approximate[i]])} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={curve.share.map((s, i) => [s, curve.premium[i]])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
        <Point x={START_SHARE} y={path.before.riskPremium} color="var(--c-return)" svgCircleProps={{ r: 6, style: { fill: 'none', stroke: 'var(--c-return)', strokeWidth: 2 } }} />
        <Point x={now.share} y={now.premium} color="var(--c-return)" svgCircleProps={{ r: 5 }} />
      </PlotFrame>
      <PlotFrame
        x={X_SHARE} y={[0, sharpeTop]} height={PANEL} xTicks={niceTicks(X_SHARE[0], X_SHARE[1], 5)} yTicks={niceTicks(0, sharpeTop, 4)}
        formatX={(v) => pct(v, 0)} formatY={(v) => num(v, 1)} marginLeft={44}
        xLabel={<tspan style={{ fill: 'var(--c-signal)' }}>capital share E/P</tspan>}
      >
        {band(0, cutoff, sharpeTop)}
        <Label x={X_SHARE[1]} y={sharpeTop} attach="sw" attachDistance={6} size={12} color="var(--c-return)">Sharpe ratio, a year</Label>
        <Line.Segment point1={[cutoff, 0]} point2={[cutoff, sharpeTop]} color="var(--text-muted)" weight={1.5} style="dashed" />
        <Polyline points={curve.share.map((s, i) => [s, curve.sharpe[i]])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
        <Point x={START_SHARE} y={path.before.sharpe} color="var(--c-return)" svgCircleProps={{ r: 6, style: { fill: 'none', stroke: 'var(--c-return)', strokeWidth: 2 } }} />
        <Point x={now.share} y={now.sharpe} color="var(--c-return)" svgCircleProps={{ r: 5 }} />
      </PlotFrame>
    </>
  );

  const shockPlot = (
    <>
      <PlotFrame
        x={X_TIME} y={[0, shareTop]} height={PANEL} xTicks={niceTicks(0, SHOCK_YEARS, 5)} yTicks={niceTicks(0, shareTop, 4)}
        formatY={(v) => pct(v, 0)} marginLeft={44}
        yLabel={<tspan style={{ fill: 'var(--c-signal)' }}>capital share E/P</tspan>}
      >
        {timeBands(shareTop)}
        <Line.Segment point1={[X_TIME[0], cutoff]} point2={[SHOCK_YEARS, cutoff]} color="var(--text-muted)" weight={1.5} style="dashed" />
        <Label x={SHOCK_YEARS} y={cutoff} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">{`cut-off ${pct(cutoff)}`}</Label>
        <Line.Segment point1={[X_TIME[0], START_SHARE]} point2={[0, START_SHARE]} color="var(--c-signal)" weight={2.5} />
        <Line.Segment point1={[0, START_SHARE]} point2={[0, now.share]} color="var(--c-signal)" weight={1} style="dashed" />
        {series(path.capitalShare, 'var(--c-signal)')}
        {cursor(shareTop)}
        <Point x={t / 12} y={now.share} color="var(--c-signal)" svgCircleProps={{ r: 4 }} />
      </PlotFrame>
      <PlotFrame
        x={X_TIME} y={[0, pathPremiumTop]} height={PANEL} xTicks={niceTicks(0, SHOCK_YEARS, 5)} yTicks={niceTicks(0, pathPremiumTop, 4)}
        formatY={(v) => pct(v, 0)} marginLeft={44} xLabel="years since the loss"
        yLabel={<tspan style={{ fill: 'var(--c-return)' }}>risk premium, % a year</tspan>}
      >
        {timeBands(pathPremiumTop)}
        <Line.Segment point1={[X_TIME[0], path.before.riskPremium]} point2={[0, path.before.riskPremium]} color="var(--c-return)" weight={2.5} />
        {series(path.riskPremium, 'var(--c-return)')}
        {cursor(pathPremiumTop)}
        <Point x={t / 12} y={now.premium} color="var(--c-return)" svgCircleProps={{ r: 4 }} />
      </PlotFrame>
    </>
  );

  const stepTo = (m: number) => { setPlaying(false); setMonth(Math.max(0, Math.min(MONTHS, m))); };
  const play = () => {
    if (reduced) { stepTo(MONTHS); return; }
    if (t >= MONTHS) setMonth(0);
    setPlaying((p) => !p);
  };
  const newSeed = () => { setPlaying(false); setSeed((s) => s + 1); };
  const bindsAt = (flag: boolean) => (flag ? 'binds' : 'slack');
  const constrainedMonths = path.constrained.filter(Boolean).length;

  return (
    <WidgetFrame
      title="When intermediaries run short of capital"
      ariaLabel={
        view === 'premium'
          ? `Two panels against the capital share E/P from 0 to 40%, with the multiplier χ = ${chiInput}. The equity constraint binds below a cut-off share of ${pct(cutoff)}, shaded. Top: the risk premium is nearly flat to the right of the cut-off and rises steeply to the left of it, to ${pct(Math.max(...curve.premium))} a year at E/P = 1%; a dashed curve shows the approximation γ times w^I times the return variance. Bottom: the Sharpe ratio has the same shape. A ring marks E/P = 15% before the loss and a dot the state ${years(t)} years after it, at E/P = ${pct(now.share)}.`
          : `Two panels over ${SHOCK_YEARS} years after intermediary equity loses ${pct(loss, 0)} of the assets it holds, from E/P = 15%, with seed ${seed} and χ = ${chiInput}. Shaded months are those in which the constraint binds: ${constrainedMonths} of ${MONTHS + 1}. Top: the capital share, with the cut-off at ${pct(cutoff)} dashed. Bottom: the risk premium, from ${pct(path.before.riskPremium, 2)} before the loss to ${pct(path.riskPremium[0], 2)} just after it. At ${years(t)} years the capital share is ${pct(now.share)} and the premium ${pct(now.premium, 2)}.`
      }
      plotHeight={2 * PANEL}
      plot={view === 'premium' ? premiumPlot : shockPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'premium', label: 'Premium' },
            { value: 'shock', label: 'Shock' },
          ]} />
          <Slider label="Equity loss, share of assets" value={loss} min={0} max={0.14} step={0.01} onChange={(v) => { stepTo(0); setLoss(v); }} format={(v) => `${(v * 100).toFixed(0)} pts`} color="var(--c-signal)" />
          <Slider label="Multiplier $\chi$" value={chiInput} min={1} max={12} step={1} onChange={setChi} format={String} />
          <Slider label="Years since the loss" value={t} min={0} max={MONTHS} onChange={stepTo} format={years} />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={play}>{reduced ? '⏭ Show all 20 years' : playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button onClick={newSeed}>New seed</Button>
          </div>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            {view === 'premium' ? (
              <>
                <span style={{ color: 'var(--c-return)' }}>— solid: exact</span> ·{' '}
                <span style={{ color: 'var(--c-model)' }}>– – dashed: <RichText>{'$\\gamma w^I_t\\sigma_{R,t}^2$'}</RichText></span> ·{' '}
              </>
            ) : (
              <><span style={{ color: 'var(--text-muted)' }}>– – dashed: cut-off</span> ·{' '}</>
            )}
            <span style={{ color: 'var(--text-muted)' }}>shaded: binds</span>
          </p>
          <dl className="readout-grid">
            <dt>Years since the loss</dt>
            <dd>{years(t)} (seed {seed})</dd>
            <dt><RichText>{'Capital share $E_t/P_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-signal)' }}>{pct(now.share)}</dd>
            <dt>Constraint</dt>
            <dd>{bindsAt(now.constrained)}</dd>
            <dt>Risk premium</dt>
            <dd style={{ color: 'var(--c-return)' }}>{pct(now.premium, 2)} a year</dd>
            <dt>Sharpe ratio</dt>
            <dd style={{ color: 'var(--c-return)' }}>{num(now.sharpe)} a year</dd>
            <dt>Cut-off share</dt>
            <dd>{pct(cutoff)}</dd>
          </dl>
        </>
      }
      caption={`Simulated: He & Krishnamurthy (2013), Table 2's parameters ($\\gamma = 2$, $\\omega_{\\text{bond}} = 0.6$, $\\mu_d = 1.84\\%$, $\\sigma_d = 9\\%$, $-\\log\\delta = 5\\%$, $\\iota = 1.3$), with the multiplier $\\chi$ set by the slider. Rates are a year. The loss takes $E_t/P_t$ from 15% down by the slider's points; then the economy runs monthly with shocks from seed ${seed} (normalRng). The constraint binds when $E_t/P_t < (1 - \\omega_{\\text{bond}})/(1 + \\chi - \\omega_{\\text{bond}})$.`}
    />
  );
}
