import { Diagram, type DiagramLabel } from './Diagram';

const DEG = Math.PI / 180;

/** A point at angle a (degrees, counter-clockwise from across) and distance r from (cx, cy), in SVG coordinates. */
const polar = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.cos(a * DEG), cy - r * Math.sin(a * DEG)];

const arrowHead = (from: [number, number], to: [number, number], size = 9) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const left = [to[0] - size * Math.cos(a - 0.4), to[1] - size * Math.sin(a - 0.4)];
  const right = [to[0] - size * Math.cos(a + 0.4), to[1] - size * Math.sin(a + 0.4)];
  return `${to[0]},${to[1]} ${left[0]},${left[1]} ${right[0]},${right[1]}`;
};

function Arrow({ from, to, color, width = 2, dash }: { from: [number, number]; to: [number, number]; color: string; width?: number; dash?: string }) {
  return (
    <>
      <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} style={{ stroke: color, strokeWidth: width, strokeDasharray: dash }} />
      <polygon points={arrowHead(from, to)} style={{ fill: color }} />
    </>
  );
}

/**
 * Chapter 6: one month's deviation from the mean, its shadow on the line along a direction w, and the gap at a right
 * angle to the line. Pythagoras splits the squared length into the part along w and the part across it, which is
 * why the most variance along w and the least lost across it are the same choice. Static: no client directive.
 */
export function ShadowDiagram() {
  const origin: [number, number] = [70, 175];
  const angle = 18;
  const u = [Math.cos(angle * DEG), -Math.sin(angle * DEG)];
  const point: [number, number] = [255, 45];
  const along = (point[0] - origin[0]) * u[0] + (point[1] - origin[1]) * u[1];
  const shadow: [number, number] = [origin[0] + along * u[0], origin[1] + along * u[1]];
  const lineEnd = polar(origin[0], origin[1], 300, angle);
  const lineStart = polar(origin[0], origin[1], -40, angle);
  const wTip = polar(origin[0], origin[1], 70, angle);
  // The small square that marks the right angle at the shadow.
  const n = [-u[1], u[0]];
  const side = 10;
  const corner = [
    [shadow[0] - side * u[0], shadow[1] - side * u[1]],
    [shadow[0] - side * u[0] - side * n[0], shadow[1] - side * u[1] - side * n[1]],
    [shadow[0] - side * n[0], shadow[1] - side * n[1]],
  ];
  const labels: DiagramLabel[] = [
    { x: origin[0] - 8, y: origin[1] + 6, tex: '\\bar{\\vv z}', anchor: 'sw' },
    { x: point[0] + 10, y: point[1], tex: '\\Data{\\vv z_t}', anchor: 'e', color: 'var(--c-data)' },
    { x: wTip[0] + 4, y: wTip[1] + 8, tex: '\\vv w', anchor: 's' },
    { x: (origin[0] + point[0]) / 2 - 12, y: (origin[1] + point[1]) / 2 - 10, tex: '\\tilde{\\vv z}_t', anchor: 'e', color: 'var(--c-data)' },
    { x: (origin[0] + shadow[0]) / 2 + 40, y: (origin[1] + shadow[1]) / 2 + 22, tex: '\\Factor{(\\vv w\'\\tilde{\\vv z}_t)\\,\\vv w}', anchor: 'n', color: 'var(--c-factor)' },
    { x: (point[0] + shadow[0]) / 2 + 14, y: (point[1] + shadow[1]) / 2, tex: '\\Err{\\text{gap}}', anchor: 'e', color: 'var(--c-error)' },
  ];
  return (
    <Diagram
      title="A month, its shadow on the line, and the gap"
      ariaLabel="From the mean point z-bar, an arrow goes to one month's point z_t; this is z-tilde_t. A line through the mean points along the direction w. Dropping a perpendicular from z_t onto the line gives the shadow, at distance w' z-tilde_t along the line. The shadow and the gap meet at a right angle, so the squared length of z-tilde_t is the squared shadow plus the squared gap."
      caption="Pythagoras: $\lVert\tilde{\vv z}_t\rVert^2 = (\vv w'\tilde{\vv z}_t)^2 + \text{gap}^2$. The left side does not depend on $\vv w$, so the direction with the longest shadows is the direction with the shortest gaps."
      width={360}
      height={210}
      labels={labels}
    >
      <line x1={lineStart[0]} y1={lineStart[1]} x2={lineEnd[0]} y2={lineEnd[1]} style={{ stroke: 'var(--text-muted)', strokeWidth: 1.2 }} />
      <Arrow from={origin} to={point} color="var(--c-data)" />
      <line x1={origin[0]} y1={origin[1]} x2={shadow[0]} y2={shadow[1]} style={{ stroke: 'var(--c-factor)', strokeWidth: 5, strokeOpacity: 0.7 }} />
      <line x1={point[0]} y1={point[1]} x2={shadow[0]} y2={shadow[1]} style={{ stroke: 'var(--c-error)', strokeWidth: 2, strokeDasharray: '5 4' }} />
      <polyline points={corner.map((p) => p.join(',')).join(' ')} style={{ fill: 'none', stroke: 'var(--text-muted)', strokeWidth: 1 }} />
      <Arrow from={origin} to={wTip} color="var(--text)" width={2.5} />
      <circle cx={origin[0]} cy={origin[1]} r={4} style={{ fill: 'var(--text)' }} />
      <circle cx={point[0]} cy={point[1]} r={4.5} style={{ fill: 'var(--c-data)' }} />
    </Diagram>
  );
}

