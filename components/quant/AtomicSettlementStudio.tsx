import React, { useState, useEffect } from 'react';
import { atomicSettlementService } from '../../services/quant/atomicSettlementService';
import { soundService } from '../../services/system/soundService';
import { AtomicSettlementState, SettlementIntent } from '../../types';

interface AtomicSettlementStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const AtomicSettlementStudio: React.FC<AtomicSettlementStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<AtomicSettlementState>(atomicSettlementService.getState());
  const [activeTab, setActiveTab] = useState<'INTENTS' | 'SOLVERS' | 'BATCHES' | 'MATH'>('INTENTS');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New Intent Ticket Form State
  const [ticketClient, setTicketClient] = useState('Galaxy Digital OTC');
  const [ticketSourceChain, setTicketSourceChain] = useState('ETH');
  const [ticketDestChain, setTicketDestChain] = useState('SOL');
  const [ticketOfferAsset, setTicketOfferAsset] = useState('USDC');
  const [ticketOfferAmount, setTicketOfferAmount] = useState<number>(2500000);
  const [ticketReqAsset, setTicketReqAsset] = useState('SOL');
  const [ticketReqAmount, setTicketReqAmount] = useState<number>(16869);
  const [ticketType, setTicketType] = useState<'DVP' | 'PVP'>('DVP');

  useEffect(() => {
    const unsubscribe = atomicSettlementService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const formatCurrency = (val: number) => {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}k`;
    return `$${val.toLocaleString()}`;
  };

  const handleCreateIntent = (e: React.FormEvent) => {
    e.preventDefault();
    const intent = atomicSettlementService.submitIntent(
      ticketClient,
      ticketSourceChain,
      ticketDestChain,
      ticketOfferAsset,
      ticketOfferAmount,
      ticketReqAsset,
      ticketReqAmount,
      ticketType
    );
    showToast(`Intent ${intent.id} submitted: matched with solver ${intent.solverAssigned} via atomic DvP escrow.`);
  };

  const handleBatchRollup = () => {
    const batch = atomicSettlementService.executeBatchRollup();
    showToast(
      `Batch #${batch.batchNumber} finalized: ZK state root verified with ${batch.netCashFlowEliminatedPct}% net cash flow compression.`
    );
  };

  const handleManualFinalize = (intent: SettlementIntent) => {
    atomicSettlementService.finalizeIntent(intent.id);
    showToast(`Intent ${intent.id} settled with cryptographic ZK proof.`);
  };

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden select-none">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated border border-sky-500/40 text-sky-400 px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-3 text-xs font-mono">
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
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-ink-primary">
                  Cross-Chain Atomic Settlement & Intent Solvers
                </h1>
                <span className="text-[11px] font-mono text-emerald-400">ATOMIC DvP / PvP</span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                ERC-7683 Intent Standard · Zero Bridge Risk · ZK Finality Proofs · Multilateral Batch Netting
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleBatchRollup}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:opacity-90 text-black whitespace-nowrap shrink-0"
              >
                Execute ZK Batch Rollup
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
              <div className="text-[10px] font-sans text-ink-muted uppercase">24h Settled Volume</div>
              <div className="text-sm font-semibold text-ink-primary">{formatCurrency(state.totalVolumeSettled24hUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Avg Finality Speed</div>
              <div className="text-sm font-semibold text-sky-400">{state.avgFinalityTimeSec}s</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Solver Bonded Stake</div>
              <div className="text-sm font-semibold text-emerald-400">{formatCurrency(state.totalSolverBondedStakeUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Active DvP Notional</div>
              <div className="text-sm font-semibold text-accent">{formatCurrency(state.activeDvPNotionalUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Batch Compression</div>
              <div className="text-sm font-semibold text-ink-primary">{state.netSettlementEfficiencyPct}%</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Connected Chains</div>
              <div className="text-sm font-semibold text-emerald-400">{state.supportedChains.length} Chains</div>
            </div>
          </div>
        </header>
      )}

      {/* 2. Tab Navigation */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/60 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'INTENTS', label: `Settlement Intents (${state.activeIntents.length})` },
              { id: 'SOLVERS', label: `Intent Solvers & JIT Fillers (${state.solvers.length})` },
              { id: 'BATCHES', label: 'ZK Rollup Netting Batches' },
              { id: 'MATH', label: 'DvP Math & Security Proofs' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setActiveTab(tab.id as any);
                  }}
                  className={`py-2.5 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-accent text-ink-primary font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {embedded && (
            <button
              type="button"
              onClick={handleBatchRollup}
              className="px-2.5 py-1 rounded bg-accent hover:opacity-90 text-black text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Execute ZK Batch Rollup
            </button>
          )}
        </div>
      </div>

      {/* 3. Main Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto p-4">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* TAB 1: INTENTS */}
          {activeTab === 'INTENTS' && (
            <div className="space-y-5">
              <div className="bg-surface-card border border-line rounded-xl p-4">
                <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle mb-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Submit Cross-Chain Settlement Intent (ERC-7683)
                  </h2>
                  <span className="text-[11px] font-mono text-sky-400">Guaranteed Atomic DvP</span>
                </div>

                <form onSubmit={handleCreateIntent} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 text-xs font-mono">
                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Client Entity</label>
                    <input
                      type="text"
                      value={ticketClient}
                      onChange={(e) => setTicketClient(e.target.value)}
                      className="w-full bg-surface-elevated border border-line rounded-lg px-2.5 py-2 text-ink-primary focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Source Chain</label>
                    <select
                      value={ticketSourceChain}
                      onChange={(e) => setTicketSourceChain(e.target.value)}
                      className="w-full bg-surface-elevated border border-line rounded-lg px-2 py-2 text-ink-primary focus:outline-none focus:border-accent"
                    >
                      {state.supportedChains.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Offer Qty & Asset</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={ticketOfferAmount}
                        onChange={(e) => setTicketOfferAmount(parseFloat(e.target.value) || 0)}
                        className="w-full bg-surface-elevated border border-line rounded-lg px-2 py-2 text-ink-primary tabular-nums focus:outline-none focus:border-accent"
                      />
                      <select
                        value={ticketOfferAsset}
                        onChange={(e) => setTicketOfferAsset(e.target.value)}
                        className="bg-surface-elevated border border-line rounded-lg px-1.5 py-2 text-ink-primary focus:outline-none"
                      >
                        <option value="USDC">USDC</option>
                        <option value="USDT">USDT</option>
                        <option value="WBTC">WBTC</option>
                        <option value="ETH">ETH</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Dest Chain</label>
                    <select
                      value={ticketDestChain}
                      onChange={(e) => setTicketDestChain(e.target.value)}
                      className="w-full bg-surface-elevated border border-line rounded-lg px-2 py-2 text-ink-primary focus:outline-none focus:border-accent"
                    >
                      {state.supportedChains.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Req Qty & Asset</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={ticketReqAmount}
                        onChange={(e) => setTicketReqAmount(parseFloat(e.target.value) || 0)}
                        className="w-full bg-surface-elevated border border-line rounded-lg px-2 py-2 text-ink-primary tabular-nums focus:outline-none focus:border-accent"
                      />
                      <select
                        value={ticketReqAsset}
                        onChange={(e) => setTicketReqAsset(e.target.value)}
                        className="bg-surface-elevated border border-line rounded-lg px-1.5 py-2 text-ink-primary focus:outline-none"
                      >
                        <option value="SOL">SOL</option>
                        <option value="ETH">ETH</option>
                        <option value="USDC">USDC</option>
                        <option value="WBTC">WBTC</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-sans uppercase text-ink-muted block mb-1">Protocol</label>
                    <select
                      value={ticketType}
                      onChange={(e) => setTicketType(e.target.value as 'DVP' | 'PVP')}
                      className="w-full bg-surface-elevated border border-line rounded-lg px-2 py-2 text-ink-primary focus:outline-none focus:border-accent"
                    >
                      <option value="DVP">Delivery vs Payment (DvP)</option>
                      <option value="PVP">Payment vs Payment (PvP)</option>
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2 px-3 bg-accent hover:opacity-90 text-black rounded-lg font-semibold transition whitespace-nowrap"
                    >
                      Emit Intent
                    </button>
                  </div>
                </form>
              </div>

              {/* Live Settlement Blotter Table */}
              <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-line-subtle flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Live Cross-Chain Atomic Settlement Blotter
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                    {state.activeIntents.length} Tracked Intents
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead className="bg-surface-elevated text-ink-muted text-[10px] uppercase border-b border-line-subtle">
                      <tr>
                        <th className="py-2.5 px-3">Intent ID</th>
                        <th className="py-2.5 px-3">Client Entity</th>
                        <th className="py-2.5 px-3">Route</th>
                        <th className="py-2.5 px-3">Offer</th>
                        <th className="py-2.5 px-3">Requested</th>
                        <th className="py-2.5 px-3 text-right">Notional</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Solver</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {state.activeIntents.map((intent) => (
                        <tr key={intent.id} className="hover:bg-surface-elevated/60 transition">
                          <td className="py-2.5 px-3 font-semibold text-sky-400">{intent.id}</td>
                          <td className="py-2.5 px-3 font-sans text-ink-primary font-medium">{intent.clientEntity}</td>
                          <td className="py-2.5 px-3">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <span className="text-ink-secondary">{intent.sourceChain}</span>
                              <span className="text-ink-muted">-&gt;</span>
                              <span className="text-sky-400">{intent.destinationChain}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-ink-secondary">
                            {intent.offerAmount.toLocaleString()} {intent.offerAsset}
                          </td>
                          <td className="py-2.5 px-3 text-ink-secondary">
                            {intent.requestedAmount.toLocaleString()} {intent.requestedAsset}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-ink-primary">
                            {formatCurrency(intent.notionalUsd)}
                          </td>
                          <td className="py-2.5 px-3 text-ink-muted">{intent.settlementType}</td>
                          <td className="py-2.5 px-3 text-ink-primary font-semibold">{intent.solverAssigned}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`text-[10px] font-semibold ${
                                intent.status === 'SETTLED'
                                  ? 'text-emerald-400'
                                  : intent.status === 'ZK_FINALIZED'
                                  ? 'text-sky-400'
                                  : intent.status === 'SOLVER_BIDDING'
                                  ? 'text-accent'
                                  : 'text-ink-secondary'
                              }`}
                            >
                              {intent.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {intent.status !== 'SETTLED' ? (
                              <button
                                type="button"
                                onClick={() => handleManualFinalize(intent)}
                                className="px-2 py-1 bg-surface-elevated hover:bg-surface-subtle text-sky-400 border border-line rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition"
                              >
                                Finalize ZK
                              </button>
                            ) : (
                              <span className="text-[10px] text-ink-muted">Verified ZK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SOLVERS */}
          {activeTab === 'SOLVERS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 font-mono text-xs tabular-nums">
              {state.solvers.map((solver) => (
                <div
                  key={solver.id}
                  className="bg-surface-card border border-line p-4 rounded-xl space-y-3 hover:border-accent/50 transition"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-line-subtle gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-ink-primary text-sm truncate">{solver.name}</div>
                      <div className="text-[10px] text-ink-muted">{solver.code}</div>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                      {solver.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-ink-secondary">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Bonded Stake:</span>
                      <strong className="text-emerald-400">{formatCurrency(solver.bondedStakeUsd)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Fill Success Rate:</span>
                      <strong className="text-sky-400">{solver.fillSuccessRatePct}%</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Avg Settlement Speed:</span>
                      <strong className="text-ink-primary">{solver.avgSettlementSpeedSec}s</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Total Settled Volume:</span>
                      <strong className="text-ink-primary">{formatCurrency(solver.totalVolumeSettledUsd)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Active Mesh Inventory:</span>
                      <strong className="text-accent">{formatCurrency(solver.activeInventoryUsd)}</strong>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-line-subtle flex items-center justify-between text-[10px] text-ink-muted">
                    <span>Slashing Protection: Active</span>
                    <span className="text-emerald-400 font-semibold">JIT Ready</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: BATCHES */}
          {activeTab === 'BATCHES' && (
            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-4 font-mono text-xs tabular-nums">
              <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                  Multilateral ZK Settlement Batches (State Root Commitments)
                </h3>
                <button
                  type="button"
                  onClick={handleBatchRollup}
                  className="px-3 py-1.5 bg-accent hover:opacity-90 text-black rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition"
                >
                  Generate New Batch
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {state.settlementBatches.map((batch) => (
                  <div
                    key={batch.id}
                    className="bg-surface-elevated border border-line-subtle p-3.5 rounded-lg space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink-primary text-sm">Batch #{batch.batchNumber}</span>
                      <span className="text-[10px] font-semibold text-sky-400">ZK PROVED</span>
                    </div>

                    <div className="space-y-1 pt-1 text-ink-secondary">
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Intents Settled:</span>
                        <strong className="text-ink-primary">{batch.intentCount} Orders</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Batch Notional:</span>
                        <strong className="text-emerald-400">{formatCurrency(batch.totalNotionalUsd)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Cash Flow Eliminated:</span>
                        <strong className="text-sky-400">{batch.netCashFlowEliminatedPct}%</strong>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-ink-muted">State Root:</span>
                        <span className="text-ink-secondary">{batch.stateRootHash}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-line-subtle text-[10px] text-ink-muted flex justify-between">
                      <span>Proof: {batch.zkBatchProof}</span>
                      <span>{batch.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: MATH */}
          {activeTab === 'MATH' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              <div className="bg-surface-card border border-line p-4 rounded-xl space-y-3">
                <div className="text-sky-400 font-semibold uppercase tracking-wider">
                  Atomic Delivery-versus-Payment (DvP) Invariant
                </div>
                <p className="text-ink-secondary font-sans leading-relaxed">
                  Under the intent model, client funds remain in verifiable local vaults on Chain A while solvers deliver requested assets on Chain B first, claiming escrow via zero-knowledge delivery proofs:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-emerald-400 font-semibold">
                  S_DvP = Lock(Asset_A, Vault_A) and Deliver(Asset_B, Client_B) =&gt; Release(Asset_A, Filler)
                </div>
                <p className="text-ink-muted font-sans text-[11px]">
                  Timeout locks unconditionally refund the depositor if solver fulfillment fails.
                </p>
              </div>

              <div className="bg-surface-card border border-line p-4 rounded-xl space-y-3">
                <div className="text-accent font-semibold uppercase tracking-wider">
                  Multilateral Netting & JIT Cash Compression
                </div>
                <p className="text-ink-secondary font-sans leading-relaxed">
                  Offsetting bilateral flows across Arbitrum, Solana, and Ethereum are compressed within the batch aggregator before physical settlement:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-sky-400 font-semibold">
                  Efficiency = 1 - [ sum(|Net_i|) / sum(|Gross_i|) ] = 78.4%
                </div>
                <p className="text-ink-muted font-sans text-[11px]">
                  Compresses settlement rebalancing capital and L1 calldata footprint by nearly 80%.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
