import { 
  VenueId, 
  VenueInfo, 
  ConsolidatedOrderBook, 
  ConsolidatedDepthLevel, 
  RfqMarketMakerQuote, 
  SlicerStrategyType, 
  SlicerExecutionTask, 
  CrossVenueArbitrageRadarItem 
} from '../types';

export const VENUES: Record<VenueId, VenueInfo> = {
  BINANCE: {
    id: 'BINANCE',
    name: 'Binance Global',
    shortCode: 'BNB',
    color: '#FCD535',
    bgBadge: 'bg-amber-400/10 text-amber-400 border-amber-400/30',
    borderBadge: 'border-amber-400/40',
    makerFeeBps: 2.0,
    takerFeeBps: 4.0,
    apiLatencyMs: 14,
    status: 'CONNECTED',
  },
  BYBIT: {
    id: 'BYBIT',
    name: 'Bybit Pro',
    shortCode: 'BYB',
    color: '#FF9F1C',
    bgBadge: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
    borderBadge: 'border-orange-500/40',
    makerFeeBps: 1.5,
    takerFeeBps: 5.5,
    apiLatencyMs: 19,
    status: 'CONNECTED',
  },
  COINBASE: {
    id: 'COINBASE',
    name: 'Coinbase Prime',
    shortCode: 'CB',
    color: '#0052FF',
    bgBadge: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    borderBadge: 'border-blue-600/40',
    makerFeeBps: 4.0,
    takerFeeBps: 6.0,
    apiLatencyMs: 28,
    status: 'CONNECTED',
  },
  OKX: {
    id: 'OKX',
    name: 'OKX Unified',
    shortCode: 'OKX',
    color: '#FFFFFF',
    bgBadge: 'bg-zinc-200/10 text-zinc-200 border-zinc-200/30',
    borderBadge: 'border-zinc-200/40',
    makerFeeBps: 2.0,
    takerFeeBps: 5.0,
    apiLatencyMs: 22,
    status: 'CONNECTED',
  },
  KRAKEN: {
    id: 'KRAKEN',
    name: 'Kraken Pro',
    shortCode: 'KRK',
    color: '#8B5CF6',
    bgBadge: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    borderBadge: 'border-purple-500/40',
    makerFeeBps: 2.5,
    takerFeeBps: 4.5,
    apiLatencyMs: 31,
    status: 'CONNECTED',
  },
  HYPERLIQUID: {
    id: 'HYPERLIQUID',
    name: 'Hyperliquid L1',
    shortCode: 'HL',
    color: '#06B6D4',
    bgBadge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    borderBadge: 'border-cyan-500/40',
    makerFeeBps: 0.0, // Zero maker rebate
    takerFeeBps: 2.5,
    apiLatencyMs: 8,
    status: 'CONNECTED',
  },
};

const VENUE_KEYS: VenueId[] = ['BINANCE', 'BYBIT', 'COINBASE', 'OKX', 'KRAKEN', 'HYPERLIQUID'];

