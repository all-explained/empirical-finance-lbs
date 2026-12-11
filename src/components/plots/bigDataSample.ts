import { useEffect, useState } from 'react';
import { portfolioPanel, type PortfolioPanel } from '../../lib/finance/bigDataLearning';
import { useSeriesData } from './seriesSample';

/**
 * The simulated view's economy: θ_g = 1, as Martin & Nagel (2022, p. 165) set it, and one period of learning, the
 * T = 1 of their Figure 3a (p. 166). It opens at N = 100 assets on seed 1.
 */
export const SIM = { theta: 1, periods: 1, N: 100, seed: 1 };

/** J = ψN for ψ = 0.05, 0.10, …, 0.95: 19 distinct counts for every N ≥ 20. */
export const simGrid = (N: number): number[] => Array.from({ length: 19 }, (_, k) => Math.round(((k + 1) * N) / 20));

/**
 * Lag counts of the portfolio view. Limit: the panel stops at 60 lags, J/N = 2.4, because portfolioPanel takes about
 * 1 s at J = 60 and 5 s at J = 120 in the browser. Every J predicts the same months, those after portfolioPanel's
 * default 120 lags, so the curve compares like with like.
 */
export const PANEL_J = [1, 2, 3, 6, 9, 12, 18, 24, 36, 48, 60];

const IDS = ['ff25-size-bm-monthly'] as const;
let cache: { ff25: unknown; panels: PortfolioPanel[] } | null = null;

/**
 * ff25-size-bm-monthly run through portfolioPanel for each J in PANEL_J, once `active`: one J per task, so the page
 * stays responsive and the curve grows from the left. Kept per page, so the view can be left and reopened for free.
 */
export function usePortfolioPanels(active: boolean): { panels: PortfolioPanel[]; failed: boolean } {
  const { data, failed } = useSeriesData(IDS);
  const ff25 = data?.['ff25-size-bm-monthly'];
  const [panels, setPanels] = useState<PortfolioPanel[]>([]);
  useEffect(() => {
    if (!active || !ff25) return;
    if (!cache || cache.ff25 !== ff25) cache = { ff25, panels: [] };
    const store = cache;
    setPanels([...store.panels]);
    let timer = 0;
    const step = () => {
      if (store.panels.length === PANEL_J.length) return;
      store.panels.push(portfolioPanel(ff25, PANEL_J[store.panels.length]));
      setPanels([...store.panels]);
      timer = window.setTimeout(step, 0);
    };
    timer = window.setTimeout(step, 0);
    return () => window.clearTimeout(timer);
  }, [active, ff25]);
  return { panels, failed };
}
