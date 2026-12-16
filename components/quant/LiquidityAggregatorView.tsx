import React, { useState, useEffect, useMemo } from 'react';
import {
  VenueId,
  ConsolidatedOrderBook,
  RfqMarketMakerQuote,
  SlicerExecutionTask,
  CrossVenueArbitrageRadarItem,
} from '@/types';
import { LiquidityAggregatorService, VENUES } from '@/services/market/liquidityAggregatorService';
import { soundService } from '@/services/system/soundService';

interface LiquidityAggregatorViewProps {
  embedded?: boolean;
  onBack?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
}

type AggregatorTab =
  | 'CONSOLIDATED_DOM'
  | 'RFQ_BLOCK_DESK'
  | 'ALGO_SLICER'
  | 'ARBITRAGE_RADAR'
  | 'SOR_ROUTER';

const WATCHED_PAIRS = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', price: 67450.0 },
  { symbol: 'ETHUSDT', name: 'Ethereum', price: 2640.0 },
  { symbol: 'SOLUSDT', name: 'Solana', price: 154.5 },
  { symbol: 'BNBUSDT', name: 'BNB', price: 585.0 },
  { symbol: 'AVAXUSDT', name: 'Avalanche', price: 28.4 },
  { symbol: 'SUIUSDT', name: 'Sui', price: 1.84 },
];

