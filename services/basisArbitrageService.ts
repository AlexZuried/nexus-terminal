import { 
  BasisOpportunity, 
  FundingCarryOpportunity, 
  TermStructureCurvePoint, 
  BasisBasketPosition, 
  BasisArbitrageState 
} from '../types';
import { soundService } from './soundService';

export class BasisArbitrageService {
  private static instance: BasisArbitrageService;

  private state: BasisArbitrageState;
  private listeners: Array<() => void> = [];
  private tickInterval: any = null;

  public static getInstance(): BasisArbitrageService {
    if (!BasisArbitrageService.instance) {
      BasisArbitrageService.instance = new BasisArbitrageService();
    }
    return BasisArbitrageService.instance;
  }

  constructor() {
    this.state = {
      activeBaskets: [
        {
          id: 'BASKET-BTC-DEC26',
          name: 'BTC Cash & Carry (Dec 2026 Contango)',
          strategyType: 'CALENDAR_BASIS',
          asset: 'BTC',
          entryTimestamp: Date.now() - 14 * 86400000,
          notionalUsd: 500000,
          longLeg: {
            venue: 'Binance Spot',
            instrument: 'BTC/USDT',
            entryPrice: 63850,
            currentPrice: 64280,
            size: 7.83,
          },
          shortLeg: {
            venue: 'Deribit Delivery',
            instrument: 'BTC-25DEC26',
            entryPrice: 69200,
            currentPrice: 69420,
            size: 7.83,
          },
          netDelta: 0.002, // virtually flat
          entryBasisApr: 11.2,
          currentBasisApr: 10.8,
          accumulatedYieldUsd: 4890.50,
          markToMarketPnlUsd: 420.00,
          totalPnlUsd: 5310.50,
          status: 'ACTIVE',
        },
        {
          id: 'BASKET-ETH-PERP-CARRY',
          name: 'ETH Delta-Neutral Perp Carry',
          strategyType: 'PERP_FUNDING_CARRY',
          asset: 'ETH',
          entryTimestamp: Date.now() - 6 * 86400000,
          notionalUsd: 250000,
          longLeg: {
            venue: 'Coinbase Prime',
            instrument: 'ETH/USD',
            entryPrice: 3410,
            currentPrice: 3465,
            size: 73.31,
          },
          shortLeg: {
            venue: 'Hyperliquid L1',
            instrument: 'ETH-PERP',
            entryPrice: 3412,
            currentPrice: 3466,
            size: 73.31,
          },
          netDelta: -0.001,
          entryBasisApr: 15.8,
          currentBasisApr: 14.9,
          accumulatedYieldUsd: 1420.80,
          markToMarketPnlUsd: -95.00,
          totalPnlUsd: 1325.80,
          status: 'ACTIVE',
        },
      ],
      opportunities: [
        {
          id: 'OPP-BTC-DEC26',
          asset: 'BTC',
          spotVenue: 'Binance Global Spot',
          futuresVenue: 'Deribit Delivery',
          futuresExpiry: '25-DEC-26',
          dte: 88,
          spotPrice: 64280,
          futuresPrice: 66320,
          basisUsd: 2040,
          basisPct: 3.17,
          annualizedAprPct: 13.16,
          netAprPct: 11.95,
          regime: 'CONTANGO',
          estBorrowCostPct: 1.21,
          depthCapacityUsd: 12500000,
        },
        {
          id: 'OPP-ETH-DEC26',
          asset: 'ETH',
          spotVenue: 'Coinbase Prime',
          futuresVenue: 'OKX Quarterly',
          futuresExpiry: '25-DEC-26',
          dte: 88,
          spotPrice: 3465,
          futuresPrice: 3592,
          basisUsd: 127,
          basisPct: 3.66,
          annualizedAprPct: 15.19,
          netAprPct: 13.75,
          regime: 'CONTANGO',
          estBorrowCostPct: 1.44,
          depthCapacityUsd: 8200000,
        },
        {
          id: 'OPP-SOL-DEC26',
          asset: 'SOL',
          spotVenue: 'Bybit Spot',
          futuresVenue: 'Binance Futures',
          futuresExpiry: '25-DEC-26',
          dte: 88,
          spotPrice: 154.20,
          futuresPrice: 161.40,
          basisUsd: 7.20,
          basisPct: 4.67,
          annualizedAprPct: 19.38,
          netAprPct: 17.10,
          regime: 'CONTANGO',
          estBorrowCostPct: 2.28,
          depthCapacityUsd: 4500000,
        },
        {
          id: 'OPP-BTC-MAR27',
          asset: 'BTC',
          spotVenue: 'Binance Global Spot',
          futuresVenue: 'Deribit Delivery',
          futuresExpiry: '26-MAR-27',
          dte: 178,
          spotPrice: 64280,
          futuresPrice: 68150,
          basisUsd: 3870,
          basisPct: 6.02,
          annualizedAprPct: 12.34,
          netAprPct: 11.10,
          regime: 'CONTANGO',
          estBorrowCostPct: 1.24,
          depthCapacityUsd: 18000000,
        },
        {
          id: 'OPP-SUI-DEC26',
          asset: 'SUI',
          spotVenue: 'OKX Spot',
          futuresVenue: 'OKX Delivery',
          futuresExpiry: '25-DEC-26',
          dte: 88,
          spotPrice: 1.84,
          futuresPrice: 1.94,
          basisUsd: 0.10,
          basisPct: 5.43,
          annualizedAprPct: 22.54,
          netAprPct: 19.80,
          regime: 'CONTANGO',
          estBorrowCostPct: 2.74,
          depthCapacityUsd: 2100000,
        },
      ],
      carryOpportunities: [
        {
          id: 'CARRY-SOL-HYPER',
          asset: 'SOL',
          spotVenue: 'Coinbase Prime',
          perpVenue: 'Hyperliquid L1',
          spotPrice: 154.20,
          perpPrice: 154.32,
          current8hFundingRatePct: 0.0215,
          predicted8hFundingRatePct: 0.0240,
          annualizedFundingAprPct: 23.54,
          netCarryAprPct: 21.20,
          countdownSeconds: 14220,
          historical7dAvgAprPct: 21.80,
          oiUsd: 94500000,
        },
        {
          id: 'CARRY-ETH-BYBIT',
          asset: 'ETH',
          spotVenue: 'Binance Spot',
          perpVenue: 'Bybit Unified',
          spotPrice: 3465,
          perpPrice: 3466.8,
          current8hFundingRatePct: 0.0142,
          predicted8hFundingRatePct: 0.0155,
          annualizedFundingAprPct: 15.55,
          netCarryAprPct: 14.10,
          countdownSeconds: 14220,
          historical7dAvgAprPct: 16.20,
          oiUsd: 420000000,
        },
        {
          id: 'CARRY-BTC-BINANCE',
          asset: 'BTC',
          spotVenue: 'Coinbase Prime',
          perpVenue: 'Binance Perpetual',
          spotPrice: 64280,
          perpPrice: 64295,
          current8hFundingRatePct: 0.0118,
          predicted8hFundingRatePct: 0.0125,
          annualizedFundingAprPct: 12.92,
          netCarryAprPct: 11.80,
          countdownSeconds: 14220,
          historical7dAvgAprPct: 13.40,
          oiUsd: 1850000000,
        },
        {
          id: 'CARRY-AVAX-OKX',
          asset: 'AVAX',
          spotVenue: 'Bybit Spot',
          perpVenue: 'OKX Perp',
          spotPrice: 28.40,
          perpPrice: 28.46,
          current8hFundingRatePct: 0.0185,
          predicted8hFundingRatePct: 0.0195,
          annualizedFundingAprPct: 20.25,
          netCarryAprPct: 17.90,
          countdownSeconds: 14220,
          historical7dAvgAprPct: 19.10,
          oiUsd: 38000000,
        },
      ],
      termStructure: {
        BTC: [
          { expiry: '7D', dte: 7, spotPrice: 64280, futuresPrice: 64450, basisApr: 13.78, annualizedVol: 48.2 },
          { expiry: '30D', dte: 30, spotPrice: 64280, futuresPrice: 64980, basisApr: 13.23, annualizedVol: 51.5 },
          { expiry: '90D', dte: 90, spotPrice: 64280, futuresPrice: 66380, basisApr: 13.15, annualizedVol: 54.1 },
          { expiry: '180D', dte: 180, spotPrice: 64280, futuresPrice: 68250, basisApr: 12.45, annualizedVol: 56.8 },
          { expiry: '270D', dte: 270, spotPrice: 64280, futuresPrice: 70150, basisApr: 12.10, annualizedVol: 58.2 },
        ],
        ETH: [
          { expiry: '7D', dte: 7, spotPrice: 3465, futuresPrice: 3476, basisApr: 16.54, annualizedVol: 58.4 },
          { expiry: '30D', dte: 30, spotPrice: 3465, futuresPrice: 3512, basisApr: 16.48, annualizedVol: 61.2 },
          { expiry: '90D', dte: 90, spotPrice: 3465, futuresPrice: 3604, basisApr: 15.95, annualizedVol: 63.8 },
          { expiry: '180D', dte: 180, spotPrice: 3465, futuresPrice: 3740, basisApr: 15.22, annualizedVol: 66.1 },
        ],
        SOL: [
          { expiry: '7D', dte: 7, spotPrice: 154.20, futuresPrice: 154.85, basisApr: 21.95, annualizedVol: 72.5 },
          { expiry: '30D', dte: 30, spotPrice: 154.20, futuresPrice: 156.90, basisApr: 21.32, annualizedVol: 75.8 },
          { expiry: '90D', dte: 90, spotPrice: 154.20, futuresPrice: 162.20, basisApr: 20.78, annualizedVol: 78.4 },
        ],
      },
      totalNotionalAllocatedUsd: 750000,
      totalAccumulatedFundingYieldUsd: 6311.30,
      blendedAnnualizedYieldPct: 12.43,
      aggregateNetDelta: 0.001,
    };

    this.recomputeTotals();
    this.startLiveSimulation();
  }

