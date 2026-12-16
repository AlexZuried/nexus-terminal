import {
  VenueFundingRate,
  BasisArbOpportunity,
  LiquidationCluster,
  OIDivergenceItem,
} from '../types';

export class DerivativesIntelService {
  private static instance: DerivativesIntelService;

  public static getInstance(): DerivativesIntelService {
    if (!DerivativesIntelService.instance) {
      DerivativesIntelService.instance = new DerivativesIntelService();
    }
    return DerivativesIntelService.instance;
  }

  // --- 1. Cross-Venue Funding Rates ---
  public getVenueFundingRates(symbol: string = 'BTCUSDT', currentBtcPrice: number = 68450): VenueFundingRate[] {
    const venues: Array<VenueFundingRate['venue']> = [
      'Binance',
      'Bybit',
      'OKX',
      'Hyperliquid',
      'dYdX',
      'Deribit',
    ];

    // Seed realistic variations based on actual market microstructures
    const venueOffsets: Record<VenueFundingRate['venue'], { rateMult: number; oiBase: number; basisBpsOffset: number }> = {
      Binance: { rateMult: 1.0, oiBase: 4850000000, basisBpsOffset: 1.2 },
      Bybit: { rateMult: 1.15, oiBase: 3620000000, basisBpsOffset: 1.8 },
      OKX: { rateMult: 0.92, oiBase: 2450000000, basisBpsOffset: 0.9 },
      Hyperliquid: { rateMult: 1.35, oiBase: 1180000000, basisBpsOffset: 2.6 },
      dYdX: { rateMult: 0.85, oiBase: 420000000, basisBpsOffset: -0.4 },
      Deribit: { rateMult: 1.05, oiBase: 890000000, basisBpsOffset: 1.4 },
    };

    const baseRate8h = 0.00012; // 0.012% per 8 hours (typical moderate bull market baseline)

    return venues.map((venue) => {
      const cfg = venueOffsets[venue];
      const rate8h = +(baseRate8h * cfg.rateMult).toFixed(6);
      const rateAnnualized = +(rate8h * 3 * 365).toFixed(4); // 8h * 3 times a day * 365 days
      const predictedRate8h = +(rate8h * (1 + (Math.sin(venue.length) * 0.15))).toFixed(6);
      const basisBps = +(cfg.basisBpsOffset + Math.random() * 0.4).toFixed(2);
      const perpPrice = +(currentBtcPrice * (1 + basisBps / 10000)).toFixed(2);

      return {
        venue,
        symbol,
        rate8h,
        rateAnnualized,
        nextFundingCountdown: '03h 42m',
        predictedRate8h,
        openInterestUsd: cfg.oiBase,
        markPrice: perpPrice,
        indexPrice: currentBtcPrice,
        basisBps,
      };
    });
  }

  // --- 2. Multi-Asset Funding Heatmap Matrix ---
  public getMultiAssetFundingMatrix(): Array<{
    symbol: string;
    binanceRate: number;
    bybitRate: number;
    okxRate: number;
    hyperliquidRate: number;
    dydxRate: number;
    deribitRate: number;
    avgRateAnn: number;
    spreadRangeBps: number;
    bias: 'HOT_LONG_PAYING' | 'NEUTRAL' | 'INVERTED_SHORT_PAYING';
  }> {
    const assets = [
      { sym: 'BTCUSDT', b: 0.00012, by: 0.000138, ok: 0.00011, hl: 0.000162, dy: 0.000102, de: 0.000126 },
      { sym: 'ETHUSDT', b: 0.000105, by: 0.000122, ok: 0.000098, hl: 0.000145, dy: 0.000092, de: 0.000112 },
      { sym: 'SOLUSDT', b: 0.000185, by: 0.00021, ok: 0.000172, hl: 0.000265, dy: 0.00016, de: 0.000195 },
      { sym: 'BNBUSDT', b: 0.000085, by: 0.000092, ok: 0.00008, hl: 0.00011, dy: 0.000078, de: 0.000088 },
      { sym: 'DOGEUSDT', b: 0.00024, by: 0.000285, ok: 0.00022, hl: 0.00034, dy: 0.00021, de: 0.00025 },
      { sym: 'AVAXUSDT', b: 0.00013, by: 0.000145, ok: 0.000125, hl: 0.00018, dy: 0.000115, de: 0.000135 },
      { sym: 'SUIUSDT', b: 0.00031, by: 0.00036, ok: 0.00029, hl: 0.00042, dy: 0.00027, de: 0.00032 },
    ];

    return assets.map((a) => {
      const rates = [a.b, a.by, a.ok, a.hl, a.dy, a.de];
      const avg8h = rates.reduce((acc, v) => acc + v, 0) / rates.length;
      const avgRateAnn = +(avg8h * 3 * 365 * 100).toFixed(2);
      const minRate = Math.min(...rates);
      const maxRate = Math.max(...rates);
      const spreadRangeBps = +((maxRate - minRate) * 10000).toFixed(2);

      let bias: 'HOT_LONG_PAYING' | 'NEUTRAL' | 'INVERTED_SHORT_PAYING' = 'NEUTRAL';
      if (avgRateAnn > 18) bias = 'HOT_LONG_PAYING';
      else if (avgRateAnn < 0) bias = 'INVERTED_SHORT_PAYING';

      return {
        symbol: a.sym,
        binanceRate: +(a.b * 100).toFixed(4),
        bybitRate: +(a.by * 100).toFixed(4),
        okxRate: +(a.ok * 100).toFixed(4),
        hyperliquidRate: +(a.hl * 100).toFixed(4),
        dydxRate: +(a.dy * 100).toFixed(4),
        deribitRate: +(a.de * 100).toFixed(4),
        avgRateAnn,
        spreadRangeBps,
        bias,
      };
    });
  }

