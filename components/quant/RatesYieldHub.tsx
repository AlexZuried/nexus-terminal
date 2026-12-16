import React, { useState, useEffect } from 'react';
import { fixedIncomeIrsService } from '@/services/quant/fixedIncomeIrsService';
import { basisArbitrageService } from '@/services/quant/basisArbitrageService';
import { structuredProductsService } from '@/services/quant/structuredProductsService';
import { soundService } from '@/services/system/soundService';
import { FixedIncomeIrsStudio } from '@/components/quant/FixedIncomeIrsStudio';
import { BasisArbitrageStudio } from '@/components/quant/BasisArbitrageStudio';
import { StructuredProductsStudio } from '@/components/quant/StructuredProductsStudio';

export type RatesYieldTab = 'IRS' | 'BASIS_CARRY' | 'STRUCTURED';

export interface RatesYieldHubProps {
  initialTab?: RatesYieldTab;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  onOpenOptionsHub?: () => void;
}

export const RatesYieldHub: React.FC<RatesYieldHubProps> = ({
  initialTab = 'IRS',
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
  onOpenOptionsHub,
}) => {
  const [activeTab, setActiveTab] = useState<RatesYieldTab>(initialTab);
  const [irsState, setIrsState] = useState(() => fixedIncomeIrsService.getState());
  const [basisState, setBasisState] = useState(() => basisArbitrageService.getState());
  const [structState, setStructState] = useState(() => structuredProductsService.getState());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubIrs = fixedIncomeIrsService.subscribe((s) => setIrsState({ ...s }));
    const unsubBasis = basisArbitrageService.subscribe(() => setBasisState({ ...basisArbitrageService.getState() }));
    const unsubStruct = structuredProductsService.subscribe((s) => setStructState({ ...s }));
    return () => {
      unsubIrs();
      unsubBasis();
      unsubStruct();
    };
  }, []);

  const totalPortfolioUsd =
    irsState.totalNotionalSwappedUsd +
    basisState.totalNotionalAllocatedUsd +
    structState.totalNotionalLockedUsd;

  const totalYieldGeneratedUsd =
    irsState.totalAccruedYieldUsd +
    basisState.totalAccumulatedFundingYieldUsd +
    structState.totalYieldHarvestedUsd;

  const blendedYieldPct = (
    (irsState.blendedFixedApyPct + basisState.blendedAnnualizedYieldPct + structState.blendedPortfolioApr) /
    3
  ).toFixed(2);

  const hubTabs: { id: RatesYieldTab; label: string }[] = [
    { id: 'IRS', label: 'Fixed Income & IRS Curves' },
    { id: 'BASIS_CARRY', label: 'Basis & Funding Carry Arb' },
    { id: 'STRUCTURED', label: 'Structured Notes & Wheels' },
  ];

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Unified Studio Masthead */}
      <header className="shrink-0 bg-surface-elevated border-b border-line-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary">
            Institutional Rates & Yield Hub
          </h1>
          <p className="text-[11px] text-ink-muted">
            Nelson-Siegel Staking Curves · Spot-Futures Basis Carry · Principal Protected Notes
          </p>
        </div>

        {/* Inline Consolidated Portfolio Metrics */}
        <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
          <div>
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">Total Capital</span>
            <span className="font-semibold text-ink-primary">${(totalPortfolioUsd / 1e6).toFixed(2)}M</span>
          </div>

          <div className="hidden sm:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">Accrued Yield</span>
            <span className="font-semibold text-emerald-400">
              +${totalYieldGeneratedUsd.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>

          <div className="hidden md:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">Blended Yield</span>
            <span className="font-semibold text-accent">{blendedYieldPct}% APR</span>
          </div>

          <div className="hidden lg:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">Basis Δ</span>
            <span className="font-semibold text-emerald-400">
              {basisState.aggregateNetDelta > 0 ? '+' : ''}{basisState.aggregateNetDelta}
            </span>
          </div>

          <div className="hidden xl:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">IRS DV01</span>
            <span className="font-semibold text-sky-400">
              ${irsState.activeSwaps.reduce((acc, s) => acc + s.dv01Usd, 0).toFixed(0)}/bp
            </span>
          </div>

          <div className="flex items-center gap-2 pl-2 border-l border-line-subtle font-sans">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs transition-colors"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary text-xs transition-colors"
              >
                Markets
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Unified Primary Hub Tabs */}
      <nav
        aria-label="Institutional Rates and Yield sections"
        className="shrink-0 bg-surface-elevated/60 border-b border-line-subtle px-4 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center gap-5">
          {hubTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setActiveTab(tab.id);
                }}
                className={`py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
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

        {onOpenOptionsHub && (
          <button
            type="button"
            onClick={onOpenOptionsHub}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-accent transition-colors whitespace-nowrap"
          >
            <span>Options & Volatility Studio</span>
            <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </button>
        )}
      </nav>

      {/* Active Studio Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'IRS' && (
          <FixedIncomeIrsStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal}
          />
        )}
        {activeTab === 'BASIS_CARRY' && (
          <BasisArbitrageStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal}
          />
        )}
        {activeTab === 'STRUCTURED' && (
          <StructuredProductsStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal}
          />
        )}
      </div>
    </div>
  );
};
