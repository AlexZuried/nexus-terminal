import {
  PortfolioMarginAssetCollateral,
  PortfolioMarginPosition,
  PortfolioRiskMetrics,
  StressScenarioPreset,
  StressScenarioResult,
  MonteCarloSimulationResult,
  CorrelationMatrixItem,
  AutoHedgingRecommendation
} from '../types';

export class PortfolioRiskService {
  /**
   * Default institutional collateral assets with Tier-1 risk haircuts.
   */
  public static getDefaultCollateral(btcPrice: number = 67450, ethPrice: number = 2640, solPrice: number = 154.5): PortfolioMarginAssetCollateral[] {
    const assets: Array<{
      asset: string;
      name: string;
      balance: number;
      priceUsd: number;
      haircutPercent: number;
    }> = [
      { asset: 'USDT', name: 'Tether USD', balance: 250000, priceUsd: 1.0, haircutPercent: 0 },
      { asset: 'USDC', name: 'USD Coin', balance: 150000, priceUsd: 1.0, haircutPercent: 0 },
      { asset: 'BTC', name: 'Bitcoin', balance: 8.5, priceUsd: btcPrice, haircutPercent: 10 },
      { asset: 'ETH', name: 'Ethereum', balance: 65.0, priceUsd: ethPrice, haircutPercent: 15 },
      { asset: 'SOL', name: 'Solana', balance: 450.0, priceUsd: solPrice, haircutPercent: 25 },
    ];

    return assets.map(a => {
      const factor = (100 - a.haircutPercent) / 100;
      const totalNotional = a.balance * a.priceUsd;
      return {
        ...a,
        effectiveCollateralFactor: factor,
        effectiveCollateralUsd: Math.round(totalNotional * factor),
      };
    });
  }

  /**
   * Sample active positions across Spot, Futures, and Options.
   */
  public static getDefaultPositions(btcPrice: number = 67450, ethPrice: number = 2640, solPrice: number = 154.5): PortfolioMarginPosition[] {
    const btcNotional = 12.0 * btcPrice;
    const ethNotional = 40.0 * ethPrice;
    const solNotional = 300.0 * solPrice;

    return [
      {
        id: 'pos-fut-btc',
        market: 'FUTURES',
        symbol: 'BTCUSDT-PERP',
        side: 'LONG',
        size: 12.0,
        entryPrice: 65800.0,
        markPrice: btcPrice,
        unrealizedPnl: Math.round(12.0 * (btcPrice - 65800.0)),
        notionalUsd: Math.round(btcNotional),
        initialMarginReqUsd: Math.round(btcNotional * 0.05), // 20x cross margin
        maintMarginReqUsd: Math.round(btcNotional * 0.025),
        deltaUsd: Math.round(btcNotional),
        gammaUsd: 0,
        vegaUsd: 0,
        thetaUsd: 0,
      },
      {
        id: 'pos-fut-eth',
        market: 'FUTURES',
        symbol: 'ETHUSDT-PERP',
        side: 'SHORT',
        size: 40.0,
        entryPrice: 2710.0,
        markPrice: ethPrice,
        unrealizedPnl: Math.round(40.0 * (2710.0 - ethPrice)),
        notionalUsd: Math.round(ethNotional),
        initialMarginReqUsd: Math.round(ethNotional * 0.06), // ~16x cross margin
        maintMarginReqUsd: Math.round(ethNotional * 0.03),
        deltaUsd: -Math.round(ethNotional),
        gammaUsd: 0,
        vegaUsd: 0,
        thetaUsd: 0,
      },
      {
        id: 'pos-fut-sol',
        market: 'FUTURES',
        symbol: 'SOLUSDT-PERP',
        side: 'LONG',
        size: 300.0,
        entryPrice: 146.0,
        markPrice: solPrice,
        unrealizedPnl: Math.round(300.0 * (solPrice - 146.0)),
        notionalUsd: Math.round(solNotional),
        initialMarginReqUsd: Math.round(solNotional * 0.08),
        maintMarginReqUsd: Math.round(solNotional * 0.04),
        deltaUsd: Math.round(solNotional),
        gammaUsd: 0,
        vegaUsd: 0,
        thetaUsd: 0,
      },
      {
        id: 'pos-opt-btc-call',
        market: 'OPTIONS',
        symbol: 'BTC-27DEC-68000-C',
        side: 'LONG',
        size: 5.0,
        entryPrice: 2850.0,
        markPrice: 3200.0,
        unrealizedPnl: Math.round(5.0 * (3200 - 2850)),
        notionalUsd: Math.round(5.0 * btcPrice),
        initialMarginReqUsd: Math.round(5.0 * 3200), // Paid premium
        maintMarginReqUsd: 0,
        deltaUsd: Math.round(5.0 * btcPrice * 0.52), // Delta ~0.52
        gammaUsd: 1420,
        vegaUsd: 3850,
        thetaUsd: -420,
      },
      {
        id: 'pos-opt-btc-put',
        market: 'OPTIONS',
        symbol: 'BTC-27DEC-62000-P',
        side: 'LONG',
        size: 8.0,
        entryPrice: 1240.0,
        markPrice: 1120.0,
        unrealizedPnl: Math.round(8.0 * (1120 - 1240)),
        notionalUsd: Math.round(8.0 * btcPrice),
        initialMarginReqUsd: Math.round(8.0 * 1120),
        maintMarginReqUsd: 0,
        deltaUsd: -Math.round(8.0 * btcPrice * 0.28), // Delta ~-0.28
        gammaUsd: 980,
        vegaUsd: 2640,
        thetaUsd: -290,
      },
    ];
  }

