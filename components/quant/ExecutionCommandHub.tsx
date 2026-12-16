import React, { useState, useEffect, useMemo } from 'react';
import { smartOrderRoutingService } from '@/services/quant/smartOrderRoutingService';
import { aiexExecutionService } from '@/services/trading/aiexExecutionService';
import { portfolioTradingService } from '@/services/quant/portfolioTradingService';
import { fixOrcEngineService } from '@/services/quant/fixOrcEngineService';
import { fpgaAccelerationService } from '@/services/quant/fpgaAccelerationService';
import { StudioHeader, MetricStrip, StudioTabItem, MetricStripItem } from '@/components/common/StudioPrimitives';
import { ExecutionAlgoStudio } from '@/components/quant/ExecutionAlgoStudio';
import { AiexExecutionStudio } from '@/components/quant/AiexExecutionStudio';
import { PortfolioTradingStudio } from '@/components/quant/PortfolioTradingStudio';
import { FixOrcEngineStudio } from '@/components/quant/FixOrcEngineStudio';
import { FpgaAccelerationStudio } from '@/components/quant/FpgaAccelerationStudio';
import { ViewState } from '@/types';

export type ExecutionCommandTab = 'SOR' | 'AIEX' | 'PTBB' | 'FIX' | 'FPGA';

export interface ExecutionCommandHubProps {
  initialTab?: ExecutionCommandTab;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateToView?: (view: ViewState) => void;
  onOpenOneTerminal?: (subTab?: 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
}

export const ExecutionCommandHub: React.FC<ExecutionCommandHubProps> = ({
  initialTab = 'SOR',
  onBackToTrade,
  onNavigateSpot,
  onNavigateToView,
  onOpenOneTerminal,
}) => {
  const [activeTab, setActiveTab] = useState<ExecutionCommandTab>(initialTab);
  const [parentOrders, setParentOrders] = useState(() => smartOrderRoutingService.getParentOrders());
  const [aiexStats, setAiexStats] = useState(() => aiexExecutionService.getStats());
  const [aiexConfig, setAiexConfig] = useState(() => aiexExecutionService.getConfig());
  const [ptbbState, setPtbbState] = useState(() => portfolioTradingService.getState());
  const [fixState, setFixState] = useState(() => fixOrcEngineService.getState());
  const [fpgaState, setFpgaState] = useState(() => fpgaAccelerationService.getState());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubSor = smartOrderRoutingService.subscribe((orders) => {
      setParentOrders([...orders]);
    });
    const unsubAiex = aiexExecutionService.subscribe(() => {
      setAiexStats(aiexExecutionService.getStats());
      setAiexConfig(aiexExecutionService.getConfig());
    });
    const unsubPtbb = portfolioTradingService.subscribe((s) => {
      setPtbbState({ ...s });
    });
    const unsubFix = fixOrcEngineService.subscribe((s) => {
      setFixState({ ...s });
    });
    const unsubFpga = fpgaAccelerationService.subscribe((s) => {
      setFpgaState({ ...s });
    });

    return () => {
      unsubSor();
      unsubAiex();
      unsubPtbb();
      unsubFix();
      unsubFpga();
    };
  }, []);

  const activeAlgosCount = useMemo(
    () => parentOrders.filter((o) => o.status === 'ACTIVE').length,
    [parentOrders]
  );

  const totalSorNotional = useMemo(
    () => parentOrders.reduce((sum, o) => sum + o.filledQty * o.averageExecutionPrice, 0),
    [parentOrders]
  );

  const avgSlippageBps = useMemo(() => {
    if (parentOrders.length === 0) return 0;
    return parentOrders.reduce((sum, o) => sum + o.slippageVsArrivalBps, 0) / parentOrders.length;
  }, [parentOrders]);

  const loggedInFixCount = useMemo(
    () => fixState.sessions.filter((s) => s.status === 'LOGGED_IN').length,
    [fixState.sessions]
  );

  const tabs: StudioTabItem<ExecutionCommandTab>[] = [
    { id: 'SOR', label: 'SOR & Algo', count: activeAlgosCount },
    { id: 'AIEX', label: 'AiEX Rules', count: `${aiexStats.hitRatePercent}%` },
    { id: 'PTBB', label: 'Portfolio Basket (PTBB)', count: ptbbState.baskets.length },
    { id: 'FIX', label: 'FIX Gateway', count: `${loggedInFixCount}/${fixState.sessions.length}` },
    { id: 'FPGA', label: 'FPGA Hardware', count: `${fpgaState.latencyPercentiles.p50Ns}ns` },
  ];

  const metrics: MetricStripItem[] = [
    {
      label: 'Active Algos',
      value: activeAlgosCount,
      subValue: `$${(totalSorNotional / 1e6).toFixed(2)}M filled`,
      tone: 'accent',
    },
    {
      label: 'Avg Arrival Slip',
      value: `${avgSlippageBps >= 0 ? '+' : ''}${avgSlippageBps.toFixed(2)} bps`,
      tone: avgSlippageBps <= 0 ? 'positive' : 'negative',
    },
    {
      label: 'AiEX Auto-Exec',
      value: `${aiexStats.hitRatePercent.toFixed(1)}%`,
      subValue: aiexConfig.isKillSwitchEngaged ? 'KILL SWITCH' : aiexConfig.isEngineActive ? 'ONLINE' : 'PAUSED',
      tone: aiexConfig.isKillSwitchEngaged ? 'negative' : 'positive',
    },
    {
      label: 'PTBB Volume',
      value: `$${(ptbbState.stats.totalVolumeExecutedUsd / 1e6).toFixed(1)}M`,
      subValue: `${ptbbState.stats.averageSpreadSavingsBps.toFixed(2)} bps saved`,
      tone: 'info',
    },
    {
      label: 'FIX Throughput',
      value: `${fixState.totalThroughputMsgsSec.toLocaleString()} msg/s`,
      subValue: `${fixState.averageLatencyMicrosec} μs`,
      tone: 'neutral',
    },
    {
      label: 'FPGA Tick-to-Trade',
      value: `${fpgaState.latencyPercentiles.p50Ns} ns`,
      subValue: fpgaState.activeDriver.replace(/_/g, ' '),
      tone: 'positive',
    },
  ];

  const actions = (
    <div className="flex items-center gap-2">
      {onOpenOneTerminal && (
        <button
          type="button"
          onClick={() => onOpenOneTerminal('EMSX')}
          className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-accent hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
        >
          EMSX Blotter
        </button>
      )}
      {onBackToTrade && (
        <button
          type="button"
          onClick={onBackToTrade}
          className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
        >
          Markets
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      <StudioHeader<ExecutionCommandTab>
        title="Execution & Algo Command Hub"
        subtitle="Smart Order Routing · AiEX Auto-X Rules · PTBB Basket Auctions · FIX 4.4/5.0 · FPGA Colocation"
        contextLabel="EMSX <GO>"
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        actions={actions}
      />

      <MetricStrip items={metrics} />

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'SOR' && (
          <ExecutionAlgoStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
          />
        )}
        {activeTab === 'AIEX' && (
          <AiexExecutionStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateToView={onNavigateToView}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
            onOpenBasketStudio={() => setActiveTab('PTBB')}
          />
        )}
        {activeTab === 'PTBB' && (
          <PortfolioTradingStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
            onNavigateEmsx={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
          />
        )}
        {activeTab === 'FIX' && (
          <FixOrcEngineStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
          />
        )}
        {activeTab === 'FPGA' && (
          <FpgaAccelerationStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('EMSX') : undefined}
          />
        )}
      </div>
    </div>
  );
};
