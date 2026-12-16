import React, { useState, useEffect, useMemo } from 'react';
import { StudioHeader, MetricStrip } from '@/components/common/StudioPrimitives';
import { StatArbStudio } from '@/components/quant/StatArbStudio';
import { MarketMakingStudio } from '@/components/quant/MarketMakingStudio';
import { MevArbitrageStudio } from '@/components/quant/MevArbitrageStudio';
import { CorrelationPcaStudio } from '@/components/quant/CorrelationPcaStudio';
import { ClmmStudio } from '@/components/quant/ClmmStudio';
import { AlgoStrategyEngine } from '@/components/quant/AlgoStrategyEngine';
import { TradeAnalyticsStudio } from '@/components/quant/TradeAnalyticsStudio';
import { MacroDatastreamStudio } from '@/components/quant/MacroDatastreamStudio';
import { statArbService } from '@/services/quant/statArbService';
import { marketMakingService } from '@/services/quant/marketMakingService';
import { mevArbitrageService } from '@/services/quant/mevArbitrageService';
import { correlationPcaService } from '@/services/quant/correlationPcaService';
import { clmmService } from '@/services/quant/clmmService';
import { TradeAnalyticsService } from '@/services/quant/tradeAnalyticsService';
import { macroDatastreamService } from '@/services/quant/macroDatastreamService';
import { ViewState } from '@/types';

export type QuantFoundryTab =
  | 'STAT_ARB'
  | 'MARKET_MAKING'
  | 'MEV_ARBITRAGE'
  | 'CORRELATION_PCA'
  | 'CLMM_STUDIO'
  | 'ALGO_BOTS'
  | 'TRADE_ANALYTICS'
  | 'MACRO_DATASTREAM';

