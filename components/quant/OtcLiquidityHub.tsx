import React, { useState, useEffect, useMemo } from 'react';
import { darkPoolService } from '@/services/quant/darkPoolService';
import { primeBrokerageService } from '@/services/quant/primeBrokerageService';
import { StudioHeader, MetricStrip, StudioTabItem, MetricStripItem } from '@/components/common/StudioPrimitives';
import { DarkPoolRfqStudio } from '@/components/quant/DarkPoolRfqStudio';
import { LiquidityAggregatorView } from '@/components/quant/LiquidityAggregatorView';
import { PrimeBrokerageStudio } from '@/components/quant/PrimeBrokerageStudio';

export type OtcLiquidityTab = 'DARK_POOL' | 'LIQUIDITY_RFQ' | 'PRIME_BROKER';

export interface OtcLiquidityHubProps {
  initialTab?: OtcLiquidityTab;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: (subTab?: 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
}

export const OtcLiquidityHub: React.FC<OtcLiquidityHubProps> = ({
  initialTab = 'DARK_POOL',
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
}) => {
  const [activeTab, setActiveTab] = useState<OtcLiquidityTab>(initialTab);
  const [darkState, setDarkState] = useState(() => darkPoolService.getState());
  const [venueAccounts, setVenueAccounts] = useState(() => primeBrokerageService.getVenueAccounts());
  const [collateralAssets, setCollateralAssets] = useState(() => primeBrokerageService.getCollateralAssets());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubDark = darkPoolService.subscribe((s) => setDarkState({ ...s }));
    const unsubPb = primeBrokerageService.subscribe(() => {
      setVenueAccounts([...primeBrokerageService.getVenueAccounts()]);
      setCollateralAssets([...primeBrokerageService.getCollateralAssets()]);
    });
    return () => {
      unsubDark();
      unsubPb();
    };
  }, []);

  const pbStats = useMemo(() => {
    const totalEquity = venueAccounts.reduce((sum, v) => sum + v.totalEquityUsd, 0);
    const totalUsed = venueAccounts.reduce((sum, v) => sum + v.usedMarginUsd, 0);
    const borrowPower = collateralAssets.reduce((sum, c) => sum + c.borrowPowerUsd, 0);
    const utilPct = totalEquity > 0 ? (totalUsed / totalEquity) * 100 : 0;
    return { totalEquity, borrowPower, utilPct };
  }, [venueAccounts, collateralAssets]);

  const tabs: StudioTabItem<OtcLiquidityTab>[] = [
    { id: 'DARK_POOL', label: 'Dark Pool & Almgren-Chriss', count: darkState.activeCrossingParticipants },
    { id: 'LIQUIDITY_RFQ', label: '6-Venue DOM & RFQ', count: 6 },
    { id: 'PRIME_BROKER', label: 'Prime Brokerage & Credit', count: venueAccounts.length },
  ];

  const metrics: MetricStripItem[] = [
    {
      label: 'Dark Cleared (24h)',
      value: `$${(darkState.totalVolumeClearedUsd / 1e6).toFixed(1)}M`,
      tone: 'accent',
    },
    {
      label: 'Slippage Saved',
      value: `$${darkState.totalSlippageSavedUsd.toLocaleString()}`,
      subValue: `+${darkState.averageImprovementBps.toFixed(1)} bps`,
      tone: 'positive',
    },
    {
      label: 'Master Credit Line',
      value: `$${(primeBrokerageService.getTotalCreditLine() / 1e6).toFixed(0)}M`,
      tone: 'info',
    },
    {
      label: 'Net Prime Equity',
      value: `$${(pbStats.totalEquity / 1e6).toFixed(2)}M`,
      subValue: `${pbStats.utilPct.toFixed(1)}% util`,
      tone: pbStats.utilPct > 70 ? 'negative' : 'neutral',
    },
    {
      label: 'Eligible Collateral',
      value: `$${(pbStats.borrowPower / 1e6).toFixed(2)}M`,
      tone: 'positive',
    },
  ];

  const actions = (
    <div className="flex items-center gap-2">
      {onOpenOneTerminal && (
        <>
          <button
            type="button"
            onClick={() => onOpenOneTerminal('ALLQ')}
            className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-accent hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            ALLQ Quotes
          </button>
          <button
            type="button"
            onClick={() => onOpenOneTerminal('IB')}
            className="px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            IB Dealer Chat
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
      <StudioHeader<OtcLiquidityTab>
        title="OTC & Dark Liquidity Hub"
        subtitle="Midpoint Dark Crossing · Multi-Venue NBBO DOM & Bilateral RFQ · Cross-Margin Prime Credit"
        contextLabel="ALLQ <GO>"
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        actions={actions}
      />

      <MetricStrip items={metrics} />

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'DARK_POOL' && (
          <DarkPoolRfqStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('ALLQ') : undefined}
          />
        )}
        {activeTab === 'LIQUIDITY_RFQ' && (
          <LiquidityAggregatorView
            embedded
            onBack={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onNavigateFutures={onNavigateFutures}
          />
        )}
        {activeTab === 'PRIME_BROKER' && (
          <PrimeBrokerageStudio
            embedded
            onBackToTrade={onBackToTrade}
            onNavigateSpot={onNavigateSpot}
            onOpenOneTerminal={onOpenOneTerminal ? () => onOpenOneTerminal('ALLQ') : undefined}
          />
        )}
      </div>
    </div>
  );
};
