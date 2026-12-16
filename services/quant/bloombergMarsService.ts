import {
  BloombergMarsState,
  MarsPosition,
  MarsGreeks,
  MarsSimmRiskClassBreakdown,
  MarsCounterpartySimm,
  MarsXvaItem,
  MarsStressScenario,
  MarsWhatIfTrade,
  MarsWhatIfResult,
  MarsAssetClass,
  MarsCounterparty,
} from '../../types';
import { soundService } from '../system/soundService';

const SEED_POSITIONS: MarsPosition[] = [
  {
    id: 'MARS-POS-01',
    ticker: 'BTC-28JUN26-75000-C',
    underlier: 'BTC/USD',
    assetClass: 'CRYPTO',
    instrumentType: 'VANILLA_OPTION',
    counterparty: 'GOLDMAN_SACHS',
    side: 'BUY',
    notionalUsd: 45000000,
    maturity: '2026-06-28',
    strike: 75000,
    basePrice: 64200,
    marketPrice: 65400,
    unrealizedPnl: 1420500,
    pvCleanUsd: 3850000,
    pvDirtyUsd: 3885000,
    greeks: {
      delta: 0.54,
      gamma: 0.000018,
      vega: 84200,
      theta: -12400,
      rho: 4200,
      vanna: 0.0034,
      volga: 0.0019,
      charm: -0.0008,
      dv01: 420,
      cs01: 0,
    },
    simmRiskWeight: 0.65,
    imContributionUsd: 2925000,
  },
  {
    id: 'MARS-POS-02',
    ticker: 'USD-SOFR-5Y-PAYER',
    underlier: 'USD SOFR',
    assetClass: 'RATES',
    instrumentType: 'IRS_SWAP',
    counterparty: 'JPMORGAN',
    side: 'BUY',
    notionalUsd: 120000000,
    maturity: '2029-09-15',
    strike: 4.15,
    basePrice: 4.15,
    marketPrice: 4.28,
    unrealizedPnl: 1560000,
    pvCleanUsd: 1560000,
    pvDirtyUsd: 1572000,
    greeks: {
      delta: 0.0,
      gamma: 0.0,
      vega: 0,
      theta: 450,
      rho: 52000,
      vanna: 0.0,
      volga: 0.0,
      charm: 0.0,
      dv01: 52000,
      cs01: 0,
    },
    simmRiskWeight: 0.08,
    imContributionUsd: 3840000,
  },
  {
    id: 'MARS-POS-03',
    ticker: 'ETH-30MAY26-2800-STRANGLE',
    underlier: 'ETH/USD',
    assetClass: 'CRYPTO',
    instrumentType: 'VANILLA_OPTION',
    counterparty: 'CITADEL_SECURITIES',
    side: 'SELL',
    notionalUsd: 28000000,
    maturity: '2026-05-30',
    strike: 2800,
    basePrice: 2680,
    marketPrice: 2715,
    unrealizedPnl: -480000,
    pvCleanUsd: -1850000,
    pvDirtyUsd: -1865000,
    greeks: {
      delta: -0.12,
      gamma: -0.00042,
      vega: -46500,
      theta: 8900,
      rho: -1800,
      vanna: -0.0018,
      volga: -0.0022,
      charm: 0.0004,
      dv01: -180,
      cs01: 0,
    },
    simmRiskWeight: 0.70,
    imContributionUsd: 3920000,
  },
  {
    id: 'MARS-POS-04',
    ticker: 'CDX-NA-IG-S42-5Y',
    underlier: 'CDX NA IG',
    assetClass: 'CREDIT',
    instrumentType: 'CDS',
    counterparty: 'MORGAN_STANLEY',
    side: 'SELL',
    notionalUsd: 60000000,
    maturity: '2029-06-20',
    strike: 55.0,
    basePrice: 55.0,
    marketPrice: 51.5,
    unrealizedPnl: 840000,
    pvCleanUsd: 840000,
    pvDirtyUsd: 846000,
    greeks: {
      delta: 0.0,
      gamma: 0.0,
      vega: 0,
      theta: 1200,
      rho: 0,
      vanna: 0.0,
      volga: 0.0,
      charm: 0.0,
      dv01: 0,
      cs01: -28500,
    },
    simmRiskWeight: 0.12,
    imContributionUsd: 2160000,
  },
  {
    id: 'MARS-POS-05',
    ticker: 'AAPL-18SEP26-240-P',
    underlier: 'AAPL',
    assetClass: 'EQUITY',
    instrumentType: 'VANILLA_OPTION',
    counterparty: 'GOLDMAN_SACHS',
    side: 'BUY',
    notionalUsd: 35000000,
    maturity: '2026-09-18',
    strike: 240,
    basePrice: 228,
    marketPrice: 224,
    unrealizedPnl: 620000,
    pvCleanUsd: 2140000,
    pvDirtyUsd: 2155000,
    greeks: {
      delta: -0.38,
      gamma: 0.000095,
      vega: 34100,
      theta: -5400,
      rho: -3100,
      vanna: 0.0012,
      volga: 0.0015,
      charm: 0.0003,
      dv01: -310,
      cs01: 0,
    },
    simmRiskWeight: 0.25,
    imContributionUsd: 1750000,
  },
  {
    id: 'MARS-POS-06',
    ticker: 'EURUSD-15AUG26-1.12-DNT',
    underlier: 'EUR/USD',
    assetClass: 'FX',
    instrumentType: 'BARRIER_OPTION',
    counterparty: 'WINTERMUTE',
    side: 'BUY',
    notionalUsd: 50000000,
    maturity: '2026-08-15',
    strike: 1.12,
    basePrice: 1.085,
    marketPrice: 1.092,
    unrealizedPnl: 340000,
    pvCleanUsd: 1420000,
    pvDirtyUsd: 1428000,
    greeks: {
      delta: 0.22,
      gamma: 0.00014,
      vega: 26800,
      theta: -3800,
      rho: 14000,
      vanna: 0.0009,
      volga: 0.0008,
      charm: -0.0002,
      dv01: 1400,
      cs01: 0,
    },
    simmRiskWeight: 0.07,
    imContributionUsd: 1050000,
  },
  {
    id: 'MARS-POS-07',
    ticker: 'SOL-PERP-CROSS-20X',
    underlier: 'SOL/USD',
    assetClass: 'CRYPTO',
    instrumentType: 'PERP_FUTURE',
    counterparty: 'BINANCE_INSTITUTIONAL',
    side: 'BUY',
    notionalUsd: 18000000,
    maturity: 'PERPETUAL',
    basePrice: 148.5,
    marketPrice: 154.2,
    unrealizedPnl: 690800,
    pvCleanUsd: 690800,
    pvDirtyUsd: 690800,
    greeks: {
      delta: 1.0,
      gamma: 0.0,
      vega: 0,
      theta: -1800,
      rho: 0,
      vanna: 0.0,
      volga: 0.0,
      charm: 0.0,
      dv01: 0,
      cs01: 0,
    },
    simmRiskWeight: 0.75,
    imContributionUsd: 2700000,
  },
];

