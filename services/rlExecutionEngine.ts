/**
 * Reinforcement Learning Execution (RLFM) & Order Flow Toxicity (VPIN) Microstructure Arena
 * Phase 46 Institutional Architecture
 * Standards: Easley, Lopez de Prado & O'Hara (VPIN) • Almgren-Chriss (2000) • Deep RL Execution (StockBench)
 */

import {
  VpinBucket,
  ExecutionTrajectoryPoint,
  VenueAllocation,
  ArenaCompeteAgent,
  RlExecutionState,
} from '../types';

export class RlExecutionEngine {
  private static instance: RlExecutionEngine;

  private state: RlExecutionState;
  private vpinBuckets: VpinBucket[] = [];
  private currentTimeStep: number = 0;
  private totalSteps: number = 20;

  private constructor() {
    this.state = this.initInitialState('BTCUSDT', 50.0, 84250.0);
    this.seedVpinHistory();
    this.generateTrajectorySteps();
  }

  public static getInstance(): RlExecutionEngine {
    if (!RlExecutionEngine.instance) {
      RlExecutionEngine.instance = new RlExecutionEngine();
    }
    return RlExecutionEngine.instance;
  }

  private initInitialState(symbol: string, targetQty: number, midPrice: number): RlExecutionState {
    const venues: VenueAllocation[] = [
      {
        venueId: 'BINANCE_LIT',
        name: 'Binance (Lit CEX)',
        type: 'LIT_CEX',
        allocatedAmount: targetQty * 0.35,
        filledAmount: 0,
        averageFillPrice: midPrice,
        expectedSlippageBps: 1.2,
        realizedMarketImpactUsd: 0,
        feeTierBps: 1.0,
      },
      {
        venueId: 'BYBIT_LIT',
        name: 'Bybit (Lit CEX)',
        type: 'LIT_CEX',
        allocatedAmount: targetQty * 0.20,
        filledAmount: 0,
        averageFillPrice: midPrice,
        expectedSlippageBps: 1.4,
        realizedMarketImpactUsd: 0,
        feeTierBps: 1.2,
      },
      {
        venueId: 'COINBASE_LIT',
        name: 'Coinbase Prime (Lit CEX)',
        type: 'LIT_CEX',
        allocatedAmount: targetQty * 0.15,
        filledAmount: 0,
        averageFillPrice: midPrice,
        expectedSlippageBps: 1.1,
        realizedMarketImpactUsd: 0,
        feeTierBps: 1.5,
      },
      {
        venueId: 'NEXUS_DARK_CROSS',
        name: 'Nexus Dark Pool (Midpoint Cross)',
        type: 'DARK_POOL',
        allocatedAmount: targetQty * 0.20,
        filledAmount: 0,
        averageFillPrice: midPrice,
        expectedSlippageBps: 0.0,
        realizedMarketImpactUsd: 0,
        feeTierBps: 0.4,
      },
      {
        venueId: 'UNISWAP_V3_CLMM',
        name: 'Uniswap v3 CLMM (Concentrated)',
        type: 'DEX_CLMM',
        allocatedAmount: targetQty * 0.10,
        filledAmount: 0,
        averageFillPrice: midPrice + 2.5,
        expectedSlippageBps: 2.8,
        realizedMarketImpactUsd: 0,
        feeTierBps: 3.0,
      },
    ];

    const agents: ArenaCompeteAgent[] = [
      {
        id: 'agent_rl_sor',
        name: 'Deep RL Execution Agent',
        archetype: 'DEEP_RL_SOR',
        strategyDescription: 'Adaptive Actor-Critic optimizing Implementation Shortfall against live VPIN flow toxicity.',
        inventory: 0,
        realizedPnlUsd: 0,
        unrealizedPnlUsd: 0,
        sharpeRatio: 2.85,
        fillCount: 0,
        activeOrdersCount: 4,
        status: 'ACTIVE',
      },
      {
        id: 'agent_avellaneda_mm',
        name: 'Avellaneda-Stoikov HFT MM',
        archetype: 'AVELLANEDA_STOIKOV_MM',
        strategyDescription: 'Quotes continuous bid/ask quotes with reservation price adjusted for inventory variance γ.',
        inventory: -1.2,
        realizedPnlUsd: 1420.50,
        unrealizedPnlUsd: -180.20,
        sharpeRatio: 3.40,
        fillCount: 42,
        activeOrdersCount: 8,
        status: 'ACTIVE',
      },
      {
        id: 'agent_predatory_hft',
        name: 'Predatory Order Flow Sniffer',
        archetype: 'PREDATORY_HFT',
        strategyDescription: 'Monitors lit book CVD acceleration to front-run institutional parent slicing.',
        inventory: 0.8,
        realizedPnlUsd: -410.00,
        unrealizedPnlUsd: 120.00,
        sharpeRatio: 1.15,
        fillCount: 19,
        activeOrdersCount: 2,
        status: 'THROTTLED',
      },
      {
        id: 'agent_noise_traders',
        name: 'Poisson Noise Trader Swarm',
        archetype: 'NOISE_TRADER_SWARM',
        strategyDescription: 'Stochastic retail order arrivals providing non-toxic background market liquidity.',
        inventory: 2.4,
        realizedPnlUsd: -850.30,
        unrealizedPnlUsd: -210.00,
        sharpeRatio: 0.45,
        fillCount: 118,
        activeOrdersCount: 14,
        status: 'ACTIVE',
      },
    ];

    return {
      orderId: 'RL_ORD_' + Math.random().toString(36).substring(2, 8).toUpperCase(),
      symbol,
      side: 'Buy',
      totalTargetQuantity: targetQty,
      totalFilledQuantity: 0,
      arrivalMidPrice: midPrice,
      currentMidPrice: midPrice,
      benchmarkVwapPrice: midPrice,
      effectiveExecutionPrice: midPrice,
      implementationShortfallBps: 0.0,
      alphaCaptureBps: 4.8,
      currentVpin: 0.32,
      vpinRegime: 'MODERATE',
      currentRiskAversionLambda: 1.25e-6,
      venues,
      trajectories: [],
      competingAgents: agents,
      simulationSpeed: '1X',
      activeShock: null,
    };
  }

