import {
  BloombergEmsxState,
  EmsxParentOrder,
  EmsxBrokerRoute,
  EmsxChildSlice,
  EmsxAlgoStrategy,
  EmsxOrderSide,
  EmsxBenchmarkType,
  EmsxTrajectoryPoint,
} from '../../types';
import { soundService } from '../system/soundService';

class BloombergEmsxService {
  private state: BloombergEmsxState;
  private listeners: Array<(state: BloombergEmsxState) => void> = [];
  private simulationTimer: NodeJS.Timeout | null = null;
  private nextSeqNum: number = 106;

  constructor() {
    this.state = this.getInitialState();
    this.startAutoSlicing();
  }

  private getInitialState(): BloombergEmsxState {
    const brokers: EmsxBrokerRoute[] = [
      {
        id: 'BROKER_GS',
        code: 'GSCO',
        name: 'Goldman Sachs Execution',
        desk: 'GS Quant Alpha Slicing',
        directFixSession: 'FIX.4.4:GS_NY4_DMA',
        avgLatencyMs: 0.14,
        feeBps: 0.8,
        status: 'ONLINE',
        supportedAlgos: ['VWAP', 'TWAP', 'IMPLEMENTATION_SHORTFALL', 'PERCENT_OF_VOLUME'],
      },
      {
        id: 'BROKER_MS',
        code: 'MSCO',
        name: 'Morgan Stanley Trajectory',
        desk: 'MS Electronic Trading (MSET)',
        directFixSession: 'FIX.5.0:MS_LD4_ALGO',
        avgLatencyMs: 0.22,
        feeBps: 0.7,
        status: 'ONLINE',
        supportedAlgos: ['VWAP', 'TWAP', 'IMPLEMENTATION_SHORTFALL', 'DARK_SEEK'],
      },
      {
        id: 'BROKER_CITADEL',
        code: 'CDEL',
        name: 'Citadel Securities',
        desk: 'Citadel Flash Liquidity Hub',
        directFixSession: 'FIX.4.4:CITADEL_NY4',
        avgLatencyMs: 0.08,
        feeBps: 0.5,
        status: 'ONLINE',
        supportedAlgos: ['DARK_SEEK', 'ICEBERG', 'PERCENT_OF_VOLUME'],
      },
      {
        id: 'BROKER_JS',
        code: 'JANE',
        name: 'Jane Street Capital',
        desk: 'JS Systematic Crypto Desk',
        directFixSession: 'FIX.5.0:JS_TY3_CRYPTO',
        avgLatencyMs: 0.12,
        feeBps: 0.6,
        status: 'ONLINE',
        supportedAlgos: ['TWAP', 'VWAP', 'ICEBERG', 'DARK_SEEK'],
      },
      {
        id: 'BROKER_JPM',
        code: 'JPMS',
        name: 'JP Morgan Securities',
        desk: 'JPM Chase Dynamic Arrive',
        directFixSession: 'FIX.4.4:JPM_AURORA',
        avgLatencyMs: 0.18,
        feeBps: 0.9,
        status: 'ONLINE',
        supportedAlgos: ['VWAP', 'IMPLEMENTATION_SHORTFALL', 'PERCENT_OF_VOLUME'],
      },
      {
        id: 'BROKER_WM',
        code: 'WINT',
        name: 'Wintermute Prime',
        desk: 'WM Liquidity Network',
        directFixSession: 'FIX.4.4:WM_SG1_OTC',
        avgLatencyMs: 0.16,
        feeBps: 0.5,
        status: 'ONLINE',
        supportedAlgos: ['DARK_SEEK', 'ICEBERG', 'TWAP'],
      },
    ];

    const generateSlices = (
      parentOrderId: string,
      totalQty: number,
      filledQty: number,
      totalSlices: number,
      limitPrice: number,
      brokerId: string,
      isBuy: boolean
    ): EmsxChildSlice[] => {
      const sliceQty = Number((totalQty / totalSlices).toFixed(3));
      const filledSliceCount = Math.floor((filledQty / totalQty) * totalSlices);
      const slices: EmsxChildSlice[] = [];

      for (let i = 0; i < totalSlices; i++) {
        const isFilled = i < filledSliceCount;
        const isWorking = i === filledSliceCount;
        const slippage = isFilled ? Number(((Math.random() * 2.4 - 1.2)).toFixed(1)) : 0;
        const fillPrice = isFilled
          ? Number((isBuy ? limitPrice * (1 + slippage / 10000) : limitPrice * (1 - slippage / 10000)).toFixed(2))
          : 0;

        slices.push({
          id: `SLICE-${parentOrderId}-${i + 1}`,
          parentOrderId,
          sliceIndex: i + 1,
          totalSlices,
          qty: sliceQty,
          filledQty: isFilled ? sliceQty : isWorking ? Number((sliceQty * 0.45).toFixed(3)) : 0,
          limitPrice,
          avgFillPrice: fillPrice,
          brokerId,
          routeStatus: isFilled ? 'FILLED' : isWorking ? 'WORKING' : 'PENDING',
          fillProgressPct: isFilled ? 100 : isWorking ? 45 : 0,
          slippageBps: slippage,
          dispatchedAt: new Date(Date.now() - (totalSlices - i) * 120000).toLocaleTimeString(),
          completedAt: isFilled ? new Date(Date.now() - (totalSlices - i - 1) * 120000).toLocaleTimeString() : undefined,
        });
      }
      return slices;
    };

    const generateTrajectory = (arrivalPrice: number, isBuy: boolean): EmsxTrajectoryPoint[] => {
      return [
        { timeOffsetMin: 0, scheduledTargetPct: 0, actualFilledPct: 0, benchmarkPrice: arrivalPrice, actualAvgPrice: arrivalPrice },
        { timeOffsetMin: 5, scheduledTargetPct: 18, actualFilledPct: 20, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0001 : arrivalPrice * 0.9999 },
        { timeOffsetMin: 10, scheduledTargetPct: 35, actualFilledPct: 38, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0002 : arrivalPrice * 0.9998 },
        { timeOffsetMin: 15, scheduledTargetPct: 55, actualFilledPct: 52, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0003 : arrivalPrice * 0.9997 },
        { timeOffsetMin: 20, scheduledTargetPct: 75, actualFilledPct: 68, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0002 : arrivalPrice * 0.9998 },
        { timeOffsetMin: 25, scheduledTargetPct: 90, actualFilledPct: 82, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0004 : arrivalPrice * 0.9996 },
        { timeOffsetMin: 30, scheduledTargetPct: 100, actualFilledPct: 100, benchmarkPrice: arrivalPrice, actualAvgPrice: isBuy ? arrivalPrice * 1.0003 : arrivalPrice * 0.9997 },
      ];
    };

    const parentOrders: EmsxParentOrder[] = [
      {
        id: 'EMSX-ORD-101',
        seqNum: 101,
        symbol: 'BTC/USDT',
        side: 'BUY',
        totalQty: 50.0,
        filledQty: 33.33,
        remainingQty: 16.67,
        limitPrice: 67800.0,
        arrivalPrice: 67420.0,
        benchmarkType: 'ARRIVAL_PRICE',
        urgency: 'NEUTRAL',
        strategy: 'VWAP',
        brokerId: 'BROKER_GS',
        status: 'ACTIVE_SLICING',
        childSlices: generateSlices('EMSX-ORD-101', 50.0, 33.33, 6, 67800.0, 'BROKER_GS', true),
        avgExecutedPrice: 67452.4,
        totalSlippageBps: 4.8,
        participationRatePct: 15.0,
        startedAt: '09:30:15 EST',
        durationMinutes: 30,
        notes: 'Almgren-Chriss volume-matched institutional slice',
        trajectory: generateTrajectory(67420.0, true),
      },
      {
        id: 'EMSX-ORD-102',
        seqNum: 102,
        symbol: 'ETH/USDT',
        side: 'SELL',
        totalQty: 320.0,
        filledQty: 160.0,
        remainingQty: 160.0,
        limitPrice: 3480.0,
        arrivalPrice: 3512.0,
        benchmarkType: 'INTERVAL_VWAP',
        urgency: 'AGGRESSIVE',
        strategy: 'IMPLEMENTATION_SHORTFALL',
        brokerId: 'BROKER_MS',
        status: 'ACTIVE_SLICING',
        childSlices: generateSlices('EMSX-ORD-102', 320.0, 160.0, 8, 3480.0, 'BROKER_MS', false),
        avgExecutedPrice: 3508.8,
        totalSlippageBps: -0.9,
        participationRatePct: 22.0,
        startedAt: '09:42:00 EST',
        durationMinutes: 45,
        notes: 'Aggressive alpha decay mitigation cross',
        trajectory: generateTrajectory(3512.0, false),
      },
      {
        id: 'EMSX-ORD-103',
        seqNum: 103,
        symbol: 'SOL/USDT',
        side: 'BUY',
        totalQty: 2400.0,
        filledQty: 1800.0,
        remainingQty: 600.0,
        limitPrice: 158.0,
        arrivalPrice: 154.5,
        benchmarkType: 'ARRIVAL_PRICE',
        urgency: 'PASSIVE',
        strategy: 'DARK_SEEK',
        brokerId: 'BROKER_CITADEL',
        status: 'ACTIVE_SLICING',
        childSlices: generateSlices('EMSX-ORD-103', 2400.0, 1800.0, 4, 158.0, 'BROKER_CITADEL', true),
        avgExecutedPrice: 154.8,
        totalSlippageBps: 1.9,
        participationRatePct: 8.0,
        startedAt: '10:05:22 EST',
        durationMinutes: 20,
        notes: 'Midpoint peg liquidity capture with zero visible footprint',
        trajectory: generateTrajectory(154.5, true),
      },
      {
        id: 'EMSX-ORD-104',
        seqNum: 104,
        symbol: 'BTC/USDT',
        side: 'SELL',
        totalQty: 25.0,
        filledQty: 5.0,
        remainingQty: 20.0,
        limitPrice: 67100.0,
        arrivalPrice: 67450.0,
        benchmarkType: 'MARKET_CLOSE',
        urgency: 'NEUTRAL',
        strategy: 'TWAP',
        brokerId: 'BROKER_JS',
        status: 'PAUSED',
        childSlices: generateSlices('EMSX-ORD-104', 25.0, 5.0, 5, 67100.0, 'BROKER_JS', false),
        avgExecutedPrice: 67440.0,
        totalSlippageBps: -1.5,
        participationRatePct: 12.0,
        startedAt: '10:15:00 EST',
        durationMinutes: 60,
        notes: 'Time-weighted scheduled slices (Currently Paused)',
        trajectory: generateTrajectory(67450.0, false),
      },
      {
        id: 'EMSX-ORD-105',
        seqNum: 105,
        symbol: 'AVAX/USDT',
        side: 'BUY',
        totalQty: 5000.0,
        filledQty: 5000.0,
        remainingQty: 0.0,
        limitPrice: 29.5,
        arrivalPrice: 28.6,
        benchmarkType: 'ARRIVAL_PRICE',
        urgency: 'NEUTRAL',
        strategy: 'ICEBERG',
        brokerId: 'BROKER_WM',
        status: 'COMPLETED',
        childSlices: generateSlices('EMSX-ORD-105', 5000.0, 5000.0, 5, 29.5, 'BROKER_WM', true),
        avgExecutedPrice: 28.72,
        totalSlippageBps: 4.2,
        participationRatePct: 10.0,
        startedAt: '08:45:10 EST',
        durationMinutes: 25,
        notes: 'Completed iceberg synthetic reserve order',
        trajectory: generateTrajectory(28.6, true),
      },
    ];

    return {
      parentOrders,
      brokers,
      selectedParentOrderId: 'EMSX-ORD-101',
      activeBlotterFilter: {
        side: 'ALL',
        status: 'ALL',
      },
      totalExecutedNotionalUsd: 48920500,
      avgDeskSlippageBps: 1.8,
      activeWorkingSlicesCount: 3,
      isAutoSlicing: true,
    };
  }