const SEED_STRESS_SCENARIOS: MarsStressScenario[] = [
  {
    id: 'SCEN-01',
    name: '2008 Global Financial Crisis Liquidity Freeze',
    description: 'Catastrophic flight to safety: equity markets crash, rates slashed to zero, CDS spreads blow out, and volatility spikes to record highs.',
    historicalPeriod: 'Sep-Nov 2008 Lehman Collapse',
    shocks: {
      spotShockPct: -35.0,
      volShockPts: 30.0,
      ratesShockBps: -175.0,
      creditShockBps: 380.0,
      fxShockPct: -8.0,
    },
    portfolioPnlUsd: -8940000,
    portfolioPnlPct: -11.2,
    worstAssetClass: 'CRYPTO',
    worstCounterparty: 'CITADEL_SECURITIES',
    marginCallTriggered: true,
    capitalShortfallUsd: 3450000,
  },
  {
    id: 'SCEN-02',
    name: 'March 2020 COVID-19 Liquidity Shock',
    description: 'Synchronized cross-asset selloff with massive margin calls across OTC derivatives clearing and extreme volatility expansion.',
    historicalPeriod: 'Feb-Mar 2020 Pandemic Panic',
    shocks: {
      spotShockPct: -28.0,
      volShockPts: 28.0,
      ratesShockBps: -120.0,
      creditShockBps: 260.0,
      fxShockPct: -5.5,
    },
    portfolioPnlUsd: -6210000,
    portfolioPnlPct: -7.8,
    worstAssetClass: 'CRYPTO',
    worstCounterparty: 'BINANCE_INSTITUTIONAL',
    marginCallTriggered: true,
    capitalShortfallUsd: 1820000,
  },
  {
    id: 'SCEN-03',
    name: 'Persistent Inflation & Hawkish Rate Shock',
    description: 'Central banks aggressively hike benchmark rates +200bps, steepening short curves and driving broad valuation compression.',
    historicalPeriod: '2022 Fed Tightening Cycle',
    shocks: {
      spotShockPct: -14.0,
      volShockPts: 10.0,
      ratesShockBps: 200.0,
      creditShockBps: 110.0,
      fxShockPct: 4.0,
    },
    portfolioPnlUsd: 2150000,
    portfolioPnlPct: 2.7,
    worstAssetClass: 'EQUITY',
    worstCounterparty: 'MORGAN_STANLEY',
    marginCallTriggered: false,
    capitalShortfallUsd: 0,
  },
  {
    id: 'SCEN-04',
    name: 'Crypto Market Flash Depeg & Basis Blowout',
    description: 'Systemic liquidation cascade in digital assets; spot crashes -45%, perpetual basis inverts, and implied vol surpasses 100%.',
    historicalPeriod: 'May 2022 Terra/Luna & FTX Cascades',
    shocks: {
      spotShockPct: -45.0,
      volShockPts: 42.0,
      ratesShockBps: -15.0,
      creditShockBps: 80.0,
      fxShockPct: -2.0,
    },
    portfolioPnlUsd: -12450000,
    portfolioPnlPct: -15.6,
    worstAssetClass: 'CRYPTO',
    worstCounterparty: 'CITADEL_SECURITIES',
    marginCallTriggered: true,
    capitalShortfallUsd: 5900000,
  },
  {
    id: 'SCEN-05',
    name: 'Coordinated Central Bank Quantitative Easing',
    description: 'Aggressive dovish monetary stimulus; rate cuts, equity risk-on rotation, and severe compression of implied volatilities.',
    historicalPeriod: 'Post-2020 QE Expansion',
    shocks: {
      spotShockPct: 18.0,
      volShockPts: -12.0,
      ratesShockBps: -75.0,
      creditShockBps: -65.0,
      fxShockPct: 3.5,
    },
    portfolioPnlUsd: 7850000,
    portfolioPnlPct: 9.8,
    worstAssetClass: 'RATES',
    worstCounterparty: 'GOLDMAN_SACHS',
    marginCallTriggered: false,
    capitalShortfallUsd: 0,
  },
];

