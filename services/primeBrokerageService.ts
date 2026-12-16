import { 
  VenueMarginAccount, 
  CollateralAsset, 
  SubAccountDesk, 
  MarginTransferSweep, 
  BilateralSettlementNetting 
} from '../types';
import { soundService } from './soundService';

export class PrimeBrokerageService {
  private static instance: PrimeBrokerageService;

  private totalCreditLineUsd = 25000000; // $25M Master Prime Credit Line
  private venueAccounts: VenueMarginAccount[] = [];
  private collateralAssets: CollateralAsset[] = [];
  private subAccountDesks: SubAccountDesk[] = [];
  private transferSweeps: MarginTransferSweep[] = [];
  private bilateralNettings: BilateralSettlementNetting[] = [];
  private listeners: Array<() => void> = [];
  private tickInterval: any = null;

  public static getInstance(): PrimeBrokerageService {
    if (!PrimeBrokerageService.instance) {
      PrimeBrokerageService.instance = new PrimeBrokerageService();
    }
    return PrimeBrokerageService.instance;
  }

  constructor() {
    this.initData();
    this.startStreamingSimulation();
  }

  private initData() {
    this.venueAccounts = [
      {
        venueId: 'binance-prime',
        name: 'Binance Global Prime',
        totalEquityUsd: 5850000,
        usedMarginUsd: 2650000,
        availableMarginUsd: 3200000,
        marginUtilizationPct: 45.3,
        status: 'HEALTHY',
        creditLineAllocatedUsd: 8000000,
        latencyMs: 12.4,
      },
      {
        venueId: 'okx-institutional',
        name: 'OKX Multi-Currency',
        totalEquityUsd: 3420000,
        usedMarginUsd: 1820000,
        availableMarginUsd: 1600000,
        marginUtilizationPct: 53.2,
        status: 'HEALTHY',
        creditLineAllocatedUsd: 5000000,
        latencyMs: 18.2,
      },
      {
        venueId: 'bybit-unified',
        name: 'Bybit Unified Margin',
        totalEquityUsd: 2750000,
        usedMarginUsd: 1980000,
        availableMarginUsd: 770000,
        marginUtilizationPct: 72.0,
        status: 'WARNING',
        creditLineAllocatedUsd: 4000000,
        latencyMs: 15.6,
      },
      {
        venueId: 'coinbase-prime',
        name: 'Coinbase Custody & Prime',
        totalEquityUsd: 4200000,
        usedMarginUsd: 620000,
        availableMarginUsd: 3580000,
        marginUtilizationPct: 14.8,
        status: 'HEALTHY',
        creditLineAllocatedUsd: 5000000,
        latencyMs: 26.5,
      },
      {
        venueId: 'deribit-options',
        name: 'Deribit Portfolio Margin',
        totalEquityUsd: 1850000,
        usedMarginUsd: 920000,
        availableMarginUsd: 930000,
        marginUtilizationPct: 49.7,
        status: 'HEALTHY',
        creditLineAllocatedUsd: 2500000,
        latencyMs: 22.0,
      },
      {
        venueId: 'hyperliquid-l1',
        name: 'Hyperliquid Cross L1',
        totalEquityUsd: 980000,
        usedMarginUsd: 410000,
        availableMarginUsd: 570000,
        marginUtilizationPct: 41.8,
        status: 'HEALTHY',
        creditLineAllocatedUsd: 1500000,
        latencyMs: 10.5,
      },
    ];

    this.collateralAssets = [
      {
        asset: 'USDC',
        balance: 6250000,
        marketPriceUsd: 1.0,
        grossValueUsd: 6250000,
        haircutPct: 2.0,
        borrowPowerUsd: 6125000,
        tier: 'TIER_1_SOVEREIGN',
      },
      {
        asset: 'USDT',
        balance: 4100000,
        marketPriceUsd: 1.0,
        grossValueUsd: 4100000,
        haircutPct: 2.0,
        borrowPowerUsd: 4018000,
        tier: 'TIER_1_SOVEREIGN',
      },
      {
        asset: 'BTC',
        balance: 65.4,
        marketPriceUsd: 64250,
        grossValueUsd: 4201950,
        haircutPct: 10.0,
        borrowPowerUsd: 3781755,
        tier: 'TIER_1_SOVEREIGN',
      },
      {
        asset: 'ETH',
        balance: 840.0,
        marketPriceUsd: 2645,
        grossValueUsd: 2221800,
        haircutPct: 15.0,
        borrowPowerUsd: 1888530,
        tier: 'TIER_2_MAJOR',
      },
      {
        asset: 'SOL',
        balance: 8500.0,
        marketPriceUsd: 154.5,
        grossValueUsd: 1313250,
        haircutPct: 25.0,
        borrowPowerUsd: 984937,
        tier: 'TIER_2_MAJOR',
      },
      {
        asset: 'AVAX',
        balance: 34000.0,
        marketPriceUsd: 28.4,
        grossValueUsd: 965600,
        haircutPct: 40.0,
        borrowPowerUsd: 579360,
        tier: 'TIER_3_LIQUID',
      },
    ];

    this.subAccountDesks = [
      {
        id: 'desk-stat-arb',
        name: 'Quantitative StatArb Desk',
        strategy: 'Multi-Asset Cointegrated Pairs',
        allocatedCreditUsd: 6000000,
        currentExposureUsd: 3850000,
        marginHealthPct: 82.4,
        varCap1dUsd: 350000,
        currentVar1dUsd: 184000,
        status: 'ACTIVE',
      },
      {
        id: 'desk-basis-cash',
        name: 'Basis Carry & Funding Desk',
        strategy: 'Delta-Neutral Cash & Carry',
        allocatedCreditUsd: 8000000,
        currentExposureUsd: 5200000,
        marginHealthPct: 89.1,
        varCap1dUsd: 200000,
        currentVar1dUsd: 72000,
        status: 'ACTIVE',
      },
      {
        id: 'desk-vol-options',
        name: 'Volatility & Gamma Desk',
        strategy: 'VRP Harvest & Gamma Scalping',
        allocatedCreditUsd: 4500000,
        currentExposureUsd: 2950000,
        marginHealthPct: 76.5,
        varCap1dUsd: 400000,
        currentVar1dUsd: 265000,
        status: 'ACTIVE',
      },
      {
        id: 'desk-treasury',
        name: 'Treasury & Liquidity Buffer',
        strategy: 'Sovereign Cash & Yield Sweeps',
        allocatedCreditUsd: 6500000,
        currentExposureUsd: 1200000,
        marginHealthPct: 98.2,
        varCap1dUsd: 100000,
        currentVar1dUsd: 18000,
        status: 'ACTIVE',
      },
    ];

    this.transferSweeps = [
      {
        id: 'sweep-tx-98214',
        sourceVenue: 'Coinbase Custody & Prime',
        targetVenue: 'Bybit Unified Margin',
        amountUsd: 750000,
        timestamp: Date.now() - 3600000 * 2,
        status: 'SETTLED',
        txHash: '0x8f2a1b94...e381c9',
      },
      {
        id: 'sweep-tx-98215',
        sourceVenue: 'Binance Global Prime',
        targetVenue: 'OKX Multi-Currency',
        amountUsd: 500000,
        timestamp: Date.now() - 3600000 * 5,
        status: 'SETTLED',
        txHash: '0x3c7e42d1...b9021a',
      },
    ];

    this.bilateralNettings = [
      {
        id: 'net-cycle-01',
        counterparty: 'Wintermute Trading OTC',
        grossVolumeUsd: 48500000,
        netSettlementUsd: 12400000,
        compressionRatioPct: 74.4,
        settlementCycle: 'T+0_ATOMIC',
        status: 'VERIFIED_ON_CHAIN',
      },
      {
        id: 'net-cycle-02',
        counterparty: 'FalconX Prime Liquidity',
        grossVolumeUsd: 32400000,
        netSettlementUsd: 8900000,
        compressionRatioPct: 72.5,
        settlementCycle: 'T+0_ATOMIC',
        status: 'VERIFIED_ON_CHAIN',
      },
      {
        id: 'net-cycle-03',
        counterparty: 'Jane Street Digital',
        grossVolumeUsd: 26800000,
        netSettlementUsd: 6100000,
        compressionRatioPct: 77.2,
        settlementCycle: 'T+1_DAILY',
        status: 'PENDING',
      },
    ];
  }

