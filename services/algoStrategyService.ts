import { 
  CandleData, 
  AlgoStrategyType, 
  BacktestParams, 
  BacktestResult, 
  BacktestTrade, 
  EquityCurvePoint, 
  ActiveAlgoBot, 
  GridBotConfig,
  DcaBotConfig,
  IndicatorBotConfig
} from '../types';

/**
 * Calculates discrete price levels for Arithmetic or Geometric Grids
 */
export function calculateGridLevels(
  lowerPrice: number, 
  upperPrice: number, 
  gridCount: number, 
  mode: 'ARITHMETIC' | 'GEOMETRIC' = 'ARITHMETIC'
): number[] {
  if (lowerPrice >= upperPrice || gridCount < 2) return [];
  const levels: number[] = [];

  if (mode === 'ARITHMETIC') {
    const step = (upperPrice - lowerPrice) / (gridCount - 1);
    for (let i = 0; i < gridCount; i++) {
      levels.push(parseFloat((lowerPrice + step * i).toFixed(4)));
    }
  } else {
    // Geometric: ratio = (upper / lower) ^ (1 / (gridCount - 1))
    const ratio = Math.pow(upperPrice / lowerPrice, 1 / (gridCount - 1));
    for (let i = 0; i < gridCount; i++) {
      levels.push(parseFloat((lowerPrice * Math.pow(ratio, i)).toFixed(4)));
    }
  }

  return levels;
}

/**
 * Technical Indicator Calculation Helpers for Backtesting
 */
function calculateEMA(prices: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const emaArray: number[] = new Array(prices.length);
  if (prices.length === 0) return emaArray;

  let sum = 0;
  for (let i = 0; i < Math.min(period, prices.length); i++) {
    sum += prices[i];
  }
  emaArray[period - 1] = sum / period;

  for (let i = period; i < prices.length; i++) {
    emaArray[i] = prices[i] * k + emaArray[i - 1] * (1 - k);
  }
  return emaArray;
}

function calculateRSI(closes: number[], period: number = 14): number[] {
  const rsi: number[] = new Array(closes.length).fill(50);
  if (closes.length <= period) return rsi;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      rsi[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      rsi[i] = 100 - (100 / (1 + rs));
    }
  }
  return rsi;
}

function calculateBollingerBands(closes: number[], period: number = 20, multiplier: number = 2.0) {
  const upper: number[] = new Array(closes.length);
  const lower: number[] = new Array(closes.length);
  const middle: number[] = new Array(closes.length);

  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    middle[i] = mean;
    upper[i] = mean + multiplier * stdDev;
    lower[i] = mean - multiplier * stdDev;
  }

  return { upper, lower, middle };
}

/**
 * Core Deterministic Backtesting Engine
 */
