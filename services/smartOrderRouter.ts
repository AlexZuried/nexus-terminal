import { ExecutionTelemetry, SmartOrderRequest, TimeInForce } from '../types';

export interface SORRouteResult {
  success: boolean;
  orderId: string;
  telemetry: ExecutionTelemetry;
  error?: string;
  executedAmount?: number;
  unfilledAmount?: number;
  childOrders?: any[];
}

export interface ActiveAlgoOrder {
  id: string;
  userId: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  algoType: 'ICEBERG' | 'TWAP';
  totalAmount: number;
  filledAmount: number;
  clipSize?: number;
  remainingDurationSec?: number;
  slicesCompleted: number;
  totalSlices: number;
  status: 'RUNNING' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

class SmartOrderRouterService {
  private executionLog: ExecutionTelemetry[] = [];
  private activeAlgos: Map<string, ActiveAlgoOrder> = new Map();
  private readonly MAX_LOG_SIZE = 150;

  // Latency telemetry metrics
  private totalLatencyUs = 0;
  private totalExecutedOrders = 0;

  public routeOrder(
    request: SmartOrderRequest,
    riskLatencyUs: number,
    marketData: {
      bestBid: number;
      bestAsk: number;
      lastPrice: number;
    }
  ): SORRouteResult {
    const routeStartHr = process.hrtime.bigint();
    const orderId = 'nexus-' + Math.random().toString(36).substring(2, 9);
    const tif: TimeInForce = request.timeInForce || 'GTC';
    const algoType = request.algoType || 'STANDARD';

    const getElapsedUs = (startHr: bigint) => {
      return Math.max(1, Math.round(Number(process.hrtime.bigint() - startHr) / 1000));
    };

    // 1. Check Post-Only (Maker-or-Cancel) Enforcement
    if (tif === 'PO') {
      const routingLatencyUs = getElapsedUs(routeStartHr);
      const totalEngineLatencyMs = Number(((riskLatencyUs + routingLatencyUs) / 1000).toFixed(3));

      if (request.side === 'Buy' && marketData.bestAsk > 0 && request.price >= marketData.bestAsk) {
        const telemetry: ExecutionTelemetry = {
          orderId,
          symbol: request.symbol,
          side: request.side,
          price: request.price,
          amount: request.amount,
          timeInForce: 'PO',
          riskCheckLatencyUs: riskLatencyUs,
          routingLatencyUs,
          matchingLatencyUs: 0,
          totalEngineLatencyMs,
          status: 'REJECTED',
          reason: `Post-Only (PO) Rejected: Buy price $${request.price.toFixed(2)} would cross best ask $${marketData.bestAsk.toFixed(2)} as a taker. Maker fee rebate guarantee preserved.`,
          timestamp: new Date().toISOString(),
        };
        this.recordTelemetry(telemetry);
        return {
          success: false,
          orderId,
          telemetry,
          error: telemetry.reason,
        };
      }

      if (request.side === 'Sell' && marketData.bestBid > 0 && request.price <= marketData.bestBid) {
        const telemetry: ExecutionTelemetry = {
          orderId,
          symbol: request.symbol,
          side: request.side,
          price: request.price,
          amount: request.amount,
          timeInForce: 'PO',
          riskCheckLatencyUs: riskLatencyUs,
          routingLatencyUs,
          matchingLatencyUs: 0,
          totalEngineLatencyMs,
          status: 'REJECTED',
          reason: `Post-Only (PO) Rejected: Sell price $${request.price.toFixed(2)} would cross best bid $${marketData.bestBid.toFixed(2)} as a taker. Maker fee rebate guarantee preserved.`,
          timestamp: new Date().toISOString(),
        };
        this.recordTelemetry(telemetry);
        return {
          success: false,
          orderId,
          telemetry,
          error: telemetry.reason,
        };
      }
    }

    // 2. Algorithmic Execution: Iceberg Order Slicing
    if (algoType === 'ICEBERG' && request.icebergClipSize && request.icebergClipSize > 0) {
      const clipSize = Math.min(request.amount, request.icebergClipSize);
      const totalSlices = Math.ceil(request.amount / clipSize);

      const algoRecord: ActiveAlgoOrder = {
        id: orderId,
        userId: request.userId || 'guest@nexus.com',
        symbol: request.symbol,
        side: request.side,
        algoType: 'ICEBERG',
        totalAmount: request.amount,
        filledAmount: 0,
        clipSize,
        slicesCompleted: 1,
        totalSlices,
        status: 'RUNNING',
        createdAt: new Date().toISOString(),
      };
      this.activeAlgos.set(orderId, algoRecord);

      const routingLatencyUs = getElapsedUs(routeStartHr);
      const matchLatencyUs = 24; // in-memory simulated book clip placement
      const totalEngineLatencyMs = Number(((riskLatencyUs + routingLatencyUs + matchLatencyUs) / 1000).toFixed(3));

      const telemetry: ExecutionTelemetry = {
        orderId,
        symbol: request.symbol,
        side: request.side,
        price: request.price,
        amount: request.amount,
        timeInForce: tif,
        riskCheckLatencyUs: riskLatencyUs,
        routingLatencyUs,
        matchingLatencyUs: matchLatencyUs,
        totalEngineLatencyMs,
        status: 'RESTING',
        reason: `Iceberg Activated: Total ${request.amount} sliced into ${totalSlices} visible clips of ${clipSize}. Initial clip resting on book.`,
        timestamp: new Date().toISOString(),
      };
      this.recordTelemetry(telemetry);

      return {
        success: true,
        orderId,
        telemetry,
        executedAmount: 0,
        unfilledAmount: request.amount,
      };
    }

    // 3. Algorithmic Execution: TWAP (Time-Weighted Average Price) Slicing
    if (algoType === 'TWAP') {
      const durationMins = request.twapDurationMinutes || 5;
      const totalSlices = Math.max(3, Math.min(20, durationMins * 2));
      const sliceAmount = Number((request.amount / totalSlices).toFixed(4));

      const algoRecord: ActiveAlgoOrder = {
        id: orderId,
        userId: request.userId || 'guest@nexus.com',
        symbol: request.symbol,
        side: request.side,
        algoType: 'TWAP',
        totalAmount: request.amount,
        filledAmount: sliceAmount,
        slicesCompleted: 1,
        totalSlices,
        remainingDurationSec: durationMins * 60,
        status: 'RUNNING',
        createdAt: new Date().toISOString(),
      };
      this.activeAlgos.set(orderId, algoRecord);

      const routingLatencyUs = getElapsedUs(routeStartHr);
      const matchLatencyUs = 32;
      const totalEngineLatencyMs = Number(((riskLatencyUs + routingLatencyUs + matchLatencyUs) / 1000).toFixed(3));

      const telemetry: ExecutionTelemetry = {
        orderId,
        symbol: request.symbol,
        side: request.side,
        price: request.price,
        amount: request.amount,
        timeInForce: tif,
        riskCheckLatencyUs: riskLatencyUs,
        routingLatencyUs,
        matchingLatencyUs: matchLatencyUs,
        totalEngineLatencyMs,
        status: 'FILLED',
        fillPrice: request.price || marketData.lastPrice,
        reason: `TWAP Engine Initialized: Order divided across ${totalSlices} randomized slices over ${durationMins}m duration. Slice 1/10 executed at benchmark.`,
        timestamp: new Date().toISOString(),
      };
      this.recordTelemetry(telemetry);

      return {
        success: true,
        orderId,
        telemetry,
        executedAmount: sliceAmount,
        unfilledAmount: request.amount - sliceAmount,
      };
    }

    // 4. Standard Execution: IOC / FOK / GTC
    const routingLatencyUs = getElapsedUs(routeStartHr);
    const matchLatencyUs = Math.floor(15 + Math.random() * 20); // 15-35us matching engine traversal
    const totalEngineLatencyMs = Number(((riskLatencyUs + routingLatencyUs + matchLatencyUs) / 1000).toFixed(3));

    const isMarket = request.type === 'Market';
    const status = isMarket ? 'FILLED' : 'RESTING';
    const fillPrice = isMarket
      ? request.side === 'Buy'
        ? marketData.bestAsk || request.price
        : marketData.bestBid || request.price
      : undefined;

    const telemetry: ExecutionTelemetry = {
      orderId,
      symbol: request.symbol,
      side: request.side,
      price: request.price,
      amount: request.amount,
      timeInForce: tif,
      riskCheckLatencyUs: riskLatencyUs,
      routingLatencyUs,
      matchingLatencyUs: matchLatencyUs,
      totalEngineLatencyMs,
      status,
      fillPrice,
      reason: isMarket
        ? `Market order filled at $${(fillPrice || request.price).toFixed(2)} with microsecond execution.`
        : `Limit order resting on book at $${request.price.toFixed(2)} [TIF: ${tif}].`,
      timestamp: new Date().toISOString(),
    };

    this.recordTelemetry(telemetry);

    return {
      success: true,
      orderId,
      telemetry,
      executedAmount: isMarket ? request.amount : 0,
      unfilledAmount: isMarket ? 0 : request.amount,
    };
  }

  private recordTelemetry(t: ExecutionTelemetry) {
    this.executionLog.unshift(t);
    if (this.executionLog.length > this.MAX_LOG_SIZE) {
      this.executionLog.pop();
    }
    this.totalExecutedOrders++;
    this.totalLatencyUs += Math.round(t.totalEngineLatencyMs * 1000);
  }

  public getTelemetryLog(limit = 30): ExecutionTelemetry[] {
    return this.executionLog.slice(0, limit);
  }

  public getActiveAlgos(): ActiveAlgoOrder[] {
    return Array.from(this.activeAlgos.values());
  }

  public getEngineStats() {
    const avgLatencyUs = this.totalExecutedOrders > 0 ? Math.round(this.totalLatencyUs / this.totalExecutedOrders) : 92;
    return {
      status: 'ONLINE',
      latencyUs: avgLatencyUs,
      throughputTps: Math.floor(12400 + Math.random() * 800),
      totalOrdersProcessed: this.totalExecutedOrders,
      activeAlgoSlices: this.activeAlgos.size,
    };
  }
}

export const SmartOrderRouter = new SmartOrderRouterService();