export class LiquidityAggregatorService {
  /**
   * Generates a multi-venue consolidated order book around the midPrice.
   */
  public static generateConsolidatedOrderBook(symbol: string, currentPrice: number): ConsolidatedOrderBook {
    const basePrice = Math.max(0.01, currentPrice);
    const tickSize = basePrice > 1000 ? 0.5 : basePrice > 10 ? 0.01 : 0.0001;
    
    // Simulate slight cross-venue best bid/ask skew
    const venueOffsets: Record<VenueId, { bidSkew: number; askSkew: number }> = {
      BINANCE: { bidSkew: 0.0, askSkew: 0.0 },
      BYBIT: { bidSkew: 0.00008, askSkew: 0.00012 },
      COINBASE: { bidSkew: -0.00015, askSkew: 0.00005 },
      OKX: { bidSkew: 0.00005, askSkew: -0.00008 },
      KRAKEN: { bidSkew: -0.0001, askSkew: 0.00015 },
      HYPERLIQUID: { bidSkew: 0.00012, askSkew: -0.00005 },
    };

    // Calculate Best Bid and Ask across venues
    let bestBid = basePrice * 0.99985;
    let bestBidVenue: VenueId = 'HYPERLIQUID';
    let bestAsk = basePrice * 1.00015;
    let bestAskVenue: VenueId = 'OKX';

    VENUE_KEYS.forEach(v => {
      const vBid = basePrice * (0.99985 + venueOffsets[v].bidSkew);
      const vAsk = basePrice * (1.00015 + venueOffsets[v].askSkew);
      if (vBid > bestBid) {
        bestBid = vBid;
        bestBidVenue = v;
      }
      if (vAsk < bestAsk) {
        bestAsk = vAsk;
        bestAskVenue = v;
      }
    });

    const spreadUsd = Math.max(tickSize, bestAsk - bestBid);
    const spreadBps = (spreadUsd / basePrice) * 10000;

    // Generate 12 consolidated levels of Bids
    const bids: ConsolidatedDepthLevel[] = [];
    let cumulativeBidNotional = 0;
    for (let i = 0; i < 12; i++) {
      const price = bestBid - i * tickSize * (1 + Math.random() * 0.5);
      const activeVenues = VENUE_KEYS.filter(() => Math.random() > 0.35 || i === 0);
      const venueAllocations = (activeVenues.length > 0 ? activeVenues : ['BINANCE' as VenueId]).map(venue => {
        const baseQty = (basePrice > 1000 ? 0.3 : 25) * (1 + i * 0.45) * (0.6 + Math.random() * 0.8);
        return { venue, amount: Number(baseQty.toFixed(4)) };
      });
      const totalAmount = venueAllocations.reduce((acc, curr) => acc + curr.amount, 0);
      const totalNotionalUsd = totalAmount * price;
      cumulativeBidNotional += totalNotionalUsd;

      bids.push({
        price: Number(price.toFixed(2)),
        totalAmount: Number(totalAmount.toFixed(4)),
        totalNotionalUsd: Math.round(totalNotionalUsd),
        cumulativeNotionalUsd: Math.round(cumulativeBidNotional),
        venueAllocations,
      });
    }

    // Generate 12 consolidated levels of Asks
    const asks: ConsolidatedDepthLevel[] = [];
    let cumulativeAskNotional = 0;
    for (let i = 0; i < 12; i++) {
      const price = bestAsk + i * tickSize * (1 + Math.random() * 0.5);
      const activeVenues = VENUE_KEYS.filter(() => Math.random() > 0.35 || i === 0);
      const venueAllocations = (activeVenues.length > 0 ? activeVenues : ['BYBIT' as VenueId]).map(venue => {
        const baseQty = (basePrice > 1000 ? 0.3 : 25) * (1 + i * 0.45) * (0.6 + Math.random() * 0.8);
        return { venue, amount: Number(baseQty.toFixed(4)) };
      });
      const totalAmount = venueAllocations.reduce((acc, curr) => acc + curr.amount, 0);
      const totalNotionalUsd = totalAmount * price;
      cumulativeAskNotional += totalNotionalUsd;

      asks.push({
        price: Number(price.toFixed(2)),
        totalAmount: Number(totalAmount.toFixed(4)),
        totalNotionalUsd: Math.round(totalNotionalUsd),
        cumulativeNotionalUsd: Math.round(cumulativeAskNotional),
        venueAllocations,
      });
    }

    // Dynamic Liquidity Share
    const venueLiquidityShare: Record<VenueId, number> = {
      BINANCE: 34,
      BYBIT: 26,
      COINBASE: 16,
      OKX: 12,
      HYPERLIQUID: 8,
      KRAKEN: 4,
    };

    return {
      symbol,
      timestamp: Date.now(),
      nbbo: {
        bestBid: Number(bestBid.toFixed(2)),
        bestBidVenue,
        bestAsk: Number(bestAsk.toFixed(2)),
        bestAskVenue,
        spreadUsd: Number(spreadUsd.toFixed(2)),
        spreadBps: Number(spreadBps.toFixed(2)),
        midPrice: Number(basePrice.toFixed(2)),
      },
      bids,
      asks,
      venueLiquidityShare,
    };
  }

