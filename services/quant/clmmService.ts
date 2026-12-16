import { 
  ClmmPool, 
  ClmmPosition, 
  ClmmTickBucket, 
  ClmmPayoffPoint, 
  ClmmSimulationConfig, 
  ClmmState 
} from '../../types';
import { soundService } from '../system/soundService';

export class ClmmService {
  private state: ClmmState;
  private listeners: Array<(state: ClmmState) => void> = [];

  constructor() {
    this.state = this.getInitialState();
    this.startLivePriceSimulation();
  }

  private getInitialState(): ClmmState {
    const pools: ClmmPool[] = [
      {
        id: 'eth-usdc-005',
        pair: 'ETH/USDC',
        token0: 'ETH',
        token1: 'USDC',
        feeTierBps: 5,
        currentPrice: 3420.50,
        currentTick: 81382,
        tvlUsd: 184500000,
        volume24hUsd: 412000000,
        fee24hUsd: 206000,
        feeApyPct: 40.7,
        impliedVolPct: 56.4,
        tickSpacing: 10
      },
      {
        id: 'btc-usdc-005',
        pair: 'BTC/USDC',
        token0: 'BTC',
        token1: 'USDC',
        feeTierBps: 5,
        currentPrice: 91420.00,
        currentTick: 114234,
        tvlUsd: 312000000,
        volume24hUsd: 685000000,
        fee24hUsd: 342500,
        feeApyPct: 40.1,
        impliedVolPct: 51.2,
        tickSpacing: 10
      },
      {
        id: 'sol-usdc-030',
        pair: 'SOL/USDC',
        token0: 'SOL',
        token1: 'USDC',
        feeTierBps: 30,
        currentPrice: 198.80,
        currentTick: 52928,
        tvlUsd: 68400000,
        volume24hUsd: 215000000,
        fee24hUsd: 645000,
        feeApyPct: 98.6,
        impliedVolPct: 78.5,
        tickSpacing: 60
      },
      {
        id: 'arb-eth-030',
        pair: 'ARB/ETH',
        token0: 'ARB',
        token1: 'ETH',
        feeTierBps: 30,
        currentPrice: 0.000312,
        currentTick: -80730,
        tvlUsd: 24500000,
        volume24hUsd: 14200000,
        fee24hUsd: 42600,
        feeApyPct: 63.5,
        impliedVolPct: 82.0,
        tickSpacing: 60
      },
      {
        id: 'uni-eth-030',
        pair: 'UNI/ETH',
        token0: 'UNI',
        token1: 'ETH',
        feeTierBps: 30,
        currentPrice: 0.00345,
        currentTick: -56695,
        tvlUsd: 38200000,
        volume24hUsd: 19800000,
        fee24hUsd: 59400,
        feeApyPct: 56.7,
        impliedVolPct: 69.4,
        tickSpacing: 60
      }
    ];

    const positions: ClmmPosition[] = [
      {
        id: 'pos-eth-concentrated-1',
        poolId: 'eth-usdc-005',
        pair: 'ETH/USDC',
        lowerPrice: 3200.00,
        upperPrice: 3650.00,
        lowerTick: 80715,
        upperTick: 82031,
        capitalInvestedUsd: 250000,
        token0Amount: 36.42, // ETH
        token1Amount: 125400, // USDC
        liquidityL: 1425890,
        inRange: true,
        capitalMultiplier: 7.82,
        uncollectedFeesUsd: 4280.50,
        totalCollectedFeesUsd: 18450.00,
        impermanentLossUsd: -1420.30,
        impermanentLossPct: -0.57,
        netPnlUsd: 21310.20,
        netAprPct: 34.2,
        isDeltaHedged: true,
        hedgeShortAmount: 36.42,
        hedgePnlUsd: 3150.00,
        netDeltaExposure: 0.05,
        createdAt: Date.now() - 14 * 86400000
      },
      {
        id: 'pos-btc-tight-range-2',
        poolId: 'btc-usdc-005',
        pair: 'BTC/USDC',
        lowerPrice: 88000.00,
        upperPrice: 95000.00,
        lowerTick: 113854,
        upperTick: 114618,
        capitalInvestedUsd: 500000,
        token0Amount: 2.73, // BTC
        token1Amount: 250400, // USDC
        liquidityL: 894520,
        inRange: true,
        capitalMultiplier: 13.4,
        uncollectedFeesUsd: 9840.20,
        totalCollectedFeesUsd: 32100.00,
        impermanentLossUsd: -2940.10,
        impermanentLossPct: -0.59,
        netPnlUsd: 39000.10,
        netAprPct: 41.6,
        isDeltaHedged: true,
        hedgeShortAmount: 2.73,
        hedgePnlUsd: 4280.00,
        netDeltaExposure: 0.01,
        createdAt: Date.now() - 21 * 86400000
      },
      {
        id: 'pos-sol-high-yield-3',
        poolId: 'sol-usdc-030',
        pair: 'SOL/USDC',
        lowerPrice: 175.00,
        upperPrice: 230.00,
        lowerTick: 51652,
        upperTick: 54385,
        capitalInvestedUsd: 100000,
        token0Amount: 251.5,
        token1Amount: 50000,
        liquidityL: 420800,
        inRange: true,
        capitalMultiplier: 5.6,
        uncollectedFeesUsd: 3120.40,
        totalCollectedFeesUsd: 9400.00,
        impermanentLossUsd: -950.20,
        impermanentLossPct: -0.95,
        netPnlUsd: 11570.20,
        netAprPct: 62.4,
        isDeltaHedged: false,
        hedgeShortAmount: 0,
        hedgePnlUsd: 0,
        netDeltaExposure: 251.5,
        createdAt: Date.now() - 7 * 86400000
      }
    ];

    const totalTvlLockedUsd = positions.reduce((acc, p) => acc + p.capitalInvestedUsd, 0);
    const totalFeesHarvestedUsd = positions.reduce((acc, p) => acc + p.totalCollectedFeesUsd + p.uncollectedFeesUsd, 0);
    const totalHedgePnlUsd = positions.reduce((acc, p) => acc + p.hedgePnlUsd, 0);
    const blendedNetApyPct = 42.8;
    const netDeltaExposureUsd = positions.reduce((acc, p) => {
      const pool = pools.find(pl => pl.id === p.poolId);
      const px = pool ? pool.currentPrice : 1;
      return acc + (p.netDeltaExposure * px);
    }, 0);

    return {
      pools,
      positions,
      selectedPoolId: 'eth-usdc-005',
      totalTvlLockedUsd,
      totalFeesHarvestedUsd,
      blendedNetApyPct,
      totalHedgePnlUsd,
      netDeltaExposureUsd
    };
  }

