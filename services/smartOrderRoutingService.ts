import { 
  ParentAlgoOrder, 
  ChildOrderSlice, 
  VenueToxicityProfile, 
  AlgoExecutionConfig, 
  RoutingVenue,
  ExecutionAlgoType 
} from '../types';
import { soundService } from './soundService';

export class SmartOrderRoutingService {
  private static instance: SmartOrderRoutingService;
  private parentOrders: ParentAlgoOrder[] = [];
  private toxicityProfiles: VenueToxicityProfile[] = [];
  private listeners: Array<(orders: ParentAlgoOrder[], profiles: VenueToxicityProfile[]) => void> = [];
  private tickInterval: any = null;

  public static getInstance(): SmartOrderRoutingService {
    if (!SmartOrderRoutingService.instance) {
      SmartOrderRoutingService.instance = new SmartOrderRoutingService();
    }
    return SmartOrderRoutingService.instance;
  }

  constructor() {
    this.initToxicityProfiles();
    this.initDefaultOrders();
    this.startLiveSimulation();
  }

  private initToxicityProfiles() {
    this.toxicityProfiles = [
      {
        venue: 'BINANCE',
        name: 'Binance Global L2',
        toxicityScore: 18.5,
        adverseSelection100msBps: 0.8,
        adverseSelection1sBps: 1.4,
        fillRatePct: 94.2,
        makerFeeBps: -1.0, // Rebate for maker
        takerFeeBps: 2.0,
        status: 'ACTIVE',
        marketSharePct: 38.5,
        avgLatencyMs: 14.2,
      },
      {
        venue: 'COINBASE',
        name: 'Coinbase Prime',
        toxicityScore: 12.0,
        adverseSelection100msBps: 0.5,
        adverseSelection1sBps: 0.9,
        fillRatePct: 91.8,
        makerFeeBps: -1.5,
        takerFeeBps: 3.5,
        status: 'ACTIVE',
        marketSharePct: 22.4,
        avgLatencyMs: 28.5,
      },
      {
        venue: 'BYBIT',
        name: 'Bybit Unified',
        toxicityScore: 24.8,
        adverseSelection100msBps: 1.2,
        adverseSelection1sBps: 2.2,
        fillRatePct: 88.6,
        makerFeeBps: -0.5,
        takerFeeBps: 2.5,
        status: 'ACTIVE',
        marketSharePct: 16.8,
        avgLatencyMs: 18.4,
      },
      {
        venue: 'OKX',
        name: 'OKX Institutional',
        toxicityScore: 21.0,
        adverseSelection100msBps: 1.0,
        adverseSelection1sBps: 1.9,
        fillRatePct: 89.4,
        makerFeeBps: -0.8,
        takerFeeBps: 2.2,
        status: 'ACTIVE',
        marketSharePct: 11.2,
        avgLatencyMs: 22.1,
      },
      {
        venue: 'HYPERLIQUID',
        name: 'Hyperliquid L1 DEX',
        toxicityScore: 8.4,
        adverseSelection100msBps: 0.3,
        adverseSelection1sBps: 0.6,
        fillRatePct: 96.5,
        makerFeeBps: -2.0,
        takerFeeBps: 1.5,
        status: 'ACTIVE',
        marketSharePct: 6.2,
        avgLatencyMs: 11.8,
      },
      {
        venue: 'KRAKEN',
        name: 'Kraken OTC/Spot',
        toxicityScore: 14.5,
        adverseSelection100msBps: 0.6,
        adverseSelection1sBps: 1.1,
        fillRatePct: 86.2,
        makerFeeBps: -0.5,
        takerFeeBps: 3.0,
        status: 'ACTIVE',
        marketSharePct: 3.5,
        avgLatencyMs: 34.0,
      },
      {
        venue: 'UNISWAP_V3',
        name: 'Uniswap v3 5bps Pool',
        toxicityScore: 31.2,
        adverseSelection100msBps: 1.8,
        adverseSelection1sBps: 3.5,
        fillRatePct: 99.1,
        makerFeeBps: 0.0,
        takerFeeBps: 5.0,
        status: 'ACTIVE',
        marketSharePct: 1.4,
        avgLatencyMs: 45.0,
      },
    ];
  }