  private seedVpinHistory() {
    this.vpinBuckets = [];
    const now = Date.now();
    const bucketVol = 25.0; // BTC per bucket
    let currentVpin = 0.28;

    for (let i = 29; i >= 0; i--) {
      const time = new Date(now - i * 60 * 1000).toISOString();
      const buyRatio = 0.45 + (Math.sin(i * 0.4) * 0.2) + (Math.random() * 0.1 - 0.05);
      const buyVol = Math.round(bucketVol * buyRatio * 100) / 100;
      const sellVol = Math.round((bucketVol - buyVol) * 100) / 100;
      const absDelta = Math.abs(buyVol - sellVol);
      
      currentVpin = Math.max(0.12, Math.min(0.88, (currentVpin * 0.8) + ((absDelta / bucketVol) * 0.2)));
      
      let regime: VpinBucket['toxicityRegime'] = 'BENIGN';
      if (currentVpin >= 0.70) regime = 'TOXIC_CRITICAL';
      else if (currentVpin >= 0.50) regime = 'ELEVATED';
      else if (currentVpin >= 0.25) regime = 'MODERATE';

      this.vpinBuckets.push({
        bucketIndex: 30 - i,
        timestamp: time,
        buyVolume: buyVol,
        sellVolume: sellVol,
        totalVolume: bucketVol,
        absoluteDelta: Math.round(absDelta * 100) / 100,
        vpinValue: Math.round(currentVpin * 1000) / 1000,
        toxicityRegime: regime,
      });
    }

    this.state.currentVpin = this.vpinBuckets[this.vpinBuckets.length - 1].vpinValue;
    this.state.vpinRegime = this.vpinBuckets[this.vpinBuckets.length - 1].toxicityRegime;
  }

