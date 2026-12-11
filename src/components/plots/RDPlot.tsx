import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import type { RDOrder, RDSide } from '../../lib/stats/rd';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  BIN_WIDTH, CUT, CUTOFF_PARAMS, cutoffSample, DEFAULT_BANDWIDTH, RD_SEED, rankBins, rdView, sideValue, WINDOW,
  type Design, type Month,
} from './benchmarkingSample';
import { clamp } from './format';
import { Label, PlotFrame } from './PlotFrame';

type Order = 'linear' | 'quadratic';

const RETURN_HEIGHT = 260;
const MEMBER_HEIGHT = 150;
const HEIGHT = RETURN_HEIGHT + MEMBER_HEIGHT;
const X: [number, number] = [CUT - WINDOW, CUT + WINDOW];
const X_TICKS = [700, 800, 900, 1000, 1100, 1200, 1300];
/** Bin means beyond these sit on the edge of the panel. */
const RETURN_RANGE: [number, number] = [-0.06, 0.1];
const MEMBER_RANGE: [number, number] = [0, 1];
const FIT_STEPS = 40;

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const signed = (v: number, digits = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const MONTH_NAME: Record<Month, string> = { june: 'June', may: 'May' };

/** The side's polynomial from the cut-off out to the bandwidth, as points. */
function fitPoints(side: RDSide, from: number, to: number, range: [number, number]): [number, number][] {
  return Array.from({ length: FIT_STEPS + 1 }, (_, i) => {
    const rank = from + (to - from) * i / FIT_STEPS;
    return [rank, clamp(sideValue(side, rank), ...range)] as [number, number];
  });
}

/**
 * Chapter 57: seeded stocks around the Russell 1000/2000 cut-off, an addition design. Top: mean June (or May)
 * return in bins of ten ranks, the two local fits within the bandwidth and the jump at the cut-off. Bottom: the share
 * of each bin that joined the bottom index, with its own fits (the first stage). Left of the cut-off (filled dots,
 * solid fits) stocks stay in the top index; right of it (open dots, dashed fits) most join the bottom index. All
 * numbers come from simulateIndexCutoff, sharpRD, fuzzyRD, localPolynomial and binnedMeans through benchmarkingSample.ts.
 */
export default function RDPlot({ initialBandwidth = DEFAULT_BANDWIDTH, initialMonth = 'june' }: { initialBandwidth?: number; initialMonth?: Month }) {
  const [bandwidth, setBandwidth] = useState(initialBandwidth);
  const [order, setOrder] = useState<Order>('linear');
  const [month, setMonth] = useState<Month>(initialMonth);
  const [design, setDesign] = useState<Design>('fuzzy');
  const [seed, setSeed] = useState(RD_SEED);

  const p: RDOrder = order === 'linear' ? 1 : 2;
  const sample = useMemo(() => cutoffSample(seed), [seed]);
  const returnBins = useMemo(() => rankBins(sample, sample[month]), [sample, month]);
  const memberBins = useMemo(() => rankBins(sample, sample.member), [sample]);
  const view = useMemo(() => rdView(sample, month, design, bandwidth, p), [sample, month, design, bandwidth, p]);
  const reducedJump = view.returnFit.right.limit - view.returnFit.left.limit;

  const panel = (
    bins: { center: number; mean: number }[], fit: { left: RDSide; right: RDSide }, range: [number, number],
    color: string, jumpLabel: string,
  ) => (
    <>
      <Line.Segment point1={[CUT - bandwidth, range[0]]} point2={[CUT - bandwidth, range[1]]} color="var(--text-muted)" weight={1} style="dashed" />
      <Line.Segment point1={[CUT + bandwidth, range[0]]} point2={[CUT + bandwidth, range[1]]} color="var(--text-muted)" weight={1} style="dashed" />
      <Line.Segment point1={[CUT, range[0]]} point2={[CUT, range[1]]} color="var(--axis)" weight={1.5} />
      {bins.map((bin) => {
        const right = bin.center > CUT;
        const inside = Math.abs(bin.center - CUT) <= bandwidth;
        const y = clamp(bin.mean, ...range);
        return (
          <Point
            key={bin.center}
            x={bin.center}
            y={y}
            color={color}
            opacity={inside ? 0.9 : 0.3}
            svgCircleProps={right ? { r: 3.5, style: { fill: 'none', stroke: color, strokeWidth: 1.5, opacity: inside ? 0.9 : 0.3 } } : { r: 3.5 }}
          />
        );
      })}
      <Polyline points={fitPoints(fit.left, CUT - bandwidth, CUT, range)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      <Polyline points={fitPoints(fit.right, CUT, CUT + bandwidth, range)} color="var(--c-model)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
      <Line.Segment point1={[CUT, clamp(fit.left.limit, ...range)]} point2={[CUT, clamp(fit.right.limit, ...range)]} color="var(--text)" weight={3.5} />
      <Label x={CUT} y={clamp((fit.left.limit + fit.right.limit) / 2, ...range)} attach="w" attachDistance={8} size={12} color="var(--text)">{jumpLabel}</Label>
    </>
  );

  const plot = (
    <>
      <PlotFrame
        x={X}
        y={RETURN_RANGE}
        height={RETURN_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[-0.05, 0, 0.05, 0.1]}
        formatY={(v) => pct(v, 0)}
        yLabel={`${MONTH_NAME[month]} return, % a month`}
        baseline={0}
      >
        {panel(returnBins, view.returnFit, RETURN_RANGE, 'var(--c-data)', `jump ${signed(reducedJump)}`)}
      </PlotFrame>
      <PlotFrame
        x={X}
        y={MEMBER_RANGE}
        height={MEMBER_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[0, 0.5, 1]}
        formatY={(v) => pct(v, 0)}
        xLabel="end-of-May size rank"
        yLabel="share in bottom index"
      >
        {panel(memberBins, view.memberFit, MEMBER_RANGE, 'var(--c-prob)', `jump ${(view.memberFit.right.limit - view.memberFit.left.limit).toFixed(2)}`)}
      </PlotFrame>
    </>
  );

  return (
    <WidgetFrame
      title="A jump at the index cut-off"
      ariaLabel={`Two panels against end-of-May size rank from ${X[0]} to ${X[1]}, cut-off at ${CUT}, simulated sample seed ${seed}. Top: mean ${MONTH_NAME[month]} return in bins of ${BIN_WIDTH} ranks, filled dots left of the cut-off where stocks stay in the top index and open dots right of it where most join the bottom index, with a ${order} fit on each side within ${bandwidth} ranks; the fitted lines jump by ${signed(reducedJump)} at the cut-off. Bottom: the share of each bin in the bottom index, which jumps by ${(view.memberFit.right.limit - view.memberFit.left.limit).toFixed(2)}. The ${design} estimate is ${signed(view.estimate)} with a standard error of ${pct(view.standardError)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Bandwidth $\mathit{bw}$, ranks" value={bandwidth} min={50} max={300} step={10} onChange={setBandwidth} />
          <Segmented label="Order" value={order} onChange={setOrder} options={[
            { value: 'linear', label: 'Linear' },
            { value: 'quadratic', label: 'Quadratic' },
          ]} />
          <Segmented label="Month" value={month} onChange={setMonth} options={[
            { value: 'june', label: 'June' },
            { value: 'may', label: 'May (placebo)' },
          ]} />
          <Segmented label="Design" value={design} onChange={setDesign} options={[
            { value: 'sharp', label: 'Sharp' },
            { value: 'fuzzy', label: 'Fuzzy' },
          ]} />
          <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            <span>● left: stay in top index</span>
            <span>○ right: most join bottom</span>
            <span style={{ color: 'var(--c-model)' }}>— left fit, – – right fit</span>
          </p>
          <dl className="readout-grid">
            <dt>Bandwidth</dt>
            <dd>±{bandwidth} ranks</dd>
            <dt>Stocks inside</dt>
            <dd>{view.nobs.toLocaleString('en-US')} stock-years</dd>
            <dt><RichText>{`${design === 'fuzzy' ? 'Fuzzy' : 'Sharp'} $\\tau_{\\mathrm{RD}}$`}</RichText></dt>
            <dd>{signed(view.estimate)}</dd>
            <dt>Standard error</dt>
            <dd>{pct(view.standardError)}</dd>
            <dt>First stage</dt>
            <dd>{view.firstStage === null ? 'not used (sharp)' : view.firstStage.toFixed(3)}</dd>
            <dt>Seed</dt>
            <dd>{seed}</dd>
          </dl>
        </>
      }
      caption={`Simulated (seeded, seed ${seed}): last year's top-index stocks ranked by end-of-May size over ${CUTOFF_PARAMS.years} years, with a planted June effect of ${pct(CUTOFF_PARAMS.effect, 0)} for joining the bottom index and none in May. Sharp treats crossing the cut-off as joining, so it measures the jump in returns; fuzzy divides that jump by the jump in membership. White standard errors, which ignore clustering by year. Russell membership data are licensed and not supplied here.`}
    />
  );
}