export const LiquidityAggregatorView: React.FC<LiquidityAggregatorViewProps> = ({
  embedded = false,
  onBack,
  onNavigateSpot,
  onNavigateFutures,
}) => {
  const [activeTab, setActiveTab] = useState<AggregatorTab>('CONSOLIDATED_DOM');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [assetPrices, setAssetPrices] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    WATCHED_PAIRS.forEach((p) => {
      init[p.symbol] = p.price;
    });
    return init;
  });

  const currentPrice = assetPrices[selectedSymbol] || 67450.0;

  // Order Book State
  const [orderBook, setOrderBook] = useState<ConsolidatedOrderBook>(() =>
    LiquidityAggregatorService.generateConsolidatedOrderBook(selectedSymbol, currentPrice)
  );

  // RFQ Desk State
  const [rfqSide, setRfqSide] = useState<'BUY' | 'SELL'>('BUY');
  const [rfqAmount, setRfqAmount] = useState<number>(10.0);
  const [rfqSettlement, setRfqSettlement] = useState<'ATOMIC_ONCHAIN' | 'CROSS_MARGIN'>('ATOMIC_ONCHAIN');
  const [rfqQuotes, setRfqQuotes] = useState<RfqMarketMakerQuote[]>([]);
  const [rfqTimeRemaining, setRfqTimeRemaining] = useState<number>(0);
  const [acceptedRfqReceipt, setAcceptedRfqReceipt] = useState<RfqMarketMakerQuote | null>(null);

  // Slicer State
  const [slicerStrategy, setSlicerStrategy] = useState<'TWAP' | 'VWAP' | 'POV' | 'ICEBERG'>('TWAP');
  const [slicerSide, setSlicerSide] = useState<'BUY' | 'SELL'>('BUY');
  const [slicerAmount, setSlicerAmount] = useState<number>(25.0);
  const [slicerDuration, setSlicerDuration] = useState<number>(15);
  const [activeSlicerTasks, setActiveSlicerTasks] = useState<SlicerExecutionTask[]>([]);

  // Arbitrage Radar State
  const [arbitrageItems, setArbitrageItems] = useState<CrossVenueArbitrageRadarItem[]>([]);
  const [lastArbExecuted, setLastArbExecuted] = useState<string | null>(null);

  // Aggregated Quick Execution Form
  const [quickOrderSide, setQuickOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [quickOrderAmount, setQuickOrderAmount] = useState<string>('1.5');
  const [executionMessage, setExecutionMessage] = useState<string | null>(null);

  // Live Price & Orderbook Simulation Loop
  useEffect(() => {
    const interval = setInterval(() => {
      setAssetPrices((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          const delta = (Math.random() - 0.495) * (next[k] * 0.0004);
          next[k] = Number((next[k] + delta).toFixed(2));
        });
        return next;
      });
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  // Sync Orderbook with currentPrice changes
  useEffect(() => {
    setOrderBook(LiquidityAggregatorService.generateConsolidatedOrderBook(selectedSymbol, currentPrice));
  }, [selectedSymbol, currentPrice]);

  // Sync Arbitrage Radar Loop
  useEffect(() => {
    const updateRadar = () => {
      setArbitrageItems(LiquidityAggregatorService.scanArbitrageOpportunities(assetPrices));
    };
    updateRadar();
    const interval = setInterval(updateRadar, 3000);
    return () => clearInterval(interval);
  }, [assetPrices]);

  // Active Slicer Progression Loop
  useEffect(() => {
    if (activeSlicerTasks.length === 0) return;
    const interval = setInterval(() => {
      setActiveSlicerTasks((prev) =>
        prev.map((task) => {
          if (task.status === 'RUNNING') {
            const updated = LiquidityAggregatorService.simulateSlicerStep(task, currentPrice);
            if (updated.status === 'COMPLETED' && task.status === 'RUNNING') {
              soundService.playOrderFilled();
            }
            return updated;
          }
          return task;
        })
      );
    }, 2000);
    return () => clearInterval(interval);
  }, [activeSlicerTasks, currentPrice]);

  // RFQ Expiration Countdown Timer
  useEffect(() => {
    if (rfqTimeRemaining <= 0) return;
    const timer = setInterval(() => {
      setRfqTimeRemaining((prev) => {
        if (prev <= 1) {
          setRfqQuotes((qList) => qList.map((q) => ({ ...q, status: 'EXPIRED' })));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rfqTimeRemaining]);

  // Handlers
  const handleRequestRfqQuotes = () => {
    soundService.playClick();
    const quotes = LiquidityAggregatorService.generateRfqQuotes({
      symbol: selectedSymbol,
      side: rfqSide,
      amount: rfqAmount,
      currentPrice,
      settlementType: rfqSettlement,
    });
    setRfqQuotes(quotes);
    setRfqTimeRemaining(15);
    setAcceptedRfqReceipt(null);
  };

  const handleAcceptRfqQuote = (quote: RfqMarketMakerQuote) => {
    soundService.playOrderFilled();
    setRfqQuotes((prev) =>
      prev.map((q) => (q.id === quote.id ? { ...q, status: 'ACCEPTED' } : { ...q, status: 'REJECTED' }))
    );
    setAcceptedRfqReceipt(quote);
    setRfqTimeRemaining(0);
  };

  const handleLaunchSlicer = () => {
    soundService.playClick();
    const newTask = LiquidityAggregatorService.createSlicerTask(
      slicerStrategy,
      selectedSymbol,
      slicerSide,
      slicerAmount,
      slicerDuration,
      currentPrice
    );
    setActiveSlicerTasks((prev) => [newTask, ...prev]);
  };

  const handlePauseSlicer = (taskId: string) => {
    soundService.playClick();
    setActiveSlicerTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: t.status === 'RUNNING' ? 'PAUSED' : 'RUNNING' } : t))
    );
  };

  const handleCancelSlicer = (taskId: string) => {
    soundService.playRiskWarning();
    setActiveSlicerTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'CANCELLED' } : t)));
  };

  const handleExecuteArbitrage = (item: CrossVenueArbitrageRadarItem) => {
    soundService.playOrderFilled();
    setLastArbExecuted(
      `Executed ${item.symbol} Basis Route: Bought on ${item.buyVenue} @ $${item.buyPrice.toLocaleString()} -> Sold on ${item.sellVenue} @ $${item.sellPrice.toLocaleString()} (Net Gain: +$${item.estimatedProfitUsd.toLocaleString()})`
    );
    setTimeout(() => setLastArbExecuted(null), 5000);
  };

  const handleQuickAggregatedExecution = () => {
    soundService.playOrderFilled();
    const amt = parseFloat(quickOrderAmount) || 1.0;
    const routeInfo = LiquidityAggregatorService.calculateSmartOrderRoute(
      selectedSymbol,
      quickOrderSide,
      amt,
      currentPrice
    );
    setExecutionMessage(
      `Smart Router Filled ${amt} ${selectedSymbol} across ${routeInfo.routes.length} venues @ Effective Price $${routeInfo.effectivePrice.toLocaleString()} (Saved $${routeInfo.priceImprovementUsd.toLocaleString()})`
    );
    setTimeout(() => setExecutionMessage(null), 4500);
  };

  const visualSorData = useMemo(() => {
    return LiquidityAggregatorService.calculateSmartOrderRoute(selectedSymbol, 'BUY', 10.0, currentPrice);
  }, [selectedSymbol, currentPrice]);

  return (
    <div className="h-full overflow-y-auto bg-surface-primary text-ink-primary font-sans select-none">
      <div className="w-full max-w-[1720px] mx-auto p-3 sm:p-4 space-y-3">
        {/* 1. Header & Live Venue Health Telemetry */}
        {!embedded && (
          <div className="bg-surface-elevated border border-line rounded-xl p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-base sm:text-lg font-semibold text-ink-primary tracking-tight">
                  Institutional Liquidity Aggregator & RFQ Desk
                </h1>
                <span className="text-xs font-mono text-accent">6 VENUES</span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Consolidated 6-Venue Level 2 Order Book, Wholesale Bilateral RFQ Stream & Algorithmic Slicers
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {(Object.keys(VENUES) as VenueId[]).map((vId) => {
                const v = VENUES[vId];
                return (
                  <div
                    key={vId}
                    className="flex items-center gap-1.5 px-2 py-1 rounded border border-line-subtle bg-surface-card text-[10px] font-mono tabular-nums"
                    title={`${v.name} | Maker: ${v.makerFeeBps} bps | Taker: ${v.takerFeeBps} bps`}
                  >
                    <span className="font-semibold text-emerald-400">{v.shortCode}</span>
                    <span className="text-ink-muted">{v.apiLatencyMs}ms</span>
                  </div>
                );
              })}
              {onNavigateSpot && (
                <button
                  type="button"
                  onClick={() => onNavigateSpot(selectedSymbol)}
                  className="px-2.5 py-1 rounded bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
                >
                  Spot Market
                </button>
              )}
              {onNavigateFutures && (
                <button
                  type="button"
                  onClick={() => onNavigateFutures(selectedSymbol)}
                  className="px-2.5 py-1 rounded bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
                >
                  Perps
                </button>
              )}
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-2.5 py-1 rounded bg-surface-card border border-line text-ink-muted hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
                >
                  Markets
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. Symbol Strip & Navigation Tabs */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-surface-elevated p-2.5 rounded-xl border border-line-subtle">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full lg:w-auto">
            {WATCHED_PAIRS.map((p) => {
              const isSelected = p.symbol === selectedSymbol;
              const price = assetPrices[p.symbol] || p.price;
              return (
                <button
                  key={p.symbol}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setSelectedSymbol(p.symbol);
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-accent text-black'
                      : 'bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line-subtle'
                  }`}
                >
                  <span>{p.symbol.replace('USDT', '')}</span>
                  <span className={isSelected ? 'text-black/80' : 'text-ink-muted'}>
                    ${price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 border-b lg:border-b-0 border-line-subtle overflow-x-auto no-scrollbar w-full lg:w-auto px-1">
            {[
              { id: 'CONSOLIDATED_DOM', label: 'Consolidated DOM' },
              { id: 'RFQ_BLOCK_DESK', label: 'RFQ Block Desk' },
              { id: 'ALGO_SLICER', label: 'Algo Slicer' },
              { id: 'ARBITRAGE_RADAR', label: 'Arbitrage Radar' },
              { id: 'SOR_ROUTER', label: 'Visual Router' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setActiveTab(tab.id as AggregatorTab);
                  }}
                  className={`py-1.5 text-xs whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-accent text-ink-primary font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink-primary font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Venue Connectivity Strip in embedded mode */}
        {embedded && (
          <div className="flex items-center justify-between gap-2 flex-wrap px-1 text-[11px] font-mono tabular-nums">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(Object.keys(VENUES) as VenueId[]).map((vId) => {
                const v = VENUES[vId];
                return (
                  <span
                    key={vId}
                    className="px-2 py-0.5 rounded bg-surface-card border border-line-subtle text-ink-secondary"
                    title={`${v.name} | Maker: ${v.makerFeeBps} bps | Taker: ${v.takerFeeBps} bps`}
                  >
                    <strong className="text-emerald-400">{v.shortCode}</strong> {v.apiLatencyMs}ms
                  </span>
                );
              })}
            </div>
            <div className="flex items-center gap-2 font-sans">
              {onNavigateSpot && (
                <button
                  type="button"
                  onClick={() => onNavigateSpot(selectedSymbol)}
                  className="px-2 py-1 rounded bg-surface-card border border-line-subtle text-ink-secondary hover:text-ink-primary text-[11px] whitespace-nowrap shrink-0"
                >
                  Open {selectedSymbol} Spot
                </button>
              )}
              {onNavigateFutures && (
                <button
                  type="button"
                  onClick={() => onNavigateFutures(selectedSymbol)}
                  className="px-2 py-1 rounded bg-surface-card border border-line-subtle text-ink-secondary hover:text-ink-primary text-[11px] whitespace-nowrap shrink-0"
                >
                  Open Perps
                </button>
              )}
            </div>
          </div>
        )}

        {/* Execution Feedback Notification */}
        {executionMessage && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-2 rounded-lg text-xs font-mono tabular-nums flex items-center justify-between">
            <span>{executionMessage}</span>
            <button
              type="button"
              onClick={() => setExecutionMessage(null)}
              className="text-emerald-400 hover:text-ink-primary ml-3 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Last Arbitrage Executed Notification */}
        {lastArbExecuted && (
          <div className="bg-accent-soft border border-accent/40 text-accent px-4 py-2 rounded-lg text-xs font-mono tabular-nums flex items-center justify-between">
            <span>{lastArbExecuted}</span>
            <button
              type="button"
              onClick={() => setLastArbExecuted(null)}
              className="text-accent hover:text-ink-primary ml-3 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: CONSOLIDATED MULTI-VENUE DOM */}
        {activeTab === 'CONSOLIDATED_DOM' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* NBBO Metric Banner */}
            <div className="lg:col-span-12 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-card border border-line-subtle rounded-xl p-3 text-xs font-mono tabular-nums">
              <div>
                <span className="text-ink-muted font-sans text-[10px] uppercase block">Consolidated NBBO Mid</span>
                <div className="text-ink-primary font-semibold text-base sm:text-lg">
                  ${orderBook.nbbo.midPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <span className="text-ink-muted font-sans text-[10px] uppercase block">Global NBBO Spread</span>
                <div className="text-emerald-400 font-semibold text-base sm:text-lg">
                  ${orderBook.nbbo.spreadUsd}{' '}
                  <span className="text-xs text-ink-muted">({orderBook.nbbo.spreadBps} bps)</span>
                </div>
              </div>
              <div>
                <span className="text-ink-muted font-sans text-[10px] uppercase block">Best Bid Venue</span>
                <div className="flex items-center gap-1.5 font-semibold text-base sm:text-lg text-emerald-400">
                  <span>${orderBook.nbbo.bestBid.toLocaleString()}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                    {VENUES[orderBook.nbbo.bestBidVenue].shortCode}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-ink-muted font-sans text-[10px] uppercase block">Best Ask Venue</span>
                <div className="flex items-center gap-1.5 font-semibold text-base sm:text-lg text-rose-400">
                  <span>${orderBook.nbbo.bestAsk.toLocaleString()}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                    {VENUES[orderBook.nbbo.bestAskVenue].shortCode}
                  </span>
                </div>
              </div>
            </div>

            {/* Consolidated Order Book Table */}
            <div className="lg:col-span-8 bg-surface-card border border-line-subtle rounded-xl p-3 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs pb-2 border-b border-line-subtle">
                <span className="font-semibold text-ink-primary uppercase tracking-wider">
                  Aggregated Depth Ladder (12 Levels)
                </span>
                <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                  Venues Connected: <strong className="text-ink-primary">6</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                {/* Asks */}
                <div className="flex flex-col">
                  <div className="grid grid-cols-4 pb-1 text-[10px] font-sans text-ink-muted uppercase font-semibold border-b border-line-subtle">
                    <span>Price ($)</span>
                    <span className="text-right">Amount</span>
                    <span className="text-right">Total ($)</span>
                    <span className="text-right">Venues</span>
                  </div>
                  <div className="flex flex-col divide-y divide-line-subtle max-h-[380px] overflow-y-auto custom-scrollbar">
                    {orderBook.asks.map((lvl, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-4 py-1.5 items-center hover:bg-surface-subtle/50 px-1 transition-colors"
                      >
                        <span className="text-rose-400 font-semibold">
                          {lvl.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-right text-ink-primary">{lvl.totalAmount}</span>
                        <span className="text-right text-ink-muted">${lvl.totalNotionalUsd.toLocaleString()}</span>
                        <div className="flex justify-end gap-1">
                          {lvl.venueAllocations.map((a) => (
                            <span
                              key={a.venue}
                              className="text-[9px] px-1 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary font-semibold"
                              title={`${a.venue}: ${a.amount} ${selectedSymbol.replace('USDT', '')}`}
                            >
                              {VENUES[a.venue].shortCode}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bids */}
                <div className="flex flex-col">
                  <div className="grid grid-cols-4 pb-1 text-[10px] font-sans text-ink-muted uppercase font-semibold border-b border-line-subtle">
                    <span>Price ($)</span>
                    <span className="text-right">Amount</span>
                    <span className="text-right">Total ($)</span>
                    <span className="text-right">Venues</span>
                  </div>
                  <div className="flex flex-col divide-y divide-line-subtle max-h-[380px] overflow-y-auto custom-scrollbar">
                    {orderBook.bids.map((lvl, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-4 py-1.5 items-center hover:bg-surface-subtle/50 px-1 transition-colors"
                      >
                        <span className="text-emerald-400 font-semibold">
                          {lvl.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-right text-ink-primary">{lvl.totalAmount}</span>
                        <span className="text-right text-ink-muted">${lvl.totalNotionalUsd.toLocaleString()}</span>
                        <div className="flex justify-end gap-1">
                          {lvl.venueAllocations.map((a) => (
                            <span
                              key={a.venue}
                              className="text-[9px] px-1 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary font-semibold"
                              title={`${a.venue}: ${a.amount} ${selectedSymbol.replace('USDT', '')}`}
                            >
                              {VENUES[a.venue].shortCode}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Venue Liquidity Market Share Bar */}
              <div className="pt-2 border-t border-line-subtle">
                <span className="text-[10px] text-ink-muted uppercase font-semibold block mb-1.5">
                  Consolidated Venue Liquidity Share (Top 50 Levels)
                </span>
                <div className="w-full h-2.5 rounded overflow-hidden flex bg-surface-primary border border-line-subtle">
                  {Object.entries(orderBook.venueLiquidityShare).map(([v, share]) => (
                    <div
                      key={v}
                      style={{ width: `${share}%`, backgroundColor: VENUES[v as VenueId].color }}
                      title={`${v}: ${share}%`}
                      className="h-full"
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-ink-muted mt-1.5 flex-wrap gap-2">
                  {Object.entries(orderBook.venueLiquidityShare).map(([v, share]) => (
                    <div key={v} className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: VENUES[v as VenueId].color }}
                      />
                      <span className="font-semibold text-ink-primary">{v}</span>
                      <span>{share}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Aggregated Smart Execution Ticket */}
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-line-subtle mb-3">
                  <span className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    Smart Aggregated Ticket
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400">Zero Split Slippage</span>
                </div>

                <div className="grid grid-cols-2 gap-1 bg-surface-primary p-1 rounded-lg mb-3 border border-line-subtle">
                  <button
                    type="button"
                    onClick={() => setQuickOrderSide('BUY')}
                    className={`py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      quickOrderSide === 'BUY'
                        ? 'bg-emerald-500 text-black'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Aggregated BUY
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickOrderSide('SELL')}
                    className={`py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      quickOrderSide === 'SELL'
                        ? 'bg-rose-500 text-black'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Aggregated SELL
                  </button>
                </div>

                <div className="space-y-1 mb-3">
                  <label className="text-[10px] text-ink-muted uppercase font-semibold block">
                    Order Size ({selectedSymbol.replace('USDT', '')})
                  </label>
                  <input
                    type="number"
                    value={quickOrderAmount}
                    onChange={(e) => setQuickOrderAmount(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-sm text-ink-primary font-mono tabular-nums focus:border-accent outline-none"
                    placeholder="e.g. 2.5"
                  />
                </div>

                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle space-y-2 text-xs font-mono tabular-nums mb-3">
                  <span className="text-[10px] font-sans text-ink-muted uppercase font-semibold block">
                    Simulated SOR Distribution
                  </span>
                  <div className="space-y-1">
                    <div className="flex justify-between text-ink-muted">
                      <span>Binance Global</span>
                      <span className="text-ink-primary">
                        38% (~{(parseFloat(quickOrderAmount || '0') * 0.38).toFixed(3)})
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Bybit Pro</span>
                      <span className="text-ink-primary">
                        28% (~{(parseFloat(quickOrderAmount || '0') * 0.28).toFixed(3)})
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Coinbase Prime</span>
                      <span className="text-ink-primary">
                        16% (~{(parseFloat(quickOrderAmount || '0') * 0.16).toFixed(3)})
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Hyperliquid L1</span>
                      <span className="text-ink-primary">
                        10% (~{(parseFloat(quickOrderAmount || '0') * 0.10).toFixed(3)})
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-line-subtle flex justify-between font-semibold text-ink-primary">
                    <span>Est. Notional</span>
                    <span className="text-accent">
                      $
                      {(parseFloat(quickOrderAmount || '0') * currentPrice).toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleQuickAggregatedExecution}
                className={`w-full py-2.5 rounded-lg font-semibold text-xs uppercase tracking-wider text-black transition-colors whitespace-nowrap shrink-0 ${
                  quickOrderSide === 'BUY'
                    ? 'bg-emerald-400 hover:bg-emerald-300'
                    : 'bg-rose-400 hover:bg-rose-300'
                }`}
              >
                Dispatch Smart Router Fill
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: RFQ BLOCK TRADING DESK */}
        {activeTab === 'RFQ_BLOCK_DESK' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="pb-2 border-b border-line-subtle mb-3">
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    Request Wholesale 2-Way Quote
                  </h3>
                </div>
                <p className="text-[11px] text-ink-muted mb-4">
                  Execute whale block sizes ($25K–$10M) with guaranteed zero slippage and zero public order book leakage.
                </p>

                <div className="grid grid-cols-2 gap-1 bg-surface-primary p-1 rounded-lg mb-3 border border-line-subtle">
                  <button
                    type="button"
                    onClick={() => setRfqSide('BUY')}
                    className={`py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      rfqSide === 'BUY'
                        ? 'bg-emerald-500 text-black'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Buy Block
                  </button>
                  <button
                    type="button"
                    onClick={() => setRfqSide('SELL')}
                    className={`py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      rfqSide === 'SELL'
                        ? 'bg-rose-500 text-black'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Sell Block
                  </button>
                </div>

                <div className="space-y-1 mb-3">
                  <label className="text-[10px] text-ink-muted uppercase font-semibold block">
                    Block Size ({selectedSymbol.replace('USDT', '')})
                  </label>
                  <input
                    type="number"
                    value={rfqAmount}
                    onChange={(e) => setRfqAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-sm text-ink-primary font-mono tabular-nums focus:border-accent outline-none"
                  />
                  <div className="grid grid-cols-4 gap-1 pt-1">
                    {[5, 10, 25, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setRfqAmount(amt)}
                        className="py-1 bg-surface-elevated hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary rounded text-[10px] font-mono tabular-nums border border-line-subtle transition-colors"
                      >
                        {amt} {selectedSymbol.replace('USDT', '')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 mb-4">
                  <label className="text-[10px] text-ink-muted uppercase font-semibold block">
                    Clearing & Settlement
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-surface-primary p-1 rounded-lg border border-line-subtle text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setRfqSettlement('ATOMIC_ONCHAIN')}
                      className={`py-1.5 rounded transition-colors whitespace-nowrap shrink-0 ${
                        rfqSettlement === 'ATOMIC_ONCHAIN'
                          ? 'bg-surface-subtle text-ink-primary'
                          : 'text-ink-muted'
                      }`}
                    >
                      Atomic DvP
                    </button>
                    <button
                      type="button"
                      onClick={() => setRfqSettlement('CROSS_MARGIN')}
                      className={`py-1.5 rounded transition-colors whitespace-nowrap shrink-0 ${
                        rfqSettlement === 'CROSS_MARGIN'
                          ? 'bg-surface-subtle text-ink-primary'
                          : 'text-ink-muted'
                      }`}
                    >
                      Cross-Margin
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-surface-elevated rounded-lg border border-line-subtle text-xs font-mono tabular-nums space-y-1">
                  <div className="flex justify-between text-ink-muted">
                    <span>Public Mid Benchmark</span>
                    <span className="text-ink-primary">${currentPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-ink-primary">
                    <span>Estimated Notional</span>
                    <span className="text-accent">
                      ${(rfqAmount * currentPrice).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRequestRfqQuotes}
                className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-semibold text-xs uppercase tracking-wider rounded-lg transition-opacity whitespace-nowrap shrink-0"
              >
                Request 2-Way Quotes
              </button>
            </div>

            <div className="lg:col-span-8 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-line-subtle mb-3">
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    Bilateral Institutional Quotes ({rfqQuotes.length})
                  </h3>
                  {rfqTimeRemaining > 0 && (
                    <div className="px-2.5 py-1 bg-accent-soft border border-accent/40 rounded text-accent font-mono tabular-nums text-xs font-semibold">
                      Firm Price Lock: {rfqTimeRemaining}s
                    </div>
                  )}
                </div>

                {rfqQuotes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-ink-muted">
                    <span className="text-xs font-semibold text-ink-primary mb-1">No Active RFQ Stream</span>
                    <p className="text-[11px] max-w-xs">
                      Select block size and request 2-way quotes to stream live bilateral prices from Wintermute, Cumberland, and Galaxy.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar">
                    {rfqQuotes.map((q) => {
                      const isAccepted = q.status === 'ACCEPTED';
                      const isExpired = q.status === 'EXPIRED';

                      return (
                        <div
                          key={q.id}
                          className={`p-3 rounded-lg border transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                            isAccepted
                              ? 'bg-emerald-500/10 border-emerald-500/40'
                              : isExpired
                              ? 'bg-surface-primary/40 border-line-subtle opacity-60'
                              : 'bg-surface-elevated border-line-subtle hover:border-accent/40'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-ink-primary">{q.provider}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-card border border-line-subtle text-sky-400 font-mono">
                                {q.liquidityTier}
                              </span>
                              <span className="text-[10px] text-ink-muted font-mono">{q.settlementType}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                              <span className="text-ink-muted">
                                Quote: <strong className="text-ink-primary">${q.quotedPrice.toLocaleString()}</strong>
                              </span>
                              <span className="text-emerald-400 font-semibold">
                                +{q.priceImprovementBps} bps improvement
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                            <div className="text-right font-mono tabular-nums">
                              <span className="text-[10px] font-sans text-ink-muted block">Total Settlement</span>
                              <span className="text-sm font-semibold text-ink-primary">
                                ${q.totalSettlementUsd.toLocaleString()}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={isExpired || isAccepted}
                              onClick={() => handleAcceptRfqQuote(q)}
                              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                isAccepted
                                  ? 'bg-emerald-500 text-black cursor-default'
                                  : isExpired
                                  ? 'bg-surface-subtle text-ink-muted cursor-not-allowed'
                                  : 'bg-accent hover:opacity-90 text-black'
                              }`}
                            >
                              {isAccepted ? 'Accepted' : isExpired ? 'Expired' : 'Accept & Lock'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {acceptedRfqReceipt && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-xs font-mono tabular-nums text-emerald-300 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold block text-ink-primary">Block Execution Cleared</span>
                    <span className="text-[11px] text-ink-muted">
                      Counterparty: {acceptedRfqReceipt.provider} · Notional: $
                      {acceptedRfqReceipt.totalSettlementUsd.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[10px] bg-emerald-500/20 px-2 py-1 rounded font-semibold uppercase whitespace-nowrap shrink-0">
                    SETTLED ON-CHAIN
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: ALGO SLICER (TWAP / VWAP) */}
        {activeTab === 'ALGO_SLICER' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="pb-2 border-b border-line-subtle mb-3">
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    Configure Parent Order Slicer
                  </h3>
                </div>

                <div className="grid grid-cols-4 gap-1 bg-surface-primary p-1 rounded-lg mb-3 border border-line-subtle text-[11px] font-semibold">
                  {(['TWAP', 'VWAP', 'POV', 'ICEBERG'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSlicerStrategy(m)}
                      className={`py-1.5 rounded transition-colors whitespace-nowrap shrink-0 ${
                        slicerStrategy === m
                          ? 'bg-accent text-black'
                          : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1 bg-surface-primary p-1 rounded-lg mb-3 border border-line-subtle">
                  <button
                    type="button"
                    onClick={() => setSlicerSide('BUY')}
                    className={`py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      slicerSide === 'BUY' ? 'bg-emerald-500 text-black' : 'text-ink-muted'
                    }`}
                  >
                    Accumulate (Buy)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlicerSide('SELL')}
                    className={`py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                      slicerSide === 'SELL' ? 'bg-rose-500 text-black' : 'text-ink-muted'
                    }`}
                  >
                    Liquidate (Sell)
                  </button>
                </div>

                <div className="space-y-1 mb-3">
                  <label className="text-[10px] text-ink-muted uppercase font-semibold block">
                    Total Size ({selectedSymbol.replace('USDT', '')})
                  </label>
                  <input
                    type="number"
                    value={slicerAmount}
                    onChange={(e) => setSlicerAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-sm text-ink-primary font-mono tabular-nums focus:border-accent outline-none"
                  />
                </div>

                <div className="space-y-1 mb-3">
                  <label className="text-[10px] text-ink-muted uppercase font-semibold block">
                    Execution Horizon: <span className="font-mono tabular-nums">{slicerDuration}m</span>
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="120"
                    step="5"
                    value={slicerDuration}
                    onChange={(e) => setSlicerDuration(parseInt(e.target.value, 10))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono tabular-nums text-ink-muted">
                    <span>5m (Aggressive)</span>
                    <span>60m</span>
                    <span>120m (Passive)</span>
                  </div>
                </div>

                <div className="p-3 bg-surface-elevated rounded-lg border border-line-subtle text-[11px] text-ink-muted space-y-1">
                  {slicerStrategy === 'TWAP' && (
                    <p>
                      <strong className="text-ink-primary">TWAP:</strong> Slices parent order evenly across time with
                      ±12% randomized jitter to evade sandwich bots.
                    </p>
                  )}
                  {slicerStrategy === 'VWAP' && (
                    <p>
                      <strong className="text-ink-primary">VWAP:</strong> Weights child clips proportionally against
                      intraday volume curves to achieve benchmark parity.
                    </p>
                  )}
                  {slicerStrategy === 'POV' && (
                    <p>
                      <strong className="text-ink-primary">POV:</strong> Dynamically adjusts clip size to stay below 8%
                      of tape trade velocity.
                    </p>
                  )}
                  {slicerStrategy === 'ICEBERG' && (
                    <p>
                      <strong className="text-ink-primary">Iceberg:</strong> Displays only 1 clip at a time on lit books,
                      auto-replenishing upon fill.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleLaunchSlicer}
                className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-semibold text-xs uppercase tracking-wider rounded-lg transition-opacity whitespace-nowrap shrink-0"
              >
                Deploy Institutional Slicer
              </button>
            </div>

            <div className="lg:col-span-8 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-line-subtle mb-3">
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    Active Execution Slicers ({activeSlicerTasks.length})
                  </h3>
                  <span className="text-[10px] text-ink-muted font-mono tabular-nums">Engine Tick: 2000ms</span>
                </div>

                {activeSlicerTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-ink-muted">
                    <span className="text-xs font-semibold text-ink-primary mb-1">No Active Slicer Tasks</span>
                    <p className="text-[11px] max-w-xs">
                      Deploy a TWAP, VWAP, POV, or Iceberg slicer to begin automated multi-venue execution.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[460px] overflow-y-auto custom-scrollbar">
                    {activeSlicerTasks.map((task) => {
                      const pctFilled = Math.min(100, Math.round((task.filledAmount / task.targetAmount) * 100));
                      const isRunning = task.status === 'RUNNING';
                      const isDone = task.status === 'COMPLETED';

                      return (
                        <div
                          key={task.id}
                          className="p-3 bg-surface-elevated border border-line-subtle rounded-lg space-y-2 font-mono tabular-nums text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  task.side === 'BUY'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {task.side} {task.symbol}
                              </span>
                              <span className="bg-surface-card border border-line-subtle px-2 py-0.5 rounded text-[10px] text-accent font-semibold">
                                {task.strategy}
                              </span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  isRunning ? 'text-sky-400' : isDone ? 'text-emerald-400' : 'text-ink-muted'
                                }`}
                              >
                                {task.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isDone}
                                onClick={() => handlePauseSlicer(task.id)}
                                className="px-2 py-1 bg-surface-card border border-line-subtle hover:bg-surface-subtle rounded text-[10px] font-semibold text-ink-primary disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                {isRunning ? 'Pause' : 'Resume'}
                              </button>
                              <button
                                type="button"
                                disabled={isDone}
                                onClick={() => handleCancelSlicer(task.id)}
                                className="px-2 py-1 bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 rounded text-[10px] font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] text-ink-muted">
                              <span>
                                Filled: {task.filledAmount.toFixed(3)} / {task.targetAmount} ({pctFilled}%)
                              </span>
                              <span>
                                Clips: {task.completedClips} / {task.totalClips}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-surface-primary rounded overflow-hidden border border-line-subtle">
                              <div className="h-full bg-accent transition-all duration-300" style={{ width: `${pctFilled}%` }} />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] border-t border-line-subtle">
                            <div>
                              <span className="text-ink-muted font-sans block text-[9px]">Arrival Price</span>
                              <span className="text-ink-primary font-semibold">${task.arrivalPrice.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-ink-muted font-sans block text-[9px]">Realized VWAP</span>
                              <span className="text-ink-primary font-semibold">${task.realizedVwapPrice.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-ink-muted font-sans block text-[9px]">Slippage vs Arrival</span>
                              <span
                                className={`font-semibold ${
                                  task.slippageBps <= 0 ? 'text-emerald-400' : 'text-accent'
                                }`}
                              >
                                {task.slippageBps > 0 ? '+' : ''}
                                {task.slippageBps} bps
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ARBITRAGE RADAR */}
        {activeTab === 'ARBITRAGE_RADAR' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line-subtle">
              <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                Cross-Exchange Spatial Arbitrage Scanner ({arbitrageItems.length} Opportunities)
              </h3>
              <span className="text-[10px] text-ink-muted font-mono">
                Net Spread = Gross Spread - (Taker Fees + Gas Overhead)
              </span>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left font-mono tabular-nums text-xs">
                <thead>
                  <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase">
                    <th className="py-2 px-3">Asset</th>
                    <th className="py-2 px-3">Buy Venue</th>
                    <th className="py-2 px-3">Sell Venue</th>
                    <th className="py-2 px-3 text-right">Gross Spread</th>
                    <th className="py-2 px-3 text-right">Net Spread</th>
                    <th className="py-2 px-3 text-right">Available Size</th>
                    <th className="py-2 px-3 text-right">Est. Net Gain</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {arbitrageItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-ink-muted font-sans">
                        Scanning venues for basis inefficiencies...
                      </td>
                    </tr>
                  ) : (
                    arbitrageItems.map((item) => (
                      <tr key={item.id} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-ink-primary">
                          {item.symbol.replace('USDT', '')}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                              {VENUES[item.buyVenue].shortCode}
                            </span>
                            <span className="text-emerald-400 font-semibold">${item.buyPrice.toLocaleString()}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                              {VENUES[item.sellVenue].shortCode}
                            </span>
                            <span className="text-rose-400 font-semibold">${item.sellPrice.toLocaleString()}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-muted">{item.grossSpreadBps} bps</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-400">
                          +{item.netSpreadBps} bps
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-primary">
                          ${item.maxLiquidityUsd.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-accent">
                          +${item.estimatedProfitUsd.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleExecuteArbitrage(item)}
                            className="px-3 py-1 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 rounded text-xs font-semibold border border-emerald-500/30 transition-colors whitespace-nowrap shrink-0"
                          >
                            Execute Route
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: VISUAL SMART ORDER ROUTER (SOR) */}
        {activeTab === 'SOR_ROUTER' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line-subtle">
              <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                Smart Order Routing (SOR) Dynamic Decomposition Matrix
              </h3>
              <span className="text-[10px] font-mono text-emerald-400">Optimal Convex Optimization</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-surface-elevated border border-line-subtle rounded-lg p-4 space-y-3 text-xs font-mono tabular-nums">
                <span className="text-[10px] font-sans text-ink-muted uppercase font-semibold block">
                  Parent Order Benchmark vs Single-Venue Fill
                </span>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Benchmark Single Venue</span>
                    <span className="text-ink-primary font-semibold">${(currentPrice * 1.0022).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Aggregated Effective Fill</span>
                    <span className="text-emerald-400 font-semibold">${visualSorData.effectivePrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Price Improvement Saved</span>
                    <span className="text-accent font-semibold">+${visualSorData.priceImprovementUsd.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Total Exchange Fees</span>
                    <span className="text-ink-primary">${visualSorData.totalFeeUsd}</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visualSorData.routes.map((r) => {
                  const venueInfo = VENUES[r.venue];
                  return (
                    <div
                      key={r.venue}
                      className="p-3 bg-surface-elevated border border-line-subtle rounded-lg font-mono tabular-nums text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-card border border-line-subtle text-ink-secondary">
                            {venueInfo.shortCode}
                          </span>
                          <span className="font-semibold font-sans text-ink-primary">{venueInfo.name}</span>
                        </div>
                        <span className="text-accent font-semibold">{r.allocationPercent}%</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] text-ink-muted">
                        <div>
                          Size:{' '}
                          <strong className="text-ink-primary">
                            {r.amount} {selectedSymbol.replace('USDT', '')}
                          </strong>
                        </div>
                        <div>
                          Price: <strong className="text-ink-primary">${r.estimatedPrice.toLocaleString()}</strong>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-surface-primary rounded overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${r.allocationPercent}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
