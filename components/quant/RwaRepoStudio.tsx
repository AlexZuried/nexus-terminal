import React, { useState, useEffect, useMemo } from 'react';
import { rwaRepoService } from '../../services/quant/rwaRepoService';
import { soundService } from '../../services/system/soundService';
import { RwaRepoState } from '../../types';

interface RwaRepoStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const RwaRepoStudio: React.FC<RwaRepoStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<RwaRepoState>(rwaRepoService.getState());
  const [activeTab, setActiveTab] = useState<'ASSETS' | 'REPO_DESK' | 'YIELD_CURVE' | 'AUDIT_POR'>('ASSETS');

  // Mint / Redeem Ticket state
  const [ticketAction, setTicketAction] = useState<'MINT' | 'REDEEM'>('MINT');
  const [ticketAssetId, setTicketAssetId] = useState<string>('buidl');
  const [ticketAmountUsd, setTicketAmountUsd] = useState<number>(500000);
  const [ticketFeedback, setTicketFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // New Repo Contract Ticket state
  const [repoCounterparty, setRepoCounterparty] = useState<string>('Galaxy Digital Prime Services');
  const [repoDirection, setRepoDirection] = useState<'BORROW_CASH_REPO' | 'LEND_CASH_REVERSE_REPO'>('BORROW_CASH_REPO');
  const [repoCollateralAsset, setRepoCollateralAsset] = useState<string>('BUIDL');
  const [repoCollateralAmountUsd, setRepoCollateralAmountUsd] = useState<number>(10000000);
  const [repoHaircutPct, setRepoHaircutPct] = useState<number>(3.0);
  const [repoTenorDays, setRepoTenorDays] = useState<number>(7);
  const [repoSofrSpreadBps, setRepoSofrSpreadBps] = useState<number>(25);
  const [repoTriPartyAgent] = useState<string>('BNY Mellon Tri-Party Desk');

  useEffect(() => {
    const unsub = rwaRepoService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsub;
  }, []);

  const selectedAsset = useMemo(() => {
    return state.rwaAssets.find((a) => a.id === state.selectedAssetId) || state.rwaAssets[0];
  }, [state.rwaAssets, state.selectedAssetId]);

  const handleExecuteTicket = () => {
    const ok = rwaRepoService.executeSubscription(ticketAssetId, ticketAction, ticketAmountUsd);
    if (ok) {
      setTicketFeedback({
        ok: true,
        msg: `Executed ${ticketAction} order for $${ticketAmountUsd.toLocaleString()}.`,
      });
      setTimeout(() => setTicketFeedback(null), 3000);
    } else {
      setTicketFeedback({
        ok: false,
        msg: 'Execution rejected: amount is below minimum ticket or exceeds holdings.',
      });
      soundService.playRiskRejected();
      setTimeout(() => setTicketFeedback(null), 3500);
    }
  };

  const handleCreateRepoContract = () => {
    rwaRepoService.executeRepoContract({
      counterparty: repoCounterparty,
      direction: repoDirection,
      collateralAsset: repoCollateralAsset,
      collateralNotionalUsd: repoCollateralAmountUsd,
      haircutPct: repoHaircutPct,
      tenorDays: repoTenorDays,
      sofrSpreadBps: repoSofrSpreadBps,
      triPartyAgent: repoTriPartyAgent,
    });
    setTicketFeedback({
      ok: true,
      msg: 'Tri-Party Repo agreement executed and collateral locked via qualified custodian.',
    });
    setTimeout(() => setTicketFeedback(null), 3500);
  };

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden select-none">
      {/* Standalone Header */}
      {!embedded && (
        <header className="border-b border-line-subtle bg-surface-elevated px-4 py-3 shrink-0">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-ink-primary">
                  RWA, Tokenized Treasuries & Tri-Party Repo Studio
                </h1>
                <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                  SOFR {state.overnightSofrRatePct}%
                </span>
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                Bankruptcy-Remote Sovereign T-Bill Liquidity · Bilateral Tri-Party Financing · On-Chain PoR Audits
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}
              {onNavigateSpot && (
                <button
                  type="button"
                  onClick={() => onNavigateSpot('BTCUSDT')}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line whitespace-nowrap shrink-0"
                >
                  Spot Desk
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

          <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-line-subtle grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Total RWA Holdings</div>
              <div className="text-sm font-semibold text-ink-primary">${state.totalRwaHoldingsUsd.toLocaleString()}</div>
              <div className="text-[10px] text-emerald-400">+{state.blendedRwaApyPct}% Blended APY</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Daily Yield Accrual</div>
              <div className="text-sm font-semibold text-emerald-400">+${state.dailyYieldAccruedUsd.toLocaleString()}/day</div>
              <div className="text-[10px] text-ink-muted">cNAV compounding</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Repo Borrowed (Cash)</div>
              <div className="text-sm font-semibold text-sky-400">${(state.totalRepoBorrowedUsd / 1e6).toFixed(2)}M</div>
              <div className="text-[10px] text-ink-muted">Tri-party liquidity</div>
            </div>
            <div>
              <div className="text-[10px] font-sans text-ink-muted uppercase">Reverse Repo Lent</div>
              <div className="text-sm font-semibold text-emerald-400">${(state.totalRepoLentUsd / 1e6).toFixed(2)}M</div>
              <div className="text-[10px] text-ink-muted">{state.activeRepoFacilities.length} Desk Deals</div>
            </div>
          </div>
        </header>
      )}

      {/* Tab Navigation */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/60 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'ASSETS', label: `Tokenized Treasuries & RWAs (${state.rwaAssets.length})` },
              { id: 'REPO_DESK', label: `Tri-Party Repo & Financing (${state.activeRepoFacilities.length})` },
              { id: 'YIELD_CURVE', label: 'Sovereign Curve & Carry Matrix' },
              { id: 'AUDIT_POR', label: 'Proof-of-Reserves & Custodians' },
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

          <div className="text-[11px] font-mono tabular-nums text-ink-muted whitespace-nowrap shrink-0">
            SOFR Benchmark: <span className="text-emerald-400 font-semibold">{state.overnightSofrRatePct}%</span>
          </div>
        </div>
      </div>

      {/* Main Scrollable Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {ticketFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-lg border text-xs font-mono flex items-center justify-between gap-3 ${
                ticketFeedback.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              <span>{ticketFeedback.msg}</span>
              <button
                type="button"
                onClick={() => setTicketFeedback(null)}
                className="text-ink-muted hover:text-ink-primary whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: ASSETS */}
          {activeTab === 'ASSETS' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* RWA Assets List (2 cols) */}
              <div className="lg:col-span-2 bg-surface-card border border-line rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line-subtle">
                  <div>
                    <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                      Tokenized Sovereign T-Bills & Private Credit Funds
                    </h3>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      Continuous yield compounding across bankruptcy-remote regulated SPVs
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400 whitespace-nowrap shrink-0">
                    T+0 Atomic Liquidity
                  </span>
                </div>

                <div className="space-y-2.5">
                  {state.rwaAssets.map((asset) => {
                    const isSelected = asset.id === state.selectedAssetId;
                    return (
                      <div
                        key={asset.id}
                        onClick={() => {
                          rwaRepoService.selectAsset(asset.id);
                          setTicketAssetId(asset.id);
                          soundService.playClick();
                        }}
                        className={`p-3.5 rounded-lg border transition cursor-pointer ${
                          isSelected
                            ? 'bg-accent-soft/40 border-accent/60'
                            : 'bg-surface-elevated border-line-subtle hover:border-line'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-ink-primary text-sm">{asset.symbol}</span>
                              <span className="text-xs text-ink-secondary">{asset.name}</span>
                              <span className="text-[10px] font-mono text-ink-muted border border-line-subtle px-1.5 py-0.5 rounded bg-surface-card">
                                {asset.assetClass}
                              </span>
                            </div>
                            <div className="text-[11px] text-ink-muted font-mono mt-1 flex flex-wrap items-center gap-3">
                              <span>
                                Issuer: <strong className="text-ink-secondary font-medium">{asset.issuer}</strong>
                              </span>
                              <span>
                                Custodian: <strong className="text-ink-secondary font-medium">{asset.custodian}</strong>
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-5 text-right font-mono tabular-nums shrink-0">
                            <div>
                              <div className="text-sm font-semibold text-emerald-400">{asset.apyPct}% APY</div>
                              <div className="text-[10px] text-ink-muted">Dur {asset.durationYears}Y</div>
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-ink-primary">${asset.navPriceUsd.toFixed(4)}</div>
                              <div className="text-[10px] text-ink-muted">NAV</div>
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-sky-400">${(asset.totalAumUsd / 1e6).toFixed(1)}M</div>
                              <div className="text-[10px] text-ink-muted">AUM</div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2.5 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          <div className="flex items-center gap-2 text-ink-muted">
                            <span>
                              Min Ticket: <strong className="text-ink-primary">${asset.minTicketUsd.toLocaleString()}</strong>
                            </span>
                            <span>·</span>
                            <span>
                              Settlement: <strong className="text-sky-400">{asset.settlementType}</strong>
                            </span>
                          </div>
                          <span className="text-emerald-400 font-semibold">{asset.proofOfReserveStatus}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary Subscription / Redemption Gateway Ticket (1 col) */}
              <div className="bg-surface-card border border-line rounded-xl p-4 space-y-4 font-mono text-xs self-start">
                <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                  <h3 className="font-semibold text-ink-primary uppercase tracking-wider">Primary Deal Ticket</h3>
                  <span className="text-[11px] text-ink-muted">T+0 Liquidity</span>
                </div>

                {/* Action Toggle (Mint / Redeem) */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-surface-elevated border border-line-subtle">
                  <button
                    type="button"
                    onClick={() => {
                      setTicketAction('MINT');
                      soundService.playClick();
                    }}
                    className={`py-2 rounded-md font-semibold text-xs transition whitespace-nowrap ${
                      ticketAction === 'MINT'
                        ? 'bg-emerald-600 text-white'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Mint / Subscribe
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketAction('REDEEM');
                      soundService.playClick();
                    }}
                    className={`py-2 rounded-md font-semibold text-xs transition whitespace-nowrap ${
                      ticketAction === 'REDEEM'
                        ? 'bg-rose-600 text-white'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Redeem / Liquidate
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-ink-muted text-[11px] block">Selected Instrument</label>
                  <select
                    value={ticketAssetId}
                    onChange={(e) => {
                      setTicketAssetId(e.target.value);
                      rwaRepoService.selectAsset(e.target.value);
                    }}
                    className="w-full p-2.5 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold focus:outline-none focus:border-accent"
                  >
                    {state.rwaAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.symbol} ({a.apyPct}% APY | NAV: ${a.navPriceUsd.toFixed(4)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <label className="text-ink-muted">Subscription Notional (USD)</label>
                    <span className="text-accent">Min: ${selectedAsset.minTicketUsd.toLocaleString()}</span>
                  </div>
                  <input
                    type="number"
                    value={ticketAmountUsd}
                    onChange={(e) => setTicketAmountUsd(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    step="50000"
                    className="w-full p-2.5 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold text-sm tabular-nums focus:outline-none focus:border-accent"
                  />
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {[100000, 250000, 500000, 1000000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTicketAmountUsd(amt)}
                        className="py-1 rounded bg-surface-elevated hover:bg-surface-subtle border border-line-subtle text-[11px] text-ink-secondary tabular-nums transition"
                      >
                        ${(amt / 1e3).toFixed(0)}k
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-elevated border border-line-subtle space-y-1.5 text-[11px] tabular-nums">
                  <div className="flex justify-between text-ink-muted">
                    <span>Gross Annualized Yield:</span>
                    <span className="text-emerald-400 font-semibold">{selectedAsset.apyPct}%</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Est. Annual Interest:</span>
                    <span className="text-ink-primary font-semibold">
                      +${((ticketAmountUsd * selectedAsset.apyPct) / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Est. Daily Accrual:</span>
                    <span className="text-emerald-400 font-semibold">
                      +${((ticketAmountUsd * selectedAsset.apyPct) / 100 / 365).toFixed(2)}/day
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Settlement Route:</span>
                    <span className="text-sky-400 font-semibold">{selectedAsset.settlementType}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExecuteTicket}
                  className={`w-full py-2.5 rounded-lg font-semibold text-xs tabular-nums transition whitespace-nowrap ${
                    ticketAction === 'MINT'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  Confirm {ticketAction} Order (${ticketAmountUsd.toLocaleString()})
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: REPO DESK */}
          {activeTab === 'REPO_DESK' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 font-mono text-xs">
              <div className="lg:col-span-2 bg-surface-card border border-line rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-line-subtle">
                  <div>
                    <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                      Active Bilateral Tri-Party Repurchase Agreements
                    </h3>
                    <p className="text-[11px] font-sans text-ink-muted mt-0.5">
                      Tri-party custodial cash financing with dynamic collateral haircut schedules
                    </p>
                  </div>
                  <span className="text-emerald-400 font-semibold tabular-nums whitespace-nowrap shrink-0">
                    Avg Repo Rate: 5.47% APR
                  </span>
                </div>

                <div className="space-y-3">
                  {state.activeRepoFacilities.map((repo) => {
                    const isSelected = repo.id === state.selectedRepoId;
                    return (
                      <div
                        key={repo.id}
                        onClick={() => rwaRepoService.selectRepo(repo.id)}
                        className={`p-3.5 rounded-lg border transition cursor-pointer space-y-3 ${
                          isSelected
                            ? 'bg-accent-soft/40 border-accent/60'
                            : 'bg-surface-elevated border-line-subtle hover:border-line'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                repo.direction === 'BORROW_CASH_REPO'
                                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              }`}
                            >
                              {repo.direction === 'BORROW_CASH_REPO' ? 'REPO (BORROW)' : 'REVERSE REPO (LEND)'}
                            </span>
                            <span className="font-semibold text-ink-primary">{repo.counterparty}</span>
                            <span className="text-ink-muted">[{repo.id}]</span>
                          </div>

                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="text-emerald-400 font-semibold">{repo.repoRatePct}% APR</span>
                            <span className="text-ink-muted">(SOFR +{repo.sofrSpreadBps} bps)</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] tabular-nums">
                          <div>
                            <span className="text-ink-muted block">Collateral Pledged</span>
                            <span className="font-semibold text-ink-primary">{repo.collateralAsset}</span>
                            <span className="text-ink-muted block">${(repo.collateralNotionalUsd / 1e6).toFixed(2)}M</span>
                          </div>
                          <div>
                            <span className="text-ink-muted block">Cash Financed</span>
                            <span className="font-semibold text-sky-400">${(repo.cashPrincipalUsd / 1e6).toFixed(2)}M</span>
                            <span className="text-ink-muted block">Haircut: {repo.haircutPct}%</span>
                          </div>
                          <div>
                            <span className="text-ink-muted block">Accrued Financing</span>
                            <span className="font-semibold text-accent">${repo.accruedInterestUsd.toLocaleString()}</span>
                            <span className="text-ink-muted block">{repo.daysRemaining}d left</span>
                          </div>
                          <div>
                            <span className="text-ink-muted block">Margin Health</span>
                            <span className="font-semibold text-emerald-400">{repo.marginHealthPct}%</span>
                            <span className="text-ink-muted block">{repo.triPartyAgent.split(' ')[0]}</span>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-line-subtle">
                          {repo.status === 'ACTIVE' && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  rwaRepoService.rollRepoContract(repo.id, 7);
                                }}
                                className="px-2.5 py-1 rounded bg-surface-card hover:bg-surface-subtle text-accent border border-line transition font-semibold whitespace-nowrap shrink-0"
                              >
                                Roll +7D
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  rwaRepoService.settleRepoContract(repo.id);
                                }}
                                className="px-2.5 py-1 rounded bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line transition whitespace-nowrap shrink-0"
                              >
                                Settle & Close
                              </button>
                            </>
                          )}
                          {repo.status === 'ROLLED' && (
                            <span className="text-sky-400 font-semibold self-center">Rolled (+7 Days Extended)</span>
                          )}
                          {repo.status === 'SETTLED' && (
                            <span className="text-ink-muted font-semibold self-center">Settled (Collateral Returned)</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Execute Tri-Party Repo Ticket */}
              <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3.5 self-start">
                <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                  <h3 className="font-semibold text-ink-primary uppercase tracking-wider">Execute Tri-Party Repo</h3>
                  <span className="text-[11px] text-sky-400 font-semibold tabular-nums">
                    SOFR: {state.overnightSofrRatePct}%
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-ink-muted text-[11px] block">Facility Type</label>
                  <select
                    value={repoDirection}
                    onChange={(e) => setRepoDirection(e.target.value as 'BORROW_CASH_REPO' | 'LEND_CASH_REVERSE_REPO')}
                    className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold focus:outline-none focus:border-accent"
                  >
                    <option value="BORROW_CASH_REPO">Repo: Borrow Cash against Collateral</option>
                    <option value="LEND_CASH_REVERSE_REPO">Reverse Repo: Lend Cash to Earn Spread</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-ink-muted text-[11px] block">Counterparty</label>
                  <select
                    value={repoCounterparty}
                    onChange={(e) => setRepoCounterparty(e.target.value)}
                    className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold focus:outline-none focus:border-accent"
                  >
                    <option value="Galaxy Digital Prime Services">Galaxy Digital Prime Services</option>
                    <option value="FalconX Institutional Liquidity">FalconX Institutional Liquidity</option>
                    <option value="Wintermute Trading Ltd">Wintermute Trading Ltd</option>
                    <option value="Coinbase Prime Custody">Coinbase Prime Custody</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-ink-muted text-[11px] block">Collateral Asset</label>
                    <select
                      value={repoCollateralAsset}
                      onChange={(e) => setRepoCollateralAsset(e.target.value)}
                      className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold focus:outline-none focus:border-accent"
                    >
                      <option value="BUIDL">BUIDL (Treasury)</option>
                      <option value="OUSG">OUSG (Treasury)</option>
                      <option value="USDY">USDY (Senior Note)</option>
                      <option value="BTC (Institutional Wrapped)">BTC (WBTC)</option>
                      <option value="ETH (Staked Lido)">stETH</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-ink-muted text-[11px] block">Tenor Duration</label>
                    <select
                      value={repoTenorDays}
                      onChange={(e) => setRepoTenorDays(parseInt(e.target.value, 10))}
                      className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold focus:outline-none focus:border-accent"
                    >
                      <option value={1}>Overnight (1D)</option>
                      <option value={7}>7 Days (1W)</option>
                      <option value={14}>14 Days (2W)</option>
                      <option value={30}>30 Days (1M)</option>
                      <option value={90}>90 Days (Term)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <label className="text-ink-muted">Collateral Notional (USD)</label>
                    <span className="text-sky-400">${repoCollateralAmountUsd.toLocaleString()}</span>
                  </div>
                  <input
                    type="number"
                    value={repoCollateralAmountUsd}
                    onChange={(e) => setRepoCollateralAmountUsd(Math.max(100000, parseInt(e.target.value, 10) || 0))}
                    step="500000"
                    className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold tabular-nums focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-ink-muted text-[11px] block">Haircut (%)</label>
                    <input
                      type="number"
                      value={repoHaircutPct}
                      onChange={(e) => setRepoHaircutPct(parseFloat(e.target.value) || 0)}
                      step="0.5"
                      className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-ink-muted text-[11px] block">Spread over SOFR (bps)</label>
                    <input
                      type="number"
                      value={repoSofrSpreadBps}
                      onChange={(e) => setRepoSofrSpreadBps(parseInt(e.target.value, 10) || 0)}
                      step="5"
                      className="w-full p-2 rounded-lg bg-surface-elevated border border-line text-ink-primary font-semibold tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-elevated border border-line-subtle space-y-1.5 text-[11px] tabular-nums">
                  <div className="flex justify-between text-ink-muted">
                    <span>Borrowable Principal:</span>
                    <span className="text-sky-400 font-semibold">
                      ${(repoCollateralAmountUsd * (1 - repoHaircutPct / 100)).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Calculated Repo Rate:</span>
                    <span className="text-emerald-400 font-semibold">
                      {(state.overnightSofrRatePct + repoSofrSpreadBps / 100).toFixed(2)}% APR
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Total Tenor Interest:</span>
                    <span className="text-ink-primary font-semibold">
                      $
                      {(
                        repoCollateralAmountUsd *
                        (1 - repoHaircutPct / 100) *
                        ((state.overnightSofrRatePct + repoSofrSpreadBps / 100) / 100) *
                        (repoTenorDays / 360)
                      ).toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateRepoContract}
                  className="w-full py-2.5 rounded-lg bg-accent hover:opacity-90 text-black font-semibold text-xs transition whitespace-nowrap"
                >
                  Initiate Tri-Party Repo
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: YIELD CURVE & SPREAD MATRIX */}
          {activeTab === 'YIELD_CURVE' && (
            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-5 font-mono text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-line-subtle">
                <div>
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    US Treasury Benchmark Curve vs Tokenized RWA Curve
                  </h3>
                  <p className="text-[11px] font-sans text-ink-muted mt-0.5">
                    SOFR risk-free benchmark term structure against tokenized secondary treasury yields
                  </p>
                </div>
                <span className="text-sky-400 font-semibold tabular-nums whitespace-nowrap shrink-0">
                  Term Spread: +15 bps avg
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left tabular-nums">
                  <thead>
                    <tr className="border-b border-line-subtle text-ink-muted text-[10px] uppercase bg-surface-elevated">
                      <th className="py-2.5 px-3">Tenor</th>
                      <th className="py-2.5 px-3">Maturity Days</th>
                      <th className="py-2.5 px-3">SOFR Benchmark</th>
                      <th className="py-2.5 px-3">Tokenized T-Bill</th>
                      <th className="py-2.5 px-3">Basis Spread</th>
                      <th className="py-2.5 px-3 text-right">Carry Signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {state.yieldCurve.map((pt) => (
                      <tr key={pt.tenor} className="hover:bg-surface-elevated/60">
                        <td className="py-2.5 px-3 font-semibold text-ink-primary">{pt.tenor}</td>
                        <td className="py-2.5 px-3 text-ink-muted">{pt.days}D</td>
                        <td className="py-2.5 px-3 text-ink-secondary">{pt.sofrBenchmarkRatePct}%</td>
                        <td className="py-2.5 px-3 font-semibold text-emerald-400">{pt.tokenizedTreasuryYieldPct}%</td>
                        <td className="py-2.5 px-3 text-sky-400 font-semibold">+{pt.spreadBps} bps</td>
                        <td className="py-2.5 px-3 text-right text-emerald-400">Cash-and-Carry +</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-4 border-t border-line-subtle space-y-3">
                <h4 className="font-semibold text-ink-primary text-xs uppercase tracking-wider">
                  Cross-Market Yield Arbitrage & Financing Matrix
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                  <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-1">
                    <div className="text-ink-muted text-[10px] font-sans uppercase">Tokenized T-Bills (BUIDL)</div>
                    <div className="text-lg font-semibold text-emerald-400">4.88% APR</div>
                    <div className="text-[10px] text-ink-muted">Zero default risk · T+0</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-1">
                    <div className="text-ink-muted text-[10px] font-sans uppercase">Tri-Party Repo Rate</div>
                    <div className="text-lg font-semibold text-sky-400">5.05% APR</div>
                    <div className="text-[10px] text-ink-muted">Overnight / Term secured</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-1">
                    <div className="text-ink-muted text-[10px] font-sans uppercase">ETH Proof-of-Stake</div>
                    <div className="text-lg font-semibold text-accent">3.45% APR</div>
                    <div className="text-[10px] text-ink-muted">Floating consensus reward</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-1">
                    <div className="text-ink-muted text-[10px] font-sans uppercase">Perp Funding Carry</div>
                    <div className="text-lg font-semibold text-emerald-400">10.85% APR</div>
                    <div className="text-[10px] text-ink-muted">Delta-neutral cash/carry</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUDIT & PROOF-OF-RESERVES */}
          {activeTab === 'AUDIT_POR' && (
            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-4 font-mono text-xs">
              <div className="pb-2.5 border-b border-line-subtle">
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Institutional Proof-of-Reserves & Custodial Vault Audits
                </h3>
                <p className="text-[11px] font-sans text-ink-muted mt-0.5">
                  Oracle-attested bank and custodian reserves backing all tokenized RWA notes
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {state.rwaAssets.map((asset) => {
                  const ratio = ((asset.underlyingCollateralUsd / asset.totalAumUsd) * 100).toFixed(2);
                  return (
                    <div
                      key={asset.id}
                      className="p-4 rounded-lg bg-surface-elevated border border-line-subtle space-y-3 tabular-nums"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-ink-primary text-sm">{asset.symbol}</span>
                          <span className="text-ink-muted text-[11px] truncate">({asset.name})</span>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                          {asset.proofOfReserveStatus}
                        </span>
                      </div>

                      <div className="space-y-1.5 pt-1 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Tokens Minted (AUM):</span>
                          <span className="text-ink-primary font-semibold">${(asset.totalAumUsd / 1e6).toFixed(2)}M</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Bank & Custody Reserves:</span>
                          <span className="text-emerald-400 font-semibold">
                            ${(asset.underlyingCollateralUsd / 1e6).toFixed(2)}M
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Collateralization Ratio:</span>
                          <span className="text-ink-primary font-semibold">{ratio}% (Over-Collateralized)</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Qualified Custodian:</span>
                          <span className="text-sky-400 font-semibold">{asset.custodian}</span>
                        </div>
                      </div>

                      <div className="w-full h-1.5 rounded bg-surface-card overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: '100%' }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