  // --- Math Formulas ---

  /**
   * Price to Tick: tick = floor(ln(price) / ln(1.0001))
   */
  public priceToTick(price: number): number {
    return Math.floor(Math.log(price) / Math.log(1.0001));
  }

  /**
   * Tick to Price: price = 1.0001^tick
   */
  public tickToPrice(tick: number): number {
    return Math.pow(1.0001, tick);
  }

  /**
   * Capital efficiency multiplier of concentrated range [Pa, Pb] relative to [0, infinity]
   * Multiplier = 1 / (1 - sqrt(Pa / Pb))
   */
  public computeCapitalMultiplier(pa: number, pb: number): number {
    if (pa <= 0 || pb <= pa) return 1;
    const ratio = Math.sqrt(pa / pb);
    if (ratio >= 0.999) return 100;
    return Math.max(1, 1 / (1 - ratio));
  }

  /**
   * Token amounts from deposit D at current price P within [Pa, Pb]
   */
  public computeTokenAmounts(
    currentPrice: number, 
    pa: number, 
    pb: number, 
    depositUsd: number
  ): { xAmount: number; yAmount: number; liquidityL: number } {
    const sqrtP = Math.sqrt(currentPrice);
    const sqrtPa = Math.sqrt(pa);
    const sqrtPb = Math.sqrt(pb);

    let liquidityL = 0;
    let xAmount = 0;
    let yAmount = 0;

    if (currentPrice <= pa) {
      // 100% token0 (x)
      liquidityL = (depositUsd / currentPrice) * (sqrtPa * sqrtPb) / (sqrtPb - sqrtPa);
      xAmount = depositUsd / currentPrice;
      yAmount = 0;
    } else if (currentPrice >= pb) {
      // 100% token1 (y)
      liquidityL = depositUsd / (sqrtPb - sqrtPa);
      xAmount = 0;
      yAmount = depositUsd;
    } else {
      // In range: both tokens
      const denom = (sqrtPb - sqrtP) / (sqrtP * sqrtPb) * currentPrice + (sqrtP - sqrtPa);
      liquidityL = denom > 0 ? depositUsd / denom : 1;
      xAmount = liquidityL * (sqrtPb - sqrtP) / (sqrtP * sqrtPb);
      yAmount = liquidityL * (sqrtP - sqrtPa);
    }

    return { xAmount, yAmount, liquidityL };
  }

