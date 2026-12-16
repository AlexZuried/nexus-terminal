import React, { useState, useEffect } from 'react';
import { mevArbitrageService } from '../../services/quant/mevArbitrageService';
import { soundService } from '../../services/system/soundService';
import {
  MevArbitrageState,
  FlashLoanSimulationConfig,
  TriangularArbitragePath,
  CexDexSpreadOpportunity
} from '../../types';

interface MevArbitrageStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const MevArbitrageStudio: React.FC<MevArbitrageStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
  onOpenOneTerminal
}) => {
  const [state, setState] = useState<MevArbitrageState>(mevArbitrageService.getState());
  const [activeTab, setActiveTab] = useState<'TRIANGULAR' | 'CEX_DEX' | 'FLASH_LAB' | 'MEMPOOL' | 'BLOTTER'>('TRIANGULAR');
  const [simConfig, setSimConfig] = useState<FlashLoanSimulationConfig>(state.activeSimulation);
  const [privateRpcShield, setPrivateRpcShield] = useState(true);
  const [executingPathId, setExecutingPathId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = mevArbitrageService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const handleExecuteTriangular = (path: TriangularArbitragePath) => {
    setExecutingPathId(path.id);
    setTimeout(() => {
      mevArbitrageService.executeFlashArbitrage(path.id);
      setExecutingPathId(null);
    }, 600);
  };

  const handleExecuteCexDex = (opp: CexDexSpreadOpportunity) => {
    mevArbitrageService.executeCexDexArbitrage(opp.id);
  };

  const handleSimConfigChange = (updated: Partial<FlashLoanSimulationConfig>) => {
    const newConfig = { ...simConfig, ...updated };
    setSimConfig(newConfig);
    mevArbitrageService.updateSimulationConfig(newConfig);
  };

  const grossRev = simConfig.borrowAmountUsd * 0.0035;
  const flashFee = simConfig.borrowAmountUsd * (simConfig.provider === 'AAVE_V3' ? 0.0005 : 0);
  const gasCost = ((285000 * (simConfig.gasGwei + simConfig.priorityFeeGwei)) / 1e9) * 3485;
  const netOperating = Math.max(0, grossRev - flashFee - gasCost);
  const builderTip = netOperating * (simConfig.builderBribePct / 100);
  const netRetained = netOperating - builderTip;

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-y-auto select-none">
      {!embedded && (
        <div className="border-b border-line-subtle bg-surface-elevated px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 text-lg">
              <i className="fa-solid fa-bolt-lightning"></i>
            </div>
            <div>
              <h1 className="font-display text-sm sm:text-base font-bold text-ink-primary tracking-tight">
                Cross-DEX Triangulation, Flash Loan & MEV Radar
              </h1>
              <p className="text-xs text-ink-muted">
                Bellman-Ford Negative Cycle Pathfinding, CeFi-DeFi Spreads & Mempool Protection
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-card hover:bg-surface-subtle border border-amber-500/30 text-amber-300 rounded-lg text-xs font-mono transition-colors duration-150 flex items-center gap-1.5"
                title="Open ONE Terminal CLI: MEV <GO>"
              >
                <i className="fa-solid fa-terminal text-[11px]"></i>
                <span>MEV &lt;GO&gt;</span>
              </button>
            )}

            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary rounded-lg text-xs font-mono transition-colors duration-150 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-arrow-left text-[11px]"></i>
                <span>Back to Trade</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 px-4 py-3 bg-surface-primary border-b border-line-subtle shrink-0 font-mono tabular-nums">
          <div className="bg-surface-card border border-line p-2.5 rounded-lg">
            <div className="text-[10px] text-ink-muted uppercase tracking-wider">Total MEV Captured</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">
              ${state.totalMevCapturedUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-emerald-400/80 mt-0.5">Zero Capital at Risk</div>
          </div>

          <div className="bg-surface-card border border-line p-2.5 rounded-lg">
            <div className="text-[10px] text-ink-muted uppercase tracking-wider">Total Gas Consumed</div>
            <div className="text-base font-bold text-rose-400 mt-0.5">
              ${state.totalGasConsumedUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-ink-muted mt-0.5">L1 + L2 Priority Tips</div>
          </div>

          <div className="bg-surface-card border border-line p-2.5 rounded-lg">
            <div className="text-[10px] text-ink-muted uppercase tracking-wider">Average Route Spread</div>
            <div className="text-base font-bold text-sky-300 mt-0.5">
              +{state.averageRoiBps.toFixed(1)} bps
            </div>
            <div className="text-[10px] text-sky-400/80 mt-0.5">Net of Flash & Gas</div>
          </div>

          <div className="bg-surface-card border border-line p-2.5 rounded-lg">
            <div className="text-[10px] text-ink-muted uppercase tracking-wider">Active Searcher Nodes</div>
            <div className="text-base font-bold text-ink-primary mt-0.5">{state.activeArbBotsOnline} Nodes</div>
            <div className="text-[10px] text-emerald-400">Sub-5ms Mempool Latency</div>
          </div>

          <div className="bg-surface-card border border-line p-2.5 rounded-lg col-span-2 md:col-span-1">
            <div className="text-[10px] text-ink-muted uppercase tracking-wider">Flash Loan Venues</div>
            <div className="text-base font-bold text-amber-300 mt-0.5">4 Protocols</div>
            <div className="text-[10px] text-ink-muted mt-0.5">Aave · Maker · Balancer · Uni</div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 px-4 border-b border-line-subtle bg-surface-elevated/60 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: 'TRIANGULAR', label: `Triangular Paths (${state.triangularPaths.length})`, icon: 'fa-arrows-spin' },
          { id: 'CEX_DEX', label: `CeFi-DeFi Spreads (${state.cexDexOpportunities.length})`, icon: 'fa-scale-balanced' },
          { id: 'FLASH_LAB', label: 'Flash Loan & Builder Lab', icon: 'fa-flask-vial' },
          { id: 'MEMPOOL', label: 'Mempool Sandwich Shield', icon: 'fa-shield-virus' },
          { id: 'BLOTTER', label: `Execution Blotter (${state.executionHistory.length})`, icon: 'fa-receipt' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              soundService.playClick();
              setActiveTab(tab.id as typeof activeTab);
            }}
            className={`min-h-[44px] sm:min-h-0 flex items-center gap-2 px-3 py-2.5 text-xs font-mono font-bold border-b-2 whitespace-nowrap shrink-0 tabular-nums transition-colors duration-150 ${
              activeTab === tab.id
                ? 'text-accent border-accent bg-accent-soft/40'
                : 'text-ink-muted border-transparent hover:text-ink-primary hover:bg-surface-subtle/40'
            }`}
          >
            <i className={`fa-solid ${tab.icon}`}></i>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Main Tab Content */}
      <div className="p-4 flex-1 overflow-y-auto">
        {activeTab === 'TRIANGULAR' && (
          <div className="flex flex-col gap-4">
            <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 text-sm shrink-0">
                  <i className="fa-solid fa-circle-nodes"></i>
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-ink-primary uppercase">
                    Bellman-Ford Cyclic Negative Weight Path Formulation
                  </div>
                  <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                    w(u, v) = -ln[ R(u, v) · (1 - fee) ] ⟹ Negative Cycle: ∏ Rᵢ(1 - fᵢ) &gt; 1.0
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className="text-ink-muted">Scanner Cadence:</span>
                <span className="text-emerald-400 font-bold bg-surface-primary px-2.5 py-1 rounded border border-line">
                  Every 3.8s (Block Time)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.triangularPaths.map(path => {
                const isExecuting = executingPathId === path.id;

                return (
                  <div
                    key={path.id}
                    className="bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-3 hover:border-amber-500/40 transition-colors duration-150"
                  >
                    <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-xs font-bold text-ink-primary">{path.id}</span>
                        <span className="text-[10px] bg-surface-subtle text-amber-300 border border-line px-2 py-0.5 rounded font-bold">
                          {path.chain}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="text-xs text-emerald-400 font-bold">+{path.grossProfitBps} bps</span>
                        <span className="text-[10px] text-ink-muted ml-1.5">(${path.netProfitUsd.toLocaleString()})</span>
                      </div>
                    </div>

                    <div className="bg-surface-primary border border-line-subtle p-3 rounded-lg flex flex-col gap-2 font-mono text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-muted">Leg 1:</span>
                        <span className="text-sky-300 font-bold">{path.pairs[0]}</span>
                        <span className="text-[10px] text-ink-muted">via {path.venues[0]}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-line-subtle pt-1">
                        <span className="text-ink-muted">Leg 2:</span>
                        <span className="text-purple-300 font-bold">{path.pairs[1]}</span>
                        <span className="text-[10px] text-ink-muted">via {path.venues[1]}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-line-subtle pt-1">
                        <span className="text-ink-muted">Leg 3:</span>
                        <span className="text-amber-300 font-bold">{path.pairs[2]}</span>
                        <span className="text-[10px] text-ink-muted">via {path.venues[2]}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                      <div className="bg-surface-primary p-2 rounded border border-line-subtle">
                        <span className="text-ink-muted block text-[10px] uppercase">Optimal Input</span>
                        <span className="text-ink-primary font-bold">${path.optimalInputUsd.toLocaleString()}</span>
                      </div>
                      <div className="bg-surface-primary p-2 rounded border border-line-subtle">
                        <span className="text-ink-muted block text-[10px] uppercase">Flash Venue</span>
                        <span className="text-purple-300 font-bold">{path.recommendedFlashLoanVenue}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleExecuteTriangular(path)}
                      disabled={isExecuting}
                      className="min-h-[44px] sm:min-h-0 w-full py-2 bg-amber-500 hover:bg-amber-400 text-black font-mono font-bold text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 mt-1 tabular-nums disabled:opacity-60"
                    >
                      <i className="fa-solid fa-bolt"></i>
                      <span>
                        {isExecuting ? 'Broadcasting Flash Bundle...' : `Capture +$${path.netProfitUsd.toLocaleString()} via Flash Loan`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'CEX_DEX' && (
          <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center gap-1.5">
                <i className="fa-solid fa-scale-balanced"></i>
                Cross-Venue CeFi vs. DeFi Tick Discrepancy Matrix
              </span>
              <span className="text-[10px] text-ink-muted font-mono">Sub-Second Price Polling</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="text-ink-muted border-b border-line-subtle text-left">
                    <th className="pb-2">Asset</th>
                    <th className="pb-2">CeFi Venue & Price</th>
                    <th className="pb-2">DeFi Pool & Price</th>
                    <th className="pb-2">Spread (bps)</th>
                    <th className="pb-2">Execution Flow</th>
                    <th className="pb-2">Available Capacity</th>
                    <th className="pb-2">Net Profit</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.cexDexOpportunities.map(opp => (
                    <tr key={opp.id} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                      <td className="py-3 text-ink-primary font-bold">{opp.asset}</td>
                      <td className="py-3">
                        <div className="text-ink-primary font-bold">${opp.cexPrice.toLocaleString()}</div>
                        <div className="text-[10px] text-ink-muted">{opp.cexVenue}</div>
                      </td>
                      <td className="py-3">
                        <div className="text-sky-300 font-bold">${opp.dexPrice.toLocaleString()}</div>
                        <div className="text-[10px] text-ink-muted">{opp.dexVenue} ({opp.poolFeeTier})</div>
                      </td>
                      <td className="py-3 text-emerald-400 font-bold">+{opp.spreadBps} bps</td>
                      <td className="py-3">
                        <span className="text-[10px] bg-purple-500/15 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded font-bold">
                          {opp.direction}
                        </span>
                      </td>
                      <td className="py-3 text-ink-secondary">${(opp.availableCapacityUsd / 1000000).toFixed(2)}M</td>
                      <td className="py-3 text-emerald-400 font-bold">+${opp.netProfitAfterGasUsd.toLocaleString()}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleExecuteCexDex(opp)}
                          className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded transition-colors duration-150 flex items-center gap-1.5 ml-auto"
                        >
                          <i className="fa-solid fa-bolt"></i>
                          <span>Arb Spread</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'FLASH_LAB' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                <span className="text-xs font-mono font-bold text-purple-300 uppercase flex items-center gap-1.5">
                  <i className="fa-solid fa-sliders"></i>
                  Flash Loan Parameters
                </span>
                <span className="text-[10px] text-ink-muted font-mono">Uncollateralized Borrow</span>
              </div>

              <div>
                <label className="text-[11px] text-ink-muted font-mono uppercase block mb-1">Flash Loan Protocol</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'AAVE_V3', label: 'Aave v3 (0.05% fee)' },
                    { id: 'MAKER_DSS_FLASH', label: 'Maker DssFlash (0.0%)' },
                    { id: 'BALANCER_V2', label: 'Balancer v2 (0.0%)' },
                    { id: 'UNISWAP_V3', label: 'Uniswap v3 FlashSwap' }
                  ].map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSimConfigChange({ provider: p.id as FlashLoanSimulationConfig['provider'] })}
                      className={`min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono rounded border transition-colors duration-150 text-left ${
                        simConfig.provider === p.id
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/50 font-bold'
                          : 'bg-surface-primary text-ink-muted border-line hover:text-ink-primary'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-ink-muted font-mono uppercase block mb-1 tabular-nums">
                  Borrow Notional Amount (${(simConfig.borrowAmountUsd / 1000000).toFixed(1)}M)
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[500000, 1000000, 2500000, 5000000].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleSimConfigChange({ borrowAmountUsd: amt })}
                      className={`min-h-[44px] sm:min-h-0 px-2 py-1 text-xs font-mono tabular-nums rounded border transition-colors duration-150 ${
                        simConfig.borrowAmountUsd === amt
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/50 font-bold'
                          : 'bg-surface-primary text-ink-muted border-line hover:text-ink-primary'
                      }`}
                    >
                      ${(amt / 1000000).toFixed(1)}M
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-ink-muted font-mono uppercase block mb-1">Base Gas (Gwei)</label>
                  <input
                    type="number"
                    value={simConfig.gasGwei}
                    onChange={e => handleSimConfigChange({ gasGwei: parseFloat(e.target.value) || 20 })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-2 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-ink-muted font-mono uppercase block mb-1">Priority Tip (Gwei)</label>
                  <input
                    type="number"
                    value={simConfig.priorityFeeGwei}
                    onChange={e => handleSimConfigChange({ priorityFeeGwei: parseFloat(e.target.value) || 2 })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-2 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                  <span className="text-ink-muted uppercase">Flashbots Builder Bribe</span>
                  <span className="text-amber-400 font-bold">{simConfig.builderBribePct}% of MEV</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="95"
                  step="5"
                  value={simConfig.builderBribePct}
                  onChange={e => handleSimConfigChange({ builderBribePct: parseInt(e.target.value, 10) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-ink-muted font-mono mt-0.5">
                  <span>50% (Higher Revert Risk)</span>
                  <span>95% (Priority Block Inclusion)</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between border-b border-line-subtle pb-2 mb-3">
                  <span className="text-xs font-mono font-bold text-ink-primary uppercase">
                    Atomic Flash Arbitrage Waterfall Breakdown
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono tabular-nums">Simulated Net Spread: +35.0 bps</span>
                </div>

                <div className="flex flex-col gap-2 font-mono tabular-nums text-xs">
                  <div className="flex justify-between p-2.5 rounded bg-surface-primary border border-line-subtle">
                    <span className="text-ink-muted">Gross Arbitrage Revenue:</span>
                    <span className="text-ink-primary font-bold">+${grossRev.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded bg-surface-primary border border-line-subtle">
                    <span className="text-ink-muted">Flash Loan Fee ({simConfig.provider}):</span>
                    <span className="text-rose-400 font-bold">-${flashFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded bg-surface-primary border border-line-subtle">
                    <span className="text-ink-muted">Ethereum L1 Execution Gas Cost:</span>
                    <span className="text-rose-400 font-bold">-${gasCost.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded bg-surface-primary border border-line-subtle">
                    <span className="text-ink-muted">Flashbots Block Builder Bribe ({simConfig.builderBribePct}%):</span>
                    <span className="text-amber-400 font-bold">-${builderTip.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-3 rounded bg-emerald-500/10 border border-emerald-500/40 text-sm">
                    <span className="text-emerald-300 font-bold">Net Retained Searcher Profit:</span>
                    <span className="text-emerald-400 font-bold">+${netRetained.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundService.playSuccess();
                  mevArbitrageService.executeFlashArbitrage('TRI-ETH-01', simConfig.borrowAmountUsd);
                  setActiveTab('BLOTTER');
                }}
                className="min-h-[44px] sm:min-h-0 w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-mono font-bold text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-2"
              >
                <i className="fa-solid fa-play"></i>
                <span>Simulate & Execute Flash Loan Bundle</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'MEMPOOL' && (
          <div className="flex flex-col gap-4">
            <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${
                  privateRpcShield ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                }`}>
                  <i className={`fa-solid ${privateRpcShield ? 'fa-shield-halved' : 'fa-triangle-exclamation'}`}></i>
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-ink-primary uppercase">
                    Mempool Protection Status: {privateRpcShield ? 'ACTIVE (FLASHBOTS PROTECT)' : 'EXPOSED (PUBLIC MEMPOOL)'}
                  </div>
                  <div className="text-[11px] text-ink-muted font-mono">
                    Routes institutional swaps via private searcher bundles with zero sandwich leakage.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPrivateRpcShield(!privateRpcShield);
                  soundService.playClick();
                }}
                className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors duration-150 flex items-center gap-1.5 ${
                  privateRpcShield
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}
              >
                <i className="fa-solid fa-power-off"></i>
                <span>Toggle Private RPC Shield</span>
              </button>
            </div>

            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                <span className="text-xs font-mono font-bold text-rose-400 uppercase flex items-center gap-1.5">
                  <i className="fa-solid fa-radar"></i>
                  Live Mempool Sandwich & Frontrun Attack Radar
                </span>
                <span className="text-[10px] text-ink-muted font-mono">Real-time P2P Mempool Sniffer</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="text-ink-muted border-b border-line-subtle text-left">
                      <th className="pb-2">Victim TxHash</th>
                      <th className="pb-2">Victim Swap</th>
                      <th className="pb-2">Slippage</th>
                      <th className="pb-2">Threat Level</th>
                      <th className="pb-2">Attacker Bot</th>
                      <th className="pb-2">Attacker Gas</th>
                      <th className="pb-2">Potential Loss</th>
                      <th className="pb-2 text-right">Protection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {state.mempoolThreats.map(threat => (
                      <tr key={threat.txHash} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                        <td className="py-2.5 text-ink-secondary">{threat.txHash}</td>
                        <td className="py-2.5 text-ink-primary">
                          ${(threat.victimAmountInUsd / 1000).toFixed(0)}k {threat.tokenIn} ➔ {threat.tokenOut}
                        </td>
                        <td className="py-2.5 text-amber-300 font-bold">{threat.slippageTolerancePct}%</td>
                        <td className="py-2.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                            threat.threatLevel === 'CRITICAL' ? 'bg-rose-500/15 text-rose-300 border-rose-500/40' :
                            threat.threatLevel === 'HIGH' ? 'bg-orange-500/15 text-orange-300 border-orange-500/40' :
                            'bg-yellow-500/15 text-yellow-300 border-yellow-500/40'
                          }`}>
                            {threat.threatLevel}
                          </span>
                        </td>
                        <td className="py-2.5 text-purple-300">{threat.detectedAttacker}</td>
                        <td className="py-2.5 text-ink-secondary">{threat.frontrunGasPriceGwei} Gwei</td>
                        <td className="py-2.5 text-rose-400 font-bold">-${threat.potentialLossUsd.toLocaleString()}</td>
                        <td className="py-2.5 text-right">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                            threat.mevShieldStatus === 'PROTECTED_BY_PRIVATE_RPC'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          }`}>
                            {threat.mevShieldStatus === 'PROTECTED_BY_PRIVATE_RPC' ? 'SHIELDED' : 'EXPOSED'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'BLOTTER' && (
          <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-mono font-bold text-ink-primary uppercase flex items-center gap-1.5">
                <i className="fa-solid fa-receipt text-emerald-400"></i>
                Flash Loan Arbitrage Execution Blotter
              </span>
              <span className="text-[10px] text-ink-muted font-mono">Atomic Settlement Receipts</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="text-ink-muted border-b border-line-subtle text-left">
                    <th className="pb-2">TxHash</th>
                    <th className="pb-2">Timestamp</th>
                    <th className="pb-2">Strategy</th>
                    <th className="pb-2">Chain</th>
                    <th className="pb-2">Borrowed ($)</th>
                    <th className="pb-2">Gross Revenue</th>
                    <th className="pb-2">Gas + Fees</th>
                    <th className="pb-2">Builder Tip</th>
                    <th className="pb-2">Net Profit</th>
                    <th className="pb-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.executionHistory.map(item => (
                    <tr key={item.txHash} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                      <td className="py-2.5 text-sky-300 font-bold">{item.txHash.slice(0, 10)}...</td>
                      <td className="py-2.5 text-ink-muted">{new Date(item.timestamp).toLocaleTimeString()}</td>
                      <td className="py-2.5 text-ink-primary font-bold">{item.strategyType}</td>
                      <td className="py-2.5 text-ink-secondary">{item.chain}</td>
                      <td className="py-2.5">${(item.borrowedAmountUsd / 1000).toFixed(0)}k</td>
                      <td className="py-2.5 text-ink-primary">+${item.grossRevenueUsd.toFixed(2)}</td>
                      <td className="py-2.5 text-rose-400">-${(item.flashLoanFeeUsd + item.gasCostUsd).toFixed(2)}</td>
                      <td className="py-2.5 text-amber-400">-${item.builderTipUsd.toFixed(2)}</td>
                      <td className="py-2.5 text-emerald-400 font-bold">+${item.netProfitUsd.toFixed(2)}</td>
                      <td className="py-2.5 text-right">
                        <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-bold">
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
