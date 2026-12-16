import React, { useState, useEffect, useMemo } from 'react';
import { basisArbitrageService } from '@/services/quant/basisArbitrageService';
import { soundService } from '@/services/system/soundService';
import {
  BasisOpportunity,
  FundingCarryOpportunity,
  TermStructureCurvePoint,
} from '@/types';

interface BasisArbitrageStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const BasisArbitrageStudio: React.FC<BasisArbitrageStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState(() => basisArbitrageService.getState());
  const [activeTab, setActiveTab] = useState<'CALENDAR' | 'PERP_CARRY'>('CALENDAR');
  const [selectedAssetFilter, setSelectedAssetFilter] = useState<string>('ALL');
  const [termStructureAsset, setTermStructureAsset] = useState<string>('BTC');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = basisArbitrageService.subscribe(() => {
      setState({ ...basisArbitrageService.getState() });
    });
    return unsub;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredCalendarOpportunities = useMemo(() => {
    if (selectedAssetFilter === 'ALL') return state.opportunities;
    return state.opportunities.filter((o) => o.asset === selectedAssetFilter);
  }, [state.opportunities, selectedAssetFilter]);

  const filteredCarryOpportunities = useMemo(() => {
    if (selectedAssetFilter === 'ALL') return state.carryOpportunities;
    return state.carryOpportunities.filter((c) => c.asset === selectedAssetFilter);
  }, [state.carryOpportunities, selectedAssetFilter]);

  const handleDeployCalendar = (opp: BasisOpportunity) => {
    soundService.playClick();
    const basket = basisArbitrageService.deployBasisOpportunity(opp.id, 100000);
    if (basket) {
      showToast(`Deployed $100K ${opp.asset} Cash & Carry Basis Basket`);
    }
  };

  const handleDeployCarry = (carry: FundingCarryOpportunity) => {
    soundService.playClick();
    const basket = basisArbitrageService.deployCarryOpportunity(carry.id, 100000);
    if (basket) {
      showToast(`Deployed $100K ${carry.asset} Delta-Neutral Perp Carry Basket`);
    }
  };

  const handleRebalance = (id: string) => {
    basisArbitrageService.rebalanceBasketDelta(id);
    showToast('Rebalanced basket net delta to 0.000');
  };

  const handleClose = (id: string) => {
    basisArbitrageService.closeBasket(id);
    showToast('Unwound and settled hedged basis basket');
  };

  const currentTermCurve: TermStructureCurvePoint[] = useMemo(() => {
    return state.termStructure[termStructureAsset] || [];
  }, [state.termStructure, termStructureAsset]);

  const formatCountdown = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-hidden font-sans text-xs">
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 bg-surface-elevated border border-emerald-500/50 text-ink-primary px-4 py-2.5 rounded-lg text-xs font-mono flex items-center gap-2 shadow-2xl animate-fadeIn">
          <i className="fa-solid fa-check text-emerald-400"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Standalone Header */}
      {!embedded && (
        <header className="px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h1 className="font-display text-sm font-semibold text-ink-primary">
              Quantitative Basis Arbitrage & Funding Carry
            </h1>
            <p className="text-[11px] text-ink-muted">
              Spot-Futures Cash & Carry · Synthetic Funding Rates · Contango Roll Harvester
            </p>
          </div>

          <div className="flex items-center gap-5 font-mono tabular-nums text-xs">
            <div>
              <span className="font-sans text-ink-muted mr-1.5">Allocated</span>
              <span className="font-semibold text-ink-primary">${state.totalNotionalAllocatedUsd.toLocaleString()}</span>
            </div>
            <div>
              <span className="font-sans text-ink-muted mr-1.5">Accrued Yield</span>
              <span className="font-semibold text-emerald-400">
                +${state.totalAccumulatedFundingYieldUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="font-sans text-ink-muted mr-1.5">Blended 30D</span>
              <span className="font-semibold text-accent">{state.blendedAnnualizedYieldPct}% APR</span>
            </div>
            <div>
              <span className="font-sans text-ink-muted mr-1.5">Net Δ</span>
              <span className="font-semibold text-emerald-400">
                {state.aggregateNetDelta > 0 ? '+' : ''}{state.aggregateNetDelta}
              </span>
            </div>
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary font-sans text-xs transition-colors"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary font-sans text-xs transition-colors"
              >
                Back
              </button>
            )}
          </div>
        </header>
      )}

      {/* 3-Column Carry Workstation */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* Column 1: Scanner (5/12) */}
        <section className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-hidden">
          <div className="p-3 bg-surface-elevated/50 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setActiveTab('CALENDAR');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'CALENDAR'
                    ? 'bg-surface-card text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Spot-Futures Basis ({state.opportunities.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setActiveTab('PERP_CARRY');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'PERP_CARRY'
                    ? 'bg-surface-card text-emerald-400 font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                Perp Funding Carry ({state.carryOpportunities.length})
              </button>
            </div>

            <div className="flex items-center gap-1 font-mono">
              {['ALL', 'BTC', 'ETH', 'SOL'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setSelectedAssetFilter(sym)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    selectedAssetFilter === sym
                      ? 'bg-accent-soft text-accent border border-accent/40'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line-subtle">
            {activeTab === 'CALENDAR'
              ? filteredCalendarOpportunities.map((opp) => (
                  <div key={opp.id} className="p-3.5 hover:bg-surface-elevated/40 transition-colors space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-semibold text-ink-primary">{opp.asset}</span>
                        <span className="text-ink-secondary font-sans">
                          {opp.spotVenue.split(' ')[0]} → {opp.futuresVenue.split(' ')[0]}
                        </span>
                        <span className="text-[11px] text-accent">
                          · {opp.futuresExpiry} ({opp.dte}d)
                        </span>
                      </div>
                      <span className="text-emerald-400 font-mono tabular-nums font-semibold text-sm">
                        {opp.netAprPct}% APR
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[11px] font-mono tabular-nums bg-surface-card p-2.5 rounded-lg border border-line-subtle">
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">Spot / Fut</span>
                        <span className="text-ink-primary">
                          ${opp.spotPrice.toLocaleString()} / ${opp.futuresPrice.toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">Basis Spread</span>
                        <span className="text-accent">+${opp.basisUsd.toLocaleString()} (+{opp.basisPct}%)</span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">Borrow Cost</span>
                        <span className="text-rose-400">-{opp.estBorrowCostPct}% APR</span>
                      </div>
                      <div className="text-right">
                        <span className="text-ink-muted font-sans block text-[10px]">Capacity</span>
                        <span className="text-ink-secondary">${(opp.depthCapacityUsd / 1e6).toFixed(1)}M</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-emerald-400">Delta Neutral (β = 1.0) · Contango Convergence</span>
                      <button
                        type="button"
                        onClick={() => handleDeployCalendar(opp)}
                        className="px-3 py-1.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-xs transition-all"
                      >
                        Deploy $100K
                      </button>
                    </div>
                  </div>
                ))
              : filteredCarryOpportunities.map((carry) => (
                  <div key={carry.id} className="p-3.5 hover:bg-surface-elevated/40 transition-colors space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-semibold text-ink-primary">{carry.asset}</span>
                        <span className="text-ink-secondary font-sans">
                          {carry.spotVenue.split(' ')[0]} → {carry.perpVenue.split(' ')[0]}
                        </span>
                        <span className="text-[11px] text-sky-400 tabular-nums">
                          · Epoch {formatCountdown(carry.countdownSeconds)}
                        </span>
                      </div>
                      <span className="text-emerald-400 font-mono tabular-nums font-semibold text-sm">
                        {carry.netCarryAprPct}% APR
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[11px] font-mono tabular-nums bg-surface-card p-2.5 rounded-lg border border-line-subtle">
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">Spot / Perp</span>
                        <span className="text-ink-primary">
                          ${carry.spotPrice.toLocaleString()} / ${carry.perpPrice.toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">8h / Pred</span>
                        <span className="text-emerald-400">
                          +{carry.current8hFundingRatePct}% / +{carry.predicted8hFundingRatePct}%
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-sans block text-[10px]">7D Avg</span>
                        <span className="text-accent">{carry.historical7dAvgAprPct}%</span>
                      </div>
                      <div className="text-right">
                        <span className="text-ink-muted font-sans block text-[10px]">Open Int</span>
                        <span className="text-ink-secondary">${(carry.oiUsd / 1e6).toFixed(0)}M</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-emerald-400">Long Spot + Short Perp · Unlevered Basis</span>
                      <button
                        type="button"
                        onClick={() => handleDeployCarry(carry)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors"
                      >
                        Deploy $100K
                      </button>
                    </div>
                  </div>
                ))}
          </div>
        </section>

        {/* Column 2: Contango Term Curve (4/12) */}
        <section className="lg:col-span-4 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-elevated/30 overflow-y-auto">
          <div className="px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="font-display font-semibold text-xs text-ink-primary">Futures Term Structure</span>
            <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line font-mono">
              {['BTC', 'ETH', 'SOL'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setTermStructureAsset(sym)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    termStructureAsset === sym
                      ? 'bg-accent text-black'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="p-3 bg-surface-card border border-line rounded-xl space-y-2">
              <div className="flex justify-between items-center text-[11px] font-mono">
                <span className="text-ink-secondary font-semibold">{termStructureAsset} Forward Contango</span>
                <span className="text-emerald-400 font-semibold">+12.8% Slope</span>
              </div>

              <div className="h-32 w-full relative pt-2">
                <svg className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="basisCurveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="var(--accent-color, #fcd535)" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="var(--accent-color, #fcd535)" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  <line x1="0" y1="80%" x2="100%" y2="80%" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3 3" />
                  <text x="4" y="76%" fill="var(--text-muted, #949eae)" fontSize="9" fontFamily="JetBrains Mono, monospace">Spot</text>

                  <path d="M 10 90 Q 70 70, 140 50 T 260 25 T 380 12" fill="none" stroke="var(--accent-color, #fcd535)" strokeWidth="2.2" />
                  <path d="M 10 90 Q 70 70, 140 50 T 260 25 T 380 12 L 380 110 L 10 110 Z" fill="url(#basisCurveFill)" />

                  {currentTermCurve.map((pt, idx) => {
                    const cx = 20 + idx * 75;
                    const cy = 90 - idx * 18;
                    return (
                      <g key={pt.expiry}>
                        <circle cx={cx} cy={cy} r="3.5" fill="var(--bg-card, #161b22)" stroke="var(--accent-color, #fcd535)" strokeWidth="2" />
                        <text x={cx} y={cy - 8} textAnchor="middle" fill="var(--text-secondary, #c2cad6)" fontSize="9" fontFamily="JetBrains Mono, monospace">
                          {pt.expiry} ({pt.basisApr}%)
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex justify-between text-[10px] font-mono text-ink-muted pt-1 border-t border-line-subtle">
                <span>Spot</span>
                <span>7D</span>
                <span>30D</span>
                <span>90D</span>
                <span>180D+</span>
              </div>
            </div>

            <div className="border border-line rounded-xl bg-surface-card overflow-hidden">
              <table className="w-full text-[11px] font-mono tabular-nums text-left">
                <thead className="bg-surface-elevated/50 text-ink-muted border-b border-line-subtle">
                  <tr>
                    <th className="p-2.5 font-medium">Tenor</th>
                    <th className="p-2.5 font-medium">Futures</th>
                    <th className="p-2.5 font-medium">Basis</th>
                    <th className="p-2.5 font-medium text-right">APR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {currentTermCurve.map((pt) => (
                    <tr key={pt.expiry} className="hover:bg-surface-subtle/50">
                      <td className="p-2.5 font-semibold text-ink-primary">{pt.expiry} ({pt.dte}d)</td>
                      <td className="p-2.5 text-ink-secondary">${pt.futuresPrice.toLocaleString()}</td>
                      <td className="p-2.5 text-accent">+${(pt.futuresPrice - pt.spotPrice).toFixed(1)}</td>
                      <td className="p-2.5 text-right font-semibold text-emerald-400">{pt.basisApr}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-surface-card border border-line-subtle rounded-lg space-y-1 text-[11px] text-ink-muted leading-relaxed">
              <div className="font-semibold text-ink-secondary">Cash & Carry Convergence</div>
              <p className="font-mono text-[10px] text-ink-secondary">Basis APR = ((F - S) / S) × (365 / DTE)</p>
              <p>Pairing 1.0 long spot against 1.0 short delivery futures isolates term contango until convergence.</p>
            </div>
          </div>
        </section>

        {/* Column 3: Active Hedged Basis Baskets (3/12) */}
        <section className="lg:col-span-3 flex flex-col bg-surface-primary overflow-hidden">
          <div className="px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="font-display font-semibold text-xs text-ink-primary">
              Active Basis Baskets ({state.activeBaskets.filter((b) => b.status === 'ACTIVE').length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {state.activeBaskets.map((basket) => {
              const isActive = basket.status === 'ACTIVE';
              return (
                <div
                  key={basket.id}
                  className={`p-3 rounded-xl border transition-opacity space-y-2.5 ${
                    isActive
                      ? 'bg-surface-card border-line'
                      : 'bg-surface-card/40 border-line-subtle opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink-primary text-xs">{basket.name}</span>
                    <span className={`text-[11px] font-mono ${isActive ? 'text-emerald-400' : 'text-ink-muted'}`}>
                      {basket.status}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] font-mono tabular-nums bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                    <div className="flex justify-between">
                      <span className="text-ink-muted font-sans">Notional</span>
                      <span className="text-ink-primary font-semibold">${basket.notionalUsd.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted font-sans">Long Leg</span>
                      <span className="text-ink-secondary">{basket.longLeg.venue} ({basket.longLeg.size} {basket.asset})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted font-sans">Short Leg</span>
                      <span className="text-ink-secondary">{basket.shortLeg.venue} ({basket.shortLeg.size} {basket.asset})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted font-sans">Net Delta</span>
                      <span className={`font-semibold ${Math.abs(basket.netDelta) < 0.005 ? 'text-emerald-400' : 'text-accent'}`}>
                        {basket.netDelta > 0 ? '+' : ''}{basket.netDelta} {basket.asset}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted font-sans">Locked APR</span>
                      <span className="text-accent font-semibold">{basket.currentBasisApr}%</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-line-subtle">
                      <span className="text-ink-muted font-sans">Accrued Yield</span>
                      <span className="text-emerald-400 font-semibold">
                        +${basket.accumulatedYieldUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {isActive && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRebalance(basket.id)}
                        className="flex-1 py-1.5 rounded-lg bg-surface-primary hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-[11px] font-medium transition-colors"
                      >
                        Zero Delta
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClose(basket.id)}
                        className="flex-1 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-[11px] font-medium transition-colors"
                      >
                        Unwind
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
