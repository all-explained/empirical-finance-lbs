/**
 * Covered interest parity and the cross-currency basis (Du, Tepper & Verdelhan 2018, "Deviations from covered
 * interest rate parity", Journal of Finance 73(3), 915–957), for Chapter 60. Pages are those of NBER working paper
 * 23170 (February 2017) in source/papers/DuTepperVerdelhan2018.pdf: printed page = pdf page − 2.
 *
 * Units. Rates are decimals a year with annual compounding over a horizon n in years, as in eq. (1): one dollar
 * grows to (1 + y^$)^n dollars. The spot rate S_t and the forward rate F_{t,t+n} are in foreign currency per dollar,
 * so a higher S_t is a stronger dollar (pdf p. 10). The seeded panel and its regressions are in basis points, as in
 * the paper's Tables 1 and 6.
 *
 * Notation follows docs/STYLE_GUIDE.md §3, Part XVI. The paper's leverage ratio, return on equity and capital ratio
 * are LR, ROE and CR; its regression symbols α_i, β_1–β_3 and γ_1, γ_2 of eqs. (16)–(18) are the fixed effects a_i,
 * the quarter-end slopes b^Q, b^Q_07, b^Q_15 and the regime slopes b_07, b_15.
 */
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: inputs must be finite numbers`);
}

function requireHorizon(n: number, name: string): void {
  if (!(n > 0) || !Number.isFinite(n)) throw new RangeError(`${name}: the horizon n must be a positive number of years`);
}

function requirePositive(values: readonly number[], name: string, what: string): void {
  if (!values.every((value) => value > 0 && Number.isFinite(value))) throw new RangeError(`${name}: ${what} must be positive`);
}

// ---------------------------------------------------------------------------------------------------------------
// Parity, the forward premium and the basis.

/** The forward premium ρ_{t,t+n} a year, two ways. */
export interface ForwardPremium {
  /** Eq. (2): ρ = (1/n)(f_{t,t+n} − s_t), with f = log F and s = log S. */
  log: number;
  /** Footnote 6 (pdf p. 12): ρ ≈ (1/n) FP_{t,t+n}/S_t, with forward points FP = F − S. */
  points: number;
}

/**
 * Forward premium of eq. (2) (pdf p. 10), in logs and from forward points as in footnote 6 (pdf p. 12). Spot and
 * forward are in foreign currency per dollar; n is in years. A positive ρ means the dollar buys more foreign currency
 * forward than spot.
 */
export function forwardPremium(spot: number, forward: number, n: number): ForwardPremium {
  requirePositive([spot, forward], 'forwardPremium', 'spot and forward rates');
  requireHorizon(n, 'forwardPremium');
  return { log: Math.log(forward / spot) / n, points: (forward - spot) / spot / n };
}

/**
 * The forward that makes covered interest parity hold, eq. (1) (pdf p. 10): (1 + y^$)^n = (1 + y)^n S/F, so
 * F = S (1 + y)^n/(1 + y^$)^n. Rates are annually compounded decimals a year, n is in years, and S and F are in
 * foreign currency per dollar.
 */
export function cipForward(spot: number, yUsd: number, yFx: number, n: number): number {
  requirePositive([spot, 1 + yUsd, 1 + yFx], 'cipForward', 'the spot rate and 1 + each rate');
  requireHorizon(n, 'cipForward');
  return spot * ((1 + yFx) / (1 + yUsd)) ** n;
}

/**
 * Synthetic dollar rate: the annually compounded dollar return of selling a dollar spot, investing the foreign
 * currency at y and buying the dollar back forward, (1 + y_syn)^n = (S/F)(1 + y)^n (pdf p. 11). In logs it is
 * log(1 + y) − ρ, the term in brackets of eq. (4). Rates are decimals a year, n is in years, S and F are in foreign
 * currency per dollar.
 */
export function syntheticDollarRate(spot: number, forward: number, yFx: number, n: number): number {
  requirePositive([spot, forward, 1 + yFx], 'syntheticDollarRate', 'spot, forward and 1 + the rate');
  requireHorizon(n, 'syntheticDollarRate');
  return (spot / forward) ** (1 / n) * (1 + yFx) - 1;
}

/** The cross-currency basis x_{t,t+n} a year, two ways. */
export interface Basis {
  /** Eq. (3): (1 + y^$)^n = (1 + y + x)^n S/F, solved for x. */
  exact: number;
  /**
   * Eq. (4) in logs: x = y^$ − (y − ρ) with the continuously compounded rates log(1 + y^$) and log(1 + y) and the
   * log forward premium ρ. It equals log(1 + x_exact/(1 + y)), so the two agree to about x y + x²/2.
   */
  log: number;
}

/**
 * Cross-currency basis, eqs. (3) and (4) (pdf p. 11): the direct dollar rate minus the synthetic dollar rate. A
 * negative basis means dollars are cheaper to borrow directly than synthetically through the foreign currency.
 * Rates are annually compounded decimals a year, n is in years, S and F are in foreign currency per dollar. The
 * curriculum's x = y^$ − (y − (1/n)(f − s)) is eq. (4), since ρ = (1/n)(f − s).
 */
export function basis(spot: number, forward: number, yUsd: number, yFx: number, n: number): Basis {
  requirePositive([spot, forward, 1 + yUsd, 1 + yFx], 'basis', 'spot, forward and 1 + each rate');
  requireHorizon(n, 'basis');
  return {
    exact: (1 + yUsd) * (forward / spot) ** (1 / n) - 1 - yFx,
    log: Math.log(1 + yUsd) - (Math.log(1 + yFx) - forwardPremium(spot, forward, n).log),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The arbitrage round trip.

/** A quote: a number for a mid, or the bid and the ask. */
export type Quote = number | { bid: number; ask: number };

/**
 * Market quotes for one horizon. For the exchange rates (foreign currency per dollar) the bid is what a dealer pays
 * for a dollar and the ask what a dealer charges for one. For the rates (decimals a year, annually compounded) the
 * bid is the rate the arbitrageur earns on a deposit and the ask the rate it pays on a loan, as in eqs. (11)–(12).
 */
export interface FxQuotes {
  spot: Quote;
  forward: Quote;
  yUsd: Quote;
  yFx: Quote;
}

/** Cash flows to the arbitrageur: positive in, negative out. */
export interface CashFlow {
  usd: number;
  fx: number;
}

export interface Leg {
  label: string;
  date0: CashFlow;
  dateN: CashFlow;
}

export interface RoundTrip {
  /**
   * 'negative' for x < 0 at mid (Figure 1, pdf p. 12): borrow dollars, sell them spot, invest the foreign currency,
   * buy dollars forward. 'positive' for x > 0 (pdf p. 12): the mirror trade, which borrows the foreign currency.
   */
  side: 'negative' | 'positive';
  /** The four legs in the order of Figure 1. */
  legs: Leg[];
  /** Sum of the legs at date 0: zero in both currencies. */
  net0: CashFlow;
  /** Sum of the legs at date n: the profit, in dollars for side 'negative' and in foreign currency for 'positive'. */
  netN: CashFlow;
  /** The date-n profit in dollars; for side 'positive' the foreign-currency profit is converted at the mid forward. */
  profitUsd: number;
  /**
   * Profit per dollar of notional a year: the rate earned minus the rate paid, both annually compounded. For side
   * 'negative', the synthetic dollar rate at the bid (spot bid, forward ask, foreign rate bid) minus the dollar ask;
   * for 'positive', the dollar bid minus the synthetic dollar rate at the ask. Eqs. (11)–(12) (pdf p. 21) are their
   * log versions with forward points. At mid quotes it is −(1 + y^$)x/(1 + y + x) for 'negative', about |x|.
   */
  annualProfit: number;
  /**
   * Footnote 4 (pdf p. 11): F^ask/S^bid ≥ (1 + y^bid)^n/(1 + y^{$,ask})^n and F^bid/S^ask ≤ (1 + y^ask)^n/(1 + y^{$,bid})^n,
   * so that neither direction makes money. At mid quotes it holds only when the basis is zero.
   */
  noArbitrage: boolean;
}

function bidAsk(quote: Quote): { bid: number; ask: number; mid: number } {
  const { bid, ask } = typeof quote === 'number' ? { bid: quote, ask: quote } : quote;
  if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid > ask) throw new RangeError('roundTrip: each quote needs finite bid ≤ ask');
  return { bid, ask, mid: (bid + ask) / 2 };
}

/**
 * The CIP arbitrage round trip of Figure 1 (pdf pp. 11–12) on a dollar notional, with each leg's cash flows at dates
 * 0 and n in dollars and in foreign currency. The side follows the sign of the basis at mid quotes. With bid and ask
 * quotes every leg trades at the worse side, so the profit is never above the mid profit. Rates are annually
 * compounded decimals a year, n is in years, and S and F are in foreign currency per dollar.
 */
export function roundTrip(notional: number, quotes: FxQuotes, n: number): RoundTrip {
  requirePositive([notional], 'roundTrip', 'the notional');
  requireHorizon(n, 'roundTrip');
  const S = bidAsk(quotes.spot);
  const F = bidAsk(quotes.forward);
  const yUsd = bidAsk(quotes.yUsd);
  const yFx = bidAsk(quotes.yFx);
  requirePositive([S.bid, F.bid, 1 + yUsd.bid, 1 + yFx.bid], 'roundTrip', 'quotes and 1 + each rate');
  const negativeProfit = (S.bid / F.ask) * (1 + yFx.bid) ** n - (1 + yUsd.ask) ** n;
  const positiveProfit = (F.bid / S.ask) * (1 + yUsd.bid) ** n - (1 + yFx.ask) ** n;
  const side = basis(S.mid, F.mid, yUsd.mid, yFx.mid, n).exact <= 0 ? 'negative' : 'positive';
  const N = notional;
  let legs: Leg[];
  if (side === 'negative') {
    const fxIn = N * S.bid;
    const fxOut = fxIn * (1 + yFx.bid) ** n;
    legs = [
      { label: 'Borrow dollars', date0: { usd: N, fx: 0 }, dateN: { usd: -N * (1 + yUsd.ask) ** n, fx: 0 } },
      { label: 'Sell dollars spot', date0: { usd: -N, fx: fxIn }, dateN: { usd: 0, fx: 0 } },
      { label: 'Invest the foreign currency', date0: { usd: 0, fx: -fxIn }, dateN: { usd: 0, fx: fxOut } },
      { label: 'Buy dollars forward', date0: { usd: 0, fx: 0 }, dateN: { usd: fxOut / F.ask, fx: -fxOut } },
    ];
  } else {
    const fxIn = N * S.ask;
    const usdOut = N * (1 + yUsd.bid) ** n;
    legs = [
      { label: 'Borrow the foreign currency', date0: { usd: 0, fx: fxIn }, dateN: { usd: 0, fx: -fxIn * (1 + yFx.ask) ** n } },
      { label: 'Buy dollars spot', date0: { usd: N, fx: -fxIn }, dateN: { usd: 0, fx: 0 } },
      { label: 'Invest the dollars', date0: { usd: -N, fx: 0 }, dateN: { usd: usdOut, fx: 0 } },
      { label: 'Sell dollars forward', date0: { usd: 0, fx: 0 }, dateN: { usd: -usdOut, fx: usdOut * F.bid } },
    ];
  }
  const total = (date: 'date0' | 'dateN'): CashFlow => ({
    usd: legs.reduce((sum, leg) => sum + leg[date].usd, 0),
    fx: legs.reduce((sum, leg) => sum + leg[date].fx, 0),
  });
  const netN = total('dateN');
  const annualProfit = side === 'negative'
    ? syntheticDollarRate(S.bid, F.ask, yFx.bid, n) - yUsd.ask
    : yUsd.bid - syntheticDollarRate(S.ask, F.bid, yFx.ask, n);
  return {
    side,
    legs,
    net0: total('date0'),
    netN,
    profitUsd: side === 'negative' ? netN.usd : netN.fx / F.mid,
    annualProfit,
    noArbitrage: negativeProfit <= 0 && positiveProfit <= 0,
  };
}

/**
 * Default quotes for Chapter 60: a currency at 100 per dollar, a three-month forward at 99.65, a dollar rate of 1%
 * and a foreign rate of −0.1%, which give a basis of about −31 basis points, near the mean three-month bases of
 * 2010–2016 in Table 1 (pdf p. 63), such as the yen's −25.5. Illustrative numbers, not market data.
 */
export const DEFAULT_QUOTES: Readonly<FxQuotes> = { spot: 100, forward: 99.65, yUsd: 0.01, yFx: -0.001 };

// ---------------------------------------------------------------------------------------------------------------
// Balance-sheet costs.

export interface BalanceSheetInputs {
  /** Leverage ratio LR: capital per dollar of balance sheet, 0.03 under Basel III for foreign banks (pdf p. 27). */
  leverageRatio: number;
  /** Required return on equity ROE, a decimal a year: about 0.10 in the paper's example (pdf p. 27). */
  roe: number;
  /** Annualised 99% value at risk of the trade, a decimal of notional (Table 5, pdf p. 67). Default 0. */
  valueAtRisk?: number;
  /** Annualised 99% stressed value at risk, a decimal of notional (Table 5). Default 0. */
  stressedValueAtRisk?: number;
  /** Minimum total capital ratio CR, 0.08 before Basel III and 0.115 after (Table 5). Default 0. */
  capitalRatio?: number;
}

export interface BalanceSheetCost {
  /** Capital per dollar of notional under the leverage ratio: LR. */
  leverageCapital: number;
  /** Risk-weighted capital charge per dollar of notional, RWC = (VaR + SVaR)/26 × 12.5 × 3 × CR (Table 5). */
  riskWeightedCapital: number;
  /** The binding capital per dollar of notional: max(LR, RWC). */
  capital: number;
  /** The basis the bank needs before it trades, per dollar of notional a year: capital × ROE. */
  requiredBasis: number;
}

/**
 * The balance-sheet cost of CIP arbitrage. Leverage ratio (pdf p. 27): a bank that holds LR of capital against the
 * trade and wants ROE on it needs a basis of LR × ROE, 3% × 10% = 30 basis points. Risk-weighted capital (pdf p. 29
 * and Table 5, pdf p. 67): the charge is (VaR + SVaR)/26 × 12.5 × 3 × CR of notional, where dividing by 26 turns the
 * annualised VaR back into a ten-day one, 12.5 turns a capital ratio into a risk-weight multiplier and 3 is the Basel
 * market-risk multiplier. Shortcut: the trade is taken alone, as in the paper's Table 5, and the bank holds the larger
 * of the two charges a full year; a real bank's binding constraint depends on its whole portfolio.
 */
export function balanceSheetCost(inputs: BalanceSheetInputs): BalanceSheetCost {
  const { leverageRatio, roe, valueAtRisk = 0, stressedValueAtRisk = 0, capitalRatio = 0 } = inputs;
  const values = [leverageRatio, roe, valueAtRisk, stressedValueAtRisk, capitalRatio];
  requireFinite(values, 'balanceSheetCost');
  if (values.some((value) => value < 0)) throw new RangeError('balanceSheetCost: inputs must be non-negative');
  const riskWeightedCapital = ((valueAtRisk + stressedValueAtRisk) / 26) * 12.5 * 3 * capitalRatio;
  const capital = Math.max(leverageRatio, riskWeightedCapital);
  return { leverageCapital: leverageRatio, riskWeightedCapital, capital, requiredBasis: capital * roe };
}

/**
 * Arbitrage profit net of the balance-sheet cost, per dollar of notional a year: the round trip's annual profit minus
 * the basis the bank needs. A bank trades only when it is positive (pdf p. 27).
 */
export function netArbitrageProfit(trip: Pick<RoundTrip, 'annualProfit'>, cost: Pick<BalanceSheetCost, 'requiredBasis'>): number {
  requireFinite([trip.annualProfit, cost.requiredBasis], 'netArbitrageProfit');
  return trip.annualProfit - cost.requiredBasis;
}

// ---------------------------------------------------------------------------------------------------------------
// Quarter ends.

export type Tenor = '1w' | '1m' | '3m';

/** Horizon n in years of each tenor. */
export const TENOR_YEARS: Readonly<Record<Tenor, number>> = { '1w': 1 / 52, '1m': 1 / 12, '3m': 1 / 4 };

const DAY_MS = 86_400_000;

function parseDate(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const day = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS : NaN;
  if (!Number.isInteger(day) || formatDate(day) !== date) throw new RangeError(`Not an ISO date: ${date}`);
  return day;
}

function formatDate(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

// Shortcut: a business day is any Monday to Friday. Holidays of both currencies are ignored, so a contract near a
// holiday can settle or mature a day earlier here than in the market.
function isBusinessDay(day: number): boolean {
  const weekday = (((day + 4) % 7) + 7) % 7; // Day 0, 1970-01-01, was a Thursday; 0 is Sunday.
  return weekday !== 0 && weekday !== 6;
}

function addBusinessDays(day: number, count: number): number {
  let result = day;
  for (let added = 0; added < count;) {
    result += 1;
    if (isBusinessDay(result)) added += 1;
  }
  return result;
}

// Same day of the month `months` later (clamped to the month's last day), rolled by the modified-following rule:
// to the next business day unless that leaves the month, then to the previous one. The FX end-of-month rule (a spot
// date on a month's last business day matures on the last business day) is left out: it never moves a maturity
// across a quarter end.
function addMonths(day: number, months: number): number {
  const date = new Date(day * DAY_MS);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const target = Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)) / DAY_MS;
  let rolled = target;
  while (!isBusinessDay(rolled)) rolled += 1;
  if (new Date(rolled * DAY_MS).getUTCMonth() !== new Date(target * DAY_MS).getUTCMonth()) {
    rolled = target;
    while (!isBusinessDay(rolled)) rolled -= 1;
  }
  return rolled;
}

function quarterIndex(day: number): number {
  const date = new Date(day * DAY_MS);
  return date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3);
}

/** Settlement and maturity dates of an FX forward, as ISO dates. */
export interface ContractDates {
  settlement: string;
  maturity: string;
}

function contractDays(trade: number, tenor: Tenor): { settlement: number; maturity: number } {
  const settlement = addBusinessDays(trade, 2);
  const maturity = tenor === '1w' ? settlement + 7 : addMonths(settlement, tenor === '1m' ? 1 : 3);
  return { settlement, maturity };
}

function crossesDay(trade: number, tenor: Tenor): boolean {
  const { settlement, maturity } = contractDays(trade, tenor);
  return quarterIndex(maturity) > quarterIndex(settlement);
}

function requireTrade(tradeDate: string, tenor: Tenor, name: string): number {
  const trade = parseDate(tradeDate);
  if (!isBusinessDay(trade)) throw new RangeError(`${name}: ${tradeDate} is not a business day`);
  if (!(tenor in TENOR_YEARS)) throw new RangeError(`${name}: unknown tenor ${tenor}`);
  return trade;
}

/**
 * Settlement and maturity of a forward traded on a business day: it settles T + 2 business days (footnote 21,
 * pdf p. 34) and matures one week (seven calendar days), one month or three months later.
 */
export function contractDates(tradeDate: string, tenor: Tenor): ContractDates {
  const { settlement, maturity } = contractDays(requireTrade(tradeDate, tenor, 'contractDates'), tenor);
  return { settlement: formatDate(settlement), maturity: formatDate(maturity) };
}

/**
 * Whether a forward traded on `tradeDate` spans a quarter end (pdf pp. 34–35): it settles in one quarter and matures
 * in a later one, so it is on the balance sheet on the quarter-end reporting date. A contract that matures on the
 * last day of the quarter is off the balance sheet by then and does not cross. A three-month contract always crosses.
 * Business days ignore holidays (see `contractDates`).
 */
export function crossesQuarterEnd(tradeDate: string, tenor: Tenor): boolean {
  return crossesDay(requireTrade(tradeDate, tenor, 'crossesQuarterEnd'), tenor);
}

// ---------------------------------------------------------------------------------------------------------------
// The seeded quarter-end panel.

/** Mean three-month basis of a currency in each regime, basis points. */
export interface CurrencyMeans {
  currency: string;
  /** 2000–2006, 2007–2009, 2010–2016. */
  means: [number, number, number];
}

/** Planted quarter-end jumps in |x|, basis points: from 2007 on, and the extra from 2015 on. */
export interface QuarterEndJumps {
  post07: number;
  post15: number;
}

export interface BasisPanelParams {
  currencies: CurrencyMeans[];
  /** First and last trading dates, ISO. */
  start: string;
  end: string;
  /** Jumps for one-week contracts that cross a quarter end. */
  week: QuarterEndJumps;
  /** Jumps for one-month contracts that cross a quarter end. */
  month: QuarterEndJumps;
  /** Standard deviation of the daily shock common to all currencies, per tenor, basis points. */
  sigmaCommon: number;
  /** Standard deviation of each currency's own daily shock, per tenor, basis points. */
  sigmaOwn: number;
}

/**
 * Default panel. Means are the three-month Libor bases of Table 1, Panel A (pdf p. 63), for the seven currencies whose
 * mean is below −10 basis points in both regimes after 2007. AUD, CAD and NZD are left out: their means after 2007 lie
 * near zero, where |x| folds the noise and would bias the planted coefficients of eqs. (16)–(18). The jumps sit inside
 * the ranges the paper reports (pdf p. 35): 10 to 22 basis points after 2007 and another 30 to 40 after 2015 for
 * one-week contracts, 4 to 5 and another 8 for one-month contracts. The noise is chosen, not estimated.
 */
export const DEFAULT_PANEL_PARAMS: Readonly<BasisPanelParams> = {
  currencies: [
    { currency: 'CHF', means: [-0.4, -17.9, -26.7] },
    { currency: 'DKK', means: [-1.0, -62.8, -60.5] },
    { currency: 'EUR', means: [1.8, -27.8, -31.7] },
    { currency: 'GBP', means: [-6.7, -35.1, -10.9] },
    { currency: 'JPY', means: [-3.7, -15.7, -25.5] },
    { currency: 'NOK', means: [-4.1, -29.1, -28.1] },
    { currency: 'SEK', means: [-3.8, -26.5, -23.3] },
  ],
  start: '2000-01-03',
  end: '2016-09-15',
  week: { post07: 15, post15: 35 },
  month: { post07: 4.5, post15: 8 },
  sigmaCommon: 3,
  sigmaOwn: 6,
};

/** The default panel seed of Chapter 60. */
export const DEFAULT_PANEL_SEED = 60;

export interface BasisPanel {
  /** Trading dates, Monday to Friday, ISO. */
  dates: string[];
  currencies: string[];
  /** Post07_t and Post15_t: the date is on or after 2007-01-01 and 2015-01-01 (Table 6 notes, pdf p. 68). */
  post07: boolean[];
  post15: boolean[];
  /** QendW_t, QendM_t and the always-true three-month indicator: does the contract traded at t cross a quarter end. */
  crosses: Record<Tenor, boolean[]>;
  /** basisBp[tenor][i][t]: basis x of currency i on date t, basis points. */
  basisBp: Record<Tenor, number[][]>;
}

const POST07 = '2007-01-01';
const POST15 = '2015-01-01';
const TENORS: readonly Tenor[] = ['1w', '1m', '3m'];

/**
 * A seeded daily panel of one-week, one-month and three-month bases (basis points). For currency i, tenor k and date
 * t: x = m_{i,r(t)} + sign(m_{i,r(t)}) J_k(t) + σ_c z_{k,t} + σ_o u_{i,k,t}, with m the regime mean, J_k(t) the
 * planted quarter-end jump of a contract that crosses a quarter end (zero before 2007 and for three months, which
 * always cross), z a shock common to all currencies and u each currency's own, all independent standard normals.
 *
 * Shortcuts, each a limit: the means of Table 1 are three-month means and serve every tenor; the shocks are
 * independent across days and tenors, while real bases are persistent and move together across tenors; weekends and
 * holidays do not change accruals; regimes switch on 1 January 2007 and 2010. The planted jumps are inputs, not
 * estimates.
 */
export function simulateBasisPanel(seed: number, params: BasisPanelParams = DEFAULT_PANEL_PARAMS): BasisPanel {
  const { currencies, start, end, week, month, sigmaCommon, sigmaOwn } = params;
  requireFinite([week.post07, week.post15, month.post07, month.post15, sigmaCommon, sigmaOwn], 'simulateBasisPanel');
  if (sigmaCommon < 0 || sigmaOwn < 0) throw new RangeError('simulateBasisPanel: standard deviations must be non-negative');
  if (currencies.length < 2) throw new RangeError('simulateBasisPanel: needs at least two currencies');
  currencies.forEach(({ means }) => requireFinite(means, 'simulateBasisPanel'));
  const days: number[] = [];
  for (let day = parseDate(start); day <= parseDate(end); day++) if (isBusinessDay(day)) days.push(day);
  const dates = days.map(formatDate);
  const post07 = dates.map((date) => date >= POST07);
  const post15 = dates.map((date) => date >= POST15);
  const regime = dates.map((date) => (date < POST07 ? 0 : date < '2010-01-01' ? 1 : 2));
  const crosses = Object.fromEntries(TENORS.map((tenor) => [tenor, days.map((day) => crossesDay(day, tenor))])) as Record<Tenor, boolean[]>;
  const jump = (tenor: Tenor, t: number): number => {
    const jumps = tenor === '1w' ? week : tenor === '1m' ? month : null;
    if (!jumps || !crosses[tenor][t]) return 0;
    return (post07[t] ? jumps.post07 : 0) + (post15[t] ? jumps.post15 : 0);
  };
  const z = normalRng(seed);
  const basisBp = {} as Record<Tenor, number[][]>;
  for (const tenor of TENORS) {
    const rows = currencies.map(() => new Array<number>(dates.length));
    for (let t = 0; t < dates.length; t++) {
      const common = sigmaCommon * z();
      currencies.forEach(({ means }, i) => {
        const mean = means[regime[t]];
        rows[i][t] = mean + Math.sign(mean) * jump(tenor, t) + common + sigmaOwn * z();
      });
    }
    basisBp[tenor] = rows;
  }
  return { dates, currencies: currencies.map(({ currency }) => currency), post07, post15, crosses, basisBp };
}

/** One estimated coefficient, basis points. */
export interface Estimate {
  estimate: number;
  standardError: number;
  tStat: number;
}

export interface QuarterEndFit {
  /** b^Q, b^Q_07, b^Q_15 on Qend_t, Qend_t × Post07_t, Qend_t × Post15_t; b_07, b_15 on Post07_t, Post15_t. */
  terms: Record<'qend' | 'qendPost07' | 'qendPost15' | 'post07' | 'post15', Estimate>;
  /** a_i, the currency fixed effects, in the panel's currency order. */
  fixedEffects: number[];
  nobs: number;
  r2: number;
}

// Pooled OLS of y[i][t] on the indicator `qend` (per date), its interactions with Post07 and Post15, Post07, Post15
// and currency fixed effects a_i, with standard errors clustered by date. The panel is balanced and every regressor
// but the fixed effects depends on the date alone, so the fit runs on the T date means across currencies
// (Frisch–Waugh–Lovell): regressing ȳ_t − ȳ on x_t − x̄ gives the slopes of the dummy-variable regression, its
// residual is the date mean of the panel residuals, and its White (HC0) covariance is the panel's date-clustered one
// before the small-sample factor G/(G − 1)(NT − 1)/(NT − K), with G = T clusters and K = 5 + N parameters. This is
// N times fewer rows than the stacked panel and is exact.
//
// Why cluster by date: the common daily shock makes residuals of one date correlated across currencies, and the
// panel's shocks are independent over time. The paper uses Newey–West with 90 daily lags (Table 6 notes, pdf p. 68)
// because real bases are persistent; clustering by date would understate their standard errors.
function quarterEndPanelRegression(panel: BasisPanel, y: number[][], qend: readonly boolean[]): QuarterEndFit {
  const T = panel.dates.length;
  const N = y.length;
  const q = qend.map(Number);
  const p07 = panel.post07.map(Number);
  const p15 = panel.post15.map(Number);
  const columns = [q, q.map((v, t) => v * p07[t]), q.map((v, t) => v * p15[t]), p07, p15];
  const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
  const columnMeans = columns.map(mean);
  const rowMeans = y.map(mean);
  const grandMean = mean(rowMeans);
  const X = columns.map((column, k) => column.map((v) => v - columnMeans[k]));
  const dateMeans = Array.from({ length: T }, (_, t) => y.reduce((sum, row) => sum + row[t], 0) / N - grandMean);
  const fit = ols(dateMeans, X, { intercept: false, errors: 'white' });
  const nobs = N * T;
  const K = columns.length + N;
  const scale = Math.sqrt((T / (T - 1)) * ((nobs - 1) / (nobs - K)));
  const term = (k: number): Estimate => ({
    estimate: fit.coefficients[k], standardError: fit.standardErrors[k] * scale, tStat: fit.tStats[k] / scale,
  });
  const fitted = (t: number) => X.reduce((sum, column, k) => sum + column[t] * fit.coefficients[k], 0);
  const fittedByDate = Array.from({ length: T }, (_, t) => fitted(t));
  let sse = 0;
  let total = 0;
  y.forEach((row, i) => row.forEach((v, t) => {
    sse += (v - rowMeans[i] - fittedByDate[t]) ** 2;
    total += (v - grandMean) ** 2;
  }));
  return {
    terms: { qend: term(0), qendPost07: term(1), qendPost15: term(2), post07: term(3), post15: term(4) },
    fixedEffects: rowMeans.map((m) => m - columnMeans.reduce((sum, c, k) => sum + c * fit.coefficients[k], 0)),
    nobs,
    r2: 1 - sse / total,
  };
}

/**
 * Eq. (16) for one-week and eq. (17) for one-month contracts (pdf p. 34): |x_{i,t}| = a_i + b^Q Qend_t
 * + b^Q_07 Qend_t × Post07_t + b^Q_15 Qend_t × Post15_t + b_07 Post07_t + b_15 Post15_t + ε_{i,t}, with Qend_t = QendW_t
 * or QendM_t. Standard errors are clustered by date (see the note on clustering above).
 */
export function quarterEndRegression(panel: BasisPanel, tenor: '1w' | '1m'): QuarterEndFit {
  if (tenor !== '1w' && tenor !== '1m') throw new RangeError('quarterEndRegression: tenor must be 1w or 1m');
  return quarterEndPanelRegression(panel, panel.basisBp[tenor].map((row) => row.map(Math.abs)), panel.crosses[tenor]);
}

/**
 * Eq. (18) (pdf p. 36): the term spread ts^{3m−1m}_{i,t} = |x^3m_{i,t}| − |x^1m_{i,t}| on QendM_t, its interactions and
 * the regime indicators, with currency fixed effects and standard errors clustered by date. A three-month contract
 * always crosses a quarter end, so the spread falls when the one-month contract crosses: on the seeded panel the
 * slopes b^Q_07 and b^Q_15 are minus the planted one-month jumps.
 */
export function termSpreadRegression(panel: BasisPanel): QuarterEndFit {
  const spread = panel.basisBp['3m'].map((row, i) => row.map((x, t) => Math.abs(x) - Math.abs(panel.basisBp['1m'][i][t])));
  return quarterEndPanelRegression(panel, spread, panel.crosses['1m']);
}
