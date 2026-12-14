import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import {
  eulerSides, investorSdf, optimalHolding, price, savingConsumption, savingUtility, type SavingProblem,
} from '../../lib/finance/sdf';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { SAVER, SAVER_START, SAVER_UNITS } from './sdfSamples';

const HEIGHT = 300;
const GRID = Array.from({ length: 181 }, (_, i) => SAVER_UNITS[0] + ((SAVER_UNITS[1] - SAVER_UNITS[0]) * i) / 180);
const COLUMNS = { today: 1, bad: 2, good: 3 };
const BAR = 0.28;

type View = 'consumption' | 'utility' | 'euler';
type Pt = [number, number];

const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/** Pieces of a curve that stay inside [lo, hi] up the plot; a piece ends where the curve leaves the box. */
function inside(points: Pt[], lo: number, hi: number): Pt[][] {
  const pieces: Pt[][] = [];
  let piece: Pt[] = [];
  for (const p of points) {
    if (p[1] >= lo && p[1] <= hi) piece.push(p);
    else if (piece.length) {
      pieces.push(piece);
      piece = [];
    }
  }
  if (piece.length) pieces.push(piece);
  return pieces.filter((q) => q.length > 1);
}

const rect = (x: number, y0: number, y1: number): Pt[] => [[x - BAR, y0], [x + BAR, y0], [x + BAR, y1], [x - BAR, y1]];

/**
 * Chapter 8: a saver chooses how many units ξ of the stock to buy. Views: "consumption" (the budget, eq. 8.2: what
 * ξ takes from today and adds in each state, with the SDF that results), "utility" (eq. 8.1 as a function of ξ, with
 * its top at the best ξ) and "Euler" (the cost P u'(C_t) and the benefit δ E[u'(C_{t+1}) X] of one more unit, eq. 8.3,
 * which cross at the best ξ).
 */
