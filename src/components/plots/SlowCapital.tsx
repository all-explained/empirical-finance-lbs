import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { duffieExample } from '../../lib/finance/slowCapital';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { COMPARE_KS, LAST_DATE, slowCapitalView, type SlowCapitalView } from './slowCapitalSample';

type Compare = 'none' | `${(typeof COMPARE_KS)[number]}`;

const HEIGHT = 340;
const X: [number, number] = [0, LAST_DATE];
const X_TICKS = [0, 20, 40, 60, 80, 100, 120];

const num = (v: number, digits = 2) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;
const plain = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/** The gap P_t − P_∞ from date 1 to LAST_DATE, as plot points. */
const gapPoints = (view: SlowCapitalView) =>
  view.path.gap.slice(1, LAST_DATE + 1).map((g, i) => [i + 1, g] as [number, number]);

/**
 * Chapter 59: the price path after Duffie's surprise supply shock, drawn as the gap to the new steady state, for a
 * share q of inattentive investors who trade once every k periods. A second path with another k can be laid over it
 * (dotted). The dashed curves are the fitted envelope ±|P_1 − P_∞|e^{−κ(t − 1)}. Everything is computed by
 * slowCapital.ts through slowCapitalSample.ts.
 */
export default function SlowCapital() {
  const [k, setK] = useState(duffieExample.k);
  const [q, setQ] = useState(duffieExample.q);
  const [compare, setCompare] = useState<Compare>('8');

  const view = useMemo(() => slowCapitalView(q, k), [q, k]);
  const other = useMemo(() => (compare === 'none' ? null : slowCapitalView(q, Number(compare))), [q, compare]);

  const low = Math.min(view.firstGap, other?.firstGap ?? 0);
  const high = Math.max(view.overshoot?.size ?? 0, other?.overshoot?.size ?? 0, Math.abs(low) * 0.15);
  const yTicks = niceTicks(1.1 * low, 1.35 * high, 5);
  const step = yTicks[1] - yTicks[0];
  const Y: [number, number] = [Math.min(yTicks[0], Math.floor(1.1 * low / step) * step), Math.max(yTicks[yTicks.length - 1], Math.ceil(1.35 * high / step) * step)];
  const halfLife = view.rate.halfLife;

  const plot = (
    <PlotFrame
      x={X}
      y={Y}
      height={HEIGHT}
      xTicks={X_TICKS}
      yTicks={yTicks}
      formatY={(v) => plain(v, step < 1 ? 1 : 0)}
      xLabel="period t"
      yLabel="price gap Pₜ − P∞"
      baseline={0}
    >
      <Label x={X[1]} y={0} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">steady state P∞</Label>
      <Polyline points={view.envelope.filter(([, e]) => e <= Y[1])} color="var(--c-model)" weight={1.5} fillOpacity={0} strokeStyle="dashed" />
      <Polyline points={view.envelope.map(([t, e]) => [t, -e] as [number, number])} color="var(--c-model)" weight={1.5} fillOpacity={0} strokeStyle="dashed" />
      {other && (
        <>
          <Polyline points={gapPoints(other)} color="var(--text-muted)" weight={2} fillOpacity={0} svgPolylineProps={{ style: { strokeDasharray: '2 4' } }} />
          <Label x={1} y={other.firstGap} attach="e" attachDistance={8} size={12} color="var(--text-muted)">{`k = ${compare}`}</Label>
        </>
      )}
      <Polyline points={gapPoints(view)} color="var(--text)" weight={2.5} fillOpacity={0} />
      <Point x={1} y={view.firstGap} color="var(--text)" />
      <Label x={1} y={view.firstGap} attach="se" attachDistance={8} size={12} color="var(--text)">{`k = ${k}`}</Label>
      {view.overshoot && (
        <>
          <Point x={view.overshoot.date} y={view.overshoot.size} color="var(--text)" />
          <Label x={view.overshoot.date} y={view.overshoot.size} attach="ne" attachDistance={6} size={12} color="var(--text)">overshoot</Label>
        </>
      )}
      <Line.Segment point1={[1 + halfLife, Y[0]]} point2={[1 + halfLife, Y[1]]} color="var(--c-model)" weight={1} opacity={0.5} />
    </PlotFrame>
  );

  return (
    <WidgetFrame
      title="The price path when capital moves slowly"
      ariaLabel={`The gap between the price and its new steady state after a supply shock at date 1, over periods 1 to ${LAST_DATE}. With ${plain(q * 100, 0)}% of investors inattentive for ${k} periods, the price falls ${plain(-view.firstGap)} below the steady state at date 1, recovers${view.overshoot ? `, overshoots by ${plain(view.overshoot.size)} at date ${view.overshoot.date}` : ''} and settles in damped ripples. A dashed envelope decays at the fitted rate ${view.rate.kappa.toFixed(3)} a period, a half-life of ${halfLife.toFixed(1)} periods, marked by a thin vertical line.${other ? ` A dotted path shows k = ${compare}, whose gap at date 1 is ${plain(-other.firstGap)} below its steady state.` : ''}`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Inattention period $k$" value={k} min={6} max={40} step={1} onChange={setK} format={(v) => `${v} periods`} />
          <Slider label="Share inattentive $q$" value={q} min={0.1} max={0.95} step={0.05} onChange={setQ} format={(v) => v.toFixed(2)} />
          <Segmented label="Second path" value={compare} onChange={setCompare} options={[
            { value: 'none', label: 'None' },
            ...COMPARE_KS.map((c) => ({ value: `${c}` as Compare, label: `k = ${c}` })),
          ]} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'Can trade, $1 - q + q/k$'}</RichText></dt>
          <dd>{view.path.availableMass.toFixed(3)}</dd>
          <dt><RichText>{'Drop, $P_1 - P_0$'}</RichText></dt>
          <dd>{num(view.drop)}</dd>
          <dt><RichText>{'Steady state $P_\\infty$'}</RichText></dt>
          <dd>{num(view.path.steadyState)}</dd>
          <dt><RichText>{'Gap, $P_1 - P_\\infty$'}</RichText></dt>
          <dd>{num(view.firstGap)}</dd>
          <dt>Overshoot</dt>
          <dd>{view.overshoot ? `${num(view.overshoot.size)} at t = ${view.overshoot.date}` : 'none'}</dd>
          <dt><RichText>{'Decay rate $\\kappa$'}</RichText></dt>
          <dd>{`${view.rate.kappa.toFixed(3)} a period`}</dd>
          <dt>Half-life</dt>
          <dd>{`${halfLife.toFixed(1)} periods`}</dd>
          {other && (
            <>
              <dt><RichText>{`$\\kappa$ at $k = ${compare}$`}</RichText></dt>
              <dd>{`${other.rate.kappa.toFixed(3)} a period`}</dd>
            </>
          )}
        </dl>
      }
      caption={`Model: Duffie's market after a surprise supply shock of $Z = ${duffieExample.shock}$ at date 1 (pdf p. 16): $\\gamma_{\\mathrm{in}} = \\gamma_{\\mathrm{fr}} = ${duffieExample.gammaInattentive}$, $R^f = ${duffieExample.riskFree * 100}\\%$ a period and $\\sigma_D^2 = ${duffieExample.dividendVariance}$. Prices are measured from the pre-shock price 0. Solid: the chosen $k$; dotted: the second path. Dashed: $\\pm|P_1 - P_\\infty|e^{-\\kappa(t - 1)}$, the fitted decay rate drawn from the date-1 gap; the thin line marks one half-life after date 1.`}
    />
  );
}
