import { 
  AlmgrenChrissParameters, 
  AlmgrenChrissExecutionPlan, 
  TrajectoryPoint, 
  DarkCrossOrder, 
  OtcRfqQuote, 
  DarkPoolTradeBlotterEvent, 
  DarkPoolState 
} from '../../types';
import { soundService } from '../system/soundService';

export class DarkPoolService {
  private state: DarkPoolState;
  private listeners: Array<(state: DarkPoolState) => void> = [];
  private crossTimer: any = null;
  private rfqCountdownTimer: any = null;

  constructor() {
    this.state = {
      activeRestingOrders: this.getInitialRestingOrders(),
      userOrders: [],
      activeRfqQuotes: [],
      tradeBlotter: this.getInitialTradeBlotter(),
      totalVolumeClearedUsd: 184520900,
      totalSlippageSavedUsd: 382450,
      averageImprovementBps: 16.8,
      activeCrossingParticipants: 28,
      almgrenPlan: null
    };

    // Calculate default execution plan for BTC
    this.state.almgrenPlan = this.calculateAlmgrenChrissPlan({
      asset: 'BTC/USDT',
      initialShares: 250, // 250 BTC (~$16.5M)
      currentMidPrice: 66250,
      executionHorizonHours: 4,
      intervalsCount: 20,
      riskAversion: 2.5e-6,
      dailyVolatility: 0.042,
      temporaryImpactEta: 3.2e-6,
      permanentImpactGamma: 1.5e-7
    });

    this.startCrossingEngine();
  }

