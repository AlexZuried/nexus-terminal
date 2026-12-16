import { OptionGreeks, OptionChainRow, OptionStrategyConfig, OptionStrategyType } from '../types';

/**
 * Standard Normal Cumulative Distribution Function (CDF) Approximation
 * Abramowitz & Stegun approximation (error < 7.5e-8)
 */
function normalCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.SQRT2;

  const t = 1.0 / (1.0 + p * absX);
  const erf = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * erf);
}

/**
 * Standard Normal Probability Density Function (PDF)
 */
function normalPdf(x: number): number {
  return (1.0 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * x * x);
}

/**
 * Black-Scholes Model: Option Pricing & Greeks Calculator
 * @param S Current Underlying Asset Price (e.g. 64000)
 * @param K Strike Price (e.g. 65000)
 * @param T Time to Expiration in Years (e.g. 7 / 365)
 * @param r Risk-free Interest Rate (e.g. 0.04 = 4%)
 * @param sigma Implied Volatility (e.g. 0.55 = 55%)
 * @param isCall true for Call, false for Put
 */
export function calculateBlackScholes(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  isCall: boolean
): { price: number; greeks: OptionGreeks } {
  // Edge cases
  if (T <= 0.0001) {
    const intrinsic = isCall ? Math.max(0, S - K) : Math.max(0, K - S);
    const delta = isCall ? (S >= K ? 1.0 : 0.0) : (S <= K ? -1.0 : 0.0);
    return {
      price: intrinsic,
      greeks: {
        delta,
        gamma: 0,
        theta: 0,
        vega: 0,
        rho: 0,
        iv: sigma * 100
      }
    };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const nd1 = normalCdf(d1);
  const nd2 = normalCdf(d2);
  const nPrimeD1 = normalPdf(d1);
  const disc = Math.exp(-r * T);

  let price = 0;
  let delta = 0;
  let theta = 0;
  let rho = 0;

  if (isCall) {
    price = S * nd1 - K * disc * nd2;
    delta = nd1;
    theta = -(S * nPrimeD1 * sigma) / (2 * sqrtT) - r * K * disc * nd2;
    rho = K * T * disc * nd2 * 0.01;
  } else {
    const nMinusD1 = normalCdf(-d1);
    const nMinusD2 = normalCdf(-d2);
    price = K * disc * nMinusD2 - S * nMinusD1;
    delta = nd1 - 1; // Negative delta for put
    theta = -(S * nPrimeD1 * sigma) / (2 * sqrtT) + r * K * disc * nMinusD2;
    rho = -K * T * disc * nMinusD2 * 0.01;
  }

  const gamma = nPrimeD1 / (S * sigma * sqrtT);
  const vega = (S * sqrtT * nPrimeD1) * 0.01; // Sensitivity per 1% change in IV
  const dailyTheta = theta / 365; // Daily decay

  return {
    price: Math.max(0.01, price),
    greeks: {
      delta: parseFloat(delta.toFixed(4)),
      gamma: parseFloat(gamma.toFixed(6)),
      theta: parseFloat(dailyTheta.toFixed(2)),
      vega: parseFloat(vega.toFixed(2)),
      rho: parseFloat(rho.toFixed(4)),
      iv: parseFloat((sigma * 100).toFixed(1))
    }
  };
}

/**
 * Generate Complete Institutional Options Chain
 */
export function generateOptionsChain(
  underlyingPrice: number,
  asset: string,
  daysToExpiry: number,
  baseIv: number = 0.52
): OptionChainRow[] {
  const T = Math.max(0.005, daysToExpiry / 365);
  const r = 0.045; // 4.5% risk-free rate

  const step = asset === 'BTC' ? 1000 : asset === 'ETH' ? 50 : 5;
  const atmStrike = Math.round(underlyingPrice / step) * step;
  const strikesCount = 13;
  const half = Math.floor(strikesCount / 2);

  const rows: OptionChainRow[] = [];

  for (let i = -half; i <= half; i++) {
    const strike = atmStrike + (i * step);
    const moneyness = strike / underlyingPrice;

    // Implied Volatility Smile / Skew model
    // OTM puts and calls trade at a premium IV
    const ivSkew = baseIv + 0.15 * Math.pow(Math.log(moneyness), 2) - 0.05 * Math.log(moneyness);
    const safeIv = Math.max(0.25, Math.min(1.8, ivSkew));

    const callCalc = calculateBlackScholes(underlyingPrice, strike, T, r, safeIv, true);
    const putCalc = calculateBlackScholes(underlyingPrice, strike, T, r, safeIv, false);

    const distancePercent = parseFloat((((strike - underlyingPrice) / underlyingPrice) * 100).toFixed(2));
    const isAtm = Math.abs(strike - underlyingPrice) < step * 0.5;

    // Realistic Bid/Ask spreads (0.8% - 1.5% spread)
    const callSpread = Math.max(2, callCalc.price * 0.015);
    const putSpread = Math.max(2, putCalc.price * 0.015);

    const callBid = Math.max(0.01, parseFloat((callCalc.price - callSpread / 2).toFixed(2)));
    const callAsk = parseFloat((callCalc.price + callSpread / 2).toFixed(2));
    const putBid = Math.max(0.01, parseFloat((putCalc.price - putSpread / 2).toFixed(2)));
    const putAsk = parseFloat((putCalc.price + putSpread / 2).toFixed(2));

    const pseudoVol = Math.floor(50 + Math.random() * 450 * Math.exp(-Math.abs(i) * 0.3));
    const pseudoOi = pseudoVol * Math.floor(5 + Math.random() * 8);

    rows.push({
      strike,
      distancePercent,
      isAtm,
      call: {
        bid: callBid,
        ask: callAsk,
        last: parseFloat(callCalc.price.toFixed(2)),
        volume: pseudoVol,
        openInterest: pseudoOi,
        iv: callCalc.greeks.iv,
        greeks: callCalc.greeks
      },
      put: {
        bid: putBid,
        ask: putAsk,
        last: parseFloat(putCalc.price.toFixed(2)),
        volume: Math.floor(pseudoVol * 0.9),
        openInterest: Math.floor(pseudoOi * 1.1),
        iv: putCalc.greeks.iv,
        greeks: putCalc.greeks
      }
    });
  }

  return rows;
}

/**
 * Generate Multi-Leg Strategy Payoff Models & Curves
 */
export function generateStrategyPayoff(
  type: OptionStrategyType,
  underlyingPrice: number,
  asset: string,
  chain: OptionChainRow[]
): OptionStrategyConfig {
  const step = asset === 'BTC' ? 1000 : asset === 'ETH' ? 50 : 5;
  const safeChain = Array.isArray(chain) && chain.length > 0 ? chain : [];
  const defaultRow = {
    strike: underlyingPrice,
    isAtm: true,
    call: { bid: underlyingPrice * 0.038, ask: underlyingPrice * 0.04, last: underlyingPrice * 0.039, volume: 100, oi: 500, iv: 52, delta: 0.5, gamma: 0.0001, theta: -15, vega: 25, rho: 5 },
    put: { bid: underlyingPrice * 0.038, ask: underlyingPrice * 0.04, last: underlyingPrice * 0.039, volume: 100, oi: 500, iv: 52, delta: -0.5, gamma: 0.0001, theta: -15, vega: 25, rho: -5 }
  };
  const atmRow = safeChain.find((r) => r.isAtm) || (safeChain.length > 0 ? safeChain[Math.floor(safeChain.length / 2)] : null) || defaultRow;
  const otmCallRow = safeChain.find((r) => r.strike >= underlyingPrice + step) || atmRow;
  const otmPutRow = safeChain.find((r) => r.strike <= underlyingPrice - step) || atmRow;

  // Evaluation range: -25% to +25% of underlying price
  const minPrice = underlyingPrice * 0.75;
  const maxPrice = underlyingPrice * 1.25;
  const sampleSteps = 60;
  const deltaPrice = (maxPrice - minPrice) / sampleSteps;

  switch (type) {
    case 'LONG_CALL': {
      const strike = otmCallRow.strike;
      const premium = otmCallRow.call.ask;
      const breakeven = strike + premium;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const pnl = Math.max(0, p - strike) - premium;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Long Call (Bullish Outright)',
        description: 'Unlimited upside with capped downside risk. Profitable when the asset rallies sharply past strike + premium.',
        sentiment: 'BULLISH',
        maxProfit: 'Unlimited',
        maxLoss: `-$${premium.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        breakevens: [Math.round(breakeven)],
        riskReward: 'Asymmetric (1:∞)',
        netDebitCredit: premium,
        payoffPoints: points
      };
    }

    case 'LONG_PUT': {
      const strike = otmPutRow.strike;
      const premium = otmPutRow.put.ask;
      const breakeven = strike - premium;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const pnl = Math.max(0, strike - p) - premium;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Long Put (Bearish Hedge)',
        description: 'Downside protection and capital hedge. Profitable when the underlying drops below strike - premium.',
        sentiment: 'BEARISH',
        maxProfit: `$${Math.round(strike - premium).toLocaleString()}`,
        maxLoss: `-$${premium.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        breakevens: [Math.round(breakeven)],
        riskReward: 'High Leverage Downside',
        netDebitCredit: premium,
        payoffPoints: points
      };
    }

    case 'BULL_CALL_SPREAD': {
      const buyStrike = atmRow.strike;
      const sellStrike = otmCallRow.strike;
      const buyCost = atmRow.call.ask;
      const sellCredit = otmCallRow.call.bid;
      const netDebit = Math.max(10, buyCost - sellCredit);
      const width = sellStrike - buyStrike;
      const maxProfit = Math.max(0, width - netDebit);
      const breakeven = buyStrike + netDebit;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const longPnl = Math.max(0, p - buyStrike);
        const shortPnl = -Math.max(0, p - sellStrike);
        const pnl = longPnl + shortPnl - netDebit;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Bull Call Spread (Debit Vertical)',
        description: 'Moderately bullish vertical debit spread. Reduces cost of call purchase by capping upside profit at sold strike.',
        sentiment: 'BULLISH',
        maxProfit: `+$${Math.round(maxProfit).toLocaleString()}`,
        maxLoss: `-$${Math.round(netDebit).toLocaleString()}`,
        breakevens: [Math.round(breakeven)],
        riskReward: `1:${(maxProfit / (netDebit || 1)).toFixed(2)}`,
        netDebitCredit: netDebit,
        payoffPoints: points
      };
    }

    case 'BEAR_PUT_SPREAD': {
      const buyStrike = atmRow.strike;
      const sellStrike = otmPutRow.strike;
      const buyCost = atmRow.put.ask;
      const sellCredit = otmPutRow.put.bid;
      const netDebit = Math.max(10, buyCost - sellCredit);
      const width = buyStrike - sellStrike;
      const maxProfit = Math.max(0, width - netDebit);
      const breakeven = buyStrike - netDebit;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const longPnl = Math.max(0, buyStrike - p);
        const shortPnl = -Math.max(0, sellStrike - p);
        const pnl = longPnl + shortPnl - netDebit;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Bear Put Spread (Hedge Vertical)',
        description: 'Cost-effective downside hedge. Buys higher strike put while selling lower strike put to fund the position.',
        sentiment: 'BEARISH',
        maxProfit: `+$${Math.round(maxProfit).toLocaleString()}`,
        maxLoss: `-$${Math.round(netDebit).toLocaleString()}`,
        breakevens: [Math.round(breakeven)],
        riskReward: `1:${(maxProfit / (netDebit || 1)).toFixed(2)}`,
        netDebitCredit: netDebit,
        payoffPoints: points
      };
    }

    case 'STRADDLE': {
      const strike = atmRow.strike;
      const callCost = atmRow.call.ask;
      const putCost = atmRow.put.ask;
      const totalCost = callCost + putCost;
      const lowerBe = strike - totalCost;
      const upperBe = strike + totalCost;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const pnl = Math.max(0, p - strike) + Math.max(0, strike - p) - totalCost;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Long Straddle (Pure Volatility Breakout)',
        description: 'Direction-neutral volatility strategy. Profitable if market explodes violently in either direction beyond premium cost.',
        sentiment: 'HIGH_VOLATILITY',
        maxProfit: 'Unlimited',
        maxLoss: `-$${Math.round(totalCost).toLocaleString()}`,
        breakevens: [Math.round(lowerBe), Math.round(upperBe)],
        riskReward: 'Volatility Expansion Play',
        netDebitCredit: totalCost,
        payoffPoints: points
      };
    }

    case 'STRANGLE': {
      const putStrike = otmPutRow.strike;
      const callStrike = otmCallRow.strike;
      const callCost = otmCallRow.call.ask;
      const putCost = otmPutRow.put.ask;
      const totalCost = callCost + putCost;
      const lowerBe = putStrike - totalCost;
      const upperBe = callStrike + totalCost;
      const points = [];

      for (let i = 0; i <= sampleSteps; i++) {
        const p = minPrice + i * deltaPrice;
        const callPnl = Math.max(0, p - callStrike);
        const putPnl = Math.max(0, putStrike - p);
        const pnl = callPnl + putPnl - totalCost;
        points.push({ price: Math.round(p), pnl: Math.round(pnl) });
      }

      return {
        type,
        name: 'Long Strangle (OTM Volatility Explosion)',
        description: 'Lower initial cost than straddle. Requires a larger macro breakout to reach profitability across out-of-the-money strikes.',
        sentiment: 'HIGH_VOLATILITY',
        maxProfit: 'Unlimited',
        maxLoss: `-$${Math.round(totalCost).toLocaleString()}`,
        breakevens: [Math.round(lowerBe), Math.round(upperBe)],
        riskReward: 'High Volatility Delta',
        netDebitCredit: totalCost,
        payoffPoints: points
      };
    }

    default:
      return generateStrategyPayoff('LONG_CALL', underlyingPrice, asset, chain);
  }
}