class BloombergMarsService {
  private state: BloombergMarsState;
  private listeners: Array<(state: BloombergMarsState) => void> = [];
  private intervalId: any = null;

  constructor() {
    this.state = this.buildInitialState();
    this.startStreaming();
  }

  private buildInitialState(): BloombergMarsState {
    const positions = [...SEED_POSITIONS];
    const totalNotional = positions.reduce((acc, p) => acc + p.notionalUsd, 0);
    const totalPv = positions.reduce((acc, p) => acc + p.pvCleanUsd, 0);
    const totalPnl = positions.reduce((acc, p) => acc + p.unrealizedPnl, 0);

    const grossImPreNetting = positions.reduce((acc, p) => acc + p.imContributionUsd, 0);
    // ISDA SIMM portfolio correlation netting provides ~40.5% savings
    const netSimmIm = Math.round(grossImPreNetting * 0.595);
    const nettingSavingsPct = 40.5;

    const xvaBreakdown: MarsXvaItem[] = [
      {
        type: 'CVA',
        label: 'Credit Valuation Adjustment (CVA)',
        description: 'Expected loss from counterparty default across uncollateralized exposure curves.',
        amountUsd: 482000,
        percentageOfNotionalBps: 1.35,
        direction: 'CHARGE',
        riskSensitivityDriver: 'Counterparty Hazard Rates & Bilateral Credit Spreads',
      },
      {
        type: 'DVA',
        label: 'Debit Valuation Adjustment (DVA)',
        description: 'Expected benefit of own-default risk applied to negative marked-to-market positions.',
        amountUsd: 215000,
        percentageOfNotionalBps: 0.60,
        direction: 'BENEFIT',
        riskSensitivityDriver: 'Nexus Desk Own CDS Spread Curve',
      },
      {
        type: 'FVA',
        label: 'Funding Valuation Adjustment (FVA)',
        description: 'Cost and benefit of uncollateralized funding spread over OIS/SOFR benchmark.',
        amountUsd: 310000,
        percentageOfNotionalBps: 0.87,
        direction: 'CHARGE',
        riskSensitivityDriver: 'Treasury Term Borrowing Spread vs SOFR',
      },
      {
        type: 'MVA',
        label: 'Margin Valuation Adjustment (MVA)',
        description: 'Cumulative financing cost of posting regulatory ISDA SIMM initial margin over trade life.',
        amountUsd: 265000,
        percentageOfNotionalBps: 0.74,
        direction: 'CHARGE',
        riskSensitivityDriver: 'Initial Margin Term Profile & HQLA Carry Drag',
      },
      {
        type: 'KVA',
        label: 'Capital Valuation Adjustment (KVA)',
        description: 'Cost of capital allocated to support FRTB / Basel III regulatory capital requirements.',
        amountUsd: 185000,
        percentageOfNotionalBps: 0.52,
        direction: 'CHARGE',
        riskSensitivityDriver: 'Basel III Output Floor & CVA VaR Capital Charge',
      },
    ];

    const totalXvaNetUsd = xvaBreakdown.reduce((acc, item) => {
      return item.direction === 'CHARGE' ? acc + item.amountUsd : acc - item.amountUsd;
    }, 0);

    const simmByClass = this.calculateSimmByClass(positions);
    const simmByCounterparty = this.calculateSimmByCounterparty(positions);
    const portfolioGreeks = this.calculatePortfolioGreeks(positions);

    const initialWhatIfTrade: MarsWhatIfTrade = {
      underlier: 'BTC/USD',
      assetClass: 'CRYPTO',
      instrumentType: 'VANILLA_OPTION',
      side: 'SELL',
      notionalUsd: 15000000,
      strike: 70000,
      maturityMonths: 3,
      counterparty: 'GOLDMAN_SACHS',
    };

    const initialWhatIfResult = this.calculateWhatIfImpact(
      positions,
      initialWhatIfTrade,
      netSimmIm,
      totalXvaNetUsd
    );

    return {
      positions,
      selectedPositionId: positions[0].id,
      activeSubTab: 'ENTERPRISE_GREEKS',
      filterAssetClass: 'ALL',
      filterCounterparty: 'ALL',
      totalPortfolioNotionalUsd: totalNotional,
      totalPortfolioPvUsd: totalPv,
      totalPortfolioUnrealizedPnlUsd: totalPnl,
      totalSimmInitialMarginUsd: netSimmIm,
      totalSimmGrossPreNettingUsd: grossImPreNetting,
      portfolioNettingSavingsPct: nettingSavingsPct,
      totalXvaNetUsd,
      xvaBreakdown,
      simmByClass,
      simmByCounterparty,
      portfolioGreeks,
      stressScenarios: SEED_STRESS_SCENARIOS,
      activeScenarioId: SEED_STRESS_SCENARIOS[0].id,
      customSpotShockPct: 0,
      customVolShockPts: 0,
      customRatesShockBps: 0,
      customCreditShockBps: 0,
      whatIfTrade: initialWhatIfTrade,
      whatIfResult: initialWhatIfResult,
      isStreaming: true,
    };
  }