  /**
   * Generates competing RFQ quotes from institutional market makers.
   */
  public static generateRfqQuotes(params: {
    symbol: string;
    side: 'BUY' | 'SELL';
    amount: number;
    currentPrice: number;
    settlementType?: 'ATOMIC_ONCHAIN' | 'CROSS_MARGIN';
  }): RfqMarketMakerQuote[] {
    const { symbol, side, amount, currentPrice } = params;
    const basePrice = currentPrice > 0 ? currentPrice : 65000;
    const settlementType = params.settlementType || 'ATOMIC_ONCHAIN';

    const providers: Array<{
      provider: RfqMarketMakerQuote['provider'];
      priceImprovBps: number;
      tier: RfqMarketMakerQuote['liquidityTier'];
    }> = [
      { provider: 'Wintermute', priceImprovBps: 4.8, tier: 'TIER_1_DEEP' },
      { provider: 'Cumberland DRW', priceImprovBps: 5.4, tier: 'TIER_1_DEEP' },
      { provider: 'QCP Capital', priceImprovBps: 3.9, tier: 'STANDARD_BLOCK' },
      { provider: 'Galaxy Digital', priceImprovBps: 6.2, tier: 'TIER_1_DEEP' },
      { provider: 'Flowdesk', priceImprovBps: 2.7, tier: 'STANDARD_BLOCK' },
    ];

    const now = Date.now();
    const durationSec = 15; // 15 seconds firm quote lock

    return providers.map((p, idx) => {
      // For BUY: price is lower than public mid (better for buyer)
      // For SELL: price is higher than public mid (better for seller)
      const multiplier = side === 'BUY' ? (1 - (p.priceImprovBps / 10000)) : (1 + (p.priceImprovBps / 10000));
      // Add slight provider variance
      const jitter = (Math.random() - 0.5) * 0.0003;
      const quotedPrice = Number((basePrice * (multiplier + jitter)).toFixed(2));
      const totalSettlementUsd = Math.round(quotedPrice * amount);

      return {
        id: `rfq-${p.provider.toLowerCase().replace(/\s+/g, '-')}-${now}-${idx}`,
        provider: p.provider,
        symbol,
        side,
        requestedAmount: amount,
        quotedPrice,
        publicMidPrice: Number(basePrice.toFixed(2)),
        priceImprovementBps: Number(p.priceImprovBps.toFixed(1)),
        totalSettlementUsd,
        expiresAt: now + durationSec * 1000,
        durationSec,
        status: 'ACTIVE',
        settlementType,
        liquidityTier: p.tier,
      };
    });
  }

