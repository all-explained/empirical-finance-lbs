import { Line, Point, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import type { Financiers } from '../../lib/finance/liquiditySpirals';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { clamp } from './format';
import { loopSums, MAX_LOOPS, PRICE_RANGE, QUANTITY_RANGE, SPIRAL_DEFAULTS, spiralPicture } from './liquiditySpiralSample';
import { Label, PlotFrame } from './PlotFrame';

const MARKET_HEIGHT = 380;
const LOOP_HEIGHT = 190;
const LOOP_X: [number, number] = [-0.6, MAX_LOOPS + 0.6];
const LOOP_TICKS = Array.from({ length: MAX_LOOPS + 1 }, (_, i) => i);
const BAR = 0.32;

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const clampX = (x: number) => clamp(x, ...QUANTITY_RANGE);
const clampP = (p: number) => clamp(p, ...PRICE_RANGE);
/** Points clamped onto the plot box, for the filled star. */
const clamped = (points: [number, number][]) => points.map(([x, p]) => [clampX(x), clampP(p)] as [number, number]);
/** Points inside the plot box, for curves: each curve leaves the box once at most, so dropping points never joins two pieces. */
const inside = (points: [number, number][]) =>
  points.filter(([x, p]) => x >= QUANTITY_RANGE[0] && x <= QUANTITY_RANGE[1] && p >= PRICE_RANGE[0] && p <= PRICE_RANGE[1]);

/**
 * Chapter 59: Brunnermeier & Pedersen's time-1 market in the price–quantity plane. The speculators' demand runs inside
 * the margin "star" (dashed), the customers' supply slopes up, and every equilibrium is marked: filled if stable,
 * hollow if unstable. The readout sits at the most liquid stable equilibrium. There, a button adds the loops of the
 * spiral one at a time to build ∂P_1/∂η_1. Everything is computed by liquiditySpirals.ts through
 * liquiditySpiralSample.ts.
 */
export default function LiquiditySpiral({ initialX0 = SPIRAL_DEFAULTS.x0 }: { initialX0?: number }) {
  const [eta1, setEta1] = useState(SPIRAL_DEFAULTS.eta1);
  const [theta, setTheta] = useState(SPIRAL_DEFAULTS.theta);
  const [dv1, setDv1] = useState(SPIRAL_DEFAULTS.dv1);
  const [financiers, setFinanciers] = useState<Financiers>(SPIRAL_DEFAULTS.financiers);
  const [shown, setShown] = useState(0);

  const pic = useMemo(
    () => spiralPicture({ eta1, theta, dv1, financiers, x0: initialX0 }),
    [eta1, theta, dv1, financiers, initialX0],
  );
  const { chosen, decomposition: dec, margins } = pic;
  const sums = useMemo(() => (dec ? loopSums(dec) : []), [dec]);
  const lastLoop = Math.max(sums.length - 1, 0);
  useEffect(() => setShown(0), [dec]);
  const n = Math.min(shown, lastLoop);

  const total = dec?.total ?? 0;
  const loopTop = Math.max(Math.abs(total), ...sums.map(Math.abs), 0.01) * 1.25;
  const loopRange: [number, number] = total < 0 ? [-loopTop, 0] : [0, loopTop];
  // useTweened can overshoot its start on the first frame (GitHub issue 120); the clamp keeps the growing bar between
  // the previous partial sum and the new one.
  const tweened = useTweened(sums[n] ?? 0);
  const growing = n > 0 ? clamp(tweened, Math.min(sums[n - 1], sums[n]), Math.max(sums[n - 1], sums[n])) : sums[0] ?? 0;

  const stable = pic.equilibria.filter((e) => e.stable).length;
  const unstable = pic.equilibria.length - stable;
  const marginLabel = financiers === 'uninformed' ? '$m^\\pm_1$' : '$m^+_1$';
  // Name each curve next to it: the supply line at its top end, the demand curve where it crosses P_1 = 0.
  const supplyTag = inside(pic.supply).at(-1);
  const demandTag = inside(pic.demandBelow).find(([, p]) => p >= 0);
  const loopStep = () => setShown(n >= lastLoop ? 0 : n + 1);

  const market = (
    <PlotFrame
      x={QUANTITY_RANGE}
      y={PRICE_RANGE}
      height={MARKET_HEIGHT}
      xTicks={[-80, -60, -40, -20, 0, 20, 40, 60, 80]}
      yTicks={[-40, 0, 40, 80, 120, 160, 200]}
      xLabel="position x₁, shares"
      yLabel="price P₁"
    >
      <Polygon
        points={[...clamped(pic.starLong), ...clamped(pic.starShort).reverse()]}
        color="var(--c-model)"
        fillOpacity={0.08}
        strokeOpacity={0}
      />
      <Polyline points={inside(pic.starLong)} color="var(--c-model)" weight={1.25} strokeOpacity={0.7} fillOpacity={0} strokeStyle="dashed" />
      <Polyline points={inside(pic.starShort)} color="var(--c-model)" weight={1.25} strokeOpacity={0.7} fillOpacity={0} strokeStyle="dashed" />
      <Line.Segment point1={[QUANTITY_RANGE[0], pic.v1]} point2={[QUANTITY_RANGE[1], pic.v1]} color="var(--text)" weight={1} opacity={0.35} style="dashed" />
      <Label x={QUANTITY_RANGE[0]} y={pic.v1} attach="ne" attachDistance={4} size={12} color="var(--text-muted)">value v₁</Label>
      <Polyline points={inside(pic.supply)} color="var(--text)" weight={2.5} fillOpacity={0} />
      <Polyline points={inside(pic.demandBelow)} color="var(--c-model)" weight={3} fillOpacity={0} />
      <Polyline points={inside(pic.demandAbove)} color="var(--c-model)" weight={3} fillOpacity={0} />
      <Line.Segment point1={[clampX(pic.demandAtValue[0]), pic.v1]} point2={[clampX(pic.demandAtValue[1]), pic.v1]} color="var(--c-model)" weight={3} />
      {supplyTag && <Label x={supplyTag[0]} y={supplyTag[1]} attach="nw" attachDistance={6} size={12} color="var(--text)">customers' supply</Label>}
      {demandTag && <Label x={demandTag[0]} y={demandTag[1]} attach="e" attachDistance={8} size={12} color="var(--c-model)">speculators' demand</Label>}
      {chosen && !chosen.perfectLiquidity && (
        <>
          <Line.Segment point1={[clampX(chosen.position), chosen.price]} point2={[clampX(chosen.position), pic.v1]} color="var(--text)" weight={4} opacity={0.35} />
          <Label x={clampX(chosen.position)} y={(chosen.price + pic.v1) / 2} attach={chosen.position > 40 ? 'w' : 'e'} attachDistance={6} size={12} color="var(--text-muted)">|Λ₁|</Label>
        </>
      )}
      {[...pic.equilibria].sort((a, b) => Number(b.stable) - Number(a.stable)).map((e) => (
        <Point
          key={e.price}
          x={clampX(e.position)}
          y={clampP(e.price)}
          color="var(--text)"
          svgCircleProps={{ r: e.stable ? 6 : 9, style: e.stable ? undefined : { fill: 'none', stroke: 'var(--text)', strokeWidth: 2 } }}
        />
      ))}
      {chosen && (
        <Label x={clampX(chosen.position)} y={clampP(chosen.price)} attach={chosen.position > 40 ? 'sw' : 'se'} attachDistance={10} size={12} color="var(--text)">
          {`P₁ = ${num(chosen.price)}`}
        </Label>
      )}
    </PlotFrame>
  );

  const loops = (
    <PlotFrame
      x={LOOP_X}
      y={loopRange}
      height={LOOP_HEIGHT}
      xTicks={LOOP_TICKS}
      yTicks={dec ? [loopRange[0], (loopRange[0] + loopRange[1]) / 2, loopRange[1]] : []}
      formatY={(v) => num(v, 3)}
      xLabel="loops around the spiral"
      yLabel="∂P₁/∂η₁ so far"
      marginLeft={52}
    >
      {dec && sums.length > 0 && (
        <>
          <Line.Segment point1={[LOOP_X[0], total]} point2={[LOOP_X[1], total]} color="var(--c-model)" weight={1.5} style="dashed" />
          <Label x={LOOP_X[1]} y={total} attach={total < 0 ? 'sw' : 'nw'} attachDistance={4} size={12} color="var(--c-model)">{`all loops: ${num(total, 4)}`}</Label>
          {sums.slice(0, n + 1).map((sum, i) => {
            const from = i === 0 ? 0 : sums[i - 1];
            const to = i === n ? growing : sum;
            return (
              <Polygon
                key={i}
                points={[[i - BAR, from], [i + BAR, from], [i + BAR, to], [i - BAR, to]]}
                color={i === 0 ? 'var(--text)' : 'var(--c-model)'}
                fillOpacity={0.6}
                weight={1}
              />
            );
          })}
          <Label x={0} y={sums[0]} attach={total < 0 ? 's' : 'n'} attachDistance={4} size={12} color="var(--text)">direct</Label>
        </>
      )}
      {!dec && (
        <Label x={(LOOP_X[0] + LOOP_X[1]) / 2} y={(loopRange[0] + loopRange[1]) / 2} size={12} color="var(--text-muted)">
          {chosen?.perfectLiquidity ? 'no spiral: the market is liquid' : 'no stable equilibrium'}
        </Label>
      )}
      {dec && sums.length === 0 && (
        <Label x={(LOOP_X[0] + LOOP_X[1]) / 2} y={(loopRange[0] + loopRange[1]) / 2} size={12} color="var(--text-muted)">
          {`the loops diverge: gain ${num(dec.marginGain + dec.lossGain)}`}
        </Label>
      )}
    </PlotFrame>
  );

  const describe = chosen
    ? `${chosen.perfectLiquidity ? 'perfect liquidity' : 'an illiquid equilibrium'} at a price of ${num(chosen.price)} against a value of ${num(pic.v1)}`
    : 'no stable equilibrium';

  return (
    <WidgetFrame
      title="Margins, funding and the jump to illiquidity"
      ariaLabel={`Top: the price at time 1 against the speculators' position in shares. The speculators' demand runs inside a dashed star set by their margins; the customers' supply slopes up. ${pic.equilibria.length} equilibria, ${stable} stable and ${unstable} unstable, with ${financiers} financiers, a wealth shock of ${num(eta1, 0)} dollars, an ARCH loading of ${num(theta)} and a fundamental shock of ${num(dv1, 0)}. The most liquid stable one is ${describe}. Bottom: the sensitivity of the price to the speculators' wealth, built one loop of the spiral at a time; ${dec ? `${n + 1} of the loops are shown, out of a total of ${num(total, 4)}` : 'there is nothing to build at perfect liquidity'}.`}
      plotHeight={MARKET_HEIGHT + LOOP_HEIGHT}
      plot={<>{market}{loops}</>}
      controls={
        <>
          <Slider label="Wealth shock $\eta_1$, \$" value={eta1} min={-200} max={200} step={1} onChange={setEta1} format={(v) => num(v, 0)} />
          <Slider label="ARCH loading $\theta$" value={theta} min={0} max={0.4} step={0.01} onChange={setTheta} format={(v) => v.toFixed(2)} />
          <Slider label="Fundamental shock $\Delta v_1$" value={dv1} min={-30} max={10} step={1} onChange={setDv1} format={(v) => num(v, 0)} />
          <Segmented label="Financiers" value={financiers} onChange={setFinanciers} options={[
            { value: 'uninformed', label: 'Uninformed' },
            { value: 'informed', label: 'Informed' },
          ]} />
          <Button onClick={loopStep}>{sums.length > 1 && n >= lastLoop ? 'Start the loops again' : `Add loop ${n + 1}`}</Button>
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt>Stable equilibria ●</dt>
          <dd>{stable}</dd>
          <dt>Unstable ○</dt>
          <dd>{unstable}</dd>
          <dt><RichText>{'Price $P_1$'}</RichText></dt>
          <dd>{chosen ? num(chosen.price) : '—'}</dd>
          <dt><RichText>{'Illiquidity $|\\Lambda_1|$'}</RichText></dt>
          <dd>{chosen ? num(Math.abs(chosen.illiquidity)) : '—'}</dd>
          <dt><RichText>{`Margin ${marginLabel}`}</RichText></dt>
          <dd>{margins ? num(margins.long) : '—'}</dd>
          <dt><RichText>{'Position $x_1$'}</RichText></dt>
          <dd>{chosen ? `${num(chosen.position)} shares` : '—'}</dd>
          <dt><RichText>{'$\\partial P_1/\\partial\\eta_1$'}</RichText></dt>
          <dd>{dec ? num(dec.total, 4) : chosen?.perfectLiquidity ? '0 (slack)' : '—'}</dd>
          <dt>Direct part</dt>
          <dd>{dec ? num(dec.direct, 4) : '—'}</dd>
          <dt>Margin spiral</dt>
          <dd>{dec ? num(dec.marginSpiral, 4) : '—'}</dd>
          <dt>Loss spiral</dt>
          <dd>{dec ? num(dec.lossSpiral, 4) : '—'}</dd>
          <dt>Spirals together, extra</dt>
          <dd>{dec ? num(dec.interaction, 4) : '—'}</dd>
          <dt>After {n} loop{n === 1 ? '' : 's'}</dt>
          <dd>{dec && sums.length ? num(sums[n], 4) : '—'}</dd>
        </dl>
      }
      caption={`Model: Brunnermeier & Pedersen's numerical example (pdf p. 23): $\\sigma = 5$, $\\pi = 1\\%$, $P_0 = 130$, $v_0 = 140$, $Z_1 = 40$ shares, $\\gamma = 0.025$, $W_0 = 750$ and $x_0 = ${initialX0}$ shares. Filled dots are stable equilibria, hollow dots unstable ones; the readout and the grey gap $|\\Lambda_1|$ sit at the most liquid stable one. The loops panel shows $\\partial P_1/\\partial\\eta_1$, in price per dollar of wealth, after each loop of the spiral.`}
    />
  );
}
