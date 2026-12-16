import React, { useState, useEffect, useMemo } from 'react';
import { cdsXvaService } from '../../services/quant/cdsXvaService';
import { soundService } from '../../services/system/soundService';
import { CdsXvaState } from '../../types';

interface CdsXvaStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const CdsXvaStudio: React.FC<CdsXvaStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<CdsXvaState>(cdsXvaService.getState());
  const [activeTab, setActiveTab] = useState<
    'COUNTERPARTIES' | 'XVA' | 'PFE_PROFILE' | 'CDS_BLOTTER'
  >('COUNTERPARTIES');

  const [ticketCounterpartyId, setTicketCounterpartyId] = useState<string>('binance_prime');
  const [ticketNotionalUsd, setTicketNotionalUsd] = useState<number>(10000000);
  const [ticketSide, setTicketSide] = useState<'BUY_PROTECTION' | 'SELL_PROTECTION'>('BUY_PROTECTION');
  const [ticketCouponBps, setTicketCouponBps] = useState<100 | 500>(100);
  const [ticketTenorYears, setTicketTenorYears] = useState<number>(2);

  useEffect(() => {
    const unsubscribe = cdsXvaService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const ticketCp = useMemo(() => {
    return state.counterparties.find((c) => c.id === ticketCounterpartyId) || state.counterparties[0];
  }, [state.counterparties, ticketCounterpartyId]);

  const estimatedUpfrontFee = useMemo(() => {
    return cdsXvaService.computeUpfrontFee(
      ticketNotionalUsd,
      ticketCp.cdsSpreadBps,
      ticketCouponBps,
      ticketCp.hazardRatePct / 100,
      ticketTenorYears
    );
  }, [ticketNotionalUsd, ticketCp, ticketCouponBps, ticketTenorYears]);

  const handleExecuteDeal = () => {
    cdsXvaService.createCdsContract(
      ticketCounterpartyId,
      ticketNotionalUsd,
      ticketSide,
      ticketCouponBps,
      ticketTenorYears
    );
    setActiveTab('CDS_BLOTTER');
  };

  const exposurePoints = state.exposureProfile;
  const maxExposure = Math.max(...exposurePoints.map((p) => p.potentialFutureExposure99Usd)) * 1.15 || 50000000;
  const minExposure = 0;
  const expRange = maxExposure - minExposure;

  const minT = 0;
  const maxT = 5.2;
  const tRange = maxT - minT;

  const getSvgX = (t: number) => 60 + ((t - minT) / tRange) * 680;
  const getSvgY = (val: number) => 260 - ((val - minExposure) / expRange) * 210;

  const eePath = exposurePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.timeYears).toFixed(1)} ${getSvgY(p.expectedExposureUsd).toFixed(1)}`)
    .join(' ');
  const pfe95Path = exposurePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.timeYears).toFixed(1)} ${getSvgY(p.potentialFutureExposure95Usd).toFixed(1)}`)
    .join(' ');
  const pfe99Path = exposurePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.timeYears).toFixed(1)} ${getSvgY(p.potentialFutureExposure99Usd).toFixed(1)}`)
    .join(' ');

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Standalone Header */}
      {!embedded && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0 flex-wrap gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="font-display font-semibold tracking-tight text-ink-primary text-sm sm:text-base">
                Credit Default Swaps (CDS) & XVA Valuation Studio
              </span>
              <span className="text-[11px] font-mono text-accent">ISDA SIMM & PFE</span>
            </div>
            <p className="text-[11px] text-ink-muted">
              Counterparty Credit Ratings, Hazard Rates, CVA / DVA / FVA Pricing & Potential Future Exposure
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line whitespace-nowrap shrink-0"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary border border-line whitespace-nowrap shrink-0"
              >
                Markets
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTab('CDS_BLOTTER');
                soundService.playClick();
              }}
              className="px-3 py-1.5 text-xs rounded-lg font-semibold bg-accent hover:opacity-90 text-black whitespace-nowrap shrink-0"
            >
              + New CDS Trade
            </button>
          </div>
        </div>
      )}

      {/* Standalone HUD Banner */}
      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 p-3 bg-surface-elevated/50 border-b border-line-subtle shrink-0 font-mono tabular-nums">
          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">Total Credit Exposure</div>
            <div className="text-base font-semibold text-ink-primary">
              ${(state.xvaSummary.portfolioNotionalUsd / 1e6).toFixed(1)}M
            </div>
            <div className="text-[10px] font-sans text-ink-muted">{state.counterparties.length} dealers</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">Net Bilateral XVA</div>
            <div className="text-base font-semibold text-rose-400">
              ${state.xvaSummary.netBilateralXvaUsd.toLocaleString()}
            </div>
            <div className="text-[10px] font-sans text-ink-muted">CVA + DVA + FVA + MVA</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">CVA Default Drag</div>
            <div className="text-base font-semibold text-rose-400">
              ${state.xvaSummary.cvaUsd.toLocaleString()}
            </div>
            <div className="text-[10px] font-sans text-ink-muted">Counterparty loss</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">DVA Credit Benefit</div>
            <div className="text-base font-semibold text-emerald-400">
              +${state.xvaSummary.dvaUsd.toLocaleString()}
            </div>
            <div className="text-[10px] font-sans text-ink-muted">Own default buffer</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">Protection Bought</div>
            <div className="text-base font-semibold text-sky-400">
              ${(state.totalProtectionBoughtUsd / 1e6).toFixed(1)}M
            </div>
            <div className="text-[10px] text-emerald-400">{state.netCreditRiskCoveragePct}% Hedged</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line-subtle">
            <div className="text-[10px] font-sans text-ink-muted uppercase">Peak 99% PFE</div>
            <div className="text-base font-semibold text-accent">
              ${(Math.max(...exposurePoints.map((p) => p.potentialFutureExposure99Usd)) / 1e6).toFixed(1)}M
            </div>
            <div className="text-[10px] font-sans text-ink-muted">Max diffusion 1.5Y</div>
          </div>
        </div>
      )}

      {/* Tabs Navigation Bar */}
      <div className="flex items-center justify-between gap-4 px-4 border-b border-line-subtle bg-surface-elevated/60 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-5">
          {[
            { id: 'COUNTERPARTIES', label: 'Counterparty Credit Matrix' },
            { id: 'XVA', label: 'XVA Valuation Waterfall' },
            { id: 'PFE_PROFILE', label: 'Potential Future Exposure (PFE)' },
            { id: 'CDS_BLOTTER', label: `CDS Blotter (${state.activeCdsContracts.length})` },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as typeof activeTab);
                  soundService.playClick();
                }}
                className={`py-2.5 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 ${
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
              Net XVA: <strong className="text-rose-400">${state.xvaSummary.netBilateralXvaUsd.toLocaleString()}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('CDS_BLOTTER');
                soundService.playClick();
              }}
              className="px-2.5 py-1 text-[11px] rounded font-semibold bg-accent hover:opacity-90 text-black whitespace-nowrap shrink-0"
            >
              + New CDS Trade
            </button>
          </div>
        )}
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 p-4 overflow-y-auto custom-scrollbar">
        {activeTab === 'COUNTERPARTIES' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                Primary Dealer & Exchange Counterparty Credit Matrix
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Live CDS 5Y spreads, Poisson hazard rate default intensity, credit utilization, and ISDA collateral netting.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-line-subtle bg-surface-card">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-line-subtle text-ink-muted font-sans text-[10px] uppercase bg-surface-elevated">
                    <th className="py-2.5 px-3">Counterparty / Dealer</th>
                    <th className="py-2.5 px-3">Rating</th>
                    <th className="py-2.5 px-3 text-right">CDS 5Y</th>
                    <th className="py-2.5 px-3 text-right">Hazard Rate</th>
                    <th className="py-2.5 px-3 text-right">1Y PD</th>
                    <th className="py-2.5 px-3 text-right">Exposure</th>
                    <th className="py-2.5 px-3 text-right">Collateral</th>
                    <th className="py-2.5 px-3 text-right">Net Unhedged</th>
                    <th className="py-2.5 px-3">Netting</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.counterparties.map((cp) => {
                    const netUnhedged = Math.max(0, cp.totalExposureUsd - cp.collateralHeldUsd);
                    const isSelected = cp.id === state.selectedCounterpartyId;

                    return (
                      <tr
                        key={cp.id}
                        className={`hover:bg-surface-subtle/50 transition-colors ${
                          isSelected ? 'bg-accent-soft/40' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 font-sans">
                          <div className="font-semibold text-ink-primary">{cp.name}</div>
                          <div className="text-[10px] text-ink-muted font-mono">{cp.ticker}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              cp.creditRating.startsWith('A')
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : cp.creditRating.startsWith('B')
                                ? 'bg-accent-soft text-accent border border-accent/30'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {cp.creditRating}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-rose-400">{cp.cdsSpreadBps} bps</td>
                        <td className="py-2.5 px-3 text-right text-accent">{cp.hazardRatePct.toFixed(2)}%</td>
                        <td className="py-2.5 px-3 text-right text-ink-secondary">
                          {cp.oneYearDefaultProbPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-primary font-semibold">
                          ${(cp.totalExposureUsd / 1e6).toFixed(2)}M
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400">
                          ${(cp.collateralHeldUsd / 1e6).toFixed(2)}M
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-300 font-semibold">
                          ${(netUnhedged / 1e6).toFixed(2)}M
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => cdsXvaService.toggleNetting(cp.id)}
                            className={`px-2 py-0.5 rounded text-[10px] border transition-colors whitespace-nowrap shrink-0 ${
                              cp.isNettingActive
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-surface-elevated text-ink-muted border-line-subtle'
                            }`}
                          >
                            {cp.isNettingActive ? 'ISDA CSA' : 'No Netting'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => cdsXvaService.stressTestCreditShock(cp.id, 50)}
                            className="px-2 py-1 rounded text-[10px] bg-surface-elevated hover:bg-surface-subtle text-accent border border-line-subtle whitespace-nowrap shrink-0"
                            title="Stress Shock +50 bps Spread"
                          >
                            +50bp
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTicketCounterpartyId(cp.id);
                              setTicketSide('BUY_PROTECTION');
                              setActiveTab('CDS_BLOTTER');
                              soundService.playClick();
                            }}
                            className="px-2.5 py-1 rounded text-xs font-sans font-semibold bg-rose-600 hover:bg-rose-500 text-white whitespace-nowrap shrink-0"
                          >
                            Buy CDS
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'XVA' && (
          <div className="p-4 rounded-xl bg-surface-card border border-line-subtle space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Total Bilateral XVA Valuation Breakdown
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Regulatory and fair-value balance sheet adjustments under Basel III / ISDA SIMM conventions.
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-ink-muted">Net Fair Value Adjustment</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-rose-400">
                  ${state.xvaSummary.netBilateralXvaUsd.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 font-mono tabular-nums">
              <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-2">
                <div className="text-xs text-rose-400 font-semibold">1. CVA</div>
                <div className="text-base font-semibold text-rose-400">
                  ${state.xvaSummary.cvaUsd.toLocaleString()}
                </div>
                <p className="font-sans text-[11px] text-ink-muted">
                  Credit Valuation Adjustment for expected counterparty default loss across OTC legs.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-2">
                <div className="text-xs text-emerald-400 font-semibold">2. DVA</div>
                <div className="text-base font-semibold text-emerald-400">
                  +${state.xvaSummary.dvaUsd.toLocaleString()}
                </div>
                <p className="font-sans text-[11px] text-ink-muted">
                  Debit Valuation Adjustment reflecting own credit spread on liabilities.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-2">
                <div className="text-xs text-accent font-semibold">3. FVA</div>
                <div className="text-base font-semibold text-accent">
                  ${state.xvaSummary.fvaUsd.toLocaleString()}
                </div>
                <p className="font-sans text-[11px] text-ink-muted">
                  Funding Valuation Adjustment for uncollateralized derivative hedges above OIS.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-2">
                <div className="text-xs text-sky-400 font-semibold">4. MVA</div>
                <div className="text-base font-semibold text-sky-400">
                  ${state.xvaSummary.mvaUsd.toLocaleString()}
                </div>
                <p className="font-sans text-[11px] text-ink-muted">
                  Margin Valuation Adjustment for posting Initial Margin (SIMM) over transaction life.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-elevated border border-line-subtle space-y-2">
                <div className="text-xs text-ink-secondary font-semibold">5. KVA</div>
                <div className="text-base font-semibold text-ink-primary">
                  ${state.xvaSummary.kvaUsd.toLocaleString()}
                </div>
                <p className="font-sans text-[11px] text-ink-muted">
                  Capital Valuation Adjustment for regulatory capital buffers against CVA risk.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-surface-elevated border border-line-subtle text-xs font-mono text-center text-ink-secondary">
              Fair Derivative Valuation = Risk-Free MTM - CVA + DVA - FVA - MVA - KVA
            </div>
          </div>
        )}

        {activeTab === 'PFE_PROFILE' && (
          <div className="p-4 rounded-xl bg-surface-card border border-line-subtle space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Potential Future Exposure (PFE) & Expected Exposure Profiles
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Monte Carlo multi-horizon diffusion curves: Expected Exposure (EE), 95% PFE, and 99% Peak PFE.
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="flex items-center gap-1.5 text-sky-300">
                  <span className="w-3 h-0.5 bg-cyan-400"></span> EE
                </span>
                <span className="flex items-center gap-1.5 text-accent">
                  <span className="w-3 h-0.5 bg-amber-400"></span> 95% PFE
                </span>
                <span className="flex items-center gap-1.5 text-rose-400 font-semibold">
                  <span className="w-3 h-1 bg-rose-500"></span> 99% Peak PFE
                </span>
              </div>
            </div>

            <div className="w-full bg-surface-elevated rounded-lg p-2 border border-line-subtle">
              <svg viewBox="0 0 800 300" className="w-full h-72">
                {[0.2, 0.4, 0.6, 0.8].map((pct, idx) => (
                  <line
                    key={idx}
                    x1="60"
                    y1={50 + pct * 210}
                    x2="740"
                    y2={50 + pct * 210}
                    stroke="#334155"
                    strokeDasharray="4 4"
                  />
                ))}

                {exposurePoints.map((pt, idx) => (
                  <g key={idx}>
                    <line
                      x1={getSvgX(pt.timeYears)}
                      y1="40"
                      x2={getSvgX(pt.timeYears)}
                      y2="260"
                      stroke="#334155"
                      strokeDasharray="2 2"
                    />
                    <text
                      x={getSvgX(pt.timeYears)}
                      y="275"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {pt.monthLabel}
                    </text>
                  </g>
                ))}

                <path d={eePath} fill="none" stroke="#22d3ee" strokeWidth="2" />
                <path d={pfe95Path} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 4" />
                <path d={pfe99Path} fill="none" stroke="#f43f5e" strokeWidth="2.5" />
              </svg>
            </div>

            <div className="overflow-x-auto pt-2 border-t border-line-subtle">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-line-subtle text-ink-muted font-sans text-[10px] uppercase">
                    <th className="py-2 px-3">Horizon</th>
                    <th className="py-2 px-3">Expected Exposure (EE)</th>
                    <th className="py-2 px-3">95% PFE Envelope</th>
                    <th className="py-2 px-3">99% Stress PFE</th>
                    <th className="py-2 px-3">Cumul. Default Prob</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {exposurePoints.map((p) => (
                    <tr key={p.monthLabel} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="py-2 px-3 font-semibold text-ink-primary">{p.monthLabel}</td>
                      <td className="py-2 px-3 text-sky-400">${(p.expectedExposureUsd / 1e6).toFixed(2)}M</td>
                      <td className="py-2 px-3 text-accent">${(p.potentialFutureExposure95Usd / 1e6).toFixed(2)}M</td>
                      <td className="py-2 px-3 text-rose-400 font-semibold">
                        ${(p.potentialFutureExposure99Usd / 1e6).toFixed(2)}M
                      </td>
                      <td className="py-2 px-3 text-ink-muted">{p.defaultProbabilityCumulativePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'CDS_BLOTTER' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Credit Default Swap (CDS) Contract Blotter
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Active single-name credit protection contracts with mark-to-market valuations.
                </p>
              </div>

              <div className="space-y-2.5">
                {state.activeCdsContracts.map((cds) => {
                  const isBuying = cds.side === 'BUY_PROTECTION';
                  return (
                    <div
                      key={cds.id}
                      className="p-4 rounded-xl bg-surface-card border border-line-subtle hover:border-line transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line-subtle">
                        <div className="flex items-center gap-3">
                          <div
                            className={`px-2.5 py-1.5 rounded font-semibold text-xs font-mono border ${
                              isBuying
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            }`}
                          >
                            {isBuying ? 'BUY' : 'SELL'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-ink-primary text-sm">{cds.counterpartyName}</span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-elevated text-ink-secondary border border-line-subtle">
                                {cds.standardCouponBps} bps Coupon
                              </span>
                            </div>
                            <div className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                              Tenor: <span className="text-ink-primary">{cds.tenorYears}Y</span> · Matures:{' '}
                              <span>{cds.maturityDate}</span> · Spread:{' '}
                              <span className="text-rose-400">{cds.runningSpreadBps} bps</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => cdsXvaService.terminateCdsContract(cds.id)}
                          className="px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-500/15 border border-line-subtle hover:border-rose-500/40 rounded whitespace-nowrap shrink-0"
                        >
                          Terminate CDS
                        </button>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">Notional Protected</div>
                          <div className="text-sm font-semibold text-ink-primary mt-0.5">
                            ${(cds.notionalUsd / 1e6).toFixed(2)}M
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">Upfront Fee</div>
                          <div className="text-sm font-semibold text-ink-secondary mt-0.5">
                            ${cds.upfrontFeeUsd.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">MTM PnL</div>
                          <div
                            className={`text-sm font-semibold mt-0.5 ${
                              cds.markToMarketUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {cds.markToMarketUsd >= 0 ? '+' : ''}${cds.markToMarketUsd.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">Status</div>
                          <div className="text-sm font-semibold text-emerald-400 mt-0.5">ACTIVE</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line-subtle space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
                  <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                    CDS Deal Execution Ticket
                  </h3>
                  <span className="text-[10px] font-mono text-accent">ISDA STD</span>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Reference Entity</label>
                  <select
                    value={ticketCounterpartyId}
                    onChange={(e) => setTicketCounterpartyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono text-ink-primary focus:outline-none focus:border-accent"
                  >
                    {state.counterparties.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.cdsSpreadBps} bps)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Protection Direction</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTicketSide('BUY_PROTECTION')}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        ticketSide === 'BUY_PROTECTION'
                          ? 'bg-rose-500/15 border-rose-500/60 text-ink-primary'
                          : 'bg-surface-elevated border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <div className="text-xs font-semibold text-rose-400">Buy Protection</div>
                      <div className="text-[10px] text-ink-muted">Hedge Default</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTicketSide('SELL_PROTECTION')}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        ticketSide === 'SELL_PROTECTION'
                          ? 'bg-emerald-500/15 border-emerald-500/60 text-ink-primary'
                          : 'bg-surface-elevated border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <div className="text-xs font-semibold text-emerald-400">Sell Protection</div>
                      <div className="text-[10px] text-ink-muted">Earn Spread</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Notional Protected (USD)</label>
                  <input
                    type="number"
                    step="1000000"
                    value={ticketNotionalUsd}
                    onChange={(e) => setTicketNotionalUsd(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  />
                  <div className="flex items-center gap-1 mt-2">
                    {[5000000, 10000000, 20000000, 50000000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTicketNotionalUsd(amt)}
                        className={`flex-1 py-1 rounded text-[10px] font-mono border transition-colors ${
                          ticketNotionalUsd === amt
                            ? 'bg-accent-soft border-accent/50 text-accent'
                            : 'bg-surface-elevated border-line-subtle text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        ${amt / 1e6}M
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-ink-muted block mb-1">Standard Coupon</label>
                    <select
                      value={ticketCouponBps}
                      onChange={(e) => setTicketCouponBps(parseInt(e.target.value, 10) as 100 | 500)}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono text-ink-primary focus:outline-none focus:border-accent"
                    >
                      <option value="100">100 bps (IG)</option>
                      <option value="500">500 bps (HY)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs text-ink-muted block mb-1">Tenor</label>
                    <select
                      value={ticketTenorYears}
                      onChange={(e) => setTicketTenorYears(parseInt(e.target.value, 10))}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono text-ink-primary focus:outline-none focus:border-accent"
                    >
                      <option value="1">1 Year</option>
                      <option value="2">2 Years</option>
                      <option value="3">3 Years</option>
                      <option value="5">5 Years</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-elevated border border-line-subtle space-y-1 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="font-sans text-ink-muted">Running Spread</span>
                    <span className="text-rose-400 font-semibold">{ticketCp.cdsSpreadBps} bps</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-ink-muted">Hazard Rate</span>
                    <span className="text-ink-primary">{ticketCp.hazardRatePct}% / yr</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-ink-muted">Est. Upfront Settlement</span>
                    <span className="text-accent font-semibold">
                      ${Math.round(estimatedUpfrontFee).toLocaleString()}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExecuteDeal}
                  className="w-full py-2.5 rounded-lg font-semibold bg-accent hover:opacity-90 text-black transition-opacity text-xs uppercase tracking-wider whitespace-nowrap shrink-0"
                >
                  Execute CDS Contract
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
