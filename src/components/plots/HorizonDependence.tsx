import { Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { horizonDependenceBand, horizonSamples, type HorizonSample } from '../../lib/finance/horizonDependence';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { HORIZONS, MODEL_NAMES, MODELS, modelTests, persistenceGrid, useHorizonData, type ModelName } from './horizonSample';

const HEIGHT = 320;
const X: [number, number] = [0, 120];
const X_TICKS = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120];
/** Data points every six months, and at one month. */
const DOT_HORIZONS = HORIZONS.filter((n) => n === 1 || n % 6 === 0);
const { maturity: BAND_N, bound: BAND } = horizonDependenceBand;
const SAMPLES: HorizonSample[] = ['all', 'bcz'];
const GRIDS = Object.fromEntries(MODEL_NAMES.map((name) => [name, persistenceGrid(MODELS[name])])) as Record<ModelName, number[]>;
const presetIndex = (name: ModelName) => GRIDS[name].indexOf(MODELS[name].preset);

const minus = (text: string) => text.replace('-', '−');
/** A number per month with four decimals, or five when it is small. */
const fmt = (v: number) => minus(v.toFixed(Math.abs(v) < 0.001 && v !== 0 ? 5 : 4));
const fmtPhi = (v: number) => String(Number(v.toFixed(4)));

/**
 * Horizon dependence H(n) from 1 to 120 months (Chapter 48): the data from the GSW curve, with ±2 Newey–West
 * standard errors, and one of Backus, Chernov & Zin's six models, with a slider for its persistence. The readout
 * sets the model's one-period entropy against the entropy bound from ff3-monthly and ff25-size-bm-monthly.
 */
