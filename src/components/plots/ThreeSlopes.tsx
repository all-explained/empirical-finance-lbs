import { Line, Point, Polygon } from 'mafs';
import { useMemo, useState, type ReactNode } from 'react';
import { impliedReturnSlope } from '../../lib/finance/presentValue';
import { ols } from '../../lib/stats/ols';
import { Segmented } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { usePresentValueData } from './presentValueSample';
import { PERIOD_OPTIONS, dogInputs, presentValueSample, type Period } from './newsSample';

type View = 'r' | 'dd' | 'dp' | 'identity';
const HEIGHT = 330;
const num = (v: number, digits = 3) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const sub = (base: string, s: string) => <>{base}<tspan fontSize="0.75em" dy="0.3em">{s}</tspan></>;

const LEFT: Record<Exclude<View, 'identity'>, { name: string; tex: string; axis: ReactNode; slope: string }> = {
  r: { name: 'return', tex: '$\\Ret{r_{t+1}}$', axis: sub('return r', 't+1'), slope: '$\\hat b_r$' },
  dd: { name: 'dividend growth', tex: '$\\Delta d_{t+1}$', axis: sub('dividend growth Δd', 't+1'), slope: '$\\hat b_d$' },
  dp: { name: 'next year’s dp', tex: '$\\Signal{dp_{t+1}}$', axis: sub('next year’s dp', 't+1'), slope: '$\\hat\\phi$' },
};

/**
 * Chapter 11: the three one-year regressions on dp_t (11.8), each a scatter with its OLS line, and the identity
 * b_r = 1 − ρφ + b_d (11.9) as a waterfall: start at 1, take away ρφ̂, add b̂_d, and land on b̂_r. A dashed bar
 * shows the dividend slope ρφ̂ − 1 that the null of no return predictability needs (11.10).
 */