export function simulateBacktest(candles: CandleData[], params: BacktestParams): BacktestResult {
  const initialCapital = params.initialCapital || 10000;
  if (!candles || candles.length < 10) {
    return createEmptyBacktestResult(params, initialCapital);
  }

  const feeRate = 0.0004; // 0.04% maker/taker fee
  const closes = candles.map(c => c.close);
  const firstPrice = candles[0].close;
  const lastPrice = candles[candles.length - 1].close;
  const benchmarkReturnPercent = ((lastPrice - firstPrice) / firstPrice) * 100;

  const trades: BacktestTrade[] = [];
  const equityCurve: EquityCurvePoint[] = [];

  let capital = initialCapital;
  let peakEquity = initialCapital;
  let maxDrawdownPercent = 0;
  let positionSize = 0;
  let avgEntryPrice = 0;

  if (params.strategyType === 'GRID') {
    const cfg = params.gridConfig || {
      lowerPrice: Math.min(...closes) * 0.95,
      upperPrice: Math.max(...closes) * 1.05,
      gridCount: 15,
      gridMode: 'ARITHMETIC' as const,
      investment: initialCapital,
      leverage: 1
    };

    const levels = calculateGridLevels(cfg.lowerPrice, cfg.upperPrice, cfg.gridCount, cfg.gridMode);
    const capitalPerGrid = (cfg.investment * cfg.leverage) / (levels.length - 1);
    
    // Grid status: 0 = neutral, 1 = bought, awaiting sell
    const gridHoldings: { [priceLevel: number]: { bought: boolean; amount: number; entryPrice: number } } = {};
    levels.forEach(lvl => {
      gridHoldings[lvl] = { bought: false, amount: 0, entryPrice: 0 };
    });

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const low = c.low;
      const high = c.high;

      // Check buy triggers (price penetrated below level)
      for (let g = 0; g < levels.length - 1; g++) {
        const lvl = levels[g];
        if (low <= lvl && !gridHoldings[lvl].bought && capital >= capitalPerGrid) {
          const amount = capitalPerGrid / lvl;
          const fee = capitalPerGrid * feeRate;
          capital -= (capitalPerGrid + fee);
          gridHoldings[lvl] = { bought: true, amount, entryPrice: lvl };

          trades.push({
            id: `bt_${trades.length + 1}`,
            timestamp: c.time,
            side: 'BUY',
            price: lvl,
            amount: parseFloat(amount.toFixed(4)),
            notional: capitalPerGrid,
            fee,
            cumulativePnl: capital - initialCapital,
            reason: `Grid Buy Level $${lvl.toFixed(2)}`
          });
        }
      }

      // Check sell triggers (price penetrated above level + 1)
      for (let g = 0; g < levels.length - 1; g++) {
        const lvl = levels[g];
        const targetSellLvl = levels[g + 1];
        if (high >= targetSellLvl && gridHoldings[lvl].bought) {
          const item = gridHoldings[lvl];
          const grossProceeds = item.amount * targetSellLvl;
          const fee = grossProceeds * feeRate;
          const pnl = grossProceeds - (item.amount * item.entryPrice) - fee;
          const pnlPercent = ((targetSellLvl - item.entryPrice) / item.entryPrice) * 100;

          capital += (grossProceeds - fee);
          gridHoldings[lvl] = { bought: false, amount: 0, entryPrice: 0 };

          trades.push({
            id: `bt_${trades.length + 1}`,
            timestamp: c.time,
            side: 'SELL',
            price: targetSellLvl,
            amount: parseFloat(item.amount.toFixed(4)),
            notional: grossProceeds,
            fee,
            pnl,
            pnlPercent,
            cumulativePnl: capital - initialCapital,
            reason: `Grid Match Profit: $${lvl.toFixed(2)} -> $${targetSellLvl.toFixed(2)}`
          });
        }
      }

      // Calculate current valuation
      let openPositionValuation = 0;
      Object.keys(gridHoldings).forEach(k => {
        const item = gridHoldings[parseFloat(k)];
        if (item.bought) {
          openPositionValuation += item.amount * c.close;
        }
      });

      const currentEquity = capital + openPositionValuation;
      if (currentEquity > peakEquity) peakEquity = currentEquity;
      const dd = ((peakEquity - currentEquity) / peakEquity) * 100;
      if (dd > maxDrawdownPercent) maxDrawdownPercent = dd;

      const benchmarkVal = (initialCapital / firstPrice) * c.close;
      equityCurve.push({
        time: c.time,
        equity: parseFloat(currentEquity.toFixed(2)),
        benchmarkEquity: parseFloat(benchmarkVal.toFixed(2)),
        drawdownPercent: parseFloat(dd.toFixed(2))
      });
    }

  } else if (params.strategyType === 'DCA_MARTINGALE') {
    const dca = params.dcaConfig || {
      baseOrderSize: initialCapital * 0.1,
      safetyOrderSize: initialCapital * 0.15,
      maxSafetyOrders: 4,
      priceDeviationStepPercent: 2.5,
      safetyOrderStepMultiplier: 1.2,
      takeProfitPercent: 2.0,
      stopLossPercent: 10.0
    };

    let safetyOrdersPlaced = 0;
    let inTrade = false;
    let nextSafetyPrice = 0;

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];

      if (!inTrade) {
        // Trigger initial base order
        const baseCost = dca.baseOrderSize;
        if (capital >= baseCost) {
          const fee = baseCost * feeRate;
          positionSize = (baseCost - fee) / c.close;
          avgEntryPrice = c.close;
          capital -= baseCost;
          safetyOrdersPlaced = 0;
          inTrade = true;
          nextSafetyPrice = avgEntryPrice * (1 - (dca.priceDeviationStepPercent / 100));

          trades.push({
            id: `bt_${trades.length + 1}`,
            timestamp: c.time,
            side: 'BUY',
            price: c.close,
            amount: parseFloat(positionSize.toFixed(4)),
            notional: baseCost,
            fee,
            cumulativePnl: capital - initialCapital,
            reason: 'DCA Base Entry'
          });
        }
      } else {
        // Check Safety Order
        if (safetyOrdersPlaced < dca.maxSafetyOrders && c.low <= nextSafetyPrice) {
          const soCost = dca.safetyOrderSize * Math.pow(dca.safetyOrderStepMultiplier, safetyOrdersPlaced);
          if (capital >= soCost) {
            const fee = soCost * feeRate;
            const addedQty = (soCost - fee) / nextSafetyPrice;
            const prevCost = positionSize * avgEntryPrice;
            positionSize += addedQty;
            avgEntryPrice = (prevCost + soCost) / positionSize;
            capital -= soCost;
            safetyOrdersPlaced++;
            nextSafetyPrice = avgEntryPrice * (1 - (dca.priceDeviationStepPercent * (safetyOrdersPlaced + 1) / 100));

            trades.push({
              id: `bt_${trades.length + 1}`,
              timestamp: c.time,
              side: 'BUY',
              price: nextSafetyPrice,
              amount: parseFloat(addedQty.toFixed(4)),
              notional: soCost,
              fee,
              cumulativePnl: capital - initialCapital,
              reason: `DCA Safety Order #${safetyOrdersPlaced} (Avg: $${avgEntryPrice.toFixed(2)})`
            });
          }
        }

        // Check Take Profit
        const targetTpPrice = avgEntryPrice * (1 + (dca.takeProfitPercent / 100));
        if (c.high >= targetTpPrice) {
          const proceeds = positionSize * targetTpPrice;
          const fee = proceeds * feeRate;
          const pnl = proceeds - (positionSize * avgEntryPrice) - fee;
          const pnlPercent = ((targetTpPrice - avgEntryPrice) / avgEntryPrice) * 100;

          capital += (proceeds - fee);
          inTrade = false;
          positionSize = 0;

          trades.push({
            id: `bt_${trades.length + 1}`,
            timestamp: c.time,
            side: 'SELL',
            price: targetTpPrice,
            amount: parseFloat(positionSize.toFixed(4)),
            notional: proceeds,
            fee,
            pnl,
            pnlPercent,
            cumulativePnl: capital - initialCapital,
            reason: `DCA Take Profit (+${dca.takeProfitPercent}%)`
          });
        } else if (dca.stopLossPercent && c.low <= avgEntryPrice * (1 - dca.stopLossPercent / 100)) {
          // Stop Loss
          const slPrice = avgEntryPrice * (1 - dca.stopLossPercent / 100);
          const proceeds = positionSize * slPrice;
          const fee = proceeds * feeRate;
          const pnl = proceeds - (positionSize * avgEntryPrice) - fee;
          const pnlPercent = -dca.stopLossPercent;

          capital += (proceeds - fee);
          inTrade = false;
          positionSize = 0;

          trades.push({
            id: `bt_${trades.length + 1}`,
            timestamp: c.time,
            side: 'SELL',
            price: slPrice,
            amount: parseFloat(positionSize.toFixed(4)),
            notional: proceeds,
            fee,
            pnl,
            pnlPercent,
            cumulativePnl: capital - initialCapital,
            reason: `DCA Stop Loss (-${dca.stopLossPercent}%)`
          });
        }
      }

      const currentEquity = capital + (inTrade ? positionSize * c.close : 0);
      if (currentEquity > peakEquity) peakEquity = currentEquity;
      const dd = ((peakEquity - currentEquity) / peakEquity) * 100;
      if (dd > maxDrawdownPercent) maxDrawdownPercent = dd;

      const benchmarkVal = (initialCapital / firstPrice) * c.close;
      equityCurve.push({
        time: c.time,
        equity: parseFloat(currentEquity.toFixed(2)),
        benchmarkEquity: parseFloat(benchmarkVal.toFixed(2)),
        drawdownPercent: parseFloat(dd.toFixed(2))
      });
    }

  } else if (params.strategyType === 'MACD_TREND') {
    const fastEma = calculateEMA(closes, 12);
    const slowEma = calculateEMA(closes, 26);
    const macdLine = fastEma.map((f, idx) => f - slowEma[idx]);
    const signalLine = calculateEMA(macdLine.filter(m => !isNaN(m)), 9);
    
    let inPosition = false;
    let entryPrice = 0;
    const orderCost = initialCapital * 0.9;

    for (let i = 35; i < candles.length; i++) {
      const c = candles[i];
      const prevMacd = macdLine[i - 1];
      const currMacd = macdLine[i];
      const prevSignal = signalLine[i - 1];
      const currSignal = signalLine[i];

      // Bullish Crossover (MACD crosses above Signal)
      if (!inPosition && prevMacd <= prevSignal && currMacd > currSignal && capital >= orderCost) {
        const fee = orderCost * feeRate;
        positionSize = (orderCost - fee) / c.close;
        entryPrice = c.close;
        capital -= orderCost;
        inPosition = true;

        trades.push({
          id: `bt_${trades.length + 1}`,
          timestamp: c.time,
          side: 'BUY',
          price: c.close,
          amount: parseFloat(positionSize.toFixed(4)),
          notional: orderCost,
          fee,
          cumulativePnl: capital - initialCapital,
          reason: 'MACD Bullish Crossover'
        });
      } else if (inPosition && (prevMacd >= prevSignal && currMacd < currSignal)) {
        // Bearish Crossover (Exit)
        const proceeds = positionSize * c.close;
        const fee = proceeds * feeRate;
        const pnl = proceeds - (positionSize * entryPrice) - fee;
        const pnlPercent = ((c.close - entryPrice) / entryPrice) * 100;

        capital += (proceeds - fee);
        inPosition = false;

        trades.push({
          id: `bt_${trades.length + 1}`,
          timestamp: c.time,
          side: 'SELL',
          price: c.close,
          amount: parseFloat(positionSize.toFixed(4)),
          notional: proceeds,
          fee,
          pnl,
          pnlPercent,
          cumulativePnl: capital - initialCapital,
          reason: 'MACD Bearish Cross Exit'
        });
      }

      const currentEquity = capital + (inPosition ? positionSize * c.close : 0);
      if (currentEquity > peakEquity) peakEquity = currentEquity;
      const dd = ((peakEquity - currentEquity) / peakEquity) * 100;
      if (dd > maxDrawdownPercent) maxDrawdownPercent = dd;

      const benchmarkVal = (initialCapital / firstPrice) * c.close;
      equityCurve.push({
        time: c.time,
        equity: parseFloat(currentEquity.toFixed(2)),
        benchmarkEquity: parseFloat(benchmarkVal.toFixed(2)),
        drawdownPercent: parseFloat(dd.toFixed(2))
      });
    }

  } else {
    // BOLLINGER_REVERSION
    const { lower, upper, middle } = calculateBollingerBands(closes, 20, 2.0);
    const rsi = calculateRSI(closes, 14);

    let inPosition = false;
    let entryPrice = 0;
    const orderCost = initialCapital * 0.9;

    for (let i = 25; i < candles.length; i++) {
      const c = candles[i];
      const isOversold = c.low <= lower[i] || rsi[i] < 32;
      const isOverbought = c.high >= upper[i] || rsi[i] > 68;

      if (!inPosition && isOversold && capital >= orderCost) {
        const fee = orderCost * feeRate;
        positionSize = (orderCost - fee) / c.close;
        entryPrice = c.close;
        capital -= orderCost;
        inPosition = true;

        trades.push({
          id: `bt_${trades.length + 1}`,
          timestamp: c.time,
          side: 'BUY',
          price: c.close,
          amount: parseFloat(positionSize.toFixed(4)),
          notional: orderCost,
          fee,
          cumulativePnl: capital - initialCapital,
          reason: `BB Lower Band Bounce (RSI ${rsi[i].toFixed(1)})`
        });
      } else if (inPosition && (isOverbought || c.close >= middle[i] * 1.02)) {
        const proceeds = positionSize * c.close;
        const fee = proceeds * feeRate;
        const pnl = proceeds - (positionSize * entryPrice) - fee;
        const pnlPercent = ((c.close - entryPrice) / entryPrice) * 100;

        capital += (proceeds - fee);
        inPosition = false;

        trades.push({
          id: `bt_${trades.length + 1}`,
          timestamp: c.time,
          side: 'SELL',
          price: c.close,
          amount: parseFloat(positionSize.toFixed(4)),
          notional: proceeds,
          fee,
          pnl,
          pnlPercent,
          cumulativePnl: capital - initialCapital,
          reason: `BB Mean Reversion Target (RSI ${rsi[i].toFixed(1)})`
        });
      }

      const currentEquity = capital + (inPosition ? positionSize * c.close : 0);
      if (currentEquity > peakEquity) peakEquity = currentEquity;
      const dd = ((peakEquity - currentEquity) / peakEquity) * 100;
      if (dd > maxDrawdownPercent) maxDrawdownPercent = dd;

      const benchmarkVal = (initialCapital / firstPrice) * c.close;
      equityCurve.push({
        time: c.time,
        equity: parseFloat(currentEquity.toFixed(2)),
        benchmarkEquity: parseFloat(benchmarkVal.toFixed(2)),
        drawdownPercent: parseFloat(dd.toFixed(2))
      });
    }
  }

  // Calculate Statistical Performance Metrics
  const closedTrades = trades.filter(t => t.side === 'SELL');
  const winningTrades = closedTrades.filter(t => (t.pnl || 0) > 0).length;
  const losingTrades = closedTrades.filter(t => (t.pnl || 0) <= 0).length;
  const totalTrades = closedTrades.length;
  const winRatePercent = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

  const grossProfit = closedTrades.reduce((acc, t) => acc + ((t.pnl || 0) > 0 ? t.pnl! : 0), 0);
  const grossLoss = Math.abs(closedTrades.reduce((acc, t) => acc + ((t.pnl || 0) < 0 ? t.pnl! : 0), 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 1.0;

  const lastEquity = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].equity : capital;
  const totalReturnPercent = ((lastEquity - initialCapital) / initialCapital) * 100;
  const alphaPercent = totalReturnPercent - benchmarkReturnPercent;

  // Calculate daily returns for Sharpe / Sortino
  const returns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].equity;
    const curr = equityCurve[i].equity;
    if (prev > 0) returns.push((curr - prev) / prev);
  }

  const meanReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const variance = returns.length > 0 ? returns.reduce((a, b) => a + Math.pow(b - meanReturn, 2), 0) / returns.length : 0;
  const stdDev = Math.sqrt(variance);
  const annualizedVolatilityPercent = stdDev * Math.sqrt(365 * 24) * 100;

  const negativeReturns = returns.filter(r => r < 0);
  const downsideVariance = negativeReturns.length > 0 ? negativeReturns.reduce((a, b) => a + Math.pow(b, 2), 0) / negativeReturns.length : 0;
  const downsideStdDev = Math.sqrt(downsideVariance);

  const riskFreeRate = 0.04 / (365 * 24); // 4% annual risk free
  const sharpeRatio = stdDev > 0 ? parseFloat(((meanReturn - riskFreeRate) / stdDev * Math.sqrt(365 * 24)).toFixed(2)) : 0;
  const sortinoRatio = downsideStdDev > 0 ? parseFloat(((meanReturn - riskFreeRate) / downsideStdDev * Math.sqrt(365 * 24)).toFixed(2)) : 0;

  const avgTradePnlPercent = totalTrades > 0 ? closedTrades.reduce((a, b) => a + (b.pnlPercent || 0), 0) / totalTrades : 0;

  return {
    params,
    initialCapital,
    finalEquity: parseFloat(lastEquity.toFixed(2)),
    totalReturnPercent: parseFloat(totalReturnPercent.toFixed(2)),
    benchmarkReturnPercent: parseFloat(benchmarkReturnPercent.toFixed(2)),
    alphaPercent: parseFloat(alphaPercent.toFixed(2)),
    winRatePercent: parseFloat(winRatePercent.toFixed(1)),
    totalTrades,
    winningTrades,
    losingTrades,
    profitFactor: parseFloat(profitFactor.toFixed(2)),
    maxDrawdownPercent: parseFloat(maxDrawdownPercent.toFixed(2)),
    sharpeRatio: Math.max(-3, Math.min(10, sharpeRatio)),
    sortinoRatio: Math.max(-3, Math.min(15, sortinoRatio)),
    annualizedVolatilityPercent: parseFloat(annualizedVolatilityPercent.toFixed(1)),
    avgTradePnlPercent: parseFloat(avgTradePnlPercent.toFixed(2)),
    equityCurve,
    trades
  };
}