/**
 * Chapter 6: a direction w on the unit circle, written as a mix of the two eigenvectors, w = c_1 q_1 + c_2 q_2. The
 * shadows of w on the two axes are c_1 = cos(θ − θ_1) and c_2 = sin(θ − θ_1), so c_1² + c_2² = 1. Drawn with the axes
 * of the chapter's two portfolios (θ_1 = 65°) and w at 30°. Static: no client directive.
 */
export function EigenMixDiagram() {
  const centre: [number, number] = [180, 125];
  const radius = 95;
  const theta1 = 65;
  const theta = 30;
  const q1 = polar(...centre, radius, theta1);
  const q2 = polar(...centre, radius, theta1 + 90);
  const w = polar(...centre, radius, theta);
  const c1 = Math.cos((theta - theta1) * DEG);
  const c2 = Math.sin((theta - theta1) * DEG);
  const foot1 = polar(...centre, radius * c1, theta1);
  // c_2 < 0 here: the shadow on q_2 falls on the far side of the centre.
  const foot2 = polar(...centre, radius * c2, theta1 + 90);
  const ends = [polar(...centre, -radius * 1.15, theta1), polar(...centre, radius * 1.15, theta1), polar(...centre, -radius * 1.15, theta1 + 90), polar(...centre, radius * 1.15, theta1 + 90)];
  const labels: DiagramLabel[] = [
    { x: q1[0] + 6, y: q1[1] - 4, tex: '\\vv q_1', anchor: 'e' },
    { x: q2[0] - 6, y: q2[1] - 4, tex: '\\vv q_2', anchor: 'w' },
    { x: w[0] + 8, y: w[1], tex: '\\vv w', anchor: 'e' },
    { x: (centre[0] + foot1[0]) / 2 - 8, y: (centre[1] + foot1[1]) / 2, tex: 'c_1', anchor: 'w', color: 'var(--c-factor)' },
    { x: foot2[0] - 2, y: foot2[1] + 8, tex: 'c_2', anchor: 'sw', color: 'var(--c-factor)' },
    { x: 18, y: 22, tex: 'c_1^2 + c_2^2 = 1', anchor: 'e' },
  ];
  return (
    <Diagram
      title="A direction is a mix of the eigenvectors"
      ariaLabel="A circle of radius one with two axes at a right angle, q1 at 65 degrees and q2 at 155 degrees. A direction w at 30 degrees ends on the circle. Its shadow on the q1 axis has length c1, about 0.82, and its shadow on the q2 axis has length c2, about minus 0.57. The two shadows and w form a right triangle, so c1 squared plus c2 squared is one."
      caption="Drawn with the axes of the two portfolios ($\hat\theta_1 = 65°$) and $\vv w$ at $30°$: $c_1 = \cos(-35°) = 0.82$ and $c_2 = \sin(-35°) = -0.57$. So $\vv w'\hat{\mm\Sigma}\vv w = 0.67\,\hat\ell_1 + 0.33\,\hat\ell_2$."
      width={360}
      height={250}
      labels={labels}
    >
      <circle cx={centre[0]} cy={centre[1]} r={radius} style={{ fill: 'none', stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '3 4' }} />
      <line x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} style={{ stroke: 'var(--text-muted)', strokeWidth: 1 }} />
      <line x1={ends[2][0]} y1={ends[2][1]} x2={ends[3][0]} y2={ends[3][1]} style={{ stroke: 'var(--text-muted)', strokeWidth: 1 }} />
      <Arrow from={centre} to={q1} color="var(--text-muted)" width={1.5} />
      <Arrow from={centre} to={q2} color="var(--text-muted)" width={1.5} />
      <line x1={w[0]} y1={w[1]} x2={foot1[0]} y2={foot1[1]} style={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '4 3' }} />
      <line x1={w[0]} y1={w[1]} x2={foot2[0]} y2={foot2[1]} style={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '4 3' }} />
      <line x1={centre[0]} y1={centre[1]} x2={foot1[0]} y2={foot1[1]} style={{ stroke: 'var(--c-factor)', strokeWidth: 5, strokeOpacity: 0.7 }} />
      <line x1={centre[0]} y1={centre[1]} x2={foot2[0]} y2={foot2[1]} style={{ stroke: 'var(--c-factor)', strokeWidth: 5, strokeOpacity: 0.7 }} />
      <Arrow from={centre} to={w} color="var(--text)" width={2.5} />
      <circle cx={centre[0]} cy={centre[1]} r={3.5} style={{ fill: 'var(--text)' }} />
    </Diagram>
  );
}
