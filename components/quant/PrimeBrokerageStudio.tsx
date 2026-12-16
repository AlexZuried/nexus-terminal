import React, { useState, useEffect, useMemo } from 'react';
import { primeBrokerageService } from '@/services/quant/primeBrokerageService';
import { soundService } from '@/services/system/soundService';
import { 
  VenueMarginAccount, 
  CollateralAsset, 
  SubAccountDesk, 
  MarginTransferSweep, 
  BilateralSettlementNetting 
} from '@/types';

interface PrimeBrokerageStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const PrimeBrokerageStudio: React.FC<PrimeBrokerageStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [venueAccounts, setVenueAccounts] = useState<VenueMarginAccount[]>(() => primeBrokerageService.getVenueAccounts());
  const [collateralAssets, setCollateralAssets] = useState<CollateralAsset[]>(() => primeBrokerageService.getCollateralAssets());
  const [subAccounts, setSubAccounts] = useState<SubAccountDesk[]>(() => primeBrokerageService.getSubAccountDesks());
  const [sweeps, setSweeps] = useState<MarginTransferSweep[]>(() => primeBrokerageService.getTransferSweeps());
  const [nettings, setNettings] = useState<BilateralSettlementNetting[]>(() => primeBrokerageService.getBilateralNettings());

  // Atomic Margin Sweep Form State
  const [sourceVenue, setSourceVenue] = useState<string>('coinbase-prime');
  const [targetVenue, setTargetVenue] = useState<string>('bybit-unified');
  const [sweepAmount, setSweepAmount] = useState<number>(500000);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = primeBrokerageService.subscribe(() => {
      setVenueAccounts([...primeBrokerageService.getVenueAccounts()]);
      setCollateralAssets([...primeBrokerageService.getCollateralAssets()]);
      setSubAccounts([...primeBrokerageService.getSubAccountDesks()]);
      setSweeps([...primeBrokerageService.getTransferSweeps()]);
      setNettings([...primeBrokerageService.getBilateralNettings()]);
    });
    return unsub;
  }, []);

  // Aggregate Metrics
  const aggregates = useMemo(() => {
    const totalEquity = venueAccounts.reduce((sum, v) => sum + v.totalEquityUsd, 0);
    const totalUsed = venueAccounts.reduce((sum, v) => sum + v.usedMarginUsd, 0);
    const totalAvail = venueAccounts.reduce((sum, v) => sum + v.availableMarginUsd, 0);
    const totalBorrowPower = collateralAssets.reduce((sum, c) => sum + c.borrowPowerUsd, 0);
    const consolidatedUtil = totalEquity > 0 ? (totalUsed / totalEquity) * 100 : 0;
    const masterCredit = primeBrokerageService.getTotalCreditLine();

    return {
      totalEquity,
      totalUsed,
      totalAvail,
      totalBorrowPower,
      consolidatedUtil,
      masterCredit,
    };
  }, [venueAccounts, collateralAssets]);

  const handleExecuteSweep = () => {
    const result = primeBrokerageService.executeAtomicMarginSweep(sourceVenue, targetVenue, sweepAmount);
    if (result) {
      setToastMessage(`Executed Atomic Sweep: $${(sweepAmount / 1000).toFixed(0)}k rebalanced to ${result.targetVenue}`);
      setTimeout(() => setToastMessage(null), 4000);
    } else {
      soundService.playRiskRejected();
      setToastMessage('Sweep failed: Insufficient available margin in source venue');
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 bg-surface-elevated border border-accent/60 shadow-xl rounded-lg text-xs font-mono text-accent">
          <i className="fa-solid fa-bolt"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Institutional Top Command Bar (Standalone only) */}
      {!embedded && (
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-surface-elevated border-b border-line-subtle">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-display font-semibold tracking-tight text-ink-primary">
              Prime Brokerage &amp; Collateral Pool
            </h1>
            <p className="text-[11px] text-ink-muted truncate mt-0.5">
              Tri-Party Custody · Atomic Capital Sweep · Bilateral Netting
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="font-sans text-[11px] text-ink-muted mr-1.5">Master Facility</span>
              <span className="text-ink-primary font-semibold">${(aggregates.masterCredit / 1000000).toFixed(1)}M</span>
            </div>

            <div>
              <span className="font-sans text-[11px] text-ink-muted mr-1.5">Collateral Equity</span>
              <span className="text-emerald-400 font-semibold">${(aggregates.totalEquity / 1000000).toFixed(2)}M</span>
            </div>

            <div>
              <span className="font-sans text-[11px] text-ink-muted mr-1.5">Borrow Power</span>
              <span className="text-sky-400 font-semibold">${(aggregates.totalBorrowPower / 1000000).toFixed(2)}M</span>
            </div>

            <div>
              <span className="font-sans text-[11px] text-ink-muted mr-1.5">Margin Utilized</span>
              <span className={`font-semibold ${aggregates.consolidatedUtil > 70 ? 'text-accent' : 'text-emerald-400'}`}>
                {aggregates.consolidatedUtil.toFixed(1)}%
              </span>
            </div>

            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
              PoR 100% Covered
            </span>

            <div className="flex items-center gap-2 pl-2 border-l border-line-subtle font-sans">
              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}

              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-muted hover:text-ink-primary text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Multi-Column Cockpit */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-y-auto lg:overflow-hidden font-mono tabular-nums">
        {/* COLUMN 1: VENUE MARGIN ACCOUNTS & ATOMIC SWEEP (4/12) */}
        <div className="lg:col-span-4 flex flex-col lg:border-r border-b lg:border-b-0 border-line-subtle bg-surface-primary lg:overflow-y-auto text-xs">
          <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
              <i className="fa-solid fa-building-columns text-accent"></i>
              <span>Venue Margin Accounts</span>
            </span>
            <span className="text-[11px] font-sans text-ink-muted">{venueAccounts.length} Venues Synced</span>
          </div>

          {/* Venue List */}
          <div className="p-3 space-y-2 border-b border-line-subtle">
            {venueAccounts.map((v) => (
              <div
                key={v.venueId}
                className="p-2.5 bg-surface-card border border-line-subtle hover:border-line rounded-lg transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-sans font-semibold text-ink-primary">{v.name}</span>
                    <span className="text-[10px] text-ink-muted">{v.latencyMs}ms</span>
                  </div>

                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      v.status === 'HEALTHY'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : v.status === 'WARNING'
                        ? 'bg-accent-soft text-accent'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}
                  >
                    {v.status} ({v.marginUtilizationPct}%)
                  </span>
                </div>

                {/* Margin Utilization Progress */}
                <div className="w-full h-1 bg-surface-primary rounded overflow-hidden mb-1.5">
                  <div
                    className={`h-full ${
                      v.marginUtilizationPct < 60
                        ? 'bg-emerald-400'
                        : v.marginUtilizationPct < 80
                        ? 'bg-accent'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${v.marginUtilizationPct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[10px] text-ink-muted">
                  <span>Used: ${(v.usedMarginUsd / 1000).toLocaleString()}k</span>
                  <span className="text-ink-primary">Avail: ${(v.availableMarginUsd / 1000).toLocaleString()}k</span>
                  <span>Cap: ${(v.creditLineAllocatedUsd / 1000000).toFixed(1)}M</span>
                </div>
              </div>
            ))}
          </div>

          {/* Atomic Capital Sweep Launcher */}
          <div className="p-3 bg-surface-elevated/40 border-b border-line-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-semibold text-sky-400 flex items-center gap-1.5">
                <i className="fa-solid fa-arrows-spin"></i>
                <span>Atomic Margin Sweep</span>
              </span>
              <span className="text-[10px] text-ink-muted">&lt; 1s Atomic Settlement</span>
            </div>

            <p className="text-[11px] font-sans text-ink-muted leading-relaxed">
              Instantly rebalance margin from low-utilization venues to high-utilization venues to prevent forced liquidation without moving on-chain collateral.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-sans text-ink-muted uppercase block mb-1">Source Venue</label>
                <select
                  value={sourceVenue}
                  onChange={(e) => setSourceVenue(e.target.value)}
                  className="w-full bg-surface-primary border border-line rounded text-ink-primary px-2 py-1.5 text-xs focus:outline-none focus:border-accent"
                >
                  {venueAccounts.map((v) => (
                    <option key={v.venueId} value={v.venueId}>
                      {v.name} (${(v.availableMarginUsd / 1000).toFixed(0)}k Avail)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-sans text-ink-muted uppercase block mb-1">Target Venue</label>
                <select
                  value={targetVenue}
                  onChange={(e) => setTargetVenue(e.target.value)}
                  className="w-full bg-surface-primary border border-line rounded text-ink-primary px-2 py-1.5 text-xs focus:outline-none focus:border-accent"
                >
                  {venueAccounts.map((v) => (
                    <option key={v.venueId} value={v.venueId}>
                      {v.name} ({v.marginUtilizationPct}% Util)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[10px] mb-1">
                <span className="font-sans text-ink-muted uppercase">Transfer Capital</span>
                <span className="text-ink-primary font-semibold">${(sweepAmount / 1000).toLocaleString()}k USD</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[100000, 250000, 500000, 1000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSweepAmount(amt)}
                    className={`py-1 text-[10px] rounded border transition ${
                      sweepAmount === amt
                        ? 'bg-accent-soft border-accent text-accent font-semibold'
                        : 'bg-surface-card border-line-subtle text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    ${amt >= 1000000 ? `${amt / 1000000}M` : `${amt / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExecuteSweep}
              className="w-full py-2 bg-accent hover:opacity-90 text-black font-sans font-semibold rounded-lg text-xs transition flex items-center justify-center gap-1.5"
            >
              <i className="fa-solid fa-bolt"></i>
              <span>Execute Atomic Rebalance</span>
            </button>
          </div>

          {/* Settled Sweeps History */}
          <div className="p-3 flex-1">
            <span className="text-[10px] font-sans font-semibold text-ink-muted uppercase tracking-wider block mb-1.5">
              Settled Transfer Sweeps
            </span>
            <div className="space-y-1">
              {sweeps.map((s) => (
                <div key={s.id} className="p-2 bg-surface-card border border-line-subtle rounded flex items-center justify-between text-[10px]">
                  <div>
                    <span className="text-ink-primary font-semibold mr-1.5">${(s.amountUsd / 1000).toFixed(0)}k</span>
                    <span className="text-ink-muted">{s.sourceVenue} &rarr; {s.targetVenue}</span>
                  </div>
                  <span className="text-emerald-400 font-semibold">SETTLED</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* COLUMN 2: COLLATERAL HAIRCUTS & BILATERAL NETTING (4/12) */}
        <div className="lg:col-span-4 flex flex-col lg:border-r border-b lg:border-b-0 border-line-subtle bg-surface-primary lg:overflow-y-auto text-xs">
          <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
              <i className="fa-solid fa-coins text-accent"></i>
              <span>Collateral Haircut Matrix</span>
            </span>
            <span className="text-[11px] font-sans text-accent">Tiered LTV</span>
          </div>

          {/* Collateral Asset Table */}
          <div className="p-3 border-b border-line-subtle">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase">
                  <th className="py-1.5">Asset</th>
                  <th className="py-1.5 text-right">Balance</th>
                  <th className="py-1.5 text-right">Gross Value</th>
                  <th className="py-1.5 text-right">Haircut</th>
                  <th className="py-1.5 text-right">Borrow Power</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {collateralAssets.map((c) => (
                  <tr key={c.asset} className="hover:bg-surface-subtle/50">
                    <td className="py-2 font-semibold text-ink-primary">{c.asset}</td>
                    <td className="py-2 text-right text-ink-muted">
                      {c.balance >= 1000 ? `${(c.balance / 1000).toFixed(1)}k` : c.balance.toFixed(2)}
                    </td>
                    <td className="py-2 text-right text-ink-secondary font-semibold">
                      ${(c.grossValueUsd / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}k
                    </td>
                    <td className="py-2 text-right text-accent font-semibold">
                      {c.haircutPct}%
                    </td>
                    <td className="py-2 text-right text-emerald-400 font-semibold">
                      ${(c.borrowPowerUsd / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}k
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bilateral Netting & Compression Desk */}
          <div className="p-3 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
                  <i className="fa-solid fa-compress text-emerald-400"></i>
                  <span>Bilateral OTC Netting Compression</span>
                </span>
                <span className="text-[11px] text-emerald-400 font-semibold">74% Reduced</span>
              </div>

              <p className="text-[11px] font-sans text-ink-muted mb-3 leading-relaxed">
                Multilateral trade compression nets off offsetting derivative and spot positions across market makers, slashing gross capital settlement obligations by over 70%.
              </p>

              <div className="space-y-2">
                {nettings.map((n) => (
                  <div key={n.id} className="p-2.5 bg-surface-card border border-line-subtle rounded-lg space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-sans font-semibold text-ink-primary text-xs">{n.counterparty}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                        {n.status}
                      </span>
                    </div>

                    <div className="flex justify-between text-[10px] text-ink-muted">
                      <span>Gross: ${(n.grossVolumeUsd / 1000000).toFixed(1)}M</span>
                      <span className="text-emerald-400 font-semibold">Net: ${(n.netSettlementUsd / 1000000).toFixed(1)}M</span>
                      <span className="text-sky-400 font-semibold">-{n.compressionRatioPct}% Saved</span>
                    </div>

                    <div className="w-full h-1 bg-surface-primary rounded overflow-hidden">
                      <div className="h-full bg-emerald-400" style={{ width: `${n.compressionRatioPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 p-2.5 bg-surface-elevated/50 border border-line-subtle rounded-lg text-[11px] font-sans text-ink-muted space-y-1">
              <span className="font-semibold text-ink-primary block mb-0.5 flex items-center gap-1.5">
                <i className="fa-solid fa-vault text-accent"></i>
                <span>Tri-Party Custodial Verification</span>
              </span>
              <p>· Off-exchange settlement powered by Copper ClearLoop &amp; Fireblocks Off-Exchange.</p>
              <p>· Zero counterparty exchange credit risk; assets remain in segregated institutional multi-sig custody.</p>
            </div>
          </div>
        </div>

        {/* COLUMN 3: SUB-ACCOUNT DESKS & RISK GOVERNANCE (4/12) */}
        <div className="lg:col-span-4 flex flex-col bg-surface-primary lg:overflow-y-auto text-xs">
          <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
              <i className="fa-solid fa-sitemap text-emerald-400"></i>
              <span>Sub-Account Desk Hierarchy</span>
            </span>
            <span className="text-[11px] font-sans text-ink-muted">Desk Segregation</span>
          </div>

          <div className="p-3 space-y-3">
            {subAccounts.map((desk) => {
              const utilPct = (desk.currentExposureUsd / desk.allocatedCreditUsd) * 100;
              const varPct = (desk.currentVar1dUsd / desk.varCap1dUsd) * 100;

              return (
                <div
                  key={desk.id}
                  className="p-3 bg-surface-card border border-line-subtle hover:border-line rounded-lg transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-sans font-semibold text-ink-primary text-xs block">{desk.name}</span>
                      <span className="text-[10px] font-sans text-ink-muted">{desk.strategy}</span>
                    </div>

                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                      {desk.status}
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="font-sans text-ink-muted">Credit Exposure</span>
                      <span className="text-ink-primary font-semibold">
                        ${(desk.currentExposureUsd / 1000000).toFixed(2)}M / ${(desk.allocatedCreditUsd / 1000000).toFixed(1)}M ({utilPct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-1 bg-surface-primary rounded overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${utilPct}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="font-sans text-ink-muted">1-Day VaR Utilization</span>
                      <span className="text-accent font-semibold">
                        ${(desk.currentVar1dUsd / 1000).toFixed(0)}k / ${(desk.varCap1dUsd / 1000).toFixed(0)}k ({varPct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-1 bg-surface-primary rounded overflow-hidden">
                      <div className="h-full bg-accent" style={{ width: `${varPct}%` }} />
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[10px] pt-1.5 border-t border-line-subtle">
                    <span className="font-sans text-ink-muted">Margin Health</span>
                    <span className="text-emerald-400 font-semibold">{desk.marginHealthPct}% SAFE</span>
                  </div>
                </div>
              );
            })}

            <div className="p-2.5 bg-surface-elevated/50 border border-line-subtle rounded-lg text-[11px] font-sans text-ink-muted space-y-1">
              <span className="font-semibold text-ink-primary block mb-0.5 flex items-center gap-1.5">
                <i className="fa-solid fa-lock text-rose-400"></i>
                <span>Desk Risk Governance Limits</span>
              </span>
              <p>· Hard circuit breaker freezes sub-account if 1D 99% VaR breaches 95% of allocated cap.</p>
              <p>· Cross-collateral netting applies portfolio haircuts before margin shortfall alerts are broadcasted.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
