/**
 * Generative Agentic Backtesting (GenLOB), L3 MBO Queue & Deflated Sharpe Engine
 * Phase 47 Institutional Architecture
 * Standards: Lopez de Prado (Deflated Sharpe Ratio, 2014) • GenLOB Microstructure • CPCV Purging
 */

import {
  DeflatedSharpeMetrics,
  CpcvFoldMetrics,
  L3QueuePositionState,
  SyntheticMacroRegime,
  GenBacktestState,
} from '../types';

export const MACRO_REGIMES: SyntheticMacroRegime[] = [
  {
    id: 'BULL_MOMENTUM_2026',
    name: 'Institutional Inflow & Trend (2026)',
    description: 'Persistent spot ETF accumulation, low jump variance, tight 1.5 bps spreads.',
    volatilityAnnualized: 0.42,
    driftTrendAnnualized: 0.85,
    jumpIntensityLambda: 0.05,
    informedTradingRatio: 0.22,
    averageBidAskSpreadBps: 1.5,
  },
  {
    id: 'HIGH_VOL_FLASH_CRISIS',
    name: 'High-Vol Liquidity Cascade',
    description: 'Extreme tail risk, frequent jump processes, spreads blow out to 28 bps, predatory flow.',
    volatilityAnnualized: 0.98,
    driftTrendAnnualized: -0.45,
    jumpIntensityLambda: 0.45,
    informedTradingRatio: 0.68,
    averageBidAskSpreadBps: 28.0,
  },
  {
    id: 'CHOPPY_MEAN_REVERSION',
    name: 'Sideways Range & Chop',
    description: 'High mean-reversion, zero net drift, heavy noise trading, tight bid-ask queues.',
    volatilityAnnualized: 0.35,
    driftTrendAnnualized: 0.02,
    jumpIntensityLambda: 0.08,
    informedTradingRatio: 0.18,
    averageBidAskSpreadBps: 2.2,
  },
  {
    id: 'LIQUIDITY_CONTRACTION',
    name: 'Summer Liquidity Drought',
    description: 'Low depth, high cancel-to-fill ratio (CFR), severe adverse selection for passive orders.',
    volatilityAnnualized: 0.52,
    driftTrendAnnualized: -0.12,
    jumpIntensityLambda: 0.20,
    informedTradingRatio: 0.48,
    averageBidAskSpreadBps: 14.5,
  },
];

export class GenBacktestEngine {
  private static instance: GenBacktestEngine;
  private state: GenBacktestState;

  private constructor() {
    this.state = this.buildInitialState('Adaptive Mean-Reversion & Vol Breakout', 'BTCUSDT', '1h', MACRO_REGIMES[0]);
  }

  public static getInstance(): GenBacktestEngine {
    if (!GenBacktestEngine.instance) {
      GenBacktestEngine.instance = new GenBacktestEngine();
    }
    return GenBacktestEngine.instance;
  }

  private normalCdf(x: number): number {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp((-x * x) / 2);
    const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - prob : prob;
  }

  private normalQuantile(p: number): number {
    // Acklam's approximation for inverse normal CDF
    if (p <= 0 || p >= 1) return 0;
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];