  public getState(): BloombergEmsxState {
    return this.state;
  }

  public subscribe(listener: (state: BloombergEmsxState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(listener => listener(this.state));
  }

  public selectParentOrder(orderId: string) {
    this.state.selectedParentOrderId = orderId;
    soundService.playClickSound?.();
    this.notify();
  }

  public stageParentOrder(
    symbol: string,
    side: EmsxOrderSide,
    totalQty: number,
    limitPrice: number,
    arrivalPrice: number,
    strategy: EmsxAlgoStrategy,
    brokerId: string,
    urgency: 'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE',
    totalSlices: number = 6,
    durationMinutes: number = 30
  ) {
    const seq = this.nextSeqNum++;
    const orderId = `EMSX-ORD-${seq}`;
    const sliceQty = Number((totalQty / totalSlices).toFixed(3));

    const childSlices: EmsxChildSlice[] = [];
    for (let i = 0; i < totalSlices; i++) {
      childSlices.push({
        id: `SLICE-${orderId}-${i + 1}`,
        parentOrderId: orderId,
        sliceIndex: i + 1,
        totalSlices,
        qty: sliceQty,
        filledQty: 0,
        limitPrice,
        avgFillPrice: 0,
        brokerId,
        routeStatus: i === 0 ? 'WORKING' : 'PENDING',
        fillProgressPct: 0,
        slippageBps: 0,
        dispatchedAt: new Date().toLocaleTimeString(),
      });
    }

    const newOrder: EmsxParentOrder = {
      id: orderId,
      seqNum: seq,
      symbol,
      side,
      totalQty,
      filledQty: 0,
      remainingQty: totalQty,
      limitPrice,
      arrivalPrice,
      benchmarkType: 'ARRIVAL_PRICE',
      urgency,
      strategy,
      brokerId,
      status: 'ACTIVE_SLICING',
      childSlices,
      avgExecutedPrice: arrivalPrice,
      totalSlippageBps: 0,
      participationRatePct: urgency === 'AGGRESSIVE' ? 25 : urgency === 'PASSIVE' ? 8 : 15,
      startedAt: new Date().toLocaleTimeString() + ' EST',
      durationMinutes,
      notes: `Institutional ${strategy} execution staged via ${brokerId}`,
      trajectory: [
        { timeOffsetMin: 0, scheduledTargetPct: 0, actualFilledPct: 0, benchmarkPrice: arrivalPrice, actualAvgPrice: arrivalPrice },
        { timeOffsetMin: 5, scheduledTargetPct: 20, actualFilledPct: 0, benchmarkPrice: arrivalPrice, actualAvgPrice: arrivalPrice },
        { timeOffsetMin: 15, scheduledTargetPct: 50, actualFilledPct: 0, benchmarkPrice: arrivalPrice, actualAvgPrice: arrivalPrice },
        { timeOffsetMin: 30, scheduledTargetPct: 100, actualFilledPct: 0, benchmarkPrice: arrivalPrice, actualAvgPrice: arrivalPrice },
      ],
    };

    this.state.parentOrders = [newOrder, ...this.state.parentOrders];
    this.state.selectedParentOrderId = orderId;
    this.state.activeWorkingSlicesCount += 1;

    soundService.playOrderPlacedSound?.();
    this.notify();
  }

  public pauseSlicing(orderId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId && ord.status === 'ACTIVE_SLICING') {
        return {
          ...ord,
          status: 'PAUSED',
          childSlices: ord.childSlices.map(s => (s.routeStatus === 'WORKING' ? { ...s, routeStatus: 'PENDING' } : s)),
        };
      }
      return ord;
    });

    soundService.playClickSound?.();
    this.notify();
  }

  public resumeSlicing(orderId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId && ord.status === 'PAUSED') {
        const nextWorking = ord.childSlices.find(s => s.routeStatus === 'PENDING');
        return {
          ...ord,
          status: 'ACTIVE_SLICING',
          childSlices: ord.childSlices.map(s => (s.id === nextWorking?.id ? { ...s, routeStatus: 'WORKING' } : s)),
        };
      }
      return ord;
    });

    soundService.playSuccessSound?.();
    this.notify();
  }

  public cancelRemainingSlices(orderId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId && (ord.status === 'ACTIVE_SLICING' || ord.status === 'PAUSED')) {
        return {
          ...ord,
          status: 'CANCELLED',
          childSlices: ord.childSlices.map(s =>
            s.routeStatus === 'WORKING' || s.routeStatus === 'PENDING' ? { ...s, routeStatus: 'CANCELLED' } : s
          ),
        };
      }
      return ord;
    });

    soundService.playCancel?.();
    this.notify();
  }

  public aggressOrder(orderId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          urgency: 'AGGRESSIVE',
          participationRatePct: Math.min(35, ord.participationRatePct + 10),
          notes: 'Aggressed: Increased participation rate to 35% with dynamic spread crossing',
        };
      }
      return ord;
    });

    soundService.playBellSound?.();
    this.notify();
  }

  public reRouteBroker(orderId: string, newBrokerId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          brokerId: newBrokerId,
          childSlices: ord.childSlices.map(s => (s.routeStatus !== 'FILLED' ? { ...s, brokerId: newBrokerId } : s)),
        };
      }
      return ord;
    });

    soundService.playClickSound?.();
    this.notify();
  }

  public triggerNextSliceFill(orderId: string) {
    this.state.parentOrders = this.state.parentOrders.map(ord => {
      if (ord.id === orderId && ord.status === 'ACTIVE_SLICING') {
        const workingSlice = ord.childSlices.find(s => s.routeStatus === 'WORKING');
        if (!workingSlice) return ord;

        const slippage = Number((Math.random() * 2.8 - 1.2).toFixed(1));
        const fillPrice =
          ord.side === 'BUY'
            ? Number((ord.arrivalPrice * (1 + slippage / 10000)).toFixed(2))
            : Number((ord.arrivalPrice * (1 - slippage / 10000)).toFixed(2));

        const updatedSlices = ord.childSlices.map(s => {
          if (s.id === workingSlice.id) {
            return {
              ...s,
              routeStatus: 'FILLED' as const,
              filledQty: s.qty,
              fillProgressPct: 100,
              avgFillPrice: fillPrice,
              slippageBps: slippage,
              completedAt: new Date().toLocaleTimeString(),
            };
          }
          return s;
        });

        // Set next pending slice to working
        const nextPending = updatedSlices.find(s => s.routeStatus === 'PENDING');
        if (nextPending) {
          nextPending.routeStatus = 'WORKING';
          nextPending.dispatchedAt = new Date().toLocaleTimeString();
        }

        const newFilledQty = Number(
          updatedSlices.reduce((sum, s) => (s.routeStatus === 'FILLED' ? sum + s.qty : sum), 0).toFixed(3)
        );
        const newRemaining = Number(Math.max(0, ord.totalQty - newFilledQty).toFixed(3));
        const allDone = newRemaining <= 0;

        return {
          ...ord,
          filledQty: newFilledQty,
          remainingQty: newRemaining,
          status: allDone ? ('COMPLETED' as const) : ord.status,
          childSlices: updatedSlices,
          totalSlippageBps: Number((ord.totalSlippageBps * 0.7 + slippage * 0.3).toFixed(1)),
        };
      }
      return ord;
    });

    soundService.playOrderPlacedSound?.();
    this.notify();
  }

  private startAutoSlicing() {
    if (this.simulationTimer) clearInterval(this.simulationTimer);

    this.simulationTimer = setInterval(() => {
      if (!this.state.isAutoSlicing) return;

      const activeOrder = this.state.parentOrders.find(
        o => o.status === 'ACTIVE_SLICING' && o.remainingQty > 0
      );
      if (activeOrder && Math.random() > 0.4) {
        this.triggerNextSliceFill(activeOrder.id);
      }
    }, 4500);
  }
}

export const bloombergEmsxService = new BloombergEmsxService();
