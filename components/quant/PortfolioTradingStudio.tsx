import React, { useState, useEffect, useMemo } from 'react';
import {
  PortfolioBasket,
  BasketLineItem,
  BasketWeightingModel,
  BasketAuctionMode,
  BasketAuctionState,
  BasketDealerQuote,
  BasketExecutionRecord,
  PortfolioTradingState
} from '@/types';
import { portfolioTradingService } from '@/services/quant/portfolioTradingService';
import { soundService } from '@/services/system/soundService';

interface PortfolioTradingStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  onNavigateEmsx?: () => void;
}

const SECTOR_LABELS: Record<string, string> = {
  ALL: 'All Sectors',
  CORE_L1: 'Core L1',
  DEFI: 'DeFi & Yield',
  RWA: 'RWA & T-Bills',
  AI_COMPUTE: 'AI & Compute',
  INFRA: 'Infra & Oracles'
};

export const PortfolioTradingStudio: React.FC<PortfolioTradingStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  onNavigateEmsx,
}) => {
  const [state, setState] = useState<PortfolioTradingState>(() => portfolioTradingService.getState());
  const [activeTab, setActiveTab] = useState<'HOLDINGS' | 'AUCTION' | 'HISTORY'>('HOLDINGS');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSymbol, setNewSymbol] = useState('');
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newSector, setNewSector] = useState<'CORE_L1' | 'DEFI' | 'RWA' | 'AI_COMPUTE' | 'INFRA'>('CORE_L1');

  useEffect(() => {
    const unsub = portfolioTradingService.subscribe((s) => setState(s));
    return unsub;
  }, []);

  const activeBasket = useMemo(() => {
    return state.baskets.find(b => b.id === state.activeBasketId) || state.baskets[0];
  }, [state.baskets, state.activeBasketId]);

  const filteredItems = useMemo(() => {
    if (!activeBasket) return [];
    return activeBasket.items.filter(item => {
      const matchesSector = state.selectedSector === 'ALL' || item.sector === state.selectedSector;
      const matchesFilter = !state.filterTerm || 
        item.symbol.toLowerCase().includes(state.filterTerm.toLowerCase()) ||
        item.name.toLowerCase().includes(state.filterTerm.toLowerCase());
      return matchesSector && matchesFilter;
    });
  }, [activeBasket, state.selectedSector, state.filterTerm]);

  const handleStartAuction = () => {
    const res = portfolioTradingService.startBasketAuction(45);
    setFeedbackMessage(res.message);
    setActiveTab('AUCTION');
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  const handleExecuteAon = (dealerId?: string) => {
    const res = portfolioTradingService.executeBasketAllOrNone(dealerId);
    setFeedbackMessage(res.message);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const handleExecuteSplit = () => {
    const res = portfolioTradingService.executeBasketLineItemSplit();
    setFeedbackMessage(res.message);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const handleStowToEmsx = () => {
    const res = portfolioTradingService.stowBasketToEmsx(activeBasket.id);
    setFeedbackMessage(res.message);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const handleAddLineItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSymbol || !newQty || !newPrice) return;

    portfolioTradingService.addLineItemToActiveBasket({
      symbol: newSymbol.toUpperCase().trim(),
      name: newName.trim() || newSymbol.toUpperCase().trim(),
      side: 'BUY',
      quantity: parseFloat(newQty),
      bvalMidPrice: parseFloat(newPrice),
      bvalBidPrice: parseFloat(newPrice) * 0.9998,
      bvalAskPrice: parseFloat(newPrice) * 1.0002,
      status: 'ACTIVE',
      sector: newSector,
      advPercent: 1.5,
      beta: 1.1,
      tcaBps: 1.2
    });

    setIsAddModalOpen(false);
    setNewSymbol('');
    setNewName('');
    setNewQty('');
    setNewPrice('');
  };

  return (
    <div className="h-full flex flex-col bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 py-2 bg-surface-elevated/70 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && (
            <div className="shrink-0">
              <h1 className="font-display text-sm font-semibold text-ink-primary">
                Portfolio Trading Basket Builder (PTBB)
              </h1>
            </div>
          )}

          {/* Basket Selector */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-sans text-ink-muted uppercase hidden sm:inline">Basket</span>
            <select
              value={state.activeBasketId}
              onChange={(e) => portfolioTradingService.setActiveBasket(e.target.value)}
              className="bg-surface-card border border-line text-xs font-mono font-semibold text-accent rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-accent cursor-pointer max-w-[240px] sm:max-w-[340px] truncate"
            >
              {state.baskets.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.items.length} items · ${(b.totalNotionalUsd / 1e6).toFixed(1)}M)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Action Bar */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStowToEmsx}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-xs text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
            title="Inject active basket line items into Bloomberg EMSX Blotter as staged parent orders"
          >
            <i className="fa-solid fa-table-list text-accent text-[11px]"></i>
            <span>Stow to EMSX</span>
          </button>

          <button
            type="button"
            onClick={() => portfolioTradingService.exportBasketToCsv()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-xs text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
            title="Export Basket to CSV"
          >
            <i className="fa-solid fa-file-csv text-emerald-400 text-[11px]"></i>
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleStartAuction}
            disabled={state.auction.status === 'COUNTDOWN'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
              state.auction.status === 'COUNTDOWN'
                ? 'bg-accent-soft text-accent border border-accent/40 cursor-not-allowed'
                : 'bg-accent hover:brightness-105 text-black'
            }`}
          >
            <i className={`fa-solid ${state.auction.status === 'COUNTDOWN' ? 'fa-spinner fa-spin' : 'fa-gavel'} text-[11px]`}></i>
            <span className="font-mono tabular-nums">{state.auction.status === 'COUNTDOWN' ? `AUCTION (${state.auction.timeRemainingSec}s)` : 'Start Auction'}</span>
          </button>

          {!embedded && onOpenOneTerminal && (
            <button
              type="button"
              onClick={onOpenOneTerminal}
              className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs transition-colors"
            >
              Cockpit
            </button>
          )}
          {!embedded && onBackToTrade && (
            <button
              type="button"
              onClick={onBackToTrade}
              className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary text-xs transition-colors"
            >
              Markets
            </button>
          )}
        </div>
      </header>

      {/* Execution Feedback Notification */}
      {feedbackMessage && (
        <div className="bg-accent text-black px-4 py-1.5 text-xs font-mono font-semibold flex items-center justify-between z-30">
          <span className="flex items-center gap-2">
            <i className="fa-solid fa-circle-check"></i>
            <span>{feedbackMessage}</span>
          </span>
          <button type="button" onClick={() => setFeedbackMessage(null)} className="font-bold hover:underline">✕</button>
        </div>
      )}

      {/* Basket Telemetry & Benchmark Strip */}
      <div className="px-4 py-2 bg-surface-elevated/40 border-b border-line-subtle grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 shrink-0 font-mono tabular-nums text-xs">
        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">Gross Notional</span>
          <span className="text-sm font-semibold text-ink-primary mt-0.5">
            ${(activeBasket.grossNotionalUsd / 1e6).toFixed(2)}M
          </span>
          <span className="text-[10px] font-sans text-ink-muted">{activeBasket.items.length} Securities</span>
        </div>

        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">Net Delta</span>
          <span className="text-sm font-semibold text-emerald-400 mt-0.5">
            +${(activeBasket.netDeltaUsd / 1e6).toFixed(2)}M
          </span>
          <span className="text-[10px] font-sans text-ink-muted">{activeBasket.netDeltaPercent}% Net Long</span>
        </div>

        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">BVAL Mid Spread</span>
          <span className="text-sm font-semibold text-accent mt-0.5">
            {activeBasket.aggregateSpreadBps.toFixed(2)} bps
          </span>
          <span className="text-[10px] font-sans text-ink-muted">Evaluated Pricing</span>
        </div>

        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">Tracking Error</span>
          <span className="text-sm font-semibold text-sky-400 mt-0.5">
            {activeBasket.trackingErrorPercent.toFixed(2)}%
          </span>
          <span className="text-[10px] font-sans text-ink-muted truncate">{activeBasket.benchmarkName}</span>
        </div>

        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">Est. TCA Savings</span>
          <span className="text-sm font-semibold text-emerald-400 mt-0.5">
            +{activeBasket.estimatedTcaSavingsBps.toFixed(2)} bps
          </span>
          <span className="text-[10px] font-sans text-ink-muted">vs Lit CLOB Book</span>
        </div>

        <div className="bg-surface-card border border-line rounded-lg p-2 flex flex-col">
          <span className="text-[10px] font-sans text-ink-muted uppercase">Auction Status</span>
          <span className={`text-sm font-semibold uppercase mt-0.5 ${
            state.auction.status === 'COUNTDOWN' ? 'text-accent' : activeBasket.status === 'EXECUTED' ? 'text-emerald-400' : 'text-sky-400'
          }`}>
            {state.auction.status === 'COUNTDOWN' ? `LIVE (${state.auction.timeRemainingSec}s)` : activeBasket.status}
          </span>
          <span className="text-[10px] font-sans text-ink-muted">TRACE-PT Flagged</span>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden p-3 gap-3">
        {/* Left Pane: Basket Holdings Matrix */}
        <div className="flex-1 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-0">
          {/* Controls Bar: Weighting Models & Filters */}
          <div className="p-2.5 bg-surface-elevated/60 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
            {/* Sector Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar">
              {['ALL', 'CORE_L1', 'DEFI', 'RWA', 'AI_COMPUTE', 'INFRA'].map(sec => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => portfolioTradingService.setSelectedSector(sec)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition whitespace-nowrap ${
                    state.selectedSector === sec
                      ? 'bg-accent text-black font-semibold'
                      : 'bg-surface-primary hover:bg-surface-subtle text-ink-muted hover:text-ink-primary border border-line'
                  }`}
                >
                  {SECTOR_LABELS[sec] || sec}
                </button>
              ))}
            </div>

            {/* Weighting Model Selector */}
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-[11px] font-sans text-ink-muted uppercase hidden sm:inline">Weighting</span>
              <select
                value={activeBasket.weightingModel}
                onChange={(e) => portfolioTradingService.rebalanceBasketWeights(activeBasket.id, e.target.value as BasketWeightingModel)}
                className="bg-surface-primary border border-line text-xs font-mono text-accent rounded-lg px-2 py-1 focus:outline-none focus:border-accent cursor-pointer"
              >
                <option value="MARKET_CAP">Market-Cap Weighted</option>
                <option value="EQUAL">Equal-Weight (1/N)</option>
                <option value="RISK_PARITY">Risk-Parity (1/Beta)</option>
                <option value="CUSTOM">Custom Sizing</option>
              </select>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-sans font-semibold flex items-center gap-1 transition whitespace-nowrap"
              >
                <i className="fa-solid fa-plus text-[10px]"></i>
                <span>Add Line</span>
              </button>
            </div>
          </div>

          {/* Holdings Table */}
          <div className="flex-1 overflow-auto custom-scrollbar font-mono tabular-nums text-xs">
            <table className="w-full border-collapse">
              <thead className="bg-surface-elevated text-[10px] font-sans text-ink-muted uppercase sticky top-0 z-10 border-b border-line-subtle">
                <tr>
                  <th className="py-2 px-2.5 text-left font-semibold">Security</th>
                  <th className="py-2 px-2 text-center font-semibold">Side</th>
                  <th className="py-2 px-2 text-right font-semibold">Weight</th>
                  <th className="py-2 px-2 text-right font-semibold">Quantity</th>
                  <th className="py-2 px-2 text-right font-semibold">BVAL Mid</th>
                  <th className="py-2 px-2 text-right font-semibold">Spread</th>
                  <th className="py-2 px-2.5 text-right font-semibold">Notional</th>
                  <th className="py-2 px-2 text-center font-semibold">ADV %</th>
                  <th className="py-2 px-2 text-center font-semibold">Status</th>
                  <th className="py-2 px-1 text-center font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filteredItems.map((item) => {
                  const isSelected = state.selectedLineItemId === item.id;
                  const spreadBps = ((item.bvalAskPrice - item.bvalBidPrice) / item.bvalMidPrice) * 10000;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => portfolioTradingService.setSelectedLineItem(item.id)}
                      className={`hover:bg-surface-subtle/60 cursor-pointer transition ${
                        isSelected ? 'bg-accent-soft' : ''
                      } ${item.status === 'EXCLUDED' ? 'opacity-40 line-through' : ''}`}
                    >
                      <td className="py-2 px-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onNavigateSpot) onNavigateSpot(item.symbol);
                            }}
                            className="font-semibold text-ink-primary hover:text-accent hover:underline"
                            title="Click to view in Spot CLOB"
                          >
                            {item.symbol}
                          </span>
                          <span className="text-[10px] font-sans text-ink-muted truncate max-w-[100px] hidden sm:inline">
                            {item.name}
                          </span>
                        </div>
                      </td>

                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            portfolioTradingService.toggleLineItemSide(item.id);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase transition ${
                            item.side === 'BUY'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/40'
                          }`}
                        >
                          {item.side}
                        </button>
                      </td>

                      <td className="py-2 px-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-12 bg-surface-subtle h-1.5 rounded-sm overflow-hidden hidden md:block">
                            <div className="bg-accent h-full" style={{ width: `${Math.min(100, item.weightPercent * 2)}%` }} />
                          </div>
                          <span className="font-semibold text-ink-primary">{item.weightPercent.toFixed(1)}%</span>
                        </div>
                      </td>

                      <td className="py-2 px-2 text-right text-ink-secondary">
                        {item.quantity >= 1000 ? item.quantity.toLocaleString(undefined, { maximumFractionDigits: 1 }) : item.quantity.toFixed(2)}
                      </td>

                      <td className="py-2 px-2 text-right font-semibold text-accent">
                        ${item.bvalMidPrice < 10 ? item.bvalMidPrice.toFixed(4) : item.bvalMidPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      <td className="py-2 px-2 text-right text-ink-muted">
                        {spreadBps.toFixed(1)} bp
                      </td>

                      <td className="py-2 px-2.5 text-right font-semibold text-ink-primary">
                        ${(item.notionalUsd / 1e6).toFixed(2)}M
                      </td>

                      <td className="py-2 px-2 text-center">
                        <span className={`text-[11px] ${item.advPercent > 4 ? 'text-accent font-semibold' : 'text-ink-muted'}`}>
                          {item.advPercent.toFixed(1)}%
                        </span>
                      </td>

                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            portfolioTradingService.toggleLineItemStatus(item.id);
                          }}
                          className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase transition ${
                            item.status === 'ACTIVE'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-surface-subtle text-ink-muted'
                          }`}
                        >
                          {item.status}
                        </button>
                      </td>

                      <td className="py-2 px-1 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            portfolioTradingService.removeLineItem(item.id);
                          }}
                          className="text-ink-muted hover:text-rose-400 p-1 text-xs transition"
                          title="Remove line item from basket"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Pane: Multi-Dealer Synchronous Basket Auction */}
        <div className="w-full lg:w-[460px] xl:w-[500px] flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden shrink-0">
          <div className="h-10 px-3 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between shrink-0 text-xs">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('AUCTION')}
                className={`flex items-center gap-1.5 py-2.5 font-semibold transition border-b-2 whitespace-nowrap ${
                  activeTab === 'AUCTION'
                    ? 'text-accent border-accent'
                    : 'text-ink-muted hover:text-ink-primary border-transparent'
                }`}
              >
                <i className="fa-solid fa-gavel text-xs"></i>
                <span>Dealer Auction</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('HISTORY')}
                className={`flex items-center gap-1.5 py-2.5 font-semibold transition border-b-2 whitespace-nowrap ${
                  activeTab === 'HISTORY'
                    ? 'text-accent border-accent'
                    : 'text-ink-muted hover:text-ink-primary border-transparent'
                }`}
              >
                <i className="fa-solid fa-clock-rotate-left text-xs"></i>
                <span>Executions ({state.executionHistory.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line text-[11px] font-mono">
              <button
                type="button"
                onClick={() => portfolioTradingService.setAuctionMode('ALL_OR_NONE')}
                className={`px-2 py-0.5 rounded font-semibold transition ${
                  state.auction.mode === 'ALL_OR_NONE'
                    ? 'bg-accent text-black'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
                title="Single winning dealer executes entire basket (Zero Leg Risk)"
              >
                AON
              </button>
              <button
                type="button"
                onClick={() => portfolioTradingService.setAuctionMode('LINE_ITEM_SPLIT')}
                className={`px-2 py-0.5 rounded font-semibold transition ${
                  state.auction.mode === 'LINE_ITEM_SPLIT'
                    ? 'bg-accent text-black'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
                title="Slices basket across multiple dealers for maximum price improvement"
              >
                SPLIT
              </button>
            </div>
          </div>

          {activeTab === 'AUCTION' ? (
            <div className="flex-1 flex flex-col p-3 gap-3 overflow-y-auto custom-scrollbar font-mono text-xs">
              <div className="p-3 bg-surface-elevated border border-line rounded-lg flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-sans text-ink-muted uppercase font-semibold">RFQ-to-Many Auction</span>
                    <span className="text-[10px] text-accent font-semibold">
                      · {state.auction.mode}
                    </span>
                  </div>
                  <div className="text-xs font-sans font-semibold text-ink-primary mt-1">
                    {state.auction.dealerQuotes.length} Verified Tier-1 Liquidity Providers Streaming
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <div className={`px-2.5 py-1.5 rounded-lg font-mono font-semibold tabular-nums text-xs border ${
                    state.auction.status === 'COUNTDOWN'
                      ? 'border-accent text-accent bg-accent-soft'
                      : 'border-line text-ink-muted bg-surface-primary'
                  }`}>
                    {state.auction.timeRemainingSec}s
                  </div>
                  <span className="text-[9px] font-sans text-ink-muted uppercase mt-0.5">Window</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-sans font-semibold text-ink-muted uppercase flex justify-between px-1">
                  <span>Authorized Dealer</span>
                  <span>Spread vs BVAL Mid</span>
                </div>

                {state.auction.dealerQuotes.map((quote) => {
                  const isBest = quote.quoteStatus === 'BEST_QUOTE';

                  return (
                    <div
                      key={quote.dealerId}
                      className={`p-2.5 rounded-lg border transition flex items-center justify-between ${
                        isBest
                          ? 'bg-accent-soft border-accent/50'
                          : 'bg-surface-elevated/70 hover:bg-surface-subtle border-line'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-md flex items-center justify-center text-white text-xs font-semibold"
                          style={{ backgroundColor: quote.avatarColor }}
                        >
                          {quote.dealerName.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-ink-primary text-xs font-sans">{quote.dealerName}</span>
                            {isBest && (
                              <span className="text-[10px] text-accent font-semibold">
                                · BEST
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-ink-muted tabular-nums">{quote.dealerFirm} · {quote.responseTimeMs}ms</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 tabular-nums">
                        <div className="text-right">
                          <div className={`text-xs font-semibold ${isBest ? 'text-accent' : 'text-ink-primary'}`}>
                            +{quote.askSpreadBps.toFixed(2)} bps
                          </div>
                          <div className="text-[10px] text-ink-muted">
                            Bid: {quote.bidSpreadBps.toFixed(2)} bps
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleExecuteAon(quote.dealerId)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-sans font-semibold transition ${
                            isBest
                              ? 'bg-accent hover:brightness-105 text-black'
                              : 'bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line'
                          }`}
                        >
                          Fill
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-auto pt-2.5 space-y-2 border-t border-line-subtle">
                <button
                  type="button"
                  onClick={() => handleExecuteAon()}
                  className="w-full py-2.5 rounded-lg bg-accent hover:brightness-105 text-black font-sans font-semibold text-xs transition flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-bolt"></i>
                  <span>Execute All-or-None (+{state.auction.dealerQuotes[0]?.askSpreadBps.toFixed(2)} bps)</span>
                </button>

                <button
                  type="button"
                  onClick={handleExecuteSplit}
                  className="w-full py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle border border-line text-ink-primary font-sans font-medium text-xs transition flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-arrows-split-up-and-left text-sky-400"></i>
                  <span>Execute Line-Item Split (Best-of-Line)</span>
                </button>

                <div className="flex items-center justify-between text-[10px] text-ink-muted px-1 pt-0.5">
                  <span>TRACE &quot;PT&quot; Flag Auto-Attached</span>
                  <span>Pre-Trade Risk Verified</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 p-3 overflow-y-auto custom-scrollbar font-mono text-xs space-y-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle">
                <span className="text-[11px] font-sans font-semibold text-ink-muted uppercase">Audit Records ({state.executionHistory.length})</span>
                <button
                  type="button"
                  onClick={() => portfolioTradingService.exportExecutionHistoryJson()}
                  className="text-xs font-sans text-accent hover:underline"
                >
                  Export JSON
                </button>
              </div>

              {state.executionHistory.map((rec) => (
                <div key={rec.id} className="p-2.5 rounded-lg bg-surface-elevated border border-line space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-accent">{rec.id}</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">
                      FILLED · TRACE-PT
                    </span>
                  </div>
                  <div className="text-xs font-sans text-ink-primary font-semibold truncate">
                    {rec.basketName}
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-ink-muted pt-1 border-t border-line-subtle tabular-nums">
                    <div>Dealer: <strong className="text-ink-primary">{rec.winningDealer}</strong></div>
                    <div>Notional: <strong className="text-emerald-400">${(rec.totalNotionalUsd / 1e6).toFixed(2)}M</strong></div>
                    <div>Spread: <strong className="text-accent">+{rec.effectiveSpreadBps} bps</strong></div>
                    <div>Lines: <strong className="text-ink-primary">{rec.lineItemCount} Fills</strong></div>
                  </div>
                  <div className="text-[9px] text-ink-muted truncate pt-0.5">
                    SHA-256: {rec.wormAuditHash}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ADD LINE ITEM MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <form
            onSubmit={handleAddLineItem}
            className="w-full max-w-md bg-surface-elevated border border-line rounded-xl shadow-2xl p-4 space-y-3 font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
              <span className="font-sans font-semibold text-accent uppercase text-xs">Add Line Item to Basket</span>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="text-ink-muted hover:text-ink-primary">✕</button>
            </div>

            <div>
              <label className="text-[10px] font-sans text-ink-muted uppercase">Ticker Symbol</label>
              <input
                type="text"
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. INJUSDT, ARBUSDT"
                required
                className="w-full bg-surface-primary border border-line rounded-lg px-2.5 py-1.5 text-ink-primary font-semibold focus:outline-none focus:border-accent uppercase mt-1"
              />
            </div>

            <div>
              <label className="text-[10px] font-sans text-ink-muted uppercase">Asset Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Injective Protocol"
                className="w-full bg-surface-primary border border-line rounded-lg px-2.5 py-1.5 text-ink-primary focus:outline-none focus:border-accent mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-sans text-ink-muted uppercase">Target Quantity</label>
                <input
                  type="number"
                  step="any"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  placeholder="e.g. 50000"
                  required
                  className="w-full bg-surface-primary border border-line rounded-lg px-2.5 py-1.5 text-ink-primary font-semibold focus:outline-none focus:border-accent mt-1"
                />
              </div>

              <div>
                <label className="text-[10px] font-sans text-ink-muted uppercase">BVAL Mid Price ($)</label>
                <input
                  type="number"
                  step="any"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="e.g. 18.50"
                  required
                  className="w-full bg-surface-primary border border-line rounded-lg px-2.5 py-1.5 text-ink-primary font-semibold focus:outline-none focus:border-accent mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-sans text-ink-muted uppercase">Sector Category</label>
              <select
                value={newSector}
                onChange={(e) => setNewSector(e.target.value as any)}
                className="w-full bg-surface-primary border border-line rounded-lg px-2.5 py-1.5 text-accent font-semibold focus:outline-none focus:border-accent mt-1 cursor-pointer"
              >
                <option value="CORE_L1">Core L1</option>
                <option value="DEFI">DeFi &amp; Yield</option>
                <option value="RWA">RWA &amp; T-Bills</option>
                <option value="AI_COMPUTE">AI &amp; Compute</option>
                <option value="INFRA">Infra &amp; Oracles</option>
              </select>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-line-subtle font-sans">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold"
              >
                Add Line Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
