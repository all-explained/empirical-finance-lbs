import { addedPath, growthPath, logReturn, portfolioReturn, simpleReturn } from '../../lib/finance/returns';
import { Diagram, type DiagramLabel } from './Diagram';

/*
 * Chapter 1's static figures, one per formula that no data widget shows well. Astro renders them at build time
 * (no client directive). Every number comes from src/lib/finance/returns.ts.
 */

const fixed = (v: number, digits = 2) => `${v < 0 ? '-' : ''}${Math.abs(v).toFixed(digits)}`;
const grey = { fill: 'var(--text-muted)', fillOpacity: 0.22, stroke: 'var(--text-muted)', strokeWidth: 1.2 };
const light = { fill: 'var(--c-return)', fillOpacity: 0.3, stroke: 'var(--c-return)', strokeWidth: 1.2 };
const strong = { fill: 'var(--c-return)', fillOpacity: 0.75, stroke: 'var(--c-return)', strokeWidth: 1.2 };
const thin = { stroke: 'var(--axis)', strokeWidth: 1 };

/** An arrow from (x1, y1) to (x2, y2) with a filled head, in the given colour. */
function Arrow({ x1, y1, x2, y2, color = 'var(--text-muted)', width = 1.8 }: { x1: number; y1: number; x2: number; y2: number; color?: string; width?: number }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (a: number) => `${x2 - 9 * Math.cos(angle + a)},${y2 - 9 * Math.sin(angle + a)}`;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - 6 * Math.cos(angle)} y2={y2 - 6 * Math.sin(angle)} style={{ stroke: color, strokeWidth: width }} />
      <polygon points={`${x2},${y2} ${head(0.45)} ${head(-0.45)}`} style={{ fill: color }} />
    </g>
  );
}

/** (1.1): what you get back, P_{t+1} + D_{t+1}, against what you paid, P_t, with the last \$10 magnified. */
export function SimpleReturnDiagram() {
  const [p0, p1, d] = [100, 108, 2];
  const total = simpleReturn(p0, p1, d);
  const price = simpleReturn(p0, p1);
  const dividend = simpleReturn(p0, p0, d);
  const x0 = 30;
  const u = 3; // viewBox units per dollar in the two full bars
  const z = 33; // units per dollar in the magnified strip, which runs from P_t to P_{t+1} + D_{t+1}
  const zx = (v: number) => x0 + (v - p0) * z;
  const labels: DiagramLabel[] = [
    { x: x0 + 150, y: 32, tex: '\\text{paid } P_t = ' + p0 },
    { x: x0 + 150, y: 82, tex: '\\text{back } P_{t+1} + D_{t+1} = ' + (p1 + d) },
    { x: (zx(p0) + zx(p1)) / 2, y: 143, tex: `\\Ret{+${p1 - p0}}`, color: 'var(--c-return)' },
    { x: (zx(p1) + zx(p1 + d)) / 2, y: 143, tex: `\\Ret{+${d}}`, color: 'var(--c-return)' },
    { x: (zx(p0) + zx(p1)) / 2, y: 164, tex: `\\tfrac{${p1 - p0}}{${p0}} = ${fixed(price)}`, anchor: 's' },
    { x: (zx(p1) + zx(p1 + d)) / 2, y: 164, tex: `\\tfrac{${d}}{${p0}} = ${fixed(dividend)}`, anchor: 's' },
  ];
  return (
    <Diagram
      title="A simple return: what you get back over what you paid"
      ariaLabel={`Two bars. The first is the price paid, ${p0} dollars. The second is what comes back a period later, the new price ${p1} plus the dividend ${d}, ${p1 + d} dollars. The last ${p1 + d - p0} dollars are magnified below: ${p1 - p0} from the price change and ${d} from the dividend, so the simple return is ${fixed(price)} plus ${fixed(dividend)}, which is ${fixed(total)}.`}
      caption={`The strip magnifies the last \\$${p1 + d - p0} of the lower bar. Both pieces are divided by the same $P_t = ${p0}$: ${fixed(price)} from the price and ${fixed(dividend)} from the dividend add up to $\\Ret{R_{t+1}} = ${fixed(total)}$.`}
      width={400}
      height={200}
      labels={labels}
    >
      <rect x={x0} y={20} width={p0 * u} height={24} style={grey} />
      <rect x={x0} y={70} width={p0 * u} height={24} style={grey} />
      <rect x={x0 + p0 * u} y={70} width={(p1 - p0) * u} height={24} style={strong} />
      <rect x={x0 + p1 * u} y={70} width={d * u} height={24} style={light} />
      <line x1={x0 + p0 * u} y1={96} x2={zx(p0)} y2={130} style={{ ...thin, strokeDasharray: '4 3' }} />
      <line x1={x0 + (p1 + d) * u} y1={96} x2={zx(p1 + d)} y2={130} style={{ ...thin, strokeDasharray: '4 3' }} />
      <rect x={zx(p0)} y={130} width={(p1 - p0) * z} height={26} style={strong} />
      <rect x={zx(p1)} y={130} width={d * z} height={26} style={light} />
    </Diagram>
  );
}