  /**
   * Instantaneous token0 delta of the LP position
   * Delta_LP = dV / dP = L * (1/sqrt(P) - 1/sqrt(Pb))
   */
  public computeInstantaneousDelta(currentPrice: number, pb: number, liquidityL: number): number {
    if (currentPrice >= pb) return 0;
    const sqrtP = Math.sqrt(currentPrice);
    const sqrtPb = Math.sqrt(pb);
    return Math.max(0, liquidityL * (1 / sqrtP - 1 / sqrtPb));
  }

  /**
   * Generate 2D Payoff Curve & Comparison for Simulation
   */
  public generatePayoffCurve(config: ClmmSimulationConfig): ClmmPayoffPoint[] {
    const { 
      currentPrice, 
      lowerPrice, 
      upperPrice, 
      depositUsd, 
      horizonDays, 
      feeTierBps, 
      dailyPoolVolumeUsd, 
      poolTvlUsd, 
      enableDeltaHedge, 
      fundingRateAprPct 
    } = config;

    const { xAmount: x0, yAmount: y0, liquidityL } = this.computeTokenAmounts(
      currentPrice, 
      lowerPrice, 
      upperPrice, 
      depositUsd
    );

    const capitalMultiplier = this.computeCapitalMultiplier(lowerPrice, upperPrice);
    const sqrtPa = Math.sqrt(lowerPrice);
    const sqrtPb = Math.sqrt(upperPrice);

    // Initial Delta for hedging
    const hedgeShortQty = enableDeltaHedge ? this.computeInstantaneousDelta(currentPrice, upperPrice, liquidityL) : 0;
    const initialHedgeNotional = hedgeShortQty * currentPrice;

    // Daily pool fee yield
    const poolFeePerDay = dailyPoolVolumeUsd * (feeTierBps / 10000);
    const lpShare = Math.min(1, (depositUsd * capitalMultiplier) / (poolTvlUsd + depositUsd * capitalMultiplier));
    const totalFeeEarnedUsd = poolFeePerDay * lpShare * horizonDays;

    // Daily funding income on short perp hedge
    const fundingIncomeUsd = enableDeltaHedge ? (initialHedgeNotional * (fundingRateAprPct / 100) * (horizonDays / 365)) : 0;

    const points: ClmmPayoffPoint[] = [];
    const minP = lowerPrice * 0.70;
    const maxP = upperPrice * 1.30;
    const steps = 60;
    const stepSize = (maxP - minP) / steps;

    for (let i = 0; i <= steps; i++) {
      const p = minP + i * stepSize;
      const sqrtP = Math.sqrt(p);

      // 1. HODL Value
      const hodlValueUsd = x0 * p + y0;

      // 2. LP Value (Uniswap v3 formula)
      let lpValueUsd = 0;
      if (p <= lowerPrice) {
        lpValueUsd = liquidityL * (sqrtPb - sqrtPa) / (sqrtPa * sqrtPb) * p;
      } else if (p >= upperPrice) {
        lpValueUsd = liquidityL * (sqrtPb - sqrtPa);
      } else {
        const xNow = liquidityL * (sqrtPb - sqrtP) / (sqrtP * sqrtPb);
        const yNow = liquidityL * (sqrtP - sqrtPa);
        lpValueUsd = xNow * p + yNow;
      }

      // 3. Impermanent Loss
      const impermanentLossUsd = lpValueUsd - hodlValueUsd;
      const impermanentLossPct = hodlValueUsd > 0 ? (impermanentLossUsd / hodlValueUsd) * 100 : 0;

      // 4. Short Perp Hedge PnL: ShortQty * (P0 - P) + FundingIncome
      const perpPnL = enableDeltaHedge ? (hedgeShortQty * (currentPrice - p) + fundingIncomeUsd) : 0;

      // 5. Total Net Hedged Value: LP Value + Accrued Fees + Perp Hedge PnL
      const netHedgedValueUsd = lpValueUsd + totalFeeEarnedUsd + perpPnL;

      const delta = p < upperPrice ? this.computeInstantaneousDelta(p, upperPrice, liquidityL) : 0;

      points.push({
        price: Number(p.toFixed(2)),
        priceRatio: Number((p / currentPrice).toFixed(4)),
        lpValueUsd: Number(lpValueUsd.toFixed(2)),
        hodlValueUsd: Number(hodlValueUsd.toFixed(2)),
        feeEarnedUsd: Number(totalFeeEarnedUsd.toFixed(2)),
        impermanentLossUsd: Number(impermanentLossUsd.toFixed(2)),
        impermanentLossPct: Number(impermanentLossPct.toFixed(2)),
        netHedgedValueUsd: Number(netHedgedValueUsd.toFixed(2)),
        delta: Number(delta.toFixed(4))
      });
    }

    return points;
  }