  // ==========================================
  // ALMGREN-CHRISS OPTIMAL TRAJECTORY SOLVER
  // ==========================================
  public calculateAlmgrenChrissPlan(params: AlmgrenChrissParameters): AlmgrenChrissExecutionPlan {
    const {
      asset,
      initialShares,
      currentMidPrice,
      executionHorizonHours,
      intervalsCount,
      riskAversion,
      dailyVolatility,
      temporaryImpactEta,
      permanentImpactGamma
    } = params;

    const N = Math.max(4, intervalsCount);
    const T = Math.max(0.5, executionHorizonHours);
    const tau = T / N; // interval length in hours
    const X0 = initialShares;
    const totalNotionalUsd = X0 * currentMidPrice;

    // Convert daily volatility to hourly: sigma_h = sigma_daily / sqrt(24)
    const sigmaHourly = dailyVolatility / Math.sqrt(24);

    // Compute Urgency Parameter Kappa:
    // Continuum approximation: kappa = sqrt( (lambda * sigma^2) / eta )
    const term = (riskAversion * Math.pow(sigmaHourly, 2) * Math.pow(tau, 2)) / (2 * temporaryImpactEta);
    let kappa: number;
    if (term > 0.0000001 && term < 10) {
      // Exact discrete solution: cosh(kappa * tau) = 1 + term
      kappa = Math.acosh(1 + term) / tau;
    } else {
      kappa = Math.sqrt((riskAversion * Math.pow(sigmaHourly, 2)) / Math.max(1e-9, temporaryImpactEta));
    }

    if (isNaN(kappa) || kappa <= 0) {
      kappa = 0.85;
    }

    const halfLifeHours = Math.log(2) / kappa;
    const sinhKT = Math.sinh(kappa * T);

    const trajectory: TrajectoryPoint[] = [];
    let prevOptimal = X0;
    let totalTempCostUsd = 0;
    let varianceSum = 0;
    let twapTempCostUsd = 0;

    for (let j = 0; j <= N; j++) {
      const tj = j * tau;
      
      // Hyperbolic optimal decay
      let optimalHoldings: number;
      if (j === N) {
        optimalHoldings = 0;
      } else if (sinhKT > 0 && isFinite(sinhKT)) {
        optimalHoldings = X0 * (Math.sinh(kappa * (T - tj)) / sinhKT);
      } else {
        optimalHoldings = X0 * Math.exp(-kappa * tj);
      }
      optimalHoldings = Math.max(0, Math.min(X0, optimalHoldings));

      // Trade size on step j (for j >= 1)
      const optimalTradeSize = j === 0 ? 0 : Math.max(0, prevOptimal - optimalHoldings);
      prevOptimal = optimalHoldings;

      // Naive Linear TWAP
      const twapHoldings = Math.max(0, X0 * (1 - j / N));
      const twapTradeSize = j === 0 ? 0 : X0 / N;

      // Aggressive front-loaded decay (quadratic)
      const aggressiveHoldings = Math.max(0, X0 * Math.pow(1 - j / N, 2.2));

      // Temporary and permanent price impact
      // Temporary impact price displacement = eta * (tradeSize / tau)
      const tempDisplacementUsd = temporaryImpactEta * (optimalTradeSize / Math.max(0.01, tau)) * currentMidPrice;
      const stepTempCostUsd = optimalTradeSize * tempDisplacementUsd;
      totalTempCostUsd += stepTempCostUsd;

      // Permanent impact price drop = gamma * cumulative_traded * currentMidPrice
      const cumulativeTraded = X0 - optimalHoldings;
      const permPriceDropUsd = permanentImpactGamma * cumulativeTraded * currentMidPrice;
      const instantaneousPrice = Math.max(currentMidPrice * 0.7, currentMidPrice - permPriceDropUsd - tempDisplacementUsd);

      // TWAP temp cost comparison
      const twapDisplacement = temporaryImpactEta * (twapTradeSize / Math.max(0.01, tau)) * currentMidPrice;
      twapTempCostUsd += twapTradeSize * twapDisplacement;

      // Variance accumulation
      varianceSum += Math.pow(sigmaHourly * currentMidPrice, 2) * tau * Math.pow(optimalHoldings, 2);

      trajectory.push({
        step: j,
        timeHours: Number(tj.toFixed(2)),
        optimalHoldingsRemaining: Number(optimalHoldings.toFixed(4)),
        optimalTradeSize: Number(optimalTradeSize.toFixed(4)),
        twapHoldingsRemaining: Number(twapHoldings.toFixed(4)),
        twapTradeSize: Number(twapTradeSize.toFixed(4)),
        aggressiveHoldingsRemaining: Number(aggressiveHoldings.toFixed(4)),
        temporaryImpactCostUsd: Number(stepTempCostUsd.toFixed(2)),
        permanentImpactCostUsd: Number((cumulativeTraded * permPriceDropUsd * 0.5).toFixed(2)),
        instantaneousPrice: Number(instantaneousPrice.toFixed(2))
      });
    }

    // Closed-form Expected Costs:
    // Permanent impact cost = 0.5 * gamma * X0^2 * S0
    const totalPermanentCostUsd = 0.5 * permanentImpactGamma * Math.pow(X0, 2) * currentMidPrice;
    const expectedTotalCostUsd = totalTempCostUsd + totalPermanentCostUsd;
    const twapExpectedCostUsd = twapTempCostUsd + totalPermanentCostUsd;

    const varianceOfCostUsd = varianceSum;
    const stdDevCostUsd = Math.sqrt(Math.max(0, varianceOfCostUsd));
    const valueAtRisk95Usd = expectedTotalCostUsd + 1.645 * stdDevCostUsd;

    // Slippage savings vs lit central limit order book (which typically incurs 30-70 bps market impact for this block size)
    const litBookImpactUsd = totalNotionalUsd * 0.0055; // 55 bps baseline for massive blocks
    const estimatedSavingsUsd = Math.max(1200, litBookImpactUsd - expectedTotalCostUsd);
    const estimatedSavingsBps = (estimatedSavingsUsd / totalNotionalUsd) * 10000;

    return {
      asset,
      initialShares: X0,
      totalNotionalUsd,
      trajectory,
      expectedTotalCostUsd: Number(expectedTotalCostUsd.toFixed(2)),
      varianceOfCostUsd: Number(varianceOfCostUsd.toFixed(2)),
      valueAtRisk95Usd: Number(valueAtRisk95Usd.toFixed(2)),
      twapExpectedCostUsd: Number(twapExpectedCostUsd.toFixed(2)),
      estimatedSavingsUsd: Number(estimatedSavingsUsd.toFixed(2)),
      estimatedSavingsBps: Number(estimatedSavingsBps.toFixed(1)),
      halfLifeHours: Number(halfLifeHours.toFixed(2)),
      urgencyKappa: Number(kappa.toFixed(4))
    };
  }