/** (1.2): ten periods of a 10% return on \$100. Each bar splits into the \$100, ten dollars a period on it, and gains on gains. */
export function CompoundingDiagram() {
  const [R, k, start] = [0.1, 10, 100];
  const compounded = growthPath(Array.from({ length: k }, () => R), 'simple').map((v) => v * start);
  const added = addedPath(R, k).map((v) => v * start);
  const base = 214;
  const s = 0.68; // units per dollar
  const step = 32;
  const w = 22;
  const x = (j: number) => 46 + j * step;
  const swatch = (y: number, style: object) => <rect x={40} y={y - 6} width={12} height={12} style={style} />;
  const labels: DiagramLabel[] = [
    { x: 58, y: 22, tex: `\\text{the \\$${start} you put in}`, anchor: 'e' },
    { x: 58, y: 42, tex: `\\Ret{+\\$${start * R} \\text{ a period on the \\$${start}}}`, anchor: 'e', color: 'var(--c-return)' },
    { x: 58, y: 62, tex: '\\Ret{\\text{gains on earlier gains}}', anchor: 'e', color: 'var(--c-return)' },
    { x: x(1), y: base - compounded[1] * s - 3, tex: fixed(compounded[1], 0), anchor: 'n' },
    { x: x(k), y: base - compounded[k] * s - 3, tex: fixed(compounded[k]), anchor: 'n' },
    { x: x(0), y: base + 6, tex: '0', anchor: 's' },
    { x: x(5), y: base + 6, tex: '5', anchor: 's' },
    { x: x(k), y: base + 6, tex: String(k), anchor: 's' },
  ];
  return (
    <Diagram
      title="Compounding: gains on gains"
      ariaLabel={`Eleven bars, the value of ${start} dollars after 0 to ${k} periods of a ${R * 100}% return. Each bar has three parts: the ${start} dollars put in, ${start * R} dollars a period earned on them, and the gains earned on earlier gains. After one period the value is ${fixed(compounded[1], 0)}; after ${k} periods it is ${fixed(compounded[k])}: ${start} put in, ${fixed(added[k] - start, 0)} of simple gains and ${fixed(compounded[k] - added[k])} of gains on gains.`}
      caption={`Gross returns multiply: $${start} \\times 1.1^{${k}} = ${fixed(compounded[k])}$. Adding the returns would give only $${start} + ${k} \\times ${start * R} = ${fixed(added[k], 0)}$; the strongly coloured tops, ${fixed(compounded[k] - added[k])} after ${k} periods, are the gains on gains (the first one is $\\$1$, in period 2: $121 = 100 + 2 \\times 10 + 1$). Period number along the bottom.`}
      width={400}
      height={240}
      labels={labels}
    >
      {swatch(22, grey)}
      {swatch(42, light)}
      {swatch(62, strong)}
      {compounded.map((v, j) => {
        const simple = added[j] - start;
        const extra = v - added[j];
        return (
          <g key={j}>
            <rect x={x(j) - w / 2} y={base - start * s} width={w} height={start * s} style={grey} />
            {simple > 0 && <rect x={x(j) - w / 2} y={base - (start + simple) * s} width={w} height={simple * s} style={light} />}
            {extra > 0 && <rect x={x(j) - w / 2} y={base - v * s} width={w} height={extra * s} style={strong} />}
          </g>
        );
      })}
      <line x1={x(0) - 16} y1={base} x2={x(k) + 16} y2={base} style={thin} />
    </Diagram>
  );
}

