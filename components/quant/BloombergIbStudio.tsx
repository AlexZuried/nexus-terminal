import React, { useState, useEffect, useMemo, useRef } from 'react';
import { bloombergIbService } from '../../services/quant/bloombergIbService';
import { financialNlpService } from '../../services/quant/financialNlpService';
import { soundService } from '../../services/system/soundService';
import {
  BloombergIbState,
  IbDealerChannel,
  IbDealerMessage,
  IbBCard,
  IbComplianceRecord,
  EmsxAlgoStrategy,
} from '../../types';

interface BloombergIbStudioProps {
  embeddedInOneTerminal?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  onNavigateEmsx?: () => void;
}

export const BloombergIbStudio: React.FC<BloombergIbStudioProps> = ({
  embeddedInOneTerminal = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  onNavigateEmsx,
}) => {
  const [state, setState] = useState<BloombergIbState>(bloombergIbService.getState());
  const [inputText, setInputText] = useState<string>('');
  const [rightTab, setRightTab] = useState<'BCARDS' | 'RISK_GUARD' | 'COMPLIANCE'>('BCARDS');
  const [bcardFilter, setBcardFilter] = useState<'ALL' | 'ACTIVE' | 'EXECUTED' | 'STOWED'>('ALL');
  const [counterBcardId, setCounterBcardId] = useState<string | null>(null);
  const [counterPriceInput, setCounterPriceInput] = useState<string>('');
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [actionFeedbackToast, setActionFeedbackToast] = useState<string | null>(null);
  const [stowAlgoStrategy, setStowAlgoStrategy] = useState<EmsxAlgoStrategy>('VWAP');
  const [stowSlices, setStowSlices] = useState<number>(6);
  const [stowModalCardId, setStowModalCardId] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = bloombergIbService.subscribe((newState) => {
      setState({ ...newState });
    });
    return () => unsubscribe();
  }, []);

  // Auto scroll chat to bottom when messages change
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [state.messages, state.activeChannelId]);

  const activeChannel = useMemo(() => {
    return state.channels.find(c => c.id === state.activeChannelId) || state.channels[0];
  }, [state.channels, state.activeChannelId]);

  const currentMessages = useMemo(() => {
    return state.messages[activeChannel.id] || [];
  }, [state.messages, activeChannel.id]);

  const filteredChannels = useMemo(() => {
    if (!state.filterTerm) return state.channels;
    const term = state.filterTerm.toLowerCase();
    return state.channels.filter(
      c => c.name.toLowerCase().includes(term) || c.topic.toLowerCase().includes(term) || c.counterparty.toLowerCase().includes(term)
    );
  }, [state.channels, state.filterTerm]);

  const filteredBcards = useMemo(() => {
    if (bcardFilter === 'ALL') return state.bcards;
    if (bcardFilter === 'ACTIVE') return state.bcards.filter(b => b.status === 'ACTIVE' || b.status === 'PENDING');
    if (bcardFilter === 'EXECUTED') return state.bcards.filter(b => b.status === 'HIT' || b.status === 'LIFTED');
    if (bcardFilter === 'STOWED') return state.bcards.filter(b => b.status === 'STOWED_EMSX');
    return state.bcards;
  }, [state.bcards, bcardFilter]);

  // Financial NLP Live Preview for Trader Input
  const liveInputPreviewCard = useMemo(() => {
    if (!inputText || inputText.trim().length < 6) return null;
    return financialNlpService.parseFinancialMessage(
      inputText,
      'Nexus Trading Desk',
      'Nexus Institutional Trader',
      activeChannel.counterparty
    );
  }, [inputText, activeChannel.counterparty]);

  const showToast = (msg: string) => {
    setActionFeedbackToast(msg);
    setTimeout(() => {
      setActionFeedbackToast(null);
    }, 4000);
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;
    bloombergIbService.sendMessage(inputText);
    setInputText('');
  };

  const handleQuickPrompt = (promptText: string) => {
    bloombergIbService.sendMessage(promptText, true);
  };

  const handleHitBid = (cardId: string) => {
    const res = bloombergIbService.hitBid(cardId);
    showToast(res.message);
  };

  const handleLiftOffer = (cardId: string) => {
    const res = bloombergIbService.liftOffer(cardId);
    showToast(res.message);
  };

  const handleExecuteStp = (cardId: string, side: 'BUY' | 'SELL') => {
    const res = bloombergIbService.executeStpFix(cardId, side);
    showToast(res.message);
  };

  const handleOpenStowModal = (cardId: string) => {
    setStowModalCardId(cardId);
  };

  const handleConfirmStow = () => {
    if (!stowModalCardId) return;
    const res = bloombergIbService.stowToEmsx(stowModalCardId, stowAlgoStrategy, stowSlices);
    showToast(res.message);
    setStowModalCardId(null);
  };

  const handleOpenCounter = (cardId: string, currentPrice?: number) => {
    setCounterBcardId(cardId);
    setCounterPriceInput(currentPrice ? String(currentPrice) : '');
  };

  const handleSubmitCounter = () => {
    if (!counterBcardId) return;
    const price = parseFloat(counterPriceInput.replace(/,/g, ''));
    if (isNaN(price) || price <= 0) {
      showToast('Please enter a valid price for counter-offer');
      return;
    }
    const res = bloombergIbService.submitCounterOffer(counterBcardId, price);
    showToast(res.message);
    setCounterBcardId(null);
  };

  const handleExport = (format: 'CSV' | 'JSON' | 'FIX') => {
    const success = bloombergIbService.exportComplianceVault(format);
    setExportMenuOpen(false);
    if (success) {
      soundService.playClick();
      showToast(
        format === 'FIX'
          ? 'FIX 4.4 drop-copy log copied to clipboard!'
          : `WORM compliance vault exported as ${format}!`
      );
    } else {
      showToast(`Failed to export ${format}`);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#080c14] text-slate-200 font-mono text-xs select-none overflow-hidden border border-[#1b263b]">
      {/* 1. TOP INSTITUTIONAL COMMAND BAR */}
      <header className="flex flex-wrap items-center justify-between px-3 py-2 bg-[#0d1424] border-b border-[#1f2d47] gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shadow-sm shadow-amber-400/50" />
            <h1 className="text-amber-400 font-black tracking-wider text-sm flex items-center gap-2">
              <span>IB &lt;GO&gt;</span>
              <span className="text-slate-500 font-normal">|</span>
              <span className="text-slate-100 font-semibold tracking-normal">INSTANT BLOOMBERG DEALER MESH</span>
            </h1>
          </div>
          <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-[10px] items-center gap-1">
            <i className="fa-solid fa-shield-halved text-[9px]" />
            ED25519 VERIFIED
          </span>
          <span className="hidden md:inline-flex px-1.5 py-0.5 rounded bg-blue-950/70 border border-blue-500/40 text-blue-300 text-[10px] items-center gap-1">
            <i className="fa-solid fa-lock text-[9px]" />
            ISDA MASTER BILATERAL
          </span>
        </div>

        {/* Global Volume & RFQ Metrics */}
        <div className="hidden lg:flex items-center gap-4 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">NEGOTIATED VOL:</span>
            <span className="text-amber-300 font-bold">
              ${(state.totalNegotiatedVolumeUsd / 1_000_000).toFixed(1)}M
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">ACTIVE BCARDS:</span>
            <span className="text-emerald-400 font-bold">{state.activeRfqsCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">EXECUTED TICKETS:</span>
            <span className="text-cyan-400 font-bold">{state.totalBcardsExecuted}</span>
          </div>
        </div>

        {/* Action Controls & Navigation */}
        <div className="flex items-center gap-1.5">
          {/* Live Dealer Simulation Toggle */}
          <button
            onClick={() => bloombergIbService.toggleSimulatedDealers()}
            title="Toggle background dealer flow and axe broadcasts"
            className={`px-2 py-1 rounded border text-[10px] font-bold transition flex items-center gap-1 ${
              state.simulatedDealersActive
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600/50 hover:bg-emerald-900/60'
                : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            <i className={`fa-solid ${state.simulatedDealersActive ? 'fa-satellite-dish' : 'fa-pause'}`} />
            <span>{state.simulatedDealersActive ? 'DEALERS: STREAMING' : 'DEALERS: PAUSED'}</span>
          </button>

          {/* Export WORM Compliance Vault */}
          <div className="relative">
            <button
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              className="px-2 py-1 rounded bg-[#131d31] hover:bg-[#1a2844] text-slate-200 border border-[#233557] text-[10px] font-bold transition flex items-center gap-1"
            >
              <i className="fa-solid fa-file-export text-amber-400 text-[10px]" />
              <span>EXPORT</span>
              <i className="fa-solid fa-chevron-down text-[8px] opacity-70 ml-0.5" />
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-[#0f172a] border border-[#2d416b] rounded shadow-xl py-1 z-50">
                <div className="px-2 py-1 text-[9px] text-slate-400 font-bold border-b border-slate-800">
                  INSTITUTIONAL AUDIT EXPORT
                </div>
                <button
                  onClick={() => handleExport('CSV')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#1e293b] text-slate-200 flex items-center gap-2"
                >
                  <i className="fa-solid fa-file-csv text-emerald-400" />
                  <span>CSV (WORM Audit Trail)</span>
                </button>
                <button
                  onClick={() => handleExport('JSON')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#1e293b] text-slate-200 flex items-center gap-2"
                >
                  <i className="fa-solid fa-code text-cyan-400" />
                  <span>JSON (MiFID II / FINRA)</span>
                </button>
                <button
                  onClick={() => handleExport('FIX')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#1e293b] text-slate-200 flex items-center gap-2"
                >
                  <i className="fa-solid fa-copy text-amber-400" />
                  <span>FIX 4.4 Drop-Copy Log</span>
                </button>
              </div>
            )}
          </div>

          {/* Navigate to EMSX Blotter */}
          {onNavigateEmsx && (
            <button
              onClick={onNavigateEmsx}
              title="Switch to Bloomberg EMSX Execution Blotter"
              className="px-2 py-1 rounded bg-[#162238] hover:bg-[#1f3050] text-amber-300 border border-amber-500/40 text-[10px] font-bold transition flex items-center gap-1"
            >
              <i className="fa-solid fa-table-list text-[10px]" />
              <span>EMSX BLOTTER</span>
            </button>
          )}

          {/* Back to Watch or Navigation */}
          {onBackToTrade && (
            <button
              onClick={onBackToTrade}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold transition"
            >
              EXIT
            </button>
          )}
        </div>
      </header>

      {/* Action Feedback Toast */}
      {actionFeedbackToast && (
        <div className="bg-amber-500/20 border-b border-amber-500/40 text-amber-200 px-4 py-1.5 text-xs flex items-center justify-between shrink-0 animate-fadeIn">
          <div className="flex items-center gap-2 font-medium">
            <i className="fa-solid fa-circle-check text-amber-400" />
            <span>{actionFeedbackToast}</span>
          </div>
          <button
            onClick={() => setActionFeedbackToast(null)}
            className="text-amber-400 hover:text-amber-200 text-xs ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. THREE-PANE INSTITUTIONAL WORKSPACE */}
      <div className="flex-1 grid grid-cols-12 gap-1 p-1 overflow-hidden min-h-0">
        {/* =================================================================== */}
        {/* LEFT PANE: DEALER CHANNELS & LIQUIDITY PROVIDERS                   */}
        {/* =================================================================== */}
        <aside className="col-span-12 md:col-span-3 lg:col-span-3 bg-[#0b101c] border border-[#1b273d] rounded-lg p-2 flex flex-col gap-2 overflow-hidden">
          <div className="flex items-center justify-between pb-1.5 border-b border-[#1b273d]">
            <span className="text-amber-400 font-bold text-[11px] flex items-center gap-1.5">
              <i className="fa-solid fa-network-wired text-amber-400 text-[10px]" />
              DEALER CHANNELS
            </span>
            <span className="text-[10px] text-slate-400">
              {state.channels.length} LIVE
            </span>
          </div>

          {/* Filter Channels Input */}
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-2 top-2 text-slate-500 text-[10px]" />
            <input
              type="text"
              value={state.filterTerm}
              onChange={(e) => bloombergIbService.setFilterTerm(e.target.value)}
              placeholder="Search dealer, desk, firm..."
              className="w-full bg-[#070b14] border border-[#1e2a42] rounded pl-6 pr-2 py-1 text-slate-200 placeholder-slate-600 text-[10px] focus:outline-none focus:border-amber-500/60"
            />
          </div>

          {/* Channel List */}
          <div className="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            {filteredChannels.map((channel) => {
              const isActive = channel.id === activeChannel.id;
              const creditPct = Math.round((channel.creditUtilizedUsd / channel.creditLineUsd) * 100);

              return (
                <div
                  key={channel.id}
                  onClick={() => bloombergIbService.selectChannel(channel.id)}
                  className={`p-2 rounded cursor-pointer border transition ${
                    isActive
                      ? 'bg-[#141f36] border-amber-500/60 text-slate-100 shadow-sm shadow-amber-500/10'
                      : 'bg-[#090d18] border-[#152136] hover:bg-[#0f1729] text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded bg-[#1e2c47] text-amber-300 font-black text-[9px] flex items-center justify-center">
                        {channel.dealerAvatar}
                      </span>
                      <span className="font-bold text-[11px] text-slate-100 truncate max-w-[130px]">
                        {channel.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {channel.unreadCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black text-[9px] font-black">
                          {channel.unreadCount}
                        </span>
                      )}
                      <span
                        className={`w-2 h-2 rounded-full ${
                          channel.status === 'ONLINE'
                            ? 'bg-emerald-400'
                            : channel.status === 'FAST_MARKET'
                            ? 'bg-amber-400 animate-ping'
                            : channel.status === 'IN_RFQ'
                            ? 'bg-cyan-400'
                            : 'bg-slate-500'
                        }`}
                        title={channel.status}
                      />
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 line-clamp-1 mb-1.5">
                    {channel.topic}
                  </div>

                  {/* Credit Utilization Bar */}
                  <div className="flex items-center justify-between text-[9px] text-slate-400 mb-0.5">
                    <span>CREDIT LINE:</span>
                    <span className={creditPct > 80 ? 'text-red-400 font-bold' : 'text-slate-300'}>
                      ${(channel.creditUtilizedUsd / 1_000_000).toFixed(1)}M / ${(channel.creditLineUsd / 1_000_000).toFixed(0)}M ({creditPct}%)
                    </span>
                  </div>
                  <div className="w-full bg-[#111929] rounded-full h-1 overflow-hidden">
                    <div
                      className={`h-full ${
                        creditPct > 80 ? 'bg-red-500' : creditPct > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${Math.min(creditPct, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Fast RFQ / Bilateral Inquiry Presets */}
          <div className="pt-2 border-t border-[#1b273d] flex flex-col gap-1.5">
            <span className="text-slate-400 font-bold text-[10px] flex items-center gap-1">
              <i className="fa-solid fa-bolt text-amber-400 text-[9px]" />
              QUICK TRADER RFQ PROMPTS
            </span>
            <div className="grid grid-cols-1 gap-1">
              <button
                onClick={() => handleQuickPrompt('Can you show me two-way on 50M BTC @ 68500?')}
                className="text-left px-2 py-1 rounded bg-[#0e1626] hover:bg-[#16233d] border border-[#1a2944] text-[10px] text-amber-200 truncate transition"
              >
                &gt; Two-way 50M BTC @ 68500
              </button>
              <button
                onClick={() => handleQuickPrompt('BID 25M ETH 3448.50 GTC')}
                className="text-left px-2 py-1 rounded bg-[#0e1626] hover:bg-[#16233d] border border-[#1a2944] text-[10px] text-emerald-300 truncate transition"
              >
                &gt; BID 25M ETH 3448.50 GTC
              </button>
              <button
                onClick={() => handleQuickPrompt('BUY 500 BTC 70K CALL EXP 28MAR')}
                className="text-left px-2 py-1 rounded bg-[#0e1626] hover:bg-[#16233d] border border-[#1a2944] text-[10px] text-cyan-300 truncate transition"
              >
                &gt; BUY 500 BTC 70K Call 28MAR
              </button>
              <button
                onClick={() => handleQuickPrompt('OFFER 100M BUIDL REPO 7D @ 520 BPS')}
                className="text-left px-2 py-1 rounded bg-[#0e1626] hover:bg-[#16233d] border border-[#1a2944] text-[10px] text-purple-300 truncate transition"
              >
                &gt; 100M BUIDL Repo 7D 520bps
              </button>
            </div>
          </div>
        </aside>

        {/* =================================================================== */}
        {/* CENTER PANE: REAL-TIME CHAT FEED & INTERACTIVE BCARDS               */}
        {/* =================================================================== */}
        <section className="col-span-12 md:col-span-6 lg:col-span-6 bg-[#090d18] border border-[#1b273d] rounded-lg p-2 flex flex-col overflow-hidden">
          {/* Active Channel Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[#1b273d] shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-amber-400 font-black text-sm">{activeChannel.name}</span>
                <span className="px-1.5 py-0.2 rounded bg-[#16243d] border border-[#23385e] text-slate-300 text-[9px] font-bold">
                  {activeChannel.firmCode}
                </span>
                <span className="text-[10px] text-emerald-400 font-mono">
                  {activeChannel.counterpartyPubKey.slice(0, 16)}...
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                Desk Contact: <span className="text-slate-200 font-semibold">{activeChannel.deskTraderName}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                <i className="fa-solid fa-lock text-[9px]" />
                ENCRYPTED MESH
              </span>
            </div>
          </div>

          {/* Message Thread */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto py-2 space-y-3 pr-1 custom-scrollbar"
          >
            {currentMessages.map((msg) => {
              const isUser = msg.senderRole === 'BUYSIDE_TRADER';
              const card = msg.extractedBCard;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {/* Sender Metadata Bar */}
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="font-bold text-slate-300">{msg.senderName}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                    {msg.verified && (
                      <span className="text-emerald-400 text-[9px] flex items-center gap-0.5" title="Ed25519 Verified Nonce">
                        <i className="fa-solid fa-certificate text-[8px]" />
                        VERIFIED
                      </span>
                    )}
                    <span className="text-slate-500 font-mono text-[9px]">[{msg.complianceHash}]</span>
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`max-w-[90%] p-2.5 rounded-lg border text-[11px] leading-relaxed shadow-sm ${
                      isUser
                        ? 'bg-[#131f38] text-slate-100 border-amber-500/40'
                        : 'bg-[#0f1728] text-slate-200 border-[#1c2c4a]'
                    }`}
                  >
                    <p className="font-mono whitespace-pre-wrap">{msg.text}</p>
                  </div>

                  {/* INLINE INTERACTIVE BCARD WIDGET */}
                  {card && (
                    <div className="w-full max-w-[95%] mt-1 bg-[#0b1220] border-2 border-amber-500/50 rounded-lg p-2.5 shadow-md shadow-amber-500/10">
                      {/* BCard Header */}
                      <div className="flex items-center justify-between pb-1.5 border-b border-[#1b2b4a] mb-2">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black font-black text-[10px]">
                            BCARD
                          </span>
                          <span className="text-amber-300 font-bold text-xs">{card.id}</span>
                          <span className="text-slate-400 text-[10px]">({card.dealerFirm})</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              card.status === 'ACTIVE'
                                ? 'bg-emerald-950 border border-emerald-500/50 text-emerald-300'
                                : card.status === 'HIT'
                                ? 'bg-blue-950 border border-blue-500/50 text-blue-300'
                                : card.status === 'LIFTED'
                                ? 'bg-emerald-950 border border-emerald-500/50 text-emerald-300'
                                : card.status === 'STOWED_EMSX'
                                ? 'bg-purple-950 border border-purple-500/50 text-purple-300'
                                : card.status === 'COUNTERED'
                                ? 'bg-amber-950 border border-amber-500/50 text-amber-300'
                                : 'bg-slate-900 border border-slate-700 text-slate-400'
                            }`}
                          >
                            {card.status}
                          </span>
                        </div>
                      </div>

                      {/* Card Instrument & Pricing Row */}
                      <div className="grid grid-cols-12 gap-2 mb-2 bg-[#080d17] p-2 rounded border border-[#16233a]">
                        <div className="col-span-4">
                          <div className="text-[9px] text-slate-400">INSTRUMENT</div>
                          <div className="text-slate-100 font-bold text-xs">{card.symbol}</div>
                          <div className="text-[9px] text-amber-400 font-semibold">{card.assetType} • {card.tif}</div>
                        </div>

                        <div className="col-span-4 text-center">
                          <div className="text-[9px] text-slate-400">NOTIONAL SIZE</div>
                          <div className="text-emerald-400 font-bold text-xs">
                            ${(card.sizeNotionalUsd / 1_000_000).toFixed(1)}M USD
                          </div>
                          <div className="text-[9px] text-slate-300">
                            ≈ {card.assetQty.toLocaleString()} units
                          </div>
                        </div>

                        <div className="col-span-4 text-right">
                          <div className="text-[9px] text-slate-400">SPREAD</div>
                          <div className="text-amber-300 font-bold text-xs">
                            {card.spreadBps ? `${card.spreadBps} bps` : 'TIGHT'}
                          </div>
                          <div className="text-[9px] text-slate-400">
                            TTL: {card.expiresAt}
                          </div>
                        </div>
                      </div>

                      {/* Two-Way Pricing Display */}
                      <div className="grid grid-cols-2 gap-2 mb-2.5">
                        {/* Bid Box */}
                        <div className="bg-[#0f1b2b] border border-[#1b3459] rounded p-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-bold text-blue-400">DEALER BID</span>
                            <span>SELL SIDE</span>
                          </div>
                          <div className="text-blue-300 font-mono font-bold text-sm mb-1.5">
                            {card.bidPrice ? `$${card.bidPrice.toLocaleString()}` : 'N/A'}
                          </div>
                          <button
                            onClick={() => handleHitBid(card.id)}
                            disabled={card.status !== 'ACTIVE' || !card.bidPrice}
                            className={`w-full py-1 rounded font-bold text-[10px] transition flex items-center justify-center gap-1 ${
                              card.status === 'ACTIVE' && card.bidPrice
                                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-500/30'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <i className="fa-solid fa-arrow-down text-[9px]" />
                            <span>HIT BID (${card.bidPrice?.toLocaleString() || '-'})</span>
                          </button>
                        </div>

                        {/* Offer Box */}
                        <div className="bg-[#0f241d] border border-[#1b4b39] rounded p-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-bold text-emerald-400">DEALER OFFER</span>
                            <span>BUY SIDE</span>
                          </div>
                          <div className="text-emerald-300 font-mono font-bold text-sm mb-1.5">
                            {card.offerPrice ? `$${card.offerPrice.toLocaleString()}` : 'N/A'}
                          </div>
                          <button
                            onClick={() => handleLiftOffer(card.id)}
                            disabled={card.status !== 'ACTIVE' || !card.offerPrice}
                            className={`w-full py-1 rounded font-bold text-[10px] transition flex items-center justify-center gap-1 ${
                              card.status === 'ACTIVE' && card.offerPrice
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <i className="fa-solid fa-arrow-up text-[9px]" />
                            <span>LIFT OFFER (${card.offerPrice?.toLocaleString() || '-'})</span>
                          </button>
                        </div>
                      </div>

                      {/* Options / Repo Metadata Sub-bar if present */}
                      {card.optionDetails && (
                        <div className="bg-[#121a2d] p-1.5 rounded border border-[#203052] mb-2 text-[10px] flex items-center justify-between text-slate-300">
                          <span>
                            <strong className="text-amber-400">STRUCTURE:</strong> {card.optionDetails.type} @ strike ${card.optionDetails.strike.toLocaleString()} (Exp: {card.optionDetails.expiry})
                          </span>
                          <span className="text-cyan-300 font-semibold">Premium: {card.optionDetails.premiumPct}%</span>
                        </div>
                      )}

                      {card.repoDetails && (
                        <div className="bg-[#19142b] p-1.5 rounded border border-[#312555] mb-2 text-[10px] flex items-center justify-between text-slate-300">
                          <span>
                            <strong className="text-purple-400">REPO:</strong> {card.repoDetails.termDays}D Term • Collateral: {card.repoDetails.collateralAsset}
                          </span>
                          <span className="text-amber-300 font-semibold">Rate: {card.repoDetails.rateBps} bps</span>
                        </div>
                      )}

                      {/* Execution Details if filled */}
                      {card.executedPrice && (
                        <div className="bg-emerald-950/70 border border-emerald-500/40 rounded p-1.5 mb-2 text-[10px] flex items-center justify-between text-emerald-200">
                          <span className="flex items-center gap-1 font-bold">
                            <i className="fa-solid fa-circle-check text-emerald-400" />
                            CONFIRMED FILL: {card.executedSide} {card.assetQty} {card.symbol} @ ${card.executedPrice.toLocaleString()}
                          </span>
                          <span className="text-slate-400 font-mono">{card.executedAt}</span>
                        </div>
                      )}

                      {/* Card Action Buttons (Stow EMSX, STP FIX, Counter) */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#1b2b4a]">
                        <button
                          onClick={() => handleOpenStowModal(card.id)}
                          disabled={card.status === 'STOWED_EMSX'}
                          className={`px-2.5 py-1 rounded text-[10px] font-bold transition flex items-center gap-1 ${
                            card.status === 'STOWED_EMSX'
                              ? 'bg-purple-950/60 text-purple-300 border border-purple-500/30'
                              : 'bg-[#1b2438] hover:bg-[#25324e] text-purple-300 border border-purple-500/50'
                          }`}
                        >
                          <i className="fa-solid fa-layer-group text-[9px]" />
                          <span>{card.status === 'STOWED_EMSX' ? 'STOWED TO EMSX' : 'STOW TO EMSX BLOTTER'}</span>
                        </button>

                        <button
                          onClick={() => handleExecuteStp(card.id, card.offerPrice ? 'BUY' : 'SELL')}
                          disabled={card.status !== 'ACTIVE'}
                          className="px-2.5 py-1 rounded bg-[#152336] hover:bg-[#1d324d] text-cyan-300 border border-cyan-500/50 text-[10px] font-bold transition flex items-center gap-1"
                        >
                          <i className="fa-solid fa-bolt text-[9px]" />
                          <span>EXECUTE VIA STP FIX</span>
                        </button>

                        <button
                          onClick={() => handleOpenCounter(card.id, card.offerPrice || card.bidPrice)}
                          disabled={card.status !== 'ACTIVE'}
                          className="px-2.5 py-1 rounded bg-[#201d14] hover:bg-[#2e291a] text-amber-300 border border-amber-500/40 text-[10px] font-bold transition flex items-center gap-1"
                        >
                          <i className="fa-solid fa-pen-to-square text-[9px]" />
                          <span>COUNTER-OFFER</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Financial NLP Live Preview Bar (before hitting enter) */}
          {liveInputPreviewCard && (
            <div className="mb-1 p-2 rounded bg-[#0f1d33] border border-amber-500/50 flex items-center justify-between text-[10px] animate-fadeIn">
              <div className="flex items-center gap-2">
                <span className="px-1 py-0.2 rounded bg-amber-400 text-black font-black text-[9px]">
                  NLP EXTRACTED
                </span>
                <span className="font-bold text-slate-100">{liveInputPreviewCard.symbol}</span>
                <span className="text-emerald-400 font-semibold">
                  ${(liveInputPreviewCard.sizeNotionalUsd / 1_000_000).toFixed(1)}M
                </span>
                <span className="text-slate-300">
                  {liveInputPreviewCard.quoteType === 'TWO_WAY'
                    ? `Two-way: $${liveInputPreviewCard.bidPrice?.toLocaleString()} / $${liveInputPreviewCard.offerPrice?.toLocaleString()}`
                    : liveInputPreviewCard.bidPrice
                    ? `Bid: $${liveInputPreviewCard.bidPrice.toLocaleString()}`
                    : `Offer: $${liveInputPreviewCard.offerPrice?.toLocaleString()}`}
                </span>
              </div>
              <span className="text-amber-300 font-mono text-[9px]">Press Enter to Stage BCard</span>
            </div>
          )}

          {/* Message Input & Financial Slang Controls */}
          <form onSubmit={handleSendMessage} className="pt-2 border-t border-[#1b273d] flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type trader slang (e.g. 'BID 50M BTC 68500 GTC', 'TWO-WAY ETH 25M', 'BUY 500 BTC 70K CALL')..."
                className="flex-1 bg-[#070b14] border border-[#223252] rounded px-3 py-2 text-slate-100 placeholder-slate-600 text-xs focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition flex items-center gap-1 shadow-sm shadow-amber-500/20"
              >
                <span>SEND</span>
                <i className="fa-solid fa-paper-plane text-[10px]" />
              </button>
            </div>

            {/* Quick Financial Slang Badges */}
            <div className="flex flex-wrap items-center gap-1 text-[9px] text-slate-400">
              <span className="font-semibold text-slate-500">QUICK SLANG:</span>
              <button
                type="button"
                onClick={() => setInputText('TWO-WAY BTC 50M GTC')}
                className="px-1.5 py-0.5 rounded bg-[#10182b] hover:bg-[#182440] text-amber-300 border border-[#1e2e4f]"
              >
                + TWO-WAY BTC 50M
              </button>
              <button
                type="button"
                onClick={() => setInputText('BID 25M ETH @ MARKET')}
                className="px-1.5 py-0.5 rounded bg-[#10182b] hover:bg-[#182440] text-emerald-300 border border-[#1e2e4f]"
              >
                + BID 25M ETH
              </button>
              <button
                type="button"
                onClick={() => setInputText('OFFER 10M SOL 152.50 IOC')}
                className="px-1.5 py-0.5 rounded bg-[#10182b] hover:bg-[#182440] text-blue-300 border border-[#1e2e4f]"
              >
                + OFFER 10M SOL
              </button>
              <button
                type="button"
                onClick={() => setInputText('BUY 500 BTC 70K CALL EXP 28MAR')}
                className="px-1.5 py-0.5 rounded bg-[#10182b] hover:bg-[#182440] text-cyan-300 border border-[#1e2e4f]"
              >
                + 70K CALL EXP 28MAR
              </button>
              <button
                type="button"
                onClick={() => setInputText('OFFER 100M USDY REPO 30D @ 520 BPS')}
                className="px-1.5 py-0.5 rounded bg-[#10182b] hover:bg-[#182440] text-purple-300 border border-[#1e2e4f]"
              >
                + 100M USDY REPO
              </button>
            </div>
          </form>
        </section>

        {/* =================================================================== */}
        {/* RIGHT PANE: BCARD BLOTTER, RISK GUARD & WORM COMPLIANCE VAULT       */}
        {/* =================================================================== */}
        <aside className="col-span-12 md:col-span-3 lg:col-span-3 bg-[#0b101c] border border-[#1b273d] rounded-lg p-2 flex flex-col gap-2 overflow-hidden">
          {/* Right Pane Navigation Tabs */}
          <div className="flex items-center justify-between pb-1.5 border-b border-[#1b273d]">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setRightTab('BCARDS')}
                className={`px-2 py-1 rounded text-[10px] font-bold transition ${
                  rightTab === 'BCARDS'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                BCARDS ({state.bcards.length})
              </button>
              <button
                onClick={() => setRightTab('RISK_GUARD')}
                className={`px-2 py-1 rounded text-[10px] font-bold transition ${
                  rightTab === 'RISK_GUARD'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                PRE-TRADE RISK
              </button>
              <button
                onClick={() => setRightTab('COMPLIANCE')}
                className={`px-2 py-1 rounded text-[10px] font-bold transition ${
                  rightTab === 'COMPLIANCE'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                WORM AUDIT
              </button>
            </div>
          </div>

          {/* TAB 1: BCARDS LIST & STATUS FILTER */}
          {rightTab === 'BCARDS' && (
            <div className="flex-1 flex flex-col gap-2 overflow-hidden min-h-0">
              {/* Filter Pills */}
              <div className="flex items-center gap-1 shrink-0">
                {(['ALL', 'ACTIVE', 'EXECUTED', 'STOWED'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setBcardFilter(tab)}
                    className={`flex-1 py-0.5 rounded text-[9px] font-bold border transition ${
                      bcardFilter === tab
                        ? 'bg-[#182642] text-amber-300 border-amber-500/50'
                        : 'bg-[#090e1a] text-slate-400 border-[#152136] hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Cards List */}
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {filteredBcards.map(card => {
                  const isSelected = card.id === state.selectedBCardId;
                  return (
                    <div
                      key={card.id}
                      onClick={() => bloombergIbService.selectBCard(card.id)}
                      className={`p-2 rounded border cursor-pointer transition ${
                        isSelected
                          ? 'bg-[#15223b] border-amber-500/60 shadow-sm'
                          : 'bg-[#090e1a] border-[#16233a] hover:bg-[#0f172a]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-100 text-[11px]">{card.symbol}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                            card.status === 'ACTIVE'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                              : card.status === 'HIT' || card.status === 'LIFTED'
                              ? 'bg-blue-950 text-blue-300 border border-blue-500/40'
                              : card.status === 'STOWED_EMSX'
                              ? 'bg-purple-950 text-purple-300 border border-purple-500/40'
                              : 'bg-slate-900 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {card.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                        <span>{card.dealerFirm}</span>
                        <span className="text-emerald-400 font-bold">
                          ${(card.sizeNotionalUsd / 1_000_000).toFixed(1)}M
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                        <span>Bid: {card.bidPrice ? `$${card.bidPrice.toLocaleString()}` : '-'}</span>
                        <span>Offer: {card.offerPrice ? `$${card.offerPrice.toLocaleString()}` : '-'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: PRE-TRADE RISK & MARGIN HAIRCUT GAUGES */}
          {rightTab === 'RISK_GUARD' && (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar text-[11px]">
              <div className="bg-[#090e1a] p-2.5 rounded border border-[#16233a]">
                <div className="text-amber-400 font-bold mb-1 flex items-center gap-1.5">
                  <i className="fa-solid fa-scale-balanced text-[10px]" />
                  INSTITUTIONAL RISK MESH
                </div>
                <p className="text-slate-400 text-[10px] mb-2 leading-relaxed">
                  Real-time pre-trade risk engine validates tickets against credit lines, fat-finger size limits, and counterparty haircuts before execution.
                </p>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-slate-400">Total Credit Line:</span>
                      <span className="text-slate-200 font-bold">$250,000,000</span>
                    </div>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-slate-400">Utilized Line:</span>
                      <span className="text-amber-300 font-bold">$78,000,000 (31%)</span>
                    </div>
                    <div className="w-full bg-[#131d31] rounded-full h-1.5 overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: '31%' }} />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#182640]">
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-slate-400">Max Single Ticket:</span>
                      <span className="text-emerald-300 font-bold">$100,000,000</span>
                    </div>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-slate-400">Fat-Finger Threshold:</span>
                      <span className="text-red-400 font-bold">$150,000,000</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">Daily Drawdown Ceiling:</span>
                      <span className="text-slate-200 font-bold">-2.50%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#090e1a] p-2.5 rounded border border-[#16233a]">
                <div className="text-slate-200 font-bold mb-1.5 text-[10px]">
                  COUNTERPARTY HAIRCUT RATIOS
                </div>
                <div className="space-y-1 text-[10px]">
                  <div className="flex justify-between text-slate-300 py-0.5 border-b border-slate-800">
                    <span>Goldman Sachs (GSCO)</span>
                    <span className="text-emerald-400 font-bold">2.0% Haircut</span>
                  </div>
                  <div className="flex justify-between text-slate-300 py-0.5 border-b border-slate-800">
                    <span>Citadel Securities (CDEL)</span>
                    <span className="text-emerald-400 font-bold">2.5% Haircut</span>
                  </div>
                  <div className="flex justify-between text-slate-300 py-0.5 border-b border-slate-800">
                    <span>Jane Street (JANE)</span>
                    <span className="text-emerald-400 font-bold">3.0% Haircut</span>
                  </div>
                  <div className="flex justify-between text-slate-300 py-0.5 border-b border-slate-800">
                    <span>Wintermute Prime (WINT)</span>
                    <span className="text-amber-400 font-bold">5.0% Haircut</span>
                  </div>
                  <div className="flex justify-between text-slate-300 py-0.5">
                    <span>Cumberland DRW</span>
                    <span className="text-emerald-400 font-bold">3.5% Haircut</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WORM COMPLIANCE VAULT (SEC 17a-4 / MiFID II) */}
          {rightTab === 'COMPLIANCE' && (
            <div className="flex-1 flex flex-col gap-2 overflow-hidden min-h-0">
              <div className="flex items-center justify-between text-[10px] text-slate-400 pb-1 border-b border-[#182640]">
                <span>WORM AUDIT TRAIL</span>
                <span className="text-emerald-400 font-bold">SEC 17a-4 SEALED</span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {state.complianceAuditLog.map(rec => (
                  <div
                    key={rec.id}
                    className="p-1.5 rounded bg-[#080d17] border border-[#16233a] text-[9px] font-mono"
                  >
                    <div className="flex items-center justify-between text-slate-300 mb-0.5">
                      <span className="font-bold text-amber-300">{rec.action}</span>
                      <span className="text-slate-500">{rec.timestamp.slice(11, 19)}</span>
                    </div>
                    <div className="text-slate-400 line-clamp-2 mb-1">{rec.notes}</div>
                    <div className="flex items-center justify-between text-[8px] text-slate-500">
                      <span>{rec.sha256Hash}</span>
                      <span className="text-emerald-400">{rec.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* 3. MODAL: STOW TO EMSX BLOTTER CONFIGURATION */}
      {stowModalCardId && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0e1627] border-2 border-purple-500/60 rounded-xl max-w-md w-full p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#1f2d47] mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-300 font-bold text-xs border border-purple-500/40">
                  EMSX INJECTION
                </span>
                <h3 className="text-slate-100 font-bold text-sm">Stow BCard to Algorithmic Blotter</h3>
              </div>
              <button
                onClick={() => setStowModalCardId(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <p className="text-slate-400 text-xs mb-3 leading-relaxed">
              Stowing this OTC negotiated BCard into the <strong>Bloomberg EMSX blotter</strong> will stage a parent order and automatically generate algorithmic child slices for routing across Tier-1 execution brokers.
            </p>

            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-slate-300 text-xs mb-1 font-semibold">
                  Execution Algorithm Strategy:
                </label>
                <select
                  value={stowAlgoStrategy}
                  onChange={(e) => setStowAlgoStrategy(e.target.value as EmsxAlgoStrategy)}
                  className="w-full bg-[#080d17] border border-[#233557] rounded px-3 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-purple-400"
                >
                  <option value="VWAP">VWAP (Volume-Weighted Average Price)</option>
                  <option value="TWAP">TWAP (Time-Weighted Average Price)</option>
                  <option value="IMPLEMENTATION_SHORTFALL">Implementation Shortfall (IS)</option>
                  <option value="PERCENT_OF_VOLUME">POV (Percent of Volume 15%)</option>
                  <option value="DARK_SEEK">Dark Seek (Dark Pool Aggregation)</option>
                  <option value="ICEBERG">Iceberg (Display Masking)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 text-xs mb-1 font-semibold">
                  Number of Child Slices:
                </label>
                <div className="flex items-center gap-2">
                  {[4, 6, 8, 12].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setStowSlices(n)}
                      className={`flex-1 py-1 rounded text-xs font-bold border transition ${
                        stowSlices === n
                          ? 'bg-purple-900/60 text-purple-300 border-purple-400'
                          : 'bg-[#080d17] text-slate-400 border-[#233557] hover:text-slate-200'
                      }`}
                    >
                      {n} Slices
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1f2d47]">
              <button
                onClick={() => setStowModalCardId(null)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmStow}
                className="px-4 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-layer-group" />
                <span>Confirm & Inject to EMSX</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL: COUNTER-OFFER DIALOG */}
      {counterBcardId && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0e1627] border-2 border-amber-500/60 rounded-xl max-w-sm w-full p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#1f2d47] mb-3">
              <h3 className="text-slate-100 font-bold text-sm flex items-center gap-1.5">
                <i className="fa-solid fa-pen-to-square text-amber-400" />
                <span>Counter-Offer Revision</span>
              </h3>
              <button
                onClick={() => setCounterBcardId(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <p className="text-slate-400 text-xs mb-3">
              Propose a revised price back to the institutional dealer. The dealer algorithm will evaluate market depth and adjust the quote.
            </p>

            <div className="mb-4">
              <label className="block text-slate-300 text-xs mb-1 font-semibold">
                Counter Price (USD):
              </label>
              <input
                type="text"
                value={counterPriceInput}
                onChange={(e) => setCounterPriceInput(e.target.value)}
                placeholder="e.g. 68510.00"
                className="w-full bg-[#080d17] border border-[#233557] rounded px-3 py-2 text-slate-100 text-sm font-mono focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1f2d47]">
              <button
                onClick={() => setCounterBcardId(null)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitCounter}
                className="px-4 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs shadow-md shadow-amber-500/20 flex items-center gap-1"
              >
                <span>Dispatch Counter-Offer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
