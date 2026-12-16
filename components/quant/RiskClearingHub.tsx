import React, { useState, useEffect, useMemo } from 'react';
import { PortfolioRiskService } from '@/services/portfolioRiskService';
import { realTimeCollateralService } from '@/services/quant/realTimeCollateralService';
import { cdsXvaService } from '@/services/quant/cdsXvaService';
import { clearingHouseService } from '@/services/quant/clearingHouseService';
import { rwaRepoService } from '@/services/quant/rwaRepoService';
import { mpcCustodyService } from '@/services/quant/mpcCustodyService';
import { atomicSettlementService } from '@/services/quant/atomicSettlementService';
import { SovereignCbdcState, ViewState } from '@/types';
import {
  StudioHeader,
  MetricStrip,
  StudioTabItem,
  MetricStripItem,
} from '@/components/common/StudioPrimitives';
import { PortfolioRiskStudio } from '@/components/quant/PortfolioRiskStudio';
import { RealTimeCollateralStudio } from '@/components/quant/RealTimeCollateralStudio';
import { CdsXvaStudio } from '@/components/quant/CdsXvaStudio';
import { ClearingHouseStudio } from '@/components/quant/ClearingHouseStudio';
import { RwaRepoStudio } from '@/components/quant/RwaRepoStudio';
import { MpcCustodyStudio } from '@/components/quant/MpcCustodyStudio';
import { AtomicSettlementStudio } from '@/components/quant/AtomicSettlementStudio';
import { SovereignCbdcStudio } from '@/components/quant/SovereignCbdcStudio';
import { AladdinLiquidityStudio } from '@/components/quant/AladdinLiquidityStudio';
import { aladdinLiquidityService } from '@/services/quant/aladdinLiquidityService';

export type RiskClearingTab =
  | 'PORTFOLIO_RISK'
  | 'ALADDIN_LIQUIDITY'
  | 'COLLATERAL'
  | 'CDS_XVA'
  | 'CLEARING'
  | 'RWA_REPO'
  | 'MPC_CUSTODY'
  | 'ATOMIC_SETTLE'
  | 'CBDC';