/** (1.4): +50% then −50%. Dollars multiply (top); log wealth adds the two log returns (bottom). */
export function LogAddDiagram() {
  const [up, down] = [0.5, -0.5];
  const [a, b] = [logReturn(up), logReturn(down)];
  const end = growthPath([up, down], 'simple');
  const lx = (v: number) => 40 + (v + 0.8) * 250; // log axis from −0.8 to 0.55
  const axisY = 182;
  const labels: DiagramLabel[] = [
    { x: 46, y: 40, tex: '\\$1' },
    { x: 200, y: 40, tex: `\\$${fixed(end[1])}` },
    { x: 354, y: 40, tex: `\\$${fixed(end[2])}` },
    { x: 123, y: 33, tex: `\\times ${1 + up}`, anchor: 'n', color: 'var(--c-return)' },
    { x: 277, y: 33, tex: `\\times ${1 + down}`, anchor: 'n', color: 'var(--c-return)' },
    { x: lx(a / 2), y: 110, tex: `\\Ret{+${fixed(a, 3)}}`, anchor: 'n', color: 'var(--c-return)' },
    { x: 200, y: 140, tex: `\\Ret{${fixed(b, 3)}}`, anchor: 'n', color: 'var(--c-return)' },
    { x: lx(0), y: axisY + 8, tex: '0', anchor: 's' },
    { x: lx(a), y: axisY + 8, tex: `\\log ${1 + up}`, anchor: 's' },
    { x: lx(a + b) + 6, y: axisY + 8, tex: `\\log ${fixed(end[2])} = ${fixed(a + b, 3)}`, anchor: 'sw' },
    { x: 200, y: 70, tex: '\\text{take logs: the product becomes a sum}', color: 'var(--text-muted)' },
  ];
  return (
    <Diagram
      title="Dollars multiply, log returns add"
      ariaLabel={`Top: one dollar times ${1 + up} is ${fixed(end[1])} dollars, times ${1 + down} is ${fixed(end[2])} dollars. Bottom: on a line of log wealth, an arrow of plus ${fixed(a, 3)}, the log of ${1 + up}, then an arrow of ${fixed(b, 3)}, the log of ${1 + down}. They end at ${fixed(a + b, 3)}, the log of ${fixed(end[2])}.`}
      caption={`A gain of 50% and a loss of 50%. In dollars, the two gross returns multiply to ${fixed(end[2])}. In logs, the two log returns add: ${fixed(a, 3)} + (${fixed(b, 3)}) = ${fixed(a + b, 3)}, and $e^{${fixed(a + b, 3)}} = ${fixed(end[2])}$.`}
      width={400}
      height={218}
      labels={labels}
    >
      <Arrow x1={64} y1={40} x2={178} y2={40} color="var(--c-return)" />
      <Arrow x1={226} y1={40} x2={330} y2={40} color="var(--c-return)" />
      <line x1={lx(-0.8)} y1={axisY} x2={lx(0.55)} y2={axisY} style={thin} />
      {[0, a, a + b].map((v, i) => <line key={i} x1={lx(v)} y1={axisY - 5} x2={lx(v)} y2={axisY + 5} style={{ ...thin, strokeWidth: 1.5 }} />)}
      <Arrow x1={lx(0)} y1={116} x2={lx(a)} y2={116} color="var(--c-return)" width={2.5} />
      <Arrow x1={lx(a)} y1={146} x2={lx(a + b)} y2={146} color="var(--c-return)" width={2.5} />
      <line x1={lx(0)} y1={116} x2={lx(0)} y2={axisY} style={{ ...thin, strokeDasharray: '3 3' }} />
      <line x1={lx(a)} y1={116} x2={lx(a)} y2={axisY} style={{ ...thin, strokeDasharray: '3 3' }} />
      <line x1={lx(a + b)} y1={146} x2={lx(a + b)} y2={axisY} style={{ ...thin, strokeDasharray: '3 3' }} />
    </Diagram>
  );
}

