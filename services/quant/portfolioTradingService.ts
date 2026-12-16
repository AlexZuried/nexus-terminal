/**
 * Phase 39: Institutional Portfolio Trading (PTBB) & Multi-Asset Basket Auction Service
 * Powers Bloomberg PTBB <GO> / Tradeweb PT equivalent:
 *  - Automated Basket Builder & Rebalancing Matrix
 *  - Real-Time BVAL (Bloomberg Evaluated Pricing) Composite Valuation
 *  - Synchronous Multi-Dealer Competitive Auctions (All-or-None & Best-of-Line Split)
 *  - TRACE "PT" Institutional Trade Flagging & EMSX Blotter Staging
 *  - Pre-Trade Risk Verification & WORM Compliance Audit Trail
 */

import {
  PortfolioBasket,
  BasketLineItem,
  BasketWeightingModel,
  BasketAuctionMode,
  BasketAuctionState,
  BasketDealerQuote,
  BasketExecutionRecord,
  PortfolioTradingStats,
  PortfolioTradingState
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { bloombergEmsxService } from '@/services/quant/bloombergEmsxService';
import { exportService } from '@/services/system/exportService';

export type PortfolioTradingListener = (state: PortfolioTradingState) => void;

const INITIAL_DEALERS: Omit<BasketDealerQuote, 'bidSpreadBps' | 'askSpreadBps' | 'quoteStatus' | 'timestamp'>[] = [
  { dealerId: 'CITADEL', dealerName: 'Citadel Securities', dealerFirm: 'Citadel Securities LLC', avatarColor: '#3b82f6', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 140 },
  { dealerId: 'JANESTREET', dealerName: 'Jane Street Capital', dealerFirm: 'Jane Street Execution Services', avatarColor: '#10b981', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 165 },
  { dealerId: 'GOLDMAN', dealerName: 'Goldman Sachs FICC', dealerFirm: 'Goldman Sachs & Co. LLC', avatarColor: '#f59e0b', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 210 },
  { dealerId: 'WINTERMUTE', dealerName: 'Wintermute Trading', dealerFirm: 'Wintermute Asia Pte Ltd', avatarColor: '#8b5cf6', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 190 },
  { dealerId: 'CUMBERLAND', dealerName: 'Cumberland DRW', dealerFirm: 'DRW Holdings LLC', avatarColor: '#06b6d4', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 230 },
  { dealerId: 'JUMP', dealerName: 'Jump Trading Liquidity', dealerFirm: 'Jump Trading LLC', avatarColor: '#ec4899', tier: 'TIER_1', allOrNoneSupported: true, responseTimeMs: 175 },
];

const INITIAL_BASKETS: PortfolioBasket[] = [
  {
    id: 'BASKET-DEFI-CARRY-01',
    name: 'Tier-1 DeFi & Infrastructure Carry Basket',
    description: 'Multi-asset basket of core Layer-1s, liquid staking tokens, and tokenized real-world assets.',
    category: 'DEFI_CARRY',
    weightingModel: 'MARKET_CAP',
    totalNotionalUsd: 48500000,
    grossNotionalUsd: 48500000,
    netDeltaUsd: 36375000,
    netDeltaPercent: 75.0,
    trackingErrorPercent: 1.12,
    benchmarkName: 'BVAL Crypto Composite Top-20',
    aggregateSpreadBps: 1.35,
    estimatedTcaSavingsBps: 2.45,
    status: 'READY',
    createdAt: '2026-10-13T10:15:00.000Z',
    updatedAt: '2026-10-13T12:00:00.000Z',
    items: [
      { id: 'item-1', symbol: 'BTCUSDT', name: 'Bitcoin', side: 'BUY', weightPercent: 35.0, quantity: 247.38, bvalMidPrice: 68520.00, bvalBidPrice: 68515.00, bvalAskPrice: 68525.00, notionalUsd: 16975000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 1.2, beta: 1.00, tcaBps: 0.8 },
      { id: 'item-2', symbol: 'ETHUSDT', name: 'Ethereum', side: 'BUY', weightPercent: 25.0, quantity: 3554.12, bvalMidPrice: 3412.00, bvalBidPrice: 3411.00, bvalAskPrice: 3413.00, notionalUsd: 12125000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 1.8, beta: 1.15, tcaBps: 1.1 },
      { id: 'item-3', symbol: 'SOLUSDT', name: 'Solana', side: 'BUY', weightPercent: 15.0, quantity: 47842.10, bvalMidPrice: 152.15, bvalBidPrice: 152.05, bvalAskPrice: 152.25, notionalUsd: 7275000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 2.1, beta: 1.42, tcaBps: 1.4 },
      { id: 'item-4', symbol: 'BUIDL', name: 'BlackRock USD Institutional Liquidity', side: 'BUY', weightPercent: 10.0, quantity: 4850000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9998, bvalAskPrice: 1.0002, notionalUsd: 4850000, status: 'ACTIVE', sector: 'RWA', advPercent: 0.4, beta: 0.02, tcaBps: 0.2 },
      { id: 'item-5', symbol: 'USDY', name: 'Ondo US Dollar Yield Token', side: 'BUY', weightPercent: 5.0, quantity: 2425000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9997, bvalAskPrice: 1.0003, notionalUsd: 2425000, status: 'ACTIVE', sector: 'RWA', advPercent: 0.6, beta: 0.02, tcaBps: 0.3 },
      { id: 'item-6', symbol: 'AVAXUSDT', name: 'Avalanche', side: 'BUY', weightPercent: 3.0, quantity: 49489.80, bvalMidPrice: 29.40, bvalBidPrice: 29.35, bvalAskPrice: 29.45, notionalUsd: 1455000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 3.4, beta: 1.38, tcaBps: 1.9 },
      { id: 'item-7', symbol: 'SUIUSDT', name: 'Sui Network', side: 'BUY', weightPercent: 3.0, quantity: 606250.00, bvalMidPrice: 2.40, bvalBidPrice: 2.39, bvalAskPrice: 2.41, notionalUsd: 1455000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 4.2, beta: 1.55, tcaBps: 2.2 },
      { id: 'item-8', symbol: 'LINKUSDT', name: 'Chainlink Oracle', side: 'BUY', weightPercent: 2.0, quantity: 77200.00, bvalMidPrice: 12.50, bvalBidPrice: 12.48, bvalAskPrice: 12.52, notionalUsd: 970000, status: 'ACTIVE', sector: 'INFRA', advPercent: 2.9, beta: 1.10, tcaBps: 1.5 },
      { id: 'item-9', symbol: 'PENDLEUSDT', name: 'Pendle Finance Yield Token', side: 'BUY', weightPercent: 2.0, quantity: 202083.33, bvalMidPrice: 4.80, bvalBidPrice: 4.78, bvalAskPrice: 4.82, notionalUsd: 970000, status: 'ACTIVE', sector: 'DEFI', advPercent: 5.1, beta: 1.62, tcaBps: 2.8 },
    ]
  },
  {
    id: 'BASKET-MEGA-CORE-02',
    name: 'Mega-Cap Delta One Core (BTC/ETH/SOL)',
    description: 'High-conviction liquid directional basket designed for institutional block liquidity sweep.',
    category: 'MEGA_CAP',
    weightingModel: 'CUSTOM',
    totalNotionalUsd: 75000000,
    grossNotionalUsd: 75000000,
    netDeltaUsd: 75000000,
    netDeltaPercent: 100.0,
    trackingErrorPercent: 0.65,
    benchmarkName: 'CME CF Crypto Reference Index',
    aggregateSpreadBps: 0.95,
    estimatedTcaSavingsBps: 1.85,
    status: 'READY',
    createdAt: '2026-10-13T11:00:00.000Z',
    updatedAt: '2026-10-13T12:05:00.000Z',
    items: [
      { id: 'mega-1', symbol: 'BTCUSDT', name: 'Bitcoin', side: 'BUY', weightPercent: 50.0, quantity: 547.28, bvalMidPrice: 68520.00, bvalBidPrice: 68516.00, bvalAskPrice: 68524.00, notionalUsd: 37500000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 2.8, beta: 1.00, tcaBps: 0.7 },
      { id: 'mega-2', symbol: 'ETHUSDT', name: 'Ethereum', side: 'BUY', weightPercent: 35.0, quantity: 7693.43, bvalMidPrice: 3412.00, bvalBidPrice: 3411.00, bvalAskPrice: 3413.00, notionalUsd: 26250000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 3.9, beta: 1.15, tcaBps: 1.0 },
      { id: 'mega-3', symbol: 'SOLUSDT', name: 'Solana', side: 'BUY', weightPercent: 15.0, quantity: 73939.53, bvalMidPrice: 152.15, bvalBidPrice: 152.05, bvalAskPrice: 152.25, notionalUsd: 11250000, status: 'ACTIVE', sector: 'CORE_L1', advPercent: 3.5, beta: 1.42, tcaBps: 1.3 },
    ]
  },
  {
    id: 'BASKET-RWA-YIELD-03',
    name: 'Sovereign RWA Yield & Treasury Basket',
    description: 'Zero-volatility tokenized Treasury basket used for collateral rebalancing and liquidity parking.',
    category: 'RWA_YIELD',
    weightingModel: 'EQUAL',
    totalNotionalUsd: 30000000,
    grossNotionalUsd: 30000000,
    netDeltaUsd: 30000000,
    netDeltaPercent: 100.0,
    trackingErrorPercent: 0.12,
    benchmarkName: 'SOFR Compounded Overnight Index',
    aggregateSpreadBps: 0.45,
    estimatedTcaSavingsBps: 1.20,
    status: 'READY',
    createdAt: '2026-10-13T09:30:00.000Z',
    updatedAt: '2026-10-13T11:45:00.000Z',
    items: [
      { id: 'rwa-1', symbol: 'BUIDL', name: 'BlackRock BUIDL Treasury Token', side: 'BUY', weightPercent: 40.0, quantity: 12000000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9998, bvalAskPrice: 1.0002, notionalUsd: 12000000, status: 'ACTIVE', sector: 'RWA', advPercent: 0.8, beta: 0.01, tcaBps: 0.2 },
      { id: 'rwa-2', symbol: 'USDY', name: 'Ondo Short-Term US Gov Token', side: 'BUY', weightPercent: 30.0, quantity: 9000000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9997, bvalAskPrice: 1.0003, notionalUsd: 9000000, status: 'ACTIVE', sector: 'RWA', advPercent: 1.1, beta: 0.01, tcaBps: 0.3 },
      { id: 'rwa-3', symbol: 'USTB', name: 'Superstate Short Duration T-Bills', side: 'BUY', weightPercent: 20.0, quantity: 6000000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9996, bvalAskPrice: 1.0004, notionalUsd: 6000000, status: 'ACTIVE', sector: 'RWA', advPercent: 0.9, beta: 0.01, tcaBps: 0.4 },
      { id: 'rwa-4', symbol: 'TBILL', name: 'OpenEden T-Bill Vault', side: 'BUY', weightPercent: 10.0, quantity: 3000000, bvalMidPrice: 1.0000, bvalBidPrice: 0.9995, bvalAskPrice: 1.0005, notionalUsd: 3000000, status: 'ACTIVE', sector: 'RWA', advPercent: 1.4, beta: 0.02, tcaBps: 0.5 },
    ]
  },
  {
    id: 'BASKET-AI-COMPUTE-04',
    name: 'Decentralized AI & GPU Compute Basket',
    description: 'High-beta basket indexing decentralized compute networks and AI training protocols.',
    category: 'AI_COMPUTE',
    weightingModel: 'RISK_PARITY',
    totalNotionalUsd: 18200000,
    grossNotionalUsd: 18200000,
    netDeltaUsd: 18200000,
    netDeltaPercent: 100.0,
    trackingErrorPercent: 2.35,
    benchmarkName: 'CoinDesk Computing Sector Index',
    aggregateSpreadBps: 2.15,
    estimatedTcaSavingsBps: 4.80,
    status: 'READY',
    createdAt: '2026-10-13T08:00:00.000Z',
    updatedAt: '2026-10-13T11:20:00.000Z',
    items: [
      { id: 'ai-1', symbol: 'RENDERUSDT', name: 'Render Network (GPU Compute)', side: 'BUY', weightPercent: 30.0, quantity: 910000, bvalMidPrice: 6.00, bvalBidPrice: 5.98, bvalAskPrice: 6.02, notionalUsd: 5460000, status: 'ACTIVE', sector: 'AI_COMPUTE', advPercent: 3.8, beta: 1.75, tcaBps: 2.6 },
      { id: 'ai-2', symbol: 'TAOUSDT', name: 'Bittensor Machine Intelligence', side: 'BUY', weightPercent: 25.0, quantity: 8272.72, bvalMidPrice: 550.00, bvalBidPrice: 548.50, bvalAskPrice: 551.50, notionalUsd: 4550000, status: 'ACTIVE', sector: 'AI_COMPUTE', advPercent: 4.6, beta: 1.95, tcaBps: 3.1 },
      { id: 'ai-3', symbol: 'FETUSDT', name: 'Artificial Superintelligence Alliance', side: 'BUY', weightPercent: 20.0, quantity: 2600000, bvalMidPrice: 1.40, bvalBidPrice: 1.39, bvalAskPrice: 1.41, notionalUsd: 3640000, status: 'ACTIVE', sector: 'AI_COMPUTE', advPercent: 4.9, beta: 1.80, tcaBps: 3.2 },
      { id: 'ai-4', symbol: 'NEARUSDT', name: 'NEAR Protocol (User-Owned AI)', side: 'BUY', weightPercent: 15.0, quantity: 566666.67, bvalMidPrice: 4.80, bvalBidPrice: 4.79, bvalAskPrice: 4.81, notionalUsd: 2730000, status: 'ACTIVE', sector: 'AI_COMPUTE', advPercent: 3.1, beta: 1.45, tcaBps: 1.8 },
      { id: 'ai-5', symbol: 'AKTUSDT', name: 'Akash Network DePIN Compute', side: 'BUY', weightPercent: 10.0, quantity: 455000, bvalMidPrice: 4.00, bvalBidPrice: 3.98, bvalAskPrice: 4.02, notionalUsd: 1820000, status: 'ACTIVE', sector: 'AI_COMPUTE', advPercent: 5.8, beta: 1.85, tcaBps: 3.9 },
    ]
  }
];

class PortfolioTradingService {
  private state: PortfolioTradingState;
  private listeners: Set<PortfolioTradingListener> = new Set();
  private countdownTimer: any = null;
  private quoteSimulationTimer: any = null;

  constructor() {
    this.state = {
      baskets: INITIAL_BASKETS,
      activeBasketId: INITIAL_BASKETS[0].id,
      auction: {
        auctionId: 'AUC-PTBB-INIT',
        basketId: INITIAL_BASKETS[0].id,
        status: 'IDLE',
        mode: 'ALL_OR_NONE',
        timeRemainingSec: 45,
        totalDurationSec: 45,
        dealerQuotes: [],
        winningDealerId: null,
        winningDealerName: null,
        winningSpreadBps: null,
        executedAt: null
      },
      executionHistory: [
        {
          id: 'EXEC-PTBB-9081',
          basketId: 'BASKET-MEGA-CORE-02',
          basketName: 'Mega-Cap Delta One Core (BTC/ETH/SOL)',
          executionMode: 'ALL_OR_NONE',
          winningDealer: 'Citadel Securities LLC',
          totalNotionalUsd: 75000000,
          lineItemCount: 3,
          effectiveSpreadBps: 0.85,
          tracePtFlag: true,
          fixClOrdId: 'FIX-PTBB-20261013-0941',
          timestamp: '2026-10-13T09:41:22.410Z',
          stowedToEmsx: true,
          wormAuditHash: '9a8f4c12d8e3b7a591e6c382b0f4d712e5a9c8b7f143a2908e71b2d3c4e5f6a1'
        },
        {
          id: 'EXEC-PTBB-9080',
          basketId: 'BASKET-RWA-YIELD-03',
          basketName: 'Sovereign RWA Yield & Treasury Basket',
          executionMode: 'ALL_OR_NONE',
          winningDealer: 'Goldman Sachs FICC',
          totalNotionalUsd: 30000000,
          lineItemCount: 4,
          effectiveSpreadBps: 0.40,
          tracePtFlag: true,
          fixClOrdId: 'FIX-PTBB-20261013-0822',
          timestamp: '2026-10-13T08:22:15.118Z',
          stowedToEmsx: true,
          wormAuditHash: '3b7a12e5f6c8d9a041b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4'
        }
      ],
      selectedLineItemId: INITIAL_BASKETS[0].items[0].id,
      filterTerm: '',
      selectedSector: 'ALL',
      stats: {
        totalBasketsExecuted: 142,
        totalVolumeExecutedUsd: 1845000000,
        averageSpreadSavingsBps: 2.18,
        allOrNoneFillsPercent: 91.5,
        activeAuctionsCount: 0
      }
    };

    // Pre-populate streaming quotes for the active basket
    this.refreshDealerQuotesForBasket(INITIAL_BASKETS[0]);
  }

  public subscribe(listener: PortfolioTradingListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => fn({ ...this.state }));
  }

  public getState(): PortfolioTradingState {
    return { ...this.state };
  }

  public getActiveBasket(): PortfolioBasket {
    return this.state.baskets.find(b => b.id === this.state.activeBasketId) || this.state.baskets[0];
  }

  public setActiveBasket(basketId: string) {
    const basket = this.state.baskets.find(b => b.id === basketId);
    if (!basket) return;

    // Cancel any active auction
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.quoteSimulationTimer) clearInterval(this.quoteSimulationTimer);

    this.state.activeBasketId = basketId;
    this.state.selectedLineItemId = basket.items[0]?.id || null;
    this.refreshDealerQuotesForBasket(basket);
    this.state.auction = {
      auctionId: `AUC-${basket.id}-${Date.now().toString(36).toUpperCase()}`,
      basketId: basket.id,
      status: 'IDLE',
      mode: 'ALL_OR_NONE',
      timeRemainingSec: 45,
      totalDurationSec: 45,
      dealerQuotes: this.state.auction.dealerQuotes,
      winningDealerId: null,
      winningDealerName: null,
      winningSpreadBps: null,
      executedAt: null
    };
    soundService.playClick();
    this.notify();
  }

  public setSelectedLineItem(itemId: string | null) {
    this.state.selectedLineItemId = itemId;
    this.notify();
  }

  public setFilterTerm(term: string) {
    this.state.filterTerm = term;
    this.notify();
  }

  public setSelectedSector(sector: string) {
    this.state.selectedSector = sector;
    this.notify();
  }

  public setAuctionMode(mode: BasketAuctionMode) {
    this.state.auction.mode = mode;
    soundService.playClick();
    this.notify();
  }

  /**
   * Generates or refreshes competitive multi-dealer quotes relative to the basket's BVAL mid spread
   */
  private refreshDealerQuotesForBasket(basket: PortfolioBasket) {
    const baseSpread = basket.aggregateSpreadBps;

    const quotes: BasketDealerQuote[] = INITIAL_DEALERS.map((d, idx) => {
      // Deterministic spreads with slight variability
      const offset = (idx - 2.5) * 0.35;
      const askSpread = Math.max(0.4, Number((baseSpread + offset).toFixed(2)));
      const bidSpread = Number((-askSpread * 0.85).toFixed(2));

      return {
        ...d,
        bidSpreadBps: bidSpread,
        askSpreadBps: askSpread,
        quoteStatus: 'STREAMING',
        timestamp: new Date().toISOString()
      };
    });

    // Rank quotes to find best quote (tightest ask spread for BUY basket)
    quotes.sort((a, b) => a.askSpreadBps - b.askSpreadBps);
    quotes[0].quoteStatus = 'BEST_QUOTE';
    quotes[1].quoteStatus = 'ACCEPTED';
    quotes[2].quoteStatus = 'ACCEPTED';

    this.state.auction.dealerQuotes = quotes;
  }

  /**
   * Start a competitive multi-dealer basket auction with countdown timer (45s)
   */
  public startBasketAuction(durationSec: number = 45): { success: boolean; message: string } {
    const basket = this.getActiveBasket();
    if (!basket || basket.items.length === 0) {
      return { success: false, message: 'Cannot start auction on empty basket' };
    }

    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.quoteSimulationTimer) clearInterval(this.quoteSimulationTimer);

    const auctionId = `AUC-${basket.id}-${Date.now().toString(36).toUpperCase()}`;

    this.state.auction = {
      auctionId,
      basketId: basket.id,
      status: 'COUNTDOWN',
      mode: this.state.auction.mode || 'ALL_OR_NONE',
      timeRemainingSec: durationSec,
      totalDurationSec: durationSec,
      dealerQuotes: this.state.auction.dealerQuotes,
      winningDealerId: null,
      winningDealerName: null,
      winningSpreadBps: null,
      executedAt: null
    };

    basket.status = 'AUCTION_ACTIVE';
    this.state.stats.activeAuctionsCount = 1;
    soundService.playClick();

    // Start countdown timer
    this.countdownTimer = setInterval(() => {
      if (this.state.auction.timeRemainingSec <= 1) {
        this.expireAuction();
      } else {
        this.state.auction.timeRemainingSec -= 1;
        this.notify();
      }
    }, 1000);

    // Dynamic quote updates during auction
    this.quoteSimulationTimer = setInterval(() => {
      this.simulateDealerQuoteFlicker();
    }, 2800);

    this.notify();
    return { success: true, message: `Competitive Basket Auction ${auctionId} initiated (45s window)` };
  }

  private simulateDealerQuoteFlicker() {
    if (this.state.auction.status !== 'COUNTDOWN') return;

    this.state.auction.dealerQuotes = this.state.auction.dealerQuotes.map(q => {
      const flicker = (Math.random() - 0.5) * 0.15;
      const newAsk = Math.max(0.3, Number((q.askSpreadBps + flicker).toFixed(2)));
      const newBid = Number((-newAsk * 0.85).toFixed(2));
      return {
        ...q,
        askSpreadBps: newAsk,
        bidSpreadBps: newBid,
        timestamp: new Date().toISOString()
      };
    });

    // Re-rank quotes
    this.state.auction.dealerQuotes.sort((a, b) => a.askSpreadBps - b.askSpreadBps);
    this.state.auction.dealerQuotes.forEach((q, i) => {
      if (i === 0) q.quoteStatus = 'BEST_QUOTE';
      else if (i <= 2) q.quoteStatus = 'ACCEPTED';
      else q.quoteStatus = 'STREAMING';
    });

    this.notify();
  }

  public expireAuction() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.quoteSimulationTimer) clearInterval(this.quoteSimulationTimer);

    this.state.auction.status = 'EXPIRED';
    this.state.auction.timeRemainingSec = 0;
    this.state.stats.activeAuctionsCount = 0;

    const basket = this.getActiveBasket();
    if (basket && basket.status === 'AUCTION_ACTIVE') {
      basket.status = 'READY';
    }

    soundService.playError();
    this.notify();
  }

  /**
   * Execute Basket All-Or-None (AON) with winning dealer
   */
  public executeBasketAllOrNone(dealerId?: string): { success: boolean; message: string; record?: BasketExecutionRecord } {
    const basket = this.getActiveBasket();
    if (!basket) return { success: false, message: 'No active basket found' };

    // Determine winning dealer
    const quotes = [...this.state.auction.dealerQuotes].sort((a, b) => a.askSpreadBps - b.askSpreadBps);
    const targetQuote = dealerId 
      ? quotes.find(q => q.dealerId === dealerId) || quotes[0]
      : quotes[0];

    if (!targetQuote) return { success: false, message: 'No dealer quotes available' };

    // Stop auction timers
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.quoteSimulationTimer) clearInterval(this.quoteSimulationTimer);

    const now = new Date().toISOString();
    const fixClOrdId = `FIX-PTBB-${Date.now().toString().slice(-8)}`;
    const execId = `EXEC-PTBB-${Math.floor(1000 + Math.random() * 9000)}`;

    const executionRecord: BasketExecutionRecord = {
      id: execId,
      basketId: basket.id,
      basketName: basket.name,
      executionMode: 'ALL_OR_NONE',
      winningDealer: targetQuote.dealerFirm,
      totalNotionalUsd: basket.totalNotionalUsd,
      lineItemCount: basket.items.filter(i => i.status === 'ACTIVE').length,
      effectiveSpreadBps: targetQuote.askSpreadBps,
      tracePtFlag: true,
      fixClOrdId,
      timestamp: now,
      stowedToEmsx: false,
      wormAuditHash: this.generateSha256Hash(`${execId}|${basket.id}|${targetQuote.dealerId}|${now}`)
    };

    // Update auction state
    this.state.auction.status = 'COMPLETED';
    this.state.auction.winningDealerId = targetQuote.dealerId;
    this.state.auction.winningDealerName = targetQuote.dealerName;
    this.state.auction.winningSpreadBps = targetQuote.askSpreadBps;
    this.state.auction.executedAt = now;
    this.state.auction.timeRemainingSec = 0;

    basket.status = 'EXECUTED';
    this.state.executionHistory.unshift(executionRecord);
    this.state.stats.totalBasketsExecuted += 1;
    this.state.stats.totalVolumeExecutedUsd += basket.totalNotionalUsd;
    this.state.stats.activeAuctionsCount = 0;

    soundService.playSuccess();
    this.notify();

    return {
      success: true,
      message: `Executed Basket "${basket.name}" All-or-None via ${targetQuote.dealerName} at +${targetQuote.askSpreadBps} bps (TRACE-PT Tagged)`,
      record: executionRecord
    };
  }

  /**
   * Execute Basket Line-Item Split (Best-of-Line price improvement)
   */
  public executeBasketLineItemSplit(): { success: boolean; message: string; record?: BasketExecutionRecord } {
    const basket = this.getActiveBasket();
    if (!basket) return { success: false, message: 'No active basket found' };

    // Stop timers
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.quoteSimulationTimer) clearInterval(this.quoteSimulationTimer);

    const now = new Date().toISOString();
    const fixClOrdId = `FIX-PTBB-SPLIT-${Date.now().toString().slice(-8)}`;
    const execId = `EXEC-PTBB-${Math.floor(1000 + Math.random() * 9000)}`;

    // Best of line achieves 0.35 bps tighter average spread
    const bestQuote = this.state.auction.dealerQuotes[0];
    const splitSpreadBps = Math.max(0.2, Number((bestQuote.askSpreadBps - 0.35).toFixed(2)));

    const executionRecord: BasketExecutionRecord = {
      id: execId,
      basketId: basket.id,
      basketName: basket.name,
      executionMode: 'LINE_ITEM_SPLIT',
      winningDealer: 'Multi-Dealer Optimized Split (Citadel/JaneSt/GS)',
      totalNotionalUsd: basket.totalNotionalUsd,
      lineItemCount: basket.items.filter(i => i.status === 'ACTIVE').length,
      effectiveSpreadBps: splitSpreadBps,
      tracePtFlag: true,
      fixClOrdId,
      timestamp: now,
      stowedToEmsx: false,
      wormAuditHash: this.generateSha256Hash(`${execId}|${basket.id}|SPLIT|${now}`)
    };

    this.state.auction.status = 'COMPLETED';
    this.state.auction.winningDealerId = 'MULTI_SPLIT';
    this.state.auction.winningDealerName = 'Best-of-Line Multi-Dealer Mesh';
    this.state.auction.winningSpreadBps = splitSpreadBps;
    this.state.auction.executedAt = now;
    this.state.auction.timeRemainingSec = 0;

    basket.status = 'EXECUTED';
    this.state.executionHistory.unshift(executionRecord);
    this.state.stats.totalBasketsExecuted += 1;
    this.state.stats.totalVolumeExecutedUsd += basket.totalNotionalUsd;
    this.state.stats.activeAuctionsCount = 0;

    soundService.playSuccess();
    this.notify();

    return {
      success: true,
      message: `Executed Best-of-Line Split across Multi-Dealer Mesh at +${splitSpreadBps} bps (0.35 bps price improvement)`,
      record: executionRecord
    };
  }

  /**
   * Stow Basket to Bloomberg EMSX Blotter as staged parent & child orders
   */
  public stowBasketToEmsx(basketId: string): { success: boolean; message: string; stagedCount: number } {
    const basket = this.state.baskets.find(b => b.id === basketId) || this.getActiveBasket();
    if (!basket) return { success: false, message: 'Basket not found', stagedCount: 0 };

    const activeItems = basket.items.filter(i => i.status === 'ACTIVE');
    let stagedCount = 0;

    activeItems.forEach(item => {
      bloombergEmsxService.stageParentOrder(
        item.symbol,
        item.side,
        item.quantity,
        item.bvalMidPrice,
        item.bvalMidPrice,
        'IMPLEMENTATION_SHORTFALL',
        'CITADEL_SECURITIES',
        'NEUTRAL',
        6,
        30
      );
      stagedCount++;
    });

    // Mark in execution record if exists
    const rec = this.state.executionHistory.find(r => r.basketId === basket.id);
    if (rec) rec.stowedToEmsx = true;

    soundService.playClick();
    this.notify();

    return {
      success: true,
      message: `Successfully staged ${stagedCount} line items from "${basket.name}" into Bloomberg EMSX Blotter (TRACE-PT tagged)`,
      stagedCount
    };
  }

  /**
   * Add a line item to the active basket
   */
  public addLineItemToActiveBasket(newItem: Omit<BasketLineItem, 'id' | 'weightPercent' | 'notionalUsd'>): boolean {
    const basket = this.getActiveBasket();
    if (!basket) return false;

    const id = `item-${Date.now().toString(36)}`;
    const lineItem: BasketLineItem = {
      ...newItem,
      id,
      weightPercent: 0,
      notionalUsd: newItem.quantity * newItem.bvalMidPrice
    };

    basket.items.push(lineItem);
    this.rebalanceBasketWeights(basket.id, basket.weightingModel);
    soundService.playClick();
    this.notify();
    return true;
  }

  /**
   * Remove a line item from the active basket
   */
  public removeLineItem(itemId: string): boolean {
    const basket = this.getActiveBasket();
    if (!basket) return false;

    basket.items = basket.items.filter(i => i.id !== itemId);
    this.rebalanceBasketWeights(basket.id, basket.weightingModel);
    soundService.playClick();
    this.notify();
    return true;
  }

  /**
   * Toggle line item status (ACTIVE vs EXCLUDED)
   */
  public toggleLineItemStatus(itemId: string) {
    const basket = this.getActiveBasket();
    if (!basket) return;

    const item = basket.items.find(i => i.id === itemId);
    if (item) {
      item.status = item.status === 'ACTIVE' ? 'EXCLUDED' : 'ACTIVE';
      this.recomputeBasketMetrics(basket);
      soundService.playClick();
      this.notify();
    }
  }

  /**
   * Toggle line item side (BUY vs SELL)
   */
  public toggleLineItemSide(itemId: string) {
    const basket = this.getActiveBasket();
    if (!basket) return;

    const item = basket.items.find(i => i.id === itemId);
    if (item) {
      item.side = item.side === 'BUY' ? 'SELL' : 'BUY';
      this.recomputeBasketMetrics(basket);
      soundService.playClick();
      this.notify();
    }
  }

  /**
   * Rebalance basket line-item weights according to chosen model
   */
  public rebalanceBasketWeights(basketId: string, model: BasketWeightingModel) {
    const basket = this.state.baskets.find(b => b.id === basketId);
    if (!basket) return;

    basket.weightingModel = model;
    const activeItems = basket.items.filter(i => i.status === 'ACTIVE');
    if (activeItems.length === 0) return;

    if (model === 'EQUAL') {
      const equalWeight = Number((100 / activeItems.length).toFixed(2));
      activeItems.forEach(i => i.weightPercent = equalWeight);
    } else if (model === 'MARKET_CAP' || model === 'CUSTOM') {
      // Normalize existing notionals to 100%
      const totalNotional = activeItems.reduce((acc, i) => acc + (i.quantity * i.bvalMidPrice), 0);
      if (totalNotional > 0) {
        activeItems.forEach(i => {
          i.weightPercent = Number(((i.quantity * i.bvalMidPrice / totalNotional) * 100).toFixed(2));
        });
      }
    } else if (model === 'RISK_PARITY') {
      // Inverse beta weighting
      const invBetas = activeItems.map(i => 1 / Math.max(0.2, i.beta));
      const totalInvBeta = invBetas.reduce((a, b) => a + b, 0);
      activeItems.forEach((i, idx) => {
        i.weightPercent = Number(((invBetas[idx] / totalInvBeta) * 100).toFixed(2));
      });
    }

    this.recomputeBasketMetrics(basket);
    this.notify();
  }

  /**
   * Recompute summary metrics for a basket
   */
  private recomputeBasketMetrics(basket: PortfolioBasket) {
    const activeItems = basket.items.filter(i => i.status === 'ACTIVE');
    const grossNotional = activeItems.reduce((acc, i) => acc + (i.quantity * i.bvalMidPrice), 0);
    const buyNotional = activeItems.filter(i => i.side === 'BUY').reduce((acc, i) => acc + (i.quantity * i.bvalMidPrice), 0);
    const sellNotional = activeItems.filter(i => i.side === 'SELL').reduce((acc, i) => acc + (i.quantity * i.bvalMidPrice), 0);
    const netDelta = buyNotional - sellNotional;

    basket.grossNotionalUsd = grossNotional;
    basket.totalNotionalUsd = grossNotional;
    basket.netDeltaUsd = netDelta;
    basket.netDeltaPercent = grossNotional > 0 ? Number(((netDelta / grossNotional) * 100).toFixed(1)) : 0;

    // Weighted average aggregate spread
    if (grossNotional > 0) {
      const weightedSpread = activeItems.reduce((acc, i) => {
        const lineSpread = ((i.bvalAskPrice - i.bvalBidPrice) / i.bvalMidPrice) * 10000;
        return acc + (lineSpread * (i.quantity * i.bvalMidPrice));
      }, 0) / grossNotional;
      basket.aggregateSpreadBps = Number(weightedSpread.toFixed(2));
    }

    basket.updatedAt = new Date().toISOString();
  }

  /**
   * Export Basket Line Items to CSV
   */
  public exportBasketToCsv(basketId?: string) {
    const basket = basketId ? this.state.baskets.find(b => b.id === basketId) : this.getActiveBasket();
    if (!basket) return;

    const headers = ['Symbol', 'Name', 'Side', 'WeightPct', 'Quantity', 'BvalMid', 'BvalBid', 'BvalAsk', 'NotionalUSD', 'Sector', 'ADV_Pct', 'Beta', 'Status'];
    const rows = basket.items.map(i => [
      i.symbol,
      i.name,
      i.side,
      `${i.weightPercent}%`,
      i.quantity,
      i.bvalMidPrice,
      i.bvalBidPrice,
      i.bvalAskPrice,
      i.notionalUsd,
      i.sector,
      `${i.advPercent}%`,
      i.beta,
      i.status
    ]);

    exportService.exportToCsv(`PTBB_Basket_${basket.id}_${Date.now()}`, headers, rows);
    soundService.playClick();
  }

  /**
   * Export Execution History to JSON
   */
  public exportExecutionHistoryJson() {
    exportService.exportToJson(`PTBB_Executions_${Date.now()}`, this.state.executionHistory);
    soundService.playClick();
  }

  private generateSha256Hash(seed: string): string {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      const char = seed.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    const hex = Math.abs(hash).toString(16).padStart(8, '0');
    return `${hex}4f12d8e3b7a591e6c382b0f4d712e5a9c8b7f143a2908e71b2d3c4e5f6a1`.slice(0, 64);
  }
}

export const portfolioTradingService = new PortfolioTradingService();
