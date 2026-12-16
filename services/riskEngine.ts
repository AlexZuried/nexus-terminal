import { PreTradeRiskProfile, STPMode } from '../types';

interface PreTradeCheckInput {
  userId: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  type: 'Limit' | 'Market';
  price: number;
  amount: number;
  currentMidPrice: number;
  existingOpenOrders: any[];
}

export interface PreTradeCheckResult {
  passed: boolean;
  code: string;
  reason?: string;
  latencyUs: number; // microseconds
  stpAction?: {
    mode: STPMode;
    cancelledMakerOrderIds?: string[];
  };
}

export interface RiskAuditEvent {
  id: string;
  timestamp: string;
  userId: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  type: string;
  price: number;
  amount: number;
  notional: number;
  passed: boolean;
  code: string;
  detail: string;
  latencyUs: number;
}

class PreTradeRiskEngineService {
  private profiles: Map<string, PreTradeRiskProfile> = new Map();
  private auditLog: RiskAuditEvent[] = [];
  private readonly MAX_AUDIT_LOG_SIZE = 100;

  // Global Engine Telemetry counters
  private totalOrdersEvaluated = 0;
  private totalFatFingerBlocked = 0;
  private totalSTPInterceptions = 0;

  constructor() {
    // Default guest profile with institutional constraints
    this.getOrCreateProfile('guest@nexus.com');
  }

  public getOrCreateProfile(userId: string): PreTradeRiskProfile {
    if (!this.profiles.has(userId)) {
      this.profiles.set(userId, {
        userId,
        priceBandPercent: 5.0, // ±5.0% price collar protection
        maxNotionalPerOrder: 50000.0, // $50,000 max single order notional
        maxSlippagePercent: 1.0, // 1.0% max slippage on aggressive taker
        stpMode: 'CANCEL_TAKER',
        fatFingerRejections: 0,
        stpInterceptions: 0,
        totalRiskChecksPassed: 0,
      });
    }
    return this.profiles.get(userId)!;
  }

  public updateProfile(userId: string, updates: Partial<PreTradeRiskProfile>): PreTradeRiskProfile {
    const profile = this.getOrCreateProfile(userId);
    if (updates.priceBandPercent !== undefined) profile.priceBandPercent = Math.max(0.5, updates.priceBandPercent);
    if (updates.maxNotionalPerOrder !== undefined) profile.maxNotionalPerOrder = Math.max(100, updates.maxNotionalPerOrder);
    if (updates.maxSlippagePercent !== undefined) profile.maxSlippagePercent = Math.max(0.1, updates.maxSlippagePercent);
    if (updates.stpMode !== undefined) profile.stpMode = updates.stpMode;
    return profile;
  }

