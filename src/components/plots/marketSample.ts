import ff3 from '../../data/series/ff3-monthly.json';
import type { Series } from '../../lib/data/series';
import { marketExcess, summariseExcess } from './meanSampling';

/**
 * Chapter 2's market numbers, computed from ff3-monthly at build time for the static diagrams (Diagram renders
 * on the server, so this JSON never reaches the browser through them). Widgets load the series with loadSeries.
 */
export const MARKET = summariseExcess(marketExcess(ff3 as unknown as Series<'ff3-monthly'>).excess);
