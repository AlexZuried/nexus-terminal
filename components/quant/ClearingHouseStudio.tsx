import React, { useState, useEffect, useMemo } from 'react';
import { clearingHouseService } from '../../services/quant/clearingHouseService';
import { soundService } from '../../services/system/soundService';
import { ClearingHouseState, ClearingMember, BilateralContract } from '../../types';

interface ClearingHouseStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const ClearingHouseStudio: React.FC<ClearingHouseStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<ClearingHouseState>(clearingHouseService.getState());
  const [activeTab, setActiveTab] = useState<'COMPRESSION' | 'WATERFALL' | 'MEMBERS' | 'FORMULAS'>('COMPRESSION');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('cover-2-standard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = clearingHouseService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const activeScenario = useMemo(() => {
    return state.stressScenarios.find((s) => s.id === selectedScenarioId) || state.stressScenarios[0];
  }, [state.stressScenarios, selectedScenarioId]);

  const formatCurrency = (val: number) => {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}k`;
    return `$${val.toLocaleString()}`;
  };

  const handleExecuteCompression = () => {
    const cycle = clearingHouseService.executeCompressionCycle();
    showToast(
      `Cycle #${cycle.cycleNumber} executed: eliminated ${formatCurrency(cycle.eliminatedNotionalUsd)} (${cycle.reductionRatioPct}% reduction).`
    );
  };

  const handleSimulateShock = () => {
    clearingHouseService.simulateWaterfallShock(selectedScenarioId);
    showToast(
      `Injected ${activeScenario.title}: ${formatCurrency(activeScenario.projectedTotalLossUsd)} absorbed across waterfall.`
    );
  };

  const handleResetShock = () => {
    clearingHouseService.resetWaterfallSimulation();
    showToast('Default waterfall restored to baseline solvency state.');
  };

  const handleMarginCall = (member: ClearingMember) => {
    clearingHouseService.issueMarginCall(member.id);
    showToast(`Margin call fulfilled: +$20M Initial Margin posted for ${member.name}.`);
  };

  const handleNovate = (contract: BilateralContract) => {
    clearingHouseService.novateContract(contract.id);
    showToast(`Contract ${contract.id} novated to Central Counterparty (CCP).`);
  };

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden select-none">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated border border-emerald-500/40 text-emerald-400 px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-3 text-xs font-mono tabular-nums">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-ink-muted hover:text-ink-primary whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Standalone Header */}
      {!embedded && (
        <header className="border-b border-line-subtle bg-surface-elevated px-4 py-3 shrink-0">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-ink-primary">
                  Clearing House & CCP Netting Studio
                </h1>
                <span className="text-[11px] font-mono text-emerald-400">CPMI-IOSCO</span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Multilateral Portfolio Compression · Central Counterparty Novation · 5-Layer Default Waterfall
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleExecuteCompression}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:opacity-90 text-black whitespace-nowrap shrink-0"
              >
                Run Compression
              </button>
              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}
              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary border border-line whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>

          <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-line-subtle grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Gross Notional</div>
              <div className="text-sm font-semibold text-ink-primary">{formatCurrency(state.totalGrossNotionalUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Net Notional</div>
              <div className="text-sm font-semibold text-sky-400">
                {formatCurrency(state.totalNetNotionalUsd)}{' '}
                <span className="text-[10px] text-emerald-400">({state.compressionEfficiencyPct}%)</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">CCP Initial Margin</div>
              <div className="text-sm font-semibold text-emerald-400">{formatCurrency(state.totalInitialMarginUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Default Fund</div>
              <div className="text-sm font-semibold text-accent">{formatCurrency(state.totalDefaultFundUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Skin-In-The-Game</div>
              <div className="text-sm font-semibold text-ink-primary">{formatCurrency(state.ccpSkinInTheGameUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Clearing Members</div>
              <div className="text-sm font-semibold text-ink-primary">{state.members.length} Active</div>
            </div>
          </div>
        </header>
      )}

      {/* 2. Tab Controls */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/60 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'COMPRESSION', label: 'Multilateral Compression' },
              { id: 'WATERFALL', label: 'Default Waterfall & Shock Sim' },
              { id: 'MEMBERS', label: 'Clearing Members' },
              { id: 'FORMULAS', label: 'Risk Math & Models' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setActiveTab(tab.id as typeof activeTab);
                  }}
                  className={`py-2.5 text-xs transition-colors border-b-2 whitespace-nowrap shrink-0 ${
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

          {embedded && (
            <div className="flex items-center gap-3 shrink-0 py-1.5">
              <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                Compressed: <strong className="text-emerald-400">{state.compressionEfficiencyPct}%</strong>
              </span>
              <button
                type="button"
                onClick={handleExecuteCompression}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-accent hover:opacity-90 text-black whitespace-nowrap shrink-0"
              >
                Run Compression
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Main Content */}
      <main className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-7xl w-full mx-auto p-4 flex flex-col gap-5">
          {activeTab === 'COMPRESSION' && (
            <div className="space-y-5">
              <div className="bg-surface-card border border-line-subtle rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <span className="text-[10px] font-mono font-semibold text-accent uppercase tracking-wider">
                    Quant Cycle Elimination · Zero Delta Shift (&lt;0.01 bps)
                  </span>
                  <h2 className="text-lg font-display font-semibold text-ink-primary">
                    TriOptima / Quantile Multilateral Compression
                  </h2>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Redundant gross bilateral contracts form cyclic loops across dealers. Constrained graph optimization collapses gross notional by 83.2% without altering net market risk or Greeks.
                  </p>
                </div>

                <div className="bg-surface-elevated border border-line-subtle p-4 rounded-xl flex items-center gap-5 font-mono tabular-nums shrink-0 flex-wrap">
                  <div className="space-y-1">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Pre-Compression Gross</div>
                    <div className="text-base font-semibold text-rose-400">
                      {formatCurrency(state.totalGrossNotionalUsd)}
                    </div>
                    <div className="w-28 bg-surface-primary h-1.5 rounded overflow-hidden">
                      <div className="bg-rose-500 h-full w-full" />
                    </div>
                  </div>

                  <span className="text-ink-muted">-&gt;</span>

                  <div className="space-y-1">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Post-Compression Net</div>
                    <div className="text-base font-semibold text-emerald-400">
                      {formatCurrency(state.totalNetNotionalUsd)}
                    </div>
                    <div className="w-28 bg-surface-primary h-1.5 rounded overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full"
                        style={{
                          width: `${(state.totalNetNotionalUsd / state.totalGrossNotionalUsd) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExecuteCompression}
                    className="px-4 py-2.5 bg-accent hover:opacity-90 text-black rounded-lg text-xs font-sans font-semibold whitespace-nowrap shrink-0"
                  >
                    Execute Live Cycle
                  </button>
                </div>
              </div>

              <div className="bg-surface-card border border-line-subtle rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Compressible Bilateral Swaps & Derivatives Matrix
                  </h3>
                  <span className="text-[11px] font-mono text-ink-muted">
                    {state.contracts.length} Bilateral Legs
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead className="bg-surface-elevated text-ink-muted font-sans text-[10px] uppercase border-b border-line-subtle">
                      <tr>
                        <th className="py-2.5 px-4">Contract ID</th>
                        <th className="py-2.5 px-3">Party A</th>
                        <th className="py-2.5 px-3">Party B</th>
                        <th className="py-2.5 px-3">Instrument</th>
                        <th className="py-2.5 px-3 text-right">Notional</th>
                        <th className="py-2.5 px-3 text-right">MTM Value</th>
                        <th className="py-2.5 px-3">Direction</th>
                        <th className="py-2.5 px-3">Novation</th>
                        <th className="py-2.5 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {state.contracts.map((contract) => (
                        <tr key={contract.id} className="hover:bg-surface-subtle/50 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-accent">{contract.id}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                              {contract.partyA}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                              {contract.partyB}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-sans font-semibold text-ink-primary">{contract.instrument}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-ink-primary">
                            {formatCurrency(contract.grossNotionalUsd)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold ${
                              contract.mtmValueUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {contract.mtmValueUsd >= 0 ? '+' : ''}
                            {formatCurrency(contract.mtmValueUsd)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                contract.direction.includes('LONG') || contract.direction.includes('RECEIVE')
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {contract.direction}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                contract.novationStatus === 'NOVATED_TO_CCP'
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-accent-soft text-accent border border-accent/30'
                              }`}
                            >
                              {contract.novationStatus === 'NOVATED_TO_CCP' ? 'CCP CLEARED' : 'BILATERAL'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            {contract.novationStatus !== 'NOVATED_TO_CCP' ? (
                              <button
                                type="button"
                                onClick={() => handleNovate(contract)}
                                className="px-2.5 py-1 bg-accent-soft hover:bg-accent hover:text-black text-accent rounded text-[10px] font-semibold border border-accent/30 whitespace-nowrap shrink-0"
                              >
                                Novate to CCP
                              </button>
                            ) : (
                              <span className="text-[10px] text-ink-muted">Multilateral Net</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
                <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Compression Cycle Audit Log
                  </h3>
                  <span className="text-[10px] font-mono tabular-nums text-emerald-400">
                    Eliminated:{' '}
                    {formatCurrency(state.compressionCycles.reduce((s, c) => s + c.eliminatedNotionalUsd, 0))}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                  {state.compressionCycles.map((cycle) => (
                    <div
                      key={cycle.id}
                      className="bg-surface-elevated border border-line-subtle p-3.5 rounded-lg space-y-2 font-mono tabular-nums text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-primary">Cycle #{cycle.cycleNumber}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            cycle.status === 'COMPLETED'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-accent-soft text-accent'
                          }`}
                        >
                          {cycle.status}
                        </span>
                      </div>
                      <div className="font-sans text-[11px] text-ink-muted">{cycle.name}</div>
                      <div className="flex justify-between text-ink-secondary pt-1 border-t border-line-subtle">
                        <span className="font-sans">Eliminated</span>
                        <span className="font-semibold text-emerald-400">
                          {formatCurrency(cycle.eliminatedNotionalUsd)}
                        </span>
                      </div>
                      <div className="flex justify-between text-ink-secondary">
                        <span className="font-sans">Reduction Ratio</span>
                        <span className="font-semibold text-accent">{cycle.reductionRatioPct}%</span>
                      </div>
                      <div className="flex justify-between text-ink-muted text-[10px]">
                        <span>Shift Tolerance: {cycle.riskShiftToleranceBps} bps</span>
                        <span>{cycle.executedAt}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'WATERFALL' && (
            <div className="space-y-4">
              <div className="bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <span className="text-[10px] font-mono font-semibold text-accent uppercase">
                    Stress Testing Engine · CPMI-IOSCO
                  </span>
                  <h3 className="text-sm font-semibold text-ink-primary mt-0.5">Select Systemic Default Scenario</h3>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={selectedScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="bg-surface-primary border border-line text-ink-primary text-xs font-mono rounded-lg px-3 py-2 outline-none focus:border-accent"
                  >
                    {state.stressScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.title} ({sc.marketPlungePct}%)
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleSimulateShock}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Trigger Shock
                  </button>

                  {state.isSimulatingShock && (
                    <button
                      type="button"
                      onClick={handleResetShock}
                      className="px-3 py-2 bg-surface-elevated hover:bg-surface-subtle text-ink-secondary rounded-lg text-xs border border-line whitespace-nowrap shrink-0"
                    >
                      Reset Baseline
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-surface-elevated border border-line-subtle p-4 rounded-xl flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="text-ink-muted">Active Scenario:</span>{' '}
                  <strong className="text-ink-primary">{activeScenario.title}</strong>
                  <p className="text-ink-muted text-[11px] mt-0.5">{activeScenario.description}</p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-ink-muted font-sans text-[10px] uppercase">Projected Loss</div>
                  <div className="text-base font-semibold text-rose-400">
                    {formatCurrency(activeScenario.projectedTotalLossUsd)}
                  </div>
                </div>
              </div>

              <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    5-Layer CCP Default Waterfall (Loss Absorption Hierarchy)
                  </h3>
                  <span className="text-[10px] font-mono text-ink-muted">PFMI Principle 13</span>
                </div>

                {state.waterfallLayers.map((layer) => {
                  const pctAbsorbed =
                    layer.totalCapacityUsd > 0
                      ? Math.min(100, Math.round((layer.absorbedLossUsd / layer.totalCapacityUsd) * 100))
                      : 0;

                  return (
                    <div
                      key={layer.layer}
                      className={`p-4 rounded-xl border ${
                        layer.status === 'EXHAUSTED'
                          ? 'bg-rose-500/10 border-rose-500/40'
                          : layer.status === 'ABSORBING'
                          ? 'bg-accent-soft border-accent/40'
                          : 'bg-surface-elevated border-line-subtle'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono tabular-nums">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-surface-card border border-line-subtle text-ink-secondary text-[10px] font-semibold">
                              L{layer.layer}
                            </span>
                            <span className="font-sans text-sm font-semibold text-ink-primary">{layer.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                layer.status === 'EXHAUSTED'
                                  ? 'bg-rose-500/15 text-rose-400'
                                  : layer.status === 'ABSORBING'
                                  ? 'bg-accent-soft text-accent'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              {layer.status}
                            </span>
                          </div>
                          <p className="font-sans text-[11px] text-ink-muted mt-1">{layer.description}</p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs text-ink-secondary">
                            Absorbed: <strong className="text-rose-400">{formatCurrency(layer.absorbedLossUsd)}</strong> /{' '}
                            {formatCurrency(layer.totalCapacityUsd)}
                          </div>
                          <div className="text-[10px] text-ink-muted">
                            Remaining: {formatCurrency(layer.remainingCapacityUsd)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 w-full bg-surface-primary h-2 rounded overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            layer.status === 'EXHAUSTED'
                              ? 'bg-rose-500'
                              : layer.status === 'ABSORBING'
                              ? 'bg-accent'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(pctAbsorbed, 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'MEMBERS' && (
            <div className="bg-surface-card border border-line-subtle rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                  Institutional Clearing Members & Capital Adequacy
                </h3>
                <span className="text-[11px] font-mono text-ink-muted">{state.members.length} Supervised Members</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-surface-elevated text-ink-muted font-sans text-[10px] uppercase border-b border-line-subtle">
                    <tr>
                      <th className="py-2.5 px-4">Member Name</th>
                      <th className="py-2.5 px-3">Tier</th>
                      <th className="py-2.5 px-3 text-right">Gross Notional</th>
                      <th className="py-2.5 px-3 text-right">Net Notional</th>
                      <th className="py-2.5 px-3 text-right">IM Posted</th>
                      <th className="py-2.5 px-3 text-right">Required</th>
                      <th className="py-2.5 px-3 text-right">DF Paid-in</th>
                      <th className="py-2.5 px-3 text-center">Health</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {state.members.map((member) => (
                      <tr
                        key={member.id}
                        className={`hover:bg-surface-subtle/50 transition-colors ${
                          member.status === 'DEFAULTED' ? 'bg-rose-500/10' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4 font-sans">
                          <div className="font-semibold text-ink-primary flex items-center gap-1.5">
                            <span>{member.name}</span>
                            <span className="text-[10px] px-1 rounded bg-surface-elevated font-mono text-ink-muted">
                              {member.code}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold text-ink-secondary bg-surface-elevated px-1.5 py-0.5 rounded">
                            {member.tier.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-secondary">
                          {formatCurrency(member.grossNotionalUsd)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold ${
                            member.netNotionalUsd >= 0 ? 'text-emerald-400' : 'text-accent'
                          }`}
                        >
                          {member.netNotionalUsd >= 0 ? '+' : ''}
                          {formatCurrency(member.netNotionalUsd)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-400">
                          {formatCurrency(member.initialMarginPostedUsd)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-muted">
                          {formatCurrency(member.requiredMarginUsd)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-accent">
                          {formatCurrency(member.defaultFundContributionUsd)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`font-semibold ${
                              member.marginHealthPct >= 115
                                ? 'text-emerald-400'
                                : member.marginHealthPct >= 100
                                ? 'text-accent'
                                : 'text-rose-400'
                            }`}
                          >
                            {member.marginHealthPct}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              member.status === 'HEALTHY'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : member.status === 'MARGIN_CALLED'
                                ? 'bg-accent-soft text-accent'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {member.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleMarginCall(member)}
                            className="px-2.5 py-1 bg-surface-elevated hover:bg-accent hover:text-black text-ink-secondary rounded text-[10px] font-semibold border border-line-subtle whitespace-nowrap shrink-0"
                          >
                            Issue Call
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'FORMULAS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
                <div className="text-accent font-sans font-semibold uppercase tracking-wider">
                  CPMI-IOSCO &quot;Cover 2&quot; Capital Standard
                </div>
                <p className="font-sans text-ink-secondary leading-relaxed">
                  Under PFMI Principle 4, the clearing house maintains financial resources sufficient to withstand simultaneous default of its two largest member exposures:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-emerald-400 font-semibold">
                  DF_min = max_(i != j) [ Loss_i + Loss_j - IM_i - IM_j ] + SITG
                </div>
                <p className="font-sans text-ink-muted text-[11px]">
                  Top two exposures account for $485M in tail risk, covered by $250M SITG and $490M mutualized default fund.
                </p>
              </div>

              <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
                <div className="text-emerald-400 font-sans font-semibold uppercase tracking-wider">
                  Multilateral Netting & Graph Compression
                </div>
                <p className="font-sans text-ink-secondary leading-relaxed">
                  Solves the minimum-norm directed graph circulation problem across bilateral exposure matrices with zero risk drift:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-sky-300 font-semibold">
                  min SUM |N&apos;_ij| s.t. SUM_j N&apos;_ij = SUM_j N_ij for all i
                </div>
                <p className="font-sans text-ink-muted text-[11px]">
                  Reduces counterparty gross credit exposure by over 80% while preserving exact net portfolio deltas and Greeks.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