export interface RiskClearingHubProps {
  initialTab?: RiskClearingTab;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: (subTab?: 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
  onNavigateToView?: (view: ViewState) => void;
}

export const RiskClearingHub: React.FC<RiskClearingHubProps> = ({
  initialTab = 'COLLATERAL',
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
  onNavigateToView,
}) => {
  const [activeTab, setActiveTab] = useState<RiskClearingTab>(initialTab);
  const [collateralState, setCollateralState] = useState(() =>
    realTimeCollateralService.getState()
  );
  const [cdsState, setCdsState] = useState(() => cdsXvaService.getState());
  const [clearingState, setClearingState] = useState(() => clearingHouseService.getState());
  const [repoState, setRepoState] = useState(() => rwaRepoService.getState());
  const [custodyState, setCustodyState] = useState(() => mpcCustodyService.getState());
  const [atomicState, setAtomicState] = useState(() => atomicSettlementService.getState());
  const [aladdinState, setAladdinState] = useState(() => aladdinLiquidityService.getState());
  const [cbdcState, setCbdcState] = useState<SovereignCbdcState | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubCol = realTimeCollateralService.subscribe((s) => setCollateralState({ ...s }));
    const unsubCds = cdsXvaService.subscribe((s) => setCdsState({ ...s }));
    const unsubClear = clearingHouseService.subscribe((s) => setClearingState({ ...s }));
    const unsubRepo = rwaRepoService.subscribe((s) => setRepoState({ ...s }));
    const unsubCustody = mpcCustodyService.subscribe((s) => setCustodyState({ ...s }));
    const unsubAtomic = atomicSettlementService.subscribe((s) => setAtomicState({ ...s }));
    const unsubAladdin = aladdinLiquidityService.subscribe((s) => setAladdinState({ ...s }));

    let cancelled = false;
    fetch('/api/v1/cbdc/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && data.state) {
          setCbdcState(data.state);
        }
      })
      .catch(() => {
        // Silently ignore if backend hasn't warmed CBDC state
      });

    return () => {
      cancelled = true;
      unsubCol();
      unsubCds();
      unsubClear();
      unsubRepo();
      unsubCustody();
      unsubAtomic();
      unsubAladdin();
    };
  }, []);

  const portfolioRiskMetrics = useMemo(() => {
    const col = PortfolioRiskService.getDefaultCollateral();
    const pos = PortfolioRiskService.getDefaultPositions();
    return PortfolioRiskService.calculateRiskMetrics(col, pos);
  }, []);

  const tabs: StudioTabItem<RiskClearingTab>[] = [
    {
      id: 'COLLATERAL',
      label: 'Collateral & Margin',
      count: `${collateralState.systemicMarginHealthPct.toFixed(0)}%`,
    },
    {
      id: 'PORTFOLIO_RISK',
      label: 'Portfolio VaR & Stress',
      count: `${portfolioRiskMetrics.marginUtilizationPercent.toFixed(0)}%`,
    },
    {
      id: 'ALADDIN_LIQUIDITY',
      label: 'Aladdin Liquidity',
      count: `${aladdinState.weightedTimeToLiquidateDays.toFixed(1)}d`,
    },
    {
      id: 'CDS_XVA',
      label: 'CDS & XVA Credit',
      count: cdsState.activeCdsContracts.length,
    },
    {
      id: 'CLEARING',
      label: 'CCP Clearing & Netting',
      count: `${clearingState.compressionEfficiencyPct.toFixed(1)}%`,
    },
    {
      id: 'RWA_REPO',
      label: 'RWA & Tri-Party Repo',
      count: `${repoState.blendedRwaApyPct.toFixed(2)}%`,
    },
    {
      id: 'MPC_CUSTODY',
      label: 'MPC Custody & PoR',
      count: `${custodyState.porCoverageRatioPct.toFixed(1)}%`,
    },
    {
      id: 'ATOMIC_SETTLE',
      label: 'Atomic DvP/PvP',
      count: atomicState.activeIntents.length,
    },
    {
      id: 'CBDC',
      label: 'Sovereign wCBDC',
      count: cbdcState ? cbdcState.activeInstructions.length : 'PvP',
    },
  ];

  const metrics: MetricStripItem[] = [
    {
      label: 'Collateral Pledged',
      value: `$${(collateralState.totalCollateralPledgedUsd / 1e6).toFixed(1)}M`,
      subValue: `${collateralState.systemicMarginHealthPct.toFixed(1)}% health`,
      tone: collateralState.systemicMarginHealthPct >= 115 ? 'positive' : 'negative',
    },
    {
      label: '1D VaR (95%)',
      value: `$${portfolioRiskMetrics.var95_1d_usd.toLocaleString()}`,
      subValue: `${portfolioRiskMetrics.marginUtilizationPercent.toFixed(1)}% IM used`,
      tone: portfolioRiskMetrics.marginUtilizationPercent > 75 ? 'negative' : 'neutral',
    },
    {
      label: 'Aladdin TTL / LCR',
      value: `${aladdinState.weightedTimeToLiquidateDays.toFixed(1)}d`,
      subValue: `${aladdinState.lcr48hPct.toFixed(0)}% 48h LCR`,
      tone: aladdinState.lcr48hPct >= 100 ? 'positive' : 'negative',
    },
    {
      label: 'Net Bilateral XVA',
      value: `${cdsState.xvaSummary.netBilateralXvaUsd < 0 ? '-' : '+'}$${Math.abs(
        cdsState.xvaSummary.netBilateralXvaUsd / 1000
      ).toFixed(1)}K`,
      subValue: `${cdsState.netCreditRiskCoveragePct.toFixed(1)}% hedged`,
      tone: 'accent',
    },
    {
      label: 'CCP Compression',
      value: `${clearingState.compressionEfficiencyPct.toFixed(1)}%`,
      subValue: `$${(clearingState.totalGrossNotionalUsd / 1e9).toFixed(2)}B gross`,
      tone: 'info',
    },
    {
      label: 'RWA Repo & SoFR',
      value: `$${(repoState.totalRwaHoldingsUsd / 1e6).toFixed(1)}M`,
      subValue: `${repoState.blendedRwaApyPct.toFixed(2)}% APY`,
      tone: 'positive',
    },
    {
      label: 'MPC Vault AUM / PoR',
      value: `$${(custodyState.totalAumSecuredUsd / 1e9).toFixed(2)}B`,
      subValue: `${custodyState.porCoverageRatioPct.toFixed(2)}% reserved`,
      tone: 'positive',
    },
    {
      label: cbdcState ? 'wCBDC Settled' : 'Atomic Settle 24h',
      value: cbdcState
        ? `$${(cbdcState.totalSettledVolumeUsd / 1e9).toFixed(2)}B`
        : `$${(atomicState.totalVolumeSettled24hUsd / 1e6).toFixed(0)}M`,
      subValue: cbdcState
        ? `${cbdcState.pvpSuccessRate.toFixed(1)}% PvP`
        : `${atomicState.avgFinalityTimeSec.toFixed(2)}s finality`,
      tone: 'info',
    },
  ];

  const actions = (
    <div className="flex items-center gap-2">
      {onOpenOneTerminal && (
        <>
          <button
            type="button"
            onClick={() => onOpenOneTerminal('MARS')}
            className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-accent hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            MARS SIMM
          </button>
          <button
            type="button"
            onClick={() => onOpenOneTerminal('PORT')}
            className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            PORT Risk
          </button>
        </>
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
      <StudioHeader<RiskClearingTab>
        title="Risk, Clearing & Custody Hub"
        subtitle="Cross-Margin Mesh · Portfolio VaR · CDS/XVA Credit · CCP Netting · RWA Repo · MPC PoR · Atomic PvP · Sovereign wCBDC"
        contextLabel="MARS <GO>"
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        actions={actions}
      />

      <MetricStrip items={metrics} />

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'COLLATERAL' && (
          <RealTimeCollateralStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'PORTFOLIO_RISK' && (
          <PortfolioRiskStudio
            embedded
            onBack={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onNavigateFutures={onNavigateFutures}
          />
        )}
        {activeTab === 'ALADDIN_LIQUIDITY' && (
          <AladdinLiquidityStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'CDS_XVA' && (
          <CdsXvaStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'CLEARING' && (
          <ClearingHouseStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'RWA_REPO' && (
          <RwaRepoStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'MPC_CUSTODY' && (
          <MpcCustodyStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'ATOMIC_SETTLE' && (
          <AtomicSettlementStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
          />
        )}
        {activeTab === 'CBDC' && (
          <SovereignCbdcStudio
            embedded
            onBackToTrade={onBackToTrade}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('MARS') : undefined}
            onNavigateMcp={
              onNavigateToView ? () => onNavigateToView(ViewState.MCP_STUDIO) : undefined
            }
            onNavigateRl={
              onNavigateToView ? () => onNavigateToView(ViewState.RL_EXECUTION) : undefined
            }
            onNavigateNeuromorphic={
              onNavigateToView ? () => onNavigateToView(ViewState.NEUROMORPHIC_SNN) : undefined
            }
          />
        )}
      </div>
    </div>
  );
};