  public evaluateOrder(input: PreTradeCheckInput): PreTradeCheckResult {
    const startTimeHr = process.hrtime.bigint();
    this.totalOrdersEvaluated++;

    const profile = this.getOrCreateProfile(input.userId);
    const notional = input.amount * (input.price || input.currentMidPrice);

    // Helper to calculate microsecond latency
    const getLatencyUs = () => {
      const elapsedNs = Number(process.hrtime.bigint() - startTimeHr);
      return Math.max(1, Math.round(elapsedNs / 1000));
    };

    // 1. Max Notional Guard
    if (notional > profile.maxNotionalPerOrder) {
      const latencyUs = getLatencyUs();
      this.recordAudit({
        userId: input.userId,
        symbol: input.symbol,
        side: input.side,
        type: input.type,
        price: input.price,
        amount: input.amount,
        notional,
        passed: false,
        code: 'MAX_NOTIONAL_EXCEEDED',
        detail: `Notional $${notional.toFixed(2)} exceeds max allowable ceiling of $${profile.maxNotionalPerOrder.toLocaleString()}`,
        latencyUs,
      });

      return {
        passed: false,
        code: 'MAX_NOTIONAL_EXCEEDED',
        reason: `Risk Guard: Order notional value ($${notional.toFixed(2)}) exceeds single-order risk limit ($${profile.maxNotionalPerOrder.toLocaleString()}).`,
        latencyUs,
      };
    }

    // 2. Price Collar / Fat-Finger Protection
    if (input.type === 'Limit' && input.currentMidPrice > 0 && input.price > 0) {
      const deviationPercent = (Math.abs(input.price - input.currentMidPrice) / input.currentMidPrice) * 100;
      if (deviationPercent > profile.priceBandPercent) {
        this.totalFatFingerBlocked++;
        profile.fatFingerRejections++;
        const latencyUs = getLatencyUs();

        this.recordAudit({
          userId: input.userId,
          symbol: input.symbol,
          side: input.side,
          type: input.type,
          price: input.price,
          amount: input.amount,
          notional,
          passed: false,
          code: 'FAT_FINGER_VIOLATION',
          detail: `Price $${input.price.toFixed(2)} deviates ${deviationPercent.toFixed(2)}% from mid-market $${input.currentMidPrice.toFixed(2)} (threshold: ±${profile.priceBandPercent}%)`,
          latencyUs,
        });

        return {
          passed: false,
          code: 'FAT_FINGER_VIOLATION',
          reason: `Fat-Finger Guard: Order price $${input.price.toFixed(2)} deviates ${deviationPercent.toFixed(1)}% from mid-market ($${input.currentMidPrice.toFixed(2)}). Exceeds ±${profile.priceBandPercent}% price collar.`,
          latencyUs,
        };
      }
    }

    // 3. Self-Trade Prevention (STP)
    // Check if the order would cross any of the user's existing open orders on the opposite side
    const normalizedSymbol = input.symbol.includes('/') ? input.symbol : input.symbol.replace('USDT', '/USDT');
    const conflictingMakerOrders = input.existingOpenOrders.filter((order) => {
      if (order.userId !== input.userId || order.status !== 'Open') return false;
      if (order.pair !== normalizedSymbol) return false;

      // Conflict condition:
      // Incoming Buy Limit >= Resting Sell Limit
      // Incoming Sell Limit <= Resting Buy Limit
      if (input.side === 'Buy' && order.side === 'Sell') {
        return input.price >= order.price;
      }
      if (input.side === 'Sell' && order.side === 'Buy') {
        return input.price <= order.price;
      }
      return false;
    });

    if (conflictingMakerOrders.length > 0) {
      this.totalSTPInterceptions++;
      profile.stpInterceptions++;
      const latencyUs = getLatencyUs();
      const conflictingIds = conflictingMakerOrders.map((o) => o.id);

      if (profile.stpMode === 'CANCEL_TAKER') {
        this.recordAudit({
          userId: input.userId,
          symbol: input.symbol,
          side: input.side,
          type: input.type,
          price: input.price,
          amount: input.amount,
          notional,
          passed: false,
          code: 'STP_INTERCEPTION_TAKER_CANCELLED',
          detail: `Self-Trade Prevention triggered against ${conflictingIds.length} maker order(s). Taker order cancelled per STP policy.`,
          latencyUs,
        });

        return {
          passed: false,
          code: 'STP_INTERCEPTION_TAKER_CANCELLED',
          reason: `Self-Trade Prevention (STP): Order would match with your resting ${conflictingMakerOrders[0].side} order at $${conflictingMakerOrders[0].price}. Incoming order rejected per CANCEL_TAKER policy.`,
          latencyUs,
          stpAction: {
            mode: 'CANCEL_TAKER',
            cancelledMakerOrderIds: [],
          },
        };
      }

      if (profile.stpMode === 'CANCEL_MAKER' || profile.stpMode === 'CANCEL_BOTH') {
        this.recordAudit({
          userId: input.userId,
          symbol: input.symbol,
          side: input.side,
          type: input.type,
          price: input.price,
          amount: input.amount,
          notional,
          passed: profile.stpMode === 'CANCEL_MAKER',
          code: `STP_INTERCEPTION_${profile.stpMode}`,
          detail: `Self-trade resolved by cancelling ${conflictingIds.length} resting maker order(s).`,
          latencyUs,
        });

        return {
          passed: profile.stpMode === 'CANCEL_MAKER',
          code: `STP_INTERCEPTION_${profile.stpMode}`,
          reason: profile.stpMode === 'CANCEL_BOTH' ? 'Self-Trade Prevention: Both maker and taker orders cancelled.' : undefined,
          latencyUs,
          stpAction: {
            mode: profile.stpMode,
            cancelledMakerOrderIds: conflictingIds,
          },
        };
      }
    }

    // Risk checks passed
    profile.totalRiskChecksPassed++;
    const latencyUs = getLatencyUs();

    this.recordAudit({
      userId: input.userId,
      symbol: input.symbol,
      side: input.side,
      type: input.type,
      price: input.price,
      amount: input.amount,
      notional,
      passed: true,
      code: 'PRE_TRADE_RISK_APPROVED',
      detail: `Passed Price Collar (±${profile.priceBandPercent}%), Notional Cap ($${profile.maxNotionalPerOrder.toLocaleString()}), and STP validation.`,
      latencyUs,
    });

    return {
      passed: true,
      code: 'PRE_TRADE_RISK_APPROVED',
      latencyUs,
    };
  }

  private recordAudit(event: Omit<RiskAuditEvent, 'id' | 'timestamp'>) {
    const auditItem: RiskAuditEvent = {
      ...event,
      id: 'risk-' + Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };

    this.auditLog.unshift(auditItem);
    if (this.auditLog.length > this.MAX_AUDIT_LOG_SIZE) {
      this.auditLog.pop();
    }
  }

  public getAuditLog(userId?: string): RiskAuditEvent[] {
    if (userId) {
      return this.auditLog.filter((e) => e.userId === userId);
    }
    return this.auditLog;
  }

  public getTelemetryStats() {
    return {
      totalOrdersEvaluated: this.totalOrdersEvaluated,
      totalFatFingerBlocked: this.totalFatFingerBlocked,
      totalSTPInterceptions: this.totalSTPInterceptions,
      auditLogSize: this.auditLog.length,
    };
  }
}

export const PreTradeRiskEngine = new PreTradeRiskEngineService();
