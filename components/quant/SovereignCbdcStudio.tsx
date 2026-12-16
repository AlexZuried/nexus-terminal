import React, { useState, useEffect } from 'react';
import {
  CbdcProtocol,
  SovereignCurrency,
  ProgrammablePvpInstruction,
  SovereignCbdcState,
} from '@/types';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface SovereignCbdcStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onNavigateMcp?: () => void;
  onNavigateRl?: () => void;
  onNavigateNeuromorphic?: () => void;
}

export const SovereignCbdcStudio: React.FC<SovereignCbdcStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<SovereignCbdcState | null>(null);
  const [activeTab, setActiveTab] = useState<
    'CORRIDOR_MATRIX' | 'PVP_BLOTTER' | 'CENTRAL_BANK_NODES' | 'NOSTRO_OPTIMIZER'
  >('CORRIDOR_MATRIX');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isStepping, setIsStepping] = useState<boolean>(false);

  // New instruction inputs
  const [sendingBankInput, setSendingBankInput] = useState<string>('J.P. Morgan (US)');
  const [receivingBankInput, setReceivingBankInput] = useState<string>('UBS Group (CH)');
  const [sourceCurInput, setSourceCurInput] = useState<SovereignCurrency>('wUSD');
  const [targetCurInput, setTargetCurInput] = useState<SovereignCurrency>('wEUR');
  const [sourceAmountInput, setSourceAmountInput] = useState<number>(15000000);
  const [targetAmountInput, setTargetAmountInput] = useState<number>(13822000);
  const [settlementTypeInput] = useState<ProgrammablePvpInstruction['settlementType']>('PVP_ATOMIC_SWAP');

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/v1/cbdc/status');
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to fetch sovereign CBDC status', e);
    }
  };

  const handleSelectProtocol = async (protocol: CbdcProtocol) => {
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/cbdc/protocol', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ protocol }),
      });
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to switch protocol', e);
    }
  };

  const handleStepLifecycle = async () => {
    soundService.playClick();
    setIsStepping(true);
    try {
      const res = await fetch('/api/v1/cbdc/step', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to step lifecycle', e);
    } finally {
      setIsStepping(false);
    }
  };

  const handleCreateInstruction = async (e: React.FormEvent) => {
    e.preventDefault();
    soundService.playClick();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/v1/cbdc/instruction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sendingBank: sendingBankInput,
          receivingBank: receivingBankInput,
          sourceCurrency: sourceCurInput,
          targetCurrency: targetCurInput,
          sourceAmount: sourceAmountInput,
          targetAmount: targetAmountInput,
          settlementType: settlementTypeInput,
        }),
      });
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
        soundService.playOrderPlaced();
      }
    } catch {
      soundService.playRiskRejected();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportAudit = () => {
    soundService.playClick();
    if (!state) return;
    const exportPayload = {
      timestamp: new Date().toISOString(),
      activeProtocol: state.activeProtocol,
      totalSettledVolumeUsd: state.totalSettledVolumeUsd,
      aggregateNostroFloatSavedUsd: state.aggregateNostroFloatSavedUsd,
      pvpSuccessRate: state.pvpSuccessRate,
      averageSettlementLatencyMs: state.averageSettlementLatencyMs,
      centralBankNodes: state.centralBankNodes,
      corridors: state.corridors,
      instructions: state.activeInstructions,
    };
    exportService.exportToJson(`sovereign_cbdc_agora_audit_${Date.now()}`, exportPayload);
  };

  const formatUsd = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const protocolSwitcher = (
    <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5 shrink-0">
      {[
        {
          id: 'BIS_AGORA_UNIFIED_LEDGER' as CbdcProtocol,
          label: 'Project Agora',
          title: 'BIS Project Agora: Unified Programmable Ledger',
        },
        {
          id: 'CANTON_NETWORK_SUBTX' as CbdcProtocol,
          label: 'Canton Privacy',
          title: 'Canton Network Sub-Transaction Privacy Mesh',
        },
        {
          id: 'MBRIDGE_MULTI_CBDC' as CbdcProtocol,
          label: 'mBridge',
          title: 'BIS mBridge: Multi-CBDC Cross-Border Platform',
        },
        {
          id: 'LEGACY_SWIFT_CORRESPONDENT' as CbdcProtocol,
          label: 'SWIFT (T+2)',
          title: 'Legacy SWIFT Correspondent Banking baseline',
        },
      ].map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => handleSelectProtocol(p.id)}
          title={p.title}
          className={`px-2 py-1 text-[11px] font-mono transition rounded whitespace-nowrap shrink-0 ${
            state?.activeProtocol === p.id
              ? 'bg-accent-soft text-accent font-semibold'
              : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-hidden font-sans">
      {/* Standalone Masthead */}
      {!embedded && (
        <>
          <header className="shrink-0 px-4 py-3 border-b border-line-subtle bg-surface-elevated flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-base font-semibold tracking-tight text-ink-primary">
                  Sovereign Interbank Liquidity Mesh & wCBDC Clearing
                </h1>
                <span className="text-[11px] font-mono text-emerald-400">BIS Project Agora</span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Unified Programmable Ledger · RTGS Synchronized Corridors · Atomic Payment-versus-Payment (PvP)
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {protocolSwitcher}

              <button
                type="button"
                onClick={handleStepLifecycle}
                disabled={isStepping}
                className="px-3 py-1.5 text-xs font-semibold bg-accent hover:opacity-90 text-black rounded-lg transition disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isStepping ? 'Stepping...' : 'Step PvP Finality'}
              </button>

              <button
                type="button"
                onClick={handleExportAudit}
                className="px-2.5 py-1.5 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line rounded-lg transition whitespace-nowrap shrink-0"
              >
                Export Audit
              </button>

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 text-xs bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line rounded-lg transition whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}

              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 text-xs bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary border border-line rounded-lg transition whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </header>

          <section className="shrink-0 px-4 py-2.5 bg-surface-elevated/60 border-b border-line-subtle grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Nostro Float Freed</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                {state ? formatUsd(state.aggregateNostroFloatSavedUsd) : '$465,000,000'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">PvP Finality Latency</div>
              <div className="text-sm font-semibold text-sky-400 mt-0.5">
                {state?.averageSettlementLatencyMs && state.averageSettlementLatencyMs < 1000
                  ? `${state.averageSettlementLatencyMs} ms`
                  : 'T+2 Days'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Settled Volume</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">
                {state ? formatUsd(state.totalSettledVolumeUsd) : '$1,740,000,000'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">PvP Atomic Rate</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                {state?.pvpSuccessRate.toFixed(2) ?? '99.98'}%
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Active Corridors</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">{state?.corridors.length ?? 5} Pairs</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Central Bank Nodes</div>
              <div className="text-sm font-semibold text-accent mt-0.5">{state?.centralBankNodes.length ?? 6} RTGS</div>
            </div>
          </section>
        </>
      )}

      {/* Navigation Tabs + Compact Embedded Controls */}
      <nav className="shrink-0 px-4 border-b border-line-subtle bg-surface-elevated/60">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'CORRIDOR_MATRIX', label: 'Currency Corridors' },
              { id: 'PVP_BLOTTER', label: 'PvP Atomic Blotter' },
              { id: 'CENTRAL_BANK_NODES', label: 'Central Bank RTGS Nodes' },
              { id: 'NOSTRO_OPTIMIZER', label: 'Nostro Float Optimizer' },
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
            <div className="flex items-center gap-2 shrink-0 py-1.5">
              {protocolSwitcher}
              <button
                type="button"
                onClick={handleStepLifecycle}
                disabled={isStepping}
                className="px-2.5 py-1 text-xs font-semibold bg-accent hover:opacity-90 text-black rounded transition disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isStepping ? 'Stepping...' : 'Step PvP Finality'}
              </button>
              <button
                type="button"
                onClick={handleExportAudit}
                className="px-2.5 py-1 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line rounded transition whitespace-nowrap shrink-0"
              >
                Export Audit
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Main Studio Viewport */}
      <main className="flex-1 min-h-0 p-4 overflow-y-auto">
        {!state && (
          <InstantLoader
            variant="foundry"
            rows={4}
            message="Connecting to BIS Project Agora RTGS Corridor Ledger..."
            subtext="Synchronizing wCBDC mint balances, mBridge corridors, and PvP settlement instructions"
          />
        )}

        {/* TAB 1: CORRIDOR MATRIX */}
        {activeTab === 'CORRIDOR_MATRIX' && state && (
          <div className="space-y-4 max-w-7xl mx-auto">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                  Sovereign wCBDC Liquidity Corridors (Project Agora)
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Synchronized multi-currency corridors enabling simultaneous Payment-versus-Payment in central bank money
                </p>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                Active Wholesale Mesh ·{' '}
                {state.averageSettlementLatencyMs < 1000
                  ? `${state.averageSettlementLatencyMs} ms latency`
                  : 'T+2 SWIFT baseline'}
              </span>
            </div>

            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-surface-elevated border-b border-line-subtle text-ink-muted text-[10px] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-2.5">Corridor ID</th>
                      <th className="px-4 py-2.5">Currency Pair</th>
                      <th className="px-4 py-2.5">FX Rate</th>
                      <th className="px-4 py-2.5">Daily Settled Volume</th>
                      <th className="px-4 py-2.5">PvP Latency</th>
                      <th className="px-4 py-2.5">Nostro Float Freed</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {state.corridors.map((c) => (
                      <tr key={c.corridorId} className="hover:bg-surface-elevated/60 transition">
                        <td className="px-4 py-2.5 font-semibold text-ink-primary">{c.corridorId}</td>
                        <td className="px-4 py-2.5 font-semibold text-sky-400">
                          {c.baseCurrency} / {c.quoteCurrency}
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary">{c.fxRate.toFixed(4)}</td>
                        <td className="px-4 py-2.5 font-semibold text-ink-primary">
                          {formatUsd(c.dailySettledVolumeUsd)}
                        </td>
                        <td className="px-4 py-2.5 text-emerald-400">{c.averagePvpLatencyMs} ms</td>
                        <td className="px-4 py-2.5 text-sky-400">{formatUsd(c.nostroFloatSavedUsd)}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-400 font-semibold">Active (PvP Final)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PVP BLOTTER */}
        {activeTab === 'PVP_BLOTTER' && state && (
          <div className="space-y-4 max-w-7xl mx-auto">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                  Programmable Cross-Border Payment-versus-Payment Blotter
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Atomic execution between dealer banks backed by central bank reserve commitments
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-ink-muted">
                Active Instructions:{' '}
                <span className="text-ink-primary font-semibold">{state.activeInstructions.length}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3 font-mono text-xs self-start">
                <div className="border-b border-line-subtle pb-2">
                  <h3 className="text-ink-primary uppercase text-[11px] tracking-wider font-semibold">
                    Submit Interbank PvP Instruction
                  </h3>
                  <p className="text-[11px] font-sans text-ink-muted mt-0.5">
                    Issues atomic DvP / PvP settlement instruction directly onto the unified ledger
                  </p>
                </div>

                <form onSubmit={handleCreateInstruction} className="space-y-3">
                  <div>
                    <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">
                      Sending Dealer Bank
                    </label>
                    <input
                      type="text"
                      value={sendingBankInput}
                      onChange={(e) => setSendingBankInput(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">
                      Receiving Dealer Bank
                    </label>
                    <input
                      type="text"
                      value={receivingBankInput}
                      onChange={(e) => setReceivingBankInput(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">Source wCBDC</label>
                      <select
                        value={sourceCurInput}
                        onChange={(e) => setSourceCurInput(e.target.value as SovereignCurrency)}
                        className="w-full px-2.5 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs focus:outline-none focus:border-accent"
                      >
                        <option value="wUSD">wUSD (Fedwire)</option>
                        <option value="wEUR">wEUR (TARGET2)</option>
                        <option value="wCHF">wCHF (Helvetia)</option>
                        <option value="wGBP">wGBP (CHAPS)</option>
                        <option value="wJPY">wJPY (BOJ-NET)</option>
                        <option value="wSGD">wSGD (MAS)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">Target wCBDC</label>
                      <select
                        value={targetCurInput}
                        onChange={(e) => setTargetCurInput(e.target.value as SovereignCurrency)}
                        className="w-full px-2.5 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs focus:outline-none focus:border-accent"
                      >
                        <option value="wEUR">wEUR (TARGET2)</option>
                        <option value="wUSD">wUSD (Fedwire)</option>
                        <option value="wCHF">wCHF (Helvetia)</option>
                        <option value="wGBP">wGBP (CHAPS)</option>
                        <option value="wJPY">wJPY (BOJ-NET)</option>
                        <option value="wSGD">wSGD (MAS)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">Source Amount</label>
                      <input
                        type="number"
                        step="1000000"
                        value={sourceAmountInput}
                        onChange={(e) => setSourceAmountInput(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs tabular-nums focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="text-ink-muted block text-[10px] font-sans uppercase mb-1">Target Amount</label>
                      <input
                        type="number"
                        step="1000000"
                        value={targetAmountInput}
                        onChange={(e) => setTargetAmountInput(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-surface-elevated border border-line rounded-lg text-ink-primary text-xs tabular-nums focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 bg-accent hover:opacity-90 disabled:opacity-50 text-black font-semibold text-xs rounded-lg transition whitespace-nowrap"
                  >
                    {isSubmitting ? 'Committing Reserve Locks...' : 'Issue Atomic PvP Instruction'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-2 bg-surface-card border border-line rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-line-subtle pb-2 text-xs font-mono">
                  <span className="text-ink-primary uppercase text-[11px] tracking-wider font-semibold">
                    Real-Time Settlement Pipeline
                  </span>
                  <span className="text-ink-muted text-[11px]">Sub-Transaction Privacy Enforced</span>
                </div>

                <div className="space-y-2.5 overflow-y-auto max-h-[500px] pr-1">
                  {state.activeInstructions.map((inst) => (
                    <div
                      key={inst.instructionId}
                      className="p-3.5 bg-surface-elevated border border-line-subtle rounded-lg space-y-2 text-xs font-mono tabular-nums hover:border-line transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-ink-primary">{inst.instructionId}</span>
                          <span className="text-ink-muted">·</span>
                          <span className="text-ink-secondary truncate">
                            {inst.sendingBank} -&gt; {inst.receivingBank}
                          </span>
                        </div>

                        <span
                          className={`font-semibold text-[11px] whitespace-nowrap shrink-0 ${
                            inst.status === 'ATOMIC_SWAP_COMPLETE'
                              ? 'text-emerald-400'
                              : inst.status === 'RESERVES_COMMITTED'
                              ? 'text-sky-400'
                              : 'text-accent'
                          }`}
                        >
                          {inst.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-ink-muted">
                        <div>
                          <span>Exchange: </span>
                          <span className="text-ink-primary font-semibold">
                            {inst.sourceAmount.toLocaleString()} {inst.sourceCurrency} &lt;-&gt;{' '}
                            {inst.targetAmount.toLocaleString()} {inst.targetCurrency}
                          </span>
                        </div>
                        <div>
                          <span>Type: </span>
                          <span className="text-ink-secondary">{inst.settlementType.replace(/_/g, ' ')}</span>
                        </div>
                        <div>
                          <span>Latency: </span>
                          <span className="text-emerald-400">{inst.executionLatencyMs} ms</span>
                        </div>
                        <div>
                          <span>Time: </span>
                          <span className="text-ink-secondary">{new Date(inst.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>

                      <div className="pt-1 text-[10px] text-ink-muted truncate">
                        <span>SubTx Proof: </span>
                        <span className="text-sky-400 select-all">{inst.privacyProofHash}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* TAB 3: CENTRAL BANK NODES */}
          {activeTab === 'CENTRAL_BANK_NODES' && state && (
            <div className="space-y-4 max-w-7xl mx-auto">
              <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Sovereign Central Bank RTGS Synchronizer Registry
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Direct API bridges into central bank Real-Time Gross Settlement engines for wCBDC reserve custody
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                  {state.centralBankNodes.length} Nodes Synchronized
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.centralBankNodes.map((node) => (
                  <div
                    key={node.bankId}
                    className="bg-surface-card border border-line rounded-xl p-4 space-y-3 font-mono text-xs tabular-nums"
                  >
                    <div className="border-b border-line-subtle pb-2 flex justify-between items-center gap-2">
                      <div>
                        <div className="text-ink-primary font-semibold font-sans text-sm">{node.name}</div>
                        <div className="text-ink-muted text-[10px]">{node.jurisdiction}</div>
                      </div>
                      <span className="text-sky-400 font-semibold">{node.currency}</span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-ink-muted">RTGS Engine:</span>
                        <span className="text-ink-secondary">{node.rtgsSystem}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Total Minted wCBDC:</span>
                        <span className="text-ink-primary font-semibold">
                          {node.totalMintedWcbdc.toLocaleString()} {node.currency}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Commercial Banks:</span>
                        <span className="text-sky-400">{node.activeCommercialBanks} Tier-1 Banks</span>
                      </div>
                      <div className="flex justify-between border-t border-line-subtle pt-2">
                        <span className="text-ink-muted">Bridge Status:</span>
                        <span className="text-emerald-400 font-semibold">Synchronized</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: NOSTRO FLOAT OPTIMIZER */}
          {activeTab === 'NOSTRO_OPTIMIZER' && state && (
            <div className="space-y-4 max-w-7xl mx-auto">
              <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
                    Nostro Float Elimination & Capital Efficiency Analysis
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Quantifying idle pre-funded correspondent liquidity released via atomic central bank wCBDC minting
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                  Total Capital Freed: {formatUsd(state.aggregateNostroFloatSavedUsd)}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs tabular-nums">
                <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
                  <span className="text-rose-400 uppercase text-[11px] tracking-wider font-semibold block">
                    Legacy Correspondent Banking (SWIFT)
                  </span>
                  <div className="space-y-2 text-ink-secondary leading-relaxed">
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Settlement Horizon:</span>
                      <span className="text-rose-400 font-semibold">T+2 Days (48h)</span>
                    </div>
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Pre-Funded Nostro Trapped:</span>
                      <span className="text-rose-400 font-semibold">$500,000,000+ Idle</span>
                    </div>
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Herstatt FX Settlement Risk:</span>
                      <span className="text-rose-400 font-semibold">High (Unsynchronized)</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-ink-muted">Correspondent Fee Drag:</span>
                      <span className="text-ink-primary">25 - 45 bps/cross</span>
                    </div>
                  </div>
                </div>

                <div className="bg-surface-card border border-emerald-500/40 rounded-xl p-4 space-y-3">
                  <span className="text-emerald-400 uppercase text-[11px] tracking-wider font-semibold block">
                    BIS Project Agora Unified Ledger (wCBDC)
                  </span>
                  <div className="space-y-2 text-ink-secondary leading-relaxed">
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Settlement Horizon:</span>
                      <span className="text-emerald-400 font-semibold">Atomic PvP (&lt; 100 ms)</span>
                    </div>
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Pre-Funded Nostro Trapped:</span>
                      <span className="text-emerald-400 font-semibold">$0.00 (JIT Mint)</span>
                    </div>
                    <div className="flex justify-between border-b border-line-subtle pb-1.5">
                      <span className="text-ink-muted">Herstatt FX Settlement Risk:</span>
                      <span className="text-emerald-400 font-semibold">Zero (Synchronized)</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-ink-muted">Correspondent Fee Drag:</span>
                      <span className="text-emerald-400 font-semibold">&lt; 1.5 bps</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
      </main>
    </div>
  );
};