  // --- 3. Cash & Carry Basis Arbitrage Screener ---
  public getBasisArbitrageOpportunities(currentBtcPrice: number = 68450): BasisArbOpportunity[] {
    return [
      {
        id: 'arb-sui-hl-binance',
        symbol: 'SUI',
        spotVenue: 'Binance Spot',
        perpVenue: 'Hyperliquid Perp',
        spotPrice: 3.42,
        perpPrice: 3.428,
        basisSpreadBps: 23.4,
        annualizedCarryYield: 46.0,
        strategy: 'CASH_AND_CARRY',
        estMonthlyIncomePer100k: 3833,
        riskRating: 'LOW',
        capitalRequiredUsd: 10000,
      },
      {
        id: 'arb-doge-bybit-binance',
        symbol: 'DOGE',
        spotVenue: 'Binance Spot',
        perpVenue: 'Bybit Perp',
        spotPrice: 0.1742,
        perpPrice: 0.1745,
        basisSpreadBps: 17.2,
        annualizedCarryYield: 31.2,
        strategy: 'CASH_AND_CARRY',
        estMonthlyIncomePer100k: 2600,
        riskRating: 'LOW',
        capitalRequiredUsd: 15000,
      },
      {
        id: 'arb-sol-hl-okx',
        symbol: 'SOL',
        spotVenue: 'OKX Spot',
        perpVenue: 'Hyperliquid Perp',
        spotPrice: 182.4,
        perpPrice: 182.72,
        basisSpreadBps: 17.5,
        annualizedCarryYield: 29.0,
        strategy: 'CASH_AND_CARRY',
        estMonthlyIncomePer100k: 2416,
        riskRating: 'LOW',
        capitalRequiredUsd: 25000,
      },
      {
        id: 'arb-btc-bybit-binance',
        symbol: 'BTC',
        spotVenue: 'Binance Spot',
        perpVenue: 'Bybit Perp',
        spotPrice: currentBtcPrice,
        perpPrice: +(currentBtcPrice * 1.0008).toFixed(2),
        basisSpreadBps: 8.0,
        annualizedCarryYield: 15.1,
        strategy: 'CASH_AND_CARRY',
        estMonthlyIncomePer100k: 1258,
        riskRating: 'LOW',
        capitalRequiredUsd: 50000,
      },
      {
        id: 'arb-eth-hl-deribit',
        symbol: 'ETH',
        spotVenue: 'Deribit Spot',
        perpVenue: 'Hyperliquid Perp',
        spotPrice: 3520.0,
        perpPrice: 3523.5,
        basisSpreadBps: 9.9,
        annualizedCarryYield: 15.9,
        strategy: 'CASH_AND_CARRY',
        estMonthlyIncomePer100k: 1325,
        riskRating: 'LOW',
        capitalRequiredUsd: 30000,
      },
    ];
  }

