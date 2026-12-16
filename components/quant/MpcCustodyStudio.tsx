import React, { useState, useEffect, useMemo } from 'react';
import { mpcCustodyService } from '../../services/quant/mpcCustodyService';
import { soundService } from '../../services/system/soundService';
import { MpcCustodyState } from '../../types';

interface MpcCustodyStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const MpcCustodyStudio: React.FC<MpcCustodyStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<MpcCustodyState>(mpcCustodyService.getState());
  const [activeTab, setActiveTab] = useState<'VAULTS' | 'SESSIONS' | 'QUORUM' | 'POR' | 'MATH'>('VAULTS');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New Withdrawal Ticket Form State
  const [ticketVaultId, setTicketVaultId] = useState('VAULT-BTC-COLD-01');
  const [ticketAmount, setTicketAmount] = useState<number>(25);
  const [ticketDestAddress, setTicketDestAddress] = useState('bc1qgalaxy_otc_clearing_safe_8829104');
  const [ticketDestLabel, setTicketDestLabel] = useState('Galaxy Digital OTC Primary Settle');

  useEffect(() => {
    const unsubscribe = mpcCustodyService.subscribe((newState) => {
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

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    const session = mpcCustodyService.createSigningSession(
      ticketVaultId,
      Number(ticketAmount),
      ticketDestAddress,
      ticketDestLabel
    );
    showToast(`MPC Session ${session.id} initiated: enclave share [1/3] signed with timelock guard.`);
  };

  const handleCoSign = (sessionId: string, signerId: string) => {
    const success = mpcCustodyService.coSignSession(sessionId, signerId);
    if (success) {
      showToast(`Key Share Holder ${signerId} co-signed session ${sessionId}.`);
    }
  };

  const handleBroadcast = (sessionId: string) => {
    const txHash = mpcCustodyService.broadcastSession(sessionId);
    if (txHash) {
      showToast(`Transaction broadcasted on-chain: ${txHash.substring(0, 14)}...`);
    }
  };

  const selectedVault = useMemo(() => {
    return state.vaults.find((v) => v.id === state.selectedVaultId) || state.vaults[0];
  }, [state.vaults, state.selectedVaultId]);

  const pendingSessionCount = state.activeSigningSessions.filter((s) => s.status !== 'BROADCASTED').length;

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden select-none">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated border border-sky-500/40 text-sky-400 font-mono text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-3">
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
                  MPC Threshold Custody & Proof of Reserves
                </h1>
                <span className="text-[11px] font-mono text-emerald-400">SOC-2 TYPE II</span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Threshold Ed25519 / Secp256k1 Signing · Hardware Enclaves · Real-Time Merkle Tree Solvency
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-secondary rounded-lg text-xs border border-line whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}
              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary rounded-lg text-xs border border-line whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>

          <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-line-subtle grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Total AUM Secured</div>
              <div className="font-semibold text-ink-primary text-sm">{formatCurrency(state.totalAumSecuredUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Cold Storage Weight</div>
              <div className="font-semibold text-sky-400 text-sm">{state.coldStorageWeightedPct.toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">PoR Coverage Ratio</div>
              <div className="font-semibold text-emerald-400 text-sm">{state.porCoverageRatioPct.toFixed(2)}%</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Pending Timelocks</div>
              <div className="font-semibold text-accent text-sm">{formatCurrency(state.activeTimelockPendingUsd)}</div>
            </div>
          </div>
        </header>
      )}

      {/* 2. Navigation Tabs */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/60 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'VAULTS', label: 'Custodial Vaults & Policy' },
              { id: 'SESSIONS', label: `MPC Signing Sessions (${pendingSessionCount})` },
              { id: 'QUORUM', label: 'Enclave Key Shares & HSMs' },
              { id: 'POR', label: 'Proof of Reserves (Merkle)' },
              { id: 'MATH', label: 'Cryptographic Specs' },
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

          <span className="text-[11px] font-mono tabular-nums text-emerald-400 whitespace-nowrap shrink-0">
            PoR {state.porCoverageRatioPct.toFixed(2)}%
          </span>
        </div>
      </div>

      {/* 3. Main Tab Content */}
      <main className="flex-1 min-h-0 p-4 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {/* TAB 1: VAULTS */}
          {activeTab === 'VAULTS' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-surface-card border border-line rounded-xl p-4">
                  <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-line-subtle">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                      Segregated Institutional Vaults Blotter
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                      {state.vaults.length} Active Multi-Asset Vaults
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {state.vaults.map((vault) => (
                      <div
                        key={vault.id}
                        onClick={() => {
                          soundService.playClick();
                          mpcCustodyService.selectVault(vault.id);
                          setTicketVaultId(vault.id);
                        }}
                        className={`p-3.5 rounded-lg border transition cursor-pointer flex flex-col justify-between ${
                          state.selectedVaultId === vault.id
                            ? 'bg-accent-soft/40 border-accent/60'
                            : 'bg-surface-elevated border-line-subtle hover:border-line'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-2 py-1 rounded bg-surface-card border border-line-subtle text-sky-400 font-semibold font-mono text-xs shrink-0">
                                {vault.asset}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-ink-primary text-xs truncate">{vault.name}</div>
                                <div className="font-mono text-[10px] text-ink-muted">{vault.id}</div>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono font-semibold text-sky-400 whitespace-nowrap shrink-0">
                              {vault.thresholdScheme}
                            </span>
                          </div>

                          <div className="my-2.5 space-y-1 font-mono tabular-nums text-xs">
                            <div className="flex justify-between text-ink-secondary">
                              <span>Total Balance:</span>
                              <span className="font-semibold text-ink-primary">
                                {vault.totalBalance.toLocaleString()} {vault.asset}
                              </span>
                            </div>
                            <div className="flex justify-between text-ink-muted text-[11px]">
                              <span>USD Valuation:</span>
                              <span className="text-emerald-400 font-semibold">{formatCurrency(vault.balanceUsd)}</span>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-mono tabular-nums">
                              <span className="text-sky-400">Cold: {vault.coldStorageSharePct}%</span>
                              <span className="text-accent">Warm: {(100 - vault.coldStorageSharePct).toFixed(1)}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded bg-surface-card overflow-hidden flex">
                              <div className="bg-sky-500 h-full" style={{ width: `${vault.coldStorageSharePct}%` }}></div>
                              <div
                                className="bg-amber-400 h-full"
                                style={{ width: `${100 - vault.coldStorageSharePct}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-line-subtle flex items-center justify-between text-[10px] font-mono text-ink-muted tabular-nums">
                          <span className="truncate max-w-[180px]">Addr: {vault.onChainAddress}</span>
                          <span>Audited: {vault.lastAuditTimestamp}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Policy Enforcer Card */}
                <div className="bg-surface-card border border-line rounded-xl p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-primary mb-3">
                    Active Custody Governance & Policy Rules
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                    {state.policyRules.map((rule) => (
                      <div key={rule.id} className="p-3 bg-surface-elevated border border-line-subtle rounded-lg space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink-primary">{rule.name}</span>
                          <span className="text-[10px] text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                            {rule.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-sans text-ink-muted">{rule.description}</p>
                        <div className="pt-2 border-t border-line-subtle flex justify-between text-[11px] text-ink-secondary tabular-nums">
                          <span>Max Single Tx: {formatCurrency(rule.maxSingleTxUsd)}</span>
                          <span>Daily Limit: {formatCurrency(rule.dailyVelocityLimitUsd)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Initiate MPC Withdrawal Session */}
              <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between self-start">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-primary pb-2.5 border-b border-line-subtle mb-3">
                    Initiate MPC Withdrawal Session
                  </div>
                  <p className="text-[11px] text-ink-muted mb-3 leading-relaxed">
                    Requires 3-of-5 threshold co-signing across hardware enclaves with mandatory 15s hardware timelock delay.
                  </p>

                  <form onSubmit={handleCreateSession} className="space-y-3 font-mono text-xs">
                    <div>
                      <label className="text-ink-muted text-[10px] uppercase block mb-1">Source Vault</label>
                      <select
                        value={ticketVaultId}
                        onChange={(e) => setTicketVaultId(e.target.value)}
                        className="w-full bg-surface-elevated border border-line rounded-lg p-2 text-ink-primary focus:outline-none focus:border-accent"
                      >
                        {state.vaults.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.asset} · {v.name} ({formatCurrency(v.balanceUsd)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-ink-muted text-[10px] uppercase block mb-1">Withdrawal Amount</label>
                      <div className="relative">
                        <input
                          type="number"
                          step="any"
                          value={ticketAmount}
                          onChange={(e) => setTicketAmount(Number(e.target.value))}
                          className="w-full bg-surface-elevated border border-line rounded-lg p-2 pr-14 text-ink-primary font-semibold tabular-nums focus:outline-none focus:border-accent"
                        />
                        <span className="absolute right-3 top-2 text-ink-muted font-semibold">
                          {selectedVault.asset}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="text-ink-muted text-[10px] uppercase block mb-1">Whitelisted Address</label>
                      <input
                        type="text"
                        value={ticketDestAddress}
                        onChange={(e) => setTicketDestAddress(e.target.value)}
                        className="w-full bg-surface-elevated border border-line rounded-lg p-2 text-ink-primary text-[11px] focus:outline-none focus:border-accent"
                      />
                    </div>

                    <div>
                      <label className="text-ink-muted text-[10px] uppercase block mb-1">Counterparty / Escrow Label</label>
                      <input
                        type="text"
                        value={ticketDestLabel}
                        onChange={(e) => setTicketDestLabel(e.target.value)}
                        className="w-full bg-surface-elevated border border-line rounded-lg p-2 text-ink-primary text-[11px] focus:outline-none focus:border-accent"
                      />
                    </div>

                    <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle space-y-1.5 text-[11px] tabular-nums">
                      <div className="flex justify-between text-ink-muted">
                        <span>Threshold Quorum:</span>
                        <span className="text-sky-400 font-semibold">3 of 5 Key Shares</span>
                      </div>
                      <div className="flex justify-between text-ink-muted">
                        <span>Hardware Timelock:</span>
                        <span className="text-accent font-semibold">15s Delay</span>
                      </div>
                      <div className="flex justify-between text-ink-muted">
                        <span>Policy Check:</span>
                        <span className="text-emerald-400 font-semibold">PASS (Pre-Screened)</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-semibold rounded-lg transition whitespace-nowrap"
                    >
                      Generate MPC Session Ticket
                    </button>
                  </form>
                </div>

                <div className="mt-4 pt-2.5 border-t border-line-subtle text-[10px] font-mono text-ink-muted text-center">
                  Threshold Ed25519 / Secp256k1 · Zero Single Point of Failure
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SESSIONS */}
          {activeTab === 'SESSIONS' && (
            <div className="bg-surface-card border border-line rounded-xl p-4 font-mono text-xs">
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-line-subtle">
                <span className="font-semibold text-ink-primary text-xs uppercase tracking-wider">
                  Threshold Signing Sessions Queue
                </span>
                <span className="text-[11px] tabular-nums text-ink-muted">
                  {state.activeSigningSessions.length} Sessions
                </span>
              </div>

              <div className="space-y-3">
                {state.activeSigningSessions.map((session) => {
                  const isQuorumReached = session.collectedApprovals.length >= session.requiredApprovals;
                  const canBroadcast = session.status === 'QUORUM_REACHED';

                  return (
                    <div
                      key={session.id}
                      className={`p-3.5 rounded-lg border transition ${
                        session.status === 'BROADCASTED'
                          ? 'bg-surface-elevated border-line-subtle opacity-80'
                          : session.status === 'QUORUM_REACHED'
                          ? 'bg-surface-elevated border-emerald-500/50'
                          : 'bg-surface-elevated border-line'
                      }`}
                    >
                      <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
                        <div>
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-semibold text-ink-primary text-sm">{session.id}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                session.status === 'BROADCASTED'
                                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                                  : session.status === 'QUORUM_REACHED'
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                  : session.status === 'TIMELOCKED'
                                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                  : 'bg-surface-card text-ink-secondary border-line'
                              }`}
                            >
                              {session.status}
                            </span>
                            {session.timeLockRemainingSec > 0 && (
                              <span className="text-[10px] text-rose-400 font-semibold tabular-nums">
                                {session.timeLockRemainingSec}s TIMELOCK
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-sans text-ink-muted mt-1">
                            Destination: <span className="text-ink-secondary">{session.destinationLabel}</span>{' '}
                            <span className="font-mono">({session.destinationAddress.substring(0, 14)}...)</span>
                          </div>
                        </div>

                        <div className="text-right tabular-nums">
                          <div className="text-sm font-semibold text-ink-primary">
                            {session.amount} {session.asset}
                          </div>
                          <div className="text-[11px] text-emerald-400 font-semibold">
                            {formatCurrency(session.notionalUsd)}
                          </div>
                        </div>
                      </div>

                      <div className="bg-surface-card p-3 rounded-lg border border-line-subtle mb-3 space-y-2">
                        <div className="flex justify-between text-[11px] tabular-nums">
                          <span className="text-ink-muted">
                            Collected Signatures: {session.collectedApprovals.length} / {session.requiredApprovals} Required
                          </span>
                          <span className={isQuorumReached ? 'text-emerald-400 font-semibold' : 'text-accent'}>
                            {isQuorumReached ? 'THRESHOLD ACHIEVED' : 'AWAITING CO-SIGNERS'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {state.keyShareHolders.map((signer) => {
                            const hasSigned = session.collectedApprovals.includes(signer.id);
                            return (
                              <button
                                key={signer.id}
                                type="button"
                                disabled={hasSigned || session.status === 'BROADCASTED'}
                                onClick={() => handleCoSign(session.id, signer.id)}
                                className={`px-2.5 py-1 rounded border text-[11px] flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                                  hasSigned
                                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 cursor-default'
                                    : 'bg-surface-elevated border-line text-ink-secondary hover:border-accent hover:text-ink-primary'
                                }`}
                              >
                                <span>{signer.name.split(' ')[0]}</span>
                                {!hasSigned && session.status !== 'BROADCASTED' && (
                                  <span className="text-[10px] text-accent font-semibold">SIGN</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-line-subtle flex-wrap gap-2">
                        <span className="text-ink-muted">
                          Initiated: {session.initiatedAt} · Requester: {session.requestedBy}
                        </span>

                        {canBroadcast && (
                          <button
                            type="button"
                            onClick={() => handleBroadcast(session.id)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg transition whitespace-nowrap shrink-0"
                          >
                            Broadcast to Mainnet
                          </button>
                        )}

                        {session.broadcastTxHash && (
                          <span className="text-emerald-400 text-[10px] tabular-nums">
                            TxHash: {session.broadcastTxHash.substring(0, 24)}...
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: QUORUM */}
          {activeTab === 'QUORUM' && (
            <div className="bg-surface-card border border-line rounded-xl p-4 font-mono text-xs">
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-line-subtle">
                <span className="font-semibold text-ink-primary uppercase tracking-wider">
                  Distributed MPC Key Share Holders & TEE Hardware
                </span>
                <span className="text-[11px] tabular-nums text-ink-muted">
                  {state.keyShareHolders.length} Cryptographic Nodes
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {state.keyShareHolders.map((node) => (
                  <div
                    key={node.id}
                    className="p-3.5 bg-surface-elevated border border-line-subtle rounded-lg space-y-2 tabular-nums"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink-primary text-xs">{node.name}</span>
                      <span className="text-[10px] text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                        {node.status}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] text-ink-muted">
                      <div>
                        Role: <span className="text-ink-secondary">{node.role}</span>
                      </div>
                      <div>
                        Enclave: <span className="text-sky-400 font-semibold">{node.enclaveType}</span>
                      </div>
                      <div>
                        Jurisdiction: <span className="text-ink-secondary">{node.geographicJurisdiction}</span>
                      </div>
                      <div>
                        Latency: <span className="text-emerald-400">{node.latencyMs}ms</span> · {node.lastHeartbeat}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-line-subtle text-[10px] text-ink-muted truncate">
                      PubKey: {node.publicVerificationKey}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: POR */}
          {activeTab === 'POR' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="bg-surface-card border border-line rounded-xl p-4">
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-line-subtle">
                  <span className="font-semibold text-ink-primary uppercase tracking-wider">
                    Independent Proof of Reserves (PoR) & Liabilities Audit
                  </span>
                  <span className="text-[11px] text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                    SOLVENCY VERIFIED
                  </span>
                </div>

                {state.porAudits.map((audit) => (
                  <div
                    key={audit.auditId}
                    className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-surface-elevated p-3.5 rounded-lg border border-line-subtle tabular-nums"
                  >
                    <div>
                      <div className="text-[10px] font-sans text-ink-muted uppercase">Auditor Firm</div>
                      <div className="font-semibold text-ink-primary mt-0.5">{audit.auditorFirm}</div>
                      <div className="text-[10px] text-ink-muted mt-0.5">Block #{audit.blockHeightSnapshot}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-ink-muted uppercase">Total Reserve Assets</div>
                      <div className="font-semibold text-emerald-400 text-sm mt-0.5">
                        {formatCurrency(audit.totalReserveAssetsUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-ink-muted uppercase">Total Client Liabilities</div>
                      <div className="font-semibold text-ink-primary text-sm mt-0.5">
                        {formatCurrency(audit.totalUserLiabilitiesUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-sans text-ink-muted uppercase">Collateralization Ratio</div>
                      <div className="font-semibold text-sky-400 text-sm mt-0.5">{audit.collateralizationRatioPct}%</div>
                      <div className="text-[10px] text-emerald-400">Surplus: +$95.5M Cushion</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-surface-card border border-line rounded-xl p-4">
                <div className="pb-2.5 mb-3 border-b border-line-subtle">
                  <div className="font-semibold text-ink-primary text-xs uppercase tracking-wider">
                    Client Cryptographic Merkle Inclusion Verifier
                  </div>
                  <p className="text-[11px] font-sans text-ink-muted mt-0.5">
                    Verify institutional account balances are mathematically included in the published Merkle Root
                  </p>
                </div>

                <div className="space-y-2.5">
                  {state.merkleUserLeaves.map((leaf) => (
                    <div
                      key={leaf.liabilityAccountId}
                      className="p-3 bg-surface-elevated border border-line-subtle rounded-lg flex items-center justify-between flex-wrap gap-2 tabular-nums"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-ink-primary">{leaf.liabilityAccountId}</span>
                          <span className="text-[11px] font-sans text-ink-muted">({leaf.accountCategory})</span>
                          <span className="text-[10px] text-emerald-400 font-semibold">PROVEN</span>
                        </div>
                        <div className="text-[11px] text-ink-muted mt-1">
                          Audited Balance:{' '}
                          <span className="text-emerald-400 font-semibold">{formatCurrency(leaf.claimedBalanceUsd)}</span> · Leaf:{' '}
                          {leaf.leafHash.substring(0, 20)}...
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          mpcCustodyService.verifyMerkleLeaf(leaf.liabilityAccountId);
                          showToast(`Cryptographic Merkle path verified for ${leaf.liabilityAccountId}.`);
                        }}
                        className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-sky-400 rounded-lg border border-line transition whitespace-nowrap shrink-0"
                      >
                        Verify Merkle Path
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MATH */}
          {activeTab === 'MATH' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              <div className="bg-surface-card border border-line p-4 rounded-xl space-y-3">
                <div className="text-sky-400 font-semibold uppercase tracking-wider">
                  Shamir Secret Sharing & FROST MPC Scheme
                </div>
                <p className="text-ink-secondary font-sans leading-relaxed">
                  The master private key x never materializes in any single memory space; it is partitioned via a (t, n) polynomial threshold scheme:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-emerald-400 font-semibold">
                  f(u) = x + a_1 u + a_2 u^2 + ... + a_(t-1) u^(t-1) mod q
                </div>
                <p className="text-ink-muted font-sans text-[11px]">
                  Any t &ge; 3 key share holders collaboratively compute valid Schnorr / ECDSA signatures without revealing individual shares.
                </p>
              </div>

              <div className="bg-surface-card border border-line p-4 rounded-xl space-y-3">
                <div className="text-accent font-semibold uppercase tracking-wider">
                  ZK-Merkle Proof of Solvency Specification
                </div>
                <p className="text-ink-secondary font-sans leading-relaxed">
                  Demonstrates on-chain reserve assets exceed aggregate client liabilities without leaking individual institutional account holdings:
                </p>
                <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-sky-400 font-semibold">
                  sum(Reserves_onchain) &ge; sum(Liabilities_clients) = sum(Leaf_i.balance)
                </div>
                <p className="text-ink-muted font-sans text-[11px]">
                  Clients verify deterministic inclusion hashes H(Leaf || Sibling_k) = Root against auditor snapshots.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