  /**
   * Generate Discrete Tick Buckets for Visualizer
   */
  public generateTickBuckets(pool: ClmmPool, lowerPrice: number, upperPrice: number): ClmmTickBucket[] {
    const buckets: ClmmTickBucket[] = [];
    const centerPrice = pool.currentPrice;
    const numBuckets = 31;
    const spreadPct = 0.25; // +/- 25%
    const stepPct = (spreadPct * 2) / numBuckets;

    for (let i = 0; i < numBuckets; i++) {
      const pctOffset = -spreadPct + (i * stepPct);
      const bucketPrice = centerPrice * (1 + pctOffset);
      const tick = this.priceToTick(bucketPrice);

      // Bell curve distribution centered around current price + noise
      const distFromCenter = Math.abs(bucketPrice - centerPrice) / centerPrice;
      const gaussian = Math.exp(-Math.pow(distFromCenter / 0.10, 2));
      const depthUsd = (pool.tvlUsd * 0.04) * (gaussian + 0.15) * (1 + (Math.sin(i * 1.5) * 0.1));

      const isCurrent = Math.abs(bucketPrice - centerPrice) < (centerPrice * stepPct * 0.6);
      const inUserRange = bucketPrice >= lowerPrice && bucketPrice <= upperPrice;

      buckets.push({
        tick,
        price: Number(bucketPrice.toFixed(2)),
        liquidityDepthUsd: Number(depthUsd.toFixed(0)),
        isCurrent,
        inUserRange
      });
    }

    return buckets;
  }

  // --- Active Position Mutations ---

