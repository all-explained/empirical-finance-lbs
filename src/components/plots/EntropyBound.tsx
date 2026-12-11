import { Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import type { SamplePreset } from '../../lib/finance/entropy';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import {
  ASSET_LABELS, assetName, DEFAULT_SIGMA, PRESETS, presetLabel, RISKY_ASSETS, SDF_SHAPES, sdfEntropy, SIGMA, SIGMA_GRID, SIGMA_STEP,
  SIGMA_TICKS, useEntropyViews, type RiskyAsset, type SdfShape,
} from './entropySample';
import { Label, PlotFrame } from './PlotFrame';

const HEIGHT = 320;
const Y: [number, number] = [0, 0.025];
const SHAPE_LABELS: Record<SdfShape, string> = { normal: 'Normal', jumps: 'With jumps' };

/**
 * The entropy of an SDF against the standard deviation of the normal part of log M, with the entropy bound from the
 * data, the mean monthly log excess return of the market or of the size–B/M portfolio with the largest mean.
 */
export default function EntropyBound() {
  const { views, failed } = useEntropyViews();
  const [sigma, setSigma] = useState(DEFAULT_SIGMA);
  const [asset, setAsset] = useState<RiskyAsset>('market');
  const [preset, setPreset] = useState<SamplePreset>('all');
  const [shape, setShape] = useState<SdfShape>('normal');

  const curves = useMemo(
    () => Object.fromEntries(SDF_SHAPES.map((s) => [s, SIGMA_GRID.map((x) => [x, sdfEntropy(x, s)] as [number, number])])) as Record<SdfShape, [number, number][]>,
    [],
  );

  if (!views) {
    const message = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame
        title="How much entropy must the SDF have?"
        ariaLabel="The entropy of an SDF against the volatility of its log, with the entropy bound from the data. The data is loading."
        plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{message}</p>}
        readout={<p>{message}</p>}
      />
    );
  }

  const view = views.presets[preset];
  const { name, bound } = view.assets[asset];
  const entropy = sdfEntropy(sigma, shape);
  const jump = sdfEntropy(0, 'jumps');
  const passes = entropy >= bound.value;
  const years = presetLabel(views, preset);
  const who = assetName(name);

  return (
    <WidgetFrame
      title="How much entropy must the SDF have?"
      ariaLabel={`The standard deviation of the normal part of log M across, from 0 to 0.2 a month, and the SDF's entropy up. A solid horizontal line at ${bound.value.toFixed(4)}, the mean monthly log excess return of ${who} for ${years}, bounds the entropy from below; the shaded region above it holds every SDF that can price that return. A dashed curve shows the entropy of ${shape === 'normal' ? 'a lognormal SDF, half the variance of log M' : 'an SDF with normal and jump parts, half the variance of the normal part plus a constant jump term, and a thin dashed curve the same SDF without jumps'}. The dot at ${sigma.toFixed(3)} has entropy ${entropy.toFixed(4)}, ${passes ? 'above' : 'below'} the bound.`}
      plotHeight={HEIGHT}
      plot={
        <PlotFrame
          x={SIGMA}
          y={Y}
          height={HEIGHT}
          xTicks={SIGMA_TICKS}
          yTicks={[0, 0.005, 0.01, 0.015, 0.02, 0.025]}
          formatX={(v) => v.toFixed(2)}
          formatY={(v) => v.toFixed(3)}
          marginLeft={52}
          xLabel="σ of the normal part of log M, a month"
          yLabel="entropy L(M), a month"
        >
          <Polygon points={[[SIGMA[0], bound.value], [SIGMA[1], bound.value], [SIGMA[1], Y[1]], [SIGMA[0], Y[1]]]} color="var(--c-data)" fillOpacity={0.15} weight={0} />
          <Polyline points={[[SIGMA[0], bound.value], [SIGMA[1], bound.value]]} color="var(--c-data)" weight={2.5} fillOpacity={0} />
          <Label x={SIGMA[0] + 0.004} y={bound.value} attach="ne" attachDistance={4} size={12} color="var(--c-data)">{`bound: ${who}`}</Label>
          {shape === 'jumps' && <Polyline points={curves.normal} color="var(--c-sdf)" weight={1} strokeStyle="dashed" fillOpacity={0} />}
          <Polyline points={curves[shape]} color="var(--c-sdf)" weight={2} strokeStyle="dashed" fillOpacity={0} />
          <Point x={sigma} y={entropy} color="var(--c-sdf)" />
        </PlotFrame>
      }
      controls={
        <>
          <Slider label="$\sigma$ of the normal part of $\log\SDF{M}$" value={sigma} min={SIGMA[0]} max={SIGMA[1]} step={SIGMA_STEP} color="var(--c-sdf)" format={(v) => v.toFixed(3)} onChange={setSigma} />
          <Segmented label="Risky asset" value={asset} onChange={setAsset} options={RISKY_ASSETS.map((a) => ({ value: a, label: ASSET_LABELS[a] }))} />
          <Segmented label="Sample" value={preset} onChange={setPreset} options={PRESETS.map((p) => ({ value: p, label: presetLabel(views, p) }))} />
          <Segmented label="SDF" value={shape} onChange={setShape} options={SDF_SHAPES.map((s) => ({ value: s, label: SHAPE_LABELS[s] }))} />
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>— solid line: bound from the data</span>
            <br />
            <span style={{ color: 'var(--c-sdf)' }}>● dot: model SDF; – – its curve</span>
            {shape === 'jumps' && (
              <>
                <br />
                <span style={{ color: 'var(--c-sdf)' }}>thin – –: the same SDF, no jumps</span>
              </>
            )}
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Entropy $L(\\SDF{M})$'}</RichText></dt>
            <dd style={{ color: 'var(--c-sdf)' }}>{entropy.toFixed(4)} a month</dd>
            {shape === 'jumps' && (
              <>
                <dt>of which jumps</dt>
                <dd style={{ color: 'var(--c-sdf)' }}>{jump.toFixed(4)} a month</dd>
              </>
            )}
            <dt>Bound, {name === 'Mkt' ? 'market' : name}</dt>
            <dd style={{ color: 'var(--c-data)' }}>{bound.value.toFixed(4)} (s.e. {bound.se.toFixed(4)})</dd>
            <dt>Prices it?</dt>
            <dd className={passes ? 'good' : 'bad'}>{passes ? 'yes, above' : 'no, below'}</dd>
          </dl>
        </>
      }
      caption={`Data: ff3-monthly and ff25-size-bm-monthly (Kenneth French Data Library), ${view.estimate.start.slice(0, 7)} to ${view.estimate.end.slice(0, 7)}, ${view.estimate.months} months. The bound is the mean of $\\Ret{r_{t+1}} - \\Rf{r^f_t}$, monthly log returns over the one-month bill, with a Newey–West standard error (${view.estimate.lags} lags). "Largest mean" is the one of the market and the 25 size–B/M portfolios with the highest mean, ${view.assets.largest.name} here. Jumps: Backus, Chernov & Zin's (2014) Table 4, column 2, with $\\gamma = 5$, one jump a century on average, of mean −0.3 and s.d. 0.15 in log consumption growth.`}
    />
  );
}