  /**
   * Scans spatial arbitrage opportunities across all 6 venues for major assets.
   */
  public static scanArbitrageOpportunities(assetPrices: Record<string, number>): CrossVenueArbitrageRadarItem[] {
    const symbols = Object.keys(assetPrices);
    const results: CrossVenueArbitrageRadarItem[] = [];

    symbols.forEach(sym => {
      const mid = assetPrices[sym] || 65000;
      // Synthesize inter-exchange micro price discrepancies
      const venuePrices: Array<{ venue: VenueId; price: number }> = [
        { venue: 'BINANCE', price: mid * (1 + (Math.random() - 0.5) * 0.0012) },
        { venue: 'BYBIT', price: mid * (1 + (Math.random() - 0.48) * 0.0016) },
        { venue: 'COINBASE', price: mid * (1 + (Math.random() - 0.45) * 0.002) },
        { venue: 'OKX', price: mid * (1 + (Math.random() - 0.52) * 0.0014) },
        { venue: 'KRAKEN', price: mid * (1 + (Math.random() - 0.46) * 0.0018) },
        { venue: 'HYPERLIQUID', price: mid * (1 + (Math.random() - 0.54) * 0.0015) },
      ];

      // Sort by price to identify lowest (Buy Venue) and highest (Sell Venue)
      venuePrices.sort((a, b) => a.price - b.price);
      const buyItem = venuePrices[0];
      const sellItem = venuePrices[venuePrices.length - 1];

      const grossSpreadBps = ((sellItem.price - buyItem.price) / buyItem.price) * 10000;
      // Subtract combined maker/taker fees (approx 5.5 bps combined)
      const combinedFeeBps = VENUES[buyItem.venue].takerFeeBps + VENUES[sellItem.venue].takerFeeBps;
      const netSpreadBps = Math.max(0, grossSpreadBps - combinedFeeBps);

      if (grossSpreadBps > 4.0) {
        const notional = Math.min(250000, Math.round(mid * (Math.random() * 4 + 1)));
        const profit = Math.round(notional * (netSpreadBps / 10000));
        
        results.push({
          id: `arb-${sym}-${buyItem.venue}-${sellItem.venue}-${Date.now()}`,
          symbol: sym,
          buyVenue: buyItem.venue,
          buyPrice: Number(buyItem.price.toFixed(2)),
          sellVenue: sellItem.venue,
          sellPrice: Number(sellItem.price.toFixed(2)),
          grossSpreadBps: Number(grossSpreadBps.toFixed(1)),
          netSpreadBps: Number(netSpreadBps.toFixed(1)),
          estimatedProfitUsd: profit,
          maxLiquidityUsd: notional,
          timestamp: Date.now(),
        });
      }
    });

    return results.sort((a, b) => b.netSpreadBps - a.netSpreadBps);
  }

  /**
   * Calculates optimal multi-venue Smart Order Routing (SOR) breakdown.
   */
  public static calculateSmartOrderRoute(
    symbol: string,
    side: 'BUY' | 'SELL',
    amount: number,
    currentPrice: number
  ): {
    routes: Array<{ venue: VenueId; allocationPercent: number; amount: number; estimatedPrice: number; feeBps: number }>;
    effectivePrice: number;
    priceImprovementUsd: number;
    totalFeeUsd: number;
  } {
    const basePrice = currentPrice > 0 ? currentPrice : 65000;
    
    // Distribution algorithm prioritizing lower latency & higher depth
    const allocations: Array<{ venue: VenueId; weight: number }> = [
      { venue: 'BINANCE', weight: 0.38 },
      { venue: 'BYBIT', weight: 0.28 },
      { venue: 'COINBASE', weight: 0.16 },
      { venue: 'HYPERLIQUID', weight: 0.10 },
      { venue: 'OKX', weight: 0.08 },
    ];

    let totalWeightedPrice = 0;
    let totalFeeUsd = 0;

    const routes = allocations.map(a => {
      const venueAllocAmount = Number((amount * a.weight).toFixed(4));
      // Price variance with depth impact
      const slippage = (a.weight * amount * 0.000001);
      const estPrice = side === 'BUY' ? basePrice * (1 + slippage) : basePrice * (1 - slippage);
      totalWeightedPrice += estPrice * a.weight;
      const fee = (venueAllocAmount * estPrice) * (VENUES[a.venue].takerFeeBps / 10000);
      totalFeeUsd += fee;

      return {
        venue: a.venue,
        allocationPercent: Math.round(a.weight * 100),
        amount: venueAllocAmount,
        estimatedPrice: Number(estPrice.toFixed(2)),
        feeBps: VENUES[a.venue].takerFeeBps,
      };
    });

    const effectivePrice = Number(totalWeightedPrice.toFixed(2));
    // Benchmark vs single venue execution slippage
    const benchmarkSingleVenuePrice = side === 'BUY' ? basePrice * 1.0022 : basePrice * 0.9978;
    const priceImprovementUsd = Math.max(12, Math.abs(benchmarkSingleVenuePrice - effectivePrice) * amount);

    return {
      routes,
      effectivePrice,
      priceImprovementUsd: Math.round(priceImprovementUsd),
      totalFeeUsd: Math.round(totalFeeUsd),
    };
  }