  public createPosition(
    poolId: string, 
    lowerPrice: number, 
    upperPrice: number, 
    depositUsd: number, 
    enableDeltaHedge: boolean
  ): ClmmPosition {
    const pool = this.state.pools.find(p => p.id === poolId) || this.state.pools[0];
    const { xAmount, yAmount, liquidityL } = this.computeTokenAmounts(
      pool.currentPrice, 
      lowerPrice, 
      upperPrice, 
      depositUsd
    );

    const capitalMultiplier = this.computeCapitalMultiplier(lowerPrice, upperPrice);
    const hedgeShortAmount = enableDeltaHedge ? this.computeInstantaneousDelta(pool.currentPrice, upperPrice, liquidityL) : 0;

    const newPosition: ClmmPosition = {
      id: `pos-${pool.token0.toLowerCase()}-${Date.now().toString(36)}`,
      poolId: pool.id,
      pair: pool.pair,
      lowerPrice,
      upperPrice,
      lowerTick: this.priceToTick(lowerPrice),
      upperTick: this.priceToTick(upperPrice),
      capitalInvestedUsd: depositUsd,
      token0Amount: Number(xAmount.toFixed(4)),
      token1Amount: Number(yAmount.toFixed(2)),
      liquidityL: Math.round(liquidityL),
      inRange: pool.currentPrice >= lowerPrice && pool.currentPrice <= upperPrice,
      capitalMultiplier: Number(capitalMultiplier.toFixed(2)),
      uncollectedFeesUsd: 0,
      totalCollectedFeesUsd: 0,
      impermanentLossUsd: 0,
      impermanentLossPct: 0,
      netPnlUsd: 0,
      netAprPct: pool.feeApyPct * capitalMultiplier * 0.85,
      isDeltaHedged: enableDeltaHedge,
      hedgeShortAmount: Number(hedgeShortAmount.toFixed(4)),
      hedgePnlUsd: 0,
      netDeltaExposure: enableDeltaHedge ? 0.02 : Number(xAmount.toFixed(4)),
      createdAt: Date.now()
    };

    this.state.positions.unshift(newPosition);
    this.recalculateStateTotals();
    soundService.playSuccess();
    this.notify();
    return newPosition;
  }

  public toggleHedge(positionId: string): void {
    const pos = this.state.positions.find(p => p.id === positionId);
    if (!pos) return;

    const pool = this.state.pools.find(p => p.id === pos.poolId);
    if (!pool) return;

    pos.isDeltaHedged = !pos.isDeltaHedged;
    if (pos.isDeltaHedged) {
      pos.hedgeShortAmount = Number(this.computeInstantaneousDelta(pool.currentPrice, pos.upperPrice, pos.liquidityL).toFixed(4));
      pos.netDeltaExposure = 0.02;
    } else {
      pos.hedgeShortAmount = 0;
      pos.netDeltaExposure = pos.token0Amount;
    }

    soundService.playClick();
    this.recalculateStateTotals();
    this.notify();
  }

  public harvestFees(positionId: string): number {
    const pos = this.state.positions.find(p => p.id === positionId);
    if (!pos || pos.uncollectedFeesUsd <= 0) return 0;

    const harvested = pos.uncollectedFeesUsd;
    pos.totalCollectedFeesUsd += harvested;
    pos.uncollectedFeesUsd = 0;
    pos.netPnlUsd += harvested;

    soundService.playOrderFilled();
    this.recalculateStateTotals();
    this.notify();
    return harvested;
  }

  public rebalanceRange(positionId: string, newLower: number, newUpper: number): void {
    const pos = this.state.positions.find(p => p.id === positionId);
    if (!pos) return;

    const pool = this.state.pools.find(p => p.id === pos.poolId);
    if (!pool) return;

    // Harvest existing fees
    pos.totalCollectedFeesUsd += pos.uncollectedFeesUsd;
    pos.uncollectedFeesUsd = 0;

    pos.lowerPrice = newLower;
    pos.upperPrice = newUpper;
    pos.lowerTick = this.priceToTick(newLower);
    pos.upperTick = this.priceToTick(newUpper);
    pos.capitalMultiplier = Number(this.computeCapitalMultiplier(newLower, newUpper).toFixed(2));

    const { xAmount, yAmount, liquidityL } = this.computeTokenAmounts(
      pool.currentPrice, 
      newLower, 
      newUpper, 
      pos.capitalInvestedUsd
    );
    pos.token0Amount = Number(xAmount.toFixed(4));
    pos.token1Amount = Number(yAmount.toFixed(2));
    pos.liquidityL = Math.round(liquidityL);
    pos.inRange = pool.currentPrice >= newLower && pool.currentPrice <= newUpper;

    if (pos.isDeltaHedged) {
      pos.hedgeShortAmount = Number(this.computeInstantaneousDelta(pool.currentPrice, newUpper, liquidityL).toFixed(4));
    }

    soundService.playOrderPlaced();
    this.recalculateStateTotals();
    this.notify();
  }