export default function SavingChoice({ view: initialView = 'euler' }: { view?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [units, setUnits] = useState(SAVER_START);
  const [gamma, setGamma] = useState(SAVER.gamma);
  const problem: SavingProblem = useMemo(() => ({ ...SAVER, gamma }), [gamma]);
  const best = useMemo(() => optimalHolding(problem), [problem]);
  const curves = useMemo(() => GRID.map((xi) => ({ xi, u: savingUtility(problem, xi), ...eulerSides(problem, xi) })), [problem]);

  const { today, next } = savingConsumption(problem, units);
  const sdf = investorSdf(problem, units);
  const sides = eulerSides(problem, units);
  const pricedByOwnSdf = price(problem.payoff, sdf, problem.probabilities);
  // The slider moves in steps of 0.01, so only the button lands exactly on the best ξ, where cost = benefit.
  const atBest = Math.abs(sides.benefit - sides.cost) <= 1e-6 * sides.cost;
  const verdict = sides.benefit > sides.cost ? 'buy more' : 'buy less';

  let plot;
  if (view === 'consumption') {
    const top = 2.6;
    plot = (
      <PlotFrame x={[0.4, 3.6]} y={[0, top]} height={HEIGHT} xTicks={[1, 2, 3]} yTicks={[0, 0.5, 1, 1.5, 2, 2.5]}
        formatX={(v) => (v === 1 ? 'today' : v === 2 ? 'bad times' : 'good times')} formatY={(v) => v.toFixed(1)} yLabel="consumption" marginLeft={38}>
        <Polygon points={rect(COLUMNS.today, 0, today)} color="var(--text-muted)" fillOpacity={0.25} weight={1.5} />
        <Polygon points={rect(COLUMNS.today, today, problem.incomeToday)} color="var(--text-muted)" fillOpacity={0} weight={1.5} strokeStyle="dashed" />
        <Label x={COLUMNS.today} y={Math.max(today, problem.incomeToday)} attach="n" attachDistance={6} size={12}>
          {units >= 0 ? `pays ${num(problem.price * units, 2)}` : `gets ${num(-problem.price * units, 2)}`}
        </Label>
        {([0, 1] as const).map((s) => {
          const x = s === 0 ? COLUMNS.bad : COLUMNS.good;
          const income = problem.incomeNext[s];
          return [
            <Polygon key={`i${s}`} points={rect(x, 0, Math.min(income, next[s]))} color="var(--text-muted)" fillOpacity={0.25} weight={1.5} />,
            <Polygon key={`a${s}`} points={rect(x, income, next[s])} color="var(--c-return)" fillOpacity={units >= 0 ? 0.35 : 0} weight={1.5}
              strokeStyle={units >= 0 ? 'solid' : 'dashed'} />,
            <Label key={`m${s}`} x={x} y={Math.max(income, next[s])} attach="n" attachDistance={6} size={12} color="var(--c-sdf)">
              {`M = ${sdf[s].toFixed(2)}`}
            </Label>,
          ];
        })}
      </PlotFrame>
    );
  } else if (view === 'utility') {
    const uBest = savingUtility(problem, best);
    const uStart = savingUtility(problem, SAVER_START);
    const span = Math.max(uBest - Math.min(uStart, savingUtility(problem, units)), 0.2);
    const [lo, hi] = [uBest - 1.15 * span, uBest + 0.15 * span];
    const yTicks = niceTicks(lo, hi, 4).filter((v) => v >= lo && v <= hi);
    plot = (
      <PlotFrame x={SAVER_UNITS} y={[lo, hi]} height={HEIGHT} xTicks={[-0.25, 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5]} yTicks={yTicks}
        formatX={(v) => num(v, 2)} formatY={(v) => num(v, 1)} xLabel="units bought, ξ" yLabel="utility, today + next period" marginLeft={44}>
        <Line.Segment point1={[best, lo]} point2={[best, hi]} color="var(--text-muted)" weight={1.5} style="dashed" />
        {inside(curves.map((c) => [c.xi, c.u] as Pt), lo, hi).map((piece, i) => (
          <Polyline key={i} points={piece} color="var(--text)" weight={2.5} fillOpacity={0} />
        ))}
        <Label x={best} y={hi} attach="se" attachDistance={6} size={12} color="var(--text-muted)">{`best ξ = ${best.toFixed(3)}`}</Label>
        {savingUtility(problem, units) >= lo && <Point x={units} y={savingUtility(problem, units)} color="var(--c-return)" svgCircleProps={{ r: 6 }} />}
      </PlotFrame>
    );
  } else {
    const hi = 2.2 * eulerSides(problem, best).cost;
    // Where a curve crosses 80% of the plot's height: its label sits there, beside the curve.
    const labelAt = (side: (c: (typeof curves)[number]) => number) =>
      curves.reduce((a, c) => (Math.abs(side(c) - 0.8 * hi) < Math.abs(side(a) - 0.8 * hi) ? c : a)).xi;
    const yTicks = niceTicks(0, hi, 4).filter((v) => v <= hi);
    plot = (
      <PlotFrame x={SAVER_UNITS} y={[0, hi]} height={HEIGHT} xTicks={[-0.25, 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5]} yTicks={yTicks}
        formatX={(v) => num(v, 2)} formatY={(v) => v.toFixed(1)} xLabel="units bought, ξ" yLabel="utility of one more unit" marginLeft={40}>
        <Line.Segment point1={[best, 0]} point2={[best, hi]} color="var(--text-muted)" weight={1.5} style="dashed" />
        {inside(curves.map((c) => [c.xi, c.cost] as Pt), 0, hi).map((piece, i) => (
          <Polyline key={`c${i}`} points={piece} color="var(--text)" weight={2.5} fillOpacity={0} />
        ))}
        {inside(curves.map((c) => [c.xi, c.benefit] as Pt), 0, hi).map((piece, i) => (
          <Polyline key={`b${i}`} points={piece} color="var(--c-sdf)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
        ))}
        <Label x={labelAt((c) => c.cost)} y={0.8 * hi} attach="e" attachDistance={8} size={12}>cost</Label>
        <Label x={labelAt((c) => c.benefit)} y={0.8 * hi} attach="w" attachDistance={8} size={12} color="var(--c-sdf)">benefit</Label>
        {[sides.cost, sides.benefit].map((y, i) => y <= hi && (
          <Point key={i} x={units} y={y} color={i === 0 ? 'var(--text)' : 'var(--c-sdf)'} />
        ))}
      </PlotFrame>
    );
  }

  return (
    <WidgetFrame
      title="How much should you save?"
      ariaLabel={`A saver with income ${problem.incomeToday} today and ${problem.incomeNext[0]} next period buys ${units.toFixed(2)} units of the stock at ${problem.price}. Consumption is ${today.toFixed(3)} today, ${next[0].toFixed(3)} in bad times and ${next[1].toFixed(3)} in good times. The cost of one more unit is ${sides.cost.toFixed(3)} and its benefit ${sides.benefit.toFixed(3)}, so the saver should ${atBest ? 'stop here: this is the best holding' : verdict}. The best holding is ${best.toFixed(3)} units.${view === 'utility' ? ' The curve shows total utility against the holding, highest at the best holding.' : view === 'euler' ? ' Two curves against the holding: the cost rises, the benefit falls, and they cross at the best holding.' : ' Bars show consumption today and in each state.'}`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'consumption', label: 'consumption' },
            { value: 'utility', label: 'utility' },
            { value: 'euler', label: 'Euler' },
          ]} />
          <Slider label="Units bought $\xi$" value={units} min={SAVER_UNITS[0]} max={SAVER_UNITS[1]} step={0.01} color="var(--c-return)"
            format={(v) => num(v, 3)} onChange={setUnits} />
          <Slider label="Risk aversion $\gamma$" value={gamma} min={1} max={10} step={1} onChange={setGamma} />
          <Button onClick={() => setUnits(best)}>Go to the best ξ</Button>
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'Consumption $C_t$; $C_{t+1}$ bad, good'}</RichText></dt>
          <dd>{today.toFixed(3)}; {next[0].toFixed(3)}, {next[1].toFixed(3)}</dd>
          <dt><RichText>{'Cost $P_t\\,u\'(C_t)$'}</RichText></dt>
          <dd>{sides.cost.toFixed(3)}</dd>
          <dt><RichText>{'Benefit $\\delta\\,\\mathbb{E}_t[u\'(C_{t+1})X_{t+1}]$'}</RichText></dt>
          <dd style={{ color: 'var(--c-sdf)' }}>{sides.benefit.toFixed(3)}</dd>
          <dt>So</dt>
          <dd className={atBest ? 'good' : undefined}>{atBest ? 'best ξ: cost = benefit' : verdict}</dd>
          <dt><RichText>{'This $\\SDF{M}$: bad, good'}</RichText></dt>
          <dd style={{ color: 'var(--c-sdf)' }}>{sdf[0].toFixed(3)}, {sdf[1].toFixed(3)}</dd>
          <dt><RichText>{'$\\mathbb{E}_t[\\SDF{M}X]$ against $P_t = ' + problem.price + '$'}</RichText></dt>
          <dd>{pricedByOwnSdf.toFixed(3)}</dd>
          <dt>Best ξ</dt>
          <dd>{best.toFixed(3)}</dd>
        </dl>
      }
      caption={`Simulated example, no data. Income ${problem.incomeToday} today and ${problem.incomeNext[0]} next period in both states; the stock costs ${problem.price} and pays ${problem.payoff[0]} in bad times and ${problem.payoff[1]} in good times, each with probability ${problem.probabilities[0]}. Power utility with $\\delta = ${problem.delta}$. $\\SDF{M} = \\delta\\,u'(C_{t+1})/u'(C_t)$ is computed at the holding you choose; only at the best holding does it price the stock, $\\mathbb{E}_t[\\SDF{M}X] = P_t$.`}
    />
  );
}
