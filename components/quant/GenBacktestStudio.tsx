import React, { useState, useEffect, useMemo } from 'react';
import {
  SyntheticMacroRegime,
  GenBacktestState,
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface GenBacktestStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onNavigateMcp?: () => void;
  onNavigateRl?: () => void;
}

export const GenBacktestStudio: React.FC<GenBacktestStudioProps> = ({
  embedded = false,
  onOpenOneTerminal,
  onNavigateMcp,
  onNavigateRl,
}) => {
  const [state, setState] = useState<GenBacktestState | null>(null);
  const [macroRegimes, setMacroRegimes] = useState<SyntheticMacroRegime[]>([]);
  const [activeTab, setActiveTab] = useState<'RETURNS_REALITY' | 'DSR_DISTRIBUTION' | 'L3_QUEUE' | 'CPCV_FOLDS'>('RETURNS_REALITY');
  const [selectedRegimeId, setSelectedRegimeId] = useState<string>('BULL_MOMENTUM_2026');
  const [numTrialsInput, setNumTrialsInput] = useState<number>(1250);
  const [strategyNameInput, setStrategyNameInput] = useState<string>('Adaptive Mean-Reversion & Vol Breakout');
  const [symbolInput] = useState<string>('BTCUSDT');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [isQueueStepping, setIsQueueStepping] = useState<boolean>(false);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/v1/backtest/status');
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setMacroRegimes(data.macroRegimes || []);
        if (data.state?.macroRegime?.id) {
          setSelectedRegimeId(data.state.macroRegime.id);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch backtest status', e);
    }
  };

  const handleRunSimulation = async () => {
    soundService.playClick();
    setIsSimulating(true);
    try {
      const res = await fetch('/api/v1/backtest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyName: strategyNameInput,
          symbol: symbolInput,
          numTrials: numTrialsInput,
          regimeId: selectedRegimeId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        soundService.playOrderPlaced();
      }
    } catch {
      soundService.playRiskRejected();
    } finally {
      setIsSimulating(false);
    }
  };

  const handleStepQueue = async () => {
    soundService.playClick();
    setIsQueueStepping(true);
    try {
      const res = await fetch('/api/v1/backtest/queue-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        soundService.playClick();
      }
    } catch (e) {
      console.warn('Failed to step queue', e);
    } finally {
      setIsQueueStepping(false);
    }
  };

  const handleExportData = (format: 'CSV' | 'JSON') => {
    soundService.playClick();
    if (!state) return;

    if (format === 'CSV') {
      const headers = ['Bar', 'Week', 'Naive_Cumulative_PnL', 'GenLOB_Realistic_PnL', 'Benchmark_BTC_PnL', 'Drawdown_Pct'];
      const rows = state.cumulativeReturns.map((r) => [
        r.barIndex,
        r.date,
        r.naiveCumulativePnl,
        r.genLobRealisticPnl,
        r.benchmarkBtcPnl,
        r.drawdownPct,
      ]);
      exportService.exportToCsv(`gen_backtest_returns_${state.symbol}`, headers, rows);
    } else {
      exportService.exportToJson(`gen_backtest_report_${state.symbol}`, state);
    }
  };

  const returnsChart = useMemo(() => {
    if (!state || !state.cumulativeReturns || state.cumulativeReturns.length === 0) return null;

    const width = 800;
    const height = 240;
    const padding = { top: 20, right: 30, bottom: 30, left: 50 };

    const data = state.cumulativeReturns;
    const minVal = Math.min(
      ...data.map((d) => Math.min(d.naiveCumulativePnl, d.genLobRealisticPnl, d.benchmarkBtcPnl))
    );
    const maxVal = Math.max(
      ...data.map((d) => Math.max(d.naiveCumulativePnl, d.genLobRealisticPnl, d.benchmarkBtcPnl))
    );
    const span = Math.max(1, maxVal - minVal);

    const scaleX = (idx: number) => padding.left + (idx / (data.length - 1)) * (width - padding.left - padding.right);
    const scaleY = (val: number) => height - padding.bottom - ((val - minVal) / span) * (height - padding.top - padding.bottom);

    const naivePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(d.naiveCumulativePnl)}`).join(' ');
    const realisticPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(d.genLobRealisticPnl)}`).join(' ');
    const btcPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(d.benchmarkBtcPnl)}`).join(' ');

    return {
      width,
      height,
      minVal,
      maxVal,
      naivePath,
      realisticPath,
      btcPath,
      scaleX,
      scaleY,
    };
  }, [state]);

  const dsrStatusColor = (isSig: boolean) => (isSig ? 'text-emerald-400' : 'text-amber-400');

  const actionControls = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleRunSimulation}
        disabled={isSimulating}
        className="min-h-[44px] sm:min-h-0 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs rounded-md transition-colors duration-150 flex items-center gap-2"
      >
        <i className="fa-solid fa-play text-[11px]" aria-hidden="true"></i>
        <span>{isSimulating ? 'Simulating...' : 'Run GenBacktest'}</span>
      </button>

      <button
        type="button"
        onClick={handleStepQueue}
        disabled={isQueueStepping}
        className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line font-medium text-xs rounded-md transition-colors duration-150 flex items-center gap-1.5"
        title="Step simulated Level-3 queue fills"
      >
        <i className="fa-solid fa-forward-step text-[11px]" aria-hidden="true"></i>
        <span>Step Queue</span>
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Standalone Masthead */}
      {!embedded && (
        <>
          <header className="px-4 sm:px-6 py-3 bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <div className="flex items-baseline gap-3">
                <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary">
                  Generative Agentic Backtesting & Deflated Sharpe Studio
                </h1>
                <span className="text-xs text-ink-muted font-mono">
                  GenLOB · CPCV
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mt-0.5">
                <span>Deflated Sharpe Ratio (Lopez de Prado)</span>
                <span aria-hidden="true">·</span>
                <span>Neural LOB Synthetic Replay</span>
                <span aria-hidden="true">·</span>
                <span>L3 MBO Queue Priority</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {actionControls}

              {onNavigateRl && (
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    onNavigateRl();
                  }}
                  className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line rounded-md text-xs font-medium transition-colors duration-150"
                >
                  RL Arena
                </button>
              )}

              {onNavigateMcp && (
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    onNavigateMcp();
                  }}
                  className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line rounded-md text-xs font-medium transition-colors duration-150"
                >
                  MCP Swarm Hub
                </button>
              )}

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    onOpenOneTerminal();
                  }}
                  className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-accent hover:opacity-90 text-black rounded-md text-xs font-semibold transition-opacity duration-150"
                >
                  One Terminal
                </button>
              )}
            </div>
          </header>

          {/* Standalone Executive Metric Banner */}
          <div className="px-4 sm:px-6 py-3.5 bg-surface-elevated/60 border-b border-line-subtle grid grid-cols-12 gap-4 shrink-0">
            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Deflated Sharpe Ratio (DSR)</span>
                <span className={`font-mono font-semibold ${dsrStatusColor(state?.deflatedMetrics.isStatisticallySignificant || false)}`}>
                  {state?.deflatedMetrics.isStatisticallySignificant ? 'Significant (≥95%)' : 'Overfit Hazard'}
                </span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-ink-primary">
                  {state ? (state.deflatedMetrics.deflatedSharpeRatio * 100).toFixed(1) : '94.2'}%
                </span>
                <span className="text-xs text-ink-muted">confidence</span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Observed SR: {state?.deflatedMetrics.observedSharpeRatio ?? '2.18'}</span>
                <span>Tested: {state?.deflatedMetrics.numTrialsTested ?? 1250} trials</span>
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Expected Maximum Sharpe</span>
                <span className="text-[11px] font-mono">Extreme Value EVT</span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-amber-400">
                  {state?.deflatedMetrics.expectedMaxSharpe.toFixed(2) ?? '1.74'}
                </span>
                <span className="text-xs text-ink-muted">hurdle SR</span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Trial Variance: {state?.deflatedMetrics.varianceOfTrials ?? '0.42'}</span>
                <span>Kurtosis: {state?.deflatedMetrics.kurtosis ?? '4.1'}</span>
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Alpha Overfitting Haircut</span>
                <span className="text-rose-400 font-mono text-[11px] font-semibold">Selection Penalty</span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-rose-400">
                  -{state?.deflatedMetrics.haircutAlphaBps ?? 34} bps
                </span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Probabilistic SR (PSR):</span>
                <span className="text-ink-primary">
                  {state ? (state.deflatedMetrics.probabilisticSharpeRatio * 100).toFixed(1) : '99.1'}%
                </span>
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">L3 Queue Fill Probability</span>
                <span className="text-sky-400 font-mono text-[11px] font-semibold">MBO FIFO Match</span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-ink-primary">
                  {state?.l3Queue[0]?.fillProbabilityPercent.toFixed(1) ?? '78.5'}%
                </span>
                <span className="text-xs text-ink-muted">at Best Bid</span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Estimated Fill Time:</span>
                <span className="text-ink-primary">{state?.l3Queue[0]?.estimatedTimeToFillSec ?? 14}s</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Simulation Configuration Dock */}
      <div className="px-4 sm:px-6 py-2.5 bg-surface-elevated/40 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted shrink-0">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div className="flex items-center gap-2">
            <span className="font-medium">Strategy</span>
            <input
              type="text"
              value={strategyNameInput}
              onChange={(e) => setStrategyNameInput(e.target.value)}
              className="min-h-[44px] sm:min-h-0 bg-surface-card border border-line rounded px-2.5 py-1 text-ink-primary font-medium text-xs w-48 sm:w-64 focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium">Trials</span>
            <input
              type="number"
              value={numTrialsInput}
              onChange={(e) => setNumTrialsInput(Number(e.target.value))}
              className="min-h-[44px] sm:min-h-0 bg-surface-card border border-line rounded px-2.5 py-1 text-ink-primary font-mono tabular-nums text-xs w-24 focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium">Macro Regime</span>
            <select
              value={selectedRegimeId}
              onChange={(e) => setSelectedRegimeId(e.target.value)}
              className="min-h-[44px] sm:min-h-0 bg-surface-card border border-line rounded px-2.5 py-1 text-ink-primary text-xs font-medium focus:outline-none focus:border-accent"
            >
              {macroRegimes.map((regime) => (
                <option key={regime.id} value={regime.id}>
                  {regime.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-ink-muted">
          <span>Regime Vol: {state?.macroRegime.volatilityAnnualized ? `${(state.macroRegime.volatilityAnnualized * 100).toFixed(0)}%` : '42%'}</span>
          <span aria-hidden="true">·</span>
          <span>Spread: {state?.macroRegime.averageBidAskSpreadBps ?? 1.8} bps</span>
        </div>
      </div>

      {/* Main Workspace Viewports */}
      <main className="flex-1 min-h-0 p-4 sm:p-5 overflow-hidden flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-surface-elevated border border-line rounded-lg overflow-x-auto no-scrollbar max-w-full">
            {[
              { id: 'RETURNS_REALITY', label: 'Cumulative Returns Reality Check' },
              { id: 'DSR_DISTRIBUTION', label: 'Overfitting Trials (DSR EVT)' },
              { id: 'L3_QUEUE', label: 'L3 MBO Queue Depth' },
              { id: 'CPCV_FOLDS', label: 'Purged Cross-Validation (CPCV)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setActiveTab(tab.id as any);
                }}
                className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-surface-card text-ink-primary font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {embedded && actionControls}
            <button
              type="button"
              onClick={() => handleExportData('CSV')}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary text-xs font-medium transition-colors duration-150"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExportData('JSON')}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary text-xs font-medium transition-colors duration-150"
            >
              Export JSON
            </button>
          </div>
        </div>

        {!state ? (
          <InstantLoader
            variant="foundry"
            rows={5}
            message="Initializing GenLOB Synthetic Backtester..."
            subtext="Computing Deflated Sharpe Ratios, L3 FIFO queue profiles, and CPCV purged folds"
          />
        ) : (
          <>
            {/* TAB 1: CUMULATIVE RETURNS REALITY CHECK */}
            {activeTab === 'RETURNS_REALITY' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-semibold text-ink-primary">
                        Cumulative Equity: Naive Vectorized vs. GenLOB Realistic Simulation
                      </h2>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Paper backtest profits adjusted for true L3 queue priority, market impact, and adverse selection.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-amber-400" />
                        <span className="text-amber-400">Naive Backtest (Zero Impact)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-sky-400" />
                        <span className="text-sky-400">GenLOB Realistic (Queue + Slip)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-slate-500" />
                        <span className="text-ink-muted">Benchmark (BTC)</span>
                      </div>
                    </div>
                  </div>

                  {returnsChart && (
                    <div className="w-full relative flex items-center justify-center py-2">
                      <svg
                        viewBox={`0 0 ${returnsChart.width} ${returnsChart.height}`}
                        className="w-full h-auto max-h-[300px] overflow-visible"
                      >
                        {[0, 0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
                          const val = returnsChart.minVal + (returnsChart.maxVal - returnsChart.minVal) * frac;
                          const y = returnsChart.scaleY(val);
                          return (
                            <g key={idx}>
                              <line
                                x1="50"
                                y1={y}
                                x2={returnsChart.width - 30}
                                y2={y}
                                stroke="currentColor"
                                className="text-line-subtle"
                                strokeDasharray="3 3"
                              />
                              <text
                                x="42"
                                y={y + 3}
                                fill="currentColor"
                                className="text-ink-muted"
                                fontSize="10"
                                fontFamily="monospace"
                                textAnchor="end"
                              >
                                ${val.toFixed(0)}
                              </text>
                            </g>
                          );
                        })}

                        <path
                          d={returnsChart.btcPath}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                        <path
                          d={returnsChart.naivePath}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2"
                        />
                        <path
                          d={returnsChart.realisticPath}
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="2.5"
                        />
                      </svg>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted font-mono tabular-nums">
                  <span>Backtest Horizon: 60 Weeks (Hourly Resolution)</span>
                  <span>
                    Simulated Decay vs Naive:{' '}
                    <span className="text-rose-400 font-semibold">
                      {(
                        (state.cumulativeReturns[state.cumulativeReturns.length - 1]?.genLobRealisticPnl || 0) -
                        (state.cumulativeReturns[state.cumulativeReturns.length - 1]?.naiveCumulativePnl || 0)
                      ).toFixed(1)} USD
                    </span>
                  </span>
                </div>
              </div>
            )}

            {/* TAB 2: OVERFITTING TRIALS DISTRIBUTION */}
            {activeTab === 'DSR_DISTRIBUTION' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Hyperparameter Optimization Trials Distribution
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Distribution of Sharpe Ratios across {state.deflatedMetrics.numTrialsTested} simulated strategy configurations.
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-amber-400">
                      Expected Max Hurdle: {state.deflatedMetrics.expectedMaxSharpe.toFixed(2)} SR
                    </div>
                  </div>

                  <div className="grid grid-cols-9 gap-2 sm:gap-3 items-end h-56 pt-6 pb-2 border-b border-line-subtle">
                    {state.activeTrialsDistribution.map((bucket, idx) => {
                      const maxFreq = 410;
                      const heightPct = (bucket.frequency / maxFreq) * 100;
                      return (
                        <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
                          <span className="text-[10px] font-mono tabular-nums text-ink-muted">
                            {bucket.frequency}
                          </span>
                          <div
                            className={`w-full rounded-t transition-[height] duration-150 ${
                              bucket.isOverfitted ? 'bg-rose-500/80' : 'bg-sky-500/80'
                            }`}
                            style={{ height: `${Math.max(8, heightPct)}%` }}
                          />
                          <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                            {bucket.sharpeBucket >= 0 ? '+' : ''}{bucket.sharpeBucket.toFixed(1)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-sky-500/80" />
                        <span>Non-Overfitted Trials</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded bg-rose-500/80" />
                        <span>False Discovery Hazard Zone</span>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-ink-secondary">
                      Euler-Mascheroni Constant γ: 0.5772
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-surface-primary border border-line-subtle rounded-lg text-xs leading-relaxed text-ink-muted mt-4">
                  <strong className="text-ink-primary">The Overfitting Theorem:</strong> As the number of backtest configurations tested increases (N → ∞), expected maximum Sharpe ratio E[max SR] grows purely due to selection bias. A strategy is statistically genuine only if its observed Sharpe clears this hurdle (DSR ≥ 0.95).
                </div>
              </div>
            )}

            {/* TAB 3: LEVEL-3 MBO QUEUE DEPTH */}
            {activeTab === 'L3_QUEUE' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
                <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Level-3 (L3) Market-By-Order Queue Priority Simulation
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Tracks individual resting limit order queue positions under strict FIFO matching logic.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStepQueue}
                    className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-medium transition-colors duration-150"
                  >
                    Advance Matching Engine
                  </button>
                </div>

                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[11px] font-medium bg-surface-elevated/60">
                        <th className="py-2.5 px-4">Order ID</th>
                        <th className="py-2.5 px-3">Price</th>
                        <th className="py-2.5 px-3">Side</th>
                        <th className="py-2.5 px-3">Queue Position</th>
                        <th className="py-2.5 px-3">Volume Ahead</th>
                        <th className="py-2.5 px-3">Est. Time to Fill</th>
                        <th className="py-2.5 px-3">Fill Probability</th>
                        <th className="py-2.5 px-3">Adverse Risk</th>
                        <th className="py-2.5 px-4 text-right">Matching Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle font-mono tabular-nums">
                      {state.l3Queue.map((q) => (
                        <tr key={q.orderId} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                          <td className="py-2.5 px-4 text-ink-muted">{q.orderId}</td>
                          <td className="py-2.5 px-3 font-semibold text-ink-primary">${q.tickPrice.toFixed(2)}</td>
                          <td className="py-2.5 px-3 font-sans font-semibold">
                            <span className={q.side === 'Bid' ? 'text-emerald-400' : 'text-rose-400'}>
                              {q.side}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-accent font-bold">#{q.queuePosition} in queue</td>
                          <td className="py-2.5 px-3 text-ink-secondary">{q.volumeAheadBase.toFixed(2)} BTC</td>
                          <td className="py-2.5 px-3 text-ink-secondary">{q.estimatedTimeToFillSec}s</td>
                          <td className="py-2.5 px-3 text-sky-400">{q.fillProbabilityPercent.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 font-sans">
                            <span className={`text-[11px] font-semibold ${
                              q.adverseSelectionRisk === 'LOW' ? 'text-emerald-400' : q.adverseSelectionRisk === 'MEDIUM' ? 'text-amber-400' : 'text-rose-400'
                            }`}>
                              {q.adverseSelectionRisk}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-sans">
                            <span className={`text-xs font-semibold ${
                              q.status === 'FILLED' ? 'text-emerald-400' : q.status === 'MATCHING' ? 'text-sky-400' : 'text-ink-muted'
                            }`}>
                              {q.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: CPCV FOLDS */}
            {activeTab === 'CPCV_FOLDS' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
                <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Combinatorial Purged Cross-Validation (CPCV) Splits
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Eliminates information leakage through sample purging and embargo bars across walk-forward partitions.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-ink-muted">
                    Purge: 48 bars · Embargo: 24 bars
                  </span>
                </div>

                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[11px] font-medium bg-surface-elevated/60">
                        <th className="py-2.5 px-4">Fold #</th>
                        <th className="py-2.5 px-3">Train Interval</th>
                        <th className="py-2.5 px-3">Out-of-Sample Test Interval</th>
                        <th className="py-2.5 px-3">In-Sample SR</th>
                        <th className="py-2.5 px-3">Out-of-Sample SR</th>
                        <th className="py-2.5 px-3">PnL Degradation</th>
                        <th className="py-2.5 px-4 text-right">Leakage Shield</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle font-mono tabular-nums">
                      {state.cpcvFolds.map((fold) => (
                        <tr key={fold.foldIndex} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                          <td className="py-2.5 px-4 text-ink-muted font-bold">Fold {fold.foldIndex}</td>
                          <td className="py-2.5 px-3 text-ink-secondary">{fold.trainStartDate} → {fold.trainEndDate}</td>
                          <td className="py-2.5 px-3 text-sky-400">{fold.testStartDate} → {fold.testEndDate}</td>
                          <td className="py-2.5 px-3 text-ink-secondary">{fold.inSampleSharpe.toFixed(2)}</td>
                          <td className="py-2.5 px-3 font-semibold text-ink-primary">{fold.outOfSampleSharpe.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-amber-400">-{fold.pnlDegradationPct.toFixed(1)}%</td>
                          <td className="py-2.5 px-4 text-right font-sans text-emerald-400 font-medium">
                            Purged &amp; Embargoed
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