  public closePosition(positionId: string): void {
    const index = this.state.positions.findIndex(p => p.id === positionId);
    if (index === -1) return;

    this.state.positions.splice(index, 1);
    soundService.playCancel();
    this.recalculateStateTotals();
    this.notify();
  }

  public selectPool(poolId: string): void {
    this.state.selectedPoolId = poolId;
    this.notify();
  }

  private recalculateStateTotals(): void {
    this.state.totalTvlLockedUsd = this.state.positions.reduce((acc, p) => acc + p.capitalInvestedUsd, 0);
    this.state.totalFeesHarvestedUsd = this.state.positions.reduce((acc, p) => acc + p.totalCollectedFeesUsd + p.uncollectedFeesUsd, 0);
    this.state.totalHedgePnlUsd = this.state.positions.reduce((acc, p) => acc + p.hedgePnlUsd, 0);

    const poolMap = new Map(this.state.pools.map(p => [p.id, p]));
    this.state.netDeltaExposureUsd = this.state.positions.reduce((acc, p) => {
      const pool = poolMap.get(p.poolId);
      const px = pool ? pool.currentPrice : 1;
      return acc + (p.netDeltaExposure * px);
    }, 0);

    if (this.state.positions.length > 0) {
      const sumApr = this.state.positions.reduce((acc, p) => acc + p.netAprPct * p.capitalInvestedUsd, 0);
      this.state.blendedNetApyPct = this.state.totalTvlLockedUsd > 0 ? Number((sumApr / this.state.totalTvlLockedUsd).toFixed(1)) : 0;
    }
  }

  // --- Real-time Price Jitter & Tick Update Simulation ---
  private startLivePriceSimulation(): void {
    setInterval(() => {
      if (this.listeners.length === 0) return;
      let changed = false;
      this.state.pools.forEach(pool => {
        const drift = (Math.random() - 0.495) * 0.0018; // Tiny realistic drift
        pool.currentPrice = Number((pool.currentPrice * (1 + drift)).toFixed(2));
        pool.currentTick = this.priceToTick(pool.currentPrice);
        changed = true;
      });

      // Update positions live fees and in-range flags
      this.state.positions.forEach(pos => {
        const pool = this.state.pools.find(p => p.id === pos.poolId);
        if (!pool) return;

        pos.inRange = pool.currentPrice >= pos.lowerPrice && pool.currentPrice <= pos.upperPrice;
        if (pos.inRange) {
          // Accrue micro fees
          const feeSec = (pos.capitalInvestedUsd * (pos.netAprPct / 100)) / (365 * 86400) * 3;
          pos.uncollectedFeesUsd = Number((pos.uncollectedFeesUsd + feeSec).toFixed(2));
          pos.netPnlUsd = Number((pos.totalCollectedFeesUsd + pos.uncollectedFeesUsd + pos.impermanentLossUsd + pos.hedgePnlUsd).toFixed(2));
        }

        // Update hedge PnL if hedged
        if (pos.isDeltaHedged && pos.hedgeShortAmount > 0) {
          const entryPrice = (pos.lowerPrice + pos.upperPrice) / 2;
          pos.hedgePnlUsd = Number((pos.hedgeShortAmount * (entryPrice - pool.currentPrice)).toFixed(2));
        }
      });

      if (changed) {
        this.recalculateStateTotals();
        this.notify();
      }
    }, 3000);
  }

  public getState(): ClmmState {
    return this.state;
  }

  public subscribe(listener: (state: ClmmState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach(l => l(this.state));
  }
}

export const clmmService = new ClmmService();