function createEmptyBacktestResult(params: BacktestParams, initialCapital: number): BacktestResult {
  return {
    params,
    initialCapital,
    finalEquity: initialCapital,
    totalReturnPercent: 0,
    benchmarkReturnPercent: 0,
    alphaPercent: 0,
    winRatePercent: 0,
    totalTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    profitFactor: 0,
    maxDrawdownPercent: 0,
    sharpeRatio: 0,
    sortinoRatio: 0,
    annualizedVolatilityPercent: 0,
    avgTradePnlPercent: 0,
    equityCurve: [],
    trades: []
  };
}

/**
 * Creates a new active bot state for live paper trading simulation
 */
export function createActiveBot(
  name: string,
  strategyType: AlgoStrategyType,
  symbol: string,
  allocatedCapital: number,
  currentPrice: number,
  params: Record<string, any>
): ActiveAlgoBot {
  const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const activeOrders: ActiveAlgoBot['activeOrders'] = [];

  if (strategyType === 'GRID') {
    const gridCount = params.gridCount || 10;
    const lower = params.lowerPrice || currentPrice * 0.92;
    const upper = params.upperPrice || currentPrice * 1.08;
    const levels = calculateGridLevels(lower, upper, gridCount, params.gridMode || 'ARITHMETIC');
    const orderCost = allocatedCapital / gridCount;

    levels.forEach((lvl, i) => {
      const side = lvl < currentPrice ? 'BUY' : 'SELL';
      const amount = orderCost / lvl;
      activeOrders.push({
        id: `ord_${botId}_${i}`,
        side,
        price: lvl,
        amount: parseFloat(amount.toFixed(4)),
        filled: 0,
        status: 'OPEN'
      });
    });
  } else if (strategyType === 'DCA_MARTINGALE') {
    const baseAmount = (allocatedCapital * 0.2) / currentPrice;
    activeOrders.push({
      id: `ord_${botId}_base`,
      side: 'BUY',
      price: currentPrice,
      amount: parseFloat(baseAmount.toFixed(4)),
      filled: 0,
      status: 'OPEN'
    });
  }

  return {
    id: botId,
    name,
    strategyType,
    symbol,
    status: 'RUNNING',
    startedAt: Date.now(),
    initialCapital: allocatedCapital,
    allocatedCapital,
    currentCapital: allocatedCapital,
    realizedPnl: 0,
    unrealizedPnl: 0,
    gridProfit: 0,
    totalFills: 0,
    currentPrice,
    params,
    activeOrders,
    logs: [
      {
        timestamp: Date.now(),
        message: `Bot initialized with $${allocatedCapital.toLocaleString()} on ${symbol}`,
        type: 'INFO'
      },
      {
        timestamp: Date.now(),
        message: `Staged ${activeOrders.length} algorithmic limit orders`,
        type: 'INFO'
      }
    ]
  };
}

