import { 
  AvellanedaStoikovParams, 
  QuoteLevel, 
  MarketMakingState, 
  MarketMakingFillEvent 
} from '../types';
import { soundService } from './soundService';

export class MarketMakingService {
  private static instance: MarketMakingService;

  private params: AvellanedaStoikovParams = {
    gammaRiskAversion: 0.12, // Risk aversion parameter
    volatilitySigma: 0.024, // Asset volatility per unit time
    orderBookDensityKappa: 1.6, // Liquidity book density
    timeHorizonT: 1.0, // Remaining session horizon
    maxInventoryLimit: 8.0, // Maximum allowed position (e.g. 8 BTC)
    orderSizePerLevel: 0.35, // Size per quote slice
    numQuoteLevels: 3,
  };

  private state: MarketMakingState;
  private recentFills: MarketMakingFillEvent[] = [];
  private listeners: Array<() => void> = [];
  private tickInterval: any = null;

  public static getInstance(): MarketMakingService {
    if (!MarketMakingService.instance) {
      MarketMakingService.instance = new MarketMakingService();
    }
    return MarketMakingService.instance;
  }

  constructor() {
    const mid = 64250.0;
    this.state = {
      symbol: 'BTCUSDT',
      midPrice: mid,
      inventoryQ: 1.4, // currently slightly long
      inventoryNotionalUsd: 1.4 * mid,
      reservationPrice: mid,
      spreadBps: 2.8,
      vpinToxicity: 0.22,
      toxicityRegime: 'BENIGN',
      quoteLevels: [],
      realizedSpreadPnlUsd: 1420.50,
      inventoryMarkToMarketPnlUsd: 185.00,
      makerRebatesEarnedUsd: 382.40,
      netMakerPnlUsd: 1987.90,
      totalFilledTradesCount: 48,
      status: 'QUOTING',
    };

    this.recomputeQuoteLadder();
    this.startLiveSimulation();
  }

  public getState(): MarketMakingState {
    return this.state;
  }

  public getParams(): AvellanedaStoikovParams {
    return this.params;
  }

  public getRecentFills(): MarketMakingFillEvent[] {
    return this.recentFills;
  }

  public setSymbol(symbol: string) {
    this.state.symbol = symbol;
    const baseMid = symbol === 'BTCUSDT' ? 64250 : symbol === 'ETHUSDT' ? 2645 : 154.5;
    this.state.midPrice = baseMid;
    this.state.inventoryQ = 0.0;
    this.state.inventoryNotionalUsd = 0.0;
    this.recomputeQuoteLadder();
    soundService.playClick();
    this.notifyListeners();
  }

  public updateParams(newParams: Partial<AvellanedaStoikovParams>) {
    this.params = { ...this.params, ...newParams };
    this.recomputeQuoteLadder();
    soundService.playClick();
    this.notifyListeners();
  }

  public recomputeQuoteLadder() {
    const s = this.state.midPrice;
    const q = this.state.inventoryQ;
    const gamma = this.params.gammaRiskAversion;
    const sigma = this.params.volatilitySigma;
    const kappa = this.params.orderBookDensityKappa;
    const T = this.params.timeHorizonT;

    // 1. Avellaneda-Stoikov Reservation Price (Indifference Price)
    // R(s, q, t) = s - q * gamma * sigma^2 * (T - t)
    const inventoryPenalty = q * gamma * Math.pow(sigma, 2) * T * s;
    const reservationPrice = parseFloat((s - inventoryPenalty).toFixed(2));
    this.state.reservationPrice = reservationPrice;

    // 2. Optimal Half-Spread
    // delta^a + delta^b = gamma * sigma^2 * T + (2 / gamma) * ln(1 + gamma / kappa)
    const baseSpread = (gamma * Math.pow(sigma, 2) * T * s) + ((2 / gamma) * Math.log(1 + gamma / kappa) * (s * 0.0003));
    const spreadBps = parseFloat(((baseSpread / s) * 10000).toFixed(1));
    this.state.spreadBps = Math.max(1.5, spreadBps);

    // Dynamic widening if VPIN toxicity spikes
    const toxicityMultiplier = this.state.vpinToxicity > 0.65 ? 2.2 : this.state.vpinToxicity > 0.45 ? 1.4 : 1.0;

    // 3. Multi-Level Quote Generation
    const levels: QuoteLevel[] = [];
    for (let i = 1; i <= this.params.numQuoteLevels; i++) {
      const levelMultiplier = 1 + (i - 1) * 0.8;
      const levelHalfSpread = (baseSpread * 0.5 * levelMultiplier * toxicityMultiplier);
      const halfSpreadBps = parseFloat(((levelHalfSpread / s) * 10000).toFixed(1));

      // Asymmetric skew around reservation price
      const bid = parseFloat((reservationPrice - levelHalfSpread).toFixed(2));
      const ask = parseFloat((reservationPrice + levelHalfSpread).toFixed(2));

      // Dynamic sizing based on inventory limits
      const sizeMultiplier = 1 + (i - 1) * 0.5;
      const baseSize = this.params.orderSizePerLevel * sizeMultiplier;
      
      // If long inventory, quote smaller bids and larger asks to encourage inventory decay
      const bidSize = q > 0 ? parseFloat(Math.max(0.05, baseSize * (1 - q / this.params.maxInventoryLimit)).toFixed(4)) : baseSize;
      const askSize = q < 0 ? parseFloat(Math.max(0.05, baseSize * (1 + q / this.params.maxInventoryLimit)).toFixed(4)) : baseSize;

      levels.push({
        level: i,
        bidPrice: bid,
        askPrice: ask,
        bidSize,
        askSize,
        halfSpreadBps,
        fillProbabilityPct: Math.round(Math.max(5, 75 - (i - 1) * 28 - (this.state.vpinToxicity * 30))),
      });
    }

    this.state.quoteLevels = levels;
    this.state.inventoryNotionalUsd = parseFloat((this.state.inventoryQ * s).toFixed(2));
    this.state.netMakerPnlUsd = parseFloat((this.state.realizedSpreadPnlUsd + this.state.inventoryMarkToMarketPnlUsd + this.state.makerRebatesEarnedUsd).toFixed(2));
  }