  // --- 4. Global Liquidation Clusters ---
  public getLiquidationClusters(currentPrice: number = 68450): LiquidationCluster[] {
    // Generate calculated clusters around current price
    const deltas = [
      // Short liquidations above current price
      { pct: 0.8, notional: 42000000, lev: '100x' as const },
      { pct: 1.5, notional: 78000000, lev: '50x' as const },
      { pct: 2.4, notional: 145000000, lev: '50x' as const },
      { pct: 3.8, notional: 220000000, lev: '25x' as const },
      { pct: 5.5, notional: 185000000, lev: '20x' as const },
      { pct: 7.8, notional: 95000000, lev: '10x' as const },
      { pct: 10.5, notional: 60000000, lev: '5x' as const },
    ];

    const shortClusters: LiquidationCluster[] = deltas.map((d) => {
      const price = +(currentPrice * (1 + d.pct / 100)).toFixed(0);
      return {
        price,
        notionalUsd: d.notional,
        side: 'SHORT_LIQ',
        intensityPct: Math.min(100, Math.round((d.notional / 250000000) * 100)),
        distancePct: d.pct,
        dominantLeverage: d.lev,
      };
    });

    const longDeltas = [
      // Long liquidations below current price
      { pct: -0.7, notional: 54000000, lev: '100x' as const },
      { pct: -1.4, notional: 98000000, lev: '50x' as const },
      { pct: -2.2, notional: 168000000, lev: '50x' as const },
      { pct: -3.5, notional: 285000000, lev: '25x' as const },
      { pct: -5.2, notional: 210000000, lev: '20x' as const },
      { pct: -7.5, notional: 110000000, lev: '10x' as const },
      { pct: -10.2, notional: 75000000, lev: '5x' as const },
    ];

    const longClusters: LiquidationCluster[] = longDeltas.map((d) => {
      const price = +(currentPrice * (1 + d.pct / 100)).toFixed(0);
      return {
        price,
        notionalUsd: d.notional,
        side: 'LONG_LIQ',
        intensityPct: Math.min(100, Math.round((d.notional / 250000000) * 100)),
        distancePct: Math.abs(d.pct),
        dominantLeverage: d.lev,
      };
    });

    return [...shortClusters.reverse(), ...longClusters];
  }

  // --- 5. Open Interest Delta vs CVD Divergence Scanner ---
  public getOIDivergenceScan(): OIDivergenceItem[] {
    return [
      {
        symbol: 'BTCUSDT',
        lastPrice: 68450,
        priceChange24hPct: 2.85,
        openInterestUsd: 14850000000,
        oiChange24hPct: 6.4,
        cvdDelta24h: 324000000,
        regime: 'AGGRESSIVE_ACCUMULATION',
        signalConfidence: 94,
        institutionalBias: 'BULLISH',
        description:
          'Price expanding alongside massive open interest injection (+6.4%) and positive net taker CVD. Aggressive institutional long buildup.',
      },
      {
        symbol: 'SOLUSDT',
        lastPrice: 182.4,
        priceChange24hPct: 5.4,
        openInterestUsd: 2840000000,
        oiChange24hPct: -4.2,
        cvdDelta24h: 185000000,
        regime: 'SHORT_SQUEEZE',
        signalConfidence: 89,
        institutionalBias: 'BULLISH',
        description:
          'Price spiking (+5.4%) while open interest drops (-4.2%). Classic short squeeze where trapped bear positions are forced to buy to cover.',
      },
      {
        symbol: 'ETHUSDT',
        lastPrice: 3520,
        priceChange24hPct: 0.15,
        openInterestUsd: 8200000000,
        oiChange24hPct: 5.8,
        cvdDelta24h: 210000000,
        regime: 'ABSORPTION_TRAP',
        signalConfidence: 91,
        institutionalBias: 'NEUTRAL_ABSORBED',
        description:
          'Aggressive market taker buys (CVD +$210M) with OI expanding (+5.8%), but price is stalled flat. Passive limit iceberg sellers absorbing buying flow.',
      },
      {
        symbol: 'DOGEUSDT',
        lastPrice: 0.1742,
        priceChange24hPct: -3.8,
        openInterestUsd: 940000000,
        oiChange24hPct: -7.5,
        cvdDelta24h: -115000000,
        regime: 'LONG_UNWINDING',
        signalConfidence: 86,
        institutionalBias: 'BEARISH',
        description:
          'Sharp decline in price and heavy drop in open interest (-7.5%). Over-leveraged long positions de-risking and cutting losses.',
      },
      {
        symbol: 'SUIUSDT',
        lastPrice: 3.42,
        priceChange24hPct: 8.9,
        openInterestUsd: 650000000,
        oiChange24hPct: 14.8,
        cvdDelta24h: 92000000,
        regime: 'AGGRESSIVE_ACCUMULATION',
        signalConfidence: 96,
        institutionalBias: 'BULLISH',
        description:
          'Parabolic momentum with +14.8% fresh leverage entering the market. Strongest relative momentum leader across all venues.',
      },
    ];
  }
}

export const derivativesIntelService = DerivativesIntelService.getInstance();
