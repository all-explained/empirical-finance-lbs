import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  assetState, DEFAULT_MEMBERS, DEFAULT_SHARE, DEFAULT_TILT, demandCurves, inclusionGap, MIN_MEMBERS, SHARE_GRID, STOCKS,
  stockEconomy,
} from './benchmarkingSample';
import { clamp } from './format';
import { Label, PlotFrame } from './PlotFrame';

type Membership = 'in' | 'out';

const PRICE_HEIGHT = 200;
const RETURN_HEIGHT = 200;
const HEIGHT = PRICE_HEIGHT + RETURN_HEIGHT;
const X: [number, number] = [0, 1];
const X_TICKS = [0, 0.25, 0.5, 0.75, 1];
/** The highest price on any setting is $109.58 (two members, c_B = 1, ω_B = 1), the lowest expected return −1.4%. */
const PRICE_RANGE: [number, number] = [100, 112];
const RETURN_RANGE: [number, number] = [-0.02, 0.08];
const ECONOMY = stockEconomy(DEFAULT_MEMBERS, true, 0, 0);
const RISK_FREE = ECONOMY.riskFree;
const PAYOFF_SD = Math.sqrt(ECONOMY.payoffCovariance[0][0]);
const CORRELATION = ECONOMY.payoffCovariance[0][1] / ECONOMY.payoffCovariance[0][0];