interface QuantStrategyFoundryHubProps {
  initialTab?: QuantFoundryTab;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: (tab?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
  onNavigateToView?: (view: ViewState) => void;
}

export const QuantStrategyFoundryHub: React.FC<QuantStrategyFoundryHubProps> = ({
  initialTab = 'STAT_ARB',
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
  onNavigateToView,
}) => {
  const [activeTab, setActiveTab] = useState<QuantFoundryTab>(initialTab);

  // Sync external navigation tab changes (e.g., hotkeys F8/F10 or sidebar links)
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Live service telemetry state for unified top bar KPIs
  const [statArbBaskets, setStatArbBaskets] = useState(() => statArbService.getActiveBaskets());
  const [mmState, setMmState] = useState(() => marketMakingService.getState());
  const [mevState, setMevState] = useState(() => mevArbitrageService.getState());
  const [pcaState, setPcaState] = useState(() => correlationPcaService.getState());
  const [clmmState, setClmmState] = useState(() => clmmService.getState());
  const [macroState, setMacroState] = useState(() => macroDatastreamService.getState());

  useEffect(() => {
    const unsubStat = statArbService.subscribe((_pairs, baskets) => {
      setStatArbBaskets([...baskets]);
    });
    const unsubMm = marketMakingService.subscribe(() => {
      setMmState({ ...marketMakingService.getState() });
    });
    const unsubMev = mevArbitrageService.subscribe((next) => {
      setMevState({ ...next });
    });
    const unsubPca = correlationPcaService.subscribe(() => {
      setPcaState({ ...correlationPcaService.getState() });
    });
    const unsubClmm = clmmService.subscribe((next) => {
      setClmmState({ ...next });
    });
    const unsubMacro = macroDatastreamService.subscribe((next) => {
      setMacroState({ ...next });
    });

    return () => {
      unsubStat();
      unsubMm();
      unsubMev();
      unsubPca();
      unsubClmm();
      unsubMacro();
    };
  }, []);

  const tcaMetrics = useMemo(() => {
    const trades = TradeAnalyticsService.loadTrades();
    return TradeAnalyticsService.calculateTcaMetrics(trades);
  }, []);

  const openStatArbCapital = useMemo(() => {
    return statArbBaskets.filter(b => b.status === 'OPEN').reduce((acc, b) => acc + b.allocatedCapitalUsd, 0);
  }, [statArbBaskets]);

  const statArbPnl = useMemo(() => {
    return statArbBaskets.filter(b => b.status === 'OPEN').reduce((acc, b) => acc + b.unrealizedPnlUsd, 0);
  }, [statArbBaskets]);

  const metricItems = useMemo(() => [
    {
      label: 'StatArb Capital',
      value: `$${openStatArbCapital.toLocaleString()}`,
      subValue: `${statArbPnl >= 0 ? '+' : ''}$${statArbPnl.toFixed(0)}`,
      tone: (statArbPnl >= 0 ? 'positive' : 'negative') as 'positive' | 'negative',
    },
    {
      label: 'Maker Net Alpha',
      value: `+$${mmState.netMakerPnlUsd.toFixed(2)}`,
      subValue: `VPIN ${mmState.vpinToxicity}`,
      tone: 'positive' as const,
    },
    {
      label: 'MEV Captured',
      value: `$${mevState.totalMevCapturedUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      subValue: `+${mevState.averageRoiBps.toFixed(1)} bps`,
      tone: 'accent' as const,
    },
    {
      label: 'PCA Macro Beta',
      value: `${pcaState.eigenFactors[0]?.varianceExplainedPct ?? 64.2}%`,
      subValue: `${pcaState.matrixData.avgCrossCorrelation} r`,
      tone: 'info' as const,
    },
    {
      label: 'CLMM Vault TVL',
      value: `$${(clmmState.totalTvlLockedUsd / 1000).toFixed(1)}k`,
      subValue: `${clmmState.blendedNetApyPct.toFixed(1)}% APY`,
      tone: 'positive' as const,
    },
    {
      label: 'TCA Grade / PnL',
      value: `Grade ${tcaMetrics.disciplineGrade}`,
      subValue: `${tcaMetrics.totalRealizedPnlUsd >= 0 ? '+' : ''}$${tcaMetrics.totalRealizedPnlUsd.toLocaleString()}`,
      tone: (tcaMetrics.totalRealizedPnlUsd >= 0 ? 'positive' : 'negative') as 'positive' | 'negative',
    },
    {
      label: 'Macro & StarMine',
      value: macroState.macroRegime.replace('_', ' '),
      subValue: `${macroState.activeCentralBank} ${macroState.terminalImpliedRatePct.toFixed(2)}%`,
      tone: 'accent' as const,
    },
  ], [openStatArbCapital, statArbPnl, mmState, mevState, pcaState, clmmState, tcaMetrics, macroState]);

  const tabs: { id: QuantFoundryTab; label: string }[] = [
    { id: 'STAT_ARB', label: 'StatArb Pairs' },
    { id: 'MARKET_MAKING', label: 'HFT Market Making' },
    { id: 'MEV_ARBITRAGE', label: 'Cross-DEX MEV' },
    { id: 'CORRELATION_PCA', label: 'PCA Factors' },
    { id: 'CLMM_STUDIO', label: 'CLMM Vaults' },
    { id: 'ALGO_BOTS', label: 'Algo & Backtester' },
    { id: 'TRADE_ANALYTICS', label: 'Trade TCA' },
    { id: 'MACRO_DATASTREAM', label: 'Macro & StarMine' },
  ];

  const handleOpenTerminal = () => {
    onOpenOneTerminal?.('DESK');
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary overflow-hidden select-none">
      <StudioHeader<QuantFoundryTab>
        title="Quant Strategy Foundry"
        subtitle="Unified institutional desk: Cointegration StatArb, Avellaneda-Stoikov MM, MEV Triangulation, PCA Eigen-Baskets, CLMM & TCA"
        contextLabel={tabs.find(t => t.id === activeTab)?.label}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        actions={
          <>
            {onNavigateToView && (
              <button
                type="button"
                onClick={() => onNavigateToView(ViewState.MCP_STUDIO)}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded bg-surface-card hover:bg-surface-subtle border border-line text-xs font-mono text-sky-300 transition-colors duration-150 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-atom text-[11px]"></i>
                <span>Frontier Lab (F6)</span>
              </button>
            )}
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={handleOpenTerminal}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded bg-surface-card hover:bg-surface-subtle border border-line text-xs font-mono text-amber-300 transition-colors duration-150 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-terminal text-[11px]"></i>
                <span>ONE &lt;GO&gt;</span>
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded bg-surface-card hover:bg-surface-subtle border border-line text-xs font-mono text-ink-secondary transition-colors duration-150 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-arrow-left text-[11px]"></i>
                <span>Trade</span>
              </button>
            )}
          </>
        }
      />

      <MetricStrip items={metricItems} />

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'STAT_ARB' && (
          <StatArbStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}

        {activeTab === 'MARKET_MAKING' && (
          <MarketMakingStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}

        {activeTab === 'MEV_ARBITRAGE' && (
          <MevArbitrageStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}

        {activeTab === 'CORRELATION_PCA' && (
          <CorrelationPcaStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}

        {activeTab === 'CLMM_STUDIO' && (
          <ClmmStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}

        {activeTab === 'ALGO_BOTS' && (
          <div className="h-full overflow-y-auto">
            <AlgoStrategyEngine
              embedded
              onBackToTrade={onBackToTrade}
              onNavigateSpot={onNavigateSpot}
            />
          </div>
        )}

        {activeTab === 'TRADE_ANALYTICS' && (
          <div className="h-full overflow-y-auto">
            <TradeAnalyticsStudio
              embedded
              onBack={onBackToTrade}
              onNavigateSpot={onNavigateSpot}
              onNavigateFutures={onNavigateFutures}
            />
          </div>
        )}

        {activeTab === 'MACRO_DATASTREAM' && (
          <MacroDatastreamStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={handleOpenTerminal}
          />
        )}
      </div>
    </div>
  );
};
