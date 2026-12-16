import { CandleData } from '../types';
import { 
  VolumeProfileBin, 
  VolumeProfileData, 
  FootprintBar, 
  FootprintPriceCluster,
  LiquidityWall,
  LiquidityDepthBand,
  DOMPriceLevel
} from '../types';

/**
 * Computes Dynamic Volume Profile (VPVR) across visible candlestick series.
 * Calculates Point of Control (POC), Value Area High (VAH), and Value Area Low (VAL).
 */
export function calculateVolumeProfile(
  candles: CandleData[],
  binCount: number = 36,
  valueAreaPercent: number = 0.70
): VolumeProfileData | null {
  if (!candles || candles.length === 0) return null;

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let totalVolume = 0;

  // Find price boundaries
  for (const c of candles) {
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
    totalVolume += c.volume || 0;
  }

  if (minPrice >= maxPrice || totalVolume === 0) return null;

  const priceRange = maxPrice - minPrice;
  const binStep = priceRange / binCount;

  // Initialize bins
  const bins: VolumeProfileBin[] = [];
  for (let i = 0; i < binCount; i++) {
    const low = minPrice + i * binStep;
    const high = low + binStep;
    const mid = (low + high) / 2;
    bins.push({
      price: mid,
      highPrice: high,
      lowPrice: low,
      buyVolume: 0,
      sellVolume: 0,
      totalVolume: 0,
      isPoc: false,
      isValueArea: false,
    });
  }

  // Distribute candle volumes into bins
  for (const c of candles) {
    const cLow = c.low;
    const cHigh = c.high;
    const cVol = c.volume || 0;
    const cRange = Math.max(cHigh - cLow, Math.max((c.close || c.open || 1) * 1e-8, 1e-10));

    // Estimate buy vs sell volume based on close vs open
    const isBullish = c.close >= c.open;
    const bodyRatio = Math.abs(c.close - c.open) / cRange;
    const buyRatio = isBullish ? 0.5 + 0.35 * bodyRatio : 0.5 - 0.35 * bodyRatio;
    const buyVol = cVol * buyRatio;
    const sellVol = cVol * (1 - buyRatio);

    for (let i = 0; i < binCount; i++) {
      const b = bins[i];
      // Check overlap between candle price range and bin
      const overlapStart = Math.max(cLow, b.lowPrice);
      const overlapEnd = Math.min(cHigh, b.highPrice);
      if (overlapEnd > overlapStart) {
        const overlapRatio = (overlapEnd - overlapStart) / cRange;
        b.buyVolume += buyVol * overlapRatio;
        b.sellVolume += sellVol * overlapRatio;
        b.totalVolume += cVol * overlapRatio;
      }
    }
  }

  // Find POC (Point of Control)
  let maxBinVol = -1;
  let pocIndex = 0;
  for (let i = 0; i < bins.length; i++) {
    if (bins[i].totalVolume > maxBinVol) {
      maxBinVol = bins[i].totalVolume;
      pocIndex = i;
    }
  }

  if (bins[pocIndex]) {
    bins[pocIndex].isPoc = true;
  }

  // Calculate Value Area (70% of total volume starting from POC outward)
  const targetVaVolume = totalVolume * valueAreaPercent;
  let accumulatedVaVolume = bins[pocIndex] ? bins[pocIndex].totalVolume : 0;
  if (bins[pocIndex]) bins[pocIndex].isValueArea = true;

  let upIdx = pocIndex + 1;
  let downIdx = pocIndex - 1;

  while (accumulatedVaVolume < targetVaVolume && (upIdx < bins.length || downIdx >= 0)) {
    const upVol = upIdx < bins.length ? bins[upIdx].totalVolume : -1;
    const downVol = downIdx >= 0 ? bins[downIdx].totalVolume : -1;

    if (upVol >= downVol && upIdx < bins.length) {
      accumulatedVaVolume += bins[upIdx].totalVolume;
      bins[upIdx].isValueArea = true;
      upIdx++;
    } else if (downIdx >= 0) {
      accumulatedVaVolume += bins[downIdx].totalVolume;
      bins[downIdx].isValueArea = true;
      downIdx--;
    } else if (upIdx < bins.length) {
      accumulatedVaVolume += bins[upIdx].totalVolume;
      bins[upIdx].isValueArea = true;
      upIdx++;
    } else {
      break;
    }
  }

  // Identify VAH and VAL
  let valPrice = minPrice;
  let vahPrice = maxPrice;
  const vaBins = bins.filter(b => b.isValueArea);
  if (vaBins.length > 0) {
    valPrice = vaBins[0].lowPrice;
    vahPrice = vaBins[vaBins.length - 1].highPrice;
  }

  return {
    bins,
    pocPrice: bins[pocIndex] ? bins[pocIndex].price : (minPrice + maxPrice) / 2,
    pocVolume: maxBinVol,
    vahPrice,
    valPrice,
    totalVolume,
    valueAreaVolume: accumulatedVaVolume,
  };
}

/**
 * Generates Footprint / Cluster Delta bars from recent candles
 */