export default function HorizonDependence() {
  const { view, failed } = useHorizonData();
  const [name, setName] = useState<ModelName>('power');
  const [index, setIndex] = useState(presetIndex('power'));
  const [sample, setSample] = useState<HorizonSample>('all');

  const model = MODELS[name];
  const phi = GRIDS[name][index];
  const profile = useMemo(() => model.profile(phi), [model, phi]);
  const line = useMemo(() => HORIZONS.map((n) => [n, profile.horizonDependence(n)] as [number, number]), [profile]);

  const chooseModel = (next: ModelName) => {
    setName(next);
    setIndex(presetIndex(next));
  };

  const controls = (
    <>
      <Select label="Model" value={name} onChange={chooseModel} options={MODEL_NAMES.map((m) => ({ value: m, label: MODELS[m].label }))} />
      <Slider
        label={`Persistence $${model.persistence}$`}
        value={index}
        min={0}
        max={GRIDS[name].length - 1}
        step={1}
        color="var(--c-model)"
        format={(i) => fmtPhi(GRIDS[name][i])}
        onChange={setIndex}
      />
      <Segmented label="Data sample" value={sample} onChange={setSample} options={SAMPLES.map((s) => ({ value: s, label: horizonSamples[s].label }))} />
      <Button onClick={() => setIndex(presetIndex(name))} disabled={index === presetIndex(name)}>Back to the preset</Button>
    </>
  );

  if (!view) {
    const message = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame
        title="Horizon dependence in the data and in the models"
        ariaLabel="Horizon dependence against maturity for the data and a model. The data is loading."
        plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{message}</p>}
        readout={<p>{message}</p>}
      />
    );
  }

  const data = view.samples[sample];
  const upper = data.estimates.map((e, k) => [HORIZONS[k], e.value + 2 * e.se] as [number, number]);
  const lower = data.estimates.map((e, k) => [HORIZONS[k], e.value - 2 * e.se] as [number, number]);
  const [lo, hi] = extent([...upper.map(([, y]) => y), ...lower.map(([, y]) => y), ...line.map(([, y]) => y), -BAND, BAND, 0]);
  const pad = 0.08 * (hi - lo);
  const Y: [number, number] = [lo - pad, hi + pad];
  const yTicks = niceTicks(Y[0], Y[1], 5);
  const digits = Math.max(0, Math.ceil(-Math.log10(yTicks[1] - yTicks[0])));
  const bound = view.bound.largest;
  const tests = modelTests(profile, bound.value);
  const data60 = data.estimates[BAND_N - 1];
  const period = `${data.start.slice(0, 7)} to ${data.end.slice(0, 7)}`;
  const capHalf = 2.5;

  return (
    <WidgetFrame
      title="Horizon dependence in the data and in the models"
      ariaLabel={`Horizon dependence H(n) per month against maturity n from 1 to 120 months. Data points, ${period}, sit just below zero and fall to ${fmt(data.estimates[119].value)} at 120 months, with a shaded band of plus and minus two standard errors. A vertical bar at 60 months marks the band of plus and minus 0.001. The line is the ${model.label.toLowerCase()} model at persistence ${fmtPhi(phi)}: its H(60) is ${fmt(tests.h)}, ${tests.horizonPass ? 'inside' : 'outside'} the band, and its entropy is ${fmt(tests.entropy)} a month, ${tests.entropyPass ? 'above' : 'below'} the entropy bound of ${fmt(bound.value)}.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame
          x={X}
          y={Y}
          height={HEIGHT}
          xTicks={X_TICKS}
          yTicks={yTicks}
          formatX={String}
          formatY={(v) => (v === 0 ? '0' : minus(v.toFixed(digits)))}
          xLabel="maturity n, months"
          yLabel="H(n), per month"
          baseline={0}
          marginLeft={62}
        >
          <Polygon points={[...upper, ...lower.slice().reverse()]} color="var(--c-data)" fillOpacity={0.18} weight={0} />
          {DOT_HORIZONS.map((n) => (
            <Point key={n} x={n} y={data.estimates[n - 1].value} color="var(--c-data)" svgCircleProps={{ r: 3.5 }} />
          ))}
          <Polyline points={[[BAND_N, -BAND], [BAND_N, BAND]]} color="var(--text)" weight={2} fillOpacity={0} />
          {[-BAND, BAND].map((y) => (
            <Polyline key={y} points={[[BAND_N - capHalf, y], [BAND_N + capHalf, y]]} color="var(--text)" weight={2} fillOpacity={0} />
          ))}
          <Label x={BAND_N + capHalf} y={BAND} attach="e" attachDistance={4} size={12} color="var(--text-muted)">±0.001</Label>
          <Polyline points={line} color="var(--c-model)" weight={2.5} fillOpacity={0} />
        </PlotFrame>
      }
      controls={controls}
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)', display: 'block' }}>● dots: data, band ±2 s.e.</span>
            <span style={{ color: 'var(--c-model)', display: 'block' }}>— line: model</span>
          </p>
          <dl className="readout-grid">
            <dt>Model</dt>
            <dd style={{ color: 'var(--c-model)' }}>{model.label}</dd>
            <dt><RichText>{'Entropy $I(1)$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{fmt(tests.entropy)}</dd>
            <dt>Entropy bound</dt>
            <dd style={{ color: 'var(--c-data)' }}>{fmt(bound.value)} (s.e. {fmt(bound.se)})</dd>
            <dt>Entropy test</dt>
            <dd className={tests.entropyPass ? 'good' : 'bad'}>{tests.entropyPass ? 'passes, above' : 'fails, below'}</dd>
            <dt><RichText>{'Model $H(60)$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{fmt(tests.h)}</dd>
            <dt><RichText>{'Data $H(60)$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{fmt(data60.value)}</dd>
            <dt>Data s.e.</dt>
            <dd style={{ color: 'var(--c-data)' }}>{fmt(data60.se)}</dd>
            <dt>Horizon test</dt>
            <dd className={tests.horizonPass ? 'good' : 'bad'}>{tests.horizonPass ? 'passes, inside' : 'fails, outside'}</dd>
          </dl>
        </>
      }
      caption={`Data: gsw-svensson-parameters (Gürkaynak, Sack & Wright, Federal Reserve), ${period}, ${data.months} months: $H(n) = -\\bar y^{(n)} + \\bar y^{(1)}$, minus the mean spread of the $n$-month over the one-month nominal yield, with a band of ±2 Newey–West standard errors (${data.lags} lags). Entropy bound: the largest mean monthly log excess return, ${bound.name === 'Mkt' ? 'the market' : `portfolio ${bound.name}`}, among the market and the 25 size–book-to-market portfolios of ff3-monthly and ff25-size-bm-monthly (Kenneth French Data Library), ${view.bound.start.slice(0, 7)} to ${view.bound.end.slice(0, 7)}. Models: the presets of Backus, Chernov & Zin (2014), which price real bonds. All values per month.`}
    />
  );
}