  private initDefaultOrders() {
    const now = Date.now();
    const arrivalPrice = 64250.0;
    
    // Sample active parent order: TWAP BTCUSDT
    const defaultSlices: ChildOrderSlice[] = [
      {
        id: 'slice-twap-1',
        parentId: 'parent-twap-btc-01',
        sliceNumber: 1,
        venue: 'COINBASE',
        side: 'BUY',
        qty: 0.65,
        limitPrice: 64248.5,
        executedPrice: 64247.2,
        executedQty: 0.65,
        feeRebateUsd: -0.63, // rebate
        slippageBps: -0.4,
        timestamp: now - 180000,
        status: 'FILLED',
        orderType: 'MAKER_POST_ONLY',
      },
      {
        id: 'slice-twap-2',
        parentId: 'parent-twap-btc-01',
        sliceNumber: 2,
        venue: 'BINANCE',
        side: 'BUY',
        qty: 0.72,
        limitPrice: 64251.0,
        executedPrice: 64250.8,
        executedQty: 0.72,
        feeRebateUsd: 0.92,
        slippageBps: 0.1,
        timestamp: now - 120000,
        status: 'FILLED',
        orderType: 'TAKER_SWEEP',
      },
      {
        id: 'slice-twap-3',
        parentId: 'parent-twap-btc-01',
        sliceNumber: 3,
        venue: 'HYPERLIQUID',
        side: 'BUY',
        qty: 0.58,
        limitPrice: 64249.0,
        executedPrice: 64248.1,
        executedQty: 0.58,
        feeRebateUsd: -0.74,
        slippageBps: -0.3,
        timestamp: now - 60000,
        status: 'FILLED',
        orderType: 'MAKER_POST_ONLY',
      },
      {
        id: 'slice-twap-4',
        parentId: 'parent-twap-btc-01',
        sliceNumber: 4,
        venue: 'BINANCE',
        side: 'BUY',
        qty: 0.68,
        limitPrice: 64252.0,
        executedPrice: 64251.5,
        executedQty: 0.68,
        feeRebateUsd: 0.87,
        slippageBps: 0.2,
        timestamp: now - 15000,
        status: 'FILLED',
        orderType: 'TAKER_SWEEP',
      },
      {
        id: 'slice-twap-5',
        parentId: 'parent-twap-btc-01',
        sliceNumber: 5,
        venue: 'COINBASE',
        side: 'BUY',
        qty: 0.62,
        limitPrice: 64250.0,
        executedPrice: 0,
        executedQty: 0,
        feeRebateUsd: 0,
        slippageBps: 0,
        timestamp: now - 2000,
        status: 'IN_FLIGHT',
        orderType: 'MAKER_POST_ONLY',
      }
    ];

    const filledQty = defaultSlices.reduce((acc, s) => acc + s.executedQty, 0);
    const totalFilledNotional = defaultSlices
      .filter(s => s.status === 'FILLED')
      .reduce((acc, s) => acc + (s.executedPrice * s.executedQty), 0);
    const avgPrice = filledQty > 0 ? totalFilledNotional / filledQty : arrivalPrice;

    this.parentOrders.push({
      id: 'parent-twap-btc-01',
      symbol: 'BTCUSDT',
      side: 'BUY',
      algoType: 'TWAP',
      totalQty: 6.5,
      filledQty: parseFloat(filledQty.toFixed(4)),
      remainingQty: parseFloat((6.5 - filledQty).toFixed(4)),
      arrivalPrice: arrivalPrice,
      averageExecutionPrice: parseFloat(avgPrice.toFixed(2)),
      benchmarkPrice: 64249.2,
      durationMinutes: 15,
      elapsedSeconds: 210,
      urgency: 'NEUTRAL',
      maxSlippageBps: 3.5,
      status: 'ACTIVE',
      slices: defaultSlices,
      totalFeesUsd: 0.42,
      slippageVsArrivalBps: parseFloat((((avgPrice - arrivalPrice) / arrivalPrice) * 10000).toFixed(2)),
      startTime: now - 210000,
      estimatedEndTime: now + (15 * 60000) - 210000,
      darkPoolAllocationPct: 20,
    });

    // Sample completed order: VWAP ETHUSDT
    this.parentOrders.push({
      id: 'parent-vwap-eth-02',
      symbol: 'ETHUSDT',
      side: 'SELL',
      algoType: 'VWAP',
      totalQty: 85.0,
      filledQty: 85.0,
      remainingQty: 0.0,
      arrivalPrice: 2645.2,
      averageExecutionPrice: 2646.8, // positive slippage for sell!
      benchmarkPrice: 2645.9,
      durationMinutes: 30,
      elapsedSeconds: 1800,
      urgency: 'PASSIVE',
      maxSlippageBps: 2.0,
      status: 'COMPLETED',
      slices: [],
      totalFeesUsd: -12.4, // net maker rebate captured!
      slippageVsArrivalBps: -6.0,
      startTime: now - 3600000,
      estimatedEndTime: now - 1800000,
      darkPoolAllocationPct: 35,
    });
  }