  /**
   * Initializes a new parent Slicer execution task.
   */
  public static createSlicerTask(
    strategy: SlicerStrategyType,
    symbol: string,
    side: 'BUY' | 'SELL',
    targetAmount: number,
    durationMinutes: number,
    arrivalPrice: number
  ): SlicerExecutionTask {
    const totalClips = Math.max(5, Math.min(60, durationMinutes * 2));
    const intervalSec = Math.round((durationMinutes * 60) / totalClips);
    const now = Date.now();

    return {
      id: `slicer-${strategy.toLowerCase()}-${Date.now()}`,
      strategy,
      symbol,
      side,
      targetAmount,
      filledAmount: 0,
      totalClips,
      completedClips: 0,
      currentClipAmount: Number((targetAmount / totalClips).toFixed(4)),
      intervalSec,
      arrivalPrice,
      realizedVwapPrice: arrivalPrice,
      slippageBps: 0,
      status: 'RUNNING',
      startedAt: now,
      lastClipTime: now,
      estimatedCompletionTime: now + durationMinutes * 60 * 1000,
      venuesUsed: {
        BINANCE: 0,
        BYBIT: 0,
        COINBASE: 0,
        OKX: 0,
        KRAKEN: 0,
        HYPERLIQUID: 0,
      },
      executionLog: [],
    };
  }

  /**
   * Simulates a single execution tick of a running slicer task.
   */
  public static simulateSlicerStep(task: SlicerExecutionTask, currentPrice: number): SlicerExecutionTask {
    if (task.status !== 'RUNNING' || task.completedClips >= task.totalClips) {
      return { ...task, status: 'COMPLETED' };
    }

    const nextClipIdx = task.completedClips + 1;
    // Calculate clip amount with randomized jitter (±12%) to minimize toxicity
    const baseClip = task.targetAmount / task.totalClips;
    const jitter = (Math.random() - 0.5) * 0.24 * baseClip;
    const remainingNeeded = task.targetAmount - task.filledAmount;
    const clipAmount = nextClipIdx === task.totalClips ? remainingNeeded : Math.min(remainingNeeded, Math.max(0.001, baseClip + jitter));

    // Choose optimal venue for this clip
    const venueCandidates: VenueId[] = ['BINANCE', 'BYBIT', 'COINBASE', 'HYPERLIQUID'];
    const chosenVenue = venueCandidates[Math.floor(Math.random() * venueCandidates.length)];

    const executedPrice = task.side === 'BUY'
      ? currentPrice * (1 + (Math.random() * 0.0003))
      : currentPrice * (1 - (Math.random() * 0.0003));

    const updatedFilled = task.filledAmount + clipAmount;
    const updatedClips = task.completedClips + 1;
    
    // Rolling realized VWAP
    const prevNotional = task.realizedVwapPrice * task.filledAmount;
    const newNotional = prevNotional + (executedPrice * clipAmount);
    const newRealizedVwap = newNotional / updatedFilled;

    // Realized slippage vs arrival price (in bps)
    const slippageBps = task.side === 'BUY'
      ? ((newRealizedVwap - task.arrivalPrice) / task.arrivalPrice) * 10000
      : ((task.arrivalPrice - newRealizedVwap) / task.arrivalPrice) * 10000;

    const venuesUsed = { ...task.venuesUsed };
    venuesUsed[chosenVenue] = (venuesUsed[chosenVenue] || 0) + clipAmount;

    const newLogItem = {
      timestamp: Date.now(),
      clipIndex: nextClipIdx,
      amount: Number(clipAmount.toFixed(4)),
      price: Number(executedPrice.toFixed(2)),
      venue: chosenVenue,
    };

    const isFinished = updatedClips >= task.totalClips || updatedFilled >= task.targetAmount;

    return {
      ...task,
      filledAmount: Number(updatedFilled.toFixed(4)),
      completedClips: updatedClips,
      realizedVwapPrice: Number(newRealizedVwap.toFixed(2)),
      slippageBps: Number(slippageBps.toFixed(2)),
      lastClipTime: Date.now(),
      status: isFinished ? 'COMPLETED' : 'RUNNING',
      venuesUsed,
      executionLog: [newLogItem, ...task.executionLog].slice(0, 30),
    };
  }
}
