import { Line, Point, Polyline } from 'mafs';
import { useState } from 'react';
import { crraSdf } from '../../lib/finance/sdf';
import { Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { Label, PlotFrame } from './PlotFrame';
import { POWER_CURVE } from './sdfSamples';

const HEIGHT = 280;
const X: [number, number] = [0.9, 1.1];
const Y: [number, number] = [0, 2];
const GRID = Array.from({ length: 81 }, (_, i) => X[0] + ((X[1] - X[0]) * i) / 80);

/**
 * Chapter 8, eq. (8.7): the power-utility SDF M = δ (C_{t+1}/C_t)^{−γ} against gross consumption growth. A fall in
 * consumption raises M, and a larger γ makes the curve steeper. The two dots are the chapter's examples, 2% down and
 * 2% up.
 */
export default function PowerSdfCurve() {
  const [gamma, setGamma] = useState<number>(POWER_CURVE.gamma);
  const { delta, growth } = POWER_CURVE;
  const curve = GRID.map((g) => [g, crraSdf(delta, gamma, g)] as [number, number]).filter(([, m]) => m <= Y[1]);
  const [down, up] = growth.map((g) => crraSdf(delta, gamma, g));

  return (
    <WidgetFrame
      title="The power-utility SDF"
      ariaLabel={`Gross consumption growth across, from 0.90 to 1.10, and the SDF up. The curve delta times growth to the power minus ${gamma} falls from left to right and passes through ${delta} at no growth. At 2% lower consumption M is ${down.toFixed(2)}; at 2% higher consumption it is ${up.toFixed(2)}.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame x={X} y={Y} height={HEIGHT} xTicks={[0.9, 0.95, 1, 1.05, 1.1]} yTicks={[0, 0.5, 1, 1.5, 2]}
          formatX={(v) => v.toFixed(2)} formatY={(v) => v.toFixed(1)} xLabel="consumption growth, C(t+1)/C(t)" yLabel="SDF, M" marginLeft={38}>
          <Line.Segment point1={[1, Y[0]]} point2={[1, Y[1]]} color="var(--text-muted)" weight={1} style="dashed" />
          <Polyline points={curve} color="var(--c-sdf)" weight={2.5} fillOpacity={0} />
          {[down, up].map((m, i) => m <= Y[1] && [
            <Line.Segment key={`s${i}`} point1={[growth[i], 0]} point2={[growth[i], m]} color="var(--c-sdf)" weight={1} style="dashed" />,
            <Point key={`p${i}`} x={growth[i]} y={m} color="var(--c-sdf)" />,
            <Label key={`l${i}`} x={growth[i]} y={m} attach={i === 0 ? 'sw' : 'ne'} attachDistance={8} size={12} color="var(--c-sdf)">
              {`${i === 0 ? '2% down' : '2% up'}: M = ${m.toFixed(2)}`}
            </Label>,
          ])}
        </PlotFrame>
      }
      controls={<Slider label="Risk aversion $\gamma$" value={gamma} min={0} max={20} step={1} color="var(--c-sdf)" onChange={setGamma} />}
      readout={
        <dl className="readout-grid">
          <dt><RichText>{`$\\SDF{M}$ when $C_{t+1}/C_t = ${growth[0]}$`}</RichText></dt>
          <dd style={{ color: 'var(--c-sdf)' }}>{down.toFixed(3)}</dd>
          <dt><RichText>{`$\\SDF{M}$ when $C_{t+1}/C_t = ${growth[1]}$`}</RichText></dt>
          <dd style={{ color: 'var(--c-sdf)' }}>{up.toFixed(3)}</dd>
          <dt>Ratio, bad over good</dt>
          <dd>{(down / up).toFixed(3)}</dd>
        </dl>
      }
      caption={`No data: the formula $\\SDF{M} = \\delta (C_{t+1}/C_t)^{-\\gamma}$ with $\\delta = ${delta}$. At $\\gamma = 0$ the curve is flat at $\\delta$: a dollar is worth the same in every state.`}
    />
  );
}
