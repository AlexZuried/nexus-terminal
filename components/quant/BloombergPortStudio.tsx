import React, { useState, useEffect, useMemo } from 'react';
import { bloombergPortService } from '../../services/quant/bloombergPortService';
import { soundService } from '../../services/system/soundService';
import { exportService } from '../../services/system/exportService';
import {
  BloombergPortState,
  PortHolding,
  PortBenchmarkId,
  BrinsonAttributionSector,
  FactorExposureItem,
  PortStressScenarioResult,
  RebalanceRecommendation,
} from '../../types';

interface BloombergPortStudioProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  onNavigateEmsx?: () => void;
  embeddedInOneTerminal?: boolean;
}

export const BloombergPortStudio: React.FC<BloombergPortStudioProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  onNavigateEmsx,
  embeddedInOneTerminal = false,
}) => {
  const [state, setState] = useState<BloombergPortState>(bloombergPortService.getState());
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ATTRIBUTION' | 'FACTORS' | 'VAR_RISK' | 'STRESS_TEST' | 'OPTIMIZER'>('OVERVIEW');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [commandInput, setCommandInput] = useState<string>('PORT <GO>');
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = bloombergPortService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const selectedHolding = useMemo(() => {
    return state.holdings.find(h => h.id === state.selectedHoldingId) || state.holdings[0];
  }, [state.holdings, state.selectedHoldingId]);

  const filteredHoldings = useMemo(() => {
    if (sectorFilter === 'ALL') return state.holdings;
    return state.holdings.filter(h => h.sector === sectorFilter);
  }, [state.holdings, sectorFilter]);

  const uniqueSectors = useMemo(() => {
    return Array.from(new Set(state.holdings.map(h => h.sector)));
  }, [state.holdings]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCmd = commandInput.trim().toUpperCase().replace(/\s*<GO>$/i, '');
    soundService.playClick();

    if (cleanCmd === 'PORT' || cleanCmd === 'HOLDINGS' || cleanCmd === 'DES') {
      setActiveTab('OVERVIEW');
      bloombergPortService.setActiveTab('OVERVIEW');
      setCommandFeedback('PORT: Active Holdings Blotter');
    } else if (cleanCmd === 'BRINSON' || cleanCmd === 'ATTRIBUTION' || cleanCmd === 'ATTR') {
      setActiveTab('ATTRIBUTION');
      bloombergPortService.setActiveTab('ATTRIBUTION');
      setCommandFeedback('BRINSON: Performance Attribution Active');
    } else if (cleanCmd === 'FACTORS' || cleanCmd === 'BARRA' || cleanCmd === 'STYLE' || cleanCmd === 'MACRO') {
      setActiveTab('FACTORS');
      bloombergPortService.setActiveTab('FACTORS');
      setCommandFeedback('FACTORS: Multi-Factor Risk Decomposition');
    } else if (cleanCmd === 'VAR' || cleanCmd === 'RISK' || cleanCmd === 'CVAR') {
      setActiveTab('VAR_RISK');
      bloombergPortService.setActiveTab('VAR_RISK');
      setCommandFeedback('VAR: Value-at-Risk Engine');
    } else if (cleanCmd === 'STRESS' || cleanCmd === 'CRISIS' || cleanCmd === 'SCENARIO') {
      setActiveTab('STRESS_TEST');
      bloombergPortService.setActiveTab('STRESS_TEST');
      setCommandFeedback('STRESS: Historical Crisis Simulation');
    } else if (cleanCmd === 'OPTIMIZE' || cleanCmd === 'REBALANCE' || cleanCmd === 'MVO') {
      setActiveTab('OPTIMIZER');
      bloombergPortService.setActiveTab('OPTIMIZER');
      setCommandFeedback('OPTIMIZER: Portfolio Rebalancing Engine');
    } else if (cleanCmd === 'EMSX' && onNavigateEmsx) {
      onNavigateEmsx();
    } else if (cleanCmd === 'ONE' && onOpenOneTerminal) {
      onOpenOneTerminal();
    } else {
      setCommandFeedback(`Executed: ${cleanCmd}`);
    }

    setTimeout(() => setCommandFeedback(null), 3000);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleExportCsv = () => {
    soundService.playClick();
    const headers = [
      'Holding ID',
      'Symbol',
      'Asset Name',
      'Sector',
      'Asset Class',
      'Weight (%)',
      'Benchmark Weight (%)',
      'Active Weight (%)',
      'Quantity',
      'Current Price ($)',
      'Market Value ($)',
      'Daily Return (%)',
      'Unrealized PnL ($)',
      'Beta',
      'Annualized Vol (%)',
    ];
    const rows = state.holdings.map(h => [
      h.id,
      h.symbol,
      h.name,
      h.sector,
      h.assetClass,
      (h.portfolioWeight * 100).toFixed(2),
      (h.benchmarkWeight * 100).toFixed(2),
      (h.activeWeight * 100).toFixed(2),
      h.quantity,
      h.currentPrice,
      h.marketValueUsd,
      h.dailyReturnPct.toFixed(2),
      h.unrealizedPnlUsd,
      h.beta.toFixed(2),
      h.volatilityAnnualizedPct.toFixed(2),
    ]);
    const success = exportService.exportToCsv(`PORT_Holdings_${Date.now()}`, headers, rows);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Portfolio Holdings CSV Exported');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleExportJson = () => {
    soundService.playClick();
    const data = {
      exportTimestamp: new Date().toISOString(),
      source: 'Bloomberg PORT Portfolio Analytics',
      activeBenchmark: state.activeBenchmark,
      totalPortfolioValueUsd: state.riskMetrics.totalPortfolioValueUsd,
      riskMetrics: state.riskMetrics,
      holdingsCount: state.holdings.length,
      holdings: state.holdings,
      sectorAttributions: state.sectorAttributions,
      factorExposures: state.factorExposures,
      stressScenarios: state.stressScenarios,
    };
    const success = exportService.exportToJson(`PORT_Portfolio_Risk_${Date.now()}`, data);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Portfolio Risk JSON Exported');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleCopySummary = async () => {
    soundService.playClick();
    const summaryLines = [
      `=== BLOOMBERG PORT RISK SUMMARY ===`,
      `NAV: $${state.riskMetrics.totalPortfolioValueUsd.toLocaleString()}`,
      `Benchmark: ${state.activeBenchmark}`,
      `Tracking Error: ${state.riskMetrics.trackingErrorAnnualizedPct.toFixed(2)}%`,
      `Information Ratio: ${state.riskMetrics.informationRatio.toFixed(2)}`,
      `Parametric VaR (99%): $${state.riskMetrics.oneDayParametricVaR99Usd.toLocaleString()}`,
      `Holdings: ${state.holdings.length} securities across ${uniqueSectors.length} sectors`,
    ].join('\n');
    const success = await exportService.copyText(summaryLines);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Portfolio Risk Summary Copied to Clipboard!');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#0d1017] text-slate-200 font-sans pb-16 relative">
      {/* Toast Alert */}
      {exportToast && (
        <div className="fixed top-14 right-6 z-50 bg-emerald-950/95 border border-emerald-500 text-emerald-200 px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 font-mono text-xs animate-fadeIn backdrop-blur-md">
          <i className="fa-solid fa-circle-check text-emerald-400 text-sm"></i>
          <span>{exportToast}</span>
        </div>
      )}

      {/* Top Bloomberg Header & Command Bar */}
      <div className="bg-[#121622] border-b border-[#232a3d] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono font-black text-xs border border-amber-500/30">
              PORT &lt;GO&gt;
            </span>
            <span className="text-sm font-mono font-bold text-white tracking-wide">
              Bloomberg Portfolio &amp; Risk Analytics
            </span>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
              PHASE 34
            </span>
          </div>

          {commandFeedback && (
            <span className="text-xs font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded animate-pulse">
              {commandFeedback}
            </span>
          )}
        </div>

        {/* Bloomberg Fast CLI Bar */}
        <form onSubmit={handleCommandSubmit} className="flex items-center gap-1.5">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400 font-mono text-xs font-bold">
              &gt;
            </span>
            <input
              type="text"
              value={commandInput}
              onChange={e => setCommandInput(e.target.value)}
              placeholder="e.g. PORT <GO>, VAR, BRINSON"
              className="bg-[#0b0e14] border border-[#2b354c] rounded px-3 pl-6 py-1 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-400 w-44 md:w-56"
            />
          </div>
          <button
            type="submit"
            className="bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded text-xs font-mono font-black transition flex items-center gap-1 shadow"
          >
            <span>&lt;GO&gt;</span>
          </button>
        </form>

        {/* Global Action Links */}
        <div className="flex items-center gap-2">
          {/* Institutional Export Menu */}
          <div className="relative">
            <button
              onClick={() => {
                soundService.playClick();
                setIsExportMenuOpen(!isExportMenuOpen);
              }}
              className="px-2.5 py-1 rounded text-xs font-mono bg-[#141d2c] hover:bg-[#1e2a3f] text-cyan-300 border border-[#233550] transition flex items-center gap-1.5"
              title="Multi-format Portfolio Data Export"
            >
              <i className="fa-solid fa-download text-cyan-400 text-[10px]"></i>
              <span>EXPORT</span>
              <i className={`fa-solid fa-chevron-down text-[8px] transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`}></i>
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
                    Export Holdings CSV
                  </span>
                  <span className="text-[10px] text-slate-500">.csv</span>
                </button>

                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-code text-sky-400"></i>
                    Export Risk JSON
                  </span>
                  <span className="text-[10px] text-slate-500">.json</span>
                </button>

                <button
                  onClick={handleCopySummary}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-copy text-amber-400"></i>
                    Copy Risk Summary
                  </span>
                  <span className="text-[10px] text-amber-500/80 font-bold">TXT</span>
                </button>
              </div>
            )}
          </div>

          {!embeddedInOneTerminal && onOpenOneTerminal && (
            <button
              onClick={onOpenOneTerminal}
              className="px-2.5 py-1 rounded text-xs font-mono bg-[#1a2133] hover:bg-[#252f47] text-slate-300 border border-[#2e3b59] transition flex items-center gap-1.5"
            >
              <i className="fa-solid fa-terminal text-amber-400 text-[10px]"></i>
              <span>ONE Terminal</span>
            </button>
          )}
          {onNavigateEmsx && (
            <button
              onClick={onNavigateEmsx}
              className="px-2.5 py-1 rounded text-xs font-mono bg-[#1a2133] hover:bg-[#252f47] text-slate-300 border border-[#2e3b59] transition flex items-center gap-1.5"
            >
              <i className="fa-solid fa-table-list text-indigo-400 text-[10px]"></i>
              <span>EMSX Blotter</span>
            </button>
          )}
          {onBackToTrade && (
            <button
              onClick={onBackToTrade}
              className="px-2.5 py-1 rounded text-xs font-mono bg-[#1a2133] hover:bg-[#252f47] text-slate-300 border border-[#2e3b59] transition flex items-center gap-1.5"
            >
              <i className="fa-solid fa-arrow-left text-slate-400 text-[10px]"></i>
              <span>{embeddedInOneTerminal ? 'DESK (F1)' : 'Spot Trade'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Subheader Toolbar: Benchmarks, Confidence, Horizon & Simulation */}
      <div className="bg-[#10141f] border-b border-[#1f2638] px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Benchmark Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 font-bold uppercase">Benchmark:</span>
            <div className="flex items-center bg-[#0b0e14] p-0.5 rounded border border-[#232c40]">
              {(['SPX', 'LEGATR', 'BGCI', 'BALANCED_60_40', 'CASH_HURDLE'] as PortBenchmarkId[]).map(b => (
                <button
                  key={b}
                  onClick={() => bloombergPortService.setBenchmark(b)}
                  className={`px-2 py-0.5 rounded font-mono text-[10px] transition ${
                    state.activeBenchmark === b
                      ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {b === 'SPX' && 'S&P 500'}
                  {b === 'LEGATR' && 'Global Agg'}
                  {b === 'BGCI' && 'BGCI Crypto'}
                  {b === 'BALANCED_60_40' && '60/40 Bal'}
                  {b === 'CASH_HURDLE' && 'SOFR Cash'}
                </button>
              ))}
            </div>
          </div>

          {/* Confidence Level */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 font-bold uppercase">Confidence:</span>
            <div className="flex items-center bg-[#0b0e14] p-0.5 rounded border border-[#232c40]">
              {[95, 99].map(c => (
                <button
                  key={c}
                  onClick={() => bloombergPortService.setConfidenceLevel(c as 95 | 99)}
                  className={`px-2 py-0.5 rounded font-mono text-[10px] transition ${
                    state.confidenceLevel === c
                      ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {c}%
                </button>
              ))}
            </div>
          </div>

          {/* Horizon */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 font-bold uppercase">Horizon:</span>
            <div className="flex items-center bg-[#0b0e14] p-0.5 rounded border border-[#232c40]">
              {[1, 10].map(h => (
                <button
                  key={h}
                  onClick={() => bloombergPortService.setRiskHorizonDays(h)}
                  className={`px-2 py-0.5 rounded font-mono text-[10px] transition ${
                    state.riskHorizonDays === h
                      ? 'bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {h}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Simulation Toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => bloombergPortService.toggleAutoSimulation()}
            className={`px-2.5 py-1 rounded font-mono text-[11px] flex items-center gap-1.5 transition border ${
              state.isAutoSimulating
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${state.isAutoSimulating ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
            <span>{state.isAutoSimulating ? 'Live Feed Streaming' : 'Live Feed Paused'}</span>
          </button>
        </div>
      </div>

      {/* KPI Ribbon: High-Level Portfolio Performance & Risk Decomposition */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Value */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>Portfolio Value</span>
            <i className="fa-solid fa-vault text-amber-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-white mt-1">
            {formatCurrency(state.riskMetrics.totalPortfolioValueUsd)}
          </div>
          <div className="text-[10px] font-mono text-emerald-400 mt-0.5 flex items-center gap-1">
            <i className="fa-solid fa-arrow-trend-up"></i>
            <span>+22.45% YTD</span>
          </div>
        </div>

        {/* Active Return vs Benchmark */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>Active Return (Alpha)</span>
            <i className="fa-solid fa-crosshairs text-emerald-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-emerald-400 mt-1">
            +{state.riskMetrics.activeReturnYtdPct}%
          </div>
          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
            vs Bmk +{state.riskMetrics.benchmarkReturnYtdPct}%
          </div>
        </div>

        {/* Tracking Error & Information Ratio */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>Tracking Error / IR</span>
            <i className="fa-solid fa-chart-line text-indigo-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-indigo-300 mt-1">
            {state.riskMetrics.trackingErrorAnnualizedPct}%
          </div>
          <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
            IR: {state.riskMetrics.informationRatio} • Sharpe: {state.riskMetrics.sharpeRatio}
          </div>
        </div>

        {/* Beta & Alpha */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>Beta / Jensen Alpha</span>
            <i className="fa-solid fa-scale-balanced text-cyan-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-cyan-300 mt-1">
            β {state.riskMetrics.betaToBenchmark}
          </div>
          <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
            α {state.riskMetrics.alphaAnnualizedPct}% • R² {state.riskMetrics.rSquared}
          </div>
        </div>

        {/* VaR (Value at Risk) */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>1D VaR ({state.confidenceLevel}%)</span>
            <i className="fa-solid fa-triangle-exclamation text-rose-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-rose-400 mt-1">
            {state.confidenceLevel === 95
              ? formatCurrency(state.riskMetrics.oneDayParametricVaR95Usd)
              : formatCurrency(state.riskMetrics.oneDayParametricVaR99Usd)}
          </div>
          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
            CVaR: {formatCurrency(state.riskMetrics.expectedShortfall99Usd)}
          </div>
        </div>

        {/* Risk Decomposition: Factor vs Specific */}
        <div className="bg-[#131824] border border-[#21293c] rounded-xl p-3 shadow">
          <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold flex items-center justify-between">
            <span>Factor vs Specific Risk</span>
            <i className="fa-solid fa-chart-pie text-purple-400 text-xs"></i>
          </div>
          <div className="text-lg font-black font-mono text-purple-300 mt-1">
            {state.riskMetrics.factorRiskPct}%
          </div>
          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
            Specific: {state.riskMetrics.specificRiskPct}%
          </div>
        </div>
      </div>

      {/* Main Interactive Studio Tabs */}
      <div className="px-4">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[#21293c] mb-4">
          {[
            { id: 'OVERVIEW', label: 'Holdings Blotter', icon: 'fa-table-cells', hotkey: 'PORT' },
            { id: 'ATTRIBUTION', label: 'Brinson Attribution', icon: 'fa-chart-pie', hotkey: 'BRINSON' },
            { id: 'FACTORS', label: 'Multi-Factor Model', icon: 'fa-dna', hotkey: 'FACTORS' },
            { id: 'VAR_RISK', label: 'VaR & Tail Risk', icon: 'fa-chart-area', hotkey: 'VAR' },
            { id: 'STRESS_TEST', label: 'Crisis Stress Matrix', icon: 'fa-skull-crossbones', hotkey: 'STRESS' },
            { id: 'OPTIMIZER', label: 'Portfolio Rebalancer', icon: 'fa-sliders', hotkey: 'OPTIMIZE' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                bloombergPortService.setActiveTab(tab.id as any);
              }}
              className={`px-3.5 py-2 font-mono text-xs flex items-center gap-2 border-b-2 transition ${
                activeTab === tab.id
                  ? 'border-amber-400 text-amber-300 font-bold bg-amber-500/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#151a26]'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-xs`}></i>
              <span>{tab.label}</span>
              <span className="text-[9px] px-1 py-0.2 rounded bg-black/40 text-slate-400">
                {tab.hotkey}
              </span>
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW / HOLDINGS BLOTTER */}
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-4">
            {/* Sector Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131824] p-3 rounded-xl border border-[#21293c]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-400">Filter Sector:</span>
                <button
                  onClick={() => setSectorFilter('ALL')}
                  className={`px-2.5 py-1 rounded text-xs font-mono transition ${
                    sectorFilter === 'ALL'
                      ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Sectors ({state.holdings.length})
                </button>
                {uniqueSectors.map(s => (
                  <button
                    key={s}
                    onClick={() => setSectorFilter(s)}
                    className={`px-2.5 py-1 rounded text-xs font-mono transition ${
                      sectorFilter === s
                        ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="text-xs font-mono text-slate-400">
                Holdings: <span className="text-white font-bold">{filteredHoldings.length}</span> • Benchmark: <span className="text-amber-400 font-bold">{state.activeBenchmark}</span>
              </div>
            </div>

            {/* Holdings Table */}
            <div className="bg-[#131824] border border-[#21293c] rounded-xl overflow-hidden shadow">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#181e2e] text-slate-400 border-b border-[#252f44]">
                      <th className="p-3">Security</th>
                      <th className="p-3">Sector</th>
                      <th className="p-3 text-right">Price</th>
                      <th className="p-3 text-right">Qty</th>
                      <th className="p-3 text-right">Market Value</th>
                      <th className="p-3 text-right">Port Wt</th>
                      <th className="p-3 text-right">Bmk Wt</th>
                      <th className="p-3 text-right">Active Wt</th>
                      <th className="p-3 text-right">Daily Ret</th>
                      <th className="p-3 text-right">Unrealized P&amp;L</th>
                      <th className="p-3 text-right">Beta</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2536]">
                    {filteredHoldings.map(h => {
                      const isSelected = h.id === state.selectedHoldingId;
                      return (
                        <tr
                          key={h.id}
                          onClick={() => bloombergPortService.selectHolding(h.id)}
                          className={`hover:bg-[#1b2233] transition cursor-pointer ${
                            isSelected ? 'bg-amber-500/10 border-l-2 border-amber-400' : ''
                          }`}
                        >
                          <td className="p-3">
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{h.symbol}</span>
                              <span className={`text-[9px] px-1 py-0.2 rounded font-mono ${
                                h.assetClass === 'CRYPTO'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : h.assetClass === 'EQUITY'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : h.assetClass === 'FIXED_INCOME'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : h.assetClass === 'COMMODITY'
                                  ? 'bg-yellow-500/20 text-yellow-300'
                                  : 'bg-slate-500/20 text-slate-300'
                              }`}>
                                {h.assetClass}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{h.name}</div>
                          </td>
                          <td className="p-3 text-slate-300">{h.sector}</td>
                          <td className="p-3 text-right text-slate-200">
                            ${h.currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right text-slate-300">{h.quantity.toLocaleString()}</td>
                          <td className="p-3 text-right font-bold text-white">{formatCurrency(h.marketValueUsd)}</td>
                          <td className="p-3 text-right text-slate-200 font-semibold">
                            {(h.portfolioWeight * 100).toFixed(1)}%
                          </td>
                          <td className="p-3 text-right text-slate-400">
                            {(h.benchmarkWeight * 100).toFixed(1)}%
                          </td>
                          <td className={`p-3 text-right font-bold ${
                            h.activeWeight >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                            {h.activeWeight >= 0 ? `+${(h.activeWeight * 100).toFixed(1)}%` : `${(h.activeWeight * 100).toFixed(1)}%`}
                          </td>
                          <td className={`p-3 text-right font-bold ${
                            h.dailyReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                            {h.dailyReturnPct >= 0 ? `+${h.dailyReturnPct}%` : `${h.dailyReturnPct}%`}
                          </td>
                          <td className={`p-3 text-right font-bold ${
                            h.unrealizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                            {formatCurrency(h.unrealizedPnlUsd)} ({h.unrealizedReturnPct >= 0 ? `+${h.unrealizedReturnPct}%` : `${h.unrealizedReturnPct}%`})
                          </td>
                          <td className="p-3 text-right text-slate-300">{h.beta.toFixed(2)}</td>
                          <td className="p-3 text-center">
                            {onNavigateSpot && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateSpot(h.symbol.replace('/USD', 'USDT'));
                                }}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] transition"
                              >
                                Trade
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Security Card */}
            {selectedHolding && (
              <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21293c] pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white font-mono">{selectedHolding.symbol}</span>
                    <span className="text-xs text-slate-400">{selectedHolding.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {selectedHolding.sector}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    Cost Basis: <span className="text-white">${selectedHolding.costBasis.toLocaleString()}</span> • Volatility: <span className="text-amber-400">{selectedHolding.volatilityAnnualizedPct}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                  <div className="bg-[#181e2e] p-2.5 rounded-lg border border-[#252f44]">
                    <div className="text-slate-400 text-[10px]">Position Size</div>
                    <div className="text-white font-bold text-sm mt-0.5">{selectedHolding.quantity.toLocaleString()} units</div>
                    <div className="text-slate-400 text-[10px] mt-0.5">{formatCurrency(selectedHolding.marketValueUsd)}</div>
                  </div>

                  <div className="bg-[#181e2e] p-2.5 rounded-lg border border-[#252f44]">
                    <div className="text-slate-400 text-[10px]">Weight Delta</div>
                    <div className={`font-bold text-sm mt-0.5 ${selectedHolding.activeWeight >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {(selectedHolding.activeWeight * 100).toFixed(1)}%
                    </div>
                    <div className="text-slate-400 text-[10px] mt-0.5">Port {(selectedHolding.portfolioWeight * 100).toFixed(1)}% vs Bmk {(selectedHolding.benchmarkWeight * 100).toFixed(1)}%</div>
                  </div>

                  <div className="bg-[#181e2e] p-2.5 rounded-lg border border-[#252f44]">
                    <div className="text-slate-400 text-[10px]">Unrealized Return</div>
                    <div className={`font-bold text-sm mt-0.5 ${selectedHolding.unrealizedReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {selectedHolding.unrealizedReturnPct >= 0 ? `+${selectedHolding.unrealizedReturnPct}%` : `${selectedHolding.unrealizedReturnPct}%`}
                    </div>
                    <div className="text-slate-400 text-[10px] mt-0.5">{formatCurrency(selectedHolding.unrealizedPnlUsd)}</div>
                  </div>

                  <div className="bg-[#181e2e] p-2.5 rounded-lg border border-[#252f44]">
                    <div className="text-slate-400 text-[10px]">Beta / Duration</div>
                    <div className="text-cyan-300 font-bold text-sm mt-0.5">
                      β {selectedHolding.beta.toFixed(2)} {selectedHolding.duration ? `• Dur: ${selectedHolding.duration}y` : ''}
                    </div>
                    <div className="text-slate-400 text-[10px] mt-0.5">Annualized Vol: {selectedHolding.volatilityAnnualizedPct}%</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BRINSON-FACHLER ATTRIBUTION */}
        {activeTab === 'ATTRIBUTION' && (
          <div className="space-y-4">
            <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21293c] pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
                    <i className="fa-solid fa-chart-pie text-amber-400"></i>
                    <span>Brinson-Fachler Multi-Sector Attribution Model</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Decomposes total active excess return (+{state.riskMetrics.activeReturnYtdPct}%) into Sector Allocation, Security Selection, and Interaction effects.
                  </p>
                </div>
                <div className="text-xs font-mono bg-[#181e2e] px-3 py-1.5 rounded-lg border border-[#252f44]">
                  Total Active Alpha: <span className="text-emerald-400 font-bold">+{state.riskMetrics.activeReturnYtdPct}%</span>
                </div>
              </div>

              {/* Attribution Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#181e2e] text-slate-400 border-b border-[#252f44]">
                      <th className="p-3">Sector</th>
                      <th className="p-3 text-right">Port Wt</th>
                      <th className="p-3 text-right">Bmk Wt</th>
                      <th className="p-3 text-right">Port Ret</th>
                      <th className="p-3 text-right">Bmk Ret</th>
                      <th className="p-3 text-right text-indigo-300">Allocation Effect</th>
                      <th className="p-3 text-right text-cyan-300">Selection Effect</th>
                      <th className="p-3 text-right text-purple-300">Interaction Effect</th>
                      <th className="p-3 text-right text-emerald-400 font-bold">Total Active Alpha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2536]">
                    {state.sectorAttributions.map(s => (
                      <tr key={s.sector} className="hover:bg-[#1b2233] transition">
                        <td className="p-3 font-bold text-white">{s.sector}</td>
                        <td className="p-3 text-right text-slate-300">{(s.portfolioWeight * 100).toFixed(1)}%</td>
                        <td className="p-3 text-right text-slate-400">{(s.benchmarkWeight * 100).toFixed(1)}%</td>
                        <td className={`p-3 text-right font-bold ${s.portfolioReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {s.portfolioReturnPct >= 0 ? `+${s.portfolioReturnPct}%` : `${s.portfolioReturnPct}%`}
                        </td>
                        <td className="p-3 text-right text-slate-400">+{s.benchmarkReturnPct}%</td>
                        <td className={`p-3 text-right font-bold ${s.allocationEffectPct >= 0 ? 'text-indigo-400' : 'text-rose-400'}`}>
                          {s.allocationEffectPct >= 0 ? `+${s.allocationEffectPct}%` : `${s.allocationEffectPct}%`}
                        </td>
                        <td className={`p-3 text-right font-bold ${s.selectionEffectPct >= 0 ? 'text-cyan-400' : 'text-rose-400'}`}>
                          {s.selectionEffectPct >= 0 ? `+${s.selectionEffectPct}%` : `${s.selectionEffectPct}%`}
                        </td>
                        <td className={`p-3 text-right font-bold ${s.interactionEffectPct >= 0 ? 'text-purple-400' : 'text-rose-400'}`}>
                          {s.interactionEffectPct >= 0 ? `+${s.interactionEffectPct}%` : `${s.interactionEffectPct}%`}
                        </td>
                        <td className={`p-3 text-right font-black ${s.totalActiveContributionPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {s.totalActiveContributionPct >= 0 ? `+${s.totalActiveContributionPct}%` : `${s.totalActiveContributionPct}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Visual Contribution Bars */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
                <div className="text-xs font-mono font-bold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-arrows-split-up-and-left"></i>
                  <span>Allocation Effect</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3">
                  Returns generated from overweighting/underweighting sectors relative to benchmark returns.
                </p>
                <div className="space-y-2 text-xs font-mono">
                  {state.sectorAttributions.map(s => (
                    <div key={s.sector} className="flex items-center justify-between">
                      <span className="text-slate-300 truncate max-w-[150px]">{s.sector}</span>
                      <span className={s.allocationEffectPct >= 0 ? 'text-indigo-300 font-bold' : 'text-rose-400'}>
                        {s.allocationEffectPct >= 0 ? `+${s.allocationEffectPct}%` : `${s.allocationEffectPct}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
                <div className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-bullseye"></i>
                  <span>Selection Effect</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3">
                  Returns generated by superior asset picking within each specific sector.
                </p>
                <div className="space-y-2 text-xs font-mono">
                  {state.sectorAttributions.map(s => (
                    <div key={s.sector} className="flex items-center justify-between">
                      <span className="text-slate-300 truncate max-w-[150px]">{s.sector}</span>
                      <span className={s.selectionEffectPct >= 0 ? 'text-cyan-300 font-bold' : 'text-rose-400'}>
                        {s.selectionEffectPct >= 0 ? `+${s.selectionEffectPct}%` : `${s.selectionEffectPct}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
                <div className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <i className="fa-solid fa-award"></i>
                  <span>Total Active Alpha</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3">
                  Net cumulative active performance attribution per asset category.
                </p>
                <div className="space-y-2 text-xs font-mono">
                  {state.sectorAttributions.map(s => (
                    <div key={s.sector} className="flex items-center justify-between">
                      <span className="text-slate-300 truncate max-w-[150px]">{s.sector}</span>
                      <span className={s.totalActiveContributionPct >= 0 ? 'text-emerald-400 font-black' : 'text-rose-400'}>
                        {s.totalActiveContributionPct >= 0 ? `+${s.totalActiveContributionPct}%` : `${s.totalActiveContributionPct}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MULTI-FACTOR MODEL (BARRA / BLOOMBERG) */}
        {activeTab === 'FACTORS' && (
          <div className="space-y-4">
            <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21293c] pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
                    <i className="fa-solid fa-dna text-amber-400"></i>
                    <span>Barra / Bloomberg Multi-Factor Risk Decomposition</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Factor exposures, active Z-scores, factor return beta, and proportion of portfolio variance explained.
                  </p>
                </div>
                <div className="text-xs font-mono bg-[#181e2e] px-3 py-1.5 rounded-lg border border-[#252f44]">
                  Factor Risk: <span className="text-purple-300 font-bold">{state.riskMetrics.factorRiskPct}%</span> • Specific Risk: <span className="text-slate-300 font-bold">{state.riskMetrics.specificRiskPct}%</span>
                </div>
              </div>

              {/* Factor Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#181e2e] text-slate-400 border-b border-[#252f44]">
                      <th className="p-3">Factor Name</th>
                      <th className="p-3">Category</th>
                      <th className="p-3 text-right">Portfolio Z-Score</th>
                      <th className="p-3 text-right">Bmk Z-Score</th>
                      <th className="p-3 text-right">Active Exposure</th>
                      <th className="p-3 text-right">Factor Return</th>
                      <th className="p-3 text-right text-emerald-400">Contribution (bps)</th>
                      <th className="p-3 text-right text-purple-300">% Risk Contrib</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2536]">
                    {state.factorExposures.map(f => (
                      <tr key={f.factor} className="hover:bg-[#1b2233] transition">
                        <td className="p-3 font-bold text-white">{f.factor}</td>
                        <td className="p-3">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                            f.category === 'STYLE'
                              ? 'bg-indigo-500/20 text-indigo-300'
                              : f.category === 'MACRO'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            {f.category}
                          </span>
                        </td>
                        <td className="p-3 text-right text-slate-200">{f.exposureZScore > 0 ? `+${f.exposureZScore}` : f.exposureZScore}</td>
                        <td className="p-3 text-right text-slate-400">{f.benchmarkExposureZScore > 0 ? `+${f.benchmarkExposureZScore}` : f.benchmarkExposureZScore}</td>
                        <td className={`p-3 text-right font-bold ${f.activeExposure >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {f.activeExposure >= 0 ? `+${f.activeExposure}` : f.activeExposure}
                        </td>
                        <td className={`p-3 text-right font-bold ${f.factorReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {f.factorReturnPct >= 0 ? `+${f.factorReturnPct}%` : `${f.factorReturnPct}%`}
                        </td>
                        <td className={`p-3 text-right font-bold ${f.factorContributionBps >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {f.factorContributionBps >= 0 ? `+${f.factorContributionBps} bps` : `${f.factorContributionBps} bps`}
                        </td>
                        <td className="p-3 text-right text-purple-300 font-bold">{f.riskContributionPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: VAR & TAIL RISK ENGINE */}
        {activeTab === 'VAR_RISK' && (
          <div className="space-y-4">
            <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21293c] pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
                    <i className="fa-solid fa-chart-area text-rose-400"></i>
                    <span>Value-at-Risk (VaR) &amp; Expected Shortfall (CVaR) Engine</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Comparative analytics across Parametric, Historical Simulation, and Monte Carlo models with Student's t heavy tails.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">Confidence:</span>
                  <span className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/20 px-2 py-0.5 rounded">
                    {state.confidenceLevel}% (Horizon: {state.riskHorizonDays}D)
                  </span>
                </div>
              </div>

              {/* Comparative VaR Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-[#181e2e] p-3 rounded-xl border border-[#252f44]">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Parametric VaR (Covariance)</div>
                  <div className="text-xl font-mono font-black text-rose-400 mt-1">
                    {state.confidenceLevel === 95
                      ? formatCurrency(state.riskMetrics.oneDayParametricVaR95Usd)
                      : formatCurrency(state.riskMetrics.oneDayParametricVaR99Usd)}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-1">
                    Gaussian normal distribution assumption
                  </div>
                </div>

                <div className="bg-[#181e2e] p-3 rounded-xl border border-[#252f44]">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Historical Simulation VaR</div>
                  <div className="text-xl font-mono font-black text-rose-400 mt-1">
                    {state.confidenceLevel === 95
                      ? formatCurrency(state.riskMetrics.oneDayHistoricalVaR95Usd)
                      : formatCurrency(state.riskMetrics.oneDayHistoricalVaR99Usd)}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-1">
                    500-day empirical lookback returns
                  </div>
                </div>

                <div className="bg-[#181e2e] p-3 rounded-xl border border-[#252f44]">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Monte Carlo VaR (10k Sim)</div>
                  <div className="text-xl font-mono font-black text-rose-400 mt-1">
                    {state.confidenceLevel === 95
                      ? formatCurrency(state.riskMetrics.oneDayMonteCarloVaR95Usd)
                      : formatCurrency(state.riskMetrics.oneDayMonteCarloVaR99Usd)}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-1">
                    Multivariate Student's t heavy tails
                  </div>
                </div>

                <div className="bg-[#181e2e] p-3 rounded-xl border border-[#252f44]">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Expected Shortfall (CVaR)</div>
                  <div className="text-xl font-mono font-black text-rose-300 mt-1">
                    {formatCurrency(state.riskMetrics.expectedShortfall99Usd)}
                  </div>
                  <div className="text-[10px] font-mono text-rose-400 mt-1">
                    Mean conditional tail loss beyond VaR
                  </div>
                </div>
              </div>

              {/* Risk Distribution Visual Simulation */}
              <div className="bg-[#161b29] p-4 rounded-xl border border-[#252f44]">
                <div className="text-xs font-mono font-bold text-slate-300 mb-2 flex items-center justify-between">
                  <span>Simulated Profit &amp; Loss Distribution Curve (Monte Carlo 10,000 Iterations)</span>
                  <span className="text-[10px] text-amber-400">99% Cutoff at -$968k</span>
                </div>
                <div className="h-28 flex items-end gap-1 pt-4 border-b border-[#2b354c]">
                  {[1, 2, 4, 7, 12, 18, 28, 42, 60, 85, 100, 85, 60, 42, 28, 18, 12, 7, 4, 2, 1].map((h, i) => {
                    const isTailLoss = i <= 4;
                    return (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className={`flex-1 rounded-t transition ${
                          isTailLoss ? 'bg-rose-500/70 hover:bg-rose-400' : 'bg-emerald-500/40 hover:bg-emerald-400'
                        }`}
                        title={isTailLoss ? 'Tail Risk Zone (Loss > VaR)' : 'Normal Probability Density'}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-1.5">
                  <span className="text-rose-400">-4.5% Severe Tail Loss</span>
                  <span>-1.2% VaR (95%)</span>
                  <span className="text-slate-300">Mean (+0.12%)</span>
                  <span>+1.5% Positive Gain</span>
                  <span className="text-emerald-400">+4.2% Bull Tail</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CRISIS STRESS TEST MATRIX */}
        {activeTab === 'STRESS_TEST' && (
          <div className="space-y-4">
            <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
              <div className="border-b border-[#21293c] pb-3 mb-4">
                <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
                  <i className="fa-solid fa-skull-crossbones text-rose-400"></i>
                  <span>Historical &amp; Hypothetical Macroeconomic Crisis Stress Matrix</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Replays severe historical market liquidity crashes and macro shocks to evaluate portfolio resilience and capital preservation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.stressScenarios.map(s => {
                  const isNegative = s.portfolioImpactPct < 0;
                  return (
                    <div
                      key={s.id}
                      className="bg-[#181e2e] border border-[#252f44] rounded-xl p-4 shadow hover:border-amber-500/40 transition"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="font-bold font-mono text-sm text-white flex items-center gap-2">
                            <span>{s.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">{s.period}</div>
                        </div>
                        <div className={`text-right font-mono font-black text-base ${isNegative ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isNegative ? `${s.portfolioImpactPct}%` : `+${s.portfolioImpactPct}%`}
                          <div className="text-[10px] font-normal text-slate-400">
                            {formatCurrency(s.portfolioImpactUsd)}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 mb-3">{s.description}</p>

                      <div className="bg-[#121622] p-2.5 rounded-lg border border-[#21293c] text-xs font-mono space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Benchmark Shock:</span>
                          <span className="text-rose-400 font-bold">{s.benchmarkShockPct}%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Worst-Hit Asset:</span>
                          <span className="text-rose-300 font-bold">{s.worstHitHolding}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Cushioning Asset:</span>
                          <span className="text-emerald-400 font-bold">{s.cushioningHolding}</span>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-[#252f44]">
                          <span className="text-slate-400">Key Drivers:</span>
                          <span className="text-slate-300 text-[10px]">{s.factorContributors.join(' • ')}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: PORTFOLIO OPTIMIZER & REBALANCER */}
        {activeTab === 'OPTIMIZER' && (
          <div className="space-y-4">
            <div className="bg-[#131824] border border-[#21293c] rounded-xl p-4 shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#21293c] pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
                    <i className="fa-solid fa-sliders text-amber-400"></i>
                    <span>Quantitative Portfolio Optimizer &amp; Rebalancing Engine</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Simulate Markowitz Mean-Variance, Risk Parity, or Maximum Sharpe Ratio allocations with estimated transaction costs.
                  </p>
                </div>

                {/* Model Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400 font-bold">Optimization Objective:</span>
                  <div className="flex items-center bg-[#0b0e14] p-0.5 rounded border border-[#232c40]">
                    {(['MAX_SHARPE', 'MIN_VARIANCE', 'RISK_PARITY', 'BENCHMARK_TRACKING'] as any[]).map(m => (
                      <button
                        key={m}
                        onClick={() => bloombergPortService.setOptimizationModel(m)}
                        className={`px-2.5 py-1 rounded font-mono text-[10px] transition ${
                          state.activeModelType === m
                            ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m === 'MAX_SHARPE' && 'Max Sharpe'}
                        {m === 'MIN_VARIANCE' && 'Min Variance'}
                        {m === 'RISK_PARITY' && 'Risk Parity'}
                        {m === 'BENCHMARK_TRACKING' && 'Index Track'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Rebalance Recommendations Table */}
              <div className="overflow-x-auto mb-4">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#181e2e] text-slate-400 border-b border-[#252f44]">
                      <th className="p-3">Security</th>
                      <th className="p-3 text-right">Current Weight</th>
                      <th className="p-3 text-right">Target Weight</th>
                      <th className="p-3 text-right">Delta Weight</th>
                      <th className="p-3 text-right">Delta Notional</th>
                      <th className="p-3 text-center">Action</th>
                      <th className="p-3 text-right">Impact Cost (bps)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2536]">
                    {state.rebalanceRecommendations.map(r => (
                      <tr key={r.symbol} className="hover:bg-[#1b2233] transition">
                        <td className="p-3 font-bold text-white">
                          <span>{r.symbol}</span>
                          <span className="block text-[10px] text-slate-400 font-normal">{r.name}</span>
                        </td>
                        <td className="p-3 text-right text-slate-200">{r.currentWeightPct.toFixed(1)}%</td>
                        <td className="p-3 text-right text-amber-400 font-bold">{r.targetWeightPct.toFixed(1)}%</td>
                        <td className={`p-3 text-right font-bold ${r.deltaWeightPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {r.deltaWeightPct >= 0 ? `+${r.deltaWeightPct}%` : `${r.deltaWeightPct}%`}
                        </td>
                        <td className={`p-3 text-right font-bold ${r.deltaNotionalUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {formatCurrency(r.deltaNotionalUsd)}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                            r.recommendedAction === 'BUY'
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : r.recommendedAction === 'SELL'
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              : 'bg-slate-500/20 text-slate-300 border border-slate-500/30'
                          }`}>
                            {r.recommendedAction}
                          </span>
                        </td>
                        <td className="p-3 text-right text-slate-300">{r.estimatedImpactBps} bps</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Action Toolbar to Apply Rebalance */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181e2e] p-3 rounded-xl border border-[#252f44]">
                <div className="text-xs font-mono text-slate-300">
                  Total Turnover: <span className="text-amber-400 font-bold">$6.9M (15.8%)</span> • Est. Slippage: <span className="text-emerald-400 font-bold">2.4 bps</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => bloombergPortService.applyRebalanceSimulation()}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-mono font-black text-xs rounded-lg transition shadow flex items-center gap-2"
                  >
                    <i className="fa-solid fa-wand-magic-sparkles"></i>
                    <span>Apply Optimized Weights &amp; Rebalance</span>
                  </button>
                  {onNavigateEmsx && (
                    <button
                      onClick={onNavigateEmsx}
                      className="px-3 py-2 bg-[#252f47] hover:bg-[#2f3c5a] text-slate-200 font-mono text-xs rounded-lg transition border border-[#384666] flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-table-list text-indigo-400"></i>
                      <span>Stage Orders in EMSX</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