  public getState(): BasisArbitrageState {
    return this.state;
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  private notify(): void {
    this.listeners.forEach(cb => cb());
  }

  private recomputeTotals(): void {
    const active = this.state.activeBaskets.filter(b => b.status === 'ACTIVE');
    const totalNotional = active.reduce((sum, b) => sum + b.notionalUsd, 0);
    const totalYield = active.reduce((sum, b) => sum + b.accumulatedYieldUsd, 0);
    const netDelta = active.reduce((sum, b) => sum + b.netDelta, 0);

    let weightedApr = 0;
    if (totalNotional > 0) {
      weightedApr = active.reduce((sum, b) => sum + b.currentBasisApr * (b.notionalUsd / totalNotional), 0);
    }

    this.state.totalNotionalAllocatedUsd = totalNotional;
    this.state.totalAccumulatedFundingYieldUsd = totalYield;
    this.state.blendedAnnualizedYieldPct = parseFloat(weightedApr.toFixed(2));
    this.state.aggregateNetDelta = parseFloat(netDelta.toFixed(4));
  }

  public deployBasisOpportunity(oppId: string, customNotional: number = 100000): BasisBasketPosition | null {
    const opp = this.state.opportunities.find(o => o.id === oppId);
    if (!opp) return null;

    const size = customNotional / opp.spotPrice;
    const newBasket: BasisBasketPosition = {
      id: `BASKET-${opp.asset}-${Date.now().toString().slice(-4)}`,
      name: `${opp.asset} Basis (${opp.futuresExpiry})`,
      strategyType: 'CALENDAR_BASIS',
      asset: opp.asset,
      entryTimestamp: Date.now(),
      notionalUsd: customNotional,
      longLeg: {
        venue: opp.spotVenue,
        instrument: `${opp.asset}/USDT`,
        entryPrice: opp.spotPrice,
        currentPrice: opp.spotPrice,
        size: parseFloat(size.toFixed(4)),
      },
      shortLeg: {
        venue: opp.futuresVenue,
        instrument: `${opp.asset}-${opp.futuresExpiry}`,
        entryPrice: opp.futuresPrice,
        currentPrice: opp.futuresPrice,
        size: parseFloat(size.toFixed(4)),
      },
      netDelta: 0.000,
      entryBasisApr: opp.netAprPct,
      currentBasisApr: opp.netAprPct,
      accumulatedYieldUsd: 0.00,
      markToMarketPnlUsd: 0.00,
      totalPnlUsd: 0.00,
      status: 'ACTIVE',
    };

    this.state.activeBaskets.unshift(newBasket);
    this.recomputeTotals();
    soundService.playOrderFilled();
    this.notify();
    return newBasket;
  }

  public deployCarryOpportunity(carryId: string, customNotional: number = 100000): BasisBasketPosition | null {
    const opp = this.state.carryOpportunities.find(c => c.id === carryId);
    if (!opp) return null;

    const size = customNotional / opp.spotPrice;
    const newBasket: BasisBasketPosition = {
      id: `BASKET-CARRY-${opp.asset}-${Date.now().toString().slice(-4)}`,
      name: `${opp.asset} Delta-Neutral Perp Carry`,
      strategyType: 'PERP_FUNDING_CARRY',
      asset: opp.asset,
      entryTimestamp: Date.now(),
      notionalUsd: customNotional,
      longLeg: {
        venue: opp.spotVenue,
        instrument: `${opp.asset}/USDT`,
        entryPrice: opp.spotPrice,
        currentPrice: opp.spotPrice,
        size: parseFloat(size.toFixed(4)),
      },
      shortLeg: {
        venue: opp.perpVenue,
        instrument: `${opp.asset}-PERP`,
        entryPrice: opp.perpPrice,
        currentPrice: opp.perpPrice,
        size: parseFloat(size.toFixed(4)),
      },
      netDelta: 0.000,
      entryBasisApr: opp.netCarryAprPct,
      currentBasisApr: opp.netCarryAprPct,
      accumulatedYieldUsd: 0.00,
      markToMarketPnlUsd: 0.00,
      totalPnlUsd: 0.00,
      status: 'ACTIVE',
    };

    this.state.activeBaskets.unshift(newBasket);
    this.recomputeTotals();
    soundService.playOrderFilled();
    this.notify();
    return newBasket;
  }

  public rebalanceBasketDelta(basketId: string): void {
    const basket = this.state.activeBaskets.find(b => b.id === basketId);
    if (!basket) return;

    basket.netDelta = 0.000;
    basket.shortLeg.size = basket.longLeg.size;
    this.recomputeTotals();
    soundService.playClick();
    this.notify();
  }

  public closeBasket(basketId: string): void {
    const basket = this.state.activeBaskets.find(b => b.id === basketId);
    if (!basket) return;

    basket.status = 'CLOSED';
    this.recomputeTotals();
    soundService.playPanicFlatten();
    this.notify();
  }

  private startLiveSimulation(): void {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      if (this.listeners.length === 0) return;
      // 1. Update countdowns
      this.state.carryOpportunities.forEach(co => {
        co.countdownSeconds = co.countdownSeconds <= 1 ? 28800 : co.countdownSeconds - 1;
      });

      // 2. Accumulate micro-yield on active baskets
      this.state.activeBaskets.forEach(b => {
        if (b.status === 'ACTIVE') {
          // Approx $0.05 to $0.40 yield increment per 2 seconds based on notional and APR
          const yieldSec = (b.notionalUsd * (b.currentBasisApr / 100)) / (365 * 86400) * 2;
          b.accumulatedYieldUsd = parseFloat((b.accumulatedYieldUsd + yieldSec).toFixed(2));
          b.totalPnlUsd = parseFloat((b.accumulatedYieldUsd + b.markToMarketPnlUsd).toFixed(2));

          // Random slight price jiggle
          const jiggle = (Math.random() - 0.49) * 0.0003;
          b.longLeg.currentPrice = parseFloat((b.longLeg.currentPrice * (1 + jiggle)).toFixed(2));
          b.shortLeg.currentPrice = parseFloat((b.shortLeg.currentPrice * (1 + jiggle * 0.98)).toFixed(2));
        }
      });

      this.recomputeTotals();
      this.notify();
    }, 2000);
  }
}

export const basisArbitrageService = BasisArbitrageService.getInstance();