/** (1.5): one dollar split between two assets; each part grows by its own gross return; the parts add up. */
export function PortfolioDiagram() {
  const weights = [0.5, 0.5];
  const returns = [0.1, -0.02];
  const parts = weights.map((w, i) => w * (1 + returns[i]));
  const Rp = portfolioReturn(weights, returns);
  const [yA, yB, yM] = [44, 156, 100];
  const labels: DiagramLabel[] = [
    { x: 30, y: yM, tex: '\\$1' },
    { x: 150, y: yA, tex: `\\$${fixed(weights[0])}` },
    { x: 150, y: yB, tex: `\\$${fixed(weights[1])}` },
    { x: 276, y: yA, tex: `\\$${fixed(parts[0])}` },
    { x: 276, y: yB, tex: `\\$${fixed(parts[1])}` },
    { x: 372, y: yM, tex: `\\$${fixed(1 + Rp)}` },
    { x: 44, y: 48, tex: `w_A = ${weights[0]}` },
    { x: 44, y: 152, tex: `w_B = ${weights[1]}` },
    { x: 213, y: yA - 6, tex: `\\Ret{\\times ${fixed(1 + returns[0])}}`, anchor: 'n', color: 'var(--c-return)' },
    { x: 213, y: yB - 6, tex: `\\Ret{\\times ${fixed(1 + returns[1])}}`, anchor: 'n', color: 'var(--c-return)' },
    { x: 213, y: yA + 6, tex: '\\text{asset A}', anchor: 's', color: 'var(--text-muted)' },
    { x: 213, y: yB + 6, tex: '\\text{asset B}', anchor: 's', color: 'var(--text-muted)' },
  ];
  return (
    <Diagram
      title="A portfolio: split the dollar, grow each part, add up"
      ariaLabel={`One dollar is split into ${fixed(weights[0])} dollars in asset A and ${fixed(weights[1])} in asset B. A returns ${returns[0] * 100}%, so its part grows to ${fixed(parts[0])}; B returns ${returns[1] * 100}%, so its part becomes ${fixed(parts[1])}. Together they are ${fixed(1 + Rp)} dollars: a portfolio return of ${fixed(Rp)}, the weighted average of the two simple returns.`}
      caption={`$${fixed(weights[0])} \\times ${fixed(1 + returns[0])} + ${fixed(weights[1])} \\times ${fixed(1 + returns[1])} = ${fixed(parts[0])} + ${fixed(parts[1])} = ${fixed(1 + Rp)}$, so $\\Ret{R_p} = ${fixed(Rp)} = ${weights[0]}(${fixed(returns[0])}) + ${weights[1]}(${fixed(returns[1])})$.`}
      width={400}
      height={200}
      labels={labels}
    >
      <Arrow x1={46} y1={yM - 8} x2={126} y2={yA + 8} />
      <Arrow x1={46} y1={yM + 8} x2={126} y2={yB - 8} />
      <Arrow x1={174} y1={yA} x2={250} y2={yA} color="var(--c-return)" />
      <Arrow x1={174} y1={yB} x2={250} y2={yB} color="var(--c-return)" />
      <Arrow x1={302} y1={yA + 8} x2={350} y2={yM - 10} />
      <Arrow x1={302} y1={yB - 8} x2={350} y2={yM + 10} />
    </Diagram>
  );
}

/** (1.6): the T-bill rate is fixed at t; the stock's return is one of many paths and is known only at t+1. */
export function ExcessTimelineDiagram() {
  const [t0, t1, y0, yf, yR] = [70, 310, 112, 100, 52];
  const fan = [70, 86, 124, 146, 168];
  const labels: DiagramLabel[] = [
    { x: t0, y: 190, tex: 't', anchor: 's' },
    { x: t1, y: 190, tex: 't+1', anchor: 's' },
    { x: t0, y: 212, tex: '\\Rf{R^f_t} \\text{ known}', anchor: 's' },
    { x: t1, y: 212, tex: '\\Ret{R_{t+1}} \\text{ known}', anchor: 's' },
    { x: 190, y: 110, tex: '\\Rf{R^f_t}', anchor: 's', color: 'var(--c-rf)' },
    { x: t1, y: yR - 6, tex: '\\Ret{R_{t+1}}', anchor: 'n', color: 'var(--c-return)' },
    { x: t1 + 22, y: (yR + yf) / 2, tex: '\\Ret{R^e_{t+1}}', anchor: 'e', color: 'var(--c-return)' },
  ];
  return (
    <Diagram
      title="The risk-free rate is known in advance; the return is not"
      ariaLabel="A timeline from t to t plus one. From t, one orange line runs straight to t plus one: the T-bill return, fixed when you buy. A fan of faint blue lines shows returns the stock could have; one bold blue line is the return that happened. At t plus one, a bracket marks the excess return, the realised return minus the T-bill rate."
      caption="The T-bill pays a rate fixed at $t$, so it carries the date $t$. The stock's return is one of many possible paths (faint) until $t+1$; the bold path is the one that happened. The excess return is the gap at $t+1$; it is negative when the stock ends below the bill."
      width={400}
      height={240}
      labels={labels}
    >
      {fan.map((y, i) => <line key={i} x1={t0} y1={y0} x2={t1} y2={y} style={{ stroke: 'var(--c-return)', strokeWidth: 1.2, strokeOpacity: 0.3 }} />)}
      <line x1={t0} y1={y0} x2={t1} y2={yR} style={{ stroke: 'var(--c-return)', strokeWidth: 2.5 }} />
      <line x1={t0} y1={y0} x2={t1} y2={yf} style={{ stroke: 'var(--c-rf)', strokeWidth: 2.5 }} />
      <circle cx={t0} cy={y0} r={4} style={{ fill: 'var(--text)' }} />
      <path d={`M ${t1 + 8} ${yR} h 6 V ${yf} h -6`} style={{ fill: 'none', stroke: 'var(--c-return)', strokeWidth: 1.8 }} />
      <line x1={30} y1={182} x2={370} y2={182} style={thin} />
      <line x1={t0} y1={177} x2={t0} y2={187} style={{ ...thin, strokeWidth: 1.5 }} />
      <line x1={t1} y1={177} x2={t1} y2={187} style={{ ...thin, strokeWidth: 1.5 }} />
    </Diagram>
  );
}