    const q = p - 0.5;
    if (Math.abs(q) <= 0.42) {
      const r = q * q;
      return (q * (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5])) /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    const r = p < 0.5 ? p : 1 - p;
    const s = Math.log(-Math.log(r));
    let x = c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5]))));
    x = x / (1 + s * (d[0] + s * (d[1] + s * (d[2] + s * d[3]))));
    return p < 0.5 ? -x : x;
  }

  public calculateDeflatedSharpe(
    observedSr: number,
    numTrials: number,
    varianceTrials: number,
    skew: number = -0.35,
    kurt: number = 4.2,
    numBars: number = 252 * 24 // 1 year hourly
  ): DeflatedSharpeMetrics {
    const eulerGamma = 0.5772156649;
    const sigmaSr = Math.sqrt(varianceTrials);

    // Extreme Value Theory for Expected Maximum Sharpe:
    // E[max SR] ~ sigma_SR * ((1 - gamma) * Z^-1(1 - 1/N) + gamma * Z^-1(1 - 1/(N * e)))
    const z1 = this.normalQuantile(Math.max(0.5001, 1 - 1 / numTrials));
    const z2 = this.normalQuantile(Math.max(0.5001, 1 - 1 / (numTrials * Math.E)));
    const expectedMax = Math.max(0, sigmaSr * ((1 - eulerGamma) * z1 + eulerGamma * z2));

    // Standard deviation of the estimated Sharpe ratio taking skewness & kurtosis into account
    // Var(SR_hat) = (1 - skew * SR + ((kurt - 1) / 4) * SR^2) / T
    const denom = Math.max(0.01, 1 - skew * observedSr + ((kurt - 1) / 4) * Math.pow(observedSr, 2));
    const srStandardError = Math.sqrt(denom / numBars);

    // Probabilistic Sharpe Ratio (PSR) vs 0 benchmark
    const psrZ = observedSr / srStandardError;
    const psr = Math.min(0.9999, Math.max(0.0001, this.normalCdf(psrZ)));

    // Deflated Sharpe Ratio (DSR) vs Expected Max Sharpe
    const dsrZ = (observedSr - expectedMax) / srStandardError;
    const dsr = Math.min(0.9999, Math.max(0.0001, this.normalCdf(dsrZ)));

    const haircutAlphaBps = Math.round(Math.max(0, (expectedMax - 0.5) * 85));

    return {
      observedSharpeRatio: Math.round(observedSr * 100) / 100,
      probabilisticSharpeRatio: Math.round(psr * 1000) / 1000,
      deflatedSharpeRatio: Math.round(dsr * 1000) / 1000,
      numTrialsTested: numTrials,
      expectedMaxSharpe: Math.round(expectedMax * 100) / 100,
      varianceOfTrials: Math.round(varianceTrials * 1000) / 1000,
      skewness: skew,
      kurtosis: kurt,
      haircutAlphaBps,
      isStatisticallySignificant: dsr >= 0.95,
    };
  }

  private buildInitialState(
    strategyName: string,
    symbol: string,
    timeframe: string,
    macroRegime: SyntheticMacroRegime
  ): GenBacktestState {
    const deflatedMetrics = this.calculateDeflatedSharpe(2.35, 1250, 0.28, -0.42, 4.8, 8760);

    const cpcvFolds: CpcvFoldMetrics[] = [
      {
        foldIndex: 1,
        trainStartDate: '2025-01-01',
        trainEndDate: '2025-06-30',
        testStartDate: '2025-07-01',
        testEndDate: '2025-09-30',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.55,
        outOfSampleSharpe: 1.82,
        pnlDegradationPct: 28.6,
      },
      {
        foldIndex: 2,
        trainStartDate: '2025-04-01',
        trainEndDate: '2025-09-30',
        testStartDate: '2025-10-01',
        testEndDate: '2025-12-31',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.42,
        outOfSampleSharpe: 1.64,
        pnlDegradationPct: 32.2,
      },
      {
        foldIndex: 3,
        trainStartDate: '2025-07-01',
        trainEndDate: '2025-12-31',
        testStartDate: '2026-01-01',
        testEndDate: '2026-03-31',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.68,
        outOfSampleSharpe: 1.95,
        pnlDegradationPct: 27.2,
      },
      {
        foldIndex: 4,
        trainStartDate: '2025-10-01',
        trainEndDate: '2026-03-31',
        testStartDate: '2026-04-01',
        testEndDate: '2026-06-30',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.15,
        outOfSampleSharpe: 1.38,
        pnlDegradationPct: 35.8,
      },
      {
        foldIndex: 5,
        trainStartDate: '2026-01-01',
        trainEndDate: '2026-06-30',
        testStartDate: '2026-07-01',
        testEndDate: '2026-09-30',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.78,
        outOfSampleSharpe: 1.89,
        pnlDegradationPct: 32.0,
      },
      {
        foldIndex: 6,
        trainStartDate: '2026-04-01',
        trainEndDate: '2026-09-30',
        testStartDate: '2026-10-01',
        testEndDate: '2026-10-17',
        purgedBarsCount: 48,
        embargoBarsCount: 24,
        inSampleSharpe: 2.45,
        outOfSampleSharpe: 1.72,
        pnlDegradationPct: 29.8,
      },
    ];

    const l3Queue: L3QueuePositionState[] = [
      {
        orderId: 'MBO_L3_01',
        tickPrice: 84250.0,
        side: 'Bid',
        queuePosition: 3,
        totalOrdersAhead: 2,
        volumeAheadBase: 1.85,
        estimatedTimeToFillSec: 4.2,
        fillProbabilityPercent: 92.5,
        adverseSelectionRisk: 'LOW',
        status: 'MATCHING',
      },
      {
        orderId: 'MBO_L3_02',
        tickPrice: 84245.0,
        side: 'Bid',
        queuePosition: 11,
        totalOrdersAhead: 10,
        volumeAheadBase: 8.40,
        estimatedTimeToFillSec: 18.5,
        fillProbabilityPercent: 68.0,
        adverseSelectionRisk: 'MEDIUM',
        status: 'QUEUED',
      },
      {
        orderId: 'MBO_L3_03',
        tickPrice: 84240.0,
        side: 'Bid',
        queuePosition: 24,
        totalOrdersAhead: 23,
        volumeAheadBase: 19.60,
        estimatedTimeToFillSec: 42.0,
        fillProbabilityPercent: 44.0,
        adverseSelectionRisk: 'HIGH',
        status: 'QUEUED',
      },
      {
        orderId: 'MBO_L3_04',
        tickPrice: 84255.0,
        side: 'Ask',
        queuePosition: 2,
        totalOrdersAhead: 1,
        volumeAheadBase: 0.95,
        estimatedTimeToFillSec: 2.8,
        fillProbabilityPercent: 96.0,
        adverseSelectionRisk: 'LOW',
        status: 'MATCHING',
      },
      {
        orderId: 'MBO_L3_05',
        tickPrice: 84260.0,
        side: 'Ask',
        queuePosition: 8,
        totalOrdersAhead: 7,
        volumeAheadBase: 6.20,
        estimatedTimeToFillSec: 14.0,
        fillProbabilityPercent: 74.5,
        adverseSelectionRisk: 'LOW',
        status: 'QUEUED',
      },
    ];

    // Generate 60-period cumulative return series
    const cumulativeReturns = [];
    let naivePnl = 100.0;
    let realisticPnl = 100.0;
    let benchmarkPnl = 100.0;
    let peak = 100.0;

    for (let i = 0; i <= 60; i++) {
      const naiveStep = (Math.sin(i * 0.15) * 1.8) + (Math.random() * 1.4 - 0.2);
      // Real market impact and queue delay penalty
      const impactPenalty = 0.35 + (macroRegime.averageBidAskSpreadBps * 0.02);
      const realisticStep = naiveStep - impactPenalty;
      const btcStep = (Math.cos(i * 0.12) * 1.5) + (macroRegime.driftTrendAnnualized * 0.3);

      naivePnl += naiveStep;
      realisticPnl += realisticStep;
      benchmarkPnl += btcStep;

      if (realisticPnl > peak) peak = realisticPnl;
      const drawdown = Math.round(((peak - realisticPnl) / peak) * 100 * 10) / 10;

      cumulativeReturns.push({
        barIndex: i,
        date: `Wk ${i + 1}`,
        naiveCumulativePnl: Math.round(naivePnl * 10) / 10,
        genLobRealisticPnl: Math.round(realisticPnl * 10) / 10,
        benchmarkBtcPnl: Math.round(benchmarkPnl * 10) / 10,
        drawdownPct: drawdown,
      });
    }

    // Trial distribution histogram (showing overfitting tail)
    const activeTrialsDistribution = [
      { sharpeBucket: -1.0, frequency: 12, isOverfitted: false },
      { sharpeBucket: -0.5, frequency: 45, isOverfitted: false },
      { sharpeBucket: 0.0, frequency: 180, isOverfitted: false },
      { sharpeBucket: 0.5, frequency: 390, isOverfitted: false },
      { sharpeBucket: 1.0, frequency: 410, isOverfitted: false },
      { sharpeBucket: 1.5, frequency: 145, isOverfitted: false },
      { sharpeBucket: 2.0, frequency: 54, isOverfitted: true },
      { sharpeBucket: 2.5, frequency: 12, isOverfitted: true },
      { sharpeBucket: 3.0, frequency: 2, isOverfitted: true },
    ];

    return {
      strategyName,
      symbol,
      timeframe,
      sampleYears: 2.0,
      macroRegime,
      deflatedMetrics,
      cpcvFolds,
      l3Queue,
      cumulativeReturns,
      activeTrialsDistribution,
      isSimulating: false,
      lastSimulatedTimestamp: new Date().toISOString(),
    };
  }

  public getState(): GenBacktestState {
    return this.state;
  }

  public runBacktestSimulation(
    strategyName: string,
    symbol: string,
    numTrials: number,
    regimeId: string
  ): GenBacktestState {
    const regime = MACRO_REGIMES.find((r) => r.id === regimeId) || MACRO_REGIMES[0];
    const observedSr = 1.6 + Math.random() * 1.2;
    const variance = 0.20 + Math.random() * 0.15;

    const deflatedMetrics = this.calculateDeflatedSharpe(
      observedSr,
      numTrials,
      variance,
      -0.30 - Math.random() * 0.2,
      4.0 + Math.random() * 1.5,
      8760
    );

    this.state = {
      ...this.buildInitialState(strategyName, symbol, '1h', regime),
      deflatedMetrics,
      lastSimulatedTimestamp: new Date().toISOString(),
    };

    return this.state;
  }

  public stepQueueSimulation(): GenBacktestState {
    this.state.l3Queue.forEach((q) => {
      if (q.status === 'MATCHING') {
        q.queuePosition = Math.max(1, q.queuePosition - 1);
        q.volumeAheadBase = Math.max(0, q.volumeAheadBase - 0.4);
        if (q.volumeAheadBase <= 0.2) {
          q.status = 'FILLED';
        }
      } else if (q.status === 'QUEUED') {
        q.queuePosition = Math.max(1, q.queuePosition - 2);
        q.volumeAheadBase = Math.max(0.5, q.volumeAheadBase - 1.2);
        if (q.queuePosition <= 3) {
          q.status = 'MATCHING';
        }
      } else if (q.status === 'FILLED') {
        q.status = 'QUEUED';
        q.queuePosition = Math.floor(Math.random() * 18 + 5);
        q.volumeAheadBase = Math.round((Math.random() * 12 + 2) * 100) / 100;
      }
    });

    return this.state;
  }
}

export const genBacktestEngine = GenBacktestEngine.getInstance();
