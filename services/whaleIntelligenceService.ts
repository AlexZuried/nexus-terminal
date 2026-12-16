import {
  WhaleTransferEvent,
  CexReserveFlow,
  SmartMoneyPositioningIndex,
  WhaleClusterPriceBand,
} from '../types';

export class WhaleIntelligenceService {
  private static instance: WhaleIntelligenceService;
  private listeners: Array<(event: WhaleTransferEvent) => void> = [];
  private liveEvents: WhaleTransferEvent[] = [];
  private timer: any = null;

  public static getInstance(): WhaleIntelligenceService {
    if (!WhaleIntelligenceService.instance) {
      WhaleIntelligenceService.instance = new WhaleIntelligenceService();
    }
    return WhaleIntelligenceService.instance;
  }

  constructor() {
    this.initInitialEvents();
    this.startStreamingSimulation();
  }

  private initInitialEvents() {
    const now = Date.now();
    this.liveEvents = [
      {
        id: 'WH-8902',
        timestamp: now - 1000 * 35,
        blockchain: 'BTC',
        symbol: 'BTCUSDT',
        amount: 2840,
        amountUsd: 238986000,
        fromLabel: 'Coinbase Prime Custody',
        fromType: 'CEX_COLD',
        toLabel: 'Unknown Institutional Cold Vault',
        toType: 'WHALE_WALLET',
        direction: 'OUTFLOW_FROM_CEX',
        txHash: '3a8f9c...4b12e8',
        alertLevel: 'MEGA_WHALE',
      },
      {
        id: 'WH-8901',
        timestamp: now - 1000 * 120,
        blockchain: 'ETH',
        symbol: 'ETHUSDT',
        amount: 32500,
        amountUsd: 86840000,
        fromLabel: 'Galaxy Digital Treasury',
        fromType: 'TREASURY',
        toLabel: 'Binance Hot Wallet',
        toType: 'CEX_HOT',
        direction: 'INFLOW_TO_CEX',
        txHash: '0x992b...e041cd',
        alertLevel: 'MEGA_WHALE',
      },
      {
        id: 'WH-8900',
        timestamp: now - 1000 * 240,
        blockchain: 'SOL',
        symbol: 'SOLUSDT',
        amount: 145000,
        amountUsd: 22156000,
        fromLabel: 'Kraken OTC Desk',
        fromType: 'MARKET_MAKER',
        toLabel: 'Wintermute Arbitrage',
        toType: 'MARKET_MAKER',
        direction: 'OTC_TRANSFER',
        txHash: '5Knm7...pQ99z',
        alertLevel: 'NOTABLE',
      },
      {
        id: 'WH-8899',
        timestamp: now - 1000 * 380,
        blockchain: 'BTC',
        symbol: 'BTCUSDT',
        amount: 750,
        amountUsd: 63112500,
        fromLabel: 'Unknown Mega Whale (0x334...)',
        fromType: 'WHALE_WALLET',
        toLabel: 'Binance Institutional Deposit',
        toType: 'CEX_HOT',
        direction: 'INFLOW_TO_CEX',
        txHash: 'e7102b...ff28a1',
        alertLevel: 'MEGA_WHALE',
      },
      {
        id: 'WH-8898',
        timestamp: now - 1000 * 520,
        blockchain: 'SUI',
        symbol: 'SUIUSDT',
        amount: 4500000,
        amountUsd: 15390000,
        fromLabel: 'OKX Hot Wallet',
        fromType: 'CEX_HOT',
        toLabel: 'Ecosystem Staking Vault',
        toType: 'TREASURY',
        direction: 'OUTFLOW_FROM_CEX',
        txHash: '0x882a...cc9011',
        alertLevel: 'NOTABLE',
      },
      {
        id: 'WH-8897',
        timestamp: now - 1000 * 680,
        blockchain: 'ETH',
        symbol: 'ETHUSDT',
        amount: 18200,
        amountUsd: 48630400,
        fromLabel: 'Binance Cold Storage',
        fromType: 'CEX_COLD',
        toLabel: 'Binance Internal Clearing',
        toType: 'CEX_HOT',
        direction: 'INTERNAL_SWEEP',
        txHash: '0xfe01...12c8aa',
        alertLevel: 'INFO',
      },
      {
        id: 'WH-8896',
        timestamp: now - 1000 * 850,
        blockchain: 'AVAX',
        symbol: 'AVAXUSDT',
        amount: 420000,
        amountUsd: 11928000,
        fromLabel: 'Institutional Liquidity Fund',
        fromType: 'MARKET_MAKER',
        toLabel: 'Coinbase Custody',
        toType: 'CEX_COLD',
        direction: 'OTC_TRANSFER',
        txHash: '0x17c0...bb6219',
        alertLevel: 'NOTABLE',
      },
      {
        id: 'WH-8895',
        timestamp: now - 1000 * 1020,
        blockchain: 'BTC',
        symbol: 'BTCUSDT',
        amount: 1200,
        amountUsd: 100980000,
        fromLabel: 'Bitfinex Cold Vault',
        fromType: 'CEX_COLD',
        toLabel: 'Unknown Multi-Sig Custody',
        toType: 'WHALE_WALLET',
        direction: 'OUTFLOW_FROM_CEX',
        txHash: '9a77e...4c82b',
        alertLevel: 'MEGA_WHALE',
      },
    ];
  }