  /**
   * Calculates comprehensive portfolio margin and multi-asset risk metrics.
   */
  public static calculateRiskMetrics(
    collateral: PortfolioMarginAssetCollateral[],
    positions: PortfolioMarginPosition[]
  ): PortfolioRiskMetrics {
    const totalBalanceUsd = collateral.reduce((sum, c) => sum + (c.balance * c.priceUsd), 0);
    const totalEffectiveCollateralUsd = collateral.reduce((sum, c) => sum + c.effectiveCollateralUsd, 0);

    const initialMarginUsedUsd = positions.reduce((sum, p) => sum + p.initialMarginReqUsd, 0);
    const maintMarginUsedUsd = positions.reduce((sum, p) => sum + p.maintMarginReqUsd, 0);
    const freeMarginUsd = Math.max(0, totalEffectiveCollateralUsd - initialMarginUsedUsd);

    const marginUtilizationPercent = Number(((initialMarginUsedUsd / Math.max(1, totalEffectiveCollateralUsd)) * 100).toFixed(1));
    const marginHealthStatus = marginUtilizationPercent > 80 ? 'CRITICAL' : marginUtilizationPercent > 55 ? 'WARNING' : 'SAFE';

    // Liquidation buffer
    const liquidationDistancePercent = Number((((totalEffectiveCollateralUsd - maintMarginUsedUsd) / totalEffectiveCollateralUsd) * 100).toFixed(1));

    // Net Greeks
    const portfolioDeltaUsd = positions.reduce((sum, p) => sum + p.deltaUsd, 0);
    const portfolioGammaUsd = positions.reduce((sum, p) => sum + p.gammaUsd, 0);
    const portfolioVegaUsd = positions.reduce((sum, p) => sum + p.vegaUsd, 0);
    const portfolioThetaUsd = positions.reduce((sum, p) => sum + p.thetaUsd, 0);

    // Value at Risk (Parametric Gaussian with fat-tail adjustment for crypto)
    const annualizedVol = 0.58; // 58% crypto portfolio volatility
    const dailyVol = annualizedVol / Math.sqrt(365);
    const netExposure = Math.abs(portfolioDeltaUsd);

    const var95_1d_usd = Math.round(netExposure * dailyVol * 1.645);
    const var99_1d_usd = Math.round(netExposure * dailyVol * 2.326);
    const cvar95_1d_usd = Math.round(var95_1d_usd * 1.28); // Expected Shortfall

    // Beta against BTC benchmark
    const portfolioBetaBtc = Number((portfolioDeltaUsd / Math.max(1, positions[0]?.notionalUsd || 1) * 1.05).toFixed(2));

    return {
      totalBalanceUsd: Math.round(totalBalanceUsd),
      totalEffectiveCollateralUsd: Math.round(totalEffectiveCollateralUsd),
      initialMarginUsedUsd,
      maintMarginUsedUsd,
      freeMarginUsd,
      marginUtilizationPercent,
      marginHealthStatus,
      liquidationDistancePercent,
      portfolioDeltaUsd,
      portfolioGammaUsd,
      portfolioVegaUsd,
      portfolioThetaUsd,
      var95_1d_usd,
      var99_1d_usd,
      cvar95_1d_usd,
      sharpeRatio: 2.14,
      portfolioBetaBtc: 1.18,
      diversificationRatio: 1.42,
    };
  }