  private calculatePortfolioGreeks(positions: MarsPosition[]): MarsGreeks {
    return positions.reduce(
      (acc, pos) => {
        const factor = (pos.notionalUsd / 1000000) * (pos.side === 'BUY' ? 1 : -1);
        return {
          delta: acc.delta + pos.greeks.delta * factor,
          gamma: acc.gamma + pos.greeks.gamma * factor,
          vega: acc.vega + pos.greeks.vega * (pos.side === 'BUY' ? 1 : -1),
          theta: acc.theta + pos.greeks.theta * (pos.side === 'BUY' ? 1 : -1),
          rho: acc.rho + pos.greeks.rho * (pos.side === 'BUY' ? 1 : -1),
          vanna: acc.vanna + pos.greeks.vanna * factor,
          volga: acc.volga + pos.greeks.volga * factor,
          charm: acc.charm + pos.greeks.charm * factor,
          dv01: acc.dv01 + pos.greeks.dv01,
          cs01: acc.cs01 + pos.greeks.cs01,
        };
      },
      {
        delta: 0,
        gamma: 0,
        vega: 0,
        theta: 0,
        rho: 0,
        vanna: 0,
        volga: 0,
        charm: 0,
        dv01: 0,
        cs01: 0,
      }
    );
  }

  private calculateSimmByClass(positions: MarsPosition[]): MarsSimmRiskClassBreakdown[] {
    const classes: MarsAssetClass[] = ['RATES', 'CREDIT', 'EQUITY', 'COMMODITY', 'FX', 'CRYPTO'];

    return classes.map((rc) => {
      const classPositions = positions.filter((p) => p.assetClass === rc);
      const grossSens = classPositions.reduce((acc, p) => acc + p.notionalUsd * p.simmRiskWeight, 0);
      const grossVega = classPositions.reduce((acc, p) => acc + Math.abs(p.greeks.vega) * 10, 0);
      const grossPreNetting = classPositions.reduce((acc, p) => acc + p.imContributionUsd, 0);

      // SIMM intra-bucket correlation netting
      const netDelta = Math.round(grossSens * 0.72);
      const netVega = Math.round(grossVega * 0.65);
      const curvature = Math.round((netDelta + netVega) * 0.12);
      const totalMargin = Math.round(grossPreNetting * 0.68);
      const diversification = grossPreNetting - totalMargin;

      return {
        riskClass: rc,
        grossDeltaSensUsd: grossSens,
        netDeltaMarginUsd: netDelta,
        grossVegaSensUsd: grossVega,
        netVegaMarginUsd: netVega,
        curvatureMarginUsd: curvature,
        totalClassMarginUsd: totalMargin,
        diversificationBenefitUsd: Math.max(0, diversification),
      };
    });
  }

