import { Line, Point, Vector } from 'mafs';
import { useMemo, useState } from 'react';
import type { CashFlow, Leg, Tenor } from '../../lib/finance/cip';
import { Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { CIP_DEFAULTS, cipView, TRADE_DATES } from './cipArbitrageSample';
import { Label, PlotFrame } from './PlotFrame';

const HEIGHT = 380;
const X_RANGE: [number, number] = [0, 10];
const Y_RANGE: [number, number] = [0, 10];
/** Date 0 and date n on the x axis, and the dollar and foreign-currency lanes on the y axis. */
const T0 = 1.5;
const TN = 8.5;
const USD = 7;
const FC = 3;
const GAP = 0.3;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const longDate = (iso: string) => `${WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${shortDate(iso)} ${iso.slice(0, 4)}`;

const TENOR_OPTIONS: { value: Tenor; label: string }[] = [
  { value: '1w', label: '1 week' },
  { value: '1m', label: '1 month' },
  { value: '3m', label: '3 months' },
];
const tenorName = (tenor: Tenor) => TENOR_OPTIONS.find((o) => o.value === tenor)?.label;

const signed = (v: number, digits: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`;
const bp = (v: number) => `${signed(v * 1e4, 1)} bp`;
const usd = (v: number) => `${signed(v, 5)} $`;
const fc = (v: number) => `${signed(v, 3)} FC`;
const pct = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(2)}%`;

interface Arrow {
  leg: Leg;
  number: number;
  /** A leg that moves one currency across time is horizontal; one that swaps currencies on one date is vertical. */
  horizontal: boolean;
  tail: [number, number];
  tip: [number, number];
  /** The leg's cash flows, outflow first. */
  text: string;
  /** For a horizontal leg, its cash flow at date 0 and at date n. */
  at0: string;
  atN: string;
}

const flowText = (flow: CashFlow) => [flow.usd ? usd(flow.usd) : '', flow.fx ? fc(flow.fx) : ''].filter(Boolean);

/** Place a leg: each arrow runs from the end where cash leaves the arbitrageur to the end where it comes in. */
function arrow(leg: Leg, index: number): Arrow {
  const horizontal = (leg.date0.usd !== 0) === (leg.dateN.usd !== 0) && (leg.date0.fx !== 0) === (leg.dateN.fx !== 0);
  if (horizontal) {
    const lane = leg.date0.usd !== 0 ? USD : FC;
    const outAt0 = (leg.date0.usd || leg.date0.fx) < 0;
    const [from, to] = outAt0 ? [T0 + GAP, TN - GAP] : [TN - GAP, T0 + GAP];
    return {
      leg, number: index + 1, horizontal, tail: [from, lane], tip: [to, lane],
      text: `${flowText(leg.date0)[0]} at 0 · ${flowText(leg.dateN)[0]} at n`,
      at0: flowText(leg.date0)[0],
      atN: flowText(leg.dateN)[0],
    };
  }
  const flow = leg.date0.usd !== 0 ? leg.date0 : leg.dateN;
  const date = leg.date0.usd !== 0 ? T0 : TN;
  const [from, to] = flow.usd < 0 ? [USD - GAP, FC + GAP] : [FC + GAP, USD - GAP];
  const [usdText, fcText] = flowText(flow);
  return {
    leg, number: index + 1, horizontal, tail: [date, from], tip: [date, to],
    text: flow.usd < 0 ? `${usdText} · ${fcText}` : `${fcText} · ${usdText}`,
    at0: '',
    atN: '',
  };
}

/**
 * Chapter 60: the covered-interest-parity round trip on one dollar of notional. The four legs are arrows between date 0
 * and date n in the dollar and foreign-currency lanes, each labelled with its cash flows; the readout nets the profit
 * against the balance-sheet cost of a bank that reports its leverage ratio at quarter ends. Everything is computed by
 * cip.ts through cipArbitrageSample.ts.
 */
export default function CIPArbitrage({
  initialTenor = CIP_DEFAULTS.tenor,
  initialDate = CIP_DEFAULTS.tradeDate,
  initialBasisBp = CIP_DEFAULTS.basisBp,
}: { initialTenor?: Tenor; initialDate?: string; initialBasisBp?: number }) {
  const [yUsd, setYUsd] = useState(CIP_DEFAULTS.yUsd);
  const [yFx, setYFx] = useState(CIP_DEFAULTS.yFx);
  const [basisBp, setBasisBp] = useState(initialBasisBp);
  const [leverageRatio, setLeverageRatio] = useState(CIP_DEFAULTS.leverageRatio);
  const [roe, setRoe] = useState(CIP_DEFAULTS.roe);
  const [tenor, setTenor] = useState<Tenor>(initialTenor);
  const [tradeDate, setTradeDate] = useState(initialDate);

  const view = useMemo(
    () => cipView({ yUsd, yFx, basisBp, leverageRatio, roe, tenor, tradeDate }),
    [yUsd, yFx, basisBp, leverageRatio, roe, tenor, tradeDate],
  );
  const { trip, dates } = view;
  const arrows = trip.legs.map(arrow);
  const quarterX = view.quarterEndAt === null ? null : T0 + (TN - T0) * view.quarterEndAt;
  const profitText = trip.side === 'negative' ? usd(trip.netN.usd) : `${fc(trip.netN.fx)} = ${usd(trip.profitUsd)}`;

  const plot = (
    <PlotFrame
      x={X_RANGE}
      y={Y_RANGE}
      height={HEIGHT}
      xTicks={[T0, TN]}
      yTicks={[FC, USD]}
      formatX={(t) => (t === T0 ? `0: ${shortDate(dates.settlement)}` : `n: ${shortDate(dates.maturity)}`)}
      formatY={(t) => (t === USD ? '$' : 'FC')}
      xLabel="dates, 2016"
      marginLeft={36}
    >
      {quarterX !== null && (
        <>
          <Line.Segment point1={[quarterX, Y_RANGE[0]]} point2={[quarterX, Y_RANGE[1]]} color="var(--text)" weight={1.5} opacity={0.5} style="dashed" />
          <Label x={quarterX} y={9.6} attach={quarterX > 5 ? 'w' : 'e'} attachDistance={5} size={11} color="var(--text-muted)">
            {`quarter end ${shortDate(view.quarterEnd)}`}
          </Label>
        </>
      )}
      {arrows.map((a) => (
        <Vector
          key={a.leg.label}
          tail={a.tail}
          tip={a.tip}
          color={a.horizontal ? 'var(--c-rf)' : 'var(--text)'}
          weight={2.5}
          style={!a.horizontal && a.tail[0] === TN ? 'dashed' : 'solid'}
        />
      ))}
      {[[T0, USD], [TN, USD], [T0, FC], [TN, FC]].map(([x, y]) => (
        <Point key={`${x},${y}`} x={x} y={y} color="var(--text)" svgCircleProps={{ r: 3.5 }} />
      ))}
      {arrows.map((a) => {
        if (a.horizontal) {
          const up = a.tail[1] === USD;
          return (
            <g key={a.leg.label}>
              <Label x={5} y={a.tail[1]} attach={up ? 'n' : 's'} attachDistance={24} size={11} color="var(--c-rf)">
                {`${a.number}. ${a.leg.label}`}
              </Label>
              <Label x={T0} y={a.tail[1]} attach={up ? 'ne' : 'se'} attachDistance={8} size={11} color="var(--text)">
                {a.at0}
              </Label>
              <Label x={TN} y={a.tail[1]} attach={up ? 'nw' : 'sw'} attachDistance={8} size={11} color="var(--text)">
                {a.atN}
              </Label>
            </g>
          );
        }
        const atStart = a.tail[0] === T0;
        const y = atStart ? 5.9 : 4.6;
        return (
          <g key={a.leg.label}>
            <Label x={a.tail[0]} y={y} attach={atStart ? 'e' : 'w'} attachDistance={7} size={11} color="var(--text)">
              {`${a.number}. ${a.leg.label}`}
            </Label>
            <Label x={a.tail[0]} y={y - 0.5} attach={atStart ? 'e' : 'w'} attachDistance={7} size={11} color="var(--text)">
              {a.text}
            </Label>
          </g>
        );
      })}
    </PlotFrame>
  );

  const flows = arrows.map((a) => `${a.number}, ${a.leg.label}: ${a.text}`).join('; ');

  return (
    <WidgetFrame
      title="The CIP round trip and what it costs a bank"
      ariaLabel={`The round trip on one dollar of notional for a contract of ${tenorName(tenor)} traded on ${longDate(tradeDate)}, settling ${shortDate(dates.settlement)} and maturing ${shortDate(dates.maturity)}. The four legs, each an arrow from where cash leaves to where it comes in: ${flows}. Profit at date n: ${profitText}. In basis points (bp) a year, the basis is ${bp(view.basis.exact)}, the gross profit ${bp(trip.annualProfit)}, the balance-sheet cost ${bp(view.charged)} and the net profit ${bp(view.net)}, so a bank ${view.trades ? 'trades' : 'does not trade'}. The contract ${view.crosses ? 'crosses' : 'does not cross'} the quarter end.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Dollar rate $y^{\mathrm{USD}}_{t,t+n}$" value={yUsd} min={-0.01} max={0.06} step={0.0005} onChange={setYUsd} format={pct} />
          <Slider label="Foreign rate $y_{t,t+n}$" value={yFx} min={-0.01} max={0.06} step={0.0005} onChange={setYFx} format={pct} />
          <Slider label="Basis $x_{t,t+n}$, bp a year" value={basisBp} min={-100} max={100} step={1} onChange={setBasisBp} format={(v) => signed(v, 0)} />
          <Slider label="Leverage ratio $\mathit{LR}$" value={leverageRatio} min={0} max={0.06} step={0.005} onChange={setLeverageRatio} format={(v) => `${(v * 100).toFixed(1)}%`} />
          <Slider label="Required return $\mathit{ROE}$" value={roe} min={0} max={0.2} step={0.01} onChange={setRoe} format={(v) => `${(v * 100).toFixed(0)}%`} />
          <Segmented label="Tenor" value={tenor} onChange={setTenor} options={TENOR_OPTIONS} />
          <Select label="Trade date" value={tradeDate} onChange={setTradeDate} options={TRADE_DATES.map((d) => ({ value: d, label: longDate(d) }))} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'Forward $F_{t,t+n}$'}</RichText></dt>
          <dd>{view.forward.toFixed(3)} FC</dd>
          <dt><RichText>{'Forward premium $\\rho_{t,t+n}$'}</RichText></dt>
          <dd>{bp(view.premium.log)}</dd>
          <dt><RichText>{'Basis $x_{t,t+n}$'}</RichText></dt>
          <dd>{bp(view.basis.exact)}</dd>
          <dt>Gross profit</dt>
          <dd>{bp(trip.annualProfit)}</dd>
          <dt>Profit at n per $1</dt>
          <dd>{usd(trip.profitUsd)}</dd>
          <dt>Crosses quarter end</dt>
          <dd>{view.crosses ? 'yes' : 'no'}</dd>
          <dt>Balance-sheet cost</dt>
          <dd>{(view.charged * 1e4).toFixed(1)} bp</dd>
          <dt>Net profit</dt>
          <dd className={view.trades ? 'good' : 'bad'}>{bp(view.net)}</dd>
          <dt>The bank's choice</dt>
          <dd className={view.trades ? 'good' : 'bad'}>{view.trades ? 'trades' : 'stays out'}</dd>
        </dl>
      }
      caption={`Model: one dollar of notional at a spot rate of 100 units of foreign currency (FC) per dollar. Rates, profits and costs in the readout are in basis points (bp) a year; the forward is in FC per dollar. The forward solves eq. (3) for the chosen basis, and the round trip trades at mid quotes. Arrows run from where cash leaves to where it comes in: legs in the risk-free-rate colour borrow or lend; legs in the text colour swap currencies, solid at the spot rate and dashed at the forward rate. Date 0 is the settlement date, two business days after the trade. The bank reports its leverage ratio on the last day of each quarter, as European banks have since 2015 (Du, Tepper & Verdelhan, pdf p. 28): a contract on its books that day costs $\\mathit{LR} \\times \\mathit{ROE}$ a year, one gone by then costs nothing. Illustrative quotes, not market data.`}
    />
  );
}