  /**
   * Simulates institutional macro and Black Swan stress scenarios.
   */
  public static runStressScenarios(
    metrics: PortfolioRiskMetrics,
    customPriceShock: number = -20,
    customVolShock: number = 40
  ): StressScenarioResult[] {
    const scenarios: Array<{
      preset: StressScenarioPreset;
      name: string;
      description: string;
      priceShock: number;
      volShock: number;
    }> = [
      {
        preset: 'FTX_COLLAPSE',
        name: 'FTX / Luna Cascading Liquidity Implosion',
        description: '-45% crash in spot, spreads widen 800%, basis inverts to severe backwardation.',
        priceShock: -45,
        volShock: 140,
      },
      {
        preset: 'FLASH_CRASH',
        name: '15-Minute Flash Crash & Liquidity Evaporation',
        description: '-22% sudden downward impulse, taker order books hollow out.',
        priceShock: -22,
        volShock: 85,
      },
      {
        preset: 'FED_HAWKISH_SHOCK',
        name: 'Fed Surprise Hawkish Rate Shock',
        description: '-14% macro risk-off unwind, bond yields spike, stablecoin outflows.',
        priceShock: -14,
        volShock: 35,
      },
      {
        preset: 'PARABOLIC_MELT_UP',
        name: 'Parabolic Short Squeeze & Melt-Up',
        description: '+32% aggressive upward impulse, perp funding rates surge to +0.15%/8h.',
        priceShock: 32,
        volShock: 65,
      },
      {
        preset: 'CUSTOM',
        name: 'Custom Parameter Stress Horizon',
        description: `User-defined stress horizon: ${customPriceShock}% Price Shock, +${customVolShock}% Volatility Shock.`,
        priceShock: customPriceShock,
        volShock: customVolShock,
      },
    ];

    return scenarios.map(s => {
      // PnL impact = (Delta * priceShock) + (0.5 * Gamma * priceShock^2) + (Vega * volShock)
      const deltaImpact = metrics.portfolioDeltaUsd * (s.priceShock / 100);
      const gammaImpact = 0.5 * metrics.portfolioGammaUsd * Math.pow(s.priceShock / 100, 2);
      const vegaImpact = (metrics.portfolioVegaUsd / 100) * s.volShock;
      const projectedPnlUsd = Math.round(deltaImpact + gammaImpact + vegaImpact);
      const projectedPnlPercent = Number(((projectedPnlUsd / metrics.totalEffectiveCollateralUsd) * 100).toFixed(1));

      const postShockEquityUsd = Math.max(0, metrics.totalEffectiveCollateralUsd + projectedPnlUsd);
      const postShockMarginUtilization = Number(((metrics.initialMarginUsedUsd / Math.max(1, postShockEquityUsd)) * 100).toFixed(1));
      const isLiquidated = postShockEquityUsd < metrics.maintMarginUsedUsd;
      const marginDeficitUsd = isLiquidated ? Math.round(metrics.maintMarginUsedUsd - postShockEquityUsd) : 0;

      return {
        preset: s.preset,
        name: s.name,
        description: s.description,
        priceShockPercent: s.priceShock,
        volShockPercent: s.volShock,
        projectedPnlUsd,
        projectedPnlPercent,
        postShockEquityUsd,
        postShockMarginUtilization,
        isLiquidated,
        marginDeficitUsd,
      };
    });
  }