  private generateTrajectorySteps() {
    const totalQ = this.state.totalTargetQuantity;
    const steps = this.totalSteps;
    const trajectories: ExecutionTrajectoryPoint[] = [];

    // Almgren-Chriss parameters: kappa = sqrt(lambda * gamma / eta)
    const kappa = 0.18;

    for (let t = 0; t <= steps; t++) {
      // 1. Naive TWAP: Constant linear fill target
      const twapPct = t / steps;
      const twapTarget = Math.round(totalQ * twapPct * 100) / 100;

      // 2. Almgren-Chriss: Hyperbolic sine decay
      // x(t) = sinh(kappa * (T - t)) / sinh(kappa * T) => filled = totalQ - x(t)
      const sinhTotal = Math.sinh(kappa * steps);
      const remainingAC = sinhTotal > 0 ? (Math.sinh(kappa * (steps - t)) / sinhTotal) * totalQ : 0;
      const acTarget = Math.round((totalQ - remainingAC) * 100) / 100;

      // 3. Deep RL Adaptive Target: Adapts to VPIN volatility waves
      // RL delays when VPIN is high, accelerates when liquidity is benign
      let rlTarget = acTarget;
      if (t > 0 && t < steps) {
        const vpinFactor = 1.0 - (this.state.currentVpin - 0.3) * 0.5;
        rlTarget = Math.round(Math.min(totalQ, Math.max(0, acTarget * vpinFactor + Math.sin(t * 0.5) * 1.5)) * 100) / 100;
      } else if (t === steps) {
        rlTarget = totalQ;
      }

      trajectories.push({
        timeStep: t,
        timeLabel: `T+${t * 3}m`,
        naiveTwapTarget: twapTarget,
        almgrenChrissTarget: acTarget,
        deepRlAdaptiveTarget: rlTarget,
        actualCumulativeFilled: t === 0 ? 0 : Math.round(rlTarget * (0.95 + Math.random() * 0.08) * 100) / 100,
        vpinSnapshot: Math.round((0.25 + (Math.sin(t * 0.6) * 0.15) + (Math.random() * 0.05)) * 100) / 100,
        instantaneousSlippageBps: Math.round((0.8 + (Math.random() * 0.6)) * 10) / 10,
      });
    }

    this.state.trajectories = trajectories;
    this.state.totalFilledQuantity = trajectories[this.currentTimeStep]?.actualCumulativeFilled || 0;
  }

  public getState(): RlExecutionState {
    return this.state;
  }

  public getVpinBuckets(): VpinBucket[] {
    return this.vpinBuckets;
  }

  public stepSimulation(): RlExecutionState {
    if (this.currentTimeStep < this.totalSteps) {
      this.currentTimeStep++;
    } else {
      this.currentTimeStep = 0; // Loop or complete
    }

    const currentTrajectory = this.state.trajectories[this.currentTimeStep];
    if (currentTrajectory) {
      this.state.totalFilledQuantity = Math.min(
        this.state.totalTargetQuantity,
        currentTrajectory.actualCumulativeFilled
      );
      this.state.currentVpin = currentTrajectory.vpinSnapshot;
      
      if (this.state.currentVpin >= 0.70) this.state.vpinRegime = 'TOXIC_CRITICAL';
      else if (this.state.currentVpin >= 0.50) this.state.vpinRegime = 'ELEVATED';
      else if (this.state.currentVpin >= 0.25) this.state.vpinRegime = 'MODERATE';
      else this.state.vpinRegime = 'BENIGN';

      // Update venue fills and market impacts
      const fillRatio = this.state.totalFilledQuantity / this.state.totalTargetQuantity;
      this.state.venues.forEach((v) => {
        v.filledAmount = Math.round(v.allocatedAmount * fillRatio * 100) / 100;
        v.realizedMarketImpactUsd = Math.round(
          v.filledAmount * this.state.arrivalMidPrice * (v.expectedSlippageBps / 10000)
        );
      });

      // Implementation Shortfall: IS = (Average Fill Price - Arrival Price) in bps
      const priceDrift = (Math.random() - 0.48) * 12;
      this.state.currentMidPrice = Math.round((this.state.arrivalMidPrice + priceDrift) * 100) / 100;
      this.state.effectiveExecutionPrice = Math.round(
        (this.state.arrivalMidPrice + (this.state.side === 'Buy' ? 3.4 : -3.4)) * 100
      ) / 100;
      this.state.implementationShortfallBps = Math.round(
        ((this.state.effectiveExecutionPrice - this.state.arrivalMidPrice) / this.state.arrivalMidPrice) * 10000 * 10
      ) / 10;

      // Update Agent Arena PnL
      this.state.competingAgents.forEach((a) => {
        if (a.archetype === 'DEEP_RL_SOR') {
          a.inventory = this.state.totalFilledQuantity;
          a.unrealizedPnlUsd = Math.round(a.inventory * (this.state.currentMidPrice - this.state.effectiveExecutionPrice));
          a.fillCount += 1;
        } else if (a.archetype === 'AVELLANEDA_STOIKOV_MM') {
          a.realizedPnlUsd += Math.round((Math.random() * 45 + 10) * 100) / 100;
          a.inventory += (Math.random() - 0.5) * 0.4;
          a.fillCount += 2;
        } else if (a.archetype === 'PREDATORY_HFT') {
          // If VPIN is high, predatory HFT wins; if RL avoids lit, predatory loses
          if (this.state.currentVpin > 0.55) {
            a.realizedPnlUsd += Math.round((Math.random() * 60) * 100) / 100;
            a.status = 'ACTIVE';
          } else {
            a.realizedPnlUsd -= Math.round((Math.random() * 25) * 100) / 100;
            a.status = 'THROTTLED';
          }
        } else if (a.archetype === 'NOISE_TRADER_SWARM') {
          a.fillCount += 5;
          a.unrealizedPnlUsd -= Math.round((Math.random() * 30) * 100) / 100;
        }
      });
    }

    return this.state;
  }