  private calculateSimmByCounterparty(positions: MarsPosition[]): MarsCounterpartySimm[] {
    const cpData: Record<MarsCounterparty, { name: string; rating: string; threshold: number; posted: number }> = {
      GOLDMAN_SACHS: { name: 'Goldman Sachs International', rating: 'A1/A+', threshold: 10000000, posted: 4200000 },
      JPMORGAN: { name: 'J.P. Morgan Securities LLC', rating: 'Aa2/AA-', threshold: 12000000, posted: 3600000 },
      CITADEL_SECURITIES: { name: 'Citadel Securities Institutional', rating: 'A2/A', threshold: 8000000, posted: 3800000 },
      MORGAN_STANLEY: { name: 'Morgan Stanley Capital Services', rating: 'A1/A+', threshold: 9000000, posted: 2100000 },
      BINANCE_INSTITUTIONAL: { name: 'Binance Custody & Prime', rating: 'Prime/Tier-1', threshold: 5000000, posted: 2700000 },
      WINTERMUTE: { name: 'Wintermute Trading Ltd', rating: 'Tier-1 Algo MM', threshold: 6000000, posted: 1200000 },
    };

    const cps = Object.keys(cpData) as MarsCounterparty[];

    return cps.map((cp) => {
      const cpPos = positions.filter((p) => p.counterparty === cp);
      const totalNotional = cpPos.reduce((acc, p) => acc + p.notionalUsd, 0);
      const grossIm = cpPos.reduce((acc, p) => acc + p.imContributionUsd, 0);
      const nettedIm = Math.round(grossIm * 0.62);
      const efficiency = grossIm > 0 ? Math.round(((grossIm - nettedIm) / grossIm) * 100) : 0;
      const buffer = Math.max(0, cpData[cp].threshold - nettedIm);

      return {
        counterparty: cp,
        counterpartyName: cpData[cp].name,
        rating: cpData[cp].rating,
        totalPositionsCount: cpPos.length,
        totalGrossNotionalUsd: totalNotional,
        grossImUsd: grossIm,
        nettedImUsd: nettedIm,
        nettingEfficiencyPct: efficiency,
        collateralPostedUsd: cpData[cp].posted,
        collateralThresholdUsd: cpData[cp].threshold,
        marginCallBufferUsd: buffer,
      };
    });
  }

