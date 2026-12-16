import React, { useState, useEffect, useMemo } from 'react';
import {
  QAPOSolverType,
  QuboMatrixCell,
  QAPOState,
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface QapoStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onNavigateMcp?: () => void;
  onNavigateRl?: () => void;
  onNavigatePqc?: () => void;
}

export const QapoStudio: React.FC<QapoStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<QAPOState | null>(null);
  const [activeTab, setActiveTab] = useState<'ALLOCATION_BLOTTER' | 'QUBO_MATRIX' | 'ANNEALING_SCHEDULE' | 'CONSTRAINTS_BENCH'>('ALLOCATION_BLOTTER');
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);

  const [targetKInput, setTargetKInput] = useState<number>(8);
  const [riskLambdaInput, setRiskLambdaInput] = useState<number>(0.65);
  const [turnoverGammaInput, setTurnoverGammaInput] = useState<number>(0.35);
  const [hoveredCell, setHoveredCell] = useState<QuboMatrixCell | null>(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/v1/qapo/status');
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
        setTargetKInput(data.state.targetCardinalityK);
        setRiskLambdaInput(data.state.riskAversionLambda);
        setTurnoverGammaInput(data.state.turnoverPenaltyGamma);
      }
    } catch (e) {
      console.warn('Failed to fetch QAPO status', e);
    }
  };

  const handleSelectSolver = async (solverType: QAPOSolverType) => {
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/qapo/solver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ solverType }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to switch solver', e);
    }
  };

  const handleRunOptimization = async () => {
    soundService.playClick();
    setIsOptimizing(true);
    try {
      const res = await fetch('/api/v1/qapo/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          solverType: state?.solverType,
          targetK: targetKInput,
          riskLambda: riskLambdaInput,
          turnoverGamma: turnoverGammaInput,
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
      setIsOptimizing(false);
    }
  };

  const handleExportAllocations = () => {
    soundService.playClick();
    if (!state) return;
    const exportPayload = {
      timestamp: new Date().toISOString(),
      solverType: state.solverType,
      targetCardinalityK: state.targetCardinalityK,
      riskAversionLambda: state.riskAversionLambda,
      turnoverPenaltyGamma: state.turnoverPenaltyGamma,
      groundStateEnergy: state.groundStateEnergy,
      classicalEnergy: state.classicalEnergy,
      energyImprovementPct: state.energyImprovementPct,
      quantumSpeedupFactor: state.quantumSpeedupFactor,
      activeQubitsCount: state.activeQubitsCount,
      assets: state.assets,
    };
    exportService.exportToJson(`qapo_quantum_portfolio_${Date.now()}`, exportPayload);
  };

  const portfolioAggregates = useMemo(() => {
    if (!state) return { expectedReturn: 0, volatility: 0, sharpe: 0, selectedCount: 0 };
    const sel = state.assets.filter((a) => a.selected);
    let expRet = 0;
    let varSum = 0;
    sel.forEach((a) => {
      expRet += a.weight * a.expectedReturnAnnual;
      varSum += Math.pow(a.weight * a.volatilityAnnual, 2);
    });
    const vol = Math.sqrt(varSum);
    const sharpe = vol > 0 ? (expRet - 0.04) / vol : 0;
    return {
      expectedReturn: expRet * 100,
      volatility: vol * 100,
      sharpe: Math.round(sharpe * 100) / 100,
      selectedCount: sel.length,
    };
  }, [state]);

  const solverSwitcher = (
    <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5 overflow-x-auto no-scrollbar">
      <button
        type="button"
        onClick={() => handleSelectSolver('QUANTUM_ANNEALING_PEGASUS')}
        className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono transition-colors duration-150 rounded whitespace-nowrap ${
          state?.solverType === 'QUANTUM_ANNEALING_PEGASUS'
            ? 'bg-cyan-500/15 text-cyan-300 font-semibold border border-cyan-500/40'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
        title="D-Wave Pegasus Superconducting Quantum Annealer (5,640+ qubits)"
      >
        Pegasus QPU
      </button>
      <button
        type="button"
        onClick={() => handleSelectSolver('COHERENT_ISING_CIM')}
        className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono transition-colors duration-150 rounded whitespace-nowrap ${
          state?.solverType === 'COHERENT_ISING_CIM'
            ? 'bg-accent-soft text-accent font-semibold border border-accent/40'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
        title="Coherent Ising Machine (Optical Parametric Oscillator Network)"
      >
        Coherent Ising
      </button>
      <button
        type="button"
        onClick={() => handleSelectSolver('SIMULATED_ANNEALING_CLASSICAL')}
        className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono transition-colors duration-150 rounded whitespace-nowrap ${
          state?.solverType === 'SIMULATED_ANNEALING_CLASSICAL'
            ? 'bg-surface-elevated text-ink-primary font-semibold'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
        title="Classical CPU Simulated Annealing"
      >
        Classical SA
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-hidden font-sans">
      {!embedded && (
        <>
          <header className="shrink-0 px-4 sm:px-5 py-3 border-b border-line-subtle bg-surface-elevated flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary flex items-center gap-2">
                <i className="fa-solid fa-atom text-cyan-400 text-xs" aria-hidden="true"></i>
                <span>Quantum Annealing Portfolio Optimization (QAPO)</span>
              </h1>
              <span className="text-xs font-mono text-ink-muted">
                D-Wave Pegasus · CIM
              </span>
              <span className="text-xs font-mono text-cyan-400">
                Superconducting QPU Online
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {solverSwitcher}

              <button
                type="button"
                onClick={handleExportAllocations}
                className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line rounded transition-colors duration-150"
                title="Export optimal weights and QUBO parameters to JSON"
              >
                <i className="fa-solid fa-download text-[10px]" aria-hidden="true"></i>
                <span>Export QUBO</span>
              </button>

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono bg-accent-soft hover:bg-accent/20 text-accent border border-accent/40 rounded transition-colors duration-150"
                >
                  Terminal F1
                </button>
              )}

              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line rounded transition-colors duration-150"
                >
                  Close
                </button>
              )}
            </div>
          </header>

          <section className="shrink-0 px-4 sm:px-5 py-2.5 bg-surface-elevated/50 border-b border-line-subtle grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Ground State Energy</div>
              <div className="text-sm font-semibold text-cyan-400 mt-0.5">
                {state?.groundStateEnergy.toLocaleString() ?? '-4,821.45'}
                <span className="text-[10px] text-ink-muted ml-1">J</span>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Energy Improvement</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                +{state?.energyImprovementPct.toFixed(2) ?? '14.25'}%
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">QPU Annealing Time</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">
                {state ? (state.annealingTimeMicroseconds >= 1000 ? `${(state.annealingTimeMicroseconds / 1000000).toFixed(2)} s` : `${state.annealingTimeMicroseconds.toFixed(1)} µs`) : '20.0 µs'}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Quantum Speedup</div>
              <div className="text-sm font-semibold text-amber-400 mt-0.5">
                {state?.quantumSpeedupFactor ?? 185}x
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Active Qubits</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">
                {state?.activeQubitsCount ?? 432}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Chain Break Ratio</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                {state?.chainBreakRatio.toFixed(2) ?? '0.08'}%
              </div>
            </div>
          </section>
        </>
      )}

      {/* Navigation Tabs + Embedded Controls */}
      <nav className="shrink-0 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-surface-elevated/40 text-xs font-mono">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'ALLOCATION_BLOTTER', icon: 'fa-chart-pie', label: 'Optimal Portfolio Allocation' },
            { id: 'QUBO_MATRIX', icon: 'fa-table-cells', label: 'QUBO Interaction Matrix' },
            { id: 'ANNEALING_SCHEDULE', icon: 'fa-wave-square', label: 'Annealing Schedule' },
            { id: 'CONSTRAINTS_BENCH', icon: 'fa-sliders', label: 'Constraints & QPU Runner' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(tab.id as any);
              }}
              className={`min-h-[44px] sm:min-h-0 py-2.5 transition-colors duration-150 border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-cyan-400 text-cyan-400 font-medium'
                  : 'border-transparent text-ink-muted hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-[10px]`} aria-hidden="true"></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {embedded && (
          <div className="flex items-center gap-2 py-1.5 flex-wrap">
            {solverSwitcher}
            <button
              type="button"
              onClick={handleExportAllocations}
              className="min-h-[36px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line rounded transition-colors duration-150"
            >
              <i className="fa-solid fa-download text-[10px]" aria-hidden="true"></i>
              <span>Export QUBO</span>
            </button>
          </div>
        )}
      </nav>

      {/* Main Studio Viewport */}
      <main className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto">
        {!state ? (
          <InstantLoader
            variant="foundry"
            rows={5}
            message="Embedding QUBO Graph onto Pegasus QPU..."
            subtext="Loading Ising interaction tensor, binary weights, and transverse annealing trajectory"
          />
        ) : (
          <>
            {activeTab === 'ALLOCATION_BLOTTER' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-circle-check text-cyan-400 text-xs" aria-hidden="true"></i>
                      <span>Ground State Portfolio Discrete Weights ({portfolioAggregates.selectedCount} / {state.targetCardinalityK} Cardinality Selected)</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Optimal binary decision vector x_i ∈ {'{0, 1}'} satisfying exact integer cardinality, turnover penalties, and minimum risk covariance.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-ink-muted block text-[10px] font-sans uppercase">Expected Return</span>
                      <span className="text-emerald-400 font-semibold">{portfolioAggregates.expectedReturn.toFixed(1)}% p.a.</span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px] font-sans uppercase">Annualized Vol</span>
                      <span className="text-amber-400 font-semibold">{portfolioAggregates.volatility.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px] font-sans uppercase">Sharpe Ratio</span>
                      <span className="text-cyan-400 font-semibold">{portfolioAggregates.sharpe.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-surface-elevated border-b border-line-subtle text-ink-muted text-[10px] uppercase tracking-wider">
                        <tr>
                          <th className="px-4 py-3">Asset</th>
                          <th className="px-4 py-3">Sector</th>
                          <th className="px-4 py-3">State x_i</th>
                          <th className="px-4 py-3">Optimal Weight</th>
                          <th className="px-4 py-3">Current Holding</th>
                          <th className="px-4 py-3">Expected Return</th>
                          <th className="px-4 py-3">Volatility (p.a.)</th>
                          <th className="px-4 py-3">Sharpe</th>
                          <th className="px-4 py-3">Turnover Friction</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle">
                        {state.assets.map((asset) => (
                          <tr
                            key={asset.symbol}
                            className={`transition-colors duration-150 ${
                              asset.selected
                                ? 'bg-surface-elevated/40 hover:bg-surface-subtle/60'
                                : 'opacity-55 hover:opacity-85'
                            }`}
                          >
                            <td className="px-4 py-3 font-semibold text-ink-primary flex items-center gap-2">
                              <span className={asset.selected ? 'text-cyan-400' : 'text-ink-muted'}>
                                {asset.symbol}
                              </span>
                              <span className="text-ink-muted text-[11px]">({asset.name})</span>
                            </td>
                            <td className="px-4 py-3 text-ink-secondary text-[11px]">{asset.sector}</td>
                            <td className="px-4 py-3">
                              <span className={`font-semibold ${asset.selected ? 'text-cyan-400' : 'text-ink-muted'}`}>
                                {asset.selected ? '1 (INCLUDED)' : '0 (EXCLUDED)'}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-semibold text-ink-primary">
                              {(asset.weight * 100).toFixed(1)}%
                            </td>
                            <td className="px-4 py-3 text-ink-muted">
                              {(asset.currentHoldingWeight * 100).toFixed(1)}%
                            </td>
                            <td className="px-4 py-3 text-emerald-400">
                              +{(asset.expectedReturnAnnual * 100).toFixed(1)}%
                            </td>
                            <td className="px-4 py-3 text-amber-400">
                              {(asset.volatilityAnnual * 100).toFixed(1)}%
                            </td>
                            <td className="px-4 py-3 text-ink-primary">{asset.sharpeRatio.toFixed(2)}</td>
                            <td className="px-4 py-3 text-ink-secondary">{asset.turnoverPenalty.toFixed(1)} bps</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'QUBO_MATRIX' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-table-cells text-cyan-400 text-xs" aria-hidden="true"></i>
                      <span>Quadratic Unconstrained Binary Optimization (QUBO) Tensor</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Diagonal entries encode linear alpha and variance; off-diagonal entries represent cross-asset covariance and cardinality penalties.
                    </p>
                  </div>

                  {hoveredCell && (
                    <div className="px-3 py-1.5 bg-surface-elevated border border-line rounded text-xs font-mono tabular-nums">
                      <span className="text-ink-muted">Pair: </span>
                      <span className="text-cyan-400 font-semibold">{hoveredCell.rowAsset} × {hoveredCell.colAsset}</span>
                      <span className="text-ink-muted ml-2">Coupling Q_ij: </span>
                      <span className="text-ink-primary font-semibold">{hoveredCell.couplingValue}</span>
                    </div>
                  )}
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-5 overflow-x-auto">
                  <table className="border-collapse text-[10px] font-mono tabular-nums">
                    <thead>
                      <tr>
                        <th className="p-2 text-ink-muted border border-line-subtle bg-surface-elevated"></th>
                        {state.assets.map((a) => (
                          <th
                            key={a.symbol}
                            className="p-2 text-center text-ink-secondary border border-line-subtle bg-surface-elevated min-w-[54px]"
                          >
                            {a.symbol}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.quboMatrix.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="p-2 font-semibold text-ink-secondary border border-line-subtle bg-surface-elevated text-center">
                            {state.assets[rIdx].symbol}
                          </td>
                          {row.map((cell, cIdx) => {
                            const isDiag = cell.isDiagonal;
                            const isSelectedRowCol = state.assets[rIdx].selected && state.assets[cIdx].selected;
                            return (
                              <td
                                key={cIdx}
                                onMouseEnter={() => setHoveredCell(cell)}
                                onMouseLeave={() => setHoveredCell(null)}
                                className={`p-2 text-center border border-line-subtle transition-colors duration-150 cursor-crosshair ${
                                  isDiag
                                    ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                                    : isSelectedRowCol
                                    ? 'bg-emerald-500/10 text-emerald-300'
                                    : 'text-ink-muted hover:bg-surface-subtle'
                                }`}
                              >
                                {cell.couplingValue.toFixed(1)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex flex-wrap items-center gap-6 text-xs font-mono text-ink-muted mt-4 pt-3 border-t border-line-subtle">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 bg-cyan-500/20 border border-cyan-500/50 rounded" />
                      <span>Diagonal Linear Term (c_i)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 bg-emerald-500/15 border border-emerald-500/50 rounded" />
                      <span>Selected Subspace Active Coupling (x_i · x_j = 1)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 bg-surface-elevated border border-line rounded" />
                      <span>Inactive Candidate Pair</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ANNEALING_SCHEDULE' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-wave-square text-cyan-400 text-xs" aria-hidden="true"></i>
                      <span>Transverse Field Annealing Trajectory &amp; Quantum Critical Point</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Driver Hamiltonian A(s) decays as Problem Hamiltonian B(s) ramps up across narrow energy barriers.
                    </p>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-ink-muted">
                    <span>Critical Transition Point: </span>
                    <span className="text-cyan-400 font-semibold">s* = 0.45</span>
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-mono text-ink-muted border-b border-line-subtle pb-2">
                    <span className="uppercase text-[10px] tracking-wider">Energy &amp; Field Amplitude (GHz)</span>
                    <div className="flex flex-wrap items-center gap-4 text-[11px]">
                      <span className="text-cyan-400 flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-cyan-400" /> Driver Field A(s)
                      </span>
                      <span className="text-amber-400 flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-amber-400" /> Problem Hamiltonian B(s)
                      </span>
                      <span className="text-emerald-400 flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-emerald-400" /> Ground State Energy H(s)
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full h-64 bg-surface-primary border border-line-subtle rounded overflow-hidden">
                    <svg className="w-full h-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                      {[0.2, 0.4, 0.6, 0.8].map((pct, i) => (
                        <line
                          key={i}
                          x1={pct * 600}
                          y1="0"
                          x2={pct * 600}
                          y2="240"
                          stroke="currentColor"
                          className="text-line-subtle"
                          strokeDasharray="4 4"
                        />
                      ))}
                      {[0.25, 0.5, 0.75].map((pct, i) => (
                        <line
                          key={i}
                          x1="0"
                          y1={pct * 240}
                          x2="600"
                          y2={pct * 240}
                          stroke="currentColor"
                          className="text-line-subtle"
                          strokeDasharray="4 4"
                        />
                      ))}

                      <path
                        d={`M ${state.schedule
                          .map((pt) => `${pt.s * 600},${220 - (pt.transverseFieldA / 11) * 200}`)
                          .join(' L ')}`}
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="2.5"
                      />

                      <path
                        d={`M ${state.schedule
                          .map((pt) => `${pt.s * 600},${220 - (pt.problemHamiltonianB / 11) * 200}`)
                          .join(' L ')}`}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.5"
                      />

                      <path
                        d={`M ${state.schedule
                          .map((pt) => `${pt.s * 600},${220 - ((-pt.instantaneousEnergy - 1200) / 4000) * 190}`)
                          .join(' L ')}`}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2"
                        strokeDasharray="3 3"
                      />

                      <circle cx="270" cy="120" r="7" fill="none" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="1.5" />
                      <circle cx="270" cy="120" r="3.5" fill="#22d3ee" />
                    </svg>

                    <div className="hidden sm:block absolute top-3 left-4 text-[10px] font-mono text-cyan-400 bg-surface-card/90 px-2 py-0.5 rounded border border-cyan-500/30">
                      Transverse Driver: Superposition initiation
                    </div>
                    <div className="hidden sm:block absolute bottom-3 right-4 text-[10px] font-mono text-amber-400 bg-surface-card/90 px-2 py-0.5 rounded border border-amber-500/30">
                      Target Hamiltonian: Ground state binary alignment
                    </div>
                  </div>

                  <div className="flex justify-between text-[10px] font-mono tabular-nums text-ink-muted">
                    <span>s = 0.0 (Transverse Field)</span>
                    <span>s* = 0.45 (Quantum Critical)</span>
                    <span>s = 1.0 (Problem QUBO)</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'CONSTRAINTS_BENCH' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-sliders text-cyan-400 text-xs" aria-hidden="true"></i>
                      <span>Non-Convex Parameter Calibration &amp; Quantum Execution</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Adjust discrete cardinality constraint K, risk aversion coefficient λ, and turnover budget penalties γ.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunOptimization}
                    disabled={isOptimizing}
                    className="min-h-[44px] px-5 py-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black font-semibold text-xs rounded-md font-mono transition-colors duration-150 flex items-center gap-2"
                  >
                    <i className="fa-solid fa-play text-xs" aria-hidden="true"></i>
                    <span>{isOptimizing ? 'Annealing on Pegasus QPU...' : 'Trigger Quantum Annealing Cycle'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-surface-card border border-line rounded-xl p-5 space-y-3 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-ink-primary uppercase text-[10px] tracking-wider">Cardinality Limit (K)</span>
                      <span className="text-cyan-400 font-semibold">{targetKInput} Assets</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="12"
                      step="1"
                      value={targetKInput}
                      onChange={(e) => setTargetKInput(Number(e.target.value))}
                      className="w-full accent-cyan-400 min-h-[36px]"
                    />
                    <p className="text-[11px] font-sans text-ink-muted">
                      Exact number of non-zero asset allocations permitted in the portfolio. Integer cardinality makes classical optimization NP-hard.
                    </p>
                  </div>

                  <div className="bg-surface-card border border-line rounded-xl p-5 space-y-3 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-ink-primary uppercase text-[10px] tracking-wider">Risk Aversion (λ)</span>
                      <span className="text-amber-400 font-semibold">{riskLambdaInput.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.5"
                      step="0.05"
                      value={riskLambdaInput}
                      onChange={(e) => setRiskLambdaInput(Number(e.target.value))}
                      className="w-full accent-amber-400 min-h-[36px]"
                    />
                    <p className="text-[11px] font-sans text-ink-muted">
                      Penalty weighting portfolio variance relative to linear expected return, penalizing sector clustering.
                    </p>
                  </div>

                  <div className="bg-surface-card border border-line rounded-xl p-5 space-y-3 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-ink-primary uppercase text-[10px] tracking-wider">Turnover Friction (γ)</span>
                      <span className="text-emerald-400 font-semibold">{turnoverGammaInput.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="1.0"
                      step="0.05"
                      value={turnoverGammaInput}
                      onChange={(e) => setTurnoverGammaInput(Number(e.target.value))}
                      className="w-full accent-emerald-400 min-h-[36px]"
                    />
                    <p className="text-[11px] font-sans text-ink-muted">
                      Penalizes churn away from existing desk holdings to suppress slippage during rebalancing.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
