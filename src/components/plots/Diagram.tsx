import type { CSSProperties, ReactNode } from 'react';
import { Tex } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';

type Anchor = 'c' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface DiagramLabel {
  /** Position in viewBox units. */
  x: number;
  y: number;
  /** TeX, with the course macros. */
  tex: string;
  /** Which side of (x, y) the label sits on; 'c' centres it. */
  anchor?: Anchor;
  /** CSS colour, e.g. "var(--c-return)". */
  color?: string;
}

interface DiagramProps {
  title: string;
  /** Plain-language summary for screen readers. */
  ariaLabel: string;
  caption?: string;
  /** viewBox size: the drawing scales to the column width and keeps this aspect ratio. */
  width: number;
  height: number;
  /** Labels stay at reading size at every width, so keep them short and away from the edges. */
  labels?: DiagramLabel[];
  /** SVG shapes in viewBox units. Colour them with style={{ stroke: 'var(--c-…)' }}, never hex. */
  children: ReactNode;
}

const SHIFT: Record<Anchor, string> = {
  c: 'translate(-50%, -50%)',
  n: 'translate(-50%, -100%)',
  s: 'translate(-50%, 0)',
  e: 'translate(0, -50%)',
  w: 'translate(-100%, -50%)',
  ne: 'translate(0, -100%)',
  nw: 'translate(-100%, -100%)',
  se: 'translate(0, 0)',
  sw: 'translate(-100%, 0)',
};

/**
 * A static schematic figure: inline SVG plus TeX labels, in the same card as a widget. It needs no client
 * directive: Astro renders it to HTML at build time. Use it for pictures of an idea (a bowl, a geometric sum,
 * a timeline); data plots use PlotFrame, and matrix products use MatrixShapes.
 */
export function Diagram({ title, ariaLabel, caption, width, height, labels = [], children }: DiagramProps) {
  const box: CSSProperties = { position: 'relative', width: '100%', aspectRatio: `${width} / ${height}` };
  return (
    <WidgetFrame
      title={title}
      ariaLabel={ariaLabel}
      plotHeight={0}
      caption={caption}
      plot={
        <div className="diagram" style={box}>
          <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
            {children}
          </svg>
          {labels.map((label, i) => (
            <span
              key={i}
              className="diagram-label"
              style={{
                left: `${(label.x / width) * 100}%`,
                top: `${(label.y / height) * 100}%`,
                transform: SHIFT[label.anchor ?? 'c'],
                color: label.color ?? 'var(--text)',
              }}
            >
              <Tex>{label.tex}</Tex>
            </span>
          ))}
        </div>
      }
    />
  );
}