  private calculateWhatIfImpact(
    positions: MarsPosition[],
    trade: MarsWhatIfTrade,
    currentTotalIm: number,
    currentXva: number
  ): MarsWhatIfResult {
    // Check if the trade hedges existing inventory
    const existingSameUnderlier = positions.filter((p) => p.underlier === trade.underlier);
    const netExistingDelta = existingSameUnderlier.reduce(
      (acc, p) => acc + p.greeks.delta * (p.side === 'BUY' ? 1 : -1),
      0
    );

    const tradeEstimatedDelta = (trade.side === 'BUY' ? 0.5 : -0.5) * (trade.notionalUsd / 1000000);
    // If trade delta is opposite to net existing delta, it acts as a hedge!
    const isHedging = (netExistingDelta > 0 && tradeEstimatedDelta < 0) || (netExistingDelta < 0 && tradeEstimatedDelta > 0);

    const baseTradeIm = trade.notionalUsd * 0.065;
    const deltaIm = isHedging ? -Math.round(baseTradeIm * 0.45) : Math.round(baseTradeIm * 0.72);
    const newTotalIm = Math.max(1000000, currentTotalIm + deltaIm);

    const deltaXva = Math.round((trade.notionalUsd / 1000000) * 1250 * (isHedging ? -0.8 : 1.2));
    const newXva = Math.max(100000, currentXva + deltaXva);

    return {
      currentTotalImUsd: currentTotalIm,
      newTotalImUsd: newTotalIm,
      deltaImUsd: deltaIm,
      isMarginHedging: isHedging,
      currentXvaUsd: currentXva,
      newXvaUsd: newXva,
      deltaXvaUsd: deltaXva,
      deltaGreeks: {
        delta: Math.round(tradeEstimatedDelta * 100) / 100,
        gamma: Math.round((trade.side === 'BUY' ? 0.00004 : -0.00004) * 100000) / 100000,
        vega: Math.round((trade.side === 'BUY' ? 1 : -1) * (trade.notionalUsd / 1000000) * 1800),
        theta: Math.round((trade.side === 'BUY' ? -1 : 1) * (trade.notionalUsd / 1000000) * 450),
        dv01: trade.assetClass === 'RATES' ? (trade.side === 'BUY' ? 5200 : -5200) : 0,
      },
    };
  }

  public getState(): BloombergMarsState {
    return this.state;
  }

