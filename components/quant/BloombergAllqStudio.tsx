import React, { useState, useEffect, useMemo } from 'react';
import { bloombergAllqService } from '../../services/quant/bloombergAllqService';
import { soundService } from '../../services/system/soundService';
import { exportService } from '../../services/system/exportService';
import {
  BloombergAllqState,
  AllqSector,
  AllqDealerCode,
} from '../../types';

interface BloombergAllqStudioProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  embeddedInOneTerminal?: boolean;
}

export const BloombergAllqStudio: React.FC<BloombergAllqStudioProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  embeddedInOneTerminal = false,
}) => {
  const [state, setState] = useState<BloombergAllqState>(bloombergAllqService.getState());
  const [showRfqModal, setShowRfqModal] = useState<boolean>(false);
  const [rfqSide, setRfqSide] = useState<'BUY' | 'SELL' | 'TWO_WAY'>('BUY');
  const [rfqSizeMm, setRfqSizeMm] = useState<number>(25);
  const [selectedDealersForRfq, setSelectedDealersForRfq] = useState<AllqDealerCode[]>([
    'GSCO',
    'JPMS',
    'MSCO',
    'CITA',
    'JNST',
  ]);
  const [runInputText, setRunInputText] = useState<string>('GSCO RUN: US10Y 99.45 / 99.47 50x50 FIRM');
  const [runInputDealer, setRunInputDealer] = useState<AllqDealerCode>('GSCO');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  useEffect(() => {
    const unsub = bloombergAllqService.subscribe(setState);
    return unsub;
  }, []);

  const selectedSec = useMemo(() => {
    return state.securities.find((s) => s.id === state.selectedSecurityId) || state.securities[0];
  }, [state.securities, state.selectedSecurityId]);

  const filteredQuotes = useMemo(() => {
    return state.quotes.filter((q) => {
      const matchSec = q.securityId === selectedSec.id;
      const matchDealer = state.filterDealer === 'ALL' || q.dealerCode === state.filterDealer;
      return matchSec && matchDealer;
    });
  }, [state.quotes, selectedSec.id, state.filterDealer]);

  const filteredAxes = useMemo(() => {
    return state.axes.filter((a) => {
      const matchSector =
        state.filterSector === 'ALL' ||
        state.securities.find((s) => s.id === a.securityId)?.sector === state.filterSector;
      const matchDealer = state.filterDealer === 'ALL' || a.dealerCode === state.filterDealer;
      return matchSector && matchDealer;
    });
  }, [state.axes, state.filterSector, state.filterDealer, state.securities]);

  const bvalInfo = useMemo(() => {
    return state.bvalEvaluations[selectedSec.id] || {
      securityId: selectedSec.id,
      ticker: selectedSec.ticker,
      evaluatedMidPrice: selectedSec.bvalPrice,
      evaluatedYield: selectedSec.bvalYield || 4.32,
      priceQualityIndicator: selectedSec.bvalPqi,
      confidenceIntervalBps: 0.5,
      observableTradesCount: 312,
      comparablesCount: 12,
      curveFitMethod: 'NELSON_SIEGEL',
      regulatoryAuditId: `BVAL-${selectedSec.ticker}-AUDIT`,
      evaluatedTimestamp: '11:42:00 EST',
    };
  }, [state.bvalEvaluations, selectedSec]);

  const activeRfq = state.activeRfqs[0] || null;

  const handleLaunchRfq = () => {
    if (selectedDealersForRfq.length === 0) return;
    bloombergAllqService.launchRfq({
      securityId: selectedSec.id,
      side: rfqSide,
      quantityMm: rfqSizeMm,
      selectedDealers: selectedDealersForRfq,
    });
    setShowRfqModal(false);
  };

  const handleExecuteRfq = (rfqId: string, dealerCode?: AllqDealerCode) => {
    bloombergAllqService.executeRfq(rfqId, dealerCode);
  };

  const handleCancelRfq = (rfqId: string) => {
    bloombergAllqService.cancelRfq(rfqId);
  };

  const handleAddRunSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!runInputText.trim()) return;
    bloombergAllqService.parseAndAddRunSheet(runInputText, runInputDealer);
    setRunInputText('');
  };

  const allDealerCodes: AllqDealerCode[] = [
    'GSCO',
    'MSCO',
    'JPMS',
    'CITA',
    'JNST',
    'BARA',
    'DB',
    'BNPP',
    'UBS',
    'WINT',
  ];

  const handleExportCsv = () => {
    soundService.playClick();
    const headers = [
      'Quote ID',
      'Security Ticker',
      'Dealer Code',
      'Dealer Name',
      'Bid Price',
      'Bid Yield (%)',
      'Bid Size (MM)',
      'Ask Price',
      'Ask Yield (%)',
      'Ask Size (MM)',
      'Mid Price',
      'Spread (bps)',
      'Is Axe',
      'Timestamp',
    ];
    const rows = state.quotes.map(q => {
      const sec = state.securities.find(s => s.id === q.securityId);
      const midPrice = ((q.bidPrice + q.askPrice) / 2).toFixed(4);
      return [
        q.id,
        sec?.ticker || 'UNKNOWN',
        q.dealerCode,
        q.dealerName,
        q.bidPrice,
        q.bidYield ?? '',
        q.bidSizeMm,
        q.askPrice,
        q.askYield ?? '',
        q.askSizeMm,
        midPrice,
        q.spreadBps,
        q.hasAxe ? 'YES' : 'NO',
        q.quoteTime,
      ];
    });
    const success = exportService.exportToCsv(`ALLQ_Quotes_${Date.now()}`, headers, rows);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('Quotes & Dealer Matrix CSV Exported');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleExportJson = () => {
    soundService.playClick();
    const data = {
      exportTimestamp: new Date().toISOString(),
      source: 'Bloomberg ALLQ Runs & Quotes Matrix',
      selectedSecurity: selectedSec,
      quotesCount: state.quotes.length,
      quotes: state.quotes,
      axesCount: state.axes.length,
      axes: state.axes,
      bvalEvaluation: bvalInfo,
      activeRfqs: state.activeRfqs,
    };
    const success = exportService.exportToJson(`ALLQ_Liquidity_Matrix_${Date.now()}`, data);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast('ALLQ Liquidity Matrix JSON Exported');
      setTimeout(() => setExportToast(null), 3000);
    }
    setIsExportMenuOpen(false);
  };

  const handleCopyFixRfq = async () => {
    soundService.playClick();
    const records = state.quotes.slice(0, 10).map(q => ({
      id: q.id,
      symbol: selectedSec.ticker,
      side: '1',
      qty: q.bidSizeMm * 1000000,
      price: q.bidPrice,
      dealer: q.dealerCode,
    }));
    const success = await exportService.copyFixLogToClipboard(records);
    if (success) {
      soundService.playOrderPlaced();
      setExportToast(`FIX 4.4 RFQ/IOI Logs (${records.length} quotes) Copied!`);
      setTimeout(() => setExportToast(null), 3500);
    }
    setIsExportMenuOpen(false);
  };

  return (
    <div className="flex flex-col h-full bg-[#0b0e14] text-[#d1d5db] font-sans selection:bg-amber-500/30 overflow-hidden relative">
      {/* Toast Alert */}
      {exportToast && (
        <div className="fixed top-14 right-6 z-50 bg-emerald-950/95 border border-emerald-500 text-emerald-200 px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 font-mono text-xs animate-fadeIn backdrop-blur-md">
          <i className="fa-solid fa-circle-check text-emerald-400 text-sm"></i>
          <span>{exportToast}</span>
        </div>
      )}

      {/* Top Bloomberg Terminal Bar */}
      <div className="flex flex-wrap items-center justify-between border-b border-[#242b3b] bg-[#121620] px-3 py-2 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono font-bold">
            <span className="bg-amber-500 text-black px-1.5 py-0.5 rounded text-[11px] font-black tracking-wider">
              ALLQ &lt;GO&gt;
            </span>
            <span className="text-amber-400 font-semibold tracking-wide">
              BLOOMBERG ALL QUOTES &amp; MULTI-DEALER RUN MATRIX
            </span>
            <span className="text-[10px] bg-sky-500/20 text-sky-300 px-1.5 py-0.5 rounded font-mono font-bold">
              PHASE 35
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 border-l border-[#242b3b] pl-3 text-gray-400">
            <span className="text-gray-300 font-semibold">{selectedSec.ticker}</span>
            <span className="text-gray-400 truncate max-w-[200px]">{selectedSec.name}</span>
            <span className="bg-[#1f2737] text-gray-300 px-1.5 py-0.2 rounded font-mono text-[10px]">
              {selectedSec.sector}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Streaming ticker badge */}
          <button
            onClick={() => bloombergAllqService.toggleAutoStreaming()}
            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-mono transition ${
              state.isAutoStreaming
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400 hover:bg-emerald-900/50'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-400 hover:bg-rose-900/50'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                state.isAutoStreaming ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
            />
            {state.isAutoStreaming ? 'STREAMING 2.8s' : 'STREAM PAUSED'}
          </button>

          {/* Institutional Export Menu */}
          <div className="relative">
            <button
              onClick={() => {
                soundService.playClick();
                setIsExportMenuOpen(!isExportMenuOpen);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#171f2e] hover:bg-[#202b3f] text-cyan-300 border border-[#2b3a54] font-mono text-xs transition"
              title="Export Multi-Dealer Quotes and Axes"
            >
              <i className="fa-solid fa-download text-[10px] text-cyan-400" />
              <span>EXPORT</span>
              <i className={`fa-solid fa-chevron-down text-[8px] transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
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
                    Export Quotes CSV
                  </span>
                  <span className="text-[10px] text-slate-500">.csv</span>
                </button>

                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-file-code text-sky-400"></i>
                    Export Matrix JSON
                  </span>
                  <span className="text-[10px] text-slate-500">.json</span>
                </button>

                <button
                  onClick={handleCopyFixRfq}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#1a2336] transition text-left"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-clipboard text-amber-400"></i>
                    Copy FIX 4.4 IOI Log
                  </span>
                  <span className="text-[10px] text-amber-500/80 font-bold">FIX</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick RFQ Button */}
          <button
            onClick={() => {
              setShowRfqModal(true);
              soundService.playClick();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-mono font-bold text-xs shadow-sm transition"
          >
            <i className="fa-solid fa-paper-plane text-[10px]" />
            <span>LAUNCH RFQ &lt;GO&gt;</span>
          </button>

          {/* Terminal Links */}
          {!embeddedInOneTerminal && onOpenOneTerminal && (
            <button
              onClick={onOpenOneTerminal}
              className="px-2 py-1 bg-[#1a2130] hover:bg-[#253047] text-sky-300 border border-[#2e3b52] rounded text-xs font-mono transition flex items-center gap-1"
            >
              <i className="fa-solid fa-terminal text-[10px]" />
              <span>TERMINAL</span>
            </button>
          )}

          {onBackToTrade && (
            <button
              onClick={onBackToTrade}
              className="px-2 py-1 bg-[#1a2130] hover:bg-[#253047] text-gray-300 border border-[#2e3b52] rounded text-xs font-mono transition flex items-center gap-1"
            >
              <i className="fa-solid fa-arrow-left text-[10px]" />
              <span>{embeddedInOneTerminal ? 'DESK (F1)' : 'EXIT'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Security Selector & Market Strip */}
      <div className="bg-[#0f131c] border-b border-[#242b3b] px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Yellow Keys Sectors */}
        <div className="flex items-center gap-1 overflow-x-auto py-0.5">
          <span className="text-[10px] font-mono text-gray-500 uppercase mr-1">SECTORS:</span>
          {(['ALL', 'GOVT', 'CORP', 'CURNCY', 'CRYPTO', 'CMDTY'] as const).map((sector) => (
            <button
              key={sector}
              onClick={() => bloombergAllqService.setSectorFilter(sector)}
              className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold transition ${
                state.filterSector === sector
                  ? 'bg-amber-500 text-black shadow-sm'
                  : 'bg-[#181f2c] text-amber-300/80 hover:bg-[#232c3f] border border-amber-500/20'
              }`}
            >
              &lt;{sector}&gt;
            </button>
          ))}
        </div>

        {/* Selected Security Metric Highlights */}
        <div className="flex items-center gap-4 font-mono text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">CBBT COMPOSITE:</span>
            <span className="text-emerald-400 font-bold text-sm">
              {selectedSec.cbbtPrice.toLocaleString(undefined, {
                minimumFractionDigits: selectedSec.cbbtPrice > 1000 ? 1 : 3,
              })}
            </span>
            <span className="text-[10px] bg-[#1f2737] text-gray-300 px-1 py-0.2 rounded">
              +{selectedSec.cbbtSpreadBps} bps
            </span>
          </div>

          <div className="flex items-center gap-1.5 border-l border-[#242b3b] pl-3">
            <span className="text-gray-400">BVAL EVALUATED:</span>
            <span className="text-sky-300 font-bold text-sm">
              {selectedSec.bvalPrice.toLocaleString(undefined, {
                minimumFractionDigits: selectedSec.bvalPrice > 1000 ? 1 : 3,
              })}
            </span>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1 py-0.2 rounded font-bold">
              PQI {selectedSec.bvalPqi}/10
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 border-l border-[#242b3b] pl-3">
            <span className="text-gray-400">NET CHG:</span>
            <span
              className={`font-bold ${
                selectedSec.netChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {selectedSec.netChangePct >= 0 ? '+' : ''}
              {selectedSec.netChangePct}%
            </span>
          </div>
        </div>
      </div>

      {/* Instrument Switcher Tabs Strip */}
      <div className="bg-[#121620] border-b border-[#242b3b] px-3 py-1.5 flex items-center gap-1 overflow-x-auto text-xs">
        <span className="text-[10px] font-mono text-gray-500 uppercase mr-1">WATCHLIST:</span>
        {state.securities
          .filter((s) => state.filterSector === 'ALL' || s.sector === state.filterSector)
          .map((sec) => (
            <button
              key={sec.id}
              onClick={() => bloombergAllqService.setSelectedSecurity(sec.id)}
              className={`px-2.5 py-1 rounded font-mono text-xs flex items-center gap-1.5 border transition ${
                state.selectedSecurityId === sec.id
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold'
                  : 'bg-[#181f2c] border-[#222b3d] text-gray-400 hover:text-white hover:bg-[#1f2737]'
              }`}
            >
              <span>{sec.ticker}</span>
              <span className="text-[10px] text-gray-400">
                {sec.cbbtPrice > 1000 ? Math.round(sec.cbbtPrice) : sec.cbbtPrice}
              </span>
            </button>
          ))}
      </div>

      {/* Main Studio Navigation Tabs */}
      <div className="bg-[#0e121a] border-b border-[#242b3b] px-3 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2">
          {[
            { id: 'ALL_QUOTES', label: 'ALLQ (QUOTES RUNS)', icon: 'fa-table-list', code: 'ALLQ <GO>' },
            { id: 'AXES_IOI', label: 'AXES & IOI MATRIX', icon: 'fa-bullseye', code: 'AXES <GO>' },
            { id: 'BVAL_EVAL', label: 'BVAL EVALUATED PRICING', icon: 'fa-chart-area', code: 'BVAL <GO>' },
            { id: 'RFQ_BLOTTER', label: 'RFQ EXECUTION BLOTTER', icon: 'fa-paper-plane', code: 'RFQ <GO>' },
            { id: 'RUN_PARSER', label: 'IB RUN SHEET PARSER', icon: 'fa-receipt', code: 'RUNS <GO>' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => bloombergAllqService.setActiveTab(tab.id as BloombergAllqState['activeTab'])}
              className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-bold transition ${
                state.activeTab === tab.id
                  ? 'border-amber-400 text-amber-400 bg-amber-400/5'
                  : 'border-transparent text-gray-400 hover:text-gray-200 hover:bg-[#151a24]'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-xs`} />
              <span>{tab.label}</span>
              <span className="text-[9px] text-gray-400 font-mono">[{tab.code}]</span>
            </button>
          ))}
        </div>

        {/* Dealer Filter Dropdown */}
        <div className="flex items-center gap-1.5 py-1">
          <span className="text-[10px] text-gray-500">DEALER:</span>
          <select
            value={state.filterDealer}
            onChange={(e) =>
              bloombergAllqService.setDealerFilter(e.target.value as BloombergAllqState['filterDealer'])
            }
            className="bg-[#181f2c] border border-[#283347] text-amber-300 text-xs rounded px-2 py-0.5 font-mono focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">ALL DEALERS (10)</option>
            {allDealerCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-3 bg-[#0b0e14]">
        {/* TAB 1: ALL QUOTES RUN MATRIX */}
        {state.activeTab === 'ALL_QUOTES' && (
          <div className="space-y-3">
            {/* Security Top Summary Card */}
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <div className="text-gray-400 font-mono text-[10px]">TICKER / CUSIP</div>
                <div className="font-mono font-bold text-white text-sm">{selectedSec.ticker}</div>
                <div className="text-[10px] text-gray-400">{selectedSec.benchmarkSecurity}</div>
              </div>
              <div>
                <div className="text-gray-400 font-mono text-[10px]">CBBT MID / SPREAD</div>
                <div className="font-mono font-bold text-emerald-400 text-sm">
                  {selectedSec.cbbtPrice.toLocaleString(undefined, {
                    minimumFractionDigits: selectedSec.cbbtPrice > 1000 ? 1 : 3,
                  })}
                </div>
                <div className="text-[10px] text-gray-400">{selectedSec.cbbtSpreadBps} bps spread</div>
              </div>
              <div>
                <div className="text-gray-400 font-mono text-[10px]">BVAL EVALUATED PRICE</div>
                <div className="font-mono font-bold text-sky-400 text-sm">
                  {selectedSec.bvalPrice.toLocaleString(undefined, {
                    minimumFractionDigits: selectedSec.bvalPrice > 1000 ? 1 : 3,
                  })}
                </div>
                <div className="text-[10px] text-emerald-400 font-mono">
                  PQI {selectedSec.bvalPqi}/10 Quality
                </div>
              </div>
              <div>
                <div className="text-gray-400 font-mono text-[10px]">COUPON / MATURITY</div>
                <div className="font-mono font-bold text-gray-200">
                  {selectedSec.coupon ? `${selectedSec.coupon}%` : 'N/A'}
                </div>
                <div className="text-[10px] text-gray-400">{selectedSec.maturity || 'Perpetual/Spot'}</div>
              </div>
              <div>
                <div className="text-gray-400 font-mono text-[10px]">LAST TRADE PRINT</div>
                <div className="font-mono font-bold text-gray-200">
                  {selectedSec.lastTradePrice || selectedSec.cbbtPrice}
                </div>
                <div className="text-[10px] text-gray-400 font-mono">{selectedSec.lastTradeTime}</div>
              </div>
              <div className="flex flex-col justify-center">
                <button
                  onClick={() => {
                    setShowRfqModal(true);
                    soundService.playClick();
                  }}
                  className="w-full py-1.5 px-2 bg-amber-500 hover:bg-amber-400 text-black font-mono font-bold rounded text-xs transition flex items-center justify-center gap-1.5"
                >
                  <i className="fa-solid fa-paper-plane text-[10px]" />
                  <span>REQUEST FOR QUOTE</span>
                </button>
              </div>
            </div>

            {/* Contributed Quotes Table */}
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg overflow-hidden">
              <div className="bg-[#151a26] border-b border-[#242b3b] px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-amber-400">
                    CONTRIBUTED DEALER QUOTES ({filteredQuotes.length})
                  </span>
                  <span className="text-[10px] text-gray-400 font-mono">
                    Real-time streaming indicative &amp; firm dealer books
                  </span>
                </div>
                <div className="text-[11px] font-mono text-gray-400">
                  Prices in {selectedSec.currency} | Size in $MM
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#0f131c] text-gray-400 text-[11px] uppercase border-b border-[#242b3b]">
                    <tr>
                      <th className="py-2 px-3">Dealer</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3 text-right">Bid Size ($M)</th>
                      <th className="py-2 px-3 text-right text-emerald-400">Bid Price</th>
                      <th className="py-2 px-3 text-right text-rose-400">Ask Price</th>
                      <th className="py-2 px-3 text-right">Ask Size ($M)</th>
                      <th className="py-2 px-3 text-right">Spread (bps)</th>
                      <th className="py-2 px-3 text-center">Status</th>
                      <th className="py-2 px-3 text-center">Axe</th>
                      <th className="py-2 px-3 text-center">Time</th>
                      <th className="py-2 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2535]">
                    {filteredQuotes.map((q) => {
                      return (
                        <tr
                          key={q.id}
                          className="hover:bg-[#161c28] transition-colors group"
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <span className="bg-[#1d2537] text-amber-300 font-bold px-1.5 py-0.5 rounded text-[10px]">
                                {q.dealerCode}
                              </span>
                              <span className="text-gray-300 font-semibold">{q.dealerName}</span>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`text-[9px] px-1 py-0.2 rounded font-bold ${
                                q.tier === 'TIER_1_PRIMARY'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : q.tier === 'ELECTRONIC_MM'
                                  ? 'bg-purple-500/20 text-purple-300'
                                  : 'bg-gray-500/20 text-gray-300'
                              }`}
                            >
                              {q.tier === 'TIER_1_PRIMARY'
                                ? 'TIER-1'
                                : q.tier === 'ELECTRONIC_MM'
                                ? 'E-MM'
                                : 'REGIONAL'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-gray-300">{q.bidSizeMm}M</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-400 text-sm">
                            {q.bidPrice.toLocaleString(undefined, {
                              minimumFractionDigits: q.bidPrice > 1000 ? 1 : 3,
                            })}
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-rose-400 text-sm">
                            {q.askPrice.toLocaleString(undefined, {
                              minimumFractionDigits: q.askPrice > 1000 ? 1 : 3,
                            })}
                          </td>
                          <td className="py-2 px-3 text-right text-gray-300">{q.askSizeMm}M</td>
                          <td className="py-2 px-3 text-right text-gray-300">
                            +{q.spreadBps.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                                q.isFirm
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              }`}
                            >
                              {q.isFirm ? 'FIRM' : 'INDICATIVE'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            {q.hasAxe ? (
                              <span className="bg-amber-500 text-black px-1.5 py-0.2 rounded text-[9px] font-bold">
                                AXE
                              </span>
                            ) : (
                              <span className="text-gray-600">-</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center text-gray-400 text-[10px]">
                            {q.quoteTime}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              onClick={() => {
                                setSelectedDealersForRfq([q.dealerCode]);
                                setShowRfqModal(true);
                                soundService.playClick();
                              }}
                              className="px-2 py-1 bg-[#1f2738] hover:bg-amber-500 hover:text-black text-amber-300 rounded text-[10px] font-bold transition"
                            >
                              RFQ DEALER
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AXES & IOI MATRIX */}
        {state.activeTab === 'AXES_IOI' && (
          <div className="space-y-3">
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242b3b] pb-2 mb-3 text-xs">
                <div>
                  <h3 className="font-mono font-bold text-amber-400 text-sm">
                    INSTITUTIONAL DEALER AXE &amp; INDICATION OF INTEREST (IOI) BOARD
                  </h3>
                  <p className="text-gray-400 text-[11px] font-mono">
                    Direct buy/sell inventory axes from Tier-1 market makers offering liquidity incentives &amp; inside-spread concessions
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-gray-400">TOTAL AXES:</span>
                  <span className="bg-amber-500/20 text-amber-300 font-mono font-bold px-2 py-0.5 rounded text-xs">
                    {filteredAxes.length} ACTIVE
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAxes.map((axe) => {
                  return (
                    <div
                      key={axe.id}
                      className="bg-[#151b27] border border-[#242d3e] rounded-lg p-3 hover:border-amber-500/50 transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-[#1e273a] text-amber-300 font-mono font-bold px-1.5 py-0.5 rounded text-[10px]">
                              {axe.dealerCode}
                            </span>
                            <span className="text-white font-mono font-bold text-xs">{axe.ticker}</span>
                          </div>
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              axe.direction === 'BUY_AXE'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {axe.direction === 'BUY_AXE' ? 'BUY AXE (DEALER BUYS)' : 'SELL AXE (DEALER SELLS)'}
                          </span>
                        </div>

                        <div className="text-[11px] text-gray-400 mb-2 font-mono">{axe.dealerName}</div>

                        <div className="bg-[#0e121a] rounded p-2 border border-[#1e2535] space-y-1 text-xs font-mono mb-2">
                          <div className="flex justify-between">
                            <span className="text-gray-400">Axe Size:</span>
                            <span className="text-white font-bold">${axe.axeSizeMm}M Notional</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Target Price:</span>
                            <span className="text-amber-400 font-bold">
                              {axe.targetPrice.toLocaleString(undefined, {
                                minimumFractionDigits: axe.targetPrice > 1000 ? 1 : 3,
                              })}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Concession:</span>
                            <span className="text-emerald-400 font-bold">{axe.concessionBps} bps</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Flow Origin:</span>
                            <span className="text-sky-300 font-bold">{axe.ioiType} FLOW</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Time to Expire:</span>
                            <span className="text-gray-300 font-bold">{axe.validUntil}</span>
                          </div>
                        </div>

                        <div className="text-[10px] text-gray-400 italic mb-3">"{axe.notes}"</div>
                      </div>

                      <button
                        onClick={() => {
                          const sec = state.securities.find((s) => s.id === axe.securityId);
                          if (sec) {
                            bloombergAllqService.setSelectedSecurity(sec.id);
                          }
                          setRfqSide(axe.direction === 'BUY_AXE' ? 'SELL' : 'BUY');
                          setRfqSizeMm(axe.axeSizeMm);
                          setSelectedDealersForRfq([axe.dealerCode]);
                          setShowRfqModal(true);
                          soundService.playClick();
                        }}
                        className="w-full py-1.5 bg-[#1d2638] hover:bg-amber-500 hover:text-black text-amber-300 font-mono font-bold text-xs rounded transition flex items-center justify-center gap-1.5"
                      >
                        <i className="fa-solid fa-bolt text-[10px]" />
                        <span>INTERACT WITH AXE</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BVAL EVALUATED PRICING */}
        {state.activeTab === 'BVAL_EVAL' && (
          <div className="space-y-3">
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242b3b] pb-2 mb-3 text-xs">
                <div>
                  <h3 className="font-mono font-bold text-amber-400 text-sm">
                    BLOOMBERG VALUATION SERVICE (BVAL) ENGINE &amp; AUDIT TRAIL
                  </h3>
                  <p className="text-gray-400 text-[11px] font-mono">
                    Independent, auditable, regulatory-grade consensus mark-to-market pricing for {selectedSec.ticker}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-gray-400">AUDIT ID:</span>
                  <span className="bg-[#1e2536] text-sky-300 font-mono font-bold px-2 py-0.5 rounded text-xs border border-[#2a3449]">
                    {bvalInfo.regulatoryAuditId}
                  </span>
                </div>
              </div>

              {/* BVAL Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                <div className="bg-[#151a26] border border-[#242c3e] rounded-lg p-3">
                  <div className="text-[10px] font-mono text-gray-400 uppercase">Evaluated Fair Value</div>
                  <div className="text-xl font-mono font-bold text-emerald-400 mt-1">
                    {bvalInfo.evaluatedMidPrice.toLocaleString(undefined, {
                      minimumFractionDigits: bvalInfo.evaluatedMidPrice > 1000 ? 1 : 3,
                    })}
                  </div>
                  <div className="text-[10px] font-mono text-gray-400 mt-1">
                    Yield: {bvalInfo.evaluatedYield ? `${bvalInfo.evaluatedYield}%` : 'N/A'}
                  </div>
                </div>

                <div className="bg-[#151a26] border border-[#242c3e] rounded-lg p-3">
                  <div className="text-[10px] font-mono text-gray-400 uppercase">Price Quality Indicator (PQI)</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xl font-mono font-bold text-sky-400">{bvalInfo.priceQualityIndicator} / 10</span>
                    <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded">
                      TIER 1 LIQUID
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-gray-400 mt-1">
                    High transparency direct observation
                  </div>
                </div>

                <div className="bg-[#151a26] border border-[#242c3e] rounded-lg p-3">
                  <div className="text-[10px] font-mono text-gray-400 uppercase">Confidence Interval (95%)</div>
                  <div className="text-xl font-mono font-bold text-amber-400 mt-1">
                    ±{bvalInfo.confidenceIntervalBps} bps
                  </div>
                  <div className="text-[10px] font-mono text-gray-400 mt-1">
                    Spread bandwidth: 0.00{bvalInfo.confidenceIntervalBps * 2}
                  </div>
                </div>

                <div className="bg-[#151a26] border border-[#242c3e] rounded-lg p-3">
                  <div className="text-[10px] font-mono text-gray-400 uppercase">Algorithmic Curve Model</div>
                  <div className="text-sm font-mono font-bold text-white mt-1">
                    {bvalInfo.curveFitMethod}
                  </div>
                  <div className="text-[10px] font-mono text-emerald-400 mt-1">
                    {bvalInfo.observableTradesCount} Trades | {bvalInfo.comparablesCount} Comps
                  </div>
                </div>
              </div>

              {/* BVAL Waterfall Methodology */}
              <div className="bg-[#0e121a] border border-[#1e2535] rounded-lg p-3 text-xs font-mono space-y-2">
                <div className="text-amber-300 font-bold text-xs uppercase flex items-center gap-1.5">
                  <i className="fa-solid fa-layer-group text-[11px]" />
                  <span>BVAL Evaluation Waterfall &amp; Pricing Mechanics</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-gray-300 text-[11px]">
                  <div className="bg-[#141924] p-2.5 rounded border border-[#222b3d]">
                    <div className="font-bold text-sky-400 mb-1">1. Direct Market Observation</div>
                    <p className="text-gray-400">
                      Aggregates real-time trade prints from TRACE, DTCC, CME, and direct dealer runs, weighted by recency and volume size.
                    </p>
                  </div>
                  <div className="bg-[#141924] p-2.5 rounded border border-[#222b3d]">
                    <div className="font-bold text-sky-400 mb-1">2. Relative Value &amp; Curve Fitting</div>
                    <p className="text-gray-400">
                      Constructs calibrated Nelson-Siegel-Svensson spline curves against benchmark sovereign and swap reference curves to price off-the-run tenors.
                    </p>
                  </div>
                  <div className="bg-[#141924] p-2.5 rounded border border-[#222b3d]">
                    <div className="font-bold text-sky-400 mb-1">3. Liquidity &amp; Spread Penalty</div>
                    <p className="text-gray-400">
                      Adjusts price for dealer bid-ask dispersion, historical market depth, and credit rating migrations for institutional audit compliance.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RFQ BLOTTER */}
        {state.activeTab === 'RFQ_BLOTTER' && (
          <div className="space-y-3">
            {/* Active RFQ Card */}
            {activeRfq ? (
              <div className="bg-[#121620] border-2 border-amber-500/60 rounded-lg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242b3b] pb-2 mb-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="bg-amber-500 text-black font-mono font-bold px-2 py-0.5 rounded text-xs">
                      LIVE RFQ: {activeRfq.rfqNumber}
                    </span>
                    <span className="text-white font-mono font-bold text-sm">{activeRfq.ticker}</span>
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                        activeRfq.side === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {activeRfq.side} ${activeRfq.quantityMm}M
                    </span>
                  </div>

                  {/* Countdown Timer */}
                  <div className="flex items-center gap-3 font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-400 text-xs">TIME REMAINING:</span>
                      <span
                        className={`text-sm font-bold px-2 py-0.5 rounded ${
                          activeRfq.timeRemainingSeconds <= 10
                            ? 'bg-rose-500/30 text-rose-300 animate-pulse'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {activeRfq.timeRemainingSeconds}s
                      </span>
                    </div>

                    <button
                      onClick={() => handleCancelRfq(activeRfq.id)}
                      className="px-2 py-1 bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 rounded text-xs transition"
                    >
                      CANCEL RFQ
                    </button>
                  </div>
                </div>

                {/* Streaming Quotes received from dealers */}
                <div className="space-y-2 mb-4">
                  <div className="text-xs font-mono font-bold text-gray-300">
                    DEALER RESPONSES ({activeRfq.responses.length} / {activeRfq.selectedDealers.length})
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {activeRfq.responses.map((resp) => {
                      const isBest = resp.status === 'BEST_QUOTE';
                      return (
                        <div
                          key={resp.id}
                          className={`p-2.5 rounded border font-mono text-xs transition ${
                            isBest
                              ? 'bg-emerald-950/30 border-emerald-500 text-emerald-200 shadow-md ring-1 ring-emerald-500/50'
                              : resp.status === 'PASSED'
                              ? 'bg-[#141822] border-[#222a3a] text-gray-500 opacity-60'
                              : 'bg-[#151b27] border-[#242d3e] text-gray-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-white flex items-center gap-1">
                              <span>{resp.dealerCode}</span>
                              {isBest && (
                                <span className="bg-emerald-500 text-black text-[9px] font-black px-1 rounded">
                                  BEST
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-gray-400">{resp.responseTimeMs}ms</span>
                          </div>

                          {resp.status === 'PASSED' ? (
                            <div className="text-rose-400 text-xs italic py-1">DEALER PASSED (NO QUOTE)</div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex justify-between">
                                <span className="text-gray-400">
                                  {activeRfq.side === 'BUY' ? 'Dealer Ask:' : 'Dealer Bid:'}
                                </span>
                                <span className="font-bold text-sm text-amber-300">
                                  {activeRfq.side === 'BUY'
                                    ? resp.askPrice?.toLocaleString(undefined, {
                                        minimumFractionDigits: (resp.askPrice || 0) > 1000 ? 1 : 3,
                                      })
                                    : resp.bidPrice?.toLocaleString(undefined, {
                                        minimumFractionDigits: (resp.bidPrice || 0) > 1000 ? 1 : 3,
                                      })}
                                </span>
                              </div>
                              <div className="flex justify-between text-[10px] text-gray-400">
                                <span>Spread:</span>
                                <span>+{resp.spreadBps} bps</span>
                              </div>
                            </div>
                          )}

                          {resp.status !== 'PASSED' && (
                            <button
                              onClick={() => handleExecuteRfq(activeRfq.id, resp.dealerCode)}
                              className={`w-full mt-2 py-1 rounded text-xs font-bold transition flex items-center justify-center gap-1 ${
                                isBest
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                                  : 'bg-[#1f283a] hover:bg-[#2c3952] text-gray-200'
                              }`}
                            >
                              <i className="fa-solid fa-check text-[10px]" />
                              <span>{isBest ? 'HIT BEST QUOTE' : `TRADE WITH ${resp.dealerCode}`}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Best Quote Execution Banner */}
                {activeRfq.responses.some((r) => r.status === 'BEST_QUOTE') && (
                  <div className="bg-emerald-950/40 border border-emerald-500/50 rounded p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <i className="fa-solid fa-trophy text-emerald-400 text-base" />
                      <div>
                        <div className="text-xs font-mono font-bold text-emerald-300">
                          BEST INSTITUTIONAL PRICE AVAILABLE
                        </div>
                        <div className="text-[10px] font-mono text-gray-400">
                          Straight-Through Processing (STP) trade ticket will be issued immediately
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleExecuteRfq(activeRfq.id)}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-mono font-bold text-xs rounded transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                    >
                      <i className="fa-solid fa-bolt" />
                      <span>EXECUTE ON BEST QUOTE NOW</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#121620] border border-[#242b3b] rounded-lg p-6 text-center">
                <i className="fa-solid fa-paper-plane text-gray-600 text-3xl mb-2" />
                <h4 className="text-sm font-mono font-bold text-gray-300">NO ACTIVE RFQ RUNNING</h4>
                <p className="text-xs text-gray-500 font-mono mt-1 mb-4">
                  Launch a multi-dealer Request for Quote across Wall Street Tier-1 liquidity providers
                </p>
                <button
                  onClick={() => {
                    setShowRfqModal(true);
                    soundService.playClick();
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-mono font-bold text-xs rounded transition inline-flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-plus text-xs" />
                  <span>START NEW RFQ BROADCAST</span>
                </button>
              </div>
            )}

            {/* Completed Trade Tickets Archive */}
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg overflow-hidden">
              <div className="bg-[#151a26] border-b border-[#242b3b] px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-amber-400">
                  COMPLETED STP TRADE TICKETS &amp; COMPLIANCE LOG ({state.completedTickets.length})
                </span>
                <span className="text-[10px] text-gray-400 font-mono">
                  MiFID II RTS 27/28 &amp; TRACE compliant audit repository
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#0f131c] text-gray-400 text-[11px] uppercase border-b border-[#242b3b]">
                    <tr>
                      <th className="py-2 px-3">Ticket #</th>
                      <th className="py-2 px-3">Security</th>
                      <th className="py-2 px-3">Side</th>
                      <th className="py-2 px-3 text-right">Size ($M)</th>
                      <th className="py-2 px-3 text-right">Exec Price</th>
                      <th className="py-2 px-3">Counterparty</th>
                      <th className="py-2 px-3 text-center">Execution Time</th>
                      <th className="py-2 px-3 text-center">Audit Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2535]">
                    {state.completedTickets.map((ticket) => {
                      return (
                        <tr key={ticket.id} className="hover:bg-[#161c28]">
                          <td className="py-2 px-3 font-bold text-sky-400">{ticket.rfqNumber}</td>
                          <td className="py-2 px-3 font-semibold text-white">{ticket.ticker}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                ticket.side === 'BUY'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {ticket.side}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-gray-200">${ticket.quantityMm}M</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-400">
                            {ticket.executionPrice?.toLocaleString(undefined, {
                              minimumFractionDigits: (ticket.executionPrice || 0) > 1000 ? 1 : 3,
                            })}
                          </td>
                          <td className="py-2 px-3">
                            <span className="bg-[#1f2738] text-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
                              {ticket.executedQuote?.dealerCode || 'CITA'}
                            </span>{' '}
                            <span className="text-gray-400 text-[10px]">
                              {ticket.executedQuote?.dealerName || 'Citadel Securities'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center text-gray-400 text-[10px]">
                            {ticket.executionTimestamp || ticket.createdAt}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className="bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded text-[10px] font-bold">
                              SETTLED T+0 (STP)
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: RUN SHEET PARSER */}
        {state.activeTab === 'RUN_PARSER' && (
          <div className="space-y-3">
            <div className="bg-[#121620] border border-[#242b3b] rounded-lg p-3">
              <div className="border-b border-[#242b3b] pb-2 mb-3">
                <h3 className="font-mono font-bold text-amber-400 text-sm">
                  INSTANT BLOOMBERG (IB) &amp; DEALER RUN SHEET NLP PARSER
                </h3>
                <p className="text-gray-400 text-[11px] font-mono">
                  Natural Language parser ingesting raw unstructured dealer runs from Bloomberg Chat (IB) and converting to live quotes
                </p>
              </div>

              {/* Input Form to paste raw text */}
              <form onSubmit={handleAddRunSheet} className="space-y-2 mb-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-gray-400">SENDER DEALER:</span>
                  <select
                    value={runInputDealer}
                    onChange={(e) => setRunInputDealer(e.target.value as AllqDealerCode)}
                    className="bg-[#181f2c] border border-[#283347] text-amber-300 rounded px-2 py-1 focus:outline-none"
                  >
                    {allDealerCodes.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={runInputText}
                    onChange={(e) => setRunInputText(e.target.value)}
                    placeholder="e.g. GSCO RUN: US10Y 99.45 / 99.47 50x50 FIRM"
                    className="flex-1 bg-[#0f131c] border border-[#242b3b] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-mono font-bold text-xs rounded transition flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-wand-magic-sparkles text-xs" />
                    <span>PARSE &amp; INGEST RUN</span>
                  </button>
                </div>
              </form>

              {/* Parsed Runs Table */}
              <div className="bg-[#0e121a] border border-[#1e2535] rounded-lg overflow-hidden">
                <div className="bg-[#151a26] border-b border-[#242b3b] px-3 py-2 text-xs font-mono font-bold text-gray-300">
                  EXTRACTED INSTITUTIONAL RUNS ({state.runSheetItems.length})
                </div>

                <div className="divide-y divide-[#1e2535]">
                  {state.runSheetItems.map((item) => (
                    <div key={item.id} className="p-3 hover:bg-[#131722] transition text-xs font-mono">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="bg-[#1f2738] text-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
                            {item.dealerCode}
                          </span>
                          <span className="text-white font-bold">{item.parsedTicker}</span>
                          <span className="text-emerald-400 font-bold">
                            BID: {item.parsedBid}
                          </span>
                          <span className="text-gray-500">/</span>
                          <span className="text-rose-400 font-bold">
                            ASK: {item.parsedAsk}
                          </span>
                          <span className="text-gray-300">
                            SIZE: {item.parsedSizeMm}M
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded font-bold">
                            {item.confidenceScorePct}% NLP Match
                          </span>
                          <span className="text-gray-500 text-[10px]">{item.parsedTimestamp}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-gray-400 italic bg-[#0b0e14] p-1.5 rounded border border-[#18202d]">
                        "{item.rawText}"
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RFQ Launch Modal */}
      {showRfqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#121620] border-2 border-amber-500 rounded-xl max-w-lg w-full p-4 font-mono text-xs shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#242b3b] pb-2">
              <div className="flex items-center gap-2">
                <span className="bg-amber-500 text-black px-1.5 py-0.5 rounded text-[10px] font-black">
                  RFQ &lt;GO&gt;
                </span>
                <span className="text-white font-bold text-sm">
                  LAUNCH MULTI-DEALER RFQ FOR {selectedSec.ticker}
                </span>
              </div>
              <button
                onClick={() => setShowRfqModal(false)}
                className="text-gray-400 hover:text-white text-base"
              >
                &times;
              </button>
            </div>

            {/* Side Selector */}
            <div>
              <label className="text-gray-400 text-[10px] uppercase block mb-1">Direction / Side</label>
              <div className="grid grid-cols-3 gap-2">
                {(['BUY', 'SELL', 'TWO_WAY'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setRfqSide(side)}
                    className={`py-1.5 rounded text-xs font-bold border transition ${
                      rfqSide === side
                        ? side === 'BUY'
                          ? 'bg-emerald-500 text-black border-emerald-400'
                          : side === 'SELL'
                          ? 'bg-rose-500 text-black border-rose-400'
                          : 'bg-amber-500 text-black border-amber-400'
                        : 'bg-[#181f2c] border-[#253046] text-gray-300 hover:bg-[#20293b]'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            </div>

            {/* Size in MM */}
            <div>
              <label className="text-gray-400 text-[10px] uppercase block mb-1">
                Order Notional ($MM)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={rfqSizeMm}
                  onChange={(e) => setRfqSizeMm(Number(e.target.value))}
                  className="w-28 bg-[#0b0e14] border border-[#242b3b] rounded px-3 py-1.5 text-white font-bold focus:outline-none focus:border-amber-500 text-sm"
                />
                <span className="text-gray-400">Million USD</span>
                <div className="flex gap-1 ml-auto">
                  {[5, 10, 25, 50, 100].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setRfqSizeMm(s)}
                      className="px-2 py-1 bg-[#1a2130] hover:bg-[#253047] text-gray-300 rounded text-[10px] transition"
                    >
                      {s}M
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Dealer selection checkboxes */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-gray-400 text-[10px] uppercase">
                  Select Participating Dealers ({selectedDealersForRfq.length} selected)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDealersForRfq(
                      selectedDealersForRfq.length === allDealerCodes.length ? [] : [...allDealerCodes]
                    )
                  }
                  className="text-amber-400 text-[10px] hover:underline"
                >
                  {selectedDealersForRfq.length === allDealerCodes.length
                    ? 'Clear All'
                    : 'Select All 10 Dealers'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-[#0b0e14] p-2 rounded border border-[#242b3b] max-h-36 overflow-y-auto">
                {allDealerCodes.map((d) => {
                  const isChecked = selectedDealersForRfq.includes(d);
                  return (
                    <label
                      key={d}
                      className="flex items-center gap-2 p-1 rounded hover:bg-[#161c28] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          if (isChecked) {
                            setSelectedDealersForRfq(selectedDealersForRfq.filter((x) => x !== d));
                          } else {
                            setSelectedDealersForRfq([...selectedDealersForRfq, d]);
                          }
                        }}
                        className="rounded border-gray-600 text-amber-500 focus:ring-0"
                      />
                      <span className="font-bold text-white text-[11px]">{d}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Launch Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-[#242b3b]">
              <button
                type="button"
                onClick={() => setShowRfqModal(false)}
                className="px-3 py-1.5 bg-[#181f2c] hover:bg-[#222a3d] text-gray-300 rounded text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLaunchRfq}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-xs transition flex items-center gap-1.5 shadow-md"
              >
                <i className="fa-solid fa-paper-plane text-xs" />
                <span>BROADCAST RFQ &lt;GO&gt;</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
