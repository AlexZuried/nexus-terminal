/**
 * Phase 38: Instant Bloomberg (IB) Dealer Mesh & Bilateral Chat-to-Trade Service
 * Manages bilateral dealer channels, real-time message stream, financial NLP extraction,
 * BCard lifecycle, pre-trade risk guard, and WORM compliance audit vault.
 */

import {
  BloombergIbState,
  IbDealerChannel,
  IbDealerMessage,
  IbBCard,
  IbComplianceRecord,
  IbCounterparty,
  EmsxAlgoStrategy,
} from '../../types';
import { financialNlpService } from './financialNlpService';
import { bloombergEmsxService } from './bloombergEmsxService';
import { soundService } from '../system/soundService';
import { exportService } from '../system/exportService';

class BloombergIbService {
  private state: BloombergIbState;
  private listeners: Array<(state: BloombergIbState) => void> = [];
  private dealerBroadcastTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = this.getInitialState();
    this.startDealerBroadcastSimulation();
  }

  public subscribe(listener: (state: BloombergIbState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public getState(): BloombergIbState {
    return this.state;
  }

  private getInitialState(): BloombergIbState {
    const channels: IbDealerChannel[] = [
      {
        id: 'IB-GS-CRYPTO',
        name: '#GS-Crypto-Desk',
        topic: 'Goldman Sachs Institutional Prime Execution & Block RFQ',
        counterparty: 'GOLDMAN_SACHS',
        type: 'BILATERAL',
        dealerBadge: 'TIER-1 DEALER',
        dealerAvatar: 'GS',
        firmCode: 'GSCO',
        status: 'ONLINE',
        unreadCount: 0,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x71a9f4c1e40288bf',
        supportedProducts: ['SPOT', 'PERPETUAL', 'BLOCK_RFQ'],
        creditLineUsd: 120_000_000,
        creditUtilizedUsd: 28_500_000,
        deskTraderName: 'Marcus Vance (GS VP Execution)',
      },
      {
        id: 'IB-CITADEL-BLOCK',
        name: '#Citadel-Block-RFQ',
        topic: 'Citadel Securities Direct Market Making & Two-Way Axes',
        counterparty: 'CITADEL_SECURITIES',
        type: 'BILATERAL',
        dealerBadge: 'LEAD LIQUIDITY',
        dealerAvatar: 'CD',
        firmCode: 'CDEL',
        status: 'FAST_MARKET',
        unreadCount: 1,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x98f212bb64ae780c',
        supportedProducts: ['SPOT', 'PERPETUAL', 'SPREADS'],
        creditLineUsd: 150_000_000,
        creditUtilizedUsd: 42_000_000,
        deskTraderName: 'Alexander Hayes (Citadel Lead Trader)',
      },
      {
        id: 'IB-JANE-OPTIONS',
        name: '#JaneStreet-Options',
        topic: 'Jane Street Systematic Volatility & Structured Derivatives Desk',
        counterparty: 'JANE_STREET',
        type: 'BILATERAL',
        dealerBadge: 'VOL SPECIALIST',
        dealerAvatar: 'JS',
        firmCode: 'JANE',
        status: 'ONLINE',
        unreadCount: 0,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x34c09a08e18df011',
        supportedProducts: ['OPTION', 'STRADDLE', 'VOL_SURFACE'],
        creditLineUsd: 100_000_000,
        creditUtilizedUsd: 15_000_000,
        deskTraderName: 'Elena Rostova (Jane Street Quant Derivs)',
      },
      {
        id: 'IB-WINTERMUTE-OTC',
        name: '#Wintermute-Bilateral',
        topic: 'Wintermute Prime 24/7 OTC Liquidity & Cross-Currency Routing',
        counterparty: 'WINTERMUTE',
        type: 'BILATERAL',
        dealerBadge: '24/7 OTC',
        dealerAvatar: 'WM',
        firmCode: 'WINT',
        status: 'ONLINE',
        unreadCount: 0,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x15e7d36eb10f44bc',
        supportedProducts: ['SPOT', 'PERPETUAL', 'ALTCOIN_BLOCKS'],
        creditLineUsd: 80_000_000,
        creditUtilizedUsd: 12_500_000,
        deskTraderName: 'Devon Richter (Wintermute Institutional)',
      },
      {
        id: 'IB-JUMP-MACRO',
        name: '#Jump-Macro-Flow',
        topic: 'Jump Trading Global Macro Cross-Asset Flow & Carry Basis Desk',
        counterparty: 'JUMP_TRADING',
        type: 'BILATERAL',
        dealerBadge: 'MACRO QUANT',
        dealerAvatar: 'JT',
        firmCode: 'JUMP',
        status: 'IN_RFQ',
        unreadCount: 0,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x82b433a1e9c2049e',
        supportedProducts: ['SPOT', 'PERPETUAL', 'BASIS_CARRY'],
        creditLineUsd: 90_000_000,
        creditUtilizedUsd: 19_000_000,
        deskTraderName: 'Siddharth Nair (Jump Macro Strategy)',
      },
      {
        id: 'IB-CUMBERLAND-RWA',
        name: '#Cumberland-OTC-Desk',
        topic: 'Cumberland DRW Institutional Treasury & Tokenized RWA Repo Desk',
        counterparty: 'CUMBERLAND',
        type: 'BILATERAL',
        dealerBadge: 'RWA & REPO',
        dealerAvatar: 'CB',
        firmCode: 'DRW',
        status: 'ONLINE',
        unreadCount: 0,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x63d977f520b830e2',
        supportedProducts: ['REPO_RWA', 'BUIDL', 'USDY', 'SPOT'],
        creditLineUsd: 110_000_000,
        creditUtilizedUsd: 31_000_000,
        deskTraderName: 'Sarah Jenkins (Cumberland RWA Desk)',
      },
      {
        id: 'IB-MULTI-DEALER-IOI',
        name: '#All-Dealers-IOI',
        topic: 'Multi-Dealer Consolidated Indication of Interest & Run Broadcasts',
        counterparty: 'NEXUS_DESK',
        type: 'MULTI_DEALER_IOI',
        dealerBadge: 'MULTI-BROKER MESH',
        dealerAvatar: 'ALL',
        firmCode: 'MESH',
        status: 'ONLINE',
        unreadCount: 2,
        isEncrypted: true,
        counterpartyPubKey: 'ed25519:0x0000multi0000dealer',
        supportedProducts: ['ALL_PRODUCTS'],
        creditLineUsd: 250_000_000,
        creditUtilizedUsd: 78_000_000,
        deskTraderName: 'Institutional STP Multi-Dealer Network',
      },
    ];

    // Seed realistic initial messages and BCards
    const initialBcards: IbBCard[] = [];
    const messages: Record<string, IbDealerMessage[]> = {};

    // 1. GS Channel initial history
    const gsCard = financialNlpService.parseFinancialMessage(
      'BID 50M BTC @ 68,480 / OFFER 50M @ 68,520 GTC',
      'Goldman Sachs Execution',
      'Marcus Vance',
      'GOLDMAN_SACHS'
    );
    if (gsCard) initialBcards.push(gsCard);

    messages['IB-GS-CRYPTO'] = [
      {
        id: 'MSG-GS-101',
        channelId: 'IB-GS-CRYPTO',
        senderName: 'Marcus Vance',
        senderFirm: 'Goldman Sachs Execution',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:02:11',
        text: 'Good afternoon Nexus Desk. GS crypto desk is online with firm axes in BTC & ETH.',
        ed25519Signature: 'ed25519:0x71a9f4c1e40288bf',
        verified: true,
        complianceHash: 'SHA256-A820F-C110',
      },
      {
        id: 'MSG-GS-102',
        channelId: 'IB-GS-CRYPTO',
        senderName: 'Nexus Institutional Desk',
        senderFirm: 'Nexus Capital',
        senderRole: 'BUYSIDE_TRADER',
        timestamp: '14:02:45',
        text: 'Can you show me two-way on 50M BTC @ 68500?',
        ed25519Signature: 'ed25519:0x00nexus00trader',
        verified: true,
        complianceHash: 'SHA256-B194E-C111',
      },
      {
        id: 'MSG-GS-103',
        channelId: 'IB-GS-CRYPTO',
        senderName: 'Marcus Vance',
        senderFirm: 'Goldman Sachs Execution',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:03:02',
        text: 'BID 50M BTC @ 68,480 / OFFER 50M @ 68,520 GTC',
        ed25519Signature: 'ed25519:0x71a9f4c1e40288bf',
        verified: true,
        extractedBCard: gsCard || undefined,
        complianceHash: 'SHA256-9481D-C112',
      },
    ];

    // 2. Citadel Channel initial history
    const citadelCard = financialNlpService.parseFinancialMessage(
      'BID 25M ETH @ 3,448.50 / OFFER 25M @ 3,451.00 IOC',
      'Citadel Securities',
      'Alexander Hayes',
      'CITADEL_SECURITIES'
    );
    if (citadelCard) initialBcards.push(citadelCard);

    messages['IB-CITADEL-BLOCK'] = [
      {
        id: 'MSG-CD-201',
        channelId: 'IB-CITADEL-BLOCK',
        senderName: 'Alexander Hayes',
        senderFirm: 'Citadel Securities',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:04:15',
        text: 'BID 25M ETH @ 3,448.50 / OFFER 25M @ 3,451.00 IOC - Fast market liquidity active.',
        ed25519Signature: 'ed25519:0x98f212bb64ae780c',
        verified: true,
        extractedBCard: citadelCard || undefined,
        complianceHash: 'SHA256-4762E-C113',
      },
    ];

    // 3. Jane Street Channel initial history
    const jsCard = financialNlpService.parseFinancialMessage(
      'BUY 500 BTC 70K CALL / SELL 500 BTC 75K CALL EXP 28MAR @ 1.45% DEBIT',
      'Jane Street Capital',
      'Elena Rostova',
      'JANE_STREET'
    );
    if (jsCard) initialBcards.push(jsCard);

    messages['IB-JANE-OPTIONS'] = [
      {
        id: 'MSG-JS-301',
        channelId: 'IB-JANE-OPTIONS',
        senderName: 'Elena Rostova',
        senderFirm: 'Jane Street Capital',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:05:00',
        text: 'Showing 28MAR call vertical spread: BUY 500 BTC 70K CALL / SELL 500 BTC 75K CALL EXP 28MAR @ 1.45% DEBIT',
        ed25519Signature: 'ed25519:0x34c09a08e18df011',
        verified: true,
        extractedBCard: jsCard || undefined,
        complianceHash: 'SHA256-7889A-C114',
      },
    ];

    // 4. Cumberland RWA repo initial history
    const cbCard = financialNlpService.parseFinancialMessage(
      'OFFER 100M BUIDL REPO 7D @ 520 BPS GTC',
      'Cumberland DRW',
      'Sarah Jenkins',
      'CUMBERLAND'
    );
    if (cbCard) initialBcards.push(cbCard);

    messages['IB-CUMBERLAND-RWA'] = [
      {
        id: 'MSG-CB-401',
        channelId: 'IB-CUMBERLAND-RWA',
        senderName: 'Sarah Jenkins',
        senderFirm: 'Cumberland DRW',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:06:30',
        text: 'Cumberland repo desk offering 7D BUIDL liquidity: OFFER 100M BUIDL REPO 7D @ 520 BPS GTC',
        ed25519Signature: 'ed25519:0x63d977f520b830e2',
        verified: true,
        extractedBCard: cbCard || undefined,
        complianceHash: 'SHA256-2918F-C115',
      },
    ];

    // 5. Multi-dealer IOI mesh
    messages['IB-MULTI-DEALER-IOI'] = [
      {
        id: 'MSG-MESH-501',
        channelId: 'IB-MULTI-DEALER-IOI',
        senderName: 'Goldman Sachs Execution',
        senderFirm: 'Goldman Sachs',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:07:12',
        text: 'AXE: Seeking 25M SOL buyer against cash benchmark. Two-way 152.20 / 152.60.',
        ed25519Signature: 'ed25519:0x71a9f4c1e40288bf',
        verified: true,
        complianceHash: 'SHA256-1123A-C116',
      },
      {
        id: 'MSG-MESH-502',
        channelId: 'IB-MULTI-DEALER-IOI',
        senderName: 'Wintermute Prime',
        senderFirm: 'Wintermute',
        senderRole: 'LIQUIDITY_PROVIDER',
        timestamp: '14:07:44',
        text: 'AXE: Better offer 25M SOL @ 152.45 GTC. Hit or Lift via STP FIX.',
        ed25519Signature: 'ed25519:0x15e7d36eb10f44bc',
        verified: true,
        complianceHash: 'SHA256-5561D-C117',
      },
    ];

    // Initial WORM compliance audit log
    const complianceAuditLog: IbComplianceRecord[] = [
      {
        id: 'AUDIT-REC-001',
        timestamp: '2026-10-13T14:02:11.102Z',
        channelId: 'IB-GS-CRYPTO',
        dealerFirm: 'Goldman Sachs Execution',
        action: 'MESSAGE_LOGGED',
        sha256Hash: 'SHA256-A820F-C110',
        status: 'AUDIT_SEALED',
        finraTag: 'SEC-17a4-WORM-COMPLIANT',
        notes: 'Encrypted bilateral handshake confirmed under ISDA Master Agreement.',
      },
      {
        id: 'AUDIT-REC-002',
        timestamp: '2026-10-13T14:03:02.482Z',
        channelId: 'IB-GS-CRYPTO',
        dealerFirm: 'Goldman Sachs Execution',
        action: 'QUOTE_EXTRACTED',
        bcardId: gsCard?.id,
        symbol: 'BTC/USD',
        sizeUsd: 50_000_000,
        price: 68500,
        sha256Hash: 'SHA256-9481D-C112',
        status: 'AUDIT_SEALED',
        finraTag: 'MIFID-II-RTS-27-28',
        notes: 'Two-way BCard synthesized via financial NLP lexer. Ed25519 signature verified.',
      },
      {
        id: 'AUDIT-REC-003',
        timestamp: '2026-10-13T14:04:15.901Z',
        channelId: 'IB-CITADEL-BLOCK',
        dealerFirm: 'Citadel Securities',
        action: 'QUOTE_EXTRACTED',
        bcardId: citadelCard?.id,
        symbol: 'ETH/USD',
        sizeUsd: 25_000_000,
        price: 3450,
        sha256Hash: 'SHA256-4762E-C113',
        status: 'AUDIT_SEALED',
        finraTag: 'FINRA-RULE-5310-BEST-EX',
        notes: 'Tight spread 7.2 bps verified against consolidated BVAL pricing benchmark.',
      },
    ];

    return {
      channels,
      activeChannelId: 'IB-GS-CRYPTO',
      messages,
      bcards: initialBcards,
      complianceAuditLog,
      simulatedDealersActive: true,
      filterTerm: '',
      selectedBCardId: gsCard ? gsCard.id : null,
      totalNegotiatedVolumeUsd: 175_000_000,
      totalBcardsExecuted: 4,
      activeRfqsCount: initialBcards.filter(b => b.status === 'ACTIVE').length,
    };
  }

  // --------------------------------------------------------------------------
  // Channel Navigation & Filtering
  // --------------------------------------------------------------------------
  public selectChannel(channelId: string) {
    this.state.activeChannelId = channelId;
    // Mark unread as read
    const ch = this.state.channels.find(c => c.id === channelId);
    if (ch) ch.unreadCount = 0;
    soundService.playClick();
    this.notify();
  }

  public setFilterTerm(term: string) {
    this.state.filterTerm = term;
    this.notify();
  }

  public selectBCard(bcardId: string | null) {
    this.state.selectedBCardId = bcardId;
    soundService.playClick();
    this.notify();
  }

  // --------------------------------------------------------------------------
  // Messaging & Real-Time Trade Extraction
  // --------------------------------------------------------------------------
  public sendMessage(text: string, isQuickPrompt: boolean = false) {
    if (!text || text.trim() === '') return;

    const channel = this.state.channels.find(c => c.id === this.state.activeChannelId) || this.state.channels[0];
    const now = new Date();
    const timeStr = now.toLocaleTimeString();
    const compHash = financialNlpService.generateHash(text);
    const edSig = financialNlpService.generateEd25519Signature('NEXUS_TRADER', text);

    // Check if trader text itself contains direct trade slang
    const extractedCard = financialNlpService.parseFinancialMessage(
      text,
      'Nexus Trading Desk',
      'Nexus Institutional Trader',
      'NEXUS_DESK'
    );

    const userMessage: IbDealerMessage = {
      id: `MSG-USER-${Date.now()}`,
      channelId: channel.id,
      senderName: 'Nexus Institutional Desk',
      senderFirm: 'Nexus Capital DMA',
      senderRole: 'BUYSIDE_TRADER',
      timestamp: timeStr,
      text,
      ed25519Signature: edSig,
      verified: true,
      extractedBCard: extractedCard || undefined,
      complianceHash: compHash,
      isQuickPrompt,
    };

    if (!this.state.messages[channel.id]) {
      this.state.messages[channel.id] = [];
    }
    this.state.messages[channel.id].push(userMessage);

    if (extractedCard) {
      this.state.bcards = [extractedCard, ...this.state.bcards];
      this.state.selectedBCardId = extractedCard.id;
      this.logCompliance(channel.id, 'Nexus Capital DMA', 'QUOTE_EXTRACTED', {
        bcardId: extractedCard.id,
        symbol: extractedCard.symbol,
        sizeUsd: extractedCard.sizeNotionalUsd,
        price: extractedCard.bidPrice || extractedCard.offerPrice,
        notes: `User-staged BCard parsed directly from trader command line.`,
      });
    } else {
      this.logCompliance(channel.id, 'Nexus Capital DMA', 'MESSAGE_LOGGED', {
        notes: `Buyside message dispatched with Ed25519 signature.`,
      });
    }

    soundService.playClick();
    this.notify();

    // Check if message is an RFQ or question requiring dealer quote reply
    if (this.state.simulatedDealersActive && (financialNlpService.isQuoteRequest(text) || isQuickPrompt)) {
      setTimeout(() => {
        this.simulateDealerResponse(channel, text);
      }, 950);
    }
  }

  private simulateDealerResponse(channel: IbDealerChannel, userText: string) {
    const { replyText, bcard } = financialNlpService.generateDealerQuoteResponse(
      channel.topic,
      channel.deskTraderName,
      channel.counterparty,
      userText
    );

    const replyMsg: IbDealerMessage = {
      id: `MSG-DEALER-${Date.now()}`,
      channelId: channel.id,
      senderName: channel.deskTraderName,
      senderFirm: channel.name.replace('#', ''),
      senderRole: 'LIQUIDITY_PROVIDER',
      timestamp: new Date().toLocaleTimeString(),
      text: replyText,
      ed25519Signature: channel.counterpartyPubKey,
      verified: true,
      extractedBCard: bcard,
      complianceHash: financialNlpService.generateHash(replyText),
    };

    if (!this.state.messages[channel.id]) {
      this.state.messages[channel.id] = [];
    }
    this.state.messages[channel.id].push(replyMsg);
    this.state.bcards = [bcard, ...this.state.bcards];
    this.state.selectedBCardId = bcard.id;
    this.state.activeRfqsCount += 1;

    this.logCompliance(channel.id, channel.name, 'QUOTE_EXTRACTED', {
      bcardId: bcard.id,
      symbol: bcard.symbol,
      sizeUsd: bcard.sizeNotionalUsd,
      price: bcard.bidPrice || bcard.offerPrice,
      notes: `Institutional two-way run synthesized for ${bcard.symbol}. Spread: ${bcard.spreadBps} bps.`,
    });

    soundService.playOrderPlaced();
    this.notify();
  }

  // --------------------------------------------------------------------------
  // BCard Interactive Actions (Hit, Lift, Stow, STP, Counter)
  // --------------------------------------------------------------------------
  public hitBid(bcardId: string): { success: boolean; message: string } {
    const card = this.state.bcards.find(b => b.id === bcardId);
    if (!card || !card.bidPrice) {
      return { success: false, message: 'Invalid or expired BCard ticket.' };
    }

    const channel = this.state.channels.find(c => c.counterparty === card.counterparty) || this.state.channels[0];
    const riskCheck = financialNlpService.validatePreTradeRisk(card, channel.creditLineUsd, channel.creditUtilizedUsd);

    if (!riskCheck.allowed) {
      soundService.playRiskRejected();
      this.logCompliance(channel.id, card.dealerFirm, 'RISK_REJECTED', {
        bcardId: card.id,
        symbol: card.symbol,
        sizeUsd: card.sizeNotionalUsd,
        notes: `PRE-TRADE RISK REJECTION: ${riskCheck.reason}`,
      });
      return { success: false, message: riskCheck.reason || 'Risk check failed' };
    }

    // Execute Sell at Bid Price
    card.status = 'HIT';
    card.executedPrice = card.bidPrice;
    card.executedSide = 'SELL';
    card.executedAt = new Date().toLocaleTimeString();

    channel.creditUtilizedUsd += card.sizeNotionalUsd;
    this.state.totalNegotiatedVolumeUsd += card.sizeNotionalUsd;
    this.state.totalBcardsExecuted += 1;
    this.state.activeRfqsCount = Math.max(0, this.state.activeRfqsCount - 1);

    this.logCompliance(channel.id, card.dealerFirm, 'HIT_EXECUTED', {
      bcardId: card.id,
      symbol: card.symbol,
      sizeUsd: card.sizeNotionalUsd,
      price: card.bidPrice,
      notes: `HIT BID: Sold ${card.assetQty} ${card.symbol} @ $${card.bidPrice.toLocaleString()} ($${(card.sizeNotionalUsd / 1_000_000).toFixed(1)}M notional) to ${card.dealerFirm}.`,
    });

    soundService.playOrderFilled();
    this.notify();
    return { success: true, message: `HIT BID CONFIRMED: Sold ${card.symbol} @ $${card.bidPrice.toLocaleString()}` };
  }

  public liftOffer(bcardId: string): { success: boolean; message: string } {
    const card = this.state.bcards.find(b => b.id === bcardId);
    if (!card || !card.offerPrice) {
      return { success: false, message: 'Invalid or expired BCard ticket.' };
    }

    const channel = this.state.channels.find(c => c.counterparty === card.counterparty) || this.state.channels[0];
    const riskCheck = financialNlpService.validatePreTradeRisk(card, channel.creditLineUsd, channel.creditUtilizedUsd);

    if (!riskCheck.allowed) {
      soundService.playRiskRejected();
      this.logCompliance(channel.id, card.dealerFirm, 'RISK_REJECTED', {
        bcardId: card.id,
        symbol: card.symbol,
        sizeUsd: card.sizeNotionalUsd,
        notes: `PRE-TRADE RISK REJECTION: ${riskCheck.reason}`,
      });
      return { success: false, message: riskCheck.reason || 'Risk check failed' };
    }

    // Execute Buy at Offer Price
    card.status = 'LIFTED';
    card.executedPrice = card.offerPrice;
    card.executedSide = 'BUY';
    card.executedAt = new Date().toLocaleTimeString();

    channel.creditUtilizedUsd += card.sizeNotionalUsd;
    this.state.totalNegotiatedVolumeUsd += card.sizeNotionalUsd;
    this.state.totalBcardsExecuted += 1;
    this.state.activeRfqsCount = Math.max(0, this.state.activeRfqsCount - 1);

    this.logCompliance(channel.id, card.dealerFirm, 'LIFT_EXECUTED', {
      bcardId: card.id,
      symbol: card.symbol,
      sizeUsd: card.sizeNotionalUsd,
      price: card.offerPrice,
      notes: `LIFTED OFFER: Bought ${card.assetQty} ${card.symbol} @ $${card.offerPrice.toLocaleString()} ($${(card.sizeNotionalUsd / 1_000_000).toFixed(1)}M notional) from ${card.dealerFirm}.`,
    });

    soundService.playOrderFilled();
    this.notify();
    return { success: true, message: `LIFT OFFER CONFIRMED: Bought ${card.symbol} @ $${card.offerPrice.toLocaleString()}` };
  }

  /**
   * Stows the negotiated OTC quote directly into Bloomberg EMSX blotter
   * for algorithmic child slicing across Tier-1 brokers.
   */
  public stowToEmsx(
    bcardId: string,
    strategy: EmsxAlgoStrategy = 'VWAP',
    slices: number = 6
  ): { success: boolean; message: string; parentOrderId?: string } {
    const card = this.state.bcards.find(b => b.id === bcardId);
    if (!card) return { success: false, message: 'BCard not found' };

    const cleanSymbol = card.symbol.replace('/USD', 'USDT').replace('/', '');
    const price = card.offerPrice || card.bidPrice || 68500;
    const side = card.offerPrice ? 'BUY' : 'SELL';

    // Map counterparty to broker ID
    const brokerMap: Record<IbCounterparty, string> = {
      GOLDMAN_SACHS: 'BROKER_GS',
      CITADEL_SECURITIES: 'BROKER_CITADEL',
      JANE_STREET: 'BROKER_JS',
      WINTERMUTE: 'BROKER_WM',
      JUMP_TRADING: 'BROKER_MS',
      CUMBERLAND: 'BROKER_JPM',
      NEXUS_DESK: 'BROKER_GS',
    };
    const brokerId = brokerMap[card.counterparty] || 'BROKER_GS';

    try {
      bloombergEmsxService.stageParentOrder(
        cleanSymbol,
        side,
        card.assetQty,
        price,
        price,
        strategy,
        brokerId,
        'NEUTRAL',
        slices,
        30
      );

      card.status = 'STOWED_EMSX';
      const stagedId = `EMSX-ORD-${Date.now().toString().slice(-4)}`;
      card.stowedParentOrderId = stagedId;

      this.logCompliance(this.state.activeChannelId, card.dealerFirm, 'STOWED_EMSX', {
        bcardId: card.id,
        symbol: card.symbol,
        sizeUsd: card.sizeNotionalUsd,
        price,
        notes: `Stowed OTC BCard to EMSX algorithmic blotter (${strategy}, ${slices} child slices, route ${brokerId}).`,
      });

      soundService.playOrderPlaced();
      this.notify();
      return {
        success: true,
        message: `Stowed ${card.symbol} to EMSX Blotter as parent order! Algo: ${strategy} (${slices} slices)`,
        parentOrderId: stagedId,
      };
    } catch (err) {
      console.error('Failed to stow order to EMSX:', err);
      return { success: false, message: 'Failed to stage order in EMSX service' };
    }
  }

  /**
   * Straight-Through Processing (STP) FIX 4.4 execution
   */
  public executeStpFix(bcardId: string, side: 'BUY' | 'SELL'): { success: boolean; message: string } {
    const card = this.state.bcards.find(b => b.id === bcardId);
    if (!card) return { success: false, message: 'BCard not found' };

    const execPrice = side === 'BUY' ? (card.offerPrice || 68500) : (card.bidPrice || 68480);
    card.status = side === 'BUY' ? 'LIFTED' : 'HIT';
    card.executedPrice = execPrice;
    card.executedSide = side;
    card.executedAt = new Date().toLocaleTimeString();

    this.state.totalNegotiatedVolumeUsd += card.sizeNotionalUsd;
    this.state.totalBcardsExecuted += 1;
    this.state.activeRfqsCount = Math.max(0, this.state.activeRfqsCount - 1);

    this.logCompliance(this.state.activeChannelId, card.dealerFirm, side === 'BUY' ? 'LIFT_EXECUTED' : 'HIT_EXECUTED', {
      bcardId: card.id,
      symbol: card.symbol,
      sizeUsd: card.sizeNotionalUsd,
      price: execPrice,
      notes: `STP FIX 4.4 Tag-35=D / Tag-35=8 ExecutionReport executed straight to counterparty gateway.`,
    });

    soundService.playOrderFilled();
    this.notify();
    return {
      success: true,
      message: `STP FIX Execution Complete: ${side} ${card.symbol} @ $${execPrice.toLocaleString()}`,
    };
  }

  /**
   * Submit inline counter-offer back to the institutional dealer
   */
  public submitCounterOffer(bcardId: string, counterPrice: number): { success: boolean; message: string } {
    const card = this.state.bcards.find(b => b.id === bcardId);
    if (!card) return { success: false, message: 'BCard not found' };

    card.status = 'COUNTERED';
    card.counterPrice = counterPrice;

    const channel = this.state.channels.find(c => c.id === this.state.activeChannelId) || this.state.channels[0];
    const userMsg: IbDealerMessage = {
      id: `MSG-COUNTER-${Date.now()}`,
      channelId: channel.id,
      senderName: 'Nexus Institutional Desk',
      senderFirm: 'Nexus Capital DMA',
      senderRole: 'BUYSIDE_TRADER',
      timestamp: new Date().toLocaleTimeString(),
      text: `COUNTER PROPOSAL: Can you improve to $${counterPrice.toLocaleString()} on BCard ${card.id}?`,
      ed25519Signature: 'ed25519:0x00nexus00trader',
      verified: true,
      complianceHash: financialNlpService.generateHash(`COUNTER-${card.id}-${counterPrice}`),
    };

    if (!this.state.messages[channel.id]) this.state.messages[channel.id] = [];
    this.state.messages[channel.id].push(userMsg);

    this.logCompliance(channel.id, card.dealerFirm, 'COUNTER_PROPOSED', {
      bcardId: card.id,
      symbol: card.symbol,
      price: counterPrice,
      notes: `Trader submitted counter-offer of $${counterPrice.toLocaleString()} on ticket ${card.id}.`,
    });

    soundService.playClick();
    this.notify();

    // Dealer accepts or adjusts within 1.2s
    if (this.state.simulatedDealersActive) {
      setTimeout(() => {
        const acceptText = `AGREED. Adjusting quote to $${counterPrice.toLocaleString()} for immediate lift.`;
        card.offerPrice = counterPrice;
        card.status = 'ACTIVE';

        const dealerMsg: IbDealerMessage = {
          id: `MSG-DEALER-REPLY-${Date.now()}`,
          channelId: channel.id,
          senderName: channel.deskTraderName,
          senderFirm: channel.name.replace('#', ''),
          senderRole: 'LIQUIDITY_PROVIDER',
          timestamp: new Date().toLocaleTimeString(),
          text: acceptText,
          ed25519Signature: channel.counterpartyPubKey,
          verified: true,
          extractedBCard: card,
          complianceHash: financialNlpService.generateHash(acceptText),
        };

        this.state.messages[channel.id].push(dealerMsg);
        soundService.playOrderPlaced();
        this.notify();
      }, 1200);
    }

    return { success: true, message: `Counter-offer of $${counterPrice.toLocaleString()} dispatched to dealer.` };
  }

  // --------------------------------------------------------------------------
  // WORM Compliance Audit Vault & Export Pipeline
  // --------------------------------------------------------------------------
  private logCompliance(
    channelId: string,
    dealerFirm: string,
    action: IbComplianceRecord['action'],
    params: {
      bcardId?: string;
      symbol?: string;
      sizeUsd?: number;
      price?: number;
      notes: string;
    }
  ) {
    const raw = `${Date.now()}:${channelId}:${action}:${params.notes}`;
    const record: IbComplianceRecord = {
      id: `AUDIT-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
      channelId,
      dealerFirm,
      action,
      bcardId: params.bcardId,
      symbol: params.symbol,
      sizeUsd: params.sizeUsd,
      price: params.price,
      sha256Hash: financialNlpService.generateHash(raw),
      status: action === 'RISK_REJECTED' ? 'WARNING' : 'AUDIT_SEALED',
      finraTag: 'SEC-17a4-WORM-COMPLIANT',
      notes: params.notes,
    };

    this.state.complianceAuditLog = [record, ...this.state.complianceAuditLog];
  }

  public exportComplianceVault(format: 'CSV' | 'JSON' | 'FIX'): boolean {
    const filename = `Nexus_Instant_Bloomberg_Compliance_${new Date().toISOString().slice(0, 10)}`;

    if (format === 'CSV') {
      const headers = ['ID', 'Timestamp', 'Channel', 'Dealer Firm', 'Action', 'BCard ID', 'Symbol', 'Size USD', 'Price', 'SHA256 Hash', 'FINRA Tag', 'Notes'];
      const rows = this.state.complianceAuditLog.map(r => [
        r.id,
        r.timestamp,
        r.channelId,
        r.dealerFirm,
        r.action,
        r.bcardId || 'N/A',
        r.symbol || 'N/A',
        r.sizeUsd ? `$${(r.sizeUsd / 1_000_000).toFixed(2)}M` : 'N/A',
        r.price ? `$${r.price.toLocaleString()}` : 'N/A',
        r.sha256Hash,
        r.finraTag,
        r.notes,
      ]);
      return exportService.exportToCsv(filename, headers, rows);
    }

    if (format === 'JSON') {
      const payload = {
        exportedAt: new Date().toISOString(),
        terminalType: 'INSTANT_BLOOMBERG_IB_DEALER_MESH',
        complianceStandard: 'SEC Rule 17a-4 / FINRA Rule 5310 / MiFID II RTS 27/28',
        wormStorageSealed: true,
        totalRecords: this.state.complianceAuditLog.length,
        totalNegotiatedVolumeUsd: this.state.totalNegotiatedVolumeUsd,
        records: this.state.complianceAuditLog,
        activeBCards: this.state.bcards,
      };
      return exportService.exportToJson(filename, payload);
    }

    if (format === 'FIX') {
      const fixRecords = this.state.bcards.map(b => ({
        id: b.id,
        symbol: b.symbol.replace('/USD', ''),
        side: b.executedSide || 'BUY',
        qty: b.assetQty,
        price: b.executedPrice || b.offerPrice || b.bidPrice || 0,
        dealer: b.firmCode,
      }));
      exportService.copyFixLogToClipboard(fixRecords);
      return true;
    }

    return false;
  }

  public toggleSimulatedDealers() {
    this.state.simulatedDealersActive = !this.state.simulatedDealersActive;
    soundService.playClick();
    this.notify();
  }

  // --------------------------------------------------------------------------
  // Periodic Background Dealer Market Run Broadcasts
  // --------------------------------------------------------------------------
  private startDealerBroadcastSimulation() {
    if (this.dealerBroadcastTimer) clearInterval(this.dealerBroadcastTimer);

    // Periodically (every 22 seconds) broadcast an axe run in #All-Dealers-IOI or Citadel
    this.dealerBroadcastTimer = setInterval(() => {
      if (!this.state.simulatedDealersActive) return;

      const randomRun = Math.random();
      if (randomRun > 0.5) {
        const symbol = Math.random() > 0.5 ? 'BTC' : 'ETH';
        const isBtc = symbol === 'BTC';
        const base = isBtc ? 68500 : 3450;
        const spreadHalf = isBtc ? 18 : 1.2;
        const bid = Number((base - spreadHalf).toFixed(2));
        const offer = Number((base + spreadHalf).toFixed(2));
        const sizeM = isBtc ? 25 : 15;

        const text = `RUN: ${symbol} ${bid.toLocaleString()} / ${offer.toLocaleString()} in ${sizeM}M GTC. Axe available.`;
        const bcard = financialNlpService.parseFinancialMessage(
          text,
          'Citadel Securities',
          'Alexander Hayes',
          'CITADEL_SECURITIES'
        );

        const channelId = 'IB-CITADEL-BLOCK';
        const msg: IbDealerMessage = {
          id: `MSG-BROADCAST-${Date.now()}`,
          channelId,
          senderName: 'Alexander Hayes (Citadel)',
          senderFirm: 'Citadel Securities',
          senderRole: 'LIQUIDITY_PROVIDER',
          timestamp: new Date().toLocaleTimeString(),
          text,
          ed25519Signature: 'ed25519:0x98f212bb64ae780c',
          verified: true,
          extractedBCard: bcard || undefined,
          complianceHash: financialNlpService.generateHash(text),
        };

        if (this.state.messages[channelId]) {
          this.state.messages[channelId].push(msg);
        }
        if (bcard) {
          this.state.bcards = [bcard, ...this.state.bcards];
        }

        // If not in this channel, increment unread
        if (this.state.activeChannelId !== channelId) {
          const ch = this.state.channels.find(c => c.id === channelId);
          if (ch) ch.unreadCount += 1;
        }

        this.notify();
      }
    }, 24000);
  }
}

export const bloombergIbService = new BloombergIbService();