  public subscribe(listener: (state: BloombergMarsState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.state));
  }

  public setActiveSubTab(tab: BloombergMarsState['activeSubTab']) {
    this.state.activeSubTab = tab;
    soundService.playClick();
    this.notify();
  }

  public setSelectedPositionId(id: string) {
    this.state.selectedPositionId = id;
    soundService.playClick();
    this.notify();
  }

  public setFilterAssetClass(ac: BloombergMarsState['filterAssetClass']) {
    this.state.filterAssetClass = ac;
    soundService.playClick();
    this.notify();
  }

  public setFilterCounterparty(cp: BloombergMarsState['filterCounterparty']) {
    this.state.filterCounterparty = cp;
    soundService.playClick();
    this.notify();
  }

  public setActiveScenarioId(scenarioId: string) {
    this.state.activeScenarioId = scenarioId;
    soundService.playClick();
    this.notify();
  }

  public setCustomShocks(spotPct: number, volPts: number, ratesBps: number, creditBps: number) {
    this.state.customSpotShockPct = spotPct;
    this.state.customVolShockPts = volPts;
    this.state.customRatesShockBps = ratesBps;
    this.state.customCreditShockBps = creditBps;
    this.notify();
  }

  public updateWhatIfTrade(partialTrade: Partial<MarsWhatIfTrade>) {
    this.state.whatIfTrade = {
      ...this.state.whatIfTrade,
      ...partialTrade,
    };
    this.state.whatIfResult = this.calculateWhatIfImpact(
      this.state.positions,
      this.state.whatIfTrade,
      this.state.totalSimmInitialMarginUsd,
      this.state.totalXvaNetUsd
    );
    this.notify();
  }

  public commitWhatIfTrade(): MarsPosition {
    const trade = this.state.whatIfTrade;
    const newPosId = `MARS-OTC-${Date.now().toString().slice(-4)}`;
    const newTicker = `${trade.underlier.replace('/', '')}-${trade.instrumentType}-${trade.strike || 'ATM'}`;

    const newPosition: MarsPosition = {
      id: newPosId,
      ticker: newTicker,
      underlier: trade.underlier,
      assetClass: trade.assetClass,
      instrumentType: trade.instrumentType,
      counterparty: trade.counterparty,
      side: trade.side,
      notionalUsd: trade.notionalUsd,
      maturity: `${trade.maturityMonths}M Forward`,
      strike: trade.strike,
      basePrice: 65000,
      marketPrice: 65000,
      unrealizedPnl: 0,
      pvCleanUsd: trade.side === 'BUY' ? trade.notionalUsd * 0.05 : -trade.notionalUsd * 0.05,
      pvDirtyUsd: trade.side === 'BUY' ? trade.notionalUsd * 0.051 : -trade.notionalUsd * 0.051,
      greeks: {
        delta: trade.side === 'BUY' ? 0.48 : -0.48,
        gamma: 0.00002,
        vega: trade.side === 'BUY' ? 24000 : -24000,
        theta: trade.side === 'BUY' ? -4200 : 4200,
        rho: 1800,
        vanna: 0.0011,
        volga: 0.0009,
        charm: -0.0002,
        dv01: trade.assetClass === 'RATES' ? 1200 : 0,
        cs01: 0,
      },
      simmRiskWeight: 0.55,
      imContributionUsd: Math.round(trade.notionalUsd * 0.055),
    };

    this.state.positions = [newPosition, ...this.state.positions];
    this.state.totalPortfolioNotionalUsd += newPosition.notionalUsd;
    this.state.totalSimmInitialMarginUsd = this.state.whatIfResult.newTotalImUsd;
    this.state.totalXvaNetUsd = this.state.whatIfResult.newXvaUsd;
    this.state.simmByClass = this.calculateSimmByClass(this.state.positions);
    this.state.simmByCounterparty = this.calculateSimmByCounterparty(this.state.positions);
    this.state.portfolioGreeks = this.calculatePortfolioGreeks(this.state.positions);

    // Recalculate what-if
    this.state.whatIfResult = this.calculateWhatIfImpact(
      this.state.positions,
      this.state.whatIfTrade,
      this.state.totalSimmInitialMarginUsd,
      this.state.totalXvaNetUsd
    );

    soundService.playOrderPlaced();
    this.notify();
    return newPosition;
  }

  public toggleStreaming() {
    this.state.isStreaming = !this.state.isStreaming;
    if (this.state.isStreaming) {
      this.startStreaming();
    } else {
      this.stopStreaming();
    }
    soundService.playClick();
    this.notify();
  }

  private startStreaming() {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => {
      if (!this.state.isStreaming) return;
      // Gentle jitter on live positions
      this.state.positions = this.state.positions.map((p) => {
        const jitterPct = (Math.random() - 0.49) * 0.002;
        const newMktPrice = Math.max(0.01, p.marketPrice * (1 + jitterPct));
        const newPnl = p.unrealizedPnl + (newMktPrice - p.marketPrice) * (p.notionalUsd / 65000);
        return {
          ...p,
          marketPrice: newMktPrice,
          unrealizedPnl: Math.round(newPnl),
        };
      });

      this.state.totalPortfolioUnrealizedPnlUsd = this.state.positions.reduce(
        (acc, p) => acc + p.unrealizedPnl,
        0
      );
      this.notify();
    }, 2800);
  }

  private stopStreaming() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const bloombergMarsService = new BloombergMarsService();
