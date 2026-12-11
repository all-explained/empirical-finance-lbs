import { Point, Polyline } from 'mafs';
import { Fragment, useMemo, useState } from 'react';
import { affineYields, riskNeutralYields, termPremium, twoFactorDefaults } from '../../lib/finance/affine';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  axisRange, defaultsOf, MODEL_ADJECTIVES, MODEL_KINDS, MODEL_NAMES, modelOf, stateOf, type ModelKind, type ModelSettings,
} from './affineSample';
import { useBondView } from './bondSample';
import { percent } from './format';
import { Label, PlotFrame } from './PlotFrame';

const HEIGHT = 300;
/** Every month from 1 month to 30 years. */
const MONTHS = Array.from({ length: 360 }, (_, i) => i + 1);
/** The y-axis covers at least 0% to 8%. */
const BASE_RANGE: [number, number] = [0, 0.08];

const pct = (v: number) => percent(v, 2).replace('+', '');
const pp = (v: number) => `${percent(v, 2).replace('%', '')} pts`;
const num = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

function settingsOf(kind: ModelKind): ModelSettings {
  const { persistence, priceOfRisk, priceOfRiskSlope } = defaultsOf(kind);
  return { persistence, priceOfRisk, priceOfRiskSlope };
}

/**
 * Chapter 43: the yield curve of a one- or two-factor Gaussian affine model from 1 month to 30 years, and its
 * risk-neutral curve, as the reader moves the state, the persistence and the price of risk. Rings show the GSW
 * zero-coupon curve of a chosen month. Every yield comes from affine.ts.
 */