  public updateAlmgrenPlan(params: AlmgrenChrissParameters): AlmgrenChrissExecutionPlan {
    const plan = this.calculateAlmgrenChrissPlan(params);
    this.state.almgrenPlan = plan;
    this.notifyListeners();
    return plan;
  }

  // ==========================================
  // DARK POOL CROSSING ENGINE & RESTING ORDERS
  // ==========================================
  public placeDarkOrder(order: Omit<DarkCrossOrder, 'id' | 'timestamp' | 'status' | 'filledSizeTokens' | 'avgFillPrice' | 'isUserOrder'>): DarkCrossOrder {
    const newOrder: DarkCrossOrder = {
      ...order,
      id: `DARK-${Date.now().toString().slice(-6)}`,
      timestamp: Date.now(),
      status: 'RESTING',
      filledSizeTokens: 0,
      avgFillPrice: 0,
      isUserOrder: true
    };

    this.state.userOrders.unshift(newOrder);
    soundService.playOrderPlaced();

    // Trigger instant crossing inspection
    this.matchDarkCrossingCycle();
    this.notifyListeners();
    return newOrder;
  }

  public cancelDarkOrder(orderId: string): void {
    const order = this.state.userOrders.find(o => o.id === orderId);
    if (order && order.status === 'RESTING') {
      order.status = 'CANCELLED';
      soundService.playOrderCancelled();
      this.notifyListeners();
    }
  }

  // Simulates periodic dark crossing batch auctions & midpoint prints
  private startCrossingEngine(): void {
    if (this.crossTimer) clearInterval(this.crossTimer);

    this.crossTimer = setInterval(() => {
      if (this.listeners.length === 0) return;
      this.matchDarkCrossingCycle();
    }, 4500);
  }