export function generateFootprintBars(candles: CandleData[], count: number = 8): FootprintBar[] {
  const recent = (candles || []).slice(-count);
  let runningCvd = 0;

  return recent.map((c, barIdx) => {
    const clusterRows = 6;
    const decimals = c.close < 0.0001 ? 8 : c.close < 0.01 ? 6 : c.close < 1 ? 4 : c.close < 100 ? 3 : 2;
    const step = (c.high - c.low) / clusterRows || Math.max(c.close * 0.0001, 1e-8);
    const clusters: FootprintPriceCluster[] = [];
    let barBuyVol = 0;
    let barSellVol = 0;

    for (let i = 0; i < clusterRows; i++) {
      const p = c.low + (i + 0.5) * step;
      // Synthesize realistic micro-tick volume distribution
      const baseShare = (c.volume || 10) / clusterRows;
      const isUpper = i >= clusterRows / 2;
      const isBull = c.close >= c.open;

      const buyShare = isBull ? (isUpper ? 0.65 : 0.45) : (isUpper ? 0.35 : 0.55);
      const rowVol = baseShare * (0.7 + Math.sin(barIdx + i) * 0.4);
      const askVol = +(rowVol * buyShare).toFixed(3);
      const bidVol = +(rowVol * (1 - buyShare)).toFixed(3);
      const delta = +(askVol - bidVol).toFixed(3);

      barBuyVol += askVol;
      barSellVol += bidVol;

      // 300% imbalance detection
      const isAskImbalance = askVol > 0 && bidVol > 0 && (askVol / bidVol >= 2.8);
      const isBidImbalance = askVol > 0 && bidVol > 0 && (bidVol / askVol >= 2.8);

      clusters.push({
        price: Number(p.toFixed(decimals)),
        bidVol,
        askVol,
        totalVol: +(askVol + bidVol).toFixed(3),
        delta,
        isAskImbalance,
        isBidImbalance,
      });
    }

    const totalDelta = +(barBuyVol - barSellVol).toFixed(3);
    runningCvd += totalDelta;

    // POC is row with highest volume
    let maxRowVol = -1;
    let pocPrice = c.close;
    for (const cl of clusters) {
      if (cl.totalVol > maxRowVol) {
        maxRowVol = cl.totalVol;
        pocPrice = cl.price;
      }
    }

    return {
      time: typeof c.time === 'number' ? c.time : Date.now(),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      totalVolume: +(barBuyVol + barSellVol).toFixed(3),
      totalDelta,
      clusters,
      pocPrice,
      cvd: +runningCvd.toFixed(3),
    };
  });
}

/**
 * Analyzes DOM Ladder depth into Heatmap concentration bands and detects large liquidity walls
 */
export function analyzeLiquidityDepth(
  levels: DOMPriceLevel[],
  midPrice: number
): { walls: LiquidityWall[]; bands: LiquidityDepthBand[] } {
  if (!levels || levels.length === 0 || midPrice <= 0) {
    return { walls: [], bands: [] };
  }

  // Calculate average depth to establish wall threshold (2.2x average)
  const totalNotional = levels.reduce((acc, l) => acc + (l.bidAmount + l.askAmount) * l.price, 0);
  const avgNotionalPerLevel = totalNotional / Math.max(levels.length, 1);
  const wallThreshold = avgNotionalPerLevel * 2.0;

  const walls: LiquidityWall[] = [];

  for (const lvl of levels) {
    const bidNotional = lvl.bidAmount * lvl.price;
    const askNotional = lvl.askAmount * lvl.price;

    if (bidNotional >= wallThreshold && lvl.bidAmount > 0) {
      const distPct = ((lvl.price - midPrice) / midPrice) * 100;
      const intensity = Math.min(bidNotional / (wallThreshold * 2.5), 1.0);
      walls.push({
        id: `wall-bid-${lvl.price}`,
        price: lvl.price,
        side: 'Bid',
        amount: +lvl.bidAmount.toFixed(4),
        notionalUsd: +bidNotional.toFixed(2),
        distancePercent: +distPct.toFixed(2),
        intensity: +intensity.toFixed(2),
      });
    }

    if (askNotional >= wallThreshold && lvl.askAmount > 0) {
      const distPct = ((lvl.price - midPrice) / midPrice) * 100;
      const intensity = Math.min(askNotional / (wallThreshold * 2.5), 1.0);
      walls.push({
        id: `wall-ask-${lvl.price}`,
        price: lvl.price,
        side: 'Ask',
        amount: +lvl.askAmount.toFixed(4),
        notionalUsd: +askNotional.toFixed(2),
        distancePercent: +distPct.toFixed(2),
        intensity: +intensity.toFixed(2),
      });
    }
  }

  // Sort walls by notional size descending
  walls.sort((a, b) => b.notionalUsd - a.notionalUsd);

  // Depth bands: ±0.25%, ±0.5%, ±1.0%, ±2.0%
  const bandRatios = [0.0025, 0.005, 0.01, 0.02];
  const bands: LiquidityDepthBand[] = bandRatios.map((ratio) => {
    const minP = midPrice * (1 - ratio);
    const maxP = midPrice * (1 + ratio);

    let bidNotional = 0;
    let askNotional = 0;

    for (const lvl of levels) {
      if (lvl.price >= minP && lvl.price <= midPrice) {
        bidNotional += lvl.bidAmount * lvl.price;
      }
      if (lvl.price <= maxP && lvl.price >= midPrice) {
        askNotional += lvl.askAmount * lvl.price;
      }
    }

    const netDelta = bidNotional - askNotional;
    const total = bidNotional + askNotional || 1;
    const bidPercentage = Math.round((bidNotional / total) * 100);

    return {
      rangeLabel: `±${(ratio * 100).toFixed(2)}%`,
      bidNotional: +bidNotional.toFixed(0),
      askNotional: +askNotional.toFixed(0),
      netDeltaNotional: +netDelta.toFixed(0),
      bidPercentage,
    };
  });

  return { walls: walls.slice(0, 8), bands };
}