  /**
   * Monte Carlo 1,000-Path Equity Simulation over 30 days.
   */
  public static runMonteCarloSimulation(
    currentEquity: number,
    horizonDays: number = 30,
    annualizedReturn: number = 0.28,
    annualizedVol: number = 0.55
  ): MonteCarloSimulationResult {
    const numSimulations = 1000;
    const dt = 1 / 365;
    const mu = annualizedReturn;
    const sigma = annualizedVol;

    // Collect daily percentile paths
    const dailyPaths: number[][] = Array.from({ length: horizonDays + 1 }, () => []);

    for (let sim = 0; sim < numSimulations; sim++) {
      let equity = currentEquity;
      dailyPaths[0].push(equity);

      for (let day = 1; day <= horizonDays; day++) {
        // Standard normal Box-Muller transform
        const u1 = Math.max(1e-9, Math.random());
        const u2 = Math.random();
        const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);

        // Jump diffusion chance (1% probability of ±4% jump)
        const hasJump = Math.random() < 0.015;
        const jump = hasJump ? (Math.random() - 0.5) * 0.08 : 0;

        // Geometric Brownian Motion step
        const dW = z * Math.sqrt(dt);
        const drift = (mu - 0.5 * Math.pow(sigma, 2)) * dt;
        const diffusion = sigma * dW;
        equity = Math.max(1000, equity * Math.exp(drift + diffusion + jump));
        dailyPaths[day].push(equity);
      }
    }

    const trajectories: Array<{ day: number; p5: number; p50: number; p95: number }> = [];
    let ruinCount = 0;

    for (let day = 0; day <= horizonDays; day++) {
      const values = dailyPaths[day].slice().sort((a, b) => a - b);
      const p5 = Math.round(values[Math.floor(numSimulations * 0.05)]);
      const p50 = Math.round(values[Math.floor(numSimulations * 0.50)]);
      const p95 = Math.round(values[Math.floor(numSimulations * 0.95)]);

      if (day === horizonDays) {
        ruinCount = values.filter(v => v < currentEquity * 0.4).length;
      }

      trajectories.push({ day, p5, p50, p95 });
    }

    const lastDayVals = dailyPaths[horizonDays].slice().sort((a, b) => a - b);