  private startStreamingSimulation() {
    if (this.timer) clearInterval(this.timer);

    const candidates = [
      { chain: 'BTC' as const, symbol: 'BTCUSDT', baseAmt: 850, mult: 84150, from: 'Coinbase Prime', to: 'Cold Storage Vault', dir: 'OUTFLOW_FROM_CEX' as const },
      { chain: 'ETH' as const, symbol: 'ETHUSDT', baseAmt: 12500, mult: 2670, from: 'Binance Hot Wallet', to: 'Lido Staking Contract', dir: 'OUTFLOW_FROM_CEX' as const },
      { chain: 'SOL' as const, symbol: 'SOLUSDT', baseAmt: 95000, mult: 152, from: 'Unknown Whale', to: 'Kraken Institutional', dir: 'INFLOW_TO_CEX' as const },
      { chain: 'BTC' as const, symbol: 'BTCUSDT', baseAmt: 1450, mult: 84150, from: 'Jump Trading Vault', to: 'OKX Deposit', dir: 'INFLOW_TO_CEX' as const },
      { chain: 'SUI' as const, symbol: 'SUIUSDT', baseAmt: 2800000, mult: 3.42, from: 'Binance Hot Wallet', to: 'Unknown Whale', dir: 'OUTFLOW_FROM_CEX' as const },
      { chain: 'ETH' as const, symbol: 'ETHUSDT', baseAmt: 8400, mult: 2670, from: 'Wintermute Arbitrage', to: 'Coinbase Custody', dir: 'OTC_TRANSFER' as const },
    ];

    this.timer = setInterval(() => {
      if (this.listeners.length === 0) return;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const jitter = 0.8 + Math.random() * 0.5;
      const amount = Math.round(pick.baseAmt * jitter);
      const amountUsd = Math.round(amount * pick.mult);
      const isMega = amountUsd >= 50000000;
      const isNotable = amountUsd >= 10000000;

      const newEvent: WhaleTransferEvent = {
        id: `WH-${Math.floor(10000 + Math.random() * 90000)}`,
        timestamp: Date.now(),
        blockchain: pick.chain,
        symbol: pick.symbol,
        amount,
        amountUsd,
        fromLabel: pick.from,
        fromType: pick.dir === 'INFLOW_TO_CEX' ? 'WHALE_WALLET' : 'CEX_HOT',
        toLabel: pick.to,
        toType: pick.dir === 'OUTFLOW_FROM_CEX' ? 'WHALE_WALLET' : 'CEX_HOT',
        direction: pick.dir,
        txHash: `${Math.random().toString(16).substring(2, 8)}...${Math.random().toString(16).substring(2, 8)}`,
        alertLevel: isMega ? 'MEGA_WHALE' : isNotable ? 'NOTABLE' : 'INFO',
      };

      this.liveEvents = [newEvent, ...this.liveEvents.slice(0, 49)];
      this.listeners.forEach((cb) => {
        try {
          cb(newEvent);
        } catch (e) {
          console.warn('Whale listener error', e);
        }
      });
    }, 7500);
  }

  public getLiveWhaleTransfers(): WhaleTransferEvent[] {
    return this.liveEvents;
  }

