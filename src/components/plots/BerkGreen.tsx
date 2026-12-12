import { Line, Point, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { exitBelief } from '../../lib/finance/fundFlows';
import { invCdf } from '../../lib/math/normal';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { usePrefersReducedMotion } from './animation';
import {
  DEFAULT_SEED, DEFAULT_SKILL, FLOW_RETURNS, flowCurves, fundParams, fundYears, OPEN_YEAR, WIDGET_GRID, YEARS,
} from './berkGreenSample';
import { clamp, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';

type View = 'fund' | 'flows';

const SKILL_HEIGHT = 170;
const SIZE_HEIGHT = 140;
const NET_HEIGHT = 170;
const HEIGHT = SKILL_HEIGHT + SIZE_HEIGHT + NET_HEIGHT;
const X: [number, number] = [0, YEARS];
const X_TICKS = niceTicks(0, YEARS, 6);
const SKILL_RANGE: [number, number] = [-0.1, 0.25];
/** Net returns beyond ±12% a year sit on the edge of the bottom panel, faded. */
const NET_RANGE: [number, number] = [-0.12, 0.12];
const FLOW_X: [number, number] = [-0.5, 0.5];
const FLOW_Y: [number, number] = [-1.05, 2.5];
const AGE_STYLE: Record<number, { weight: number; dashed: boolean }> = {
  2: { weight: 3, dashed: false },
  5: { weight: 2.5, dashed: true },
  10: { weight: 1.5, dashed: false },
  20: { weight: 1.5, dashed: true },
};
/** Milliseconds per year while playing. */
const TICK = 600;
const Z = invCdf(0.975);

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const signed = (v: number, digits = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const millions = (v: number) => `$${v.toFixed(1)} million`;

/**
 * Chapter 55: one seeded fund in Berk & Green's economy, year by year, and the cross-section of flows by age. The
 * manager's true skill α is fixed by a slider; investors start from the prior N(α_0, τ_0²), learn α from the fund's
 * returns, and move money until the next year's expected net return is zero. Everything is computed by fundFlows.ts
 * through berkGreenSample.ts.
 */
export default function BerkGreen({ initialView = 'fund', initialYear = OPEN_YEAR }: { initialView?: View; initialYear?: number }) {
  const [view, setView] = useState<View>(initialView);
  const [alpha, setAlpha] = useState(DEFAULT_SKILL);
  const [fee, setFee] = useState(0.015);
  const [priorSd, setPriorSd] = useState(0.06);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [year, setYear] = useState(initialYear);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();

  const params = useMemo(() => fundParams(fee, priorSd), [fee, priorSd]);
  const { path, rows } = useMemo(() => fundYears(seed, params, alpha), [seed, params, alpha]);
  const curves = useMemo(() => (view === 'flows' ? flowCurves(params, FLOW_RETURNS, WIDGET_GRID) : null), [view, params]);
  const last = rows.length - 1;
  const t = Math.min(year, last);
  const now = rows[t];
  const floor = exitBelief(params);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setYear((y) => {
      if (y >= last) { setPlaying(false); return y; }
      return y + 1;
    }), TICK);
    return () => clearInterval(id);
  }, [playing, last]);

  const shown = rows.slice(0, t + 1);
  // The size axis covers the whole path, so it does not jump while the years play.
  const sizeTop = 1.05 * Math.max(30, ...rows.map((r) => r.size));
  const sizeTicks = niceTicks(0, sizeTop, 3);
  const sizeRange: [number, number] = [0, sizeTop];
  const years = shown.filter((r) => r.netReturn !== null);

  const fundPlot = (
    <>
      <PlotFrame
        x={X}
        y={SKILL_RANGE}
        height={SKILL_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[-0.1, 0, 0.1, 0.2]}
        formatY={(v) => pct(v, 0)}
        yLabel="skill, % a year"
        baseline={0}
      >
        <Polygon
          points={[
            ...shown.map((r) => [r.t, clamp(r.belief + Z * r.beliefSd, ...SKILL_RANGE)] as [number, number]),
            ...shown.map((r) => [r.t, clamp(r.belief - Z * r.beliefSd, ...SKILL_RANGE)] as [number, number]).reverse(),
          ]}
          color="var(--c-model)"
          fillOpacity={0.18}
          strokeOpacity={0}
        />
        <Line.Segment point1={[0, floor]} point2={[YEARS, floor]} color="var(--text-muted)" weight={1} style="dashed" />
        <Label x={YEARS} y={floor} attach="nw" attachDistance={3} size={11} color="var(--text-muted)">closes below</Label>
        <Line.Segment point1={[0, alpha]} point2={[YEARS, alpha]} color="var(--c-error)" weight={2} style="dashed" />
        <Label x={YEARS} y={alpha} attach="nw" attachDistance={4} size={12} color="var(--c-error)">true skill</Label>
        <Polyline points={shown.map((r) => [r.t, r.belief])} color="var(--c-model)" weight={2.5} fillOpacity={0} />
        <Point x={t} y={clamp(now.belief, ...SKILL_RANGE)} color="var(--c-model)" />
        <Label x={t} y={clamp(now.belief, ...SKILL_RANGE)} attach={t > YEARS / 2 ? 'sw' : 'se'} attachDistance={8} size={12} color="var(--c-model)">belief</Label>
      </PlotFrame>
      <PlotFrame
        x={X}
        y={sizeRange}
        height={SIZE_HEIGHT}
        xTicks={X_TICKS}
        yTicks={sizeTicks}
        formatY={(v) => `$${v}`}
        yLabel="size, $ million"
      >
        {shown.map((r) => (
          <g key={r.t}>
            <Polygon points={[[r.t - 0.35, 0], [r.t + 0.35, 0], [r.t + 0.35, r.active], [r.t - 0.35, r.active]]} color="var(--text)" fillOpacity={0.6} strokeOpacity={0} />
            <Polygon points={[[r.t - 0.35, r.active], [r.t + 0.35, r.active], [r.t + 0.35, r.size], [r.t - 0.35, r.size]]} color="var(--text)" fillOpacity={0.06} strokeOpacity={0.6} weight={1} />
          </g>
        ))}
      </PlotFrame>
      <PlotFrame
        x={X}
        y={NET_RANGE}
        height={NET_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[-0.1, -0.05, 0, 0.05, 0.1]}
        formatY={(v) => pct(v, 0)}
        xLabel="year t"
        yLabel="net return, % a year"
        baseline={0}
      >
        {years.map((r) => {
          const inside = r.netReturn! >= NET_RANGE[0] && r.netReturn! <= NET_RANGE[1];
          return <Point key={r.t} x={r.t} y={clamp(r.netReturn!, ...NET_RANGE)} color="var(--c-return)" opacity={inside ? 0.8 : 0.35} svgCircleProps={{ r: 3 }} />;
        })}
        {years.length > 0 && (
          <>
            <Polyline points={years.map((r) => [r.t, r.frozenNet!])} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
            <Polyline points={years.map((r) => [r.t, clamp(r.runningMean!, ...NET_RANGE)])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
          </>
        )}
      </PlotFrame>
    </>
  );

  const flowsPlot = (
    <PlotFrame
      x={FLOW_X}
      y={FLOW_Y}
      height={HEIGHT}
      xTicks={niceTicks(FLOW_X[0], FLOW_X[1], 6)}
      yTicks={[-1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5]}
      formatX={(v) => pct(v, 0)}
      formatY={(v) => pct(v, 0)}
      xLabel="net return last year, % a year"
      yLabel="flow of new money, % of assets"
      baseline={0}
      marginLeft={54}
    >
      <Line.Segment point1={[0, FLOW_Y[0]]} point2={[0, FLOW_Y[1]]} color="var(--axis)" weight={1} />
      {curves?.map(({ age, flows }) => {
        const points: [number, number][] = [];
        for (let i = 0; i < flows.length; i++) {
          if (flows[i] > FLOW_Y[1]) break;
          points.push([FLOW_RETURNS[i], flows[i]]);
        }
        const end = points[points.length - 1];
        const style = AGE_STYLE[age];
        return (
          <g key={age}>
            <Polyline points={points} color="var(--c-model)" weight={style.weight} strokeStyle={style.dashed ? 'dashed' : 'solid'} fillOpacity={0} />
            <Label x={end[0]} y={end[1]} attach={end[0] < FLOW_X[1] - 0.12 ? 'e' : 'nw'} attachDistance={4} size={12} color="var(--c-model)">age {age}</Label>
          </g>
        );
      })}
      {years.map((r) => (
        <Point key={r.t} x={clamp(r.netReturn!, ...FLOW_X)} y={clamp(r.newMoney!, ...FLOW_Y)} color="var(--c-data)" opacity={r.t === t ? 1 : 0.5} svgCircleProps={{ r: r.t === t ? 5 : 3 }} />
      ))}
      {now.netReturn !== null && (
        <Label x={clamp(now.netReturn, ...FLOW_X)} y={clamp(now.newMoney!, ...FLOW_Y)} attach={now.newMoney! > 1.5 ? 's' : 'n'} attachDistance={9} size={12} color="var(--c-data)">year {t}</Label>
      )}
    </PlotFrame>
  );

  const stepYear = () => {
    setPlaying(false);
    setYear(t >= last ? 0 : t + 1);
  };
  const play = () => {
    if (reduced) { setPlaying(false); setYear(last); return; }
    if (t >= last) setYear(0);
    setPlaying((p) => !p);
  };
  const newSeed = () => { setPlaying(false); setSeed((s) => s + 1); };
  const status = path.closingPeriod !== null && path.closingPeriod <= t ? `closed in year ${path.closingPeriod}` : 'open';

  return (
    <WidgetFrame
      title="A fund whose skill investors learn"
      ariaLabel={view === 'fund'
        ? `Three panels over ${YEARS} years for a simulated fund (seed ${seed}) whose manager has a true skill of ${pct(alpha)} a year. Top: the true skill, dashed, and investors' belief with its 95% band; after year ${t} the belief is ${pct(now.belief)}. Middle: the fund's size in $ millions, split into money run actively and money indexed; after year ${t} it is ${millions(now.size)}. Bottom: the net return to investors each year as dots, their running mean, ${now.runningMean === null ? 'not yet defined' : pct(now.runningMean)}, and, dashed, the expected net return if the size were frozen and the skill known. The fund is ${status}.`
        : `The expected flow of new money, in percent of assets, against last year's net return, for funds aged 2, 5, 10 and 20 years: younger funds have steeper curves, and bad years end at minus 100% because funds close. Dots mark the simulated fund's own years up to year ${t}.`}
      plotHeight={HEIGHT}
      plot={view === 'fund' ? fundPlot : flowsPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'fund', label: 'One fund' },
            { value: 'flows', label: 'Flows' },
          ]} />
          <Slider label="True skill $\alpha$, a year" value={alpha} min={-0.05} max={0.2} step={0.005} onChange={setAlpha} format={(v) => pct(v)} color="var(--c-error)" />
          <Slider label="Fee $f$, a year" value={fee} min={0.005} max={0.03} step={0.001} onChange={setFee} format={(v) => pct(v)} />
          <Slider label="Prior SD $\tau_0$, a year" value={priorSd} min={0.02} max={0.12} step={0.005} onChange={setPriorSd} format={(v) => pct(v)} color="var(--c-prob)" />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={stepYear}>{t >= last ? '↺ Year 0' : 'Step a year ▶'}</Button>
            <Button onClick={play}>{reduced ? '⏭ Show all years' : playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button onClick={newSeed}>New seed</Button>
          </div>
        </>
      }
      readout={
        <>
          {view === 'fund' ? (
            <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
              <span style={{ color: 'var(--c-error)' }}>– – true skill</span>
              <span style={{ color: 'var(--c-model)' }}>— belief, 95% band</span>
              <span>filled bars: run actively</span>
              <span>outlined bars: indexed</span>
              <span style={{ color: 'var(--c-return)' }}>● net return, — its mean</span>
              <span style={{ color: 'var(--c-model)' }}>– – frozen size</span>
            </p>
          ) : (
            <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
              <span style={{ color: 'var(--c-model)' }}>lines: all funds of one age</span>
              <span style={{ color: 'var(--c-data)' }}>● this fund's years</span>
            </p>
          )}
          <p style={{ margin: '0 0 0.5rem' }}>Returns in % a year.</p>
          <dl className="readout-grid">
            <dt>Year</dt>
            <dd>{t} of {YEARS}</dd>
            <dt><RichText>{'Belief $\\hat\\alpha_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(now.belief)}</dd>
            <dt><RichText>{'Size $q_t$'}</RichText></dt>
            <dd>{millions(now.size)}</dd>
            <dt>Share active</dt>
            <dd>{now.share === null ? 'none (closed)' : pct(now.share, 0)}</dd>
            <dt>Mean net return so far</dt>
            <dd style={{ color: 'var(--c-return)' }}>{now.runningMean === null ? 'no years yet' : signed(now.runningMean)}</dd>
            <dt>Fund</dt>
            <dd>{status}</dd>
          </dl>
        </>
      }
      caption={view === 'fund'
        ? `Simulated (seeded, seed ${seed}): Berk & Green's (2004) Table 1 economy, with returns over a passive benchmark that earns zero. The prior is $N(6.5\\%, ${(priorSd * 100).toFixed(1)}\\%^2)$, $\\sigma = 20\\%$, and the fee is ${pct(fee)}; the fund closes when the belief falls below ${pct(floor)}. Mutual fund data are licensed and not supplied here. Net returns beyond ±12% sit faded on the edge.`
        : `Model (seeded fund for the dots): the expected flow of new money $(q_t - q_{t-1}(1 + R^n_t))/q_{t-1}$ over all funds of each age still open, as in Berk & Green's (2004) Figure 1, with a fee of ${pct(fee)} and $\\tau_0 = ${(priorSd * 100).toFixed(1)}\\%$. A fund that closes counts as −100%.`}
    />
  );
}