  private matchDarkCrossingCycle(): void {
    // Current live midpoint references
    const prices: Record<string, number> = {
      'BTC/USDT': 66250 + (Math.random() - 0.5) * 40,
      'ETH/USDT': 3485 + (Math.random() - 0.5) * 4,
      'SOL/USDT': 152.4 + (Math.random() - 0.5) * 0.4,
      'AVAX/USDT': 28.5 + (Math.random() - 0.5) * 0.1,
      'SUI/USDT': 1.95 + (Math.random() - 0.5) * 0.02
    };

    // 1. Check if user orders match resting institutional liquidity
    for (const userOrder of this.state.userOrders) {
      if (userOrder.status !== 'RESTING') continue;

      const midPrice = prices[userOrder.asset] || 66250;
      const oppositeSide = userOrder.side === 'BUY' ? 'SELL' : 'BUY';

      // Find opposite resting counterparty
      const matchCandidate = this.state.activeRestingOrders.find(
        o => o.asset === userOrder.asset && 
             o.side === oppositeSide && 
             o.status === 'RESTING' &&
             (userOrder.sizeTokens - userOrder.filledSizeTokens) >= userOrder.minQuantityTokens
      );

      if (matchCandidate) {
        const fillQty = Math.min(
          userOrder.sizeTokens - userOrder.filledSizeTokens,
          matchCandidate.sizeTokens - matchCandidate.filledSizeTokens
        );

        if (fillQty > 0) {
          const matchPrice = midPrice; // True Midpoint Cross
          userOrder.filledSizeTokens += fillQty;
          userOrder.avgFillPrice = matchPrice;
          if (userOrder.filledSizeTokens >= userOrder.sizeTokens * 0.999) {
            userOrder.status = 'FILLED';
          } else {
            userOrder.status = 'PARTIALLY_FILLED';
          }

          matchCandidate.filledSizeTokens += fillQty;
          if (matchCandidate.filledSizeTokens >= matchCandidate.sizeTokens * 0.999) {
            matchCandidate.status = 'FILLED';
          }

          // Compute price improvement: half the lit spread (~15 bps on average)
          const improvementBps = 14.2 + (Math.random() * 4.5);
          const notionalUsd = fillQty * matchPrice;
          const slippageSaved = (notionalUsd * improvementBps) / 10000;

          // Record Trade Blotter Event
          const blotterEvent: DarkPoolTradeBlotterEvent = {
            id: `CROSS-${Date.now().toString().slice(-6)}`,
            timestamp: Date.now(),
            asset: userOrder.asset,
            side: userOrder.side,
            sizeTokens: fillQty,
            notionalUsd,
            executionPrice: matchPrice,
            litMidPrice: midPrice,
            priceImprovementBps: Number(improvementBps.toFixed(1)),
            slippageSavedUsd: Number(slippageSaved.toFixed(2)),
            matchMechanism: userOrder.pegType === 'VWAP_PEG' ? 'VWAP_CROSS' : 'MIDPOINT_CROSS',
            counterpartyA: 'YOU (PORTFOLIO_DESK)',
            counterpartyB: matchCandidate.institutionTag,
            settlementType: 'ATOMIC_NETTED'
          };

          this.state.tradeBlotter.unshift(blotterEvent);
          this.state.totalVolumeClearedUsd += notionalUsd;
          this.state.totalSlippageSavedUsd += slippageSaved;
          soundService.playAlert();
          this.notifyListeners();
          return;
        }
      }
    }

    // 2. Background institutional cross between two external institutional desks
    if (Math.random() < 0.6) {
      const assets = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'AVAX/USDT', 'SUI/USDT'];
      const chosenAsset = assets[Math.floor(Math.random() * assets.length)];
      const mid = prices[chosenAsset] || 66250;

      const baseTokens = chosenAsset.startsWith('BTC') ? (15 + Math.random() * 40) :
                         chosenAsset.startsWith('ETH') ? (150 + Math.random() * 500) :
                         chosenAsset.startsWith('SOL') ? (1500 + Math.random() * 4000) : (10000 + Math.random() * 25000);

      const notional = baseTokens * mid;
      const improvementBps = 12.5 + Math.random() * 8.0;
      const slippageSaved = (notional * improvementBps) / 10000;

      const desks = [
        'WINTERMUTE-CROSS', 'JUMP-CRYPTO-MM', 'SIG-VOL-DESK', 
        'CUMBERLAND-OTC', 'FLOW-INTERNAL', 'QUANT-ALPHA-9', 
        'FALCONX-PRIME', 'TOWER-RESEARCH', 'B2C2-INSTITUTIONAL'
      ];
      const cpA = desks[Math.floor(Math.random() * desks.length)];
      let cpB = desks[Math.floor(Math.random() * desks.length)];
      while (cpB === cpA) cpB = desks[Math.floor(Math.random() * desks.length)];

      const blotterEvent: DarkPoolTradeBlotterEvent = {
        id: `CROSS-${Date.now().toString().slice(-6)}`,
        timestamp: Date.now(),
        asset: chosenAsset,
        side: Math.random() > 0.5 ? 'BUY' : 'SELL',
        sizeTokens: Number(baseTokens.toFixed(4)),
        notionalUsd: Number(notional.toFixed(2)),
        executionPrice: Number(mid.toFixed(2)),
        litMidPrice: Number(mid.toFixed(2)),
        priceImprovementBps: Number(improvementBps.toFixed(1)),
        slippageSavedUsd: Number(slippageSaved.toFixed(2)),
        matchMechanism: Math.random() > 0.3 ? 'MIDPOINT_CROSS' : 'VWAP_CROSS',
        counterpartyA: cpA,
        counterpartyB: cpB,
        settlementType: 'ATOMIC_NETTED'
      };

      this.state.tradeBlotter.unshift(blotterEvent);
      if (this.state.tradeBlotter.length > 50) this.state.tradeBlotter.pop();
      this.state.totalVolumeClearedUsd += notional;
      this.state.totalSlippageSavedUsd += slippageSaved;
      this.notifyListeners();
    }
  }

  // ==========================================
  // BILATERAL OTC RFQ (REQUEST-FOR-QUOTE) MULTIPLEXER
  // ==========================================
  public requestOtcRfq(asset: string, side: 'BUY' | 'SELL', notionalUsd: number): OtcRfqQuote[] {
    if (this.rfqCountdownTimer) clearInterval(this.rfqCountdownTimer);

    const assetMidPrices: Record<string, number> = {
      'BTC/USDT': 66250,
      'ETH/USDT': 3485,
      'SOL/USDT': 152.4,
      'AVAX/USDT': 28.5,
      'SUI/USDT': 1.95,
      'BNB/USDT': 598.0,
      'NEAR/USDT': 5.25
    };

    const mid = assetMidPrices[asset] || 66250;
    const dealers = [
      { id: 'WINTERMUTE', name: 'Wintermute Trading', tier: 'TIER_1_DEALER' as const, baseBps: 3.2, edgeBps: 2.1 },
      { id: 'FLOW_TRADERS', name: 'Flow Traders Institutional', tier: 'TIER_1_DEALER' as const, baseBps: 3.8, edgeBps: 1.8 },
      { id: 'CUMBERLAND', name: 'Cumberland DRW', tier: 'PRIME_DESK' as const, baseBps: 4.1, edgeBps: 1.5 },
      { id: 'JANE_STREET', name: 'Jane Street Crypto', tier: 'TIER_1_DEALER' as const, baseBps: 2.9, edgeBps: 2.4 },
      { id: 'FALCONX', name: 'FalconX Prime Liquidity', tier: 'HFT_LIQUIDITY' as const, baseBps: 4.5, edgeBps: 1.2 }
    ];

    const expiryTime = Date.now() + 6000; // 6 seconds firm quote window

    const quotes: OtcRfqQuote[] = dealers.map(d => {
      // Spread variance based on size
      const sizeMultiplier = 1 + (notionalUsd / 10000000) * 0.4;
      const effectiveSpreadBps = (d.baseBps + (Math.random() - 0.5) * 1.2) * sizeMultiplier;
      const halfSpreadPct = (effectiveSpreadBps / 10000) / 2;

      const bidPrice = mid * (1 - halfSpreadPct);
      const askPrice = mid * (1 + halfSpreadPct);

      // Improvement vs Lit order book (lit order books have 12-25 bps slippage for block size)
      const litSlippageBps = 18.5 * sizeMultiplier;
      const improvementVsLitBps = Math.max(4.0, litSlippageBps - effectiveSpreadBps);

      return {
        rfqId: `RFQ-${d.id}-${Date.now().toString().slice(-4)}`,
        dealerId: d.id,
        dealerName: d.name,
        dealerTier: d.tier,
        asset,
        side,
        sizeNotionalUsd: notionalUsd,
        bidPrice: Number(bidPrice.toFixed(2)),
        askPrice: Number(askPrice.toFixed(2)),
        spreadBps: Number(effectiveSpreadBps.toFixed(2)),
        improvementVsLitBps: Number(improvementVsLitBps.toFixed(1)),
        expiresInSeconds: 6,
        validUntilTimestamp: expiryTime
      };
    });

    // Sort by best price for the client
    if (side === 'BUY') {
      quotes.sort((a, b) => a.askPrice - b.askPrice);
    } else {
      quotes.sort((a, b) => b.bidPrice - a.bidPrice);
    }

    this.state.activeRfqQuotes = quotes;
    soundService.playAlert();
    this.notifyListeners();

    // Start 1-second countdown ticker
    this.rfqCountdownTimer = setInterval(() => {
      const now = Date.now();
      let hasValid = false;

      this.state.activeRfqQuotes.forEach(q => {
        const remaining = Math.max(0, Math.ceil((q.validUntilTimestamp - now) / 1000));
        q.expiresInSeconds = remaining;
        if (remaining > 0) hasValid = true;
      });

      if (!hasValid) {
        clearInterval(this.rfqCountdownTimer);
      }
      this.notifyListeners();
    }, 1000);

    return quotes;
  }

  public executeRfqQuote(rfqId: string): DarkPoolTradeBlotterEvent | null {
    const quote = this.state.activeRfqQuotes.find(q => q.rfqId === rfqId);
    if (!quote || quote.expiresInSeconds <= 0) {
      soundService.playError();
      return null;
    }

    const execPrice = quote.side === 'BUY' ? quote.askPrice : quote.bidPrice;
    const tokenSize = quote.sizeNotionalUsd / execPrice;
    const slippageSaved = (quote.sizeNotionalUsd * quote.improvementVsLitBps) / 10000;

    const blotterEvent: DarkPoolTradeBlotterEvent = {
      id: `RFQ-EXEC-${Date.now().toString().slice(-6)}`,
      timestamp: Date.now(),
      asset: quote.asset,
      side: quote.side,
      sizeTokens: Number(tokenSize.toFixed(4)),
      notionalUsd: quote.sizeNotionalUsd,
      executionPrice: execPrice,
      litMidPrice: (quote.bidPrice + quote.askPrice) / 2,
      priceImprovementBps: quote.improvementVsLitBps,
      slippageSavedUsd: Number(slippageSaved.toFixed(2)),
      matchMechanism: 'BILATERAL_RFQ',
      counterpartyA: 'YOU (PORTFOLIO_DESK)',
      counterpartyB: quote.dealerName,
      settlementType: 'PRIME_ESCROW'
    };

    this.state.tradeBlotter.unshift(blotterEvent);
    this.state.totalVolumeClearedUsd += quote.sizeNotionalUsd;
    this.state.totalSlippageSavedUsd += slippageSaved;
    
    // Clear RFQ quotes after successful fill
    this.state.activeRfqQuotes = [];
    if (this.rfqCountdownTimer) clearInterval(this.rfqCountdownTimer);

    soundService.playSuccess();
    this.notifyListeners();
    return blotterEvent;
  }

  // ==========================================
  // INITIAL SEED DATA
  // ==========================================
  private getInitialRestingOrders(): DarkCrossOrder[] {
    return [
      {
        id: 'DARK-REST-01',
        asset: 'BTC/USDT',
        side: 'BUY',
        sizeTokens: 120.0,
        notionalUsd: 7950000,
        pegType: 'MIDPOINT_PEG',
        minQuantityTokens: 10.0,
        institutionTag: 'WINTERMUTE-CROSS',
        status: 'RESTING',
        filledSizeTokens: 45.0,
        avgFillPrice: 66248.5,
        timestamp: Date.now() - 180000,
        isUserOrder: false
      },
      {
        id: 'DARK-REST-02',
        asset: 'BTC/USDT',
        side: 'SELL',
        sizeTokens: 85.0,
        notionalUsd: 5631250,
        pegType: 'MIDPOINT_PEG',
        minQuantityTokens: 5.0,
        institutionTag: 'JUMP-CRYPTO-MM',
        status: 'RESTING',
        filledSizeTokens: 20.0,
        avgFillPrice: 66252.0,
        timestamp: Date.now() - 120000,
        isUserOrder: false
      },
      {
        id: 'DARK-REST-03',
        asset: 'ETH/USDT',
        side: 'BUY',
        sizeTokens: 1500.0,
        notionalUsd: 5227500,
        pegType: 'VWAP_PEG',
        minQuantityTokens: 100.0,
        institutionTag: 'SIG-VOL-DESK',
        status: 'RESTING',
        filledSizeTokens: 600.0,
        avgFillPrice: 3484.2,
        timestamp: Date.now() - 95000,
        isUserOrder: false
      },
      {
        id: 'DARK-REST-04',
        asset: 'ETH/USDT',
        side: 'SELL',
        sizeTokens: 1200.0,
        notionalUsd: 4182000,
        pegType: 'MIDPOINT_PEG',
        minQuantityTokens: 50.0,
        institutionTag: 'CUMBERLAND-OTC',
        status: 'RESTING',
        filledSizeTokens: 350.0,
        avgFillPrice: 3486.1,
        timestamp: Date.now() - 60000,
        isUserOrder: false
      },
      {
        id: 'DARK-REST-05',
        asset: 'SOL/USDT',
        side: 'BUY',
        sizeTokens: 25000.0,
        notionalUsd: 3810000,
        pegType: 'MIDPOINT_PEG',
        minQuantityTokens: 1000.0,
        institutionTag: 'QUANT-ALPHA-9',
        status: 'RESTING',
        filledSizeTokens: 11000.0,
        avgFillPrice: 152.35,
        timestamp: Date.now() - 40000,
        isUserOrder: false
      },
      {
        id: 'DARK-REST-06',
        asset: 'AVAX/USDT',
        side: 'SELL',
        sizeTokens: 80000.0,
        notionalUsd: 2280000,
        pegType: 'MIDPOINT_PEG',
        minQuantityTokens: 5000.0,
        institutionTag: 'FALCONX-PRIME',
        status: 'RESTING',
        filledSizeTokens: 25000.0,
        avgFillPrice: 28.52,
        timestamp: Date.now() - 25000,
        isUserOrder: false
      }
    ];
  }

  private getInitialTradeBlotter(): DarkPoolTradeBlotterEvent[] {
    return [
      {
        id: 'CROSS-882194',
        timestamp: Date.now() - 15000,
        asset: 'BTC/USDT',
        side: 'BUY',
        sizeTokens: 25.0,
        notionalUsd: 1656250,
        executionPrice: 66250.0,
        litMidPrice: 66250.0,
        priceImprovementBps: 15.8,
        slippageSavedUsd: 2616.88,
        matchMechanism: 'MIDPOINT_CROSS',
        counterpartyA: 'SIG-VOL-DESK',
        counterpartyB: 'WINTERMUTE-CROSS',
        settlementType: 'ATOMIC_NETTED'
      },
      {
        id: 'RFQ-EXEC-772102',
        timestamp: Date.now() - 42000,
        asset: 'ETH/USDT',
        side: 'SELL',
        sizeTokens: 400.0,
        notionalUsd: 1394000,
        executionPrice: 3485.0,
        litMidPrice: 3485.0,
        priceImprovementBps: 18.2,
        slippageSavedUsd: 2537.08,
        matchMechanism: 'BILATERAL_RFQ',
        counterpartyA: 'YOU (PORTFOLIO_DESK)',
        counterpartyB: 'Jane Street Crypto',
        settlementType: 'PRIME_ESCROW'
      },
      {
        id: 'CROSS-661905',
        timestamp: Date.now() - 78000,
        asset: 'SOL/USDT',
        side: 'BUY',
        sizeTokens: 15000.0,
        notionalUsd: 2286000,
        executionPrice: 152.4,
        litMidPrice: 152.4,
        priceImprovementBps: 14.5,
        slippageSavedUsd: 3314.70,
        matchMechanism: 'MIDPOINT_CROSS',
        counterpartyA: 'QUANT-ALPHA-9',
        counterpartyB: 'JUMP-CRYPTO-MM',
        settlementType: 'ATOMIC_NETTED'
      },
      {
        id: 'CROSS-550182',
        timestamp: Date.now() - 135000,
        asset: 'BTC/USDT',
        side: 'SELL',
        sizeTokens: 40.0,
        notionalUsd: 2650000,
        executionPrice: 66250.0,
        litMidPrice: 66250.0,
        priceImprovementBps: 16.4,
        slippageSavedUsd: 4346.00,
        matchMechanism: 'VWAP_CROSS',
        counterpartyA: 'CUMBERLAND-OTC',
        counterpartyB: 'FLOW-INTERNAL',
        settlementType: 'ATOMIC_NETTED'
      }
    ];
  }

  // ==========================================
  // STATE SUBSCRIPTIONS
  // ==========================================
  public getState(): DarkPoolState {
    return this.state;
  }

  public subscribe(listener: (state: DarkPoolState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach(l => l(this.state));
  }
}

export const darkPoolService = new DarkPoolService();