export default function AffineCurve() {
  const { view, failed } = useBondView();
  const [kind, setKind] = useState<ModelKind>('one');
  const [shortRate, setShortRate] = useState(defaultsOf('one').mean);
  const [slopeFactor, setSlopeFactor] = useState(0);
  const [settings, setSettings] = useState<ModelSettings>(settingsOf('one'));
  const [month, setMonth] = useState<number | null>(null);
  const T = view?.curve.dates.length ?? 1;
  // Start on the latest month once the data is in.
  const t = Math.min(month ?? T - 1, T - 1);

  const reset = (next: ModelKind) => {
    setKind(next);
    setShortRate(defaultsOf(next).mean);
    setSlopeFactor(0);
    setSettings(settingsOf(next));
  };
  const set = (key: keyof ModelSettings) => (value: number) => setSettings((s) => ({ ...s, [key]: value }));

  const { yields, riskNeutral, premium10 } = useMemo(() => {
    const model = modelOf(kind, settings);
    const x = stateOf(kind, shortRate, slopeFactor);
    return {
      yields: affineYields(model, x, MONTHS),
      riskNeutral: riskNeutralYields(model, x, MONTHS),
      premium10: termPremium(model, x, [120])[0],
    };
  }, [kind, settings, shortRate, slopeFactor]);

  const gsw = view ? view.curve.y[t] : null;
  const dates = view?.curve.dates;
  const date = view ? view.curve.dates[t].slice(0, 7) : '';
  // The axis grows to fit extreme settings and never animates (GitHub issue 120).
  const { range, ticks } = axisRange([...yields, ...riskNeutral, ...(gsw ?? [])], BASE_RANGE);
  const at = (years: number) => yields[12 * years - 1];
  const slope = at(10) - at(1);
  const toPoints = (curve: number[]) => curve.map((y, i): [number, number] => [MONTHS[i] / 12, y]);

  const plot = (
    <PlotFrame
      x={[0, 30]}
      y={range}
      height={HEIGHT}
      xTicks={[1, 5, 10, 15, 20, 25, 30]}
      yTicks={ticks}
      formatY={(v) => `${Math.round(v * 100)}%`}
      xLabel="maturity, years"
      yLabel="yield, % a year"
      marginLeft={40}
    >
      <Polyline points={toPoints(riskNeutral)} color="var(--c-rf)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={toPoints(yields)} color="var(--c-model)" weight={3} fillOpacity={0} />
      {gsw && gsw.map((y, j) => (
        <Point key={j} x={j + 1} y={y} color="var(--c-data)" svgCircleProps={{ r: 4, style: { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 } }} />
      ))}
      {gsw && <Label x={30} y={range[1]} attach="sw" attachDistance={6} size={13} color="var(--text-muted)">GSW {date}</Label>}
    </PlotFrame>
  );

  const loading = failed ? 'The GSW data did not load.' : 'Loading the GSW curve…';

  return (
    <WidgetFrame
      title="Build a yield curve from a short rate and a price of risk"
      ariaLabel={
        `The ${MODEL_ADJECTIVES[kind]} model's yield curve from 1 month to 30 years, with the short rate at ${pct(shortRate)}:`
        + ` ${pct(at(1))} at 1 year, ${pct(at(10))} at 10 years and ${pct(at(30))} at 30 years.`
        + ` The dashed risk-neutral curve is ${pct(riskNeutral[119])} at 10 years, so the 10-year term premium is ${pct(premium10)}.`
        + (gsw ? ` Rings: the GSW zero-coupon curve of ${date}, ${pct(gsw[0])} at 1 year and ${pct(gsw[9])} at 10 years.` : '')
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Model" value={kind} onChange={reset} options={MODEL_KINDS.map((k) => ({ value: k, label: MODEL_NAMES[k] }))} />
          <Slider label="Short rate, a year" value={shortRate} min={0} max={0.1} step={0.0005} onChange={setShortRate} format={pct} />
          {kind === 'two' && (
            <Slider label="Slope factor $x_{2,t}$" value={slopeFactor} min={-0.03} max={0.03} step={0.0005} onChange={setSlopeFactor} format={pct} />
          )}
          <Slider label="Persistence of the level, a month" value={settings.persistence} min={0.95} max={0.995} step={0.001} onChange={set('persistence')} format={(v) => v.toFixed(3)} />
          <Slider label="Price of risk, constant" value={settings.priceOfRisk} min={-0.6} max={0.2} step={0.01} onChange={set('priceOfRisk')} format={(v) => num(v, 2)} />
          <Slider label="Price of risk, slope" value={settings.priceOfRiskSlope} min={-2} max={10} step={0.1} onChange={set('priceOfRiskSlope')} format={(v) => num(v, 1)} />
          <Slider label="GSW month" value={t} min={0} max={T - 1} onChange={setMonth} format={() => date || '…'} />
          <Button onClick={() => reset(kind)}>Reset the model</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>— solid: model yields</span>
            <span style={{ color: 'var(--c-rf)', display: 'block' }}>– – dashed: risk-neutral yields</span>
            <span style={{ color: 'var(--c-data)', display: 'block' }}>○ rings: {view ? `GSW, ${date}` : loading}</span>
          </p>
          <dl className="readout-grid">
            <dt />
            <dd className="muted">{gsw ? 'model · GSW' : 'model'}</dd>
            {[1, 10, 30].map((years) => (
              <Fragment key={years}>
                <dt>{years} {years === 1 ? 'year' : 'years'}</dt>
                <dd>{pct(at(years))}{gsw && <span className="muted"> · {pct(gsw[years - 1])}</span>}</dd>
              </Fragment>
            ))}
            <dt><RichText>{'Term premium $\\mathit{tp}^{(120)}_t$'}</RichText></dt>
            <dd>{pct(premium10)}</dd>
            <dt>Slope, 10y − 1y</dt>
            <dd className={slope < 0 ? 'bad' : undefined}>{pp(slope)}</dd>
          </dl>
        </>
      }
      caption={
        'Model: a Gaussian affine model with monthly steps and a VAR for the state. One factor: the state is the short rate in % a year.'
        + ` Two factors: the short rate is a persistent level plus a transitory slope factor, whose shock has correlation ${num(twoFactorDefaults.correlation, 1)} with the level shock.`
        + ' The price of risk is per unit of the level shock, a Sharpe ratio per month, and its slope is per unit of the short rate.'
        + ' Risk-neutral yields set both to zero: they are the average expected short rate, less a small Jensen term.'
        + ' Rings: gsw-zero-coupon (Gürkaynak, Sack and Wright, Federal Reserve Board), end of month'
        + (dates ? `, ${dates[0].slice(0, 7)} to ${dates[T - 1].slice(0, 7)}` : '') + ', annual maturities 1 to 30 years.'
      }
    />
  );
}
