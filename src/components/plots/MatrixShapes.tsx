import type { CSSProperties } from 'react';
import { Tex } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';

export interface MatrixBlock {
  /** TeX name written under the box, e.g. "\\mm{X}'". */
  tex: string;
  /** Drawn size in grid units, kept to scale: use 2 for K and about 8 for T, so a K × K box is square. */
  rows: number;
  cols: number;
  /** TeX dimension written under the box, e.g. "K \\times T". */
  dims: string;
  /** CSS colour of the outline and tint, e.g. "var(--c-data)". Neutral when omitted. */
  color?: string;
  /** TeX entries, row by row: draws what is inside the matrix. */
  entries?: string[][];
}

/** An operator between blocks, in TeX: "=", "\\times", "+" and so on. */
export interface MatrixOperator {
  op: string;
}

interface MatrixShapesProps {
  title: string;
  /** Plain-language summary for screen readers. */
  ariaLabel: string;
  caption?: string;
  terms: (MatrixBlock | MatrixOperator)[];
}

/**
 * A matrix product drawn as boxes whose shapes follow their dimensions, so that a reader sees why
 * (X'X)⁻¹X'y is K × 1 before reading the algebra. Each box is to scale; its name and size sit under it.
 * With `entries`, the box shows what is inside. A grid unit is 18px, 12px on a phone (widgets.css).
 * Static: Astro renders it at build time. The boxes wrap onto a new line on a narrow screen.
 */
export function MatrixShapes({ title, ariaLabel, caption, terms }: MatrixShapesProps) {
  return (
    <WidgetFrame
      title={title}
      ariaLabel={ariaLabel}
      plotHeight={0}
      caption={caption}
      plot={
        <div className="matrix-shapes">
          {terms.map((term, i) => {
            if ('op' in term) return <span key={i} className="matrix-op"><Tex>{term.op}</Tex></span>;
            const color = term.color ?? 'var(--text-muted)';
            const style: CSSProperties = term.entries
              ? { ['--box' as string]: color, gridTemplateColumns: `repeat(${term.entries[0].length}, auto)` }
              : { ['--box' as string]: color, width: `calc(${term.cols} * var(--matrix-unit))`, height: `calc(${term.rows} * var(--matrix-unit))` };
            return (
              <span key={i} className="matrix-term">
                <span className={term.entries ? 'matrix-box matrix-entries' : 'matrix-box'} style={style}>
                  {term.entries?.flat().map((entry, j) => <span key={j}><Tex>{entry}</Tex></span>)}
                </span>
                <span className="matrix-name"><Tex>{term.tex}</Tex></span>
                <span className="matrix-dims"><Tex>{term.dims}</Tex></span>
              </span>
            );
          })}
        </div>
      }
    />
  );
}
