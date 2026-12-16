import React, { useState, useEffect, useMemo } from 'react';
import { structuredProductsService } from '@/services/quant/structuredProductsService';
import { soundService } from '@/services/system/soundService';
import {
  StructuredProductsState,
  StructuredProductType,
} from '@/types';

interface StructuredProductsStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const StructuredProductsStudio: React.FC<StructuredProductsStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<StructuredProductsState>(structuredProductsService.getState());
  const [activeTab, setActiveTab] = useState<'PAYOFF' | 'PORTFOLIO' | 'WHEEL' | 'BUILDER'>('PAYOFF');

  const [builderType, setBuilderType] = useState<StructuredProductType>('SHARK_FIN');
  const [builderAsset, setBuilderAsset] = useState('BTC');
  const [builderTenor, setBuilderTenor] = useState(30);
  const [builderNotional, setBuilderNotional] = useState(1000000);
  const [builderFloorApr, setBuilderFloorApr] = useState(5.0);
  const [builderMaxApr, setBuilderMaxApr] = useState(32.0);
  const [builderRebateApr, setBuilderRebateApr] = useState(8.0);
  const [builderLowerStrike, setBuilderLowerStrike] = useState(65000);
  const [builderUpperBarrier, setBuilderUpperBarrier] = useState(74000);
  const [builderParticipation] = useState(140);

  useEffect(() => {
    const unsubscribe = structuredProductsService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const selectedVault = useMemo(() => {
    return state.activeVaults.find((v) => v.id === state.selectedVaultId) || state.activeVaults[0];
  }, [state.activeVaults, state.selectedVaultId]);

  const payoffPoints = useMemo(() => {
    if (!selectedVault) return [];
    return structuredProductsService.generatePayoffCurve(selectedVault);
  }, [selectedVault]);

  const handleDeployCustomVault = (e: React.FormEvent) => {
    e.preventDefault();
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + builderTenor);

    structuredProductsService.deployCustomVault({
      name: `${builderAsset} ${builderTenor}D Custom ${builderType.replace('_', ' ')}`,
      type: builderType,
      underlyingAsset: builderAsset,
      tenorDays: builderTenor,
      expiryDate: expiry.toISOString().split('T')[0],
      spotEntryPrice: builderLowerStrike,
      currentSpotPrice: builderLowerStrike,
      lowerStrike: builderLowerStrike,
      upperBarrier: builderUpperBarrier,
      guaranteedFloorApr: builderFloorApr,
      maxCappedApr: builderMaxApr,
      knockOutRebateApr: builderRebateApr,
      participationRatePct: builderParticipation,
      principalGuaranteedPct: builderType === 'PRINCIPAL_PROTECTED_NOTE' ? 100 : 90,
      notionalInvestedUsd: builderNotional,
      projectedApr: (builderFloorApr + builderMaxApr) / 2,
    });

    setActiveTab('PAYOFF');
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Standalone Header */}
      {!embedded && (
        <header className="border-b border-line-subtle bg-surface-elevated px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h1 className="font-display text-sm font-semibold text-ink-primary">
              Structured Products & Exotic Yield Vaults
            </h1>
            <p className="text-[11px] text-ink-muted">
              Shark Fin Barriers · Principal Protected Notes · Twin-Win · Option Wheel Cycles
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 bg-surface-card border border-line text-ink-secondary hover:text-ink-primary rounded-lg text-xs transition-colors"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 bg-surface-card border border-line text-ink-muted hover:text-ink-primary rounded-lg text-xs transition-colors"
              >
                Back
              </button>
            )}
          </div>
        </header>
      )}

      {/* Standalone Summary Banner */}
      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 px-4 py-2.5 bg-surface-elevated/50 border-b border-line-subtle shrink-0 text-xs font-mono tabular-nums">
          <div className="bg-surface-card border border-line p-2 rounded-lg">
            <div className="text-[10px] font-sans text-ink-muted">Notional Locked</div>
            <div className="text-sm font-semibold text-ink-primary mt-0.5">${(state.totalNotionalLockedUsd / 1e6).toFixed(2)}M</div>
          </div>
          <div className="bg-surface-card border border-line p-2 rounded-lg">
            <div className="text-[10px] font-sans text-ink-muted">Yield Harvested</div>
            <div className="text-sm font-semibold text-emerald-400 mt-0.5">+${state.totalYieldHarvestedUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          </div>
          <div className="bg-surface-card border border-line p-2 rounded-lg">
            <div className="text-[10px] font-sans text-ink-muted">Blended APR</div>
            <div className="text-sm font-semibold text-sky-400 mt-0.5">{state.blendedPortfolioApr.toFixed(1)}%</div>
          </div>
          <div className="bg-surface-card border border-line p-2 rounded-lg">
            <div className="text-[10px] font-sans text-ink-muted">Active Vaults</div>
            <div className="text-sm font-semibold text-accent mt-0.5">{state.activeVaults.length} Notes</div>
          </div>
          <div className="bg-surface-card border border-line p-2 rounded-lg col-span-2 md:col-span-1">
            <div className="text-[10px] font-sans text-ink-muted">Option Wheels</div>
            <div className="text-sm font-semibold text-emerald-400 mt-0.5">{state.optionWheels.length} Active</div>
          </div>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-line-subtle bg-surface-elevated/40 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
          {[
            { id: 'PAYOFF' as const, label: 'Payoff & Barriers' },
            { id: 'PORTFOLIO' as const, label: `Vaults Portfolio (${state.activeVaults.length})` },
            { id: 'WHEEL' as const, label: `Option Wheels (${state.optionWheels.length})` },
            { id: 'BUILDER' as const, label: 'Note Architect' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(tab.id);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-surface-card text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {activeTab === 'PAYOFF' && selectedVault && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Vault Selector & Specs */}
            <div className="lg:col-span-4 bg-surface-card border border-line rounded-xl p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                <span className="font-display text-xs font-semibold text-ink-primary">Selected Vault Structure</span>
                <span className="text-[11px] font-mono text-accent">{selectedVault.type}</span>
              </div>

              <div className="space-y-1.5">
                {state.activeVaults.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => structuredProductsService.selectVault(v.id)}
                    className={`w-full px-3 py-2.5 text-xs rounded-lg border transition-colors text-left flex items-center justify-between ${
                      v.id === selectedVault.id
                        ? 'bg-accent-soft border-accent text-ink-primary'
                        : 'bg-surface-primary border-line-subtle text-ink-secondary hover:border-line hover:text-ink-primary'
                    }`}
                  >
                    <div className="truncate pr-2">
                      <div className="truncate font-semibold text-ink-primary">{v.name}</div>
                      <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                        {v.tenorDays}D · Exp {v.expiryDate}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-emerald-400 font-semibold">{v.projectedApr.toFixed(1)}% APR</div>
                      <div className="text-[10px] text-sky-400">{v.distanceToBarrierPct}% buffer</div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="bg-surface-primary border border-line-subtle p-3 rounded-lg space-y-2 font-mono tabular-nums text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-muted font-sans">Underlier</span>
                  <span className="text-ink-primary font-semibold">
                    {selectedVault.underlyingAsset} (${selectedVault.currentSpotPrice.toLocaleString()})
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-line-subtle">
                  <span className="text-ink-muted font-sans">Floor APR</span>
                  <span className="text-ink-primary font-semibold">{selectedVault.guaranteedFloorApr}%</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-line-subtle">
                  <span className="text-ink-muted font-sans">Max Cap APR</span>
                  <span className="text-emerald-400 font-semibold">{selectedVault.maxCappedApr}%</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-line-subtle">
                  <span className="text-ink-muted font-sans">Knock-Out Barrier</span>
                  <span className="text-rose-400 font-semibold">${selectedVault.upperBarrier.toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-line-subtle">
                  <span className="text-ink-muted font-sans">KO Rebate APR</span>
                  <span className="text-accent font-semibold">{selectedVault.knockOutRebateApr}%</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-line-subtle">
                  <span className="text-ink-muted font-sans">Principal Protection</span>
                  <span className="text-emerald-400 font-semibold">{selectedVault.principalGuaranteedPct}%</span>
                </div>
              </div>

              <div className="mt-auto space-y-2 pt-2 border-t border-line-subtle text-xs font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-muted font-sans">Capital Invested</span>
                  <span className="text-ink-primary font-semibold">${selectedVault.notionalInvestedUsd.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted font-sans">Current MTM</span>
                  <span className="text-emerald-400 font-semibold">
                    ${selectedVault.currentMtmValueUsd.toLocaleString()} (+${selectedVault.currentMtmPnlUsd.toLocaleString()})
                  </span>
                </div>

                {selectedVault.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => structuredProductsService.unwindVault(selectedVault.id)}
                    className="w-full py-2 mt-1 bg-surface-primary hover:bg-rose-500/15 text-rose-400 border border-line rounded-lg font-sans text-xs font-medium transition-colors"
                  >
                    Unwind Position Early
                  </button>
                )}
              </div>
            </div>

            {/* Right Payoff Visualizer */}
            <div className="lg:col-span-8 space-y-4">
              <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-display text-xs font-semibold text-ink-primary">
                    Analytical Maturity Payoff Formulation
                  </div>
                  <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                    APR = Floor + [(S_T − K₁) / K₁] · Participation (if S_T &lt; Barrier), else Rebate APR
                  </div>
                </div>
                <div className="text-xs font-mono tabular-nums text-sky-400 font-semibold shrink-0">
                  {selectedVault.distanceToBarrierPct}% Below Barrier
                </div>
              </div>

              <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-display font-semibold text-ink-primary">
                    Annualized Yield vs. Expiry Spot Price
                  </span>
                  <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums">
                    <span className="text-accent font-semibold">— Payoff Curve</span>
                    <span className="text-sky-400">┆ Spot ${selectedVault.currentSpotPrice.toLocaleString()}</span>
                    <span className="text-rose-400">┆ Barrier ${selectedVault.upperBarrier.toLocaleString()}</span>
                  </div>
                </div>

                <div className="w-full h-72 bg-surface-primary border border-line-subtle rounded-lg p-3 relative">
                  <svg className="w-full h-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                    {[0, 60, 120, 180, 240].map((y) => (
                      <line key={y} x1="40" y1={y} x2="590" y2={y} stroke="var(--border-subtle, #1c222b)" strokeWidth="1" strokeDasharray="3,3" />
                    ))}

                    {payoffPoints.length > 0 && (
                      <polyline
                        fill="none"
                        stroke="var(--accent-color, #fcd535)"
                        strokeWidth="2.8"
                        points={payoffPoints
                          .map((p, idx) => {
                            const x = 40 + (idx / (payoffPoints.length - 1)) * 550;
                            const y = 220 - (p.annualizedAprPct / Math.max(1, selectedVault.maxCappedApr * 1.1)) * 200;
                            return `${x},${Math.max(10, Math.min(230, y))}`;
                          })
                          .join(' ')}
                      />
                    )}

                    <line x1="280" y1="10" x2="280" y2="230" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="4,4" />
                    <line x1="450" y1="10" x2="450" y2="230" stroke="#f43f5e" strokeWidth="1.6" strokeDasharray="4,4" />
                  </svg>

                  <div className="absolute bottom-1.5 left-12 right-4 flex justify-between text-[10px] text-ink-muted font-mono tabular-nums">
                    <span>${(selectedVault.spotEntryPrice * 0.75).toFixed(0)}</span>
                    <span className="text-sky-400 font-semibold">Spot ${selectedVault.currentSpotPrice.toLocaleString()}</span>
                    <span className="text-rose-400 font-semibold">Barrier ${selectedVault.upperBarrier.toLocaleString()}</span>
                    <span>${(selectedVault.spotEntryPrice * 1.35).toFixed(0)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                  <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Below Lower Strike</div>
                    <div className="text-sm font-semibold text-ink-primary mt-0.5">{selectedVault.guaranteedFloorApr}% APR Floor</div>
                  </div>
                  <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Within Barrier Corridor</div>
                    <div className="text-sm font-semibold text-emerald-400 mt-0.5">Up to {selectedVault.maxCappedApr}% APR</div>
                  </div>
                  <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Knock-Out Breach</div>
                    <div className="text-sm font-semibold text-accent mt-0.5">{selectedVault.knockOutRebateApr}% APR Rebate</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'PORTFOLIO' && (
          <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between bg-surface-elevated/50">
              <span className="font-display font-semibold text-sm text-ink-primary">
                Active Structured Derivatives & Principal Notes
              </span>
              <span className="text-[11px] font-mono text-ink-muted">Live Mark-to-Market</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums text-left">
                <thead>
                  <tr className="text-ink-muted border-b border-line-subtle text-[10px] uppercase bg-surface-elevated/30">
                    <th className="py-2.5 px-4 font-medium">Vault</th>
                    <th className="py-2.5 px-3 font-medium">Structure</th>
                    <th className="py-2.5 px-3 font-medium">Asset</th>
                    <th className="py-2.5 px-3 font-medium">DTE</th>
                    <th className="py-2.5 px-3 font-medium text-right">Floor / Max</th>
                    <th className="py-2.5 px-3 font-medium text-right">Barrier Dist.</th>
                    <th className="py-2.5 px-3 font-medium text-right">Notional</th>
                    <th className="py-2.5 px-3 font-medium text-right">MTM Value</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.activeVaults.map((vault) => (
                    <tr key={vault.id} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="py-3 px-4 font-sans font-semibold text-ink-primary">{vault.name}</td>
                      <td className="py-3 px-3 text-ink-secondary">{vault.type}</td>
                      <td className="py-3 px-3 text-ink-primary font-semibold">{vault.underlyingAsset}</td>
                      <td className="py-3 px-3 text-ink-muted">{vault.daysRemaining}D</td>
                      <td className="py-3 px-3 text-right">
                        <span className="text-ink-muted">{vault.guaranteedFloorApr}%</span> /{' '}
                        <span className="text-emerald-400 font-semibold">{vault.maxCappedApr}%</span>
                      </td>
                      <td className="py-3 px-3 text-right text-sky-400 font-semibold">{vault.distanceToBarrierPct}%</td>
                      <td className="py-3 px-3 text-right text-ink-secondary">${(vault.notionalInvestedUsd / 1e6).toFixed(2)}M</td>
                      <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                        ${(vault.currentMtmValueUsd / 1e6).toFixed(3)}M (+${vault.currentMtmPnlUsd.toLocaleString()})
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-[11px] font-semibold ${
                            vault.status === 'ACTIVE'
                              ? 'text-emerald-400'
                              : vault.status === 'KNOCKED_OUT'
                              ? 'text-accent'
                              : 'text-ink-muted'
                          }`}
                        >
                          {vault.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            structuredProductsService.selectVault(vault.id);
                            setActiveTab('PAYOFF');
                          }}
                          className="px-2.5 py-1 bg-surface-primary border border-line hover:border-accent text-accent rounded-md text-xs font-medium transition-colors"
                        >
                          Curve
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'WHEEL' && (
          <div className="space-y-4">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="font-display text-sm font-semibold text-ink-primary">
                  Automated Option Wheel Strategy Vaults
                </div>
                <div className="text-xs text-ink-muted mt-0.5">
                  Cash-Secured Put → Assignment → Covered Call → Called Away automated premium harvesting
                </div>
              </div>
              <div className="text-xs font-mono tabular-nums">
                <span className="text-ink-muted font-sans mr-2">Cumulative Wheel Harvest</span>
                <span className="text-emerald-400 font-semibold text-sm">
                  +${state.optionWheels.reduce((acc, w) => acc + w.cumulativePnlUsd, 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.optionWheels.map((wheel) => (
                <div key={wheel.vaultId} className="bg-surface-card border border-line rounded-xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                    <div>
                      <div className="font-display text-sm font-semibold text-ink-primary">{wheel.name}</div>
                      <div className="text-[11px] font-mono text-ink-muted">Underlier {wheel.underlyingAsset}</div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-semibold ${
                        wheel.currentPhase === 'CASH_SECURED_PUT' ? 'text-sky-400' : 'text-emerald-400'
                      }`}
                    >
                      {wheel.currentPhase.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
                    <div className="bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                      <span className="text-[10px] font-sans text-ink-muted uppercase block">Active Strike</span>
                      <span className="text-ink-primary font-semibold">${wheel.strikePrice.toLocaleString()}</span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                      <span className="text-[10px] font-sans text-ink-muted uppercase block">Days to Roll</span>
                      <span className="text-sky-400 font-semibold">{wheel.expiryDte}D</span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                      <span className="text-[10px] font-sans text-ink-muted uppercase block">Historical Win</span>
                      <span className="text-emerald-400 font-semibold">{wheel.winRatePct}%</span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                      <span className="text-[10px] font-sans text-ink-muted uppercase block">Annualized Yield</span>
                      <span className="text-emerald-400 font-semibold">{wheel.annualizedReturnPct}% APR</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center bg-surface-primary p-2.5 rounded-lg border border-line-subtle font-mono tabular-nums text-xs">
                    <span className="text-ink-muted font-sans">Premium Collected</span>
                    <span className="text-emerald-400 font-semibold">+${wheel.premiumCollectedUsd.toLocaleString()}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => structuredProductsService.rollWheelCycle(wheel.vaultId)}
                    className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors"
                  >
                    Roll Wheel Cycle & Harvest Premium
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'BUILDER' && (
          <div className="max-w-3xl mx-auto bg-surface-card border border-line rounded-xl p-5">
            <div className="border-b border-line-subtle pb-3 mb-4">
              <h2 className="font-display text-sm font-semibold text-ink-primary">
                Institutional Structured Note Architect
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Configure barrier levels, principal guarantees, and capped yield participation schedules.
              </p>
            </div>

            <form onSubmit={handleDeployCustomVault} className="space-y-4 text-xs">
              <div>
                <label className="text-ink-muted uppercase font-mono text-[10px] block mb-1.5">Structure Template</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'SHARK_FIN', label: 'Shark Fin' },
                    { id: 'PRINCIPAL_PROTECTED_NOTE', label: 'Capital Protected' },
                    { id: 'TWIN_WIN', label: 'Twin-Win' },
                    { id: 'SNOWBALL_AUTOCALL', label: 'Snowball Autocall' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBuilderType(t.id as StructuredProductType)}
                      className={`px-3 py-2 rounded-lg border text-center font-medium transition-colors ${
                        builderType === t.id
                          ? 'bg-accent-soft text-accent border-accent font-semibold'
                          : 'bg-surface-primary text-ink-secondary border-line-subtle hover:text-ink-primary'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-ink-muted uppercase font-mono text-[10px] block mb-1">Underlier</label>
                  <select
                    value={builderAsset}
                    onChange={(e) => setBuilderAsset(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                  >
                    <option value="BTC">BTC</option>
                    <option value="ETH">ETH</option>
                    <option value="SOL">SOL</option>
                    <option value="AVAX">AVAX</option>
                  </select>
                </div>
                <div>
                  <label className="text-ink-muted uppercase font-mono text-[10px] block mb-1">Tenor</label>
                  <select
                    value={builderTenor}
                    onChange={(e) => setBuilderTenor(parseInt(e.target.value))}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                  >
                    <option value={7}>7 Days</option>
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div>
                  <label className="text-ink-muted uppercase text-[10px] block mb-1">Lower Strike ($)</label>
                  <input
                    type="number"
                    value={builderLowerStrike}
                    onChange={(e) => setBuilderLowerStrike(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-ink-muted uppercase text-[10px] block mb-1">Upper Barrier ($)</label>
                  <input
                    type="number"
                    value={builderUpperBarrier}
                    onChange={(e) => setBuilderUpperBarrier(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                <div>
                  <label className="text-ink-muted uppercase text-[10px] block mb-1">Floor APR (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={builderFloorApr}
                    onChange={(e) => setBuilderFloorApr(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-ink-muted uppercase text-[10px] block mb-1">Max APR (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={builderMaxApr}
                    onChange={(e) => setBuilderMaxApr(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-ink-muted uppercase text-[10px] block mb-1">KO Rebate (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={builderRebateApr}
                    onChange={(e) => setBuilderRebateApr(parseFloat(e.target.value) || 0)}
                    className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="text-ink-muted uppercase font-mono text-[10px] block mb-1">Notional Investment (USD)</label>
                <input
                  type="number"
                  value={builderNotional}
                  onChange={(e) => setBuilderNotional(parseFloat(e.target.value) || 100000)}
                  className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary font-mono tabular-nums focus:outline-none focus:border-accent"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-accent hover:brightness-105 text-black font-semibold rounded-lg transition-all text-xs"
              >
                Deploy Structured Note to Vaults Portfolio
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
