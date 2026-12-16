import React, { useState, useEffect } from 'react';
import { 
  aiexExecutionService, 
  AiexExecutionService 
} from '@/services/trading/aiexExecutionService';
import { 
  AiExRuleConfig, 
  AiExOrderEvaluation, 
  AiExStats,
  ViewState 
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { institutionalWorkspaceService } from '@/services/system/institutionalWorkspaceService';

interface AiexExecutionStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateToView?: (view: ViewState) => void;
  onOpenOneTerminal?: () => void;
  onOpenBasketStudio?: () => void;
}

export const AiexExecutionStudio: React.FC<AiexExecutionStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateToView,
  onOpenOneTerminal,
  onOpenBasketStudio,
}) => {
  const [config, setConfig] = useState<AiExRuleConfig>(() => aiexExecutionService.getConfig());
  const [orders, setOrders] = useState<AiExOrderEvaluation[]>(() => aiexExecutionService.getOrders());
  const [stats, setStats] = useState<AiExStats>(() => aiexExecutionService.getStats());
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(orders[0]?.id || null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'EXECUTED' | 'EXCEPTIONS'>('ALL');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    const unsub = aiexExecutionService.subscribe(() => {
      setConfig(aiexExecutionService.getConfig());
      setOrders(aiexExecutionService.getOrders());
      setStats(aiexExecutionService.getStats());
    });
    return unsub;
  }, []);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];

  const handleRuleChange = (key: keyof AiExRuleConfig, val: any) => {
    aiexExecutionService.updateConfig({ [key]: val });
  };

  const handleToggleKillSwitch = () => {
    const engaged = aiexExecutionService.toggleKillSwitch();
    setNotification(engaged ? 'KILL-SWITCH ENGAGED: ALL ORDERS ROUTING TO EMSX' : 'KILL-SWITCH DISENGAGED: AUTOMATION RESUMED');
    setTimeout(() => setNotification(null), 4000);
  };

  const handleToggleEngine = () => {
    const active = aiexExecutionService.toggleEngineActive();
    setNotification(active ? 'AiEX ENGINE ONLINE' : 'AiEX ENGINE PAUSED');
    setTimeout(() => setNotification(null), 4000);
  };

  const handleSimulate = () => {
    const newOrd = aiexExecutionService.simulateIncomingOrder();
    setSelectedOrderId(newOrd.id);
    setNotification(`Simulated Order Evaluated: ${newOrd.symbol} (${newOrd.verdict})`);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleExport = (format: 'CSV' | 'JSON' | 'FIX') => {
    const data = aiexExecutionService.exportOrders(format);
    const blob = new Blob([data], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus_aiex_orders_${Date.now()}.${format.toLowerCase()}`;
    a.click();
    setIsExportMenuOpen(false);
    setNotification(`Exported ${format} Execution Log`);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleOverrideException = (orderId: string) => {
    aiexExecutionService.promoteExceptionToEmsx(orderId);
    setNotification('Exception approved and executed via EMSX Blotter');
    setTimeout(() => setNotification(null), 3000);
  };

  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'EXECUTED') return o.verdict === 'AUTO_EXECUTED';
    if (activeTab === 'EXCEPTIONS') return o.verdict === 'ROUTED_TO_EMSX';
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Top Header / Controls Bar */}
      <div className="border-b border-line-subtle bg-surface-elevated/60 px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {!embedded ? (
          <div>
            <h1 className="font-display text-sm font-semibold text-ink-primary">
              AiEX No-Touch Execution Engine
            </h1>
            <p className="text-[11px] text-ink-muted">
              Automated Intelligent Execution · Adaptive Rule-Based No-Touch Routing
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span>
              <span className="font-sans text-ink-muted mr-1.5">Engine</span>
              <strong className={config.isKillSwitchEngaged ? 'text-rose-400' : config.isEngineActive ? 'text-emerald-400' : 'text-amber-400'}>
                {config.isKillSwitchEngaged ? 'KILL-SWITCH' : config.isEngineActive ? 'ACTIVE' : 'PAUSED'}
              </strong>
            </span>
            <span className="hidden md:inline">
              <span className="font-sans text-ink-muted mr-1.5">Auto-Executed</span>
              <strong className="text-ink-primary">{stats.ordersAutoExecuted}</strong>
            </span>
            <span className="hidden md:inline">
              <span className="font-sans text-ink-muted mr-1.5">Hit Rate</span>
              <strong className="text-emerald-400">{stats.hitRatePercent}%</strong>
            </span>
            <span className="hidden xl:inline">
              <span className="font-sans text-ink-muted mr-1.5">Avg Savings</span>
              <strong className="text-accent">+{stats.totalSavingsBps} bps</strong>
            </span>
          </div>
        )}

        {/* Controls & Export */}
        <div className="flex items-center flex-wrap gap-2">
          {!embedded && (
            <div className="hidden lg:flex items-center gap-3 text-[11px] font-mono tabular-nums border-r border-line-subtle pr-3">
              <div>
                <span className="text-ink-muted">Status:</span>{' '}
                <strong className={config.isKillSwitchEngaged ? 'text-rose-400' : config.isEngineActive ? 'text-emerald-400' : 'text-amber-400'}>
                  {config.isKillSwitchEngaged ? 'KILL-SWITCH' : config.isEngineActive ? 'ACTIVE' : 'PAUSED'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">Hit Rate:</span>{' '}
                <strong className="text-emerald-400">{stats.hitRatePercent}%</strong>
              </div>
              <div>
                <span className="text-ink-muted">Savings:</span>{' '}
                <strong className="text-accent">+{stats.totalSavingsBps} bps</strong>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSimulate}
            className="px-2.5 py-1.5 rounded-lg bg-accent-soft hover:brightness-110 border border-accent/40 text-accent text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap"
            title="Simulate incoming institutional ticket"
          >
            <i className="fa-solid fa-play text-[10px]"></i>
            <span>Simulate RFQ</span>
          </button>

          <button
            type="button"
            onClick={handleToggleEngine}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
              config.isEngineActive
                ? 'bg-surface-card text-ink-secondary border-line hover:text-ink-primary'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            }`}
          >
            <i className={`fa-solid ${config.isEngineActive ? 'fa-pause' : 'fa-play'} text-[10px]`}></i>
            <span>{config.isEngineActive ? 'Pause' : 'Resume'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleKillSwitch}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 border whitespace-nowrap ${
              config.isKillSwitchEngaged
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40'
            }`}
            title="Engage/disengage emergency kill-switch"
          >
            <i className="fa-solid fa-radiation text-[11px]"></i>
            <span>{config.isKillSwitchEngaged ? 'Disengage Kill' : 'Kill-Switch'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="px-2.5 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <i className="fa-solid fa-download text-[10px] text-accent"></i>
              <span>Export</span>
              <i className="fa-solid fa-chevron-down text-[9px] text-ink-muted"></i>
            </button>

            {isExportMenuOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-44 bg-surface-elevated border border-line rounded-lg shadow-2xl p-1 z-50 font-mono text-xs"
                onClick={() => setIsExportMenuOpen(false)}
              >
                <div className="px-2 py-1 text-[10px] font-sans text-ink-muted font-semibold uppercase border-b border-line-subtle">
                  Export Audit Trail
                </div>
                <button
                  type="button"
                  onClick={() => handleExport('CSV')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-subtle text-ink-primary text-left transition"
                >
                  <span>Excel / CSV</span>
                  <span className="text-[10px] text-accent">.csv</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('JSON')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-subtle text-ink-primary text-left transition"
                >
                  <span>JSON Payload</span>
                  <span className="text-[10px] text-sky-400">.json</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('FIX')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-surface-subtle text-ink-primary text-left transition"
                >
                  <span>FIX 4.4 Drop-Copy</span>
                  <span className="text-[10px] text-emerald-400">.fix</span>
                </button>
              </div>
            )}
          </div>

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
      </div>

      {/* Status Notification */}
      {notification && (
        <div className="bg-accent text-black px-3 py-1.5 text-xs font-mono font-semibold text-center shrink-0 flex items-center justify-center gap-2">
          <i className="fa-solid fa-bell text-xs"></i>
          <span>{notification}</span>
        </div>
      )}

      {/* 2. MAIN WORKSPACE: 3-COLUMN ADAPTIVE LAYOUT */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT COLUMN: SYSTEMATIC RULES CONFIGURATION MATRIX */}
        <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-elevated/40 flex flex-col shrink-0 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5">
          <div className="flex items-center justify-between border-b border-line-subtle pb-2">
            <span className="text-xs font-semibold text-accent uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-sliders text-xs"></i>
              Execution Rules Matrix
            </span>
            <span className="text-[10px] font-mono text-ink-muted">DETERMINISTIC</span>
          </div>

          {/* Rule 1: Notional Cap */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-ink-primary font-semibold">1. Max Notional Cap</span>
              <span className="text-accent font-semibold tabular-nums">
                ${(config.maxNotionalUsd / 1000000).toFixed(2)}M
              </span>
            </div>
            <input
              type="range"
              min={250000}
              max={10000000}
              step={250000}
              value={config.maxNotionalUsd}
              onChange={(e) => handleRuleChange('maxNotionalUsd', Number(e.target.value))}
              className="w-full accent-amber-400 bg-surface-subtle h-1.5 rounded cursor-pointer"
            />
            <p className="text-[10px] text-ink-muted">
              Orders exceeding cap fall back to manual EMSX block desk
            </p>
          </div>

          {/* Rule 2: Minimum Tier-1 Quotes */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-ink-primary font-semibold">2. Min Dealer Quotes</span>
              <span className="text-emerald-400 font-semibold tabular-nums">&ge; {config.minCompetitiveQuotes} Dealers</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={config.minCompetitiveQuotes}
              onChange={(e) => handleRuleChange('minCompetitiveQuotes', Number(e.target.value))}
              className="w-full accent-emerald-400 bg-surface-subtle h-1.5 rounded cursor-pointer"
            />
            <p className="text-[10px] text-ink-muted">
              Requires competitive multi-dealer auction response density
            </p>
          </div>

          {/* Rule 3: Spread-to-BVAL Mid Tolerance */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-ink-primary font-semibold">3. Max Spread to BVAL Mid</span>
              <span className="text-sky-400 font-semibold tabular-nums">&le; {config.maxSpreadToBvalBps.toFixed(2)} bps</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={5.0}
              step={0.25}
              value={config.maxSpreadToBvalBps}
              onChange={(e) => handleRuleChange('maxSpreadToBvalBps', Number(e.target.value))}
              className="w-full accent-sky-400 bg-surface-subtle h-1.5 rounded cursor-pointer"
            />
            <p className="text-[10px] text-ink-muted">
              Guarantees execution within tight tolerance of composite mid
            </p>
          </div>

          {/* Rule 4: Volatility Filter */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-ink-primary font-semibold">4. Realized Volatility Filter</span>
              <span className="text-purple-400 font-semibold tabular-nums">&le; {config.maxVolatilitySigma.toFixed(1)} &sigma;</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={4.0}
              step={0.5}
              value={config.maxVolatilitySigma}
              onChange={(e) => handleRuleChange('maxVolatilitySigma', Number(e.target.value))}
              className="w-full accent-purple-400 bg-surface-subtle h-1.5 rounded cursor-pointer"
            />
            <p className="text-[10px] text-ink-muted">
              Tripwire disengages during flash crashes or regime breaks
            </p>
          </div>

          {/* Rule 5: Arrival Drift Limit */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="text-ink-primary font-semibold">5. Arrival Price Drift Limit</span>
              <span className="text-rose-400 font-semibold tabular-nums">&le; {config.maxArrivalPriceDriftBps.toFixed(2)} bps</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5.0}
              step={0.25}
              value={config.maxArrivalPriceDriftBps}
              onChange={(e) => handleRuleChange('maxArrivalPriceDriftBps', Number(e.target.value))}
              className="w-full accent-rose-400 bg-surface-subtle h-1.5 rounded cursor-pointer"
            />
            <p className="text-[10px] text-ink-muted">
              Protects against adverse selection prior to order routing
            </p>
          </div>

          {/* Rule 6: Adaptive Routing Protocols */}
          <div className="space-y-2 pt-2 border-t border-line-subtle">
            <span className="text-[11px] font-sans font-semibold text-accent uppercase tracking-wider block">
              Adaptive Routing Protocols
            </span>
            <div className="space-y-1.5">
              <label className="flex items-center justify-between text-xs cursor-pointer bg-surface-card p-2.5 rounded-lg border border-line hover:border-line transition">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.protocolsEnabled.take}
                    onChange={(e) => handleRuleChange('protocolsEnabled', { ...config.protocolsEnabled, take: e.target.checked })}
                    className="accent-amber-400 rounded"
                  />
                  <div>
                    <span className="font-semibold text-emerald-400 font-mono">TAKE PROTOCOL</span>
                    <p className="text-[10px] text-ink-muted">Immediate sweep when spread &le; 0.60 bps</p>
                  </div>
                </div>
                <span className="text-[10px] text-emerald-400 font-mono">SWEEP</span>
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer bg-surface-card p-2.5 rounded-lg border border-line hover:border-line transition">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.protocolsEnabled.seek}
                    onChange={(e) => handleRuleChange('protocolsEnabled', { ...config.protocolsEnabled, seek: e.target.checked })}
                    className="accent-amber-400 rounded"
                  />
                  <div>
                    <span className="font-semibold text-sky-400 font-mono">SEEK PROTOCOL</span>
                    <p className="text-[10px] text-ink-muted">Midpoint dark pool / bilateral crossing</p>
                  </div>
                </div>
                <span className="text-[10px] text-sky-400 font-mono">CROSS</span>
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer bg-surface-card p-2.5 rounded-lg border border-line hover:border-line transition">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.protocolsEnabled.provide}
                    onChange={(e) => handleRuleChange('protocolsEnabled', { ...config.protocolsEnabled, provide: e.target.checked })}
                    className="accent-amber-400 rounded"
                  />
                  <div>
                    <span className="font-semibold text-accent font-mono">PROVIDE PROTOCOL</span>
                    <p className="text-[10px] text-ink-muted">Passive liquidity maker rebate staging</p>
                  </div>
                </div>
                <span className="text-[10px] text-accent font-mono">MAKER</span>
              </label>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: REAL-TIME EVALUATED ORDERS FEED & LIVE AUDIT BLOTTER */}
        <div className="flex-1 flex flex-col min-w-0 bg-surface-primary border-b lg:border-b-0 lg:border-r border-line-subtle">
          <div className="px-3.5 py-2 border-b border-line-subtle bg-surface-elevated/60 flex items-center justify-between shrink-0 gap-2 overflow-x-auto">
            <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                className={`px-2.5 py-1 rounded-md transition text-xs font-medium whitespace-nowrap ${
                  activeTab === 'ALL'
                    ? 'bg-surface-card text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                All Tickets ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('EXECUTED')}
                className={`px-2.5 py-1 rounded-md transition text-xs font-medium whitespace-nowrap ${
                  activeTab === 'EXECUTED'
                    ? 'bg-surface-card text-emerald-400 font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Auto-Executed ({stats.ordersAutoExecuted})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('EXCEPTIONS')}
                className={`px-2.5 py-1 rounded-md transition text-xs font-medium whitespace-nowrap ${
                  activeTab === 'EXCEPTIONS'
                    ? 'bg-surface-card text-rose-400 font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Exceptions &rarr; EMSX ({stats.exceptionsRoutedToEmsx})
              </button>
            </div>

            <span className="text-[11px] font-mono text-ink-muted hidden sm:inline whitespace-nowrap">
              STREAM: <strong className="text-emerald-400">ACTIVE</strong>
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left font-mono tabular-nums text-[11px] border-collapse">
              <thead className="bg-surface-elevated text-ink-muted sticky top-0 z-10 border-b border-line-subtle">
                <tr className="font-sans text-[10px] uppercase tracking-wider">
                  <th className="py-2 px-2.5">ClOrdID</th>
                  <th className="py-2 px-2">Time</th>
                  <th className="py-2 px-2">Instrument</th>
                  <th className="py-2 px-2">Side</th>
                  <th className="py-2 px-2 text-right">Notional ($)</th>
                  <th className="py-2 px-2">Winning Dealer</th>
                  <th className="py-2 px-2 text-right">Spread</th>
                  <th className="py-2 px-2 text-center">Protocol</th>
                  <th className="py-2 px-2 text-center">Verdict</th>
                  <th className="py-2 px-2.5 text-right">Savings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filteredOrders.map((ord) => {
                  const isSelected = ord.id === selectedOrderId;
                  return (
                    <tr
                      key={ord.id}
                      onClick={() => setSelectedOrderId(ord.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-accent-soft text-ink-primary'
                          : 'hover:bg-surface-subtle/60 text-ink-secondary'
                      }`}
                    >
                      <td className="py-2 px-2.5 font-semibold text-accent">{ord.clOrdId}</td>
                      <td className="py-2 px-2 text-ink-muted">
                        {new Date(ord.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>
                      <td className="py-2 px-2 font-semibold text-ink-primary">{ord.symbol}</td>
                      <td className={`py-2 px-2 font-semibold ${ord.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {ord.side}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-ink-primary">
                        ${(ord.notionalUsd).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td className="py-2 px-2 truncate max-w-[120px]">{ord.winningDealer}</td>
                      <td className="py-2 px-2 text-right text-ink-secondary">{ord.spreadBps.toFixed(2)} bp</td>
                      <td className="py-2 px-2 text-center">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          ord.protocol === 'TAKE' ? 'bg-emerald-500/15 text-emerald-300' :
                          ord.protocol === 'SEEK' ? 'bg-sky-500/15 text-sky-300' :
                          'bg-accent-soft text-accent'
                        }`}>
                          {ord.protocol}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <span className={`text-[10px] font-semibold ${
                          ord.verdict === 'AUTO_EXECUTED'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}>
                          {ord.verdict === 'AUTO_EXECUTED' ? 'AUTO-FILL' : 'EMSX ROUTE'}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right font-semibold text-accent">
                        {ord.priceImprovementBps > 0 ? `+${ord.priceImprovementBps} bp` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT COLUMN: RULE AUDIT INSPECTOR & PROTOCOL ATTRIBUTION DRAWER */}
        <div className="w-full lg:w-96 bg-surface-elevated/40 flex flex-col shrink-0 overflow-y-auto custom-scrollbar p-3.5 space-y-3.5">
          <div className="flex items-center justify-between border-b border-line-subtle pb-2">
            <span className="text-xs font-semibold text-accent uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-list-check text-xs"></i>
              Deterministic Audit Matrix
            </span>
            {selectedOrder && (
              <span className="text-[11px] font-mono text-ink-secondary">
                {selectedOrder.clOrdId}
              </span>
            )}
          </div>

          {selectedOrder ? (
            <div className="space-y-3 font-mono">
              <div className={`p-3 rounded-lg border ${
                selectedOrder.verdict === 'AUTO_EXECUTED'
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-rose-500/10 border-rose-500/40'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-sans font-semibold text-ink-secondary">Execution Outcome</span>
                  <span className={`text-xs font-semibold ${
                    selectedOrder.verdict === 'AUTO_EXECUTED' ? 'text-emerald-400' : 'text-rose-400'
                  }`}>
                    {selectedOrder.verdict}
                  </span>
                </div>
                {selectedOrder.exceptionReason && (
                  <div className="text-[11px] text-rose-300 mt-1 font-sans flex items-center gap-1.5">
                    <i className="fa-solid fa-triangle-exclamation text-xs"></i>
                    <span>Reason: {selectedOrder.exceptionReason}</span>
                  </div>
                )}
                {selectedOrder.verdict === 'ROUTED_TO_EMSX' && (
                  <button
                    type="button"
                    onClick={() => handleOverrideException(selectedOrder.id)}
                    className="mt-2.5 w-full py-1.5 rounded-lg bg-accent hover:brightness-105 text-black text-xs font-sans font-semibold transition"
                  >
                    Approve &amp; Stow to EMSX Blotter
                  </button>
                )}
              </div>

              <div className="bg-surface-card p-3 rounded-lg border border-line space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-ink-muted">Security / Side:</span>
                  <strong className="text-ink-primary">{selectedOrder.symbol} ({selectedOrder.side})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-ink-muted">Quantity / Notional:</span>
                  <strong className="text-accent">
                    {selectedOrder.quantity} (${(selectedOrder.notionalUsd).toLocaleString()})
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-ink-muted">BVAL Composite Mid:</span>
                  <strong className="text-ink-primary">${selectedOrder.bvalCompositeMid.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-ink-muted">Winning Dealer:</span>
                  <strong className="text-emerald-400">{selectedOrder.winningDealer}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-ink-muted">Quotes Count:</span>
                  <strong className="text-ink-primary">{selectedOrder.dealerCount} Dealers Quoting</strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-sans uppercase font-semibold text-ink-muted tracking-wider">
                  Rule-by-Rule Verification
                </span>

                <div className="space-y-1 text-xs tabular-nums">
                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.notionalPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>1. Notional &le; ${(config.maxNotionalUsd/1000000).toFixed(2)}M</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.notionalPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.quoteCountPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>2. Quotes &ge; {config.minCompetitiveQuotes} Dealers ({selectedOrder.dealerCount})</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.quoteCountPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.bvalSpreadPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>3. Spread &le; {config.maxSpreadToBvalBps} bp ({selectedOrder.spreadBps} bp)</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.bvalSpreadPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.creditTierPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>4. Credit Tier ({selectedOrder.creditTier})</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.creditTierPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.volatilityPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>5. Volatility &le; {config.maxVolatilitySigma}&sigma; ({selectedOrder.volatilitySigma}&sigma;)</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.volatilityPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>

                  <div className={`flex items-center justify-between p-2 rounded-lg border ${
                    selectedOrder.ruleChecks.driftPass ? 'bg-surface-card border-emerald-500/30 text-ink-primary' : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}>
                    <span>6. Drift &le; {config.maxArrivalPriceDriftBps} bp ({selectedOrder.arrivalDriftBps} bp)</span>
                    <span className="font-semibold flex items-center gap-1">
                      {selectedOrder.ruleChecks.driftPass ? (
                        <><i className="fa-solid fa-check text-emerald-400"></i> PASS</>
                      ) : (
                        <><i className="fa-solid fa-xmark text-rose-400"></i> FAIL</>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-sans uppercase font-semibold text-ink-muted">
                  FIX Protocol 4.4 Audit Tags
                </span>
                <div className="p-2.5 rounded-lg bg-surface-primary border border-line text-[10px] text-emerald-400 font-mono break-all">
                  {selectedOrder.fixDropCopy}
                </div>
              </div>

              <div className="pt-2 border-t border-line-subtle flex gap-2 font-sans">
                <button
                  type="button"
                  onClick={() => onNavigateToView?.(ViewState.BLOOMBERG_EMSX)}
                  className="flex-1 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs transition flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <i className="fa-solid fa-table-list text-accent"></i>
                  <span>EMSX Blotter</span>
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenBasketStudio ? onOpenBasketStudio() : onNavigateToView?.(ViewState.PORTFOLIO_TRADING))}
                  className="flex-1 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs transition flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <i className="fa-solid fa-layer-group text-sky-400"></i>
                  <span>PTBB Baskets</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-ink-muted text-xs">
              Select an order ticket to inspect
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