  public injectMarketShock(shockType: string): RlExecutionState {
    this.state.activeShock = shockType;

    if (shockType === 'INFORMED_BUY_SWEEP') {
      this.state.currentVpin = 0.78;
      this.state.vpinRegime = 'TOXIC_CRITICAL';
      this.state.currentMidPrice += 420;
      this.state.alphaCaptureBps = 14.2;
      // RL shifts venue allocation from Lit to Dark Pool
      this.state.venues.forEach((v) => {
        if (v.venueId === 'NEXUS_DARK_CROSS') v.allocatedAmount = this.state.totalTargetQuantity * 0.65;
        if (v.venueId === 'BINANCE_LIT') v.allocatedAmount = this.state.totalTargetQuantity * 0.15;
      });
    } else if (shockType === 'FLASH_DUMP') {
      this.state.currentVpin = 0.84;
      this.state.vpinRegime = 'TOXIC_CRITICAL';
      this.state.currentMidPrice -= 680;
      this.state.implementationShortfallBps = 8.5;
    } else if (shockType === 'TOXIC_AVALANCHE') {
      this.state.currentVpin = 0.89;
      this.state.vpinRegime = 'TOXIC_CRITICAL';
      // Throttles lit execution to prevent toxic adverse selection
      this.state.competingAgents.find((a) => a.archetype === 'PREDATORY_HFT')!.status = 'ACTIVE';
    } else if (shockType === 'LIQUIDITY_DROUGHT') {
      this.state.venues.forEach((v) => {
        v.expectedSlippageBps *= 3.5;
      });
      this.state.currentVpin = 0.62;
      this.state.vpinRegime = 'ELEVATED';
    }

    // Add a new VPIN bucket recording the shock
    this.vpinBuckets.push({
      bucketIndex: this.vpinBuckets.length + 1,
      timestamp: new Date().toISOString(),
      buyVolume: shockType === 'INFORMED_BUY_SWEEP' ? 45.0 : 4.0,
      sellVolume: shockType === 'FLASH_DUMP' ? 48.0 : 5.0,
      totalVolume: 50.0,
      absoluteDelta: 41.0,
      vpinValue: this.state.currentVpin,
      toxicityRegime: this.state.vpinRegime,
    });

    if (this.vpinBuckets.length > 40) {
      this.vpinBuckets.shift();
    }

    return this.state;
  }

  public resetSimulation(symbol: string = 'BTCUSDT', targetQty: number = 50.0): RlExecutionState {
    this.currentTimeStep = 0;
    this.state = this.initInitialState(symbol, targetQty, symbol === 'BTCUSDT' ? 84250.0 : 2680.0);
    this.seedVpinHistory();
    this.generateTrajectorySteps();
    return this.state;
  }

  public setSimulationSpeed(speed: RlExecutionState['simulationSpeed']): RlExecutionState {
    this.state.simulationSpeed = speed;
    return this.state;
  }
}

export const rlExecutionEngine = RlExecutionEngine.getInstance();
