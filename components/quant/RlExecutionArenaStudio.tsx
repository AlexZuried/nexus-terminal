import React, { useState, useEffect, useMemo } from 'react';
import {
  VpinBucket,
  RlExecutionState,
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface RlExecutionArenaStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onNavigateMcp?: () => void;
}

export const RlExecutionArenaStudio: React.FC<RlExecutionArenaStudioProps> = ({
  embedded = false,
  onOpenOneTerminal,
  onNavigateMcp,
}) => {
  const [state, setState] = useState<RlExecutionState | null>(null);
  const [vpinBuckets, setVpinBuckets] = useState<VpinBucket[]>([]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<'1X' | '2X' | '5X'>('1X');
  const [selectedTrajectoryStep, setSelectedTrajectoryStep] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'TRAJECTORY' | 'VPIN_FLOW' | 'VENUES' | 'ARENA_AGENTS'>('TRAJECTORY');
  const [symbolInput] = useState<string>('BTCUSDT');
  const [targetQtyInput] = useState<number>(50.0);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = simSpeed === '1X' ? 1800 : simSpeed === '2X' ? 900 : 350;
    const interval = setInterval(() => {
      handleStepSimulation(false);
    }, intervalMs);

    return () => clearInterval(interval);
  }, [isPlaying, simSpeed]);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/v1/rlexec/status');
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setVpinBuckets(data.vpinBuckets || []);
      }
    } catch (e) {
      console.warn('Failed to fetch RL execution status', e);
    }
  };

  const handleStepSimulation = async (playAudio: boolean = true) => {
    if (playAudio) soundService.playClick();
    try {
      const res = await fetch('/api/v1/rlexec/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        if (data.vpinBuckets) setVpinBuckets(data.vpinBuckets);
        if (playAudio) soundService.playOrderPlaced();
      }
    } catch (e) {
      console.warn('Failed to step simulation', e);
    }
  };

  const handleInjectShock = async (shockType: string) => {
    soundService.playClick();
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/rlexec/shock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shockType }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        if (data.vpinBuckets) setVpinBuckets(data.vpinBuckets);
        soundService.playPanicFlatten();
      }
    } catch {
      soundService.playRiskRejected();
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    soundService.playClick();
    setIsPlaying(false);
    try {
      const res = await fetch('/api/v1/rlexec/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol: symbolInput, targetQty: targetQtyInput }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        if (data.vpinBuckets) setVpinBuckets(data.vpinBuckets);
        soundService.playOrderPlaced();
      }
    } catch (e) {
      console.warn('Failed to reset simulation', e);
    }
  };

  const handleExportData = (format: 'CSV' | 'JSON') => {
    soundService.playClick();
    if (!state) return;

    if (format === 'CSV') {
      const headers = ['Step', 'Time', 'TWAP_Target', 'AlmgrenChriss_Target', 'DeepRL_Target', 'Actual_Filled', 'VPIN', 'Slippage_bps'];
      const rows = state.trajectories.map((t) => [
        t.timeStep,
        t.timeLabel,
        t.naiveTwapTarget,
        t.almgrenChrissTarget,
        t.deepRlAdaptiveTarget,
        t.actualCumulativeFilled,
        t.vpinSnapshot,
        t.instantaneousSlippageBps,
      ]);
      exportService.exportToCsv(`rl_execution_trajectory_${state.symbol}`, headers, rows);
    } else {
      exportService.exportToJson(`rl_execution_arena_${state.symbol}`, {
        state,
        vpinBuckets,
      });
    }
  };

  const trajectoryChart = useMemo(() => {
    if (!state || !state.trajectories || state.trajectories.length === 0) return null;

    const width = 800;
    const height = 240;
    const padding = { top: 20, right: 30, bottom: 30, left: 50 };

    const maxQ = state.totalTargetQuantity;
    const steps = state.trajectories.length - 1;

    const scaleX = (step: number) => padding.left + (step / steps) * (width - padding.left - padding.right);
    const scaleY = (qty: number) => height - padding.bottom - (qty / maxQ) * (height - padding.top - padding.bottom);

    const twapPath = state.trajectories
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(p.timeStep)} ${scaleY(p.naiveTwapTarget)}`)
      .join(' ');

    const acPath = state.trajectories
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(p.timeStep)} ${scaleY(p.almgrenChrissTarget)}`)
      .join(' ');

    const rlPath = state.trajectories
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(p.timeStep)} ${scaleY(p.deepRlAdaptiveTarget)}`)
      .join(' ');

    const actualPoints = state.trajectories.filter((p) => p.actualCumulativeFilled > 0 || p.timeStep === 0);
    const actualPath = actualPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(p.timeStep)} ${scaleY(p.actualCumulativeFilled)}`)
      .join(' ');

    return {
      width,
      height,
      twapPath,
      acPath,
      rlPath,
      actualPath,
      scaleX,
      scaleY,
      maxQ,
    };
  }, [state]);

  const vpinColor = (regime: string) => {
    switch (regime) {
      case 'BENIGN':
        return 'text-emerald-400';
      case 'MODERATE':
        return 'text-sky-400';
      case 'ELEVATED':
        return 'text-amber-400';
      case 'TOXIC_CRITICAL':
        return 'text-rose-400';
      default:
        return 'text-ink-secondary';
    }
  };

  const simControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 p-1 bg-surface-card border border-line rounded-lg">
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            setIsPlaying(!isPlaying);
          }}
          className={`min-h-[36px] sm:min-h-0 px-3 py-1 text-xs font-semibold rounded-md transition-colors duration-150 flex items-center gap-1.5 ${
            isPlaying ? 'bg-accent text-black' : 'bg-surface-elevated text-ink-primary hover:bg-surface-subtle'
          }`}
        >
          <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'} text-[11px]`} aria-hidden="true"></i>
          <span>{isPlaying ? 'Pause' : 'Play Arena'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleStepSimulation(true)}
          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary rounded-md hover:bg-surface-subtle transition-colors duration-150"
          title="Advance single time step (T+3m)"
        >
          <i className="fa-solid fa-forward-step mr-1 text-[11px]" aria-hidden="true"></i>
          <span>Step</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset simulation"
          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink-primary rounded-md hover:bg-surface-subtle transition-colors duration-150"
          title="Reset simulation parameters"
        >
          <i className="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
        </button>
      </div>

      <div className="flex items-center gap-0.5 p-0.5 bg-surface-card border border-line rounded-md text-xs font-mono">
        {(['1X', '2X', '5X'] as const).map((spd) => (
          <button
            key={spd}
            type="button"
            onClick={() => setSimSpeed(spd)}
            className={`min-h-[36px] sm:min-h-0 px-2 py-1 rounded transition-colors duration-150 ${
              simSpeed === spd ? 'bg-surface-elevated text-ink-primary font-bold' : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {spd}
          </button>
        ))}
      </div>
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
                  Reinforcement Learning Execution & Microstructure Arena
                </h1>
                <span className="text-xs text-ink-muted font-mono">
                  RLFM · Almgren-Chriss
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mt-0.5">
                <span>Adaptive Slicing</span>
                <span aria-hidden="true">·</span>
                <span>VPIN Toxicity (Easley et al.)</span>
                <span aria-hidden="true">·</span>
                <span>StockBench Multi-Agent Arena</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {simControls}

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
                <span className="font-medium">VPIN Toxicity Index</span>
                <span className={`font-mono font-semibold ${vpinColor(state?.vpinRegime || 'BENIGN')}`}>
                  {state?.vpinRegime || 'BENIGN'}
                </span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-ink-primary">
                  {state ? state.currentVpin.toFixed(3) : '0.280'}
                </span>
                <span className="text-xs text-ink-muted">/ 1.000</span>
              </div>

              <div className="mt-2">
                <div className="w-full h-1.5 bg-surface-subtle rounded overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      state && state.currentVpin > 0.70
                        ? 'bg-rose-500'
                        : state && state.currentVpin > 0.50
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, ((state?.currentVpin || 0.28) / 1.0) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-ink-muted mt-1 font-mono tabular-nums">
                  <span>0.00 Benign</span>
                  <span>0.50 Alert</span>
                  <span>1.00 Toxic</span>
                </div>
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Implementation Shortfall</span>
                <span className="text-[11px] font-mono">Arrival vs Fill</span>
              </div>

              <div className="flex items-baseline gap-2 my-1">
                <span className={`text-2xl font-mono font-semibold tabular-nums ${
                  state && state.implementationShortfallBps <= 3.0 ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {state ? `${state.implementationShortfallBps >= 0 ? '+' : ''}${state.implementationShortfallBps.toFixed(1)} bps` : '+1.8 bps'}
                </span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Arrival: ${state?.arrivalMidPrice.toLocaleString() ?? '84,150'}</span>
                <span>Fill: ${state?.effectiveExecutionPrice.toLocaleString() ?? '84,165'}</span>
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Cumulative Fill Progress</span>
                <span className="text-ink-primary font-mono tabular-nums">
                  {state ? Math.round((state.totalFilledQuantity / state.totalTargetQuantity) * 100) : 0}%
                </span>
              </div>

              <div className="flex items-baseline gap-2 my-1 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-ink-primary">
                  {state ? state.totalFilledQuantity.toFixed(2) : '0.00'}
                </span>
                <span className="text-xs text-ink-muted">/ {state?.totalTargetQuantity.toFixed(2) ?? '50.00'} BTC</span>
              </div>

              <div className="w-full h-1.5 bg-surface-subtle rounded overflow-hidden mt-2">
                <div
                  className="h-full bg-sky-500 transition-[width] duration-150"
                  style={{
                    width: `${state ? Math.min(100, (state.totalFilledQuantity / state.totalTargetQuantity) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="col-span-12 sm:col-span-6 lg:col-span-3 p-3.5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                <span className="font-medium">Dark Cross Alpha Capture</span>
                <span className="text-emerald-400 font-mono text-[11px] font-semibold">Zero Impact Fill</span>
              </div>

              <div className="flex items-baseline gap-2 my-1">
                <span className="text-2xl font-mono font-semibold tabular-nums text-emerald-400">
                  +{state ? state.alphaCaptureBps.toFixed(1) : '4.8'} bps
                </span>
              </div>

              <div className="text-xs text-ink-muted flex items-center justify-between pt-2 border-t border-line-subtle font-mono tabular-nums">
                <span>Slippage Saved:</span>
                <span className="text-ink-primary">~$1,840 USD</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Main Workspace Tabs & Viewport */}
      <main className="flex-1 min-h-0 p-4 sm:p-5 overflow-hidden flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-surface-elevated border border-line rounded-lg overflow-x-auto no-scrollbar max-w-full">
            {[
              { id: 'TRAJECTORY', label: 'Optimal Execution Trajectories' },
              { id: 'VPIN_FLOW', label: `VPIN Buckets (${vpinBuckets.length})` },
              { id: 'VENUES', label: 'Multi-Venue Dark/Lit Splitter' },
              { id: 'ARENA_AGENTS', label: 'StockBench Agent Arena' },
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
            {embedded && simControls}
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
            message="Initializing Deep RL Execution Arena..."
            subtext="Loading Almgren-Chriss optimal schedules, VPIN toxicity buckets, and venue splits"
          />
        ) : (
          <>
            {/* TAB 1: OPTIMAL TRAJECTORY COMPARISON */}
            {activeTab === 'TRAJECTORY' && (
              <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 overflow-y-auto lg:overflow-hidden">
                <div className="flex-1 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between overflow-hidden min-h-[320px]">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div>
                        <h2 className="text-sm font-semibold text-ink-primary">
                          Cumulative Order Slicing Schedules
                        </h2>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Child order dispatch trajectories: Linear TWAP, Analytical Almgren-Chriss, and RL-Adaptive Slicing.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-0.5 bg-slate-500 border-dashed" />
                          <span className="text-ink-muted">Naive TWAP</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-0.5 bg-amber-400" />
                          <span className="text-amber-400">Almgren-Chriss</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-0.5 bg-sky-400" />
                          <span className="text-sky-400">Deep RL (Adaptive)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 bg-emerald-400" />
                          <span className="text-emerald-400">Realized Fill</span>
                        </div>
                      </div>
                    </div>

                    {trajectoryChart && (
                      <div className="w-full relative flex items-center justify-center py-2">
                        <svg
                          viewBox={`0 0 ${trajectoryChart.width} ${trajectoryChart.height}`}
                          className="w-full h-auto max-h-[300px] overflow-visible"
                        >
                          {[0, 0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
                            const y = trajectoryChart.scaleY(trajectoryChart.maxQ * frac);
                            return (
                              <g key={idx}>
                                <line
                                  x1="50"
                                  y1={y}
                                  x2={trajectoryChart.width - 30}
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
                                  {(trajectoryChart.maxQ * frac).toFixed(0)}
                                </text>
                              </g>
                            );
                          })}

                          <path
                            d={trajectoryChart.twapPath}
                            fill="none"
                            stroke="#64748b"
                            strokeWidth="1.5"
                            strokeDasharray="4 4"
                          />
                          <path
                            d={trajectoryChart.acPath}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="2"
                          />
                          <path
                            d={trajectoryChart.rlPath}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="2.5"
                          />
                          <path
                            d={trajectoryChart.actualPath}
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2"
                          />

                          {state.trajectories.map((pt) => {
                            const cx = trajectoryChart.scaleX(pt.timeStep);
                            const cy = trajectoryChart.scaleY(pt.actualCumulativeFilled);
                            const isHovered = selectedTrajectoryStep === pt.timeStep;
                            return (
                              <circle
                                key={pt.timeStep}
                                cx={cx}
                                cy={cy}
                                r={isHovered ? 5 : 3}
                                fill="#10b981"
                                stroke="var(--bg-primary)"
                                strokeWidth="1.5"
                                className="cursor-pointer transition-transform duration-150"
                                onMouseEnter={() => setSelectedTrajectoryStep(pt.timeStep)}
                                onMouseLeave={() => setSelectedTrajectoryStep(null)}
                              />
                            );
                          })}
                        </svg>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="font-mono tabular-nums">
                      Horizon: T+60 Minutes · Interval: 20 Slices · Risk Aversion λ: 1.25e-6
                    </span>
                    <span className="text-ink-secondary font-mono tabular-nums">
                      {selectedTrajectoryStep !== null && state.trajectories[selectedTrajectoryStep]
                        ? `Step T+${selectedTrajectoryStep * 3}m: RL Target ${state.trajectories[selectedTrajectoryStep].deepRlAdaptiveTarget} BTC · VPIN ${state.trajectories[selectedTrajectoryStep].vpinSnapshot.toFixed(2)}`
                        : 'Hover points on chart for step attribution'}
                    </span>
                  </div>
                </div>

                {/* Adversarial Shocks Dock */}
                <div className="w-full lg:w-80 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between shrink-0">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary mb-1">
                      Adversarial Shock Injection
                    </h3>
                    <p className="text-xs text-ink-muted mb-4">
                      Simulate extreme market conditions to test Deep RL agent resilience and dark routing shifts.
                    </p>

                    <div className="flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleInjectShock('INFORMED_BUY_SWEEP')}
                        disabled={isLoading}
                        className="min-h-[44px] p-3 rounded-lg border border-line-subtle bg-surface-elevated hover:border-line text-left transition-colors duration-150 flex items-center justify-between group"
                      >
                        <div>
                          <div className="text-xs font-semibold text-emerald-400">
                            Informed Sweep (+3.5%)
                          </div>
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            Rapid institutional buying; orderbook vacuum.
                          </div>
                        </div>
                        <i className="fa-solid fa-arrow-trend-up text-ink-muted group-hover:text-emerald-400 text-sm" aria-hidden="true"></i>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleInjectShock('FLASH_DUMP')}
                        disabled={isLoading}
                        className="min-h-[44px] p-3 rounded-lg border border-line-subtle bg-surface-elevated hover:border-line text-left transition-colors duration-150 flex items-center justify-between group"
                      >
                        <div>
                          <div className="text-xs font-semibold text-rose-400">
                            Cascade Flash Dump (-4.2%)
                          </div>
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            High velocity sell orders test price collars.
                          </div>
                        </div>
                        <i className="fa-solid fa-arrow-trend-down text-ink-muted group-hover:text-rose-400 text-sm" aria-hidden="true"></i>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleInjectShock('TOXIC_AVALANCHE')}
                        disabled={isLoading}
                        className="min-h-[44px] p-3 rounded-lg border border-line-subtle bg-surface-elevated hover:border-line text-left transition-colors duration-150 flex items-center justify-between group"
                      >
                        <div>
                          <div className="text-xs font-semibold text-amber-400">
                            Toxic Flow Avalanche (VPIN &gt; 0.85)
                          </div>
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            Forces 100% of volume to internal Dark Cross.
                          </div>
                        </div>
                        <i className="fa-solid fa-biohazard text-ink-muted group-hover:text-amber-400 text-sm" aria-hidden="true"></i>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleInjectShock('LIQUIDITY_DROUGHT')}
                        disabled={isLoading}
                        className="min-h-[44px] p-3 rounded-lg border border-line-subtle bg-surface-elevated hover:border-line text-left transition-colors duration-150 flex items-center justify-between group"
                      >
                        <div>
                          <div className="text-xs font-semibold text-indigo-400">
                            Liquidity Drought (Spread 35 bps)
                          </div>
                          <div className="text-[11px] text-ink-muted mt-0.5">
                            Wide spread friction penalizes lit execution.
                          </div>
                        </div>
                        <i className="fa-solid fa-droplet-slash text-ink-muted group-hover:text-indigo-400 text-sm" aria-hidden="true"></i>
                      </button>
                    </div>
                  </div>

                  {state.activeShock && (
                    <div className="p-3 bg-surface-primary border border-line-subtle rounded-lg text-xs mt-4">
                      <div className="text-ink-muted font-medium">Active Market Regime:</div>
                      <div className="text-accent font-mono font-semibold mt-0.5">
                        {state.activeShock}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: VPIN ORDER FLOW TOXICITY BUCKETS */}
            {activeTab === 'VPIN_FLOW' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
                <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Volume-Synchronized Probability of Toxicity (VPIN)
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Microstructure transaction volume buckets (V = 25 BTC) classified via bulk tick rule.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-ink-muted">
                    Formula: VPIN = Σ|V_b - V_s| / (N × V)
                  </span>
                </div>

                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[11px] font-medium bg-surface-elevated/60">
                        <th className="py-2.5 px-4">Bucket #</th>
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Buy Volume</th>
                        <th className="py-2.5 px-3">Sell Volume</th>
                        <th className="py-2.5 px-3">Volume Delta |Vb - Vs|</th>
                        <th className="py-2.5 px-3">VPIN Toxicity</th>
                        <th className="py-2.5 px-4">Toxicity Classification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle font-mono tabular-nums">
                      {vpinBuckets.slice().reverse().map((b) => (
                        <tr key={b.bucketIndex} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                          <td className="py-2.5 px-4 text-ink-muted">#{b.bucketIndex}</td>
                          <td className="py-2.5 px-3 text-ink-muted">{b.timestamp.replace('T', ' ').slice(0, 19)}</td>
                          <td className="py-2.5 px-3 text-emerald-400">{b.buyVolume.toFixed(2)} BTC</td>
                          <td className="py-2.5 px-3 text-rose-400">{b.sellVolume.toFixed(2)} BTC</td>
                          <td className="py-2.5 px-3 text-ink-secondary">{b.absoluteDelta.toFixed(2)} BTC</td>
                          <td className="py-2.5 px-3 font-semibold text-ink-primary">{b.vpinValue.toFixed(3)}</td>
                          <td className="py-2.5 px-4 font-sans">
                            <span className={`text-xs font-semibold ${vpinColor(b.toxicityRegime)}`}>
                              {b.toxicityRegime.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: MULTI-VENUE DARK / LIT ROUTING SPLITTER */}
            {activeTab === 'VENUES' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Smart Order Router (SOR) Multi-Venue Allocation
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Parent order sliced between Lit exchanges, Institutional Dark Pool crossing, and DEX CLMM pools.
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-ink-muted">
                      Target: {state.totalTargetQuantity} BTC · Filled: {state.totalFilledQuantity.toFixed(2)} BTC
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {state.venues.map((v) => {
                      const fillPct = v.allocatedAmount > 0 ? (v.filledAmount / v.allocatedAmount) * 100 : 0;
                      return (
                        <div
                          key={v.venueId}
                          className="p-4 rounded-xl border border-line-subtle bg-surface-elevated/60 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-xs text-ink-primary">{v.name}</span>
                              <span className="text-[11px] font-mono text-ink-muted">{v.type}</span>
                            </div>
                            <div className="flex items-baseline gap-2 my-2 font-mono tabular-nums">
                              <span className="text-lg font-semibold text-ink-primary">
                                {v.filledAmount.toFixed(2)}
                              </span>
                              <span className="text-xs text-ink-muted">/ {v.allocatedAmount.toFixed(2)} BTC</span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-line-subtle flex flex-col gap-2">
                            <div className="w-full h-1.5 bg-surface-primary rounded overflow-hidden">
                              <div
                                className="h-full bg-sky-500 transition-[width] duration-150"
                                style={{ width: `${Math.min(100, fillPct)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-ink-muted font-mono tabular-nums">
                              <span>Slippage: {v.expectedSlippageBps} bps</span>
                              <span>Impact: ${v.realizedMarketImpactUsd}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-line-subtle text-xs text-ink-muted flex flex-wrap items-center justify-between gap-2">
                  <span>Dark Pool Non-Pre-Trade Leakage: 100% Guaranteed</span>
                  <span className="font-mono tabular-nums">Midpoint Cross Advantage: +$2.50 / BTC</span>
                </div>
              </div>
            )}

            {/* TAB 4: STOCKBENCH AGENT ARENA */}
            {activeTab === 'ARENA_AGENTS' && (
              <div className="flex-1 min-h-0 bg-surface-card border border-line rounded-xl p-5 flex flex-col justify-between overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-primary">
                        StockBench Microstructure Arena
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Multi-agent simulation pitting RL SOR agents against Avellaneda-Stoikov market makers and predatory HFT.
                      </p>
                    </div>
                    <span className="text-xs text-ink-muted font-mono tabular-nums">
                      {state.competingAgents.length} Active Computational Agents
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {state.competingAgents.map((ag) => (
                      <div
                        key={ag.id}
                        className="p-4 rounded-xl border border-line-subtle bg-surface-elevated/60 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-semibold text-xs text-ink-primary">{ag.name}</span>
                            <span className={`text-[11px] font-semibold ${
                              ag.status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-400'
                            }`}>
                              {ag.status}
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted leading-relaxed mb-3">
                            {ag.strategyDescription}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-line-subtle grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                          <div>
                            <div className="text-[10px] text-ink-muted font-sans">Inventory</div>
                            <div className="text-ink-primary">{ag.inventory.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-ink-muted font-sans">Realized PnL</div>
                            <div className={ag.realizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              ${ag.realizedPnlUsd.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-ink-muted font-sans">Sharpe Ratio</div>
                            <div className="text-sky-400">{ag.sharpeRatio.toFixed(2)}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-line-subtle text-xs text-ink-muted flex flex-wrap items-center justify-between gap-2">
                  <span>Simulation Invariants: Self-Trade Prevention (STP) & Poisson Latency Delays</span>
                  <span className="font-mono tabular-nums">Fills Logged: 179 Orders</span>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
