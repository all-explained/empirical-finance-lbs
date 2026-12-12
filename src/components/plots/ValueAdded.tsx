import { Line, Point, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FundPanel, PersistenceSort } from '../../lib/finance/skill';
import { annualiseMean } from '../../lib/stats/moments';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { clamp, count, extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import {
  DEFAULT_SEED, HORIZON_YEARS, persistence, seededPanel, TWO_FUNDS, twoFunds, type FundView, type SortOn,
} from './skillSample';

type View = 'funds' | 'persistence';

const VALUE_HEIGHT = 230;
const ALPHA_HEIGHT = 160;
const HEIGHT = VALUE_HEIGHT + ALPHA_HEIGHT;
const MONTHS = TWO_FUNDS.months;
const X: [number, number] = [0, MONTHS];
/** The running means start after a year, so the first noisy months do not set the scale. */
const SETTLED = 12;
const DECILES = Array.from({ length: 10 }, (_, g) => g + 1);

const signedPct = (v: number, digits = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const signedMillions = (v: number, digits = 2) => `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(digits)}M`;
const axisMillions = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const yearsLabel = (y: number) => `${y} years`;

/** A sort is about a second of work; this caches each (horizon, sort) once computed. */
function useSorts(active: boolean, years: number, sortOn: SortOn): PersistenceSort | null {
  const panel = useRef<FundPanel | null>(null);
  const cache = useRef(new Map<string, PersistenceSort>());
  const key = `${years}:${sortOn}`;
  const [, setDone] = useState(0);
  useEffect(() => {
    if (!active || cache.current.has(key)) return;
    // Let the "Sorting" state paint first; a newer choice cancels a pending one.
    const id = setTimeout(() => {
      panel.current ??= seededPanel();
      cache.current.set(key, persistence(panel.current, years, sortOn));
      setDone((n) => n + 1);
    }, 30);
    return () => clearTimeout(id);
  }, [active, key, years, sortOn]);
  return cache.current.get(key) ?? null;
}

/**
 * Chapter 56: value added as Berk & van Binsbergen (2015) measure it. "Two funds" runs two seeded funds with the same
 * returns, so the same gross and net alpha, but different sizes, and shows their monthly value added and its running
 * mean. "Persistence" sorts the seeded Berk–Green panel into deciles on the skill ratio (or on net alpha) and measures
 * each decile out of sample. Everything is computed by skill.ts through skillSample.ts.
 */
export default function ValueAdded({ initialView = 'funds' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [largeSize, setLargeSize] = useState<number>(TWO_FUNDS.largeSize.initial);
  const [years, setYears] = useState<number>(5);
  const [sortOn, setSortOn] = useState<SortOn>('valueAdded');
  const [seed, setSeed] = useState(DEFAULT_SEED);

  const funds = useMemo(() => twoFunds(seed, largeSize), [seed, largeSize]);
  const sort = useSorts(view === 'persistence', years, sortOn);

  // ---- Two funds ----
  const { small, large } = funds;
  const settled = [...large.runningMean.slice(SETTLED), ...small.runningMean.slice(SETTLED), large.feeIncome, 0];
  const [vLo, vHi] = extent(settled);
  const pad = 0.25 * Math.max(vHi - vLo, large.feeIncome);
  const vRange: [number, number] = [vLo - pad, vHi + pad];
  const vTicks = niceTicks(vRange[0], vRange[1], 4);
  const alphas = [small.gross.alpha, small.net.alpha, large.gross.alpha, large.net.alpha].map((a) => annualiseMean(a));
  const aTop = Math.max(0.005, ...alphas.map(Math.abs)) * 2.2;
  // Extra room above, so the bar labels stay clear of the axis title on a phone.
  const aRange: [number, number] = [-aTop, 1.6 * aTop];
  const runningLine = (fund: FundView) => fund.runningMean.map((v, t) => [t + 1, clamp(v, ...vRange)] as [number, number]);

  const fundsPlot = (
    <>
      <PlotFrame
        x={X}
        y={vRange}
        height={VALUE_HEIGHT}
        xTicks={niceTicks(0, MONTHS, 6)}
        yTicks={vTicks}
        formatY={axisMillions}
        xLabel="month t"
        yLabel="value added, $ million a month"
        baseline={0}
        marginLeft={52}
      >
        {large.valueAdded.map((v, t) => (
          <Line.Segment key={t} point1={[t + 1, 0]} point2={[t + 1, clamp(v, ...vRange)]} color="var(--text)" weight={1.5} opacity={0.22} />
        ))}
        <Line.Segment point1={[0, large.feeIncome]} point2={[MONTHS, large.feeIncome]} color="var(--text-muted)" weight={1} style="dashed" />
        <Label x={MONTHS / 2} y={large.feeIncome} attach="s" attachDistance={3} size={11} color="var(--text-muted)">large fund's fees</Label>
        <Polyline points={runningLine(small)} color="var(--text)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={runningLine(large)} color="var(--text)" weight={3} fillOpacity={0} />
        <Label x={MONTHS} y={clamp(large.runningMean[MONTHS - 1], ...vRange)} attach="sw" attachDistance={6} size={12}>large</Label>
        <Label x={MONTHS} y={clamp(small.runningMean[MONTHS - 1], ...vRange)} attach="sw" attachDistance={6} size={12}>small</Label>
      </PlotFrame>
      <PlotFrame
        x={[0, 10]}
        y={aRange}
        height={ALPHA_HEIGHT}
        xTicks={[2.5, 7.5]}
        yTicks={niceTicks(-aTop, aTop, 4)}
        formatX={(v) => (v < 5 ? 'small fund' : 'large fund')}
        formatY={(v) => signedPct(v, 1)}
        yLabel={<tspan style={{ fill: 'var(--c-error)' }}>alpha, % a year</tspan>}
        baseline={0}
        marginLeft={52}
      >
        {alphas.map((a, k) => {
          const x = [1.9, 3.3, 6.7, 8.1][k];
          const gross = k % 2 === 0;
          return (
            <g key={k}>
              <Polygon
                points={[[x - 0.55, 0], [x + 0.55, 0], [x + 0.55, a], [x - 0.55, a]]}
                color="var(--c-error)"
                fillOpacity={gross ? 0.7 : 0.08}
                strokeOpacity={gross ? 0 : 1}
                weight={1.5}
              />
              <Label x={x} y={a} attach={a >= 0 ? 'n' : 's'} attachDistance={4} size={11} color="var(--c-error)">{gross ? 'gross' : 'net'}</Label>
            </g>
          );
        })}
      </PlotFrame>
    </>
  );

  // ---- Persistence ----
  const measure = sortOn === 'valueAdded'
    ? { scale: (v: number) => v, format: (v: number) => `${signedMillions(v, 3)} a month`, axis: axisMillions, unit: 'value added, $ million a month', color: 'var(--text)' }
    : { scale: (v: number) => annualiseMean(v), format: (v: number) => `${signedPct(v, 2)} a year`, axis: (v: number) => signedPct(v, 1), unit: 'net alpha, % a year', color: 'var(--c-error)' };
  const records = sort?.deciles.map((d) => ({ mean: measure.scale(d.mean), half: 2 * measure.scale(d.standardError) })) ?? [];
  const [pLo, pHi] = records.length ? extent([...records.flatMap((r) => [r.mean - r.half, r.mean + r.half]), 0]) : [-1, 1];
  const pPad = 0.12 * (pHi - pLo);
  const pRange: [number, number] = [pLo - pPad, pHi + pPad];
  const top = sort?.deciles[9];

  const persistencePlot = sort ? (
    <PlotFrame
      x={[0.3, 10.7]}
      y={pRange}
      height={HEIGHT}
      xTicks={DECILES}
      yTicks={niceTicks(pRange[0], pRange[1], 6)}
      formatY={measure.axis}
      xLabel={sortOn === 'valueAdded' ? 'decile on the skill ratio, low → high' : 'decile on net alpha, low → high'}
      yLabel={<tspan style={{ fill: measure.color }}>{measure.unit}</tspan>}
      baseline={0}
      marginLeft={54}
    >
      {records.map((r, g) => (
        <Line.Segment key={`bar${g}`} point1={[g + 1, r.mean - r.half]} point2={[g + 1, r.mean + r.half]} color={measure.color} weight={3} opacity={0.4} />
      ))}
      <Polyline points={records.map((r, g) => [g + 1, r.mean])} color={measure.color} weight={1.5} fillOpacity={0} />
      {records.map((r, g) => (
        <Point key={`pt${g}`} x={g + 1} y={r.mean} color={measure.color} svgCircleProps={{ r: g === 9 || g === 0 ? 5 : 4 }} />
      ))}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>Sorting 2,000 funds…</p>
  );

  const topBeats = sort ? `${(sort.topBeatsBottom * 100).toFixed(1)}%` : '';
  const topText = top ? measure.format(measure.scale(top.mean)) : '';
  const topSE = top ? (sortOn === 'valueAdded' ? `$${top.standardError.toFixed(3)}M` : `${(annualiseMean(top.standardError) * 100).toFixed(2)}%`) : '';
  const fundsLabel = `Two simulated funds (seed ${seed}) that earn the same returns for ${MONTHS} months, one of $${count(large.size)} million and one of $${count(small.size)} million. Top: the large fund's monthly value added as thin bars and the running mean of each fund's value added, solid for the large fund and dashed for the small one; the large fund's fee income is dashed. The large fund's mean is ${signedMillions(large.skill)} a month, the small fund's ${signedMillions(small.skill, 3)}. Bottom: gross alpha, filled, and net alpha, outlined, for each fund, in percent a year: ${signedPct(alphas[0])} and ${signedPct(alphas[1])}, the same for both.`;
  const persistenceLabel = sort && top
    ? `Out-of-sample ${sortOn === 'valueAdded' ? 'value added, in $ millions a month' : 'net alpha, in percent a year'} of ten deciles of simulated funds sorted on ${sortOn === 'valueAdded' ? 'the skill ratio' : 'net alpha'}, measured over the next ${years} years, with two-standard-error bars. The top decile has ${topText} and beats the bottom decile in ${topBeats} of months.`
    : 'Deciles of simulated funds. The sort is running.';

  return (
    <WidgetFrame
      title="Value added: dollars, not returns"
      ariaLabel={view === 'funds' ? fundsLabel : persistenceLabel}
      plotHeight={HEIGHT}
      plot={view === 'funds' ? fundsPlot : persistencePlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'funds', label: 'Two funds' },
            { value: 'persistence', label: 'Persistence' },
          ]} />
          <Slider
            label="Large fund size $q$ (two funds)"
            value={largeSize}
            min={TWO_FUNDS.largeSize.min}
            max={TWO_FUNDS.largeSize.max}
            step={TWO_FUNDS.largeSize.step}
            onChange={setLargeSize}
            format={(v) => `$${count(v)}M`}
          />
          <Button onClick={() => setSeed((s) => s + 1)}>New seed (two funds)</Button>
          <Select
            label="Horizon (persistence)"
            value={String(years)}
            onChange={(v) => setYears(Number(v))}
            options={HORIZON_YEARS.map((y) => ({ value: String(y), label: yearsLabel(y) }))}
          />
          <Segmented label="Sort on" value={sortOn} onChange={setSortOn} options={[
            { value: 'valueAdded', label: 'Skill ratio' },
            { value: 'netAlpha', label: 'Net alpha', color: 'var(--c-error)' },
          ]} />
        </>
      }
      readout={view === 'funds' ? (
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            <span>— large · – – small mean</span>
            <span>│ large, each month</span>
            <span style={{ color: 'var(--c-error)' }}>▮ gross · ▯ net alpha</span>
          </p>
          {[large, small].map((fund) => (
            <div key={fund === large ? 'large' : 'small'} style={{ marginTop: '0.5rem' }}>
              <p style={{ fontWeight: 600 }}>{fund === large ? 'Large' : 'Small'} fund, ${count(fund.size)}M</p>
              <dl className="readout-grid">
                <dt><RichText>{'Net $\\alpha^n_i$'}</RichText></dt>
                <dd style={{ color: 'var(--c-error)' }}>{signedPct(annualiseMean(fund.net.alpha), 2)} a year</dd>
                <dt><RichText>{'Gross $\\alpha^g_i$'}</RichText></dt>
                <dd style={{ color: 'var(--c-error)' }}>{signedPct(annualiseMean(fund.gross.alpha), 2)} a year</dd>
                <dt><RichText>{'Mean value added $\\hat S_i$'}</RichText></dt>
                <dd>{signedMillions(fund.skill, 3)} a month</dd>
              </dl>
            </div>
          ))}
        </>
      ) : (
        sort && top ? (
          <dl className="readout-grid">
            <dt><RichText>{'Horizon $h$'}</RichText></dt>
            <dd>{yearsLabel(years)}</dd>
            <dt>{sortOn === 'valueAdded' ? 'Top decile, value added' : 'Top, net alpha'}</dt>
            <dd style={{ color: measure.color }}>{topText}</dd>
            <dt>Its std. error</dt>
            <dd>{topSE}</dd>
            <dt>Top beats bottom</dt>
            <dd>{topBeats} of months</dd>
            <dt>Sort dates</dt>
            <dd>{sort.sortDates.length}</dd>
          </dl>
        ) : (
          <p>Sorting 2,000 funds for {yearsLabel(years)}…</p>
        )
      )}
      caption={view === 'funds'
        ? `Simulated (seeded, seed ${seed}): ${MONTHS} months. The benchmark has mean 0.5% and volatility 4.5% a month. Both funds earn it plus a gross alpha equal to the 1% fee a year, plus the same residual with volatility 1% a month, so their net alpha is zero in expectation. Sizes stay fixed. Bars that leave the top panel are cut at its edge. Value added $V_{i,t} = q_{i,t-1}(R^g_{i,t} - R^B_{i,t})$, in \\$ millions a month; the alphas are monthly means ×12. Mutual fund data are licensed and not supplied here.`
        : `Simulated (seeded, seed 1): 2,000 funds of Berk & Green's (2004) economy over 35 years, with index funds that open in different years. At each sort date, funds with 2 years of history are sorted into deciles on the skill ratio (the $t$-statistic of value added) or on the $t$-statistic of net alpha; each decile is measured over the next ${years} years against a benchmark estimated on those months only, dropping each fund's first 18 months. Bars: ±2 standard errors, treating months as independent.`}
    />
  );
}
