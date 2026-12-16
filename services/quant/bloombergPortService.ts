import {
  BloombergPortState,
  PortHolding,
  BrinsonAttributionSector,
  FactorExposureItem,
  PortRiskMetrics,
  PortStressScenarioResult,
  RebalanceRecommendation,
  PortBenchmarkId,
} from '../../types';
import { soundService } from '../system/soundService';

class BloombergPortService {
  private state: BloombergPortState;
  private listeners: Array<(state: BloombergPortState) => void> = [];
  private simulationTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = this.getInitialState();
    this.startLiveMarketSimulation();
  }

  private getInitialState(): BloombergPortState {
    const holdings: PortHolding[] = [
      {
        id: 'PORT_BTC',
        symbol: 'BTC/USD',
        name: 'Bitcoin Digital Gold',
        assetClass: 'CRYPTO',
        sector: 'Digital Assets & L1s',
        quantity: 142.5,
        currentPrice: 87450.0,
        marketValueUsd: 12461625.0,
        portfolioWeight: 0.285,
        benchmarkWeight: 0.150,
        activeWeight: 0.135,
        costBasis: 64200.0,
        unrealizedPnlUsd: 3313125.0,
        unrealizedReturnPct: 36.21,
        dailyReturnPct: 2.14,
        beta: 1.85,
        volatilityAnnualizedPct: 48.6,
      },
      {
        id: 'PORT_ETH',
        symbol: 'ETH/USD',
        name: 'Ethereum Proof-of-Stake',
        assetClass: 'CRYPTO',
        sector: 'Digital Assets & L1s',
        quantity: 1850.0,
        currentPrice: 3420.0,
        marketValueUsd: 6327000.0,
        portfolioWeight: 0.145,
        benchmarkWeight: 0.100,
        activeWeight: 0.045,
        costBasis: 2850.0,
        unrealizedPnlUsd: 1054500.0,
        unrealizedReturnPct: 20.0,
        dailyReturnPct: 1.82,
        beta: 1.95,
        volatilityAnnualizedPct: 56.4,
      },
      {
        id: 'PORT_SOL',
        symbol: 'SOL/USD',
        name: 'Solana High-TPS Network',
        assetClass: 'CRYPTO',
        sector: 'Digital Assets & L1s',
        quantity: 16500.0,
        currentPrice: 184.5,
        marketValueUsd: 3044250.0,
        portfolioWeight: 0.070,
        benchmarkWeight: 0.040,
        activeWeight: 0.030,
        costBasis: 135.0,
        unrealizedPnlUsd: 816750.0,
        unrealizedReturnPct: 36.67,
        dailyReturnPct: 3.45,
        beta: 2.45,
        volatilityAnnualizedPct: 72.8,
      },
      {
        id: 'PORT_NVDA',
        symbol: 'NVDA US',
        name: 'NVIDIA AI Accelerator',
        assetClass: 'EQUITY',
        sector: 'Tech & Semiconductor',
        quantity: 52000.0,
        currentPrice: 138.4,
        marketValueUsd: 7196800.0,
        portfolioWeight: 0.165,
        benchmarkWeight: 0.140,
        activeWeight: 0.025,
        costBasis: 112.5,
        unrealizedPnlUsd: 1346800.0,
        unrealizedReturnPct: 23.02,
        dailyReturnPct: 1.25,
        beta: 1.62,
        volatilityAnnualizedPct: 42.1,
      },
      {
        id: 'PORT_MSFT',
        symbol: 'MSFT US',
        name: 'Microsoft Enterprise Cloud',
        assetClass: 'EQUITY',
        sector: 'Tech & Semiconductor',
        quantity: 11800.0,
        currentPrice: 428.5,
        marketValueUsd: 5056300.0,
        portfolioWeight: 0.116,
        benchmarkWeight: 0.120,
        activeWeight: -0.004,
        costBasis: 395.0,
        unrealizedPnlUsd: 395300.0,
        unrealizedReturnPct: 8.48,
        dailyReturnPct: 0.45,
        beta: 0.88,
        volatilityAnnualizedPct: 21.5,
      },
      {
        id: 'PORT_UST10Y',
        symbol: 'USGG10YR',
        name: 'US 10-Year Benchmark Treasury',
        assetClass: 'FIXED_INCOME',
        sector: 'Sovereign Debt & Duration',
        quantity: 45000.0,
        currentPrice: 98.45,
        marketValueUsd: 4430250.0,
        portfolioWeight: 0.101,
        benchmarkWeight: 0.250,
        activeWeight: -0.149,
        costBasis: 99.1,
        unrealizedPnlUsd: -29250.0,
        unrealizedReturnPct: -0.66,
        dailyReturnPct: -0.15,
        beta: -0.22,
        duration: 8.4,
        volatilityAnnualizedPct: 9.8,
      },
      {
        id: 'PORT_GLD',
        symbol: 'GLD US',
        name: 'SPDR Gold Physical Trust',
        assetClass: 'COMMODITY',
        sector: 'Real Assets & Inflation Hedges',
        quantity: 13500.0,
        currentPrice: 242.8,
        marketValueUsd: 3277800.0,
        portfolioWeight: 0.075,
        benchmarkWeight: 0.080,
        activeWeight: -0.005,
        costBasis: 220.0,
        unrealizedPnlUsd: 307800.0,
        unrealizedReturnPct: 10.36,
        dailyReturnPct: 0.62,
        beta: 0.15,
        volatilityAnnualizedPct: 14.2,
      },
      {
        id: 'PORT_USD',
        symbol: 'USD CASH',
        name: 'Fed Overnight SOFR Collateral',
        assetClass: 'CASH',
        sector: 'Liquidity & Cash Buffer',
        quantity: 1930275.0,
        currentPrice: 1.0,
        marketValueUsd: 1930275.0,
        portfolioWeight: 0.044,
        benchmarkWeight: 0.120,
        activeWeight: -0.076,
        costBasis: 1.0,
        unrealizedPnlUsd: 0.0,
        unrealizedReturnPct: 0.0,
        dailyReturnPct: 0.014,
        beta: 0.0,
        volatilityAnnualizedPct: 0.4,
      },
    ];

    const totalPortfolioValueUsd = holdings.reduce((sum, h) => sum + h.marketValueUsd, 0);

    const sectorAttributions: BrinsonAttributionSector[] = [
      {
        sector: 'Digital Assets & L1s',
        portfolioWeight: 0.500,
        benchmarkWeight: 0.290,
        portfolioReturnPct: 29.85,
        benchmarkReturnPct: 22.10,
        allocationEffectPct: 2.14,
        selectionEffectPct: 2.25,
        interactionEffectPct: 1.63,
        totalActiveContributionPct: 6.02,
      },
      {
        sector: 'Tech & Semiconductor',
        portfolioWeight: 0.281,
        benchmarkWeight: 0.260,
        portfolioReturnPct: 16.92,
        benchmarkReturnPct: 14.40,
        allocationEffectPct: 0.15,
        selectionEffectPct: 0.66,
        interactionEffectPct: 0.05,
        totalActiveContributionPct: 0.86,
      },
      {
        sector: 'Sovereign Debt & Duration',
        portfolioWeight: 0.101,
        benchmarkWeight: 0.250,
        portfolioReturnPct: -0.66,
        benchmarkReturnPct: 0.42,
        allocationEffectPct: 0.98,
        selectionEffectPct: -0.27,
        interactionEffectPct: 0.16,
        totalActiveContributionPct: 0.87,
      },
      {
        sector: 'Real Assets & Inflation Hedges',
        portfolioWeight: 0.075,
        benchmarkWeight: 0.080,
        portfolioReturnPct: 10.36,
        benchmarkReturnPct: 9.10,
        allocationEffectPct: -0.02,
        selectionEffectPct: 0.10,
        interactionEffectPct: -0.01,
        totalActiveContributionPct: 0.07,
      },
      {
        sector: 'Liquidity & Cash Buffer',
        portfolioWeight: 0.044,
        benchmarkWeight: 0.120,
        portfolioReturnPct: 4.85,
        benchmarkReturnPct: 4.85,
        allocationEffectPct: 0.55,
        selectionEffectPct: 0.0,
        interactionEffectPct: 0.0,
        totalActiveContributionPct: 0.55,
      },
    ];

    const factorExposures: FactorExposureItem[] = [
      {
        factor: 'Momentum (12M - 1M)',
        category: 'STYLE',
        exposureZScore: 1.84,
        benchmarkExposureZScore: 0.32,
        activeExposure: 1.52,
        factorReturnPct: 12.4,
        factorContributionBps: 188.5,
        riskContributionPct: 24.8,
      },
      {
        factor: 'Value (E/P & B/P)',
        category: 'STYLE',
        exposureZScore: -0.92,
        benchmarkExposureZScore: 0.08,
        activeExposure: -1.00,
        factorReturnPct: -3.8,
        factorContributionBps: 38.0,
        riskContributionPct: 8.5,
      },
      {
        factor: 'Quality & Profitability',
        category: 'STYLE',
        exposureZScore: 0.74,
        benchmarkExposureZScore: 0.45,
        activeExposure: 0.29,
        factorReturnPct: 8.2,
        factorContributionBps: 23.8,
        riskContributionPct: 6.2,
      },
      {
        factor: 'Low Volatility / Min Variance',
        category: 'STYLE',
        exposureZScore: -1.45,
        benchmarkExposureZScore: -0.10,
        activeExposure: -1.35,
        factorReturnPct: -4.5,
        factorContributionBps: 60.8,
        riskContributionPct: 18.4,
      },
      {
        factor: 'Size (Small vs Large Cap)',
        category: 'STYLE',
        exposureZScore: 0.38,
        benchmarkExposureZScore: -0.22,
        activeExposure: 0.60,
        factorReturnPct: 6.1,
        factorContributionBps: 36.6,
        riskContributionPct: 7.1,
      },
      {
        factor: 'Real Rates (US 10Y UST Yield)',
        category: 'MACRO',
        exposureZScore: -1.22,
        benchmarkExposureZScore: 0.85,
        activeExposure: -2.07,
        factorReturnPct: 1.8,
        factorContributionBps: -37.3,
        riskContributionPct: 12.6,
      },
      {
        factor: 'USD Index (DXY Strength)',
        category: 'MACRO',
        exposureZScore: -0.88,
        benchmarkExposureZScore: 0.15,
        activeExposure: -1.03,
        factorReturnPct: -2.1,
        factorContributionBps: 21.6,
        riskContributionPct: 9.3,
      },
      {
        factor: 'Commodities & Energy Spreads',
        category: 'MACRO',
        exposureZScore: 0.42,
        benchmarkExposureZScore: 0.20,
        activeExposure: 0.22,
        factorReturnPct: 5.4,
        factorContributionBps: 11.9,
        riskContributionPct: 4.8,
      },
      {
        factor: 'Credit High-Yield OAS',
        category: 'MACRO',
        exposureZScore: -0.35,
        benchmarkExposureZScore: 0.28,
        activeExposure: -0.63,
        factorReturnPct: -1.4,
        factorContributionBps: 8.8,
        riskContributionPct: 4.1,
      },
      {
        factor: 'Digital Asset Adoption Factor',
        category: 'INDUSTRY',
        exposureZScore: 2.35,
        benchmarkExposureZScore: 0.40,
        activeExposure: 1.95,
        factorReturnPct: 24.2,
        factorContributionBps: 471.9,
        riskContributionPct: 32.2,
      },
    ];

    const riskMetrics: PortRiskMetrics = {
      totalPortfolioValueUsd,
      portfolioReturnYtdPct: 22.45,
      benchmarkReturnYtdPct: 14.08,
      activeReturnYtdPct: 8.37,
      trackingErrorAnnualizedPct: 6.84,
      informationRatio: 1.22,
      sharpeRatio: 1.94,
      sortinoRatio: 2.88,
      betaToBenchmark: 1.28,
      alphaAnnualizedPct: 6.12,
      rSquared: 0.82,
      oneDayParametricVaR95Usd: 685000,
      oneDayParametricVaR99Usd: 968000,
      oneDayHistoricalVaR95Usd: 724000,
      oneDayHistoricalVaR99Usd: 1042000,
      oneDayMonteCarloVaR95Usd: 712000,
      oneDayMonteCarloVaR99Usd: 1018000,
      expectedShortfall99Usd: 1324000,
      totalRiskAnnualizedPct: 21.4,
      benchmarkRiskAnnualizedPct: 14.2,
      factorRiskPct: 74.5,
      specificRiskPct: 25.5,
    };

    const stressScenarios: PortStressScenarioResult[] = [
      {
        id: 'SCENARIO_2008_GFC',
        name: '2008 Lehman GFC Meltdown',
        period: 'Sep 2008 - Mar 2009',
        description: 'Global equity selloff, credit spreads blow out +650bps, aggressive flight to US Treasuries and USD cash.',
        benchmarkShockPct: -38.5,
        portfolioImpactPct: -27.8,
        portfolioImpactUsd: -12155000,
        worstHitHolding: 'NVDA US (-48.2%)',
        cushioningHolding: 'USGG10YR (+16.4%)',
        factorContributors: ['Value -14%', 'Credit OAS -8%', 'Duration +6%'],
      },
      {
        id: 'SCENARIO_2020_COVID',
        name: 'March 2020 COVID Liquidity Freeze',
        period: 'Feb 2020 - Apr 2020',
        description: 'Sudden liquidity evaporation, cross-asset margin calls, VIX spikes to 82.6, all risky assets liquidated.',
        benchmarkShockPct: -26.4,
        portfolioImpactPct: -22.1,
        portfolioImpactUsd: -9663000,
        worstHitHolding: 'SOL/USD (-39.5%)',
        cushioningHolding: 'USD CASH (0.0%)',
        factorContributors: ['Liquidity -12%', 'Low Vol -7%', 'Momentum -5%'],
      },
      {
        id: 'SCENARIO_2022_FED_TIGHTENING',
        name: '2022 Aggressive Fed Rate Hikes (+425bps)',
        period: 'Jan 2022 - Dec 2022',
        description: 'Duration crash across fixed income, tech growth multiple contraction, digital asset winter.',
        benchmarkShockPct: -18.1,
        portfolioImpactPct: -29.4,
        portfolioImpactUsd: -12855000,
        worstHitHolding: 'ETH/USD (-54.2%)',
        cushioningHolding: 'USD CASH (+3.8%)',
        factorContributors: ['Real Rates -18%', 'Value +5%', 'Duration -12%'],
      },
      {
        id: 'SCENARIO_2023_SVB_RUN',
        name: 'March 2023 SVB Regional Bank Run',
        period: 'Mar 2023',
        description: 'Unrealized HTM treasury losses in regional banks, sudden run on deposits, flight into BTC and Mega-cap Tech.',
        benchmarkShockPct: -4.2,
        portfolioImpactPct: 6.8,
        portfolioImpactUsd: 2973000,
        worstHitHolding: 'USGG10YR (-1.2%)',
        cushioningHolding: 'BTC/USD (+26.4%)',
        factorContributors: ['Digital Adoption +9%', 'Mega Cap Tech +4%', 'Banks -11%'],
      },
      {
        id: 'SCENARIO_STAGFLATION_SHOCK',
        name: 'Hypothetical 1970s Stagflation Spiral',
        period: 'Hypothetical Shock',
        description: 'Oil surges +60%, CPI prints 8.5%, Fed forced to raise rates while growth contracts.',
        benchmarkShockPct: -16.5,
        portfolioImpactPct: -11.2,
        portfolioImpactUsd: -4897000,
        worstHitHolding: 'MSFT US (-18.4%)',
        cushioningHolding: 'GLD US (+19.5%)',
        factorContributors: ['Commodities +14%', 'Real Rates -10%', 'Growth -12%'],
      },
      {
        id: 'SCENARIO_FLASH_CRASH_MM_PULL',
        name: 'Black Swan High-Frequency MM Evaporation',
        period: 'Flash Event (15 Mins)',
        description: 'Microwave/fiber link disruption in NJ/Chicago corridors causes top 5 market makers to pull quotes simultaneously.',
        benchmarkShockPct: -9.8,
        portfolioImpactPct: -14.6,
        portfolioImpactUsd: -6384000,
        worstHitHolding: 'SOL/USD (-24.1%)',
        cushioningHolding: 'USD CASH (0.0%)',
        factorContributors: ['Microstructure Liquidity -15%', 'Volatility Spike -8%'],
      },
    ];

    const rebalanceRecommendations: RebalanceRecommendation[] = [
      {
        symbol: 'BTC/USD',
        name: 'Bitcoin Digital Gold',
        currentWeightPct: 28.5,
        targetWeightPct: 24.0,
        deltaWeightPct: -4.5,
        deltaNotionalUsd: -1967600,
        recommendedAction: 'SELL',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 4.2,
      },
      {
        symbol: 'ETH/USD',
        name: 'Ethereum Proof-of-Stake',
        currentWeightPct: 14.5,
        targetWeightPct: 12.0,
        deltaWeightPct: -2.5,
        deltaNotionalUsd: -1093100,
        recommendedAction: 'SELL',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 3.5,
      },
      {
        symbol: 'SOL/USD',
        name: 'Solana High-TPS Network',
        currentWeightPct: 7.0,
        targetWeightPct: 5.5,
        deltaWeightPct: -1.5,
        deltaNotionalUsd: -655900,
        recommendedAction: 'SELL',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 6.8,
      },
      {
        symbol: 'NVDA US',
        name: 'NVIDIA AI Accelerator',
        currentWeightPct: 16.5,
        targetWeightPct: 17.0,
        deltaWeightPct: 0.5,
        deltaNotionalUsd: 218600,
        recommendedAction: 'BUY',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 1.2,
      },
      {
        symbol: 'MSFT US',
        name: 'Microsoft Enterprise Cloud',
        currentWeightPct: 11.6,
        targetWeightPct: 14.5,
        deltaWeightPct: 2.9,
        deltaNotionalUsd: 1268000,
        recommendedAction: 'BUY',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 0.9,
      },
      {
        symbol: 'USGG10YR',
        name: 'US 10-Year Benchmark Treasury',
        currentWeightPct: 10.1,
        targetWeightPct: 14.0,
        deltaWeightPct: 3.9,
        deltaNotionalUsd: 1705300,
        recommendedAction: 'BUY',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 0.5,
      },
      {
        symbol: 'GLD US',
        name: 'SPDR Gold Physical Trust',
        currentWeightPct: 7.5,
        targetWeightPct: 9.0,
        deltaWeightPct: 1.5,
        deltaNotionalUsd: 655900,
        recommendedAction: 'BUY',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 1.1,
      },
      {
        symbol: 'USD CASH',
        name: 'Fed Overnight SOFR Collateral',
        currentWeightPct: 4.4,
        targetWeightPct: 4.0,
        deltaWeightPct: -0.4,
        deltaNotionalUsd: -174900,
        recommendedAction: 'HOLD',
        targetModel: 'MAX_SHARPE',
        estimatedImpactBps: 0.0,
      },
    ];

    return {
      activeBenchmark: 'SPX',
      riskHorizonDays: 1,
      confidenceLevel: 95,
      holdings,
      sectorAttributions,
      factorExposures,
      riskMetrics,
      stressScenarios,
      rebalanceRecommendations,
      selectedHoldingId: 'PORT_BTC',
      activeTab: 'OVERVIEW',
      isAutoSimulating: true,
      activeModelType: 'MAX_SHARPE',
    };
  }

  public getState(): BloombergPortState {
    return this.state;
  }

  public subscribe(listener: (state: BloombergPortState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.state));
  }

  public setActiveTab(tab: BloombergPortState['activeTab']) {
    this.state = { ...this.state, activeTab: tab };
    soundService.playClick();
    this.notify();
  }

  public selectHolding(id: string | null) {
    this.state = { ...this.state, selectedHoldingId: id };
    soundService.playClick();
    this.notify();
  }

  public setBenchmark(benchmark: PortBenchmarkId) {
    // Recalculate metrics when benchmark changes
    let newBenchmarkReturnYtdPct = 14.08;
    let newBeta = 1.28;
    let newTrackingError = 6.84;

    switch (benchmark) {
      case 'SPX':
        newBenchmarkReturnYtdPct = 14.08;
        newBeta = 1.28;
        newTrackingError = 6.84;
        break;
      case 'LEGATR':
        newBenchmarkReturnYtdPct = 3.42;
        newBeta = 0.65;
        newTrackingError = 12.45;
        break;
      case 'BGCI':
        newBenchmarkReturnYtdPct = 26.80;
        newBeta = 0.94;
        newTrackingError = 8.12;
        break;
      case 'BALANCED_60_40':
        newBenchmarkReturnYtdPct = 9.85;
        newBeta = 1.15;
        newTrackingError = 7.35;
        break;
      case 'CASH_HURDLE':
        newBenchmarkReturnYtdPct = 4.85;
        newBeta = 0.05;
        newTrackingError = 18.20;
        break;
    }

    const activeReturnYtdPct = parseFloat((this.state.riskMetrics.portfolioReturnYtdPct - newBenchmarkReturnYtdPct).toFixed(2));
    const infoRatio = parseFloat((activeReturnYtdPct / newTrackingError).toFixed(2));

    this.state = {
      ...this.state,
      activeBenchmark: benchmark,
      riskMetrics: {
        ...this.state.riskMetrics,
        benchmarkReturnYtdPct: newBenchmarkReturnYtdPct,
        activeReturnYtdPct,
        betaToBenchmark: newBeta,
        trackingErrorAnnualizedPct: newTrackingError,
        informationRatio: infoRatio,
      },
    };

    soundService.playSelect();
    this.notify();
  }

  public setConfidenceLevel(level: 95 | 99) {
    this.state = { ...this.state, confidenceLevel: level };
    soundService.playClick();
    this.notify();
  }

  public setRiskHorizonDays(days: number) {
    this.state = { ...this.state, riskHorizonDays: days };
    soundService.playClick();
    this.notify();
  }

  public setOptimizationModel(model: BloombergPortState['activeModelType']) {
    // Generate adjusted recommendations based on model
    const multiplier = model === 'MIN_VARIANCE' ? 0.6 : model === 'RISK_PARITY' ? 0.8 : 1.0;
    const rebalanceRecommendations = this.state.rebalanceRecommendations.map((r) => {
      let targetWeight = r.targetWeightPct;
      if (model === 'MIN_VARIANCE') {
        // Shift towards UST and Cash and GLD
        if (r.symbol === 'USGG10YR') targetWeight = 22.0;
        else if (r.symbol === 'GLD US') targetWeight = 14.0;
        else if (r.symbol === 'USD CASH') targetWeight = 12.0;
        else if (r.symbol.includes('BTC') || r.symbol.includes('ETH') || r.symbol.includes('SOL')) targetWeight = r.currentWeightPct * 0.5;
      } else if (model === 'RISK_PARITY') {
        // Equal risk contribution
        if (r.symbol.includes('BTC') || r.symbol.includes('ETH')) targetWeight = 10.0;
        else if (r.symbol === 'USGG10YR') targetWeight = 26.0;
        else if (r.symbol === 'GLD US') targetWeight = 16.0;
      } else if (model === 'BENCHMARK_TRACKING') {
        // Close to benchmark
        const holding = this.state.holdings.find((h) => h.symbol === r.symbol);
        if (holding) targetWeight = holding.benchmarkWeight * 100;
      }
      const deltaWeightPct = parseFloat((targetWeight - r.currentWeightPct).toFixed(1));
      const deltaNotionalUsd = Math.round((deltaWeightPct / 100) * this.state.riskMetrics.totalPortfolioValueUsd);
      const action: 'BUY' | 'SELL' | 'HOLD' = deltaWeightPct > 0.3 ? 'BUY' : deltaWeightPct < -0.3 ? 'SELL' : 'HOLD';

      return {
        ...r,
        targetModel: model,
        targetWeightPct: targetWeight,
        deltaWeightPct,
        deltaNotionalUsd,
        recommendedAction: action,
        estimatedImpactBps: parseFloat((Math.abs(deltaWeightPct) * (1.1 * multiplier)).toFixed(1)),
      };
    });

    this.state = {
      ...this.state,
      activeModelType: model,
      rebalanceRecommendations,
    };

    soundService.playSelect();
    this.notify();
  }

  public applyRebalanceSimulation() {
    // Rebalance holdings
    const totalVal = this.state.riskMetrics.totalPortfolioValueUsd;
    const updatedHoldings = this.state.holdings.map((h) => {
      const rec = this.state.rebalanceRecommendations.find((r) => r.symbol === h.symbol);
      if (!rec) return h;
      const newWeight = rec.targetWeightPct / 100;
      const newMarketValue = totalVal * newWeight;
      const newQty = h.currentPrice > 0 ? newMarketValue / h.currentPrice : h.quantity;
      return {
        ...h,
        portfolioWeight: newWeight,
        activeWeight: parseFloat((newWeight - h.benchmarkWeight).toFixed(3)),
        marketValueUsd: newMarketValue,
        quantity: parseFloat(newQty.toFixed(2)),
      };
    });

    this.state = {
      ...this.state,
      holdings: updatedHoldings,
      riskMetrics: {
        ...this.state.riskMetrics,
        trackingErrorAnnualizedPct: 4.12,
        sharpeRatio: 2.38,
        oneDayParametricVaR95Usd: Math.round(this.state.riskMetrics.oneDayParametricVaR95Usd * 0.82),
        oneDayParametricVaR99Usd: Math.round(this.state.riskMetrics.oneDayParametricVaR99Usd * 0.82),
      },
    };

    soundService.playSuccess();
    this.notify();
  }

  public toggleAutoSimulation() {
    this.state = {
      ...this.state,
      isAutoSimulating: !this.state.isAutoSimulating,
    };
    if (this.state.isAutoSimulating) {
      this.startLiveMarketSimulation();
    } else {
      if (this.simulationTimer) clearInterval(this.simulationTimer);
    }
    soundService.playClick();
    this.notify();
  }

  private startLiveMarketSimulation() {
    if (this.simulationTimer) clearInterval(this.simulationTimer);
    this.simulationTimer = setInterval(() => {
      if (!this.state.isAutoSimulating) return;

      // Small tick fluctuation in market values and returns
      const randomHoldingIdx = Math.floor(Math.random() * this.state.holdings.length);
      const holding = this.state.holdings[randomHoldingIdx];
      const deltaFactor = 1 + (Math.random() - 0.49) * 0.003; // small jitter
      const newPrice = parseFloat((holding.currentPrice * deltaFactor).toFixed(2));
      const newMktVal = Math.round(holding.quantity * newPrice);
      const newDailyRet = parseFloat((holding.dailyReturnPct + (deltaFactor - 1) * 100).toFixed(2));

      const updatedHoldings = [...this.state.holdings];
      updatedHoldings[randomHoldingIdx] = {
        ...holding,
        currentPrice: newPrice,
        marketValueUsd: newMktVal,
        dailyReturnPct: newDailyRet,
      };

      const newTotalValue = updatedHoldings.reduce((sum, h) => sum + h.marketValueUsd, 0);

      this.state = {
        ...this.state,
        holdings: updatedHoldings,
        riskMetrics: {
          ...this.state.riskMetrics,
          totalPortfolioValueUsd: newTotalValue,
        },
      };

      this.notify();
    }, 2500);
  }
}

export const bloombergPortService = new BloombergPortService();