export default function ThreeSlopes({ view: initialView = 'r' }: { view?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [period, setPeriod] = useState<Period>('1926');
  const { data, failed } = usePresentValueData();
  const sample = useMemo(() => data && presentValueSample(data, period), [data, period]);
  const fits = useMemo(() => {
    if (!sample) return null;
    const x = [sample.dp.slice(0, -1)];
    const fit = (y: number[]) => ols(y.slice(1), x);
    return { r: fit(sample.r), dd: fit(sample.dd), dp: fit(sample.dp), est: dogInputs(sample).estimates };
  }, [sample]);

  const scatter = view !== 'identity';
  const xs = sample ? sample.dp.slice(0, -1) : [];
  const ys = sample && scatter ? sample[view].slice(1) : [];
  const [xlo, xhi] = scatter && xs.length ? extent(xs) : [0.5, 4.5];
  const [ylo, yhi] = scatter && ys.length ? extent(ys) : fits ? extent([0, 1, fits.est.bd, -0.05]) : [-0.2, 1];
  const xPad = scatter ? (xhi - xlo) * 0.04 : 0;
  const yPad = (yhi - ylo) * (scatter ? 0.06 : 0.1);
  const x0 = useTweened(xlo - xPad);
  const x1 = useTweened(xhi + xPad);
  const y0 = useTweened(ylo - yPad);
  const y1 = useTweened(yhi + 2 * yPad);

  const title = 'One identity, three slopes';
  let plot: ReactNode = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  if (sample && fits && scatter) {
    const [a, b] = fits[view].coefficients;
    plot = (
      <PlotFrame x={[x0, x1]} y={[y0, y1]} height={HEIGHT} xTicks={niceTicks(x0, x1, 5)} yTicks={niceTicks(y0, y1, 6)}
        formatX={(v) => num(v, 1)} formatY={(v) => num(v, 1)} xLabel={sub('today’s dp', 't')} yLabel={LEFT[view].axis} marginLeft={44}>
        {xs.map((x, t) => <Point key={t} x={x} y={ys[t]} color="var(--c-data)" opacity={0.7} svgCircleProps={{ r: 2.5 }} />)}
        <Line.Segment point1={[x0, a + b * x0]} point2={[x1, a + b * x1]} color="var(--c-model)" weight={2.5} />
        <Label x={x1} y={a + b * x1} attach={b > 0.5 ? 'nw' : 'sw'} attachDistance={8} size={13} color="var(--c-model)">slope {num(b)}</Label>
      </PlotFrame>
    );
  } else if (sample && fits) {
    const { est } = fits;
    const rhoPhi = sample.rho * est.phi;
    const afterPhi = 1 - rhoPhi;
    const implied = impliedReturnSlope(est.bd, sample.rho, est.phi);
    const bar = (x: number, from: number, to: number, color: string, opacity: number, key: string) => (
      <Polygon key={key} points={[[x - 0.32, from], [x + 0.32, from], [x + 0.32, to], [x - 0.32, to]]} color={color} fillOpacity={opacity} weight={0} />
    );
    const names = [<>1</>, <>−ρφ̂</>, <>+{sub('b̂', 'd')}</>, <>={sub('b̂', 'r')}</>];
    plot = (
      <PlotFrame x={[0.4, 4.6]} y={[y0, y1]} height={HEIGHT} xTicks={[]} yTicks={niceTicks(y0, y1, 6)} formatY={(v) => num(v, 1)}
        yLabel="slope" baseline={0} marginLeft={44}>
        {bar(1, 0, 1, 'var(--text)', 0.3, 'one')}
        {bar(2, 1, afterPhi, 'var(--c-signal)', 0.6, 'phi')}
        {bar(3, afterPhi, implied, 'var(--c-factor)', 0.75, 'bd')}
        {bar(4, 0, est.br, 'var(--c-return)', 0.75, 'br')}
        <Polygon points={[[2.68, afterPhi], [3.32, afterPhi], [3.32, 0], [2.68, 0]]} color="var(--text)" fillOpacity={0} weight={1.5} strokeStyle="dashed" />
        <Line.Segment point1={[1.32, 1]} point2={[1.68, 1]} color="var(--text-muted)" weight={1} style="dashed" />
        <Line.Segment point1={[2.32, afterPhi]} point2={[2.68, afterPhi]} color="var(--text-muted)" weight={1} style="dashed" />
        <Line.Segment point1={[3.32, implied]} point2={[3.68, implied]} color="var(--text-muted)" weight={1} style="dashed" />
        <Label x={1} y={1} attach="n" attachDistance={6} size={12}>1</Label>
        <Label x={2} y={1} attach="n" attachDistance={6} size={12} color="var(--c-signal)">{num(-rhoPhi)}</Label>
        <Label x={3} y={afterPhi} attach="n" attachDistance={6} size={12} color="var(--c-factor)">{num(est.bd)}</Label>
        <Label x={4} y={Math.max(est.br, 0)} attach="n" attachDistance={6} size={12} color="var(--c-return)">{num(est.br)}</Label>
        <Label x={3} y={0} attach="s" attachDistance={4} size={11} color="var(--text-muted)">null</Label>
        {names.map((n, i) => <Label key={i} x={i + 1} y={y0} attach="s" attachDistance={8} size={12} color="var(--text-muted)">{n}</Label>)}
      </PlotFrame>
    );
  }

  const range = sample ? `${sample.years[1]}–${sample.years.at(-1)}` : '';
  const est = fits?.est;
  return (
    <WidgetFrame
      title={title}
      ariaLabel={
        sample && fits && est
          ? scatter
            ? `Scatter of ${LEFT[view].name} in year t+1 against the log dividend–price ratio at the end of year t, returns ${range}, with the OLS line. Its slope is ${num(fits[view].coefficients[1])}.`
            : `Waterfall of the identity b_r = 1 − rho phi + b_d: start at 1, subtract rho phi = ${num(sample.rho * est.phi)} to reach ${num(1 - sample.rho * est.phi)}, add the dividend slope ${num(est.bd)}, and land on ${num(impliedReturnSlope(est.bd, sample.rho, est.phi))}, next to the regression's return slope ${num(est.br)}. A dashed bar shows the dividend slope ${num(sample.rho * est.phi - 1)} that unpredictable returns would need.`
          : 'Scatter plots of next year’s return, dividend growth and dividend–price ratio against today’s ratio. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'r', label: 'return' },
            { value: 'dd', label: 'dividend growth' },
            { value: 'dp', label: 'next dp' },
            { value: 'identity', label: 'the identity' },
          ]} />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        </>
      }
      readout={
        sample && fits && est ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              {scatter ? (
                <>
                  <span style={{ color: 'var(--c-data)' }}>● one dot per year</span> ·{' '}
                  <span style={{ color: 'var(--c-model)' }}>— OLS line</span>
                </>
              ) : (
                <>
                  <span style={{ color: 'var(--c-signal)' }}>■ −ρφ̂</span> ·{' '}
                  <span style={{ color: 'var(--c-factor)' }}>■ dividend slope</span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>■ return slope</span> ·{' '}
                  <span>▭ dashed: what the null needs</span>
                </>
              )}
            </p>
            <dl className="readout-grid">
              {scatter ? (
                <>
                  <dt><RichText>{`Slope ${LEFT[view].slope} of ${LEFT[view].tex} on $\\Signal{dp_t}$`}</RichText></dt>
                  <dd style={{ color: 'var(--c-model)' }}>{num(fits[view].coefficients[1])}</dd>
                  <dt>Standard error, t</dt>
                  <dd>{num(fits[view].standardErrors[1])}, {num(fits[view].tStats[1], 2)}</dd>
                </>
              ) : (
                <>
                  <dt><RichText>{'$1 - \\rho\\hat\\phi$'}</RichText></dt>
                  <dd>{num(1 - sample.rho * est.phi)}</dd>
                  <dt><RichText>{'$1 - \\rho\\hat\\phi + \\hat b_d$'}</RichText></dt>
                  <dd>{num(impliedReturnSlope(est.bd, sample.rho, est.phi), 4)}</dd>
                  <dt><RichText>{'Regression $\\hat b_r$'}</RichText></dt>
                  <dd style={{ color: 'var(--c-return)' }}>{num(est.br, 4)}</dd>
                  <dt><RichText>{'Null: $b_d = \\rho\\hat\\phi - 1$'}</RichText></dt>
                  <dd>{num(sample.rho * est.phi - 1)}</dd>
                </>
              )}
              <dt><RichText>{'$\\rho$, years'}</RichText></dt>
              <dd>{sample.rho.toFixed(3)}, {est.nobs}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: goyal-welch-annual, $\\Signal{dp_t}$ at the end of ${sample ? sample.years[0] : ''}–${sample ? sample.years.at(-2) : ''} and the next year's total log return, log dividend growth and $\\Signal{dp_{t+1}}$, returns ${range}. Each slope is an OLS fit with an intercept on the same years; classical standard errors. $\\rho$ sits at the sample's mean $pd$.`}
    />
  );
}