/**
 * Advances the bot on a live price tick, matching orders & logging fills
 */
export function tickActiveBot(
  bot: ActiveAlgoBot,
  newPrice: number
): { updatedBot: ActiveAlgoBot; fills: Array<{ side: 'BUY' | 'SELL'; price: number; amount: number; pnl?: number }> } {
  if (bot.status !== 'RUNNING') return { updatedBot: bot, fills: [] };

  const fills: Array<{ side: 'BUY' | 'SELL'; price: number; amount: number; pnl?: number }> = [];
  const nextOrders = [...bot.activeOrders];
  const nextLogs = [...bot.logs];
  let realizedPnlDelta = 0;
  let gridProfitDelta = 0;
  let totalFillsDelta = 0;

  for (let i = 0; i < nextOrders.length; i++) {
    const ord = nextOrders[i];
    if (ord.status !== 'OPEN') continue;

    // Buy fill: market dipped below order price
    if (ord.side === 'BUY' && newPrice <= ord.price) {
      ord.status = 'FILLED';
      ord.filled = ord.amount;
      totalFillsDelta++;
      fills.push({ side: 'BUY', price: ord.price, amount: ord.amount });
      nextLogs.unshift({
        timestamp: Date.now(),
        message: `FILLED: Limit BUY ${ord.amount} ${bot.symbol} @ $${ord.price.toFixed(2)}`,
        type: 'FILL'
      });

      // For grid bots: automatically place opposing sell order above
      if (bot.strategyType === 'GRID') {
        const gridStep = (bot.params.upperPrice - bot.params.lowerPrice) / ((bot.params.gridCount || 10) - 1);
        const opposingSellPrice = parseFloat((ord.price + gridStep).toFixed(2));
        nextOrders.push({
          id: `ord_${bot.id}_rep_${Date.now()}`,
          side: 'SELL',
          price: opposingSellPrice,
          amount: ord.amount,
          filled: 0,
          status: 'OPEN'
        });
      }
    } 
    // Sell fill: market rose above order price
    else if (ord.side === 'SELL' && newPrice >= ord.price) {
      ord.status = 'FILLED';
      ord.filled = ord.amount;
      totalFillsDelta++;
      const gridProfit = ord.amount * (ord.price * 0.01); // Simulated spread profit
      realizedPnlDelta += gridProfit;
      gridProfitDelta += gridProfit;
      fills.push({ side: 'SELL', price: ord.price, amount: ord.amount, pnl: gridProfit });
      nextLogs.unshift({
        timestamp: Date.now(),
        message: `FILLED: Limit SELL ${ord.amount} ${bot.symbol} @ $${ord.price.toFixed(2)} (Profit: +$${gridProfit.toFixed(2)})`,
        type: 'FILL'
      });

      // For grid bots: automatically place opposing buy order below
      if (bot.strategyType === 'GRID') {
        const gridStep = (bot.params.upperPrice - bot.params.lowerPrice) / ((bot.params.gridCount || 10) - 1);
        const opposingBuyPrice = parseFloat((ord.price - gridStep).toFixed(2));
        nextOrders.push({
          id: `ord_${bot.id}_rep_${Date.now()}`,
          side: 'BUY',
          price: opposingBuyPrice,
          amount: ord.amount,
          filled: 0,
          status: 'OPEN'
        });
      }
    }
  }

  // Calculate current unrealized PnL based on price distance from start
  const priceChangeRatio = (newPrice - bot.currentPrice) / bot.currentPrice;
  const unrealizedPnl = bot.allocatedCapital * 0.4 * priceChangeRatio;

  const updatedBot: ActiveAlgoBot = {
    ...bot,
    currentPrice: newPrice,
    realizedPnl: bot.realizedPnl + realizedPnlDelta,
    gridProfit: bot.gridProfit + gridProfitDelta,
    unrealizedPnl,
    currentCapital: bot.allocatedCapital + bot.realizedPnl + realizedPnlDelta + unrealizedPnl,
    totalFills: bot.totalFills + totalFillsDelta,
    activeOrders: nextOrders.filter(o => o.status === 'OPEN').slice(0, 30),
    logs: nextLogs.slice(0, 40)
  };

  return { updatedBot, fills };
}