  private startLiveSimulation() {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      let stateChanged = false;
      const now = Date.now();

      // Slightly fluctuate toxicity scores and adverse selection
      this.toxicityProfiles = this.toxicityProfiles.map(p => {
        const jitter = (Math.random() - 0.5) * 0.8;
        const newScore = Math.max(5, Math.min(60, p.toxicityScore + jitter));
        return {
          ...p,
          toxicityScore: parseFloat(newScore.toFixed(1)),
          avgLatencyMs: parseFloat(Math.max(5, p.avgLatencyMs + (Math.random() - 0.5) * 1.5).toFixed(1)),
        };
      });

      // Update active parent orders
      this.parentOrders = this.parentOrders.map(order => {
        if (order.status !== 'ACTIVE') return order;

        stateChanged = true;
        const newElapsed = order.elapsedSeconds + 2;
        const totalDurationSec = order.durationMinutes * 60;

        // Check if there is an in-flight slice to resolve
        let updatedSlices = [...order.slices];
        const inFlightIdx = updatedSlices.findIndex(s => s.status === 'IN_FLIGHT');

        if (inFlightIdx !== -1) {
          const slice = updatedSlices[inFlightIdx];
          const execPrice = order.side === 'BUY'
            ? order.arrivalPrice + (Math.random() - 0.52) * (order.arrivalPrice * 0.0003)
            : order.arrivalPrice - (Math.random() - 0.52) * (order.arrivalPrice * 0.0003);
          const slipBps = ((execPrice - order.arrivalPrice) / order.arrivalPrice) * 10000 * (order.side === 'BUY' ? 1 : -1);
          const feeRebate = slice.orderType === 'MAKER_POST_ONLY' ? -0.45 : 0.85;

          updatedSlices[inFlightIdx] = {
            ...slice,
            status: 'FILLED',
            executedPrice: parseFloat(execPrice.toFixed(2)),
            executedQty: slice.qty,
            slippageBps: parseFloat(slipBps.toFixed(2)),
            feeRebateUsd: parseFloat(feeRebate.toFixed(2)),
          };
          soundService.playOrderFilled();
        }

        // Calculate fresh totals
        const filled = updatedSlices
          .filter(s => s.status === 'FILLED')
          .reduce((sum, s) => sum + s.executedQty, 0);
        const remaining = Math.max(0, parseFloat((order.totalQty - filled).toFixed(4)));

        const filledNotional = updatedSlices
          .filter(s => s.status === 'FILLED')
          .reduce((sum, s) => sum + (s.executedPrice * s.executedQty), 0);
        const avgPrice = filled > 0 ? filledNotional / filled : order.arrivalPrice;
        const totalFees = updatedSlices
          .filter(s => s.status === 'FILLED')
          .reduce((sum, s) => sum + s.feeRebateUsd, 0);
        const slipVsArrival = ((avgPrice - order.arrivalPrice) / order.arrivalPrice) * 10000 * (order.side === 'BUY' ? 1 : -1);

        // Check if completed
        if (remaining <= 0.0001 || newElapsed >= totalDurationSec) {
          return {
            ...order,
            status: 'COMPLETED' as const,
            filledQty: order.totalQty,
            remainingQty: 0,
            elapsedSeconds: newElapsed,
            averageExecutionPrice: parseFloat(avgPrice.toFixed(2)),
            totalFeesUsd: parseFloat(totalFees.toFixed(2)),
            slippageVsArrivalBps: parseFloat(slipVsArrival.toFixed(2)),
            slices: updatedSlices,
          };
        }

        // Maybe spawn next slice if due and no slice currently IN_FLIGHT
        const hasInFlight = updatedSlices.some(s => s.status === 'IN_FLIGHT');
        if (!hasInFlight && remaining > 0 && Math.random() < 0.65) {
          const sliceNum = updatedSlices.length + 1;
          const targetSliceQty = parseFloat(Math.min(remaining, Math.max(0.1, (order.totalQty / (order.durationMinutes * 4)) * (0.8 + Math.random() * 0.4))).toFixed(4));
          
          // Select venue based on lowest toxicity and market share
          const activeVenues = this.toxicityProfiles.filter(v => v.status === 'ACTIVE');
          const chosenVenue = activeVenues[Math.floor(Math.random() * Math.min(3, activeVenues.length))].venue;
          const orderType = Math.random() > 0.4 ? 'MAKER_POST_ONLY' : 'TAKER_SWEEP';

          updatedSlices.unshift({
            id: `slice-${order.id}-${sliceNum}-${Date.now()}`,
            parentId: order.id,
            sliceNumber: sliceNum,
            venue: chosenVenue,
            side: order.side,
            qty: targetSliceQty,
            limitPrice: parseFloat((order.arrivalPrice * (1 + (Math.random() - 0.5) * 0.0004)).toFixed(2)),
            executedPrice: 0,
            executedQty: 0,
            feeRebateUsd: 0,
            slippageBps: 0,
            timestamp: now,
            status: 'IN_FLIGHT',
            orderType: orderType,
          });
        }

        return {
          ...order,
          elapsedSeconds: newElapsed,
          filledQty: parseFloat(filled.toFixed(4)),
          remainingQty: remaining,
          averageExecutionPrice: parseFloat(avgPrice.toFixed(2)),
          totalFeesUsd: parseFloat(totalFees.toFixed(2)),
          slippageVsArrivalBps: parseFloat(slipVsArrival.toFixed(2)),
          slices: updatedSlices,
        };
      });

      this.notifyListeners();
    }, 2000);
  }

  public getParentOrders(): ParentAlgoOrder[] {
    return this.parentOrders;
  }

  public getToxicityProfiles(): VenueToxicityProfile[] {
    return this.toxicityProfiles;
  }

  public createAlgoOrder(config: AlgoExecutionConfig, currentPrice: number): ParentAlgoOrder {
    const now = Date.now();
    const qty = parseFloat((config.totalNotionalUsd / currentPrice).toFixed(4));
    const newOrder: ParentAlgoOrder = {
      id: `algo-${config.algoType.toLowerCase()}-${Date.now().toString().slice(-6)}`,
      symbol: config.symbol,
      side: config.side,
      algoType: config.algoType,
      totalQty: qty,
      filledQty: 0,
      remainingQty: qty,
      arrivalPrice: currentPrice,
      averageExecutionPrice: currentPrice,
      benchmarkPrice: currentPrice,
      durationMinutes: config.durationMinutes,
      elapsedSeconds: 0,
      urgency: config.urgency,
      participationRatePct: config.participationRatePct,
      maxSlippageBps: config.maxSlippageBps,
      status: 'ACTIVE',
      slices: [],
      totalFeesUsd: 0,
      slippageVsArrivalBps: 0,
      startTime: now,
      estimatedEndTime: now + config.durationMinutes * 60000,
      darkPoolAllocationPct: config.enableDarkPools ? 25 : 0,
    };

    this.parentOrders.unshift(newOrder);
    soundService.playClick();
    this.notifyListeners();
    return newOrder;
  }

  public pauseOrder(orderId: string): void {
    this.parentOrders = this.parentOrders.map(o => o.id === orderId ? { ...o, status: 'PAUSED' } : o);
    soundService.playClick();
    this.notifyListeners();
  }

  public resumeOrder(orderId: string): void {
    this.parentOrders = this.parentOrders.map(o => o.id === orderId ? { ...o, status: 'ACTIVE' } : o);
    soundService.playClick();
    this.notifyListeners();
  }

  public abortOrder(orderId: string): void {
    this.parentOrders = this.parentOrders.map(o => {
      if (o.id === orderId) {
        // Cancel in-flight slices
        const cancelledSlices = o.slices.map(s => s.status === 'IN_FLIGHT' ? { ...s, status: 'CANCELLED' as const } : s);
        return { ...o, status: 'ABORTED' as const, slices: cancelledSlices };
      }
      return o;
    });
    soundService.playPanicFlatten();
    this.notifyListeners();
  }

  public emergencyKillAll(): void {
    this.parentOrders = this.parentOrders.map(o => {
      if (o.status === 'ACTIVE' || o.status === 'PAUSED') {
        const cancelledSlices = o.slices.map(s => s.status === 'IN_FLIGHT' ? { ...s, status: 'CANCELLED' as const } : s);
        return { ...o, status: 'ABORTED' as const, slices: cancelledSlices };
      }
      return o;
    });
    soundService.playPanicFlatten();
    this.notifyListeners();
  }

  public subscribe(listener: (orders: ParentAlgoOrder[], profiles: VenueToxicityProfile[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(l => l(this.parentOrders, this.toxicityProfiles));
  }
}

export const smartOrderRoutingService = SmartOrderRoutingService.getInstance();