  private startStreamingSimulation() {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      if (this.listeners.length === 0) return;
      // Dynamic margin utilization fluctuation
      this.venueAccounts = this.venueAccounts.map((v) => {
        const deltaUsed = (Math.random() - 0.49) * 15000;
        const newUsed = Math.max(100000, v.usedMarginUsd + deltaUsed);
        const newAvail = Math.max(0, v.totalEquityUsd - newUsed);
        const newUtil = parseFloat(((newUsed / v.totalEquityUsd) * 100).toFixed(1));
        const status = newUtil >= 80 ? 'CRITICAL' : newUtil >= 65 ? 'WARNING' : 'HEALTHY';

        return {
          ...v,
          usedMarginUsd: parseFloat(newUsed.toFixed(0)),
          availableMarginUsd: parseFloat(newAvail.toFixed(0)),
          marginUtilizationPct: newUtil,
          status,
          latencyMs: parseFloat(Math.max(8, v.latencyMs + (Math.random() - 0.5) * 1.2).toFixed(1)),
        };
      });

      this.notifyListeners();
    }, 2500);
  }

  public getVenueAccounts(): VenueMarginAccount[] {
    return this.venueAccounts;
  }

  public getCollateralAssets(): CollateralAsset[] {
    return this.collateralAssets;
  }

  public getSubAccountDesks(): SubAccountDesk[] {
    return this.subAccountDesks;
  }

  public getTransferSweeps(): MarginTransferSweep[] {
    return this.transferSweeps;
  }

  public getBilateralNettings(): BilateralSettlementNetting[] {
    return this.bilateralNettings;
  }

  public getTotalCreditLine(): number {
    return this.totalCreditLineUsd;
  }

  public executeAtomicMarginSweep(sourceVenueId: string, targetVenueId: string, amountUsd: number): MarginTransferSweep | null {
    const source = this.venueAccounts.find((v) => v.venueId === sourceVenueId);
    const target = this.venueAccounts.find((v) => v.venueId === targetVenueId);

    if (!source || !target || source.availableMarginUsd < amountUsd) {
      return null;
    }

    // Execute atomic balance rebalance
    source.totalEquityUsd -= amountUsd;
    source.availableMarginUsd -= amountUsd;
    source.marginUtilizationPct = parseFloat(((source.usedMarginUsd / source.totalEquityUsd) * 100).toFixed(1));

    target.totalEquityUsd += amountUsd;
    target.availableMarginUsd += amountUsd;
    target.marginUtilizationPct = parseFloat(((target.usedMarginUsd / target.totalEquityUsd) * 100).toFixed(1));

    const newSweep: MarginTransferSweep = {
      id: `sweep-tx-${Date.now().toString().slice(-6)}`,
      sourceVenue: source.name,
      targetVenue: target.name,
      amountUsd,
      timestamp: Date.now(),
      status: 'SETTLED',
      txHash: `0x${Math.random().toString(16).slice(2, 10)}...${Math.random().toString(16).slice(2, 8)}`,
    };

    this.transferSweeps.unshift(newSweep);
    soundService.playOrderFilled();
    this.notifyListeners();
    return newSweep;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l());
  }
}

export const primeBrokerageService = PrimeBrokerageService.getInstance();
