import { Diagram, type DiagramLabel } from './Diagram';

// Square of side ê0 = 160 viewBox units, gap g = 50: drawn for 0 < g < ê0, the model moving towards the return.
const X = 110;
const Y = 30;
const A = 160;
const G = 50;

/**
 * Chapter 13: why ê0² − ê1² = 2ê0 g − g² with g = r̂ − r̄ and ê1 = ê0 − g, (13.5). The big square is the mean's
 * squared error ê0²; the filled square in its corner is the model's, ê1² = (ê0 − g)². What is left is an L: two
 * strips of ê0 × g that overlap in a g × g corner, so the L is 2ê0 g − g². Static: no client directive.
 */
export default function ErrorSquaresDiagram() {
  const labels: DiagramLabel[] = [
    { x: X + (A - G) / 2, y: Y + G + (A - G) / 2, tex: '\\Err{\\hat e_1}^{2}', color: 'var(--c-model)' },
    { x: X + (A - G) / 2, y: Y + G / 2, tex: '\\Err{\\hat e_0}\\,g', color: 'var(--c-signal)' },
    { x: X + A - G / 2, y: Y + G + (A - G) / 2, tex: '\\Err{\\hat e_0}\\,g', color: 'var(--c-signal)' },
    { x: X + A + 8, y: Y + G / 2, tex: 'g^2', anchor: 'e', color: 'var(--c-error)' },
    { x: X + (A - G) / 2, y: Y + A + 6, tex: '\\Err{\\hat e_1}', anchor: 's' },
    { x: X + A - G / 2, y: Y + A + 6, tex: 'g', anchor: 's' },
    { x: X - 8, y: Y + A / 2, tex: '\\Err{\\hat e_0}', anchor: 'w' },
  ];
  return (
    <Diagram
      title="The gain of one date, as areas"
      ariaLabel="A big square whose side is the mean's forecast error. In its lower-left corner sits a smaller filled square whose side is the model's error, the mean's error minus the gap between the two forecasts. The rest of the big square is an L made of two strips, each the mean's error times the gap, which overlap in a small corner square, the gap squared. So the mean's squared error minus the model's squared error is two strips minus the corner: twice the mean's error times the gap, minus the gap squared."
      caption="Drawn for a gap $g = \Model{\hat r^e_{t+1}} - \Data{\bar r^e_t}$ between 0 and $\Err{\hat e_{0,t+1}}$: the model moved towards the return, but not past it. The big square is $\Err{\hat e_0}^2$, the filled one $\Err{\hat e_1}^2 = (\Err{\hat e_0} - g)^2$. The two strips cover the L once and its corner twice, so the L, the gain, is $2\Err{\hat e_0}\,g - g^2$."
      width={360}
      height={230}
      labels={labels}
    >
      <rect x={X} y={Y + G} width={A - G} height={A - G} style={{ fill: 'var(--c-model)', fillOpacity: 0.35, stroke: 'var(--c-model)', strokeWidth: 1.5 }} />
      <rect x={X} y={Y} width={A} height={G} style={{ fill: 'var(--c-signal)', fillOpacity: 0.22, stroke: 'none' }} />
      <rect x={X + A - G} y={Y} width={G} height={A} style={{ fill: 'var(--c-signal)', fillOpacity: 0.22, stroke: 'none' }} />
      <rect x={X + A - G} y={Y} width={G} height={G} style={{ fill: 'none', stroke: 'var(--c-error)', strokeWidth: 2, strokeDasharray: '5 3' }} />
      <rect x={X} y={Y} width={A} height={A} style={{ fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 }} />
    </Diagram>
  );
}
