import { Line, MovablePoint, Point, Polygon } from 'mafs';
import { useState } from 'react';
import { excessReturn, simpleReturn } from '../../lib/finance/returns';
import { covarianceTerms, hjBoundSharpe, price, priceSplit, riskFreeRate, riskPremiumFromCovariance } from '../../lib/finance/sdf';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { clamp, niceTicks, percent } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { DEFAULT_STATES, PAYOFFS, probabilities, twoStateAsset, type PayoffName, type TwoStates } from './sdfSamples';

const HEIGHT = 300;
const STEP = 0.05;
const SDF_RANGE: [number, number] = [0.1, 1.8];
const PAYOFF_RANGE: [number, number] = [0.1, 1.8];
const COLUMNS = { bad: 1, good: 2, today: 3 };
const OFFSET = 0.17;

const snap = (v: number, [lo, hi]: [number, number]) => clamp(Math.round(v / STEP) * STEP, lo, hi);
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const zero = (v: number) => (Math.abs(v) < 5e-9 ? 0 : v);
const replace = (pair: [number, number], s: 0 | 1, v: number): [number, number] => (s === 0 ? [v, pair[1]] : [pair[0], v]);

export type SdfView = 'price' | 'covariance' | 'beta';
const STATE_NAMES = ['bad', 'good'] as const;

/**
 * Chapter 8: two states of the world. Drag the SDF and the payoff in each state (or use the sliders) and read off
 * the price P = E[M X] and its risk premium. Views: "price" (P against the payoff discounted at R^f, eqs. 8.4 and
 * 8.10), "covariance" (each state's rectangle (M − E[M]) × (R^e − E[R^e]), eq. 8.12) and "beta line" (premium
 * against β_{i,M} for the three presets and the current payoff, on the line of slope λ_M, eq. 8.14).
 */