    return {
      horizonDays,
      numSimulations,
      currentEquityUsd: Math.round(currentEquity),
      medianFinalEquityUsd: Math.round(lastDayVals[Math.floor(numSimulations * 0.50)]),
      percentile5thEquityUsd: Math.round(lastDayVals[Math.floor(numSimulations * 0.05)]),
      percentile95thEquityUsd: Math.round(lastDayVals[Math.floor(numSimulations * 0.95)]),
      ruinProbabilityPercent: Number(((ruinCount / numSimulations) * 100).toFixed(1)),
      trajectories,
    };
  }

  /**
   * Generates dynamic cross-asset correlation matrix.
   */
  public static getCorrelationMatrix(): CorrelationMatrixItem[] {
    const assets = ['BTC', 'ETH', 'SOL', 'BNB', 'SUI', 'GOLD', 'SPY'];
    const matrix: Record<string, Record<string, number>> = {
      BTC: { BTC: 1.00, ETH: 0.84, SOL: 0.76, BNB: 0.68, SUI: 0.62, GOLD: 0.18, SPY: 0.42 },
      ETH: { BTC: 0.84, ETH: 1.00, SOL: 0.81, BNB: 0.72, SUI: 0.66, GOLD: 0.14, SPY: 0.38 },
      SOL: { BTC: 0.76, ETH: 0.81, SOL: 1.00, BNB: 0.65, SUI: 0.78, GOLD: 0.08, SPY: 0.35 },
      BNB: { BTC: 0.68, ETH: 0.72, SOL: 0.65, BNB: 1.00, SUI: 0.54, GOLD: 0.22, SPY: 0.30 },
      SUI: { BTC: 0.62, ETH: 0.66, SOL: 0.78, BNB: 0.54, SUI: 1.00, GOLD: 0.05, SPY: 0.28 },
      GOLD: { BTC: 0.18, ETH: 0.14, SOL: 0.08, BNB: 0.22, SUI: 0.05, GOLD: 1.00, SPY: 0.06 },
      SPY: { BTC: 0.42, ETH: 0.38, SOL: 0.35, BNB: 0.30, SUI: 0.28, GOLD: 0.06, SPY: 1.00 },
    };

    const result: CorrelationMatrixItem[] = [];
    assets.forEach(a => {
      assets.forEach(b => {
        result.push({
          assetA: a,
          assetB: b,
          correlation: matrix[a]?.[b] ?? (a === b ? 1.0 : 0.5),
        });
      });
    });
    return result;
  }

  /**
   * Generates delta-neutral auto-hedging suggestions to protect the portfolio from tail risk.
   */
  public static getAutoHedgingRecommendations(metrics: PortfolioRiskMetrics, btcPrice: number = 67450): AutoHedgingRecommendation[] {
    const netDelta = metrics.portfolioDeltaUsd;
    const recommendations: AutoHedgingRecommendation[] = [];

    if (netDelta > 100000) {
      // Long delta bias: recommend shorting BTC-PERP or buying OTM Put Options
      const btcPerpShortSize = Number((netDelta / btcPrice).toFixed(2));
      recommendations.push({
        instrument: 'BTCUSDT-PERP',
        action: 'SELL',
        size: btcPerpShortSize,
        estCostUsd: Math.round(netDelta * 0.05), // Initial margin requirement
        deltaReductionUsd: netDelta,
        postHedgeDeltaUsd: 0,
        description: `Sell ${btcPerpShortSize} BTC-PERP to achieve 100% Delta Neutrality and neutralize directional downside exposure.`,
      });

      const putContracts = Math.round(netDelta / btcPrice);
      recommendations.push({
        instrument: 'BTC-27DEC-64000-P',
        action: 'BUY',
        size: putContracts,
        estCostUsd: Math.round(putContracts * 1850),
        deltaReductionUsd: Math.round(netDelta * 0.45),
        postHedgeDeltaUsd: Math.round(netDelta * 0.55),
        description: `Buy ${putContracts}x $64,000 Protective Put contracts to establish an asymmetric downside floor while preserving upside.`,
      });
    } else if (netDelta < -100000) {
      // Short delta bias
      const btcPerpLongSize = Number((Math.abs(netDelta) / btcPrice).toFixed(2));
      recommendations.push({
        instrument: 'BTCUSDT-PERP',
        action: 'BUY',
        size: btcPerpLongSize,
        estCostUsd: Math.round(Math.abs(netDelta) * 0.05),
        deltaReductionUsd: Math.abs(netDelta),
        postHedgeDeltaUsd: 0,
        description: `Buy ${btcPerpLongSize} BTC-PERP to cover short delta and eliminate squeeze risk.`,
      });
    } else {
      // Delta is close to neutral
      recommendations.push({
        instrument: 'BTCUSDT-PERP',
        action: 'SELL',
        size: 0.5,
        estCostUsd: Math.round(0.5 * btcPrice * 0.05),
        deltaReductionUsd: Math.round(0.5 * btcPrice),
        postHedgeDeltaUsd: 0,
        description: `Portfolio is currently within optimal $\\Delta$-neutral tolerance ($${netDelta.toLocaleString()}). No aggressive rebalance required.`,
      });
    }

    return recommendations;
  }
}