const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const signed = (v: number, digits = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const dollars = (v: number) => `$${v.toFixed(2)}`;
/** The weight slider runs from 10% to 50%: slider value v means 12 − v members, so the weight rises to the right. */
const SLIDER_TOP = STOCKS + MIN_MEMBERS;

/**
 * Chapter 57: one stock's price and expected return as the share ω_B of wealth run by benchmarked managers grows
 * from 0 to 1, with the stock in the benchmark (solid) or out of it (dashed). Ten identical stocks; the benchmark
 * holds `members` of them when the stock is in, so its benchmark weight is 1/members. Everything is computed by
 * benchmarkEquilibrium and priceEffectOfInclusion through benchmarkingSample.ts.
 */
export default function BenchmarkDemand({ initialMembership = 'in' }: { initialMembership?: Membership }) {
  const [membership, setMembership] = useState<Membership>(initialMembership);
  const [share, setShare] = useState(DEFAULT_SHARE);
  const [tilt, setTilt] = useState(DEFAULT_TILT);
  const [members, setMembers] = useState(DEFAULT_MEMBERS);

  const inside = membership === 'in';
  const curves = useMemo(() => demandCurves(members, tilt), [members, tilt]);
  const now = useMemo(() => assetState(members, inside, share, tilt), [members, inside, share, tilt]);
  const gap = useMemo(() => inclusionGap(members, share, tilt), [members, share, tilt]);
  const weightIfIn = 1 / members;

  const curve = (key: 'price' | 'expectedReturn', range: [number, number], color: string, units: (v: number) => string) => (
    <>
      {(['in', 'out'] as const).map((state) => {
        const chosen = state === membership;
        const points = (state === 'in' ? curves.inside : curves.outside)
          .map((s, i) => [SHARE_GRID[i], clamp(s[key], ...range)] as [number, number]);
        const end = points[points.length - 1];
        const other = (state === 'in' ? curves.outside : curves.inside)[points.length - 1][key];
        return (
          <g key={state}>
            <Polyline points={points} color={color} weight={chosen ? 3 : 1.5} strokeOpacity={chosen ? 1 : 0.55} strokeStyle={state === 'in' ? 'solid' : 'dashed'} fillOpacity={0} />
            <Label x={end[0]} y={end[1]} attach={(state === 'in') === (end[1] >= clamp(other, ...range)) ? 'nw' : 'sw'} attachDistance={4} size={12} color={color}>{state === 'in' ? 'in' : 'out'}</Label>
          </g>
        );
      })}
      <Point x={share} y={clamp(now[key], ...range)} color={color} />
      <Label x={share} y={clamp(now[key], ...range)} attach={share > 0.6 ? 'w' : 'e'} attachDistance={10} size={12} color={color}>{units(now[key])}</Label>
    </>
  );

  const plot = (
    <>
      <PlotFrame
        x={X}
        y={PRICE_RANGE}
        height={PRICE_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[100, 104, 108, 112]}
        formatY={(v) => `$${v}`}
        yLabel="price of one share, $"
      >
        {curve('price', PRICE_RANGE, 'var(--text)', dollars)}
      </PlotFrame>
      <PlotFrame
        x={X}
        y={RETURN_RANGE}
        height={RETURN_HEIGHT}
        xTicks={X_TICKS}
        yTicks={[-0.02, 0, 0.02, 0.04, 0.06, 0.08]}
        formatX={(v) => pct(v)}
        formatY={(v) => pct(v)}
        xLabel="share of wealth benchmarked"
        yLabel="expected return, %"
        baseline={0}
      >
        <Line.Segment point1={[0, RISK_FREE]} point2={[1, RISK_FREE]} color="var(--c-rf)" weight={1.5} style="dashed" />
        <Label x={0} y={RISK_FREE} attach="ne" attachDistance={4} size={12} color="var(--c-rf)">risk-free rate</Label>
        {curve('expectedReturn', RETURN_RANGE, 'var(--c-return)', (v) => pct(v, 2))}
      </PlotFrame>
    </>
  );

  return (
    <WidgetFrame
      title="What benchmarked money does to one stock"
      ariaLabel={`Two panels against the share of wealth run by benchmarked managers, from 0 to 100%. Ten identical stocks; the benchmark holds ${members} of them when the stock is in, so its weight would be ${pct(weightIfIn)}, and the managers' tilt to the benchmark is ${tilt.toFixed(2)}. Top: the stock's price in and out of the benchmark (solid and dashed); both rise with the share, the price in the benchmark faster. Bottom: its expected return, which falls with the share, faster in the benchmark, against a risk-free rate of ${pct(RISK_FREE)}. At a share of ${pct(share)}, ${inside ? 'in' : 'out of'} the benchmark, the price is ${dollars(now.price)} and the expected return ${pct(now.expectedReturn, 2)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="The stock is" value={membership} onChange={setMembership} options={[
            { value: 'in', label: 'In the benchmark' },
            { value: 'out', label: 'Out of it' },
          ]} />
          <Slider label="Share benchmarked $\omega_B$" value={share} min={0} max={1} step={0.05} onChange={setShare} format={(v) => pct(v)} />
          <Slider label="Tilt $c_B$" value={tilt} min={0} max={1} step={0.05} onChange={setTilt} format={(v) => v.toFixed(2)} />
          <Slider label="Weight if in the benchmark" value={SLIDER_TOP - members} min={SLIDER_TOP - STOCKS} max={SLIDER_TOP - MIN_MEMBERS} step={1} onChange={(v) => setMembers(SLIDER_TOP - v)} format={(v) => pct(1 / (SLIDER_TOP - v))} />
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            <span>— in the benchmark</span>
            <span>– – out of it</span>
            <span style={{ color: 'var(--c-rf)' }}>– – risk-free rate</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Share $\\omega_B$'}</RichText></dt>
            <dd>{pct(share)}</dd>
            <dt>Benchmark weight</dt>
            <dd>{inside ? pct(now.weight) : '0% (out)'}</dd>
            <dt>Price</dt>
            <dd>{dollars(now.price)}</dd>
            <dt>Expected return</dt>
            <dd style={{ color: 'var(--c-return)' }}>{pct(now.expectedReturn, 2)}</dd>
            <dt>Managers hold</dt>
            <dd>{pct(now.managerShare)} of shares</dd>
            <dt>Price gap, in over out</dt>
            <dd>{signed(gap.priceChange)}</dd>
          </dl>
        </>
      }
      caption={`Model: a one-period market of ${STOCKS} identical stocks, each paying \\$${ECONOMY.payoffMean[0]} a share on average with a standard deviation of \\$${PAYOFF_SD} and correlation ${CORRELATION}, a risk-free rate of ${pct(RISK_FREE)} and risk aversion ${ECONOMY.riskAversion}. Our numbers, not calibrated. The rest of the wealth is invested directly, by mean–variance investors. Above 100%, the managers hold more shares than exist and direct investors are short.`}
    />
  );
}
