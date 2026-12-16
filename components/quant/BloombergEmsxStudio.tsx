import React, { useState, useEffect, useMemo } from 'react';
import { bloombergEmsxService } from '../../services/quant/bloombergEmsxService';
import { soundService } from '../../services/system/soundService';
import { exportService } from '../../services/system/exportService';
import {
  BloombergEmsxState,
  EmsxParentOrder,
  EmsxAlgoStrategy,
  EmsxOrderSide,
} from '../../types';

interface BloombergEmsxStudioProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  embeddedInOneTerminal?: boolean;
}

export const BloombergEmsxStudio: React.FC<BloombergEmsxStudioProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  embeddedInOneTerminal = false,
}) => {
  const [state, setState] = useState<BloombergEmsxState>(bloombergEmsxService.getState());
  const [activeTab, setActiveTab] = useState<'BLOTTER' | 'TRAJECTORY' | 'BROKERS' | 'STAGE_ORDER'>('BLOTTER');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'PAUSED'>('ALL');
  const [commandInput, setCommandInput] = useState<string>('EMSX <GO>');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  // New Order Form state
  const [newSymbol, setNewSymbol] = useState<string>('BTC/USDT');
  const [newSide, setNewSide] = useState<EmsxOrderSide>('BUY');
  const [newQty, setNewQty] = useState<number>(10.0);
  const [newLimit, setNewLimit] = useState<number>(67800.0);
  const [newArrival, setNewArrival] = useState<number>(67420.0);
  const [newStrategy, setNewStrategy] = useState<EmsxAlgoStrategy>('VWAP');
  const [newBroker, setNewBroker] = useState<string>('BROKER_GS');
  const [newUrgency, setNewUrgency] = useState<'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE'>('NEUTRAL');
  const [newSlicesCount, setNewSlicesCount] = useState<number>(6);

  useEffect(() => {
    const unsubscribe = bloombergEmsxService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const selectedOrder = useMemo(() => {
    return state.parentOrders.find(o => o.id === state.selectedParentOrderId) || state.parentOrders[0];
  }, [state.parentOrders, state.selectedParentOrderId]);

  const filteredOrders = useMemo(() => {
    return state.parentOrders.filter(ord => {
      if (sideFilter !== 'ALL' && ord.side !== sideFilter) return false;
      if (statusFilter === 'ACTIVE' && ord.status !== 'ACTIVE_SLICING') return false;
      if (statusFilter === 'COMPLETED' && ord.status !== 'COMPLETED') return false;
      if (statusFilter === 'PAUSED' && ord.status !== 'PAUSED') return false;
      return true;
    });
  }, [state.parentOrders, sideFilter, statusFilter]);

  const handleSelectOrder = (orderId: string) => {
    bloombergEmsxService.selectParentOrder(orderId);
  };

  const handlePause = (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    bloombergEmsxService.pauseSlicing(orderId);
  };

  const handleResume = (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    bloombergEmsxService.resumeSlicing(orderId);
  };

  const handleCancel = (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    bloombergEmsxService.cancelRemainingSlices(orderId);
  };

  const handleAggress = (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    bloombergEmsxService.aggressOrder(orderId);
  };

  const handleStepFill = (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    bloombergEmsxService.triggerNextSliceFill(orderId);
  };

  const handleStageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    bloombergEmsxService.stageParentOrder(
      newSymbol,
      newSide,
      Number(newQty),
      Number(newLimit),
      Number(newArrival),
      newStrategy,
      newBroker,
      newUrgency,
      Number(newSlicesCount)
    );
    setActiveTab('BLOTTER');
  };

  const handleExportCsv = () => {
    soundService.playClick();
    const headers = [
      'Order ID',
      'Symbol',
      'Side',
      'Status',
      'Total Qty',
      'Filled Qty',
      'Limit Price',
      'Arrival Price',
      'Avg Exec Price',
      'Slippage (bps)',
      'Strategy',
      'Broker',
      'Urgency',
      'Started At',
    ];
    const rows = state.parentOrders.map(o => [
      o.id,
      o.symbol,
      o.side,
      o.status,
      o.totalQty,
      o.filledQty,
      o.limitPrice,
      o.arrivalPrice,
      o.avgExecutedPrice,
      o.totalSlippageBps,
      o.strategy,
      o.brokerId,
      o.urgency,
      o.startedAt,
    ]);
    const success = exportService.exportToCsv(`EMSX_Orders_${Date.now()}`, headers, rows);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Blotter CSV Exported Successfully');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleExportJson = () => {
    soundService.playClick();
    const data = {
      exportTimestamp: new Date().toISOString(),
      source: 'Bloomberg EMSX Blotter',
      totalExecutedNotionalUsd: state.totalExecutedNotionalUsd,
      avgDeskSlippageBps: state.avgDeskSlippageBps,
      activeWorkingSlicesCount: state.activeWorkingSlicesCount,
      parentOrdersCount: state.parentOrders.length,
      parentOrders: state.parentOrders,
    };
    const success = exportService.exportToJson(`EMSX_Blotter_${Date.now()}`, data);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Blotter JSON Exported Successfully');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleCopyFixLogs = async () => {
    soundService.playClick();
    const records = state.parentOrders.map(o => ({
      id: o.id,
      symbol: o.symbol,
      side: o.side,
      qty: o.totalQty,
      price: o.limitPrice,
      broker: o.brokerId,
    }));
    const success = await exportService.copyFixLogToClipboard(records);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast(`FIX 4.4 Logs (${records.length} orders) Copied to Clipboard!`);
      setTimeout(() => setExportToast(null), 3500);
    }
    setIsExportMenuOpen(false);
  };

  return (
    <div className="flex flex-col h-full bg-[#090d14] text-slate-100 font-sans select-none overflow-y-auto custom-scrollbar relative">
      {/* Toast Alert */}
      {exportToast && (
        <div className="fixed top-14 right-6 z-50 bg-emerald-950/95 border border-emerald-500 text-emerald-200 px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 font-mono text-xs animate-fadeIn backdrop-blur-md">
          <i className="fa-solid fa-circle-check text-emerald-400 text-sm"></i>
          <span>{exportToast}</span>
        </div>
      )}

      {/* 1. Bloomberg Authentic Command & Function Bar */}
      <div className="bg-[#10141f] border-b border-[#1f2638] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 text-sm font-black font-mono shadow-inner">
            <span>BLP</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono font-black text-amber-400 tracking-wider">
                EMSX &lt;GO&gt;
              </span>
              <span className="text-xs text-slate-400 font-mono">|</span>
              <span className="text-xs text-white font-mono font-bold tracking-wide">
                EXECUTION MANAGEMENT SYSTEM BLOTTER
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 uppercase tracking-widest font-mono">
                PHASE 33
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2">
              <span>Multi-Broker Algorithmic Slicing</span>
              <span>•</span>
              <span className="text-emerald-400">FIX 4.4/5.0 DMA Connected</span>
              <span>•</span>
              <span className="text-cyan-400">TCA Arrival Benchmark</span>
            </div>
          </div>
        </div>

        {/* Bloomberg Sector Yellow Keys & Global Controls */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Yellow Sector Keys */}
          <div className="hidden lg:flex items-center gap-1 bg-[#0b0e16] p-1 rounded-lg border border-[#1d2435]">
            {['CRYPTO', 'EQUITY', 'CORP', 'GOVT', 'CURNCY', 'CMDTY'].map(sec => (
              <span
                key={sec}
                className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400/90 border border-amber-500/20"
              >
                &lt;{sec}&gt;
              </span>
            ))}
          </div>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                soundService.playClick();
                setIsExportMenuOpen(!isExportMenuOpen);
              }}
              className="px-2.5 py-1.5 text-xs font-mono font-bold bg-[#141c2b] text-cyan-300 hover:text-white border border-[#23334d] hover:border-cyan-500/60 rounded-lg transition flex items-center gap-1.5"
              title="Multi-format Institutional Blotter Export"
            >
              <i className="fa-solid fa-download text-xs text-cyan-400"></i>
              <span>EXPORT</span>
              <i className={`fa-solid fa-chevron-down text-[9px] transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`}></i>
            </button>

            {isExportMenuOpen && (
              <div 
                className="absolute right-0 top-full mt-1.5 w-56 bg-[#0f1422] border border-[#223049] rounded-xl shadow-2xl p-1.5 z-50 font-mono text-xs animate-fadeIn"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-2.5 py-1 text-[10px] text-slate-400 uppercase tracking-wider border-b border-[#1b263b] mb-1">
                  Institutional Export
                </div>

                <button
                  onClick={handleExportCsv}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-csv text-emerald-400"></i>
                    Export CSV
                  </span>
                  <span className="text-[10px] text-slate-500">.csv</span>
                </button>

                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-code text-sky-400"></i>
                    Export JSON
                  </span>
                  <span className="text-[10px] text-slate-500">.json</span>
                </button>

                <button
                  onClick={handleCopyFixLogs}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-clipboard text-amber-400"></i>
                    Copy FIX 4.4 Log
                  </span>
                  <span className="text-[10px] text-amber-500/80 font-bold">FIX</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setActiveTab('STAGE_ORDER');
              soundService.playClick();
            }}
            className="px-3 py-1.5 text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 rounded-lg transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-plus text-xs"></i>
            <span>STAGE ORDER</span>
          </button>

          {!embeddedInOneTerminal && onOpenOneTerminal && (
            <button
              onClick={onOpenOneTerminal}
              className="px-3 py-1.5 text-xs font-mono font-bold bg-[#171f2e] text-slate-300 hover:text-white border border-[#27344c] hover:border-slate-400 rounded-lg transition flex items-center gap-1.5"
            >
              <i className="fa-solid fa-terminal text-binance-yellow"></i>
              <span>ONE TERMINAL</span>
            </button>
          )}

          {onBackToTrade && (
            <button
              onClick={onBackToTrade}
              className="px-3 py-1.5 text-xs font-mono font-bold bg-[#171f2e] text-slate-300 hover:text-white border border-[#27344c] rounded-lg transition"
            >
              <i className="fa-solid fa-arrow-left mr-1"></i> {embeddedInOneTerminal ? 'DESK (F1)' : 'BACK'}
            </button>
          )}
        </div>
      </div>

      {/* 2. Institutional Telemetry Ribbon (6 Cards) */}
      <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>PARENT ORDERS</span>
            <i className="fa-solid fa-list-check text-amber-400"></i>
          </div>
          <div className="text-xl font-mono font-black text-amber-400">
            {state.parentOrders.length}{' '}
            <span className="text-xs font-bold text-slate-400">
              ({state.parentOrders.filter(o => o.status === 'ACTIVE_SLICING').length} Active)
            </span>
          </div>
          <div className="text-[10px] text-emerald-400 font-mono mt-1">Staged in Blotter</div>
        </div>

        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>EXECUTED NOTIONAL</span>
            <i className="fa-solid fa-coins text-binance-yellow"></i>
          </div>
          <div className="text-xl font-mono font-black text-binance-yellow">
            ${(state.totalExecutedNotionalUsd / 1000000).toFixed(1)}M
          </div>
          <div className="text-[10px] text-slate-400 font-mono mt-1">Multi-Broker Cumulative</div>
        </div>

        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>AVG DESK SLIPPAGE</span>
            <i className="fa-solid fa-chart-line text-cyan-400"></i>
          </div>
          <div className="text-xl font-mono font-black text-cyan-300">
            {state.avgDeskSlippageBps > 0 ? `+${state.avgDeskSlippageBps}` : state.avgDeskSlippageBps}{' '}
            <span className="text-xs text-cyan-400/80 font-bold">bps</span>
          </div>
          <div className="text-[10px] text-emerald-400 font-mono mt-1">vs Arrival Benchmark</div>
        </div>

        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>WORKING SLICES</span>
            <i className="fa-solid fa-layer-group text-indigo-400"></i>
          </div>
          <div className="text-xl font-mono font-black text-indigo-300">
            {state.activeWorkingSlicesCount}{' '}
            <span className="text-xs text-slate-400">Live Slices</span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono mt-1">Dynamic Slicing Active</div>
        </div>

        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>BROKER ROUTES</span>
            <i className="fa-solid fa-building-columns text-rose-400"></i>
          </div>
          <div className="text-xl font-mono font-black text-rose-300">
            {state.brokers.length}{' '}
            <span className="text-xs text-slate-400">Premier Desks</span>
          </div>
          <div className="text-[10px] text-emerald-400 font-mono mt-1">GS, MS, Citadel, Jane St</div>
        </div>

        <div className="bg-[#121622] p-3 rounded-xl border border-[#1e2536] shadow-sm">
          <div className="text-[10px] font-mono text-slate-400 mb-1 flex justify-between">
            <span>FIX GATEWAY</span>
            <i className="fa-solid fa-network-wired text-emerald-400"></i>
          </div>
          <div className="text-sm font-mono font-black text-emerald-400 truncate mt-1">
            ONLINE_LOCKED
          </div>
          <div className="text-[10px] text-slate-400 font-mono mt-1">Latency: 0.12 ms avg</div>
        </div>
      </div>

      {/* 3. Blotter Tabs Bar */}
      <div className="px-4">
        <div className="flex items-center gap-1 border-b border-[#1f2638]">
          {[
            { id: 'BLOTTER', label: 'EMSX Staged Order Blotter', icon: 'fa-table-list' },
            { id: 'TRAJECTORY', label: 'TCA Benchmark Trajectory & Curve', icon: 'fa-chart-area' },
            { id: 'BROKERS', label: 'Broker-Dealer Routing Matrix', icon: 'fa-building-columns' },
            { id: 'STAGE_ORDER', label: 'Stage New Parent Order', icon: 'fa-plus' },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  soundService.playClickSound?.();
                }}
                className={`px-4 py-2 text-xs font-mono font-bold border-b-2 transition flex items-center gap-2 ${
                  isActive
                    ? 'border-amber-400 text-amber-400 bg-amber-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <i className={`fa-solid ${tab.icon}`}></i>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Main Body */}
      <div className="p-4 flex-1 space-y-4">
        {/* TAB 1: BLOTTER VIEW */}
        {activeTab === 'BLOTTER' && (
          <div className="space-y-4">
            {/* Filters Bar */}
            <div className="bg-[#111622] p-2.5 rounded-xl border border-[#1f2638] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-bold uppercase">Side:</span>
                {(['ALL', 'BUY', 'SELL'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setSideFilter(s)}
                    className={`px-2.5 py-1 rounded border transition ${
                      sideFilter === s
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold'
                        : 'bg-[#161c2b] text-slate-400 border-[#222c3f]'
                    }`}
                  >
                    {s}
                  </button>
                ))}

                <span className="text-slate-400 font-bold uppercase ml-3">Status:</span>
                {(['ALL', 'ACTIVE', 'PAUSED', 'COMPLETED'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded border transition ${
                      statusFilter === st
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold'
                        : 'bg-[#161c2b] text-slate-400 border-[#222c3f]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-slate-400">
                Displaying <strong className="text-white">{filteredOrders.length}</strong> of{' '}
                <strong className="text-white">{state.parentOrders.length}</strong> Parent Orders
              </div>
            </div>

            {/* Parent Orders Table */}
            <div className="bg-[#111622] rounded-xl border border-[#1f2638] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="bg-[#151b29] text-[10px] text-slate-400 uppercase border-b border-[#1f2638]">
                      <th className="py-2.5 px-3">Order ID</th>
                      <th className="py-2.5 px-3">Symbol</th>
                      <th className="py-2.5 px-3">Side</th>
                      <th className="py-2.5 px-3">Total Qty</th>
                      <th className="py-2.5 px-3">Progress</th>
                      <th className="py-2.5 px-3">Limit Price</th>
                      <th className="py-2.5 px-3">Arrival Price</th>
                      <th className="py-2.5 px-3">Strategy</th>
                      <th className="py-2.5 px-3">Broker Route</th>
                      <th className="py-2.5 px-3">Slippage</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#182030]">
                    {filteredOrders.map(order => {
                      const isSelected = order.id === state.selectedParentOrderId;
                      const progressPct = Math.round((order.filledQty / order.totalQty) * 100);
                      const isBuy = order.side === 'BUY';
                      return (
                        <tr
                          key={order.id}
                          onClick={() => handleSelectOrder(order.id)}
                          className={`cursor-pointer transition ${
                            isSelected
                              ? 'bg-amber-500/15 border-l-4 border-l-amber-400'
                              : 'hover:bg-[#161d2d]'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-white">#{order.seqNum}</td>
                          <td className="py-2.5 px-3 font-bold text-white flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            <span>{order.symbol}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isBuy ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {order.side}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-200">
                            {order.totalQty.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 min-w-[120px]">
                            <div className="flex items-center justify-between text-[10px] mb-1">
                              <span className="text-slate-300">
                                {order.filledQty} / {order.totalQty}
                              </span>
                              <span className="font-bold text-amber-400">{progressPct}%</span>
                            </div>
                            <div className="w-full bg-[#090d14] rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full rounded-full transition-all duration-300"
                                style={{ width: `${progressPct}%` }}
                              ></div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">${order.limitPrice.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-slate-400">${order.arrivalPrice.toLocaleString()}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#1d2536] text-amber-300 border border-[#2a354c] font-bold">
                              {order.strategy}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="text-slate-300 font-bold">
                              {state.brokers.find(b => b.id === order.brokerId)?.code || order.brokerId}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            <span
                              className={
                                order.totalSlippageBps > 0 ? 'text-amber-400' : 'text-emerald-400'
                              }
                            >
                              {order.totalSlippageBps > 0 ? `+${order.totalSlippageBps}` : order.totalSlippageBps} bps
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                order.status === 'ACTIVE_SLICING'
                                  ? 'bg-emerald-500/20 text-emerald-400 animate-pulse'
                                  : order.status === 'PAUSED'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : order.status === 'COMPLETED'
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {order.status === 'ACTIVE_SLICING' && (
                                <>
                                  <button
                                    onClick={e => handleStepFill(order.id, e)}
                                    title="Step next slice (test fill)"
                                    className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[10px]"
                                  >
                                    <i className="fa-solid fa-forward-step"></i>
                                  </button>
                                  <button
                                    onClick={e => handleAggress(order.id, e)}
                                    title="Aggress participation"
                                    className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-[10px]"
                                  >
                                    <i className="fa-solid fa-bolt"></i>
                                  </button>
                                  <button
                                    onClick={e => handlePause(order.id, e)}
                                    title="Pause Slicing"
                                    className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-[10px]"
                                  >
                                    <i className="fa-solid fa-pause"></i>
                                  </button>
                                </>
                              )}

                              {order.status === 'PAUSED' && (
                                <button
                                  onClick={e => handleResume(order.id, e)}
                                  title="Resume Slicing"
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[10px]"
                                >
                                  <i className="fa-solid fa-play"></i>
                                </button>
                              )}

                              {(order.status === 'ACTIVE_SLICING' || order.status === 'PAUSED') && (
                                <button
                                  onClick={e => handleCancel(order.id, e)}
                                  title="Cancel Remaining Slices"
                                  className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-[10px]"
                                >
                                  <i className="fa-solid fa-xmark"></i>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Parent Order Inspector & Child Slices Table */}
            {selectedOrder && (
              <div className="bg-[#111622] p-4 rounded-xl border border-[#1f2638] space-y-3">
                <div className="flex flex-wrap items-center justify-between pb-2 border-b border-[#1f2638] gap-2">
                  <div className="flex items-center gap-2">
                    <i className="fa-solid fa-diagram-next text-amber-400"></i>
                    <span className="text-xs font-mono font-bold text-white uppercase">
                      Child Execution Slices for #{selectedOrder.seqNum} ({selectedOrder.symbol} -{' '}
                      {selectedOrder.side})
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold font-mono">
                      {selectedOrder.strategy} Strategy
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    Route: <strong className="text-white">{selectedOrder.brokerId}</strong> | Urgency:{' '}
                    <strong className="text-amber-400">{selectedOrder.urgency}</strong> | Participation:{' '}
                    <strong className="text-cyan-400">{selectedOrder.participationRatePct}%</strong>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead>
                      <tr className="bg-[#151b29] text-[10px] text-slate-400 uppercase">
                        <th className="py-2 px-3">Slice #</th>
                        <th className="py-2 px-3">Broker</th>
                        <th className="py-2 px-3">Target Qty</th>
                        <th className="py-2 px-3">Filled Qty</th>
                        <th className="py-2 px-3">Limit Price</th>
                        <th className="py-2 px-3">Avg Fill Price</th>
                        <th className="py-2 px-3">Slippage (bps)</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#182030]">
                      {selectedOrder.childSlices.map(slice => (
                        <tr key={slice.id} className="hover:bg-[#161d2d]">
                          <td className="py-2 px-3 text-slate-300">
                            Slice {slice.sliceIndex} of {slice.totalSlices}
                          </td>
                          <td className="py-2 px-3 font-bold text-amber-300">{slice.brokerId}</td>
                          <td className="py-2 px-3 text-slate-200">{slice.qty}</td>
                          <td className="py-2 px-3 font-bold text-white">{slice.filledQty}</td>
                          <td className="py-2 px-3 text-slate-400">${slice.limitPrice.toLocaleString()}</td>
                          <td className="py-2 px-3 text-emerald-400 font-bold">
                            {slice.avgFillPrice > 0 ? `$${slice.avgFillPrice.toLocaleString()}` : '—'}
                          </td>
                          <td className="py-2 px-3">
                            {slice.routeStatus === 'FILLED' ? (
                              <span className={slice.slippageBps > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                                {slice.slippageBps > 0 ? `+${slice.slippageBps}` : slice.slippageBps} bps
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                slice.routeStatus === 'FILLED'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : slice.routeStatus === 'WORKING'
                                  ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                                  : 'bg-slate-700 text-slate-400'
                              }`}
                            >
                              {slice.routeStatus}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-400 text-[11px]">{slice.dispatchedAt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TCA BENCHMARK TRAJECTORY & CURVE */}
        {activeTab === 'TRAJECTORY' && (
          <div className="space-y-4">
            <div className="bg-[#111622] p-5 rounded-xl border border-[#1f2638]">
              <div className="flex items-center justify-between pb-3 border-b border-[#1f2638] mb-4">
                <div>
                  <h2 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-chart-area text-amber-400"></i>
                    <span>TCA Benchmark Execution Trajectory: #{selectedOrder.seqNum} ({selectedOrder.symbol})</span>
                  </h2>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Almgren-Chriss optimal liquidation schedule vs real-time fill accumulation curve.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-400">
                  Arrival: <strong className="text-white">${selectedOrder.arrivalPrice.toLocaleString()}</strong> |
                  Realized: <strong className="text-cyan-400">${selectedOrder.avgExecutedPrice.toLocaleString()}</strong>
                </div>
              </div>

              {/* Trajectory Table & Simulation Points */}
              <div className="grid grid-cols-1 md:grid-cols-7 gap-2 text-center text-xs font-mono">
                {selectedOrder.trajectory.map((pt, idx) => (
                  <div key={idx} className="bg-[#161c2b] p-3 rounded-lg border border-[#222c3f]">
                    <div className="text-[10px] text-slate-400 mb-1">T + {pt.timeOffsetMin}m</div>
                    <div className="text-amber-400 font-bold text-sm mb-1">{pt.scheduledTargetPct}% Target</div>
                    <div className="text-emerald-400 font-black text-sm mb-1">{pt.actualFilledPct}% Actual</div>
                    <div className="text-[10px] text-slate-300 mt-1">${pt.actualAvgPrice.toFixed(1)}</div>
                  </div>
                ))}
              </div>

              {/* Visual Trajectory Progress Bars */}
              <div className="mt-5 space-y-3 p-4 bg-[#141a27] rounded-lg border border-[#20293d] text-xs font-mono">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Target Algorithmic Schedule Curve ({selectedOrder.strategy}):</span>
                    <span className="text-amber-400 font-bold">100% Target Over {selectedOrder.durationMinutes}m</span>
                  </div>
                  <div className="w-full bg-[#090d14] rounded-full h-2 overflow-hidden">
                    <div className="bg-amber-400 h-full rounded-full" style={{ width: '85%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Actual Real-Time Cumulative Fill:</span>
                    <span className="text-emerald-400 font-bold">
                      {Math.round((selectedOrder.filledQty / selectedOrder.totalQty) * 100)}% Completed
                    </span>
                  </div>
                  <div className="w-full bg-[#090d14] rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-400 h-full rounded-full"
                      style={{ width: `${Math.round((selectedOrder.filledQty / selectedOrder.totalQty) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BROKER-DEALER MATRIX */}
        {activeTab === 'BROKERS' && (
          <div className="space-y-4">
            <div className="bg-[#111622] p-5 rounded-xl border border-[#1f2638]">
              <div className="flex items-center justify-between pb-3 border-b border-[#1f2638] mb-4">
                <div>
                  <h2 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i className="fa-solid fa-building-columns text-rose-400"></i>
                    <span>Tier-1 Institutional Broker-Dealer Execution Network</span>
                  </h2>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Direct FIX 4.4 and 5.0SP2 electronic DMA routes with low-latency execution desks.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.brokers.map(broker => (
                  <div
                    key={broker.id}
                    className="bg-[#151b29] p-4 rounded-xl border border-[#222c40] space-y-2 text-xs font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-white">{broker.name}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                        {broker.status}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400">{broker.desk}</div>

                    <div className="bg-[#101420] p-2 rounded-lg border border-[#1b2234] space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-400">FIX Session:</span>
                        <span className="text-white font-bold">{broker.directFixSession}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Wire Latency:</span>
                        <span className="text-emerald-400 font-bold">{broker.avgLatencyMs} ms</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Execution Fee:</span>
                        <span className="text-cyan-400 font-bold">{broker.feeBps} bps</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {broker.supportedAlgos.map(alg => (
                        <span
                          key={alg}
                          className="px-1.5 py-0.5 rounded text-[9px] bg-[#1d2536] text-amber-300 border border-[#2a354c]"
                        >
                          {alg}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: STAGE NEW PARENT ORDER FORM */}
        {activeTab === 'STAGE_ORDER' && (
          <div className="max-w-2xl mx-auto">
            <form onSubmit={handleStageSubmit} className="bg-[#111622] p-6 rounded-2xl border border-[#1f2638] space-y-4">
              <div className="pb-3 border-b border-[#1f2638]">
                <h2 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-plus text-amber-400"></i>
                  <span>Stage Institutional Parent Order</span>
                </h2>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Break large institutional block into deterministic child slices dispatched via algorithmic routes.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <label className="text-slate-400 block mb-1">Symbol:</label>
                  <select
                    value={newSymbol}
                    onChange={e => setNewSymbol(e.target.value)}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  >
                    <option value="BTC/USDT">BTC/USDT</option>
                    <option value="ETH/USDT">ETH/USDT</option>
                    <option value="SOL/USDT">SOL/USDT</option>
                    <option value="BNB/USDT">BNB/USDT</option>
                    <option value="AVAX/USDT">AVAX/USDT</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Order Side:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewSide('BUY')}
                      className={`p-2 rounded-lg font-bold border transition ${
                        newSide === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                          : 'bg-[#182030] text-slate-400 border-[#26344d]'
                      }`}
                    >
                      BUY
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewSide('SELL')}
                      className={`p-2 rounded-lg font-bold border transition ${
                        newSide === 'SELL'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                          : 'bg-[#182030] text-slate-400 border-[#26344d]'
                      }`}
                    >
                      SELL
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Total Quantity:</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newQty}
                    onChange={e => setNewQty(Number(e.target.value))}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Limit Price Ceiling ($):</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newLimit}
                    onChange={e => setNewLimit(Number(e.target.value))}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Algorithmic Strategy:</label>
                  <select
                    value={newStrategy}
                    onChange={e => setNewStrategy(e.target.value as any)}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  >
                    <option value="VWAP">VWAP (Volume-Weighted)</option>
                    <option value="TWAP">TWAP (Time-Weighted)</option>
                    <option value="IMPLEMENTATION_SHORTFALL">Implementation Shortfall (IS)</option>
                    <option value="DARK_SEEK">Dark Seek (Liquidity Sniping)</option>
                    <option value="ICEBERG">Iceberg (Synthetic Reserve)</option>
                    <option value="PERCENT_OF_VOLUME">Percent of Volume (POV)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Broker-Dealer Destination:</label>
                  <select
                    value={newBroker}
                    onChange={e => setNewBroker(e.target.value)}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  >
                    {state.brokers.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Urgency:</label>
                  <select
                    value={newUrgency}
                    onChange={e => setNewUrgency(e.target.value as any)}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  >
                    <option value="PASSIVE">Passive (Low Impact, 8% POV)</option>
                    <option value="NEUTRAL">Neutral (Balanced, 15% POV)</option>
                    <option value="AGGRESSIVE">Aggressive (Fast Fill, 25% POV)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Child Slices Count:</label>
                  <input
                    type="number"
                    min="2"
                    max="16"
                    value={newSlicesCount}
                    onChange={e => setNewSlicesCount(Number(e.target.value))}
                    className="w-full bg-[#182030] text-white p-2 rounded-lg border border-[#26344d] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#1f2638] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('BLOTTER')}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#182030] text-slate-300 hover:text-white rounded-lg border border-[#26344d]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-mono font-bold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/50 rounded-lg flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-play"></i>
                  <span>STAGE &amp; DISPATCH SLICES</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
