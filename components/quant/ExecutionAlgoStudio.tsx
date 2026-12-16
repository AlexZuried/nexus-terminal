import React, { useState, useEffect, useMemo } from 'react';
import { smartOrderRoutingService } from '@/services/quant/smartOrderRoutingService';
import { soundService } from '@/services/system/soundService';
import { 
  ParentAlgoOrder, 
  VenueToxicityProfile, 
  ExecutionAlgoType, 
  UrgencyLevel, 
  RoutingVenue 
} from '@/types';

interface ExecutionAlgoStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const ExecutionAlgoStudio: React.FC<ExecutionAlgoStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [orders, setOrders] = useState<ParentAlgoOrder[]>(() => smartOrderRoutingService.getParentOrders());
  const [toxicityProfiles, setToxicityProfiles] = useState<VenueToxicityProfile[]>(() => smartOrderRoutingService.getToxicityProfiles());
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => orders[0]?.id || '');
  const [activeTab, setActiveTab] = useState<'SLICES' | 'TRAJECTORY' | 'TOXICITY'>('SLICES');

  // Form State for Launching New Algo
  const [algoType, setAlgoType] = useState<ExecutionAlgoType>('TWAP');
  const [symbol, setSymbol] = useState<string>('BTCUSDT');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [notionalUsd, setNotionalUsd] = useState<number>(100000);
  const [durationMinutes, setDurationMinutes] = useState<number>(15);
  const [urgency, setUrgency] = useState<UrgencyLevel>('NEUTRAL');
  const [participationRatePct, setParticipationRatePct] = useState<number>(15);
  const [maxSlippageBps, setMaxSlippageBps] = useState<number>(3.0);
  const [enableDarkPools, setEnableDarkPools] = useState<boolean>(true);
  const [antiGamingJitter, setAntiGamingJitter] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Approximate reference prices
  const symbolPrices: Record<string, number> = {
    BTCUSDT: 64250,
    ETHUSDT: 2645,
    SOLUSDT: 154.5,
    AVAXUSDT: 28.4,
    SUIUSDT: 3.42,
  };

  useEffect(() => {
    const unsub = smartOrderRoutingService.subscribe((updatedOrders, updatedProfiles) => {
      setOrders(updatedOrders);
      setToxicityProfiles(updatedProfiles);
    });
    return unsub;
  }, []);

  const selectedOrder = useMemo(() => {
    return orders.find(o => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  // Aggregate stats
  const aggregateStats = useMemo(() => {
    const active = orders.filter(o => o.status === 'ACTIVE');
    const totalFilledNotional = orders.reduce((sum, o) => sum + (o.filledQty * o.averageExecutionPrice), 0);
    const avgSlippage = orders.length > 0 
      ? orders.reduce((sum, o) => sum + o.slippageVsArrivalBps, 0) / orders.length 
      : 0;
    const totalFees = orders.reduce((sum, o) => sum + o.totalFeesUsd, 0);

    return {
      activeCount: active.length,
      totalFilledNotional,
      avgSlippage,
      totalFees,
    };
  }, [orders]);

  const handleLaunchOrder = () => {
    const currentPrice = symbolPrices[symbol] || 64250;
    const newOrder = smartOrderRoutingService.createAlgoOrder(
      {
        symbol,
        side,
        algoType,
        totalNotionalUsd: notionalUsd,
        durationMinutes,
        urgency,
        participationRatePct: algoType === 'POV' ? participationRatePct : undefined,
        maxSlippageBps,
        enableDarkPools,
        antiGamingJitter,
      },
      currentPrice
    );

    setSelectedOrderId(newOrder.id);
    setToastMessage(`Launched ${algoType} ${side} order for $${(notionalUsd / 1000).toFixed(0)}k on ${symbol}`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handlePauseOrder = (id: string) => {
    smartOrderRoutingService.pauseOrder(id);
    setToastMessage(`Paused Algo Order ${id}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleResumeOrder = (id: string) => {
    smartOrderRoutingService.resumeOrder(id);
    setToastMessage(`Resumed Algo Order ${id}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleAbortOrder = (id: string) => {
    smartOrderRoutingService.abortOrder(id);
    setToastMessage(`Aborted Algo Order ${id}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleEmergencyKill = () => {
    smartOrderRoutingService.emergencyKillAll();
    setToastMessage('EMERGENCY: Aborted all active algorithmic orders');
    setTimeout(() => setToastMessage(null), 4000);
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 flex items-center gap-2 px-3.5 py-2 bg-surface-elevated border border-accent/60 shadow-xl rounded-lg text-xs font-mono text-accent animate-fadeIn">
          <i className="fa-solid fa-bolt"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Standalone Masthead vs Embedded Sub-Toolbar */}
      {!embedded ? (
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-surface-elevated border-b border-line-subtle">
          <div className="min-w-0">
            <h1 className="font-display text-sm font-semibold text-ink-primary truncate">
              Smart Order Router &amp; Algo Suite
            </h1>
            <p className="text-[11px] text-ink-muted truncate">
              Multi-Venue Slicing · Venue Toxicity Radar · Implementation Shortfall Engine
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-3 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <span className="font-sans text-[11px] text-ink-muted">Active</span>
              <span className="font-semibold text-ink-primary">{aggregateStats.activeCount}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-sans text-[11px] text-ink-muted">Executed</span>
              <span className="font-semibold text-emerald-400">
                ${(aggregateStats.totalFilledNotional / 1000).toFixed(1)}k
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-sans text-[11px] text-ink-muted">Net Slippage</span>
              <span className={`font-semibold ${aggregateStats.avgSlippage <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {aggregateStats.avgSlippage > 0 ? '+' : ''}{aggregateStats.avgSlippage.toFixed(2)} bps
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-sans text-[11px] text-ink-muted">Rebate</span>
              <span className="font-semibold text-sky-400">
                ${Math.abs(aggregateStats.totalFees).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleEmergencyKill}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 transition-colors font-sans font-semibold text-xs whitespace-nowrap"
              title="Immediately abort all running parent orders and cancel child slices"
            >
              <i className="fa-solid fa-skull text-[11px]"></i>
              <span>Kill All Algos</span>
            </button>

            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary font-sans text-xs transition-colors whitespace-nowrap"
              >
                Cockpit
              </button>
            )}

            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary font-sans text-xs transition-colors whitespace-nowrap"
              >
                Markets
              </button>
            )}
          </div>
        </header>
      ) : (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-surface-elevated/40 border-b border-line-subtle text-xs">
          <div className="flex items-center gap-4 font-mono tabular-nums text-[11px]">
            <span>
              <span className="font-sans text-ink-muted mr-1.5">Active Algos</span>
              <strong className="text-ink-primary">{aggregateStats.activeCount}</strong>
            </span>
            <span>
              <span className="font-sans text-ink-muted mr-1.5">Sliced Executed</span>
              <strong className="text-emerald-400">${(aggregateStats.totalFilledNotional / 1000).toFixed(1)}k</strong>
            </span>
            <span>
              <span className="font-sans text-ink-muted mr-1.5">Net Slippage</span>
              <strong className={aggregateStats.avgSlippage <= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                {aggregateStats.avgSlippage > 0 ? '+' : ''}{aggregateStats.avgSlippage.toFixed(2)} bps
              </strong>
            </span>
            <span className="hidden sm:inline">
              <span className="font-sans text-ink-muted mr-1.5">Maker Rebate</span>
              <strong className="text-sky-400">${Math.abs(aggregateStats.totalFees).toFixed(2)}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={handleEmergencyKill}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 transition-colors font-semibold text-xs whitespace-nowrap"
          >
            <i className="fa-solid fa-skull text-[10px]"></i>
            <span>Kill All Algos</span>
          </button>
        </div>
      )}

      {/* Main Multi-Column Cockpit */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* COLUMN 1: ALGO LAUNCHER & CONFIGURATION */}
        <div className="lg:col-span-3 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-elevated/40 overflow-y-auto">
          <div className="px-3.5 py-2.5 border-b border-line-subtle bg-surface-elevated flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
              <i className="fa-solid fa-sliders text-accent"></i>
              <span>Launch Execution Algo</span>
            </span>
            <span className="text-[11px] font-mono text-ink-muted">SOR v4</span>
          </div>

          <div className="p-3.5 space-y-3.5 text-xs font-mono">
            {/* Algorithm Selector */}
            <div>
              <label className="text-[10px] font-sans uppercase tracking-wider text-ink-muted block mb-1.5">Execution Algorithm</label>
              <div className="grid grid-cols-3 gap-1">
                {(['TWAP', 'VWAP', 'POV', 'IMPLEMENTATION_SHORTFALL', 'SNIPER'] as ExecutionAlgoType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setAlgoType(type);
                    }}
                    className={`px-2 py-1.5 rounded-md text-[10px] font-semibold border transition-colors text-center ${
                      algoType === type
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface-card border-line text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {type === 'IMPLEMENTATION_SHORTFALL' ? 'IS (ALMGREN)' : type}
                  </button>
                ))}
              </div>
            </div>

            {/* Asset Pair Selector */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Asset Pair</label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full bg-surface-card border border-line rounded-lg text-ink-primary px-2 py-1.5 text-xs focus:outline-none focus:border-accent"
                >
                  <option value="BTCUSDT">BTC/USDT ($64.2k)</option>
                  <option value="ETHUSDT">ETH/USDT ($2.64k)</option>
                  <option value="SOLUSDT">SOL/USDT ($154.5)</option>
                  <option value="AVAXUSDT">AVAX/USDT ($28.4)</option>
                  <option value="SUIUSDT">SUI/USDT ($3.42)</option>
                </select>
              </div>

              {/* Side (BUY / SELL) */}
              <div>
                <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Execution Side</label>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setSide('BUY');
                    }}
                    className={`py-1.5 rounded-md font-semibold border text-center transition-colors ${
                      side === 'BUY'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                        : 'bg-surface-card border-line text-ink-muted'
                    }`}
                  >
                    BUY
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setSide('SELL');
                    }}
                    className={`py-1.5 rounded-md font-semibold border text-center transition-colors ${
                      side === 'SELL'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                        : 'bg-surface-card border-line text-ink-muted'
                    }`}
                  >
                    SELL
                  </button>
                </div>
              </div>
            </div>

            {/* Notional Capital Sizing */}
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-sans text-ink-muted uppercase">Notional Sizing</span>
                <span className="text-ink-primary font-semibold tabular-nums">${(notionalUsd / 1000).toLocaleString()}k USD</span>
              </div>
              <div className="grid grid-cols-4 gap-1 mb-1.5">
                {[25000, 50000, 100000, 500000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setNotionalUsd(amt)}
                    className={`py-1 rounded-md text-[10px] border tabular-nums ${
                      notionalUsd === amt
                        ? 'bg-surface-subtle border-accent text-ink-primary font-semibold'
                        : 'bg-surface-card border-line text-ink-muted'
                    }`}
                  >
                    ${amt >= 1000000 ? `${amt / 1000000}M` : `${amt / 1000}k`}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min="10000"
                max="1000000"
                step="10000"
                value={notionalUsd}
                onChange={(e) => setNotionalUsd(Number(e.target.value))}
                className="w-full accent-amber-400 h-1 bg-surface-subtle"
              />
            </div>

            {/* Duration / Horizon */}
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-sans text-ink-muted uppercase">Execution Horizon</span>
                <span className="text-ink-primary font-semibold tabular-nums">{durationMinutes} Minutes</span>
              </div>
              <div className="grid grid-cols-5 gap-1 mb-1.5">
                {[5, 15, 30, 60, 120].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`py-1 rounded-md text-[10px] border tabular-nums ${
                      durationMinutes === mins
                        ? 'bg-surface-subtle border-accent text-ink-primary font-semibold'
                        : 'bg-surface-card border-line text-ink-muted'
                    }`}
                  >
                    {mins < 60 ? `${mins}m` : `${mins / 60}h`}
                  </button>
                ))}
              </div>
            </div>

            {/* Urgency Tuning */}
            <div>
              <label className="text-[10px] font-sans text-ink-muted uppercase block mb-1">Participation Urgency</label>
              <div className="grid grid-cols-4 gap-1">
                {(['PASSIVE', 'NEUTRAL', 'AGGRESSIVE', 'HYPER'] as UrgencyLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setUrgency(lvl)}
                    className={`py-1 rounded-md text-[9px] font-semibold border text-center ${
                      urgency === lvl
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface-card border-line text-ink-muted'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* POV Participation Rate Slider */}
            {algoType === 'POV' && (
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="font-sans text-ink-muted uppercase">POV Tape Participation</span>
                  <span className="text-accent font-semibold tabular-nums">{participationRatePct}% of Volume</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="40"
                  step="1"
                  value={participationRatePct}
                  onChange={(e) => setParticipationRatePct(Number(e.target.value))}
                  className="w-full accent-amber-400 h-1 bg-surface-subtle"
                />
              </div>
            )}

            {/* Max Slippage Guard */}
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-sans text-ink-muted uppercase">Max Slippage Guard</span>
                <span className="text-accent font-semibold tabular-nums">{maxSlippageBps} bps</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="15.0"
                step="0.5"
                value={maxSlippageBps}
                onChange={(e) => setMaxSlippageBps(Number(e.target.value))}
                className="w-full accent-amber-400 h-1 bg-surface-subtle"
              />
            </div>

            {/* Smart Routing Flags */}
            <div className="pt-2 border-t border-line-subtle space-y-2 font-sans">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-ink-secondary">Dark Pool Liquidity Seeking</span>
                <input
                  type="checkbox"
                  checked={enableDarkPools}
                  onChange={(e) => setEnableDarkPools(e.target.checked)}
                  className="accent-amber-400"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-ink-secondary">Anti-Gaming Duration Jitter</span>
                <input
                  type="checkbox"
                  checked={antiGamingJitter}
                  onChange={(e) => setAntiGamingJitter(e.target.checked)}
                  className="accent-amber-400"
                />
              </label>
            </div>

            {/* Launch Button */}
            <button
              type="button"
              onClick={handleLaunchOrder}
              className={`w-full py-2.5 mt-2 rounded-lg font-sans font-semibold tracking-wide transition-all text-xs flex items-center justify-center gap-2 ${
                side === 'BUY'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              <i className="fa-solid fa-play"></i>
              <span>Commit &amp; Launch {algoType}</span>
            </button>
          </div>
        </div>

        {/* COLUMN 2: ACTIVE PARENT ORDERS & REAL-TIME SLICING WATERFALL */}
        <div className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-hidden">
          <div className="px-3.5 py-2 bg-surface-elevated border-b border-line-subtle flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-primary flex items-center gap-2">
              <i className="fa-solid fa-list-check text-sky-400"></i>
              <span>Active Parent Algo Orders ({orders.length})</span>
            </span>

            <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
              <button
                type="button"
                onClick={() => setActiveTab('SLICES')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                  activeTab === 'SLICES'
                    ? 'bg-surface-card text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Child Slices ({selectedOrder?.slices.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('TRAJECTORY')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                  activeTab === 'TRAJECTORY'
                    ? 'bg-surface-card text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Execution Trajectory
              </button>
            </div>
          </div>

          {/* Orders Scrollable Strip */}
          <div className="shrink-0 flex gap-2 p-2.5 bg-surface-elevated/30 border-b border-line-subtle overflow-x-auto">
            {orders.map((order) => {
              const fillPct = Math.min(100, (order.filledQty / order.totalQty) * 100);
              const isSelected = order.id === selectedOrderId;

              return (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`shrink-0 w-64 p-2.5 rounded-lg border cursor-pointer font-mono text-xs transition-colors ${
                    isSelected
                      ? 'bg-surface-card border-accent'
                      : 'bg-surface-elevated/70 border-line hover:border-line'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          order.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {order.algoType}
                      </span>
                      <span className="font-semibold text-ink-primary">{order.symbol}</span>
                    </div>

                    <span
                      className={`text-[10px] font-semibold ${
                        order.status === 'ACTIVE'
                          ? 'text-emerald-400'
                          : order.status === 'PAUSED'
                          ? 'text-amber-400'
                          : order.status === 'COMPLETED'
                          ? 'text-sky-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-surface-subtle rounded-sm overflow-hidden mb-1.5">
                    <div
                      className={`h-full transition-all duration-300 ${
                        order.side === 'BUY' ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                    <span>
                      {order.filledQty.toFixed(2)} / {order.totalQty.toFixed(2)} ({fillPct.toFixed(0)}%)
                    </span>
                    <span className={order.slippageVsArrivalBps <= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                      {order.slippageVsArrivalBps > 0 ? '+' : ''}{order.slippageVsArrivalBps.toFixed(1)} bps
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Order Control HUD */}
          {selectedOrder && (
            <div className="px-4 py-2.5 bg-surface-elevated/60 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 font-mono tabular-nums text-xs">
              <div className="flex items-center flex-wrap gap-5">
                <div>
                  <span className="text-[10px] font-sans text-ink-muted block uppercase">Arrival Price</span>
                  <span className="font-semibold text-ink-primary">${selectedOrder.arrivalPrice.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-ink-muted block uppercase">Avg Exec Price</span>
                  <span className="font-semibold text-sky-400">${selectedOrder.averageExecutionPrice.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-ink-muted block uppercase">Benchmark</span>
                  <span className="font-semibold text-ink-secondary">${selectedOrder.benchmarkPrice.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-ink-muted block uppercase">Elapsed Time</span>
                  <span className="text-ink-primary">
                    {Math.floor(selectedOrder.elapsedSeconds / 60)}m {selectedOrder.elapsedSeconds % 60}s / {selectedOrder.durationMinutes}m
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 font-sans">
                {selectedOrder.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handlePauseOrder(selectedOrder.id)}
                    className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs"
                  >
                    <i className="fa-solid fa-pause mr-1"></i> Pause
                  </button>
                )}

                {selectedOrder.status === 'PAUSED' && (
                  <button
                    type="button"
                    onClick={() => handleResumeOrder(selectedOrder.id)}
                    className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs"
                  >
                    <i className="fa-solid fa-play mr-1"></i> Resume
                  </button>
                )}

                {(selectedOrder.status === 'ACTIVE' || selectedOrder.status === 'PAUSED') && (
                  <button
                    type="button"
                    onClick={() => handleAbortOrder(selectedOrder.id)}
                    className="px-2.5 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs"
                  >
                    <i className="fa-solid fa-stop mr-1"></i> Abort
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tab Content: Slices Waterfall or Trajectory */}
          <div className="flex-1 overflow-y-auto p-3 font-mono">
            {activeTab === 'SLICES' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase bg-surface-elevated">
                      <th className="py-2 px-2.5">#</th>
                      <th className="py-2 px-2.5">Venue</th>
                      <th className="py-2 px-2.5">Type</th>
                      <th className="py-2 px-2.5 text-right">Slice Qty</th>
                      <th className="py-2 px-2.5 text-right">Executed Price</th>
                      <th className="py-2 px-2.5 text-right">Slippage</th>
                      <th className="py-2 px-2.5 text-right">Fee / Rebate</th>
                      <th className="py-2 px-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {selectedOrder && selectedOrder.slices.length > 0 ? (
                      selectedOrder.slices.map((slice) => (
                        <tr
                          key={slice.id}
                          className="hover:bg-surface-subtle/60 transition-colors text-[11px]"
                        >
                          <td className="py-2 px-2.5 text-ink-muted">#{slice.sliceNumber}</td>
                          <td className="py-2 px-2.5 font-semibold text-ink-primary">{slice.venue}</td>
                          <td className="py-2 px-2.5 text-[10px] font-sans text-ink-muted">
                            {slice.orderType === 'MAKER_POST_ONLY' ? 'POST-ONLY (MAKER)' : 'SWEEP (TAKER)'}
                          </td>
                          <td className="py-2 px-2.5 text-right font-semibold text-ink-primary">{slice.qty.toFixed(4)}</td>
                          <td className="py-2 px-2.5 text-right text-ink-secondary">
                            {slice.executedPrice > 0 ? `$${slice.executedPrice.toFixed(2)}` : 'Routing...'}
                          </td>
                          <td
                            className={`py-2 px-2.5 text-right font-semibold ${
                              slice.slippageBps <= 0 ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {slice.status === 'FILLED' ? `${slice.slippageBps > 0 ? '+' : ''}${slice.slippageBps} bps` : '—'}
                          </td>
                          <td className="py-2 px-2.5 text-right text-sky-400">
                            {slice.status === 'FILLED'
                              ? slice.feeRebateUsd < 0
                                ? `+$${Math.abs(slice.feeRebateUsd).toFixed(2)} reb`
                                : `-$${slice.feeRebateUsd.toFixed(2)} fee`
                              : '—'}
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            <span
                              className={`text-[10px] font-semibold ${
                                slice.status === 'FILLED'
                                  ? 'text-emerald-400'
                                  : slice.status === 'IN_FLIGHT'
                                  ? 'text-amber-400'
                                  : 'text-ink-muted'
                              }`}
                            >
                              {slice.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-8 text-center font-sans text-ink-muted">
                          No child slices routed yet for this order.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              /* Trajectory Chart SVG */
              <div className="p-3 bg-surface-card border border-line rounded-xl flex flex-col items-center justify-center">
                <div className="w-full flex flex-wrap justify-between gap-2 text-xs text-ink-secondary mb-2 font-sans">
                  <span>Almgren-Chriss Optimal Execution vs Realized Trajectory</span>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <span className="w-2 h-0.5 bg-emerald-400 inline-block"></span> Realized Fill
                    </span>
                    <span className="flex items-center gap-1 text-sky-400">
                      <span className="w-2 h-0.5 bg-sky-400 inline-block"></span> Benchmark
                    </span>
                    <span className="flex items-center gap-1 text-ink-muted">
                      <span className="w-2 h-0.5 bg-ink-muted inline-block"></span> Arrival Price
                    </span>
                  </div>
                </div>

                <svg viewBox="0 0 600 200" className="w-full h-48 bg-surface-primary border border-line-subtle rounded-lg">
                  <line x1="40" y1="40" x2="580" y2="40" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />
                  <line x1="40" y1="100" x2="580" y2="100" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />
                  <line x1="40" y1="160" x2="580" y2="160" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />
                  <line x1="40" y1="100" x2="580" y2="100" stroke="#6B7280" strokeWidth="1.5" strokeDasharray="4,4" />
                  <path
                    d="M 40 100 Q 180 92, 320 95 T 580 98"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeDasharray="2,2"
                  />
                  <path
                    d="M 40 100 L 120 96 L 240 92 L 360 94 L 460 91 L 520 89"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="2.5"
                  />
                  <circle cx="120" cy="96" r="3.5" fill="#34D399" />
                  <circle cx="240" cy="92" r="3.5" fill="#34D399" />
                  <circle cx="360" cy="94" r="3.5" fill="#34D399" />
                  <circle cx="460" cy="91" r="3.5" fill="#34D399" />
                  <circle cx="520" cy="89" r="4.5" fill="var(--accent-color, #fcd535)" />

                  <text x="45" y="35" fill="#949eae" fontSize="10" fontFamily="monospace">+5 bps</text>
                  <text x="45" y="95" fill="#949eae" fontSize="10" fontFamily="monospace">Arrival Ref</text>
                  <text x="45" y="155" fill="#949eae" fontSize="10" fontFamily="monospace">-5 bps</text>
                </svg>

                <div className="w-full flex justify-between text-[10px] text-ink-muted mt-2">
                  <span>Start (T=0)</span>
                  <span>Execution Horizon (T={selectedOrder?.durationMinutes || 15}m)</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 3: MULTI-VENUE TOXICITY & ADVERSE SELECTION */}
        <div className="lg:col-span-3 flex flex-col bg-surface-elevated/40 overflow-y-auto">
          <div className="px-3.5 py-2.5 border-b border-line-subtle bg-surface-elevated flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-primary flex items-center gap-1.5">
              <i className="fa-solid fa-shield-virus text-rose-400"></i>
              <span>Venue Toxicity Matrix</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-mono">LIVE NBBO</span>
          </div>

          <div className="p-3 space-y-3 font-mono text-xs">
            <p className="text-[11px] font-sans text-ink-muted leading-relaxed">
              Profiles toxic order flow and adverse selection. The router allocates higher sizing to deep, low-toxicity pools while throttling toxic venues.
            </p>

            {toxicityProfiles.map((venue) => {
              const isLowTox = venue.toxicityScore < 15;
              const isMedTox = venue.toxicityScore >= 15 && venue.toxicityScore < 25;

              return (
                <div
                  key={venue.venue}
                  className="p-2.5 rounded-lg bg-surface-card border border-line hover:border-line transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink-primary">{venue.name}</span>
                      <span className="text-[10px] text-ink-muted tabular-nums">{venue.avgLatencyMs}ms</span>
                    </div>

                    <span
                      className={`text-[10px] font-semibold tabular-nums ${
                        isLowTox
                          ? 'text-emerald-400'
                          : isMedTox
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      TOX {venue.toxicityScore}
                    </span>
                  </div>

                  {/* Toxicity Progress Meter */}
                  <div className="w-full h-1 bg-surface-subtle rounded-sm mb-2">
                    <div
                      className={`h-full ${
                        isLowTox ? 'bg-emerald-400' : isMedTox ? 'bg-amber-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, venue.toxicityScore * 2)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[10px] text-ink-muted pt-1 border-t border-line-subtle tabular-nums">
                    <div>
                      <span className="block text-[9px] font-sans text-ink-muted uppercase">Adv Sel 100ms</span>
                      <span className="text-ink-primary font-semibold">{venue.adverseSelection100msBps} bps</span>
                    </div>
                    <div>
                      <span className="block text-[9px] font-sans text-ink-muted uppercase">Fill Rate</span>
                      <span className="text-emerald-400 font-semibold">{venue.fillRatePct}%</span>
                    </div>
                    <div>
                      <span className="block text-[9px] font-sans text-ink-muted uppercase">Maker Rebate</span>
                      <span className="text-sky-400 font-semibold">{venue.makerFeeBps} bps</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Smart Order Router Execution Rules */}
            <div className="p-2.5 rounded-lg bg-surface-card border border-line text-[11px] font-sans text-ink-muted space-y-1">
              <span className="font-semibold text-ink-primary block uppercase text-[10px] mb-1">
                <i className="fa-solid fa-microchip mr-1 text-sky-400"></i>
                SOR Routing Protocol
              </span>
              <p>· Minimizes Total Cost = Slippage + Adverse Selection − Maker Rebate (bps).</p>
              <p>· Decomposes parent orders dynamically from real-time L2 top-of-book depth.</p>
              <p>· Randomizes interval jitter (±15%) to neutralize predatory latency detection.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