export default function SDFExplorer({ view: initialView = 'price' }: { view?: SdfView }) {
  const [states, setStates] = useState<TwoStates>(DEFAULT_STATES);
  const [view, setView] = useState<SdfView>(initialView);
  const { prob, sdf, payoff } = states;
  const pi = probabilities(states);

  const p = price(payoff, sdf, pi);
  const rf = riskFreeRate(sdf, pi);
  const meanSdf = price([1, 1], sdf, pi);
  const meanPayoff = price(payoff, [1, 1], pi);
  const riskNeutral = price([meanPayoff, meanPayoff], sdf, pi);
  const expectedReturn = simpleReturn(p, meanPayoff);
  const premium = riskPremiumFromCovariance(sdf, payoff.map((x) => excessReturn(simpleReturn(p, x), rf)), pi);
  const split = priceSplit(payoff, sdf, pi);
  const asset = twoStateAsset(payoff, sdf, pi);
  const sdfSd = Math.sqrt(covarianceTerms(sdf, sdf, pi).terms.reduce((a, b) => a + b, 0));
  const bound = hjBoundSharpe(meanSdf, sdfSd);
  const preset = (Object.keys(PAYOFFS) as PayoffName[]).find((name) => PAYOFFS[name].every((x, s) => Math.abs(x - payoff[s]) < 1e-9)) ?? ('' as PayoffName);

  const setSdf = (s: 0 | 1, v: number) => setStates((st) => ({ ...st, sdf: replace(st.sdf, s, snap(v, SDF_RANGE)) }));
  const setPayoff = (s: 0 | 1, v: number) => setStates((st) => ({ ...st, payoff: replace(st.payoff, s, snap(v, PAYOFF_RANGE)) }));

  const stem = (x: number, y: number, color: string, key: string) => (
    <Line.Segment key={key} point1={[x, 0]} point2={[x, y]} color={color} weight={3} opacity={0.6} />
  );

  const pricePlot = (
    <PlotFrame
      x={[0.45, 3.55]}
      y={[0, 2]}
      height={HEIGHT}
      xTicks={[COLUMNS.bad, COLUMNS.good, COLUMNS.today]}
      yTicks={[0, 0.5, 1, 1.5, 2]}
      formatX={(v) => (v === COLUMNS.bad ? 'bad times' : v === COLUMNS.good ? 'good times' : 'today')}
      formatY={(v) => v.toFixed(1)}
      xLabel=""
      yLabel="value in that state"
      marginLeft={38}
    >
      {([0, 1] as const).map((s) => {
        const column = s === 0 ? COLUMNS.bad : COLUMNS.good;
        return [
          stem(column - OFFSET, sdf[s], 'var(--c-sdf)', `ms${s}`),
          stem(column + OFFSET, payoff[s], 'var(--text)', `xs${s}`),
          <Label key={`pi${s}`} x={column} y={2} attach="s" attachDistance={26} size={12} color="var(--c-prob)">
            {`π = ${pi[s].toFixed(2)}`}
          </Label>,
          <Label key={`ml${s}`} x={column - OFFSET} y={sdf[s]} attach="w" attachDistance={12} color="var(--c-sdf)">M</Label>,
          <Label key={`xl${s}`} x={column + OFFSET} y={payoff[s]} attach="e" attachDistance={12} color="var(--text)">X</Label>,
          <MovablePoint
            key={`m${s}`}
            point={[column - OFFSET, sdf[s]]}
            constrain={([, y]) => [column - OFFSET, snap(y, SDF_RANGE)]}
            onMove={([, y]) => setSdf(s, y)}
            color="var(--c-sdf)"
          />,
          <MovablePoint
            key={`x${s}`}
            point={[column + OFFSET, payoff[s]]}
            constrain={([, y]) => [column + OFFSET, snap(y, PAYOFF_RANGE)]}
            onMove={([, y]) => setPayoff(s, y)}
            color="var(--text)"
          />,
        ];
      })}
      <Line.Segment point1={[COLUMNS.today - 0.35, riskNeutral]} point2={[COLUMNS.today + 0.35, riskNeutral]} color="var(--text-muted)" weight={1.5} style="dashed" />
      {stem(COLUMNS.today, p, 'var(--text)', 'price')}
      <Point x={COLUMNS.today} y={p} color="var(--text)" />
      <Label x={COLUMNS.today} y={Math.max(p, riskNeutral)} attach="n" attachDistance={10} size={12} color="var(--text)">
        {`P = ${p.toFixed(3)}`}
      </Label>
    </PlotFrame>
  );

  // Covariance view: one rectangle per state, from (0, 0) to (M − E[M], R^e − E[R^e]); its signed area times π(s)
  // is the state's piece of Cov(M, R^e).
  const reach = Math.max(0.2, ...asset.dM.map(Math.abs), ...asset.dRe.map(Math.abs)) * 1.25;
  const covTicks = niceTicks(-reach, reach, 4).filter((v) => Math.abs(v) <= reach + 1e-9);
  const covariancePlot = (
    <PlotFrame
      x={[-reach, reach]}
      y={[-reach, reach]}
      height={HEIGHT}
      xTicks={covTicks}
      yTicks={covTicks}
      formatX={(v) => num(v, 1)}
      formatY={(v) => num(v, 1)}
      xLabel="M − E[M]"
      yLabel="Rᵉ − E[Rᵉ]"
      marginLeft={38}
    >
      <Line.Segment point1={[-reach, 0]} point2={[reach, 0]} color="var(--text-muted)" weight={1} style="dashed" />
      <Line.Segment point1={[0, -reach]} point2={[0, reach]} color="var(--text-muted)" weight={1} style="dashed" />
      {([0, 1] as const).map((s) => {
        const [x, y] = [asset.dM[s], asset.dRe[s]];
        const negative = x * y < 0;
        return [
          <Polygon key={`r${s}`} points={[[0, 0], [x, 0], [x, y], [0, y]]} color={negative ? 'var(--c-sdf)' : 'var(--text-muted)'}
            weight={1.5} fillOpacity={negative ? 0.22 : 0.12} strokeStyle={negative ? 'solid' : 'dashed'} />,
          <Point key={`p${s}`} x={x} y={y} color="var(--c-return)" />,
          <Label key={`l${s}`} x={x} y={y} attach={y >= 0 ? 'n' : 's'} attachDistance={10} size={12} color="var(--text)">
            {`${STATE_NAMES[s]}: ${negative ? '−' : '+'}`}
          </Label>,
        ];
      })}
    </PlotFrame>
  );

  // Beta view: premium against β_{i,M}. Every payoff priced by this SDF sits on the line E[R^e] = β λ_M.
  const presets = (Object.keys(PAYOFFS) as PayoffName[]).map((name) => ({ name, ...twoStateAsset(PAYOFFS[name], sdf, pi) }));
  const betas = [asset.beta, ...presets.map((a) => a.beta)].filter(Number.isFinite);
  const betaReach = Math.max(1, ...betas.map(Math.abs)) * 1.2;
  const premiumReach = Math.max(0.02, Math.abs(asset.lambda) * betaReach) * 1.15;
  const betaPlot = (
    <PlotFrame
      x={[-betaReach, betaReach]}
      y={[-premiumReach, premiumReach]}
      height={HEIGHT}
      xTicks={niceTicks(-betaReach, betaReach, 4).filter((v) => Math.abs(v) <= betaReach)}
      yTicks={niceTicks(-premiumReach, premiumReach, 4).filter((v) => Math.abs(v) <= premiumReach)}
      formatX={(v) => num(v, 1)}
      formatY={(v) => percent(v, 0)}
      xLabel="beta on M, β"
      yLabel="risk premium E[Rᵉ]"
      marginLeft={44}
    >
      <Line.Segment point1={[-betaReach, 0]} point2={[betaReach, 0]} color="var(--text-muted)" weight={1} style="dashed" />
      <Line.Segment point1={[-betaReach, -betaReach * asset.lambda]} point2={[betaReach, betaReach * asset.lambda]} color="var(--c-model)" weight={2.5} />
      {presets.filter((a) => Number.isFinite(a.beta)).map((a) => [
        <Point key={a.name} x={a.beta} y={a.premium} color="var(--text-muted)" />,
        <Label key={`l${a.name}`} x={a.beta} y={a.premium} attach={a.premium >= 0 ? 'ne' : 'sw'} attachDistance={8} size={12} color="var(--text-muted)">{a.name}</Label>,
      ])}
      {Number.isFinite(asset.beta) && <Point x={asset.beta} y={asset.premium} color="var(--c-return)" svgCircleProps={{ r: 6 }} />}
    </PlotFrame>
  );

  const plot = view === 'price' ? pricePlot : view === 'covariance' ? covariancePlot : betaPlot;

  return (
    <WidgetFrame
      title="Price = E[M × payoff]"
      ariaLabel={view === 'covariance'
        ? `Covariance view. For each state, a rectangle from the origin to the SDF's distance from its mean, ${num(asset.dM[0], 3)} in bad times and ${num(asset.dM[1], 3)} in good times, across, and the excess return's distance from its mean, ${num(asset.dRe[0], 3)} and ${num(asset.dRe[1], 3)}, up. Weighted by the probabilities, the areas add up to the covariance ${num(asset.terms[0] + asset.terms[1], 4)}, so the risk premium is ${percent(asset.premium, 1)}.`
        : view === 'beta'
          ? (Number.isFinite(asset.beta)
            ? `Beta view. Risk premium against the beta on M. The line through the origin has slope lambda ${num(asset.lambda, 4)}. The stock, bond and insurance sit on it at betas ${presets.map((a) => num(a.beta, 2)).join(', ')}; the current payoff sits at beta ${num(asset.beta, 2)} and premium ${percent(asset.premium, 1)}.`
            : 'Beta view. The SDF is the same in both states, so no payoff carries risk: the line is flat and every premium is zero.')
          : `Two states of the world. Bad times have probability ${pi[0].toFixed(2)}, an SDF of ${num(sdf[0])} and a payoff of ${num(payoff[0])}. Good times have an SDF of ${num(sdf[1])} and a payoff of ${num(payoff[1])}. The price today is ${p.toFixed(3)}, against ${riskNeutral.toFixed(3)} if the payoff were discounted at the risk-free rate.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'price', label: 'price' },
            { value: 'covariance', label: 'covariance' },
            { value: 'beta', label: 'beta line' },
          ]} />
          <Segmented label="Payoff" value={preset} onChange={(name) => setStates((st) => ({ ...st, payoff: [...PAYOFFS[name]] }))} options={[
            { value: 'stock', label: 'stock' },
            { value: 'bond', label: 'bond' },
            { value: 'insurance', label: 'insurance' },
          ]} />
          <Slider label="Probability of bad times $\Prob{\pi(1)}$" value={prob} min={0.1} max={0.9} step={STEP} color="var(--c-prob)"
            format={(v) => v.toFixed(2)} onChange={(v) => setStates((st) => ({ ...st, prob: v }))} />
          <Slider label="SDF in bad times $\SDF{M_1}$" value={sdf[0]} min={SDF_RANGE[0]} max={SDF_RANGE[1]} step={STEP} color="var(--c-sdf)"
            format={(v) => v.toFixed(2)} onChange={(v) => setSdf(0, v)} />
          <Slider label="SDF in good times $\SDF{M_2}$" value={sdf[1]} min={SDF_RANGE[0]} max={SDF_RANGE[1]} step={STEP} color="var(--c-sdf)"
            format={(v) => v.toFixed(2)} onChange={(v) => setSdf(1, v)} />
          <Slider label="Payoff in bad times $X_1$" value={payoff[0]} min={PAYOFF_RANGE[0]} max={PAYOFF_RANGE[1]} step={STEP} color="var(--text)"
            format={(v) => v.toFixed(2)} onChange={(v) => setPayoff(0, v)} />
          <Slider label="Payoff in good times $X_2$" value={payoff[1]} min={PAYOFF_RANGE[0]} max={PAYOFF_RANGE[1]} step={STEP} color="var(--text)"
            format={(v) => v.toFixed(2)} onChange={(v) => setPayoff(1, v)} />
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'Mean SDF $\\mathbb{E}[\\SDF{M}]$'}</RichText></dt>
          <dd>{meanSdf.toFixed(3)}</dd>
          <dt><RichText>{'Risk-free rate $\\Rf{R^f} = 1/\\mathbb{E}[\\SDF{M}] - 1$'}</RichText></dt>
          <dd style={{ color: 'var(--c-rf)' }}>{percent(rf, 1)}</dd>
          {view === 'price' && (
            <>
              <dt><RichText>{'Expected payoff $\\mathbb{E}[X]$'}</RichText></dt>
              <dd>{meanPayoff.toFixed(3)}</dd>
              <dt><RichText>{'At the risk-free rate, $\\mathbb{E}[X]/(1+\\Rf{R^f})$ (dashed)'}</RichText></dt>
              <dd>{riskNeutral.toFixed(3)}</dd>
              <dt><RichText>{'Plus $\\operatorname{Cov}(\\SDF{M}, X)$ (the gap)'}</RichText></dt>
              <dd>{num(split.covariance, 4)}</dd>
              <dt><RichText>{'Price $P = \\mathbb{E}[\\SDF{M}X]$ (solid)'}</RichText></dt>
              <dd><strong>{p.toFixed(3)}</strong></dd>
              <dt><RichText>{'Expected return $\\mathbb{E}[\\Ret{R}]$'}</RichText></dt>
              <dd style={{ color: 'var(--c-return)' }}>{percent(expectedReturn, 1)}</dd>
            </>
          )}
          {view === 'covariance' && (
            <>
              <dt><RichText>{'Pieces $\\Prob{\\pi(s)}(\\SDF{M} - \\mathbb{E}[\\SDF{M}])(\\Ret{R^e} - \\mathbb{E}[\\Ret{R^e}])$'}</RichText></dt>
              <dd>{asset.terms.map((t) => num(t, 4)).join(' + ')}</dd>
              <dt><RichText>{'$\\operatorname{Cov}(\\SDF{M}, \\Ret{R^e})$'}</RichText></dt>
              <dd>{num(asset.terms[0] + asset.terms[1], 4)}</dd>
              <dt><RichText>{'$\\mathbb{E}[\\SDF{M}\\Ret{R^e}]$'}</RichText></dt>
              <dd>{num(zero(price(asset.re, sdf, pi)), 4)}</dd>
              <dt><RichText>{'Sharpe ratio $|\\mathbb{E}[\\Ret{R^e}]|/\\sigma(\\Ret{R^e})$'}</RichText></dt>
              <dd>{asset.sdRe < 1e-12 ? 'none: riskless' : (Math.abs(asset.meanRe) / asset.sdRe).toFixed(3)}</dd>
              <dt><RichText>{'Bound $\\sigma(\\SDF{M})/\\mathbb{E}[\\SDF{M}]$'}</RichText></dt>
              <dd style={{ color: 'var(--c-sdf)' }}>{bound.toFixed(3)}</dd>
            </>
          )}
          {view === 'beta' && (
            <>
              <dt><RichText>{'Beta $\\beta_{i,M}$'}</RichText></dt>
              <dd>{Number.isFinite(asset.beta) ? num(asset.beta, 2) : 'none: M does not vary'}</dd>
              <dt><RichText>{'Price of risk $\\lambda_M = -\\operatorname{Var}(\\SDF{M})/\\mathbb{E}[\\SDF{M}]$'}</RichText></dt>
              <dd>{num(asset.lambda, 3)}</dd>
              <dt><RichText>{'$\\beta_{i,M}\\lambda_M$'}</RichText></dt>
              <dd>{percent(Number.isFinite(asset.beta) ? asset.beta * asset.lambda : 0, 1)}</dd>
            </>
          )}
          <dt><RichText>{'Risk premium $-(1+\\Rf{R^f})\\operatorname{Cov}(\\SDF{M}, \\Ret{R^e})$'}</RichText></dt>
          <dd className={premium > 5e-4 ? 'good' : premium < -5e-4 ? 'bad' : undefined}>{percent(premium, 1)}</dd>
        </dl>
      }
      caption={view === 'price'
        ? 'Simulated example, no data. Each column is a state of the world one period from now; the last column is today. Drag a point, or use the sliders. Price and premium come from $P = \\mathbb{E}[\\SDF{M}X]$ and $\\mathbb{E}[\\Ret{R^e}] = -(1+\\Rf{R^f})\\operatorname{Cov}(\\SDF{M}, \\Ret{R^e})$.'
        : view === 'covariance'
          ? 'Simulated example, no data. One rectangle per state; its signed area times the probability of the state is that state\'s piece of $\\operatorname{Cov}(\\SDF{M}, \\Ret{R^e})$. Filled, solid rectangles are negative (the asset pays less than usual when $\\SDF{M}$ is high); dashed ones are positive.'
          : 'Simulated example, no data. The line has slope $\\lambda_M$, the same for every asset. Grey dots: the three preset payoffs; large dot: the current payoff. Change the SDF and the line turns; change the payoff and the dot slides along it.'}
    />
  );
}