  public subscribe(cb: (event: WhaleTransferEvent) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  // --- 2. CEX Net Reserve Inflow & Outflow Matrix ---
  public getCexReserveFlows(): CexReserveFlow[] {
    return [
      {
        asset: 'BTC',
        exchange: 'Binance',
        netInflow24hUsd: -418200000, // $418M Outflow (Accumulation)
        netInflow24hCoins: -4970,
        totalReserveCoins: 532100,
        totalReserveUsd: 44776215000,
        trend7d: 'ACCUMULATION',
      },
      {
        asset: 'BTC',
        exchange: 'Coinbase',
        netInflow24hUsd: -624000000, // $624M Outflow (Institutional Custody Accumulation)
        netInflow24hCoins: -7415,
        totalReserveCoins: 812400,
        totalReserveUsd: 68363460000,
        trend7d: 'ACCUMULATION',
      },
      {
        asset: 'BTC',
        exchange: 'OKX',
        netInflow24hUsd: +82500000, // Inflow (Slight Spot Selling Pressure)
        netInflow24hCoins: +980,
        totalReserveCoins: 138200,
        totalReserveUsd: 11629530000,
        trend7d: 'NEUTRAL',
      },
      {
        asset: 'ETH',
        exchange: 'Binance',
        netInflow24hUsd: -188400000,
        netInflow24hCoins: -70560,
        totalReserveCoins: 3850000,
        totalReserveUsd: 10279500000,
        trend7d: 'ACCUMULATION',
      },
      {
        asset: 'ETH',
        exchange: 'Coinbase',
        netInflow24hUsd: -245000000,
        netInflow24hCoins: -91760,
        totalReserveCoins: 5640000,
        totalReserveUsd: 15058800000,
        trend7d: 'ACCUMULATION',
      },
      {
        asset: 'SOL',
        exchange: 'Binance',
        netInflow24hUsd: +45200000,
        netInflow24hCoins: +297360,
        totalReserveCoins: 14200000,
        totalReserveUsd: 2158400000,
        trend7d: 'DEPLETION',
      },
      {
        asset: 'SOL',
        exchange: 'Kraken',
        netInflow24hUsd: -68100000,
        netInflow24hCoins: -448000,
        totalReserveCoins: 6800000,
        totalReserveUsd: 1033600000,
        trend7d: 'ACCUMULATION',
      },
    ];
  }

  // --- 3. Smart Money Positioning Index (SMPI) ---
  public getSmartMoneyIndex(): SmartMoneyPositioningIndex {
    return {
      score: 78.4, // Strong Smart Money Accumulation
      regime: 'AGGRESSIVE_SMART_MONEY_ACCUMULATION',
      retailVsWhaleRatio: 0.38, // 38% Retail vs 62% Whales net volume
      topWhalesHoldingPct: 64.2,
      weeklyDivergenceBps: +312,
      summary:
        'Tier-1 market makers and corporate treasuries are actively draining exchange spot reserves into cold storage. Net CEX outflows reached -$1.28B over the past 24 hours, presenting high structural support against short-term sell cascades.',
    };
  }

  // --- 4. Whale Realized Price Bands & Floor Density ---
  public getWhaleClusterPriceBands(symbol: string = 'BTCUSDT', currentPrice: number = 84150): WhaleClusterPriceBand[] {
    const isEth = symbol.includes('ETH');
    const isSol = symbol.includes('SOL');

    let base = currentPrice;
    let realizedPrice = base * 0.74; // Historical whale aggregate cost basis
    let floor = +(base * 0.94).toFixed(2); // Heavy resting limit bids & OTC bid wall
    let ceiling = +(base * 1.08).toFixed(2); // Institutional profit-taking zone

    if (isEth) {
      realizedPrice = base * 0.78;
      floor = +(base * 0.93).toFixed(2);
      ceiling = +(base * 1.09).toFixed(2);
    } else if (isSol) {
      realizedPrice = base * 0.65;
      floor = +(base * 0.91).toFixed(2);
      ceiling = +(base * 1.12).toFixed(2);
    }

    const distFloor = +(((base - floor) / base) * 100).toFixed(2);
    const distCeil = +(((ceiling - base) / base) * 100).toFixed(2);

    return [
      {
        symbol,
        currentPrice: base,
        realizedWhalePrice: +realizedPrice.toFixed(2),
        heavyAccumulationFloor: floor,
        heavyDistributionCeiling: ceiling,
        currentDistanceToFloorPct: distFloor,
        distanceToCeilingPct: distCeil,
        notionalAtFloorUsd: isEth ? 890000000 : isSol ? 340000000 : 3420000000,
        whaleConvictionRating: 'HIGH_SUPPORT',
      },
    ];
  }
}

export const whaleIntelligenceService = WhaleIntelligenceService.getInstance();