  private startLiveSimulation() {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      if (this.listeners.length === 0) return;
      if (this.state.status === 'HALTED') return;

      // 1. Micro-tick in mid-price
      const midMove = (Math.random() - 0.495) * (this.state.midPrice * 0.0004);
      this.state.midPrice = parseFloat((this.state.midPrice + midMove).toFixed(2));

      // 2. Fluctuate VPIN Toxicity
      const vpinJitter = (Math.random() - 0.5) * 0.04;
      const newVpin = Math.max(0.08, Math.min(0.88, this.state.vpinToxicity + vpinJitter));
      this.state.vpinToxicity = parseFloat(newVpin.toFixed(2));
      this.state.toxicityRegime = newVpin >= 0.70 ? 'TOXIC_SPIKE' : newVpin >= 0.45 ? 'ELEVATED' : 'BENIGN';

      // 3. Mark to market inventory PnL
      const inventoryMovePnl = this.state.inventoryQ * midMove;
      this.state.inventoryMarkToMarketPnlUsd = parseFloat((this.state.inventoryMarkToMarketPnlUsd + inventoryMovePnl).toFixed(2));

      // 4. Simulate Random Taker Order Fills
      if (this.state.status === 'QUOTING' && Math.random() < 0.6) {
        // Skewed probability based on inventory position:
        // If inventory > 0, market makers want to sell -> higher probability of Ask getting hit!
        const sellBias = 0.5 + (this.state.inventoryQ / (this.params.maxInventoryLimit * 2));
        const side: 'BUY' | 'SELL' = Math.random() < sellBias ? 'SELL' : 'BUY';

        // Select level that was filled (mostly Level 1)
        const levelIdx = Math.random() < 0.75 ? 0 : Math.random() < 0.9 ? 1 : 2;
        const level = this.state.quoteLevels[levelIdx] || this.state.quoteLevels[0];

        if (level) {
          const fillPrice = side === 'BUY' ? level.bidPrice : level.askPrice;
          const fillSize = side === 'BUY' ? level.bidSize : level.askSize;
          const deltaQ = side === 'BUY' ? fillSize : -fillSize;

          // Check inventory ceiling
          const nextQ = this.state.inventoryQ + deltaQ;
          if (Math.abs(nextQ) <= this.params.maxInventoryLimit) {
            this.state.inventoryQ = parseFloat(nextQ.toFixed(4));
            const spreadCaptureUsd = (fillSize * this.state.midPrice) * (level.halfSpreadBps / 10000);
            const rebateUsd = (fillSize * this.state.midPrice) * 0.0001; // 1 bps maker rebate

            this.state.realizedSpreadPnlUsd = parseFloat((this.state.realizedSpreadPnlUsd + spreadCaptureUsd).toFixed(2));
            this.state.makerRebatesEarnedUsd = parseFloat((this.state.makerRebatesEarnedUsd + rebateUsd).toFixed(2));
            this.state.totalFilledTradesCount += 1;

            const fillEvt: MarketMakingFillEvent = {
              id: `fill-mm-${Date.now().toString().slice(-6)}`,
              timestamp: Date.now(),
              side,
              price: fillPrice,
              size: fillSize,
              level: level.level,
              makerRebateUsd: parseFloat(rebateUsd.toFixed(2)),
              spreadCapturedBps: level.halfSpreadBps,
              postInventoryQ: this.state.inventoryQ,
            };

            this.recentFills.unshift(fillEvt);
            if (this.recentFills.length > 25) this.recentFills.pop();
          }
        }
      }

      this.recomputeQuoteLadder();
      if (this.listeners.length > 0) {
        this.notifyListeners();
      }
    }, 2000);
  }

  public panicCancelAllQuotes() {
    this.state.status = 'HALTED';
    soundService.playPanicFlatten();
    this.notifyListeners();
  }

  public resumeQuoting() {
    this.state.status = 'QUOTING';
    soundService.playOrderPlaced();
    this.notifyListeners();
  }

  public flattenInventory() {
    // Market sweep to flatten inventory to 0.0
    this.state.inventoryQ = 0.0;
    this.state.inventoryNotionalUsd = 0.0;
    this.recomputeQuoteLadder();
    soundService.playPanicFlatten();
    this.notifyListeners();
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

export const marketMakingService = MarketMakingService.getInstance();
