import React, { useState, useEffect, useMemo } from 'react';
import { bloombergMarsService } from '../../services/quant/bloombergMarsService';
import { soundService } from '../../services/system/soundService';
import { exportService } from '../../services/system/exportService';
import {
  BloombergMarsState,
  MarsPosition,
  MarsAssetClass,
  MarsCounterparty,
  MarsInstrumentType,
} from '../../types';

interface BloombergMarsStudioProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const BloombergMarsStudio: React.FC<BloombergMarsStudioProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<BloombergMarsState>(bloombergMarsService.getState());
  const [commandInput, setCommandInput] = useState<string>('MARS <GO>');
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  // Dynamic Slider Bumps
  const [spotBump, setSpotBump] = useState<number>(0);
  const [volBump, setVolBump] = useState<number>(0);
  const [ratesBump, setRatesBump] = useState<number>(0);
  const [creditBump, setCreditBump] = useState<number>(0);

  // What-If Form State
  const [whatIfUnderlier, setWhatIfUnderlier] = useState<string>('BTC/USD');
  const [whatIfAssetClass, setWhatIfAssetClass] = useState<MarsAssetClass>('CRYPTO');
  const [whatIfInstrument, setWhatIfInstrument] = useState<MarsInstrumentType>('VANILLA_OPTION');
  const [whatIfSide, setWhatIfSide] = useState<'BUY' | 'SELL'>('SELL');
  const [whatIfNotionalMm, setWhatIfNotionalMm] = useState<number>(15);
  const [whatIfStrike, setWhatIfStrike] = useState<number>(70000);
  const [whatIfMaturityMonths, setWhatIfMaturityMonths] = useState<number>(3);
  const [whatIfCounterparty, setWhatIfCounterparty] = useState<MarsCounterparty>('GOLDMAN_SACHS');

  useEffect(() => {
    const unsub = bloombergMarsService.subscribe(setState);
    return unsub;
  }, []);

  const selectedPos = useMemo(() => {
    return state.positions.find((p) => p.id === state.selectedPositionId) || state.positions[0];
  }, [state.positions, state.selectedPositionId]);

  const filteredPositions = useMemo(() => {
    return state.positions.filter((p) => {
      if (state.filterAssetClass !== 'ALL' && p.assetClass !== state.filterAssetClass) return false;
      if (state.filterCounterparty !== 'ALL' && p.counterparty !== state.filterCounterparty) return false;
      return true;
    });
  }, [state.positions, state.filterAssetClass, state.filterCounterparty]);

  // Dynamic portfolio PnL under custom slider bumps
  const dynamicShockedPnl = useMemo(() => {
    const spotContribution = state.portfolioGreeks.delta * (spotBump / 100) * (state.totalPortfolioNotionalUsd * 0.05);
    const gammaContribution = 0.5 * state.portfolioGreeks.gamma * Math.pow((spotBump / 100) * 65000, 2);
    const volContribution = state.portfolioGreeks.vega * volBump;
    const ratesContribution = state.portfolioGreeks.dv01 * ratesBump;
    const creditContribution = state.portfolioGreeks.cs01 * creditBump;
    return Math.round(spotContribution + gammaContribution + volContribution + ratesContribution + creditContribution);
  }, [spotBump, volBump, ratesBump, creditBump, state.portfolioGreeks, state.totalPortfolioNotionalUsd]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = commandInput.trim().toUpperCase();
    soundService.playClick();

    if (cmd.includes('GREEK') || cmd.includes('SENS')) {
      bloombergMarsService.setActiveSubTab('ENTERPRISE_GREEKS');
      setCommandFeedback('Displaying Enterprise Greeks & Sensitivities Matrix');
    } else if (cmd.includes('SIMM') || cmd.includes('MARGIN')) {
      bloombergMarsService.setActiveSubTab('ISDA_SIMM');
      setCommandFeedback('Displaying ISDA SIMM 2.6 Initial Margin Breakdown');
    } else if (cmd.includes('XVA') || cmd.includes('CVA') || cmd.includes('FVA')) {
      bloombergMarsService.setActiveSubTab('XVA_ENGINE');
      setCommandFeedback('Displaying XVA Valuation & Funding Adjustments');
    } else if (cmd.includes('STRESS') || cmd.includes('CRISIS') || cmd.includes('SCEN')) {
      bloombergMarsService.setActiveSubTab('STRESS_TESTING');
      setCommandFeedback('Displaying Macro Stress Testing & Historical Crises');
    } else if (cmd.includes('WHATIF') || cmd.includes('SIM') || cmd.includes('TRADE')) {
      bloombergMarsService.setActiveSubTab('WHAT_IF_SIMULATOR');
      setCommandFeedback('Displaying What-If Incremental Margin Simulator');
    } else if (cmd.includes('RESET')) {
      setSpotBump(0);
      setVolBump(0);
      setRatesBump(0);
      setCreditBump(0);
      bloombergMarsService.setCustomShocks(0, 0, 0, 0);
      setCommandFeedback('Reset All Dynamic Risk Bumps to Zero');
    } else {
      setCommandFeedback(`Executing MARS Command: ${cmd}`);
    }
  };

  const handleWhatIfChange = (updates: any) => {
    if (updates.notionalMm !== undefined) setWhatIfNotionalMm(updates.notionalMm);
    if (updates.side !== undefined) setWhatIfSide(updates.side);
    if (updates.underlier !== undefined) setWhatIfUnderlier(updates.underlier);
    if (updates.assetClass !== undefined) setWhatIfAssetClass(updates.assetClass);
    if (updates.counterparty !== undefined) setWhatIfCounterparty(updates.counterparty);
    if (updates.strike !== undefined) setWhatIfStrike(updates.strike);
    if (updates.maturityMonths !== undefined) setWhatIfMaturityMonths(updates.maturityMonths);

    bloombergMarsService.updateWhatIfTrade({
      underlier: updates.underlier ?? whatIfUnderlier,
      assetClass: updates.assetClass ?? whatIfAssetClass,
      instrumentType: whatIfInstrument,
      side: updates.side ?? whatIfSide,
      notionalUsd: (updates.notionalMm ?? whatIfNotionalMm) * 1000000,
      strike: updates.strike ?? whatIfStrike,
      maturityMonths: updates.maturityMonths ?? whatIfMaturityMonths,
      counterparty: updates.counterparty ?? whatIfCounterparty,
    });
  };

  const handleCommitWhatIf = () => {
    const pos = bloombergMarsService.commitWhatIfTrade();
    setCommandFeedback(`Executed & Injected ${pos.ticker} into Active MARS Portfolio!`);
  };

  const handleExportCsv = () => {
    soundService.playClick();
    const headers = [
      'Position ID',
      'Ticker',
      'Underlier',
      'Asset Class',
      'Instrument',
      'Counterparty',
      'Side',
      'Notional ($)',
      'Clean PV ($)',
      'Unrealized PnL ($)',
      'Delta',
      'Gamma',
      'Vega',
      'Theta',
      'SIMM Risk Wgt',
      'IM Contribution ($)',
      'Maturity',
    ];

    const rows = state.positions.map((p) => [
      p.id,
      p.ticker,
      p.underlier,
      p.assetClass,
      p.instrumentType,
      p.counterparty,
      p.side,
      p.notionalUsd,
      p.pvCleanUsd,
      p.unrealizedPnl,
      p.greeks.delta,
      p.greeks.gamma,
      p.greeks.vega,
      p.greeks.theta,
      p.simmRiskWeight,
      p.imContributionUsd,
      p.maturity,
    ]);

    exportService.exportToCsv(`MARS_Positions_Risk_${Date.now()}.csv`, headers, rows);
    setIsExportMenuOpen(false);
    setExportToast(`Exported ${rows.length} MARS positions & Greeks to CSV`);
    setTimeout(() => setExportToast(null), 3500);
  };

  const handleExportJson = () => {
    soundService.playClick();
    const exportPayload = {
      timestamp: new Date().toISOString(),
      source: 'Bloomberg MARS Multi-Asset Risk System',
      totalNotionalUsd: state.totalPortfolioNotionalUsd,
      totalPvUsd: state.totalPortfolioPvUsd,
      totalSimmInitialMarginUsd: state.totalSimmInitialMarginUsd,
      totalNetXvaUsd: state.totalXvaNetUsd,
      nettingSavingsPct: state.portfolioNettingSavingsPct,
      xvaWaterfall: state.xvaBreakdown,
      simmByClass: state.simmByClass,
      positionsCount: state.positions.length,
      positions: state.positions,
    };

    exportService.exportToJson(`MARS_Portfolio_Risk_${Date.now()}.json`, exportPayload);
    setIsExportMenuOpen(false);
    setExportToast('Exported complete MARS state to JSON');
    setTimeout(() => setExportToast(null), 3500);
  };

  const handleCopySimmLog = async () => {
    soundService.playClick();
    const simmLog = state.positions.map((p) => 
      `8=FIX.4.4|35=U14|55=${p.underlier}|48=${p.ticker}|38=${p.notionalUsd}|54=${p.side === 'BUY' ? '1' : '2'}|9001=${p.assetClass}|9002=${p.counterparty}|9003=${p.imContributionUsd}|9004=${p.pvCleanUsd}|10=000|`
    ).join('\n');

    try {
      await navigator.clipboard.writeText(simmLog);
      soundService.playOrderPlaced();
      setIsExportMenuOpen(false);
      setExportToast(`Copied ${state.positions.length} MARS SIMM FIX logs to clipboard!`);
    } catch {
      setExportToast('Clipboard copy failed. Please grant browser permissions.');
    }
    setTimeout(() => setExportToast(null), 3500);
  };

  return (
    <div className="flex flex-col h-full bg-[#080c14] text-slate-100 font-sans select-none overflow-y-auto custom-scrollbar relative">
      {/* Toast Feedback for Export */}
      {exportToast && (
        <div className="absolute top-14 right-4 z-50 bg-[#142036] border border-amber-500/50 text-amber-300 px-3 py-1.5 rounded-lg shadow-2xl flex items-center gap-2 text-xs font-mono animate-fadeIn">
          <i className="fa-solid fa-circle-check text-emerald-400"></i>
          <span>{exportToast}</span>
        </div>
      )}

      {/* 1. Bloomberg Authentic Command & Function Bar */}
      <div className="bg-[#0f1420] border-b border-[#1c2436] px-3 py-2 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 text-sm font-black font-mono shadow-inner">
            <span>BLP</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono font-black text-amber-400 tracking-wider">
                MARS &lt;GO&gt;
              </span>
              <span className="text-xs text-slate-400 font-mono">|</span>
              <span className="text-xs text-white font-mono font-bold tracking-wide">
                MULTI-ASSET RISK SYSTEM &amp; ISDA SIMM 2.6
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 uppercase tracking-widest font-mono">
                PHASE 37
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2">
              <span>Cross-Asset Greeks Surface</span>
              <span>•</span>
              <span className="text-emerald-400">ISDA SIMM Netting</span>
              <span>•</span>
              <span className="text-cyan-400">XVA Waterfall</span>
              <span>•</span>
              <span className="text-purple-400">What-If Incremental Margin</span>
            </div>
          </div>
        </div>

        {/* Global Controls & Exit */}
        <div className="flex items-center gap-2">
          {/* Institutional Multi-Format Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold bg-[#141b29] hover:bg-[#1f293d] text-amber-400 border border-[#2b354d] shadow transition"
              title="Export MARS Risk Blotter (CSV, JSON, FIX)"
            >
              <i className="fa-solid fa-download text-[11px]"></i>
              <span>EXPORT</span>
              <i className="fa-solid fa-chevron-down text-[9px] text-slate-400"></i>
            </button>

            {isExportMenuOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-56 bg-[#0f1422] border border-[#242f48] rounded-xl shadow-2xl z-50 p-1.5 text-xs font-mono space-y-1 animate-fadeIn"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 flex items-center justify-between">
                  <span>Institutional Export</span>
                  <span className="text-amber-400 text-[9px]">MARS</span>
                </div>

                <button
                  onClick={handleExportCsv}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-[#1a233a] hover:text-white transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-csv text-emerald-400 text-sm"></i>
                    <span>Export CSV</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">.csv</span>
                </button>

                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-[#1a233a] hover:text-white transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-code text-cyan-400 text-sm"></i>
                    <span>Export JSON</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">.json</span>
                </button>

                <button
                  onClick={handleCopySimmLog}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-[#1a233a] hover:text-white transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-receipt text-amber-400 text-sm"></i>
                    <span>Copy FIX / SIMM Log</span>
                  </span>
                  <span className="text-[10px] text-amber-400 font-bold">FIX</span>
                </button>
              </div>
            )}
          </div>

          {/* Live Streaming Toggle */}
          <button
            onClick={() => bloombergMarsService.toggleStreaming()}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold border transition ${
              state.isStreaming
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${state.isStreaming ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`}></span>
            <span>{state.isStreaming ? 'STREAMING LIVE' : 'FEED PAUSED'}</span>
          </button>

          {/* Quick Exit to Desk */}
          {onBackToTrade && (
            <button
              onClick={() => {
                soundService.playClick();
                onBackToTrade();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold bg-[#141b29] hover:bg-[#1e283d] text-slate-300 border border-[#232d42] transition"
            >
              <i className="fa-solid fa-arrow-left text-[10px]"></i>
              <span>DESK (F1)</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Command Prompt & Macro Ticker Strip */}
      <div className="bg-[#0b0f19] border-b border-[#182030] px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <form onSubmit={handleCommandSubmit} className="flex items-center gap-2 flex-1 max-w-md">
          <span className="text-amber-400 font-bold">&gt; CMD:</span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="MARS <GO>, SIMM, XVA, GREEKS, STRESS, WHATIF, RESET"
            className="flex-1 bg-[#141a27] border border-[#222b3d] px-2 py-0.5 rounded text-white text-xs font-mono outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="bg-amber-500 hover:bg-amber-400 text-black px-2 py-0.5 rounded font-black text-xs transition"
          >
            &lt;GO&gt;
          </button>
        </form>

        {commandFeedback ? (
          <div className="text-amber-300 font-bold flex items-center gap-1.5 animate-pulse">
            <i className="fa-solid fa-circle-info text-[10px]"></i>
            <span>{commandFeedback}</span>
            <button onClick={() => setCommandFeedback(null)} className="ml-1 text-slate-500 hover:text-white">✕</button>
          </div>
        ) : (
          <div className="flex items-center gap-4 text-slate-400">
            <div>
              <span className="text-slate-500">PORTFOLIO NOTIONAL: </span>
              <strong className="text-white">${(state.totalPortfolioNotionalUsd / 1000000).toFixed(1)}M</strong>
            </div>
            <div>
              <span className="text-slate-500">CLEAN PV: </span>
              <strong className="text-white">${(state.totalPortfolioPvUsd / 1000000).toFixed(2)}M</strong>
            </div>
            <div>
              <span className="text-slate-500">SIMM IM: </span>
              <strong className="text-amber-400">${(state.totalSimmInitialMarginUsd / 1000000).toFixed(2)}M</strong>
              <span className="text-emerald-400 text-[10px] ml-1">(-{state.portfolioNettingSavingsPct}% Net)</span>
            </div>
            <div>
              <span className="text-slate-500">NET XVA: </span>
              <strong className="text-cyan-400">${(state.totalXvaNetUsd / 1000).toFixed(0)}k</strong>
            </div>
          </div>
        )}
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="bg-[#0e1320] border-b border-[#1b2336] px-3 flex items-center gap-1 overflow-x-auto text-xs font-mono">
        {[
          { id: 'ENTERPRISE_GREEKS' as const, label: 'ENTERPRISE GREEKS & SENSITIVITIES', icon: 'fa-chart-area' },
          { id: 'ISDA_SIMM' as const, label: 'ISDA SIMM 2.6 INITIAL MARGIN', icon: 'fa-shield-halved' },
          { id: 'XVA_ENGINE' as const, label: 'XVA VALUATION WATERFALL', icon: 'fa-scale-balanced' },
          { id: 'STRESS_TESTING' as const, label: 'MACRO CRISIS STRESS TESTER', icon: 'fa-bolt-lightning' },
          { id: 'WHAT_IF_SIMULATOR' as const, label: 'WHAT-IF INCREMENTAL MARGIN', icon: 'fa-calculator' },
        ].map((tab) => {
          const isActive = state.activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => bloombergMarsService.setActiveSubTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-2 border-b-2 font-bold transition whitespace-nowrap ${
                isActive
                  ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-xs ${isActive ? 'text-amber-400' : 'text-slate-500'}`}></i>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Main Tab Body */}
      <div className="flex-1 p-3 overflow-y-auto space-y-3">
        {/* ========================================================= */}
        {/* TAB 1: ENTERPRISE GREEKS & CROSS-ASSET SENSITIVITY MATRIX */}
        {/* ========================================================= */}
        {state.activeSubTab === 'ENTERPRISE_GREEKS' && (
          <div className="space-y-3">
            {/* Macro Greeks Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="bg-[#111726] border border-[#1f283d] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 font-mono">PORTFOLIO DELTA (Δ)</div>
                <div className="text-base font-mono font-bold text-white mt-1 tabular-nums">
                  {state.portfolioGreeks.delta > 0 ? '+' : ''}{state.portfolioGreeks.delta.toFixed(2)}
                </div>
                <div className="text-[10px] text-emerald-400 font-mono mt-0.5">Net Spot Directional</div>
              </div>
              <div className="bg-[#111726] border border-[#1f283d] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 font-mono">PORTFOLIO GAMMA (Γ)</div>
                <div className="text-base font-mono font-bold text-white mt-1 tabular-nums">
                  {state.portfolioGreeks.gamma.toFixed(5)}
                </div>
                <div className="text-[10px] text-sky-400 font-mono mt-0.5">Curvature Acceleration</div>
              </div>
              <div className="bg-[#111726] border border-[#1f283d] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 font-mono">PORTFOLIO VEGA (V) / 1%</div>
                <div className="text-base font-mono font-bold text-amber-300 mt-1 tabular-nums">
                  ${Math.round(state.portfolioGreeks.vega).toLocaleString()}
                </div>
                <div className="text-[10px] text-amber-400/80 font-mono mt-0.5">Vol Point Sensitivity</div>
              </div>
              <div className="bg-[#111726] border border-[#1f283d] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 font-mono">DAILY THETA (Θ) DECAY</div>
                <div className="text-base font-mono font-bold text-rose-400 mt-1 tabular-nums">
                  ${Math.round(state.portfolioGreeks.theta).toLocaleString()}
                </div>
                <div className="text-[10px] text-rose-400/80 font-mono mt-0.5">Carry / Time Drag</div>
              </div>
              <div className="bg-[#111726] border border-[#1f283d] rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400 font-mono">DV01 / CS01 SENSITIVITY</div>
                <div className="text-base font-mono font-bold text-cyan-300 mt-1 tabular-nums">
                  ${Math.round(state.portfolioGreeks.dv01).toLocaleString()} / ${Math.round(state.portfolioGreeks.cs01).toLocaleString()}
                </div>
                <div className="text-[10px] text-cyan-400/80 font-mono mt-0.5">Rate &amp; Credit 1bp Bump</div>
              </div>
            </div>

            {/* Cross-Asset Position Inventory Blotter */}
            <div className="bg-[#101524] border border-[#1e273c] rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-[#1b2336] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-white uppercase">Cross-Asset Positions &amp; Sensitivities</span>
                  <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.2 rounded font-mono">
                    {filteredPositions.length} Active OTC Contracts
                  </span>
                </div>

                {/* Filters */}
                <div className="flex items-center gap-2 text-xs font-mono">
                  <select
                    value={state.filterAssetClass}
                    onChange={(e) => bloombergMarsService.setFilterAssetClass(e.target.value as any)}
                    className="bg-[#151c2d] text-white border border-[#242f47] rounded px-2 py-0.5 outline-none"
                  >
                    <option value="ALL">Asset Class: ALL</option>
                    <option value="CRYPTO">CRYPTO</option>
                    <option value="RATES">RATES</option>
                    <option value="CREDIT">CREDIT</option>
                    <option value="EQUITY">EQUITY</option>
                    <option value="FX">FX</option>
                  </select>

                  <select
                    value={state.filterCounterparty}
                    onChange={(e) => bloombergMarsService.setFilterCounterparty(e.target.value as any)}
                    className="bg-[#151c2d] text-white border border-[#242f47] rounded px-2 py-0.5 outline-none"
                  >
                    <option value="ALL">Dealer: ALL</option>
                    <option value="GOLDMAN_SACHS">Goldman Sachs</option>
                    <option value="JPMORGAN">J.P. Morgan</option>
                    <option value="CITADEL_SECURITIES">Citadel Securities</option>
                    <option value="MORGAN_STANLEY">Morgan Stanley</option>
                    <option value="BINANCE_INSTITUTIONAL">Binance Prime</option>
                    <option value="WINTERMUTE">Wintermute</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-[#0c101c] text-slate-400 border-b border-[#1b2336] text-[10px] uppercase">
                    <tr>
                      <th className="p-2">Ticker / Instrument</th>
                      <th className="p-2">Class</th>
                      <th className="p-2">Counterparty</th>
                      <th className="p-2 text-right">Notional</th>
                      <th className="p-2 text-right">Mkt Price</th>
                      <th className="p-2 text-right">Unrealized PnL</th>
                      <th className="p-2 text-right">Delta (Δ)</th>
                      <th className="p-2 text-right">Vega (V)</th>
                      <th className="p-2 text-right">SIMM IM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171f30]">
                    {filteredPositions.map((pos) => {
                      const isSelected = pos.id === state.selectedPositionId;
                      return (
                        <tr
                          key={pos.id}
                          onClick={() => bloombergMarsService.setSelectedPositionId(pos.id)}
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-amber-500/15' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="p-2">
                            <div className="font-bold text-white">{pos.ticker}</div>
                            <div className="text-[10px] text-slate-500">{pos.underlier} • {pos.maturity}</div>
                          </td>
                          <td className="p-2">
                            <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-[#171e2e] text-slate-300 border border-[#232d45]">
                              {pos.assetClass}
                            </span>
                          </td>
                          <td className="p-2 text-slate-300 text-[11px]">{pos.counterparty.replace('_', ' ')}</td>
                          <td className="p-2 text-right text-white font-bold tabular-nums">
                            ${(pos.notionalUsd / 1000000).toFixed(1)}M
                          </td>
                          <td className="p-2 text-right text-slate-200 tabular-nums">
                            ${pos.marketPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </td>
                          <td className={`p-2 text-right font-bold tabular-nums ${pos.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {pos.unrealizedPnl >= 0 ? '+' : ''}${pos.unrealizedPnl.toLocaleString()}
                          </td>
                          <td className="p-2 text-right text-sky-300 tabular-nums">
                            {pos.greeks.delta > 0 ? '+' : ''}{pos.greeks.delta.toFixed(2)}
                          </td>
                          <td className="p-2 text-right text-amber-300 tabular-nums">
                            ${pos.greeks.vega.toLocaleString()}
                          </td>
                          <td className="p-2 text-right text-white font-bold tabular-nums">
                            ${(pos.imContributionUsd / 1000000).toFixed(2)}M
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Position Deep Sensitivity Inspection */}
            {selectedPos && (
              <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between border-b border-[#1b2336] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-amber-400">CONTRACT INSPECTOR:</span>
                    <span className="text-xs font-mono font-bold text-white">{selectedPos.ticker}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({selectedPos.counterparty.replace('_', ' ')})</span>
                  </div>
                  <div className="text-xs font-mono text-slate-300">
                    Clean PV: <strong className="text-white">${selectedPos.pvCleanUsd.toLocaleString()}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs font-mono">
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">VANNA (∂Δ/∂σ)</div>
                    <div className="text-white font-bold mt-0.5">{selectedPos.greeks.vanna.toFixed(4)}</div>
                  </div>
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">VOLGA (∂V/∂σ)</div>
                    <div className="text-white font-bold mt-0.5">{selectedPos.greeks.volga.toFixed(4)}</div>
                  </div>
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">CHARM (∂Δ/∂t)</div>
                    <div className="text-white font-bold mt-0.5">{selectedPos.greeks.charm.toFixed(4)}</div>
                  </div>
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">RHO (∂PV/∂r)</div>
                    <div className="text-white font-bold mt-0.5">${selectedPos.greeks.rho.toLocaleString()}</div>
                  </div>
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">DV01 (1bp IR)</div>
                    <div className="text-white font-bold mt-0.5">${selectedPos.greeks.dv01.toLocaleString()}</div>
                  </div>
                  <div className="bg-[#141a29] p-2 rounded border border-[#212b40]">
                    <div className="text-[10px] text-slate-500">CS01 (1bp Credit)</div>
                    <div className="text-white font-bold mt-0.5">${selectedPos.greeks.cs01.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: ISDA SIMM 2.6 REGULATORY INITIAL MARGIN ENGINE    */}
        {/* ========================================================= */}
        {state.activeSubTab === 'ISDA_SIMM' && (
          <div className="space-y-3">
            {/* Top Aggregates Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3">
                <div className="text-[10px] text-slate-400 font-mono">GROSS IM (PRE-NETTING)</div>
                <div className="text-lg font-mono font-bold text-white mt-1 tabular-nums">
                  ${(state.totalSimmGrossPreNettingUsd / 1000000).toFixed(2)}M
                </div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5">Sum of standalone margins</div>
              </div>
              <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3">
                <div className="text-[10px] text-slate-400 font-mono">NET ISDA SIMM 2.6 IM</div>
                <div className="text-lg font-mono font-bold text-amber-400 mt-1 tabular-nums">
                  ${(state.totalSimmInitialMarginUsd / 1000000).toFixed(2)}M
                </div>
                <div className="text-[10px] text-emerald-400 font-mono mt-0.5 font-bold">
                  {state.portfolioNettingSavingsPct}% Portfolio Netting Savings
                </div>
              </div>
              <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3">
                <div className="text-[10px] text-slate-400 font-mono">NETTING DIVERSIFICATION</div>
                <div className="text-lg font-mono font-bold text-emerald-400 mt-1 tabular-nums">
                  ${((state.totalSimmGrossPreNettingUsd - state.totalSimmInitialMarginUsd) / 1000000).toFixed(2)}M
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">Capital retained in desk</div>
              </div>
              <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3">
                <div className="text-[10px] text-slate-400 font-mono">ACTIVE CSA AGREEMENTS</div>
                <div className="text-lg font-mono font-bold text-sky-400 mt-1 tabular-nums">
                  6 Tier-1 Clearing Brokers
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">Bilateral Threshold Coverage</div>
              </div>
            </div>

            {/* SIMM by Risk Class Breakdown */}
            <div className="bg-[#101524] border border-[#1e273c] rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-[#1b2336] flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-white uppercase">ISDA SIMM 2.6 Risk Class Breakdown</span>
                <span className="text-[10px] text-slate-400 font-mono">Delta, Vega &amp; Curvature Margin</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-[#0c101c] text-slate-400 border-b border-[#1b2336] text-[10px] uppercase">
                    <tr>
                      <th className="p-2">Risk Class</th>
                      <th className="p-2 text-right">Net Delta Margin</th>
                      <th className="p-2 text-right">Net Vega Margin</th>
                      <th className="p-2 text-right">Curvature Margin</th>
                      <th className="p-2 text-right">Diversification Benefit</th>
                      <th className="p-2 text-right font-bold">Total Class IM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171f30]">
                    {state.simmByClass.map((rc) => (
                      <tr key={rc.riskClass} className="hover:bg-slate-800/40">
                        <td className="p-2">
                          <span className="font-bold text-white">{rc.riskClass}</span>
                        </td>
                        <td className="p-2 text-right text-slate-300 tabular-nums">
                          ${(rc.netDeltaMarginUsd / 1000).toLocaleString()}k
                        </td>
                        <td className="p-2 text-right text-amber-300 tabular-nums">
                          ${(rc.netVegaMarginUsd / 1000).toLocaleString()}k
                        </td>
                        <td className="p-2 text-right text-sky-300 tabular-nums">
                          ${(rc.curvatureMarginUsd / 1000).toLocaleString()}k
                        </td>
                        <td className="p-2 text-right text-emerald-400 font-bold tabular-nums">
                          -${(rc.diversificationBenefitUsd / 1000).toLocaleString()}k
                        </td>
                        <td className="p-2 text-right text-amber-400 font-black tabular-nums">
                          ${(rc.totalClassMarginUsd / 1000).toLocaleString()}k
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Counterparty CSA Netting & Threshold Matrix */}
            <div className="bg-[#101524] border border-[#1e273c] rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-[#1b2336] flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-white uppercase">Counterparty CSA Netting &amp; Collateral Thresholds</span>
                <span className="text-[10px] text-slate-400 font-mono">Bilateral Initial Margin</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-[#0c101c] text-slate-400 border-b border-[#1b2336] text-[10px] uppercase">
                    <tr>
                      <th className="p-2">Dealer / Counterparty</th>
                      <th className="p-2">Rating</th>
                      <th className="p-2 text-right">Positions</th>
                      <th className="p-2 text-right">Gross IM</th>
                      <th className="p-2 text-right">Netted IM</th>
                      <th className="p-2 text-right">Netting %</th>
                      <th className="p-2 text-right">Posted Margin</th>
                      <th className="p-2 text-right">CSA Threshold</th>
                      <th className="p-2 text-right">Margin Buffer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171f30]">
                    {state.simmByCounterparty.map((cp) => (
                      <tr key={cp.counterparty} className="hover:bg-slate-800/40">
                        <td className="p-2 font-bold text-white">{cp.counterpartyName}</td>
                        <td className="p-2 text-[10px] text-slate-400">{cp.rating}</td>
                        <td className="p-2 text-right text-slate-300">{cp.totalPositionsCount}</td>
                        <td className="p-2 text-right text-slate-400 tabular-nums">
                          ${(cp.grossImUsd / 1000000).toFixed(2)}M
                        </td>
                        <td className="p-2 text-right text-amber-300 font-bold tabular-nums">
                          ${(cp.nettedImUsd / 1000000).toFixed(2)}M
                        </td>
                        <td className="p-2 text-right text-emerald-400 font-bold tabular-nums">
                          {cp.nettingEfficiencyPct}%
                        </td>
                        <td className="p-2 text-right text-white tabular-nums">
                          ${(cp.collateralPostedUsd / 1000000).toFixed(2)}M
                        </td>
                        <td className="p-2 text-right text-slate-400 tabular-nums">
                          ${(cp.collateralThresholdUsd / 1000000).toFixed(2)}M
                        </td>
                        <td className="p-2 text-right text-emerald-400 font-bold tabular-nums">
                          ${(cp.marginCallBufferUsd / 1000000).toFixed(2)}M
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: XVA VALUATION & FUNDING ADJUSTMENTS ENGINE        */}
        {/* ========================================================= */}
        {state.activeSubTab === 'XVA_ENGINE' && (
          <div className="space-y-3">
            <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-mono text-slate-400">TOTAL NET XVA ADJUSTMENT:</span>
                <div className="text-xl font-mono font-black text-cyan-400 mt-1 tabular-nums">
                  ${state.totalXvaNetUsd.toLocaleString()} USD
                </div>
              </div>
              <div className="text-xs font-mono text-slate-400 max-w-md">
                Quantified bilateral counterparty credit exposure (CVA), own credit debit (DVA), uncollateralized treasury funding (FVA), initial margin carry (MVA), and Basel regulatory capital cost (KVA).
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.xvaBreakdown.map((item) => (
                <div key={item.type} className="bg-[#101524] border border-[#1e273c] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono font-black text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                        {item.type}
                      </span>
                      <span className="font-mono font-bold text-white text-xs">{item.label}</span>
                    </div>
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                      item.direction === 'CHARGE' ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                    }`}>
                      {item.direction}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 font-sans">{item.description}</p>

                  <div className="flex items-center justify-between pt-2 border-t border-[#1b2336] text-xs font-mono">
                    <div>
                      <span className="text-slate-500 text-[10px]">TOTAL IMPACT: </span>
                      <strong className={`tabular-nums ${item.direction === 'CHARGE' ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {item.direction === 'CHARGE' ? '-' : '+'}${item.amountUsd.toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px]">SPREAD: </span>
                      <strong className="text-slate-200">{item.percentageOfNotionalBps} bps</strong>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-500 font-mono">
                    Primary Driver: <span className="text-slate-300">{item.riskSensitivityDriver}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: MACRO CRISIS STRESS TESTER & DYNAMIC SHOCKS       */}
        {/* ========================================================= */}
        {state.activeSubTab === 'STRESS_TESTING' && (
          <div className="space-y-3">
            {/* Dynamic Slider Bumps HUD */}
            <div className="bg-[#101524] border border-[#1e273c] rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1b2336] pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-amber-400">DYNAMIC MULTI-FACTOR RISK SHOCKS:</span>
                  <span className="text-[10px] text-slate-400 font-mono">Real-time instant portfolio revaluation</span>
                </div>
                <button
                  onClick={() => {
                    setSpotBump(0);
                    setVolBump(0);
                    setRatesBump(0);
                    setCreditBump(0);
                    bloombergMarsService.setCustomShocks(0, 0, 0, 0);
                  }}
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 hover:text-white"
                >
                  RESET SHOCKS
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono">
                {/* Spot Bump */}
                <div className="bg-[#141a29] p-2.5 rounded-lg border border-[#20293d] space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Spot Shock (Δ)</span>
                    <strong className={spotBump >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {spotBump > 0 ? '+' : ''}{spotBump}%
                    </strong>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    step="1"
                    value={spotBump}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSpotBump(val);
                      bloombergMarsService.setCustomShocks(val, volBump, ratesBump, creditBump);
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Vol Bump */}
                <div className="bg-[#141a29] p-2.5 rounded-lg border border-[#20293d] space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Vol Shock (V)</span>
                    <strong className={volBump >= 0 ? 'text-amber-400' : 'text-sky-400'}>
                      {volBump > 0 ? '+' : ''}{volBump} pts
                    </strong>
                  </div>
                  <input
                    type="range"
                    min="-25"
                    max="40"
                    step="1"
                    value={volBump}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setVolBump(val);
                      bloombergMarsService.setCustomShocks(spotBump, val, ratesBump, creditBump);
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Rates Bump */}
                <div className="bg-[#141a29] p-2.5 rounded-lg border border-[#20293d] space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Rates Shock (DV01)</span>
                    <strong className={ratesBump >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                      {ratesBump > 0 ? '+' : ''}{ratesBump} bps
                    </strong>
                  </div>
                  <input
                    type="range"
                    min="-200"
                    max="200"
                    step="10"
                    value={ratesBump}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRatesBump(val);
                      bloombergMarsService.setCustomShocks(spotBump, volBump, val, creditBump);
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Credit Bump */}
                <div className="bg-[#141a29] p-2.5 rounded-lg border border-[#20293d] space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Credit Shock (CS01)</span>
                    <strong className={creditBump >= 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      {creditBump > 0 ? '+' : ''}{creditBump} bps
                    </strong>
                  </div>
                  <input
                    type="range"
                    min="-150"
                    max="350"
                    step="10"
                    value={creditBump}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCreditBump(val);
                      bloombergMarsService.setCustomShocks(spotBump, volBump, ratesBump, val);
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Dynamic Instant PnL Result */}
              <div className="bg-[#0b0f19] p-3 rounded-lg border border-[#1b2336] flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="text-slate-400">INSTANT PNL IMPACT FROM BUMPS: </span>
                  <strong className={`text-base font-bold tabular-nums ml-2 ${dynamicShockedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {dynamicShockedPnl >= 0 ? '+' : ''}${dynamicShockedPnl.toLocaleString()} USD
                  </strong>
                </div>
                <div className="text-[10px] text-slate-500">
                  Calculated with 2nd-order Taylor expansion (Δ, Γ, V, DV01, CS01)
                </div>
              </div>
            </div>

            {/* Historical Crisis Scenarios */}
            <div className="space-y-2">
              <div className="text-xs font-mono font-bold text-white uppercase px-1">
                Historical Benchmark Crisis Scenarios
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {state.stressScenarios.map((scen) => {
                  const isActive = scen.id === state.activeScenarioId;
                  return (
                    <div
                      key={scen.id}
                      onClick={() => bloombergMarsService.setActiveScenarioId(scen.id)}
                      className={`p-3 rounded-xl border transition cursor-pointer space-y-2 ${
                        isActive
                          ? 'bg-[#141b2c] border-amber-500/60 shadow-md shadow-amber-500/10'
                          : 'bg-[#101524] border-[#1e273c] hover:bg-[#151c2d]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-white text-xs">{scen.name}</span>
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                          scen.portfolioPnlUsd >= 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {scen.portfolioPnlUsd >= 0 ? '+' : ''}${scen.portfolioPnlUsd.toLocaleString()} ({scen.portfolioPnlPct}%)
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-400 font-sans">{scen.description}</p>

                      <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono bg-[#0c101c] p-2 rounded border border-[#182033]">
                        <div>Spot: <strong className="text-white">{scen.shocks.spotShockPct}%</strong></div>
                        <div>Vol: <strong className="text-amber-400">+{scen.shocks.volShockPts}pts</strong></div>
                        <div>Rates: <strong className="text-sky-400">{scen.shocks.ratesShockBps}bps</strong></div>
                        <div>Credit: <strong className="text-rose-400">+{scen.shocks.creditShockBps}bps</strong></div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono pt-1 text-slate-500">
                        <span>Period: <strong className="text-slate-300">{scen.historicalPeriod}</strong></span>
                        {scen.marginCallTriggered && (
                          <span className="text-rose-400 font-bold">
                            ⚠️ Margin Call: ${scen.capitalShortfallUsd.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: WHAT-IF INCREMENTAL MARGIN & TRADE SIMULATOR      */}
        {/* ========================================================= */}
        {state.activeSubTab === 'WHAT_IF_SIMULATOR' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Left Column: Trade Staging Form */}
              <div className="lg:col-span-5 bg-[#101524] border border-[#1e273c] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-[#1b2336] pb-2">
                  <span className="text-xs font-mono font-bold text-amber-400 uppercase">Stage Pre-Trade OTC Order</span>
                  <span className="text-[10px] text-slate-400 font-mono">Real-time ΔSIMM</span>
                </div>

                <div className="space-y-2.5 text-xs font-mono">
                  {/* Underlier & Class */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Underlying Asset</label>
                      <select
                        value={whatIfUnderlier}
                        onChange={(e) => handleWhatIfChange({ underlier: e.target.value })}
                        className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none"
                      >
                        <option value="BTC/USD">BTC/USD</option>
                        <option value="ETH/USD">ETH/USD</option>
                        <option value="SOL/USD">SOL/USD</option>
                        <option value="USD SOFR">USD SOFR</option>
                        <option value="CDX NA IG">CDX NA IG</option>
                        <option value="AAPL">AAPL</option>
                        <option value="EUR/USD">EUR/USD</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Asset Class</label>
                      <select
                        value={whatIfAssetClass}
                        onChange={(e) => handleWhatIfChange({ assetClass: e.target.value as any })}
                        className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none"
                      >
                        <option value="CRYPTO">CRYPTO</option>
                        <option value="RATES">RATES</option>
                        <option value="CREDIT">CREDIT</option>
                        <option value="EQUITY">EQUITY</option>
                        <option value="FX">FX</option>
                      </select>
                    </div>
                  </div>

                  {/* Side & Notional */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Order Direction</label>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => handleWhatIfChange({ side: 'BUY' })}
                          className={`py-1 rounded font-bold transition ${
                            whatIfSide === 'BUY'
                              ? 'bg-emerald-600 text-white shadow'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          BUY
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWhatIfChange({ side: 'SELL' })}
                          className={`py-1 rounded font-bold transition ${
                            whatIfSide === 'SELL'
                              ? 'bg-rose-600 text-white shadow'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          SELL
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Notional ($M USD)</label>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        value={whatIfNotionalMm}
                        onChange={(e) => handleWhatIfChange({ notionalMm: Number(e.target.value) })}
                        className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none font-bold"
                      />
                    </div>
                  </div>

                  {/* Counterparty & Maturity */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Clearing Broker</label>
                      <select
                        value={whatIfCounterparty}
                        onChange={(e) => handleWhatIfChange({ counterparty: e.target.value as any })}
                        className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none"
                      >
                        <option value="GOLDMAN_SACHS">Goldman Sachs</option>
                        <option value="JPMORGAN">J.P. Morgan</option>
                        <option value="CITADEL_SECURITIES">Citadel Securities</option>
                        <option value="MORGAN_STANLEY">Morgan Stanley</option>
                        <option value="BINANCE_INSTITUTIONAL">Binance Prime</option>
                        <option value="WINTERMUTE">Wintermute</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Tenor (Months)</label>
                      <select
                        value={whatIfMaturityMonths}
                        onChange={(e) => handleWhatIfChange({ maturityMonths: Number(e.target.value) })}
                        className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none"
                      >
                        <option value={1}>1 Month (Spot-Forward)</option>
                        <option value={3}>3 Months</option>
                        <option value={6}>6 Months</option>
                        <option value={12}>12 Months (1 Year)</option>
                        <option value={60}>60 Months (5 Years)</option>
                      </select>
                    </div>
                  </div>

                  {/* Strike Price */}
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Option Strike / Rate Level</label>
                    <input
                      type="number"
                      value={whatIfStrike}
                      onChange={(e) => handleWhatIfChange({ strike: Number(e.target.value) })}
                      className="w-full bg-[#151c2d] border border-[#242f47] rounded p-1.5 text-white outline-none font-bold"
                    />
                  </div>

                  {/* Commit Action */}
                  <button
                    onClick={handleCommitWhatIf}
                    className="w-full mt-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black font-mono text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                  >
                    <i className="fa-solid fa-file-contract"></i>
                    <span>EXECUTE &amp; COMMIT TO MARS PORTFOLIO</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Incremental Impact & Analytics */}
              <div className="lg:col-span-7 bg-[#101524] border border-[#1e273c] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-[#1b2336] pb-2">
                  <span className="text-xs font-mono font-bold text-white uppercase">Pre-Trade Incremental Impact (ΔSIMM &amp; ΔXVA)</span>
                  <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded ${
                    state.whatIfResult.isMarginHedging
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}>
                    {state.whatIfResult.isMarginHedging ? '✓ CAPITAL HEDGING (MARGIN SAVINGS)' : '⚠️ MARGIN CONSUMING (INCREASES IM)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                  {/* Delta SIMM Box */}
                  <div className="bg-[#141a29] p-3 rounded-xl border border-[#20293d] space-y-2">
                    <div className="text-[10px] text-slate-400">INCREMENTAL ISDA SIMM (ΔIM)</div>
                    <div className={`text-xl font-bold tabular-nums ${
                      state.whatIfResult.deltaImUsd <= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {state.whatIfResult.deltaImUsd <= 0 ? '-' : '+'}${Math.abs(state.whatIfResult.deltaImUsd).toLocaleString()} USD
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#1d263b] text-slate-400">
                      <span>Current: ${(state.whatIfResult.currentTotalImUsd / 1000000).toFixed(2)}M</span>
                      <span>Post-Trade: <strong className="text-white">${(state.whatIfResult.newTotalImUsd / 1000000).toFixed(2)}M</strong></span>
                    </div>
                  </div>

                  {/* Delta XVA Box */}
                  <div className="bg-[#141a29] p-3 rounded-xl border border-[#20293d] space-y-2">
                    <div className="text-[10px] text-slate-400">INCREMENTAL XVA IMPACT (ΔXVA)</div>
                    <div className={`text-xl font-bold tabular-nums ${
                      state.whatIfResult.deltaXvaUsd <= 0 ? 'text-emerald-400' : 'text-cyan-400'
                    }`}>
                      {state.whatIfResult.deltaXvaUsd <= 0 ? '-' : '+'}${Math.abs(state.whatIfResult.deltaXvaUsd).toLocaleString()} USD
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#1d263b] text-slate-400">
                      <span>Current: ${state.whatIfResult.currentXvaUsd.toLocaleString()}</span>
                      <span>Post-Trade: <strong className="text-white">${state.whatIfResult.newXvaUsd.toLocaleString()}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Incremental Greeks Delta */}
                <div className="bg-[#141a29] p-3 rounded-xl border border-[#20293d] space-y-2 font-mono text-xs">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Incremental Greeks Contribution (ΔGreeks)</div>
                  <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                    <div className="bg-[#0e1320] p-2 rounded border border-[#1b2336]">
                      <div className="text-[10px] text-slate-500">Δ DELTA</div>
                      <div className="text-white font-bold mt-0.5">
                        {state.whatIfResult.deltaGreeks.delta > 0 ? '+' : ''}{state.whatIfResult.deltaGreeks.delta}
                      </div>
                    </div>
                    <div className="bg-[#0e1320] p-2 rounded border border-[#1b2336]">
                      <div className="text-[10px] text-slate-500">Δ VEGA</div>
                      <div className="text-amber-400 font-bold mt-0.5">
                        ${state.whatIfResult.deltaGreeks.vega.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#0e1320] p-2 rounded border border-[#1b2336]">
                      <div className="text-[10px] text-slate-500">Δ THETA</div>
                      <div className="text-rose-400 font-bold mt-0.5">
                        ${state.whatIfResult.deltaGreeks.theta.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#0e1320] p-2 rounded border border-[#1b2336]">
                      <div className="text-[10px] text-slate-500">Δ DV01</div>
                      <div className="text-cyan-400 font-bold mt-0.5">
                        ${state.whatIfResult.deltaGreeks.dv01.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 font-mono">
                  💡 <strong>Trader Guidance:</strong> {state.whatIfResult.isMarginHedging
                    ? 'Executing this trade offsets existing portfolio directional risk, releasing capital from the ISDA SIMM collateral requirement.'
                    : 'Executing this trade concentrates portfolio directional exposure, requiring additional collateral to be posted under the CSA.'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
