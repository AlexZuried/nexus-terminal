import React, { useState, useMemo, useEffect } from 'react';
import { derivativesIntelService } from '@/services/quant/derivativesIntelService';
import { soundService } from '@/services/system/soundService';
import {
  VenueFundingRate,
  BasisArbOpportunity,
  LiquidationCluster,
  OIDivergenceItem,
} from '@/types';

interface DerivativesIntelligenceViewProps {
  embedded?: boolean;
  currentPrice?: number;
  selectedSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  onBackToTrade?: () => void;
  onOpenBasisHub?: () => void;
}

export const DerivativesIntelligenceView: React.FC<DerivativesIntelligenceViewProps> = ({
  embedded = false,
  currentPrice = 60600,
  selectedSymbol = 'BTCUSDT',
  onSelectSymbol,
  onBackToTrade,
  onOpenBasisHub,
}) => {
  const [activeTab, setActiveTab] = useState<'FUNDING' | 'LIQUIDATIONS' | 'OI_DIVERGENCE' | 'BASIS_ARB'>('FUNDING');
  const [activeSymbol, setActiveSymbol] = useState<string>(selectedSymbol);
  const [simulatedExecutionMessage, setSimulatedExecutionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (selectedSymbol) setActiveSymbol(selectedSymbol);
  }, [selectedSymbol]);

  const venueRates: VenueFundingRate[] = useMemo(() => {
    return derivativesIntelService.getVenueFundingRates(activeSymbol, currentPrice);
  }, [activeSymbol, currentPrice]);

  const multiAssetMatrix = useMemo(() => {
    return derivativesIntelService.getMultiAssetFundingMatrix();
  }, []);

  const basisOpportunities: BasisArbOpportunity[] = useMemo(() => {
    return derivativesIntelService.getBasisArbitrageOpportunities(currentPrice);
  }, [currentPrice]);

  const liquidationClusters: LiquidationCluster[] = useMemo(() => {
    return derivativesIntelService.getLiquidationClusters(currentPrice);
  }, [currentPrice]);

  const oiDivergenceData: OIDivergenceItem[] = useMemo(() => {
    return derivativesIntelService.getOIDivergenceScan();
  }, []);

  const highestFunding = useMemo(() => {
    if (!venueRates || venueRates.length === 0) return null;
    return venueRates.reduce((max, r) => (!max || r.rate8h > max.rate8h ? r : max), venueRates[0]);
  }, [venueRates]);

  const lowestFunding = useMemo(() => {
    if (!venueRates || venueRates.length === 0) return null;
    return venueRates.reduce((min, r) => (!min || r.rate8h < min.rate8h ? r : min), venueRates[0]);
  }, [venueRates]);

  const spreadBps = useMemo(() => {
    if (!highestFunding || !lowestFunding) return 0;
    return +((highestFunding.rate8h - lowestFunding.rate8h) * 10000).toFixed(2);
  }, [highestFunding, lowestFunding]);

  const handleExecuteArb = (opp: BasisArbOpportunity) => {
    soundService.playOrderFilled();
    setSimulatedExecutionMessage(
      `Delta-Neutral Basket Filled: Long ${opp.spotVenue} Spot + Short ${opp.perpVenue} Perp (${opp.symbol}) · +${opp.annualizedCarryYield}% APR`
    );
    setTimeout(() => setSimulatedExecutionMessage(null), 5000);
  };

  const tabs: { id: 'FUNDING' | 'LIQUIDATIONS' | 'OI_DIVERGENCE' | 'BASIS_ARB'; label: string }[] = [
    { id: 'FUNDING', label: 'Funding Heatmap' },
    { id: 'LIQUIDATIONS', label: 'Liquidation Clusters' },
    { id: 'OI_DIVERGENCE', label: 'OI & CVD Divergence' },
    { id: 'BASIS_ARB', label: 'Perp Carry Screener' },
  ];

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden">
      {/* Standalone Header */}
      {!embedded && (
        <header className="flex items-center justify-between px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0 gap-3">
          <div className="flex items-center gap-3">
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="text-ink-muted hover:text-ink-primary transition-colors text-xs bg-surface-card border border-line px-2.5 py-1.5 rounded-lg"
              >
                Back
              </button>
            )}
            <div>
              <h1 className="font-display text-sm font-semibold text-ink-primary">
                Derivatives & Funding Intelligence
              </h1>
              <p className="text-[11px] text-ink-muted">
                Cross-venue perpetual funding matrix · Liquidation cluster radar · OI/CVD divergence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-ink-secondary">
            <span>Next Epoch: <strong className="text-accent">03:42:15</strong></span>
            <span>6 Venues Active</span>
          </div>
        </header>
      )}

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2 bg-surface-elevated/60 border-b border-line-subtle shrink-0 gap-3">
        <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line overflow-x-auto no-scrollbar">
          {tabs.map((tab) => (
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

        <div className="flex items-center gap-2 shrink-0">
          {!embedded && (
            <div className="flex items-center gap-1">
              {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'SUIUSDT'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setActiveSymbol(sym);
                    onSelectSymbol?.(sym);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                    activeSymbol === sym
                      ? 'bg-accent-soft text-accent border border-accent/40'
                      : 'bg-surface-card border border-line text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {sym.replace('USDT', '')}
                </button>
              ))}
            </div>
          )}

          {onOpenBasisHub && (
            <button
              type="button"
              onClick={onOpenBasisHub}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
            >
              Open Full Basis & Yield Hub →
            </button>
          )}
        </div>
      </div>

      {simulatedExecutionMessage && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/40 text-emerald-300 px-4 py-2 text-xs font-mono flex items-center justify-between shrink-0">
          <span>{simulatedExecutionMessage}</span>
          <button
            type="button"
            onClick={() => setSimulatedExecutionMessage(null)}
            className="text-emerald-300 hover:text-white"
            aria-label="Dismiss notification"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        {activeTab === 'FUNDING' && highestFunding && lowestFunding && (
          <div className="space-y-4">
            {/* 4 Clean Summary Metric Blocks */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-surface-card border border-line rounded-xl p-3.5">
                <span className="text-[11px] text-ink-muted block">Highest Funding Venue</span>
                <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                  <span className="text-base font-semibold text-accent">{highestFunding.venue}</span>
                  <span className="text-xs font-semibold text-accent">
                    +{(highestFunding.rate8h * 100).toFixed(4)}% / 8h
                  </span>
                </div>
                <div className="text-[11px] text-ink-muted font-mono tabular-nums mt-1">
                  {(highestFunding.rateAnnualized * 100).toFixed(1)}% APR
                </div>
              </div>

              <div className="bg-surface-card border border-line rounded-xl p-3.5">
                <span className="text-[11px] text-ink-muted block">Lowest Funding Venue</span>
                <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                  <span className="text-base font-semibold text-emerald-400">{lowestFunding.venue}</span>
                  <span className="text-xs font-semibold text-emerald-400">
                    +{(lowestFunding.rate8h * 100).toFixed(4)}% / 8h
                  </span>
                </div>
                <div className="text-[11px] text-ink-muted font-mono tabular-nums mt-1">
                  {(lowestFunding.rateAnnualized * 100).toFixed(1)}% APR
                </div>
              </div>

              <div className="bg-surface-card border border-line rounded-xl p-3.5">
                <span className="text-[11px] text-ink-muted block">Cross-Venue Spread</span>
                <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                  <span className="text-base font-semibold text-ink-primary">{spreadBps} bps</span>
                  <span className="text-xs font-semibold text-sky-400">
                    +{((highestFunding.rateAnnualized - lowestFunding.rateAnnualized) * 100).toFixed(1)}% APR
                  </span>
                </div>
                <div className="text-[11px] text-ink-muted mt-1 truncate">
                  Long {lowestFunding.venue} / Short {highestFunding.venue}
                </div>
              </div>

              <div className="bg-surface-card border border-line rounded-xl p-3.5">
                <span className="text-[11px] text-ink-muted block">Aggregate Open Interest</span>
                <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                  <span className="text-base font-semibold text-ink-primary">
                    ${(venueRates.reduce((acc, v) => acc + v.openInterestUsd, 0) / 1e9).toFixed(2)}B
                  </span>
                  <span className="text-xs font-semibold text-emerald-400">+5.4% 24h</span>
                </div>
                <div className="text-[11px] text-ink-muted mt-1">Across 6 venues</div>
              </div>
            </div>

            {/* Active Symbol Venue Breakdown Table */}
            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between bg-surface-elevated/50">
                <span className="font-display font-semibold text-sm text-ink-primary">
                  {activeSymbol} Perpetual Funding by Venue
                </span>
                <span className="text-[11px] text-ink-muted font-mono tabular-nums">Settlement 03:42:15</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-surface-elevated/30 text-ink-muted uppercase text-[10px] border-b border-line-subtle">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Venue</th>
                      <th className="py-2.5 px-3 font-medium text-right">8h Rate</th>
                      <th className="py-2.5 px-3 font-medium text-right">Annualized</th>
                      <th className="py-2.5 px-3 font-medium text-right">Predicted</th>
                      <th className="py-2.5 px-3 font-medium text-right">Mark vs Index</th>
                      <th className="py-2.5 px-3 font-medium text-right">Open Interest</th>
                      <th className="py-2.5 px-4 font-medium text-right">Carry Bias</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {venueRates.map((vr) => {
                      const isHigh = vr.venue === highestFunding.venue;
                      const isLow = vr.venue === lowestFunding.venue;
                      return (
                        <tr key={vr.venue} className="hover:bg-surface-subtle/50 transition-colors">
                          <td className="py-3 px-4 font-sans font-semibold text-ink-primary">
                            {vr.venue}
                            {isHigh && <span className="text-[11px] text-accent ml-2">· Peak Pay</span>}
                            {isLow && <span className="text-[11px] text-emerald-400 ml-2">· Lowest Cost</span>}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-accent">
                            +{(vr.rate8h * 100).toFixed(4)}%
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-ink-primary">
                            +{(vr.rateAnnualized * 100).toFixed(1)}%
                          </td>
                          <td className="py-3 px-3 text-right text-ink-secondary">
                            +{(vr.predictedRate8h * 100).toFixed(4)}%
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-sky-400">
                            +{vr.basisBps} bps
                          </td>
                          <td className="py-3 px-3 text-right text-ink-primary">
                            ${(vr.openInterestUsd / 1e6).toLocaleString()}M
                          </td>
                          <td className="py-3 px-4 text-right font-sans text-xs">
                            {isHigh ? (
                              <span className="text-accent font-medium">Short to Collect</span>
                            ) : isLow ? (
                              <span className="text-emerald-400 font-medium">Long Hedge Leg</span>
                            ) : (
                              <span className="text-ink-muted">Neutral</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Multi-Asset Matrix */}
            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between bg-surface-elevated/50">
                <span className="font-display font-semibold text-sm text-ink-primary">
                  Multi-Asset 8h Funding Matrix
                </span>
                <span className="text-[11px] text-ink-muted font-mono">Across 6 Venues</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-surface-elevated/30 text-ink-muted uppercase text-[10px] border-b border-line-subtle">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Asset</th>
                      <th className="py-2.5 px-3 font-medium text-right">Binance</th>
                      <th className="py-2.5 px-3 font-medium text-right">Bybit</th>
                      <th className="py-2.5 px-3 font-medium text-right">OKX</th>
                      <th className="py-2.5 px-3 font-medium text-right">Hyperliquid</th>
                      <th className="py-2.5 px-3 font-medium text-right">dYdX</th>
                      <th className="py-2.5 px-3 font-medium text-right">Deribit</th>
                      <th className="py-2.5 px-3 font-medium text-right">Avg APR</th>
                      <th className="py-2.5 px-4 font-medium text-right">Regime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {multiAssetMatrix.map((item) => (
                      <tr key={item.symbol} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-ink-primary">
                          {item.symbol.replace('USDT', '')}
                          <span className="text-ink-muted font-normal">/USDT</span>
                        </td>
                        <td className="py-3 px-3 text-right text-accent">+{item.binanceRate}%</td>
                        <td className="py-3 px-3 text-right text-accent">+{item.bybitRate}%</td>
                        <td className="py-3 px-3 text-right text-accent">+{item.okxRate}%</td>
                        <td className="py-3 px-3 text-right text-ink-primary font-semibold bg-accent-soft/40">+{item.hyperliquidRate}%</td>
                        <td className="py-3 px-3 text-right text-emerald-400">+{item.dydxRate}%</td>
                        <td className="py-3 px-3 text-right text-accent">+{item.deribitRate}%</td>
                        <td className="py-3 px-3 text-right font-semibold text-ink-primary">+{item.avgRateAnn}%</td>
                        <td className="py-3 px-4 text-right font-sans text-xs">
                          <span className={item.bias === 'HOT_LONG_PAYING' ? 'text-accent font-medium' : 'text-emerald-400 font-medium'}>
                            {item.bias === 'HOT_LONG_PAYING' ? 'Overheated Longs' : 'Balanced Flow'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'LIQUIDATIONS' && (
          <div className="space-y-4">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-ink-primary">
                  Cascading Liquidation Cluster Map ({activeSymbol})
                </h2>
                <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                  Aggregated cross-exchange resting liquidation zones derived from open interest and leverage concentration.
                </p>
              </div>
              <div className="flex items-center gap-6 font-mono tabular-nums text-xs shrink-0">
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Nearest Long Magnet</span>
                  <span className="text-sm font-semibold text-rose-400">
                    ${liquidationClusters.find((c) => c.side === 'LONG_LIQ')?.price.toLocaleString()} (-2.2%)
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Peak Cluster</span>
                  <span className="text-sm font-semibold text-ink-primary">$168,000,000</span>
                </div>
              </div>
            </div>

            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="divide-y divide-line-subtle font-mono tabular-nums text-xs">
                {liquidationClusters.map((cluster, i) => {
                  const isShort = cluster.side === 'SHORT_LIQ';
                  return (
                    <div
                      key={i}
                      className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-surface-subtle/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 w-52 shrink-0">
                        <span className={`font-semibold w-20 ${isShort ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isShort ? 'SHORT LIQ' : 'LONG LIQ'}
                        </span>
                        <span className="font-semibold text-ink-primary">${cluster.price.toLocaleString()}</span>
                        <span className="text-[11px] text-ink-muted">{cluster.dominantLeverage}</span>
                      </div>

                      <div className="flex-1 max-w-md hidden sm:block">
                        <div className="h-1.5 rounded-sm bg-surface-primary overflow-hidden border border-line-subtle">
                          <div
                            className={`h-full transition-all duration-300 ${isShort ? 'bg-rose-500' : 'bg-emerald-500'}`}
                            style={{ width: `${cluster.intensityPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-4">
                        <span className="font-semibold text-ink-primary">${(cluster.notionalUsd / 1e6).toFixed(0)}M</span>
                        <span className={`text-[11px] w-14 text-right ${isShort ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isShort ? '+' : '-'}{cluster.distancePct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'OI_DIVERGENCE' && (
          <div className="space-y-4">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-ink-primary">
                  Open Interest vs. CVD Divergence Scanner
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Classifies flow regimes across aggressive accumulation, short squeezes, absorption traps, and long unwinding.
                </p>
              </div>
              <span className="text-xs font-mono text-ink-secondary">4 Active Flow Regimes</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {oiDivergenceData.map((item) => {
                const regimeColor =
                  item.regime === 'AGGRESSIVE_ACCUMULATION'
                    ? 'text-emerald-400'
                    : item.regime === 'SHORT_SQUEEZE'
                    ? 'text-accent'
                    : item.regime === 'LONG_UNWINDING'
                    ? 'text-rose-400'
                    : 'text-sky-400';

                return (
                  <div
                    key={item.symbol}
                    className="bg-surface-card border border-line rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-semibold text-sm text-ink-primary">{item.symbol}</span>
                          <span className={`text-[11px] font-mono font-semibold ${regimeColor}`}>
                            · {item.regime.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                          Confidence {item.signalConfidence}% · Bias {item.institutionalBias}
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-semibold text-ink-primary">${item.lastPrice.toLocaleString()}</div>
                        <div className={`text-xs ${item.priceChange24hPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {item.priceChange24hPct >= 0 ? '+' : ''}{item.priceChange24hPct}%
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 py-2.5 border-y border-line-subtle text-xs font-mono tabular-nums">
                      <div>
                        <span className="text-[10px] text-ink-muted block font-sans">Total OI</span>
                        <span className="font-semibold text-ink-primary">${(item.openInterestUsd / 1e6).toLocaleString()}M</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-ink-muted block font-sans">24h OI Change</span>
                        <span className={`font-semibold ${item.oiChange24hPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {item.oiChange24hPct >= 0 ? '+' : ''}{item.oiChange24hPct}%
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-ink-muted block font-sans">24h Taker CVD</span>
                        <span className={`font-semibold ${item.cvdDelta24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {item.cvdDelta24h >= 0 ? '+' : ''}${(item.cvdDelta24h / 1e6).toFixed(0)}M
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-ink-secondary leading-relaxed">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'BASIS_ARB' && (
          <div className="space-y-4">
            <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-ink-primary">
                  Delta-Neutral Spot-Perp Carry Screener
                </h2>
                <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                  Long spot + short perpetual baskets capturing cross-venue positive funding yields with zero net directional delta.
                </p>
              </div>
              {onOpenBasisHub && (
                <button
                  type="button"
                  onClick={onOpenBasisHub}
                  className="px-3 py-1.5 rounded-lg bg-accent text-black font-semibold text-xs hover:brightness-105 transition-all shrink-0"
                >
                  Open Calendar Basis & Term Hub
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {basisOpportunities.map((opp) => (
                <div key={opp.id} className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-semibold text-sm text-ink-primary">{opp.symbol} Basis Carry</span>
                        <span className="text-[11px] font-mono text-emerald-400">· {opp.riskRating} Risk</span>
                      </div>
                      <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                        Long {opp.spotVenue} / Short {opp.perpVenue}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-base font-semibold text-emerald-400">+{opp.annualizedCarryYield.toFixed(1)}%</div>
                      <div className="text-[10px] text-ink-muted font-sans">Annualized Yield</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 py-2.5 border-y border-line-subtle text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-[10px] text-ink-muted block font-sans">Basis Spread</span>
                      <span className="font-semibold text-sky-400">+{opp.basisSpreadBps} bps</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-ink-muted block font-sans">Spot / Perp</span>
                      <span className="font-semibold text-ink-primary">${opp.spotPrice} / ${opp.perpPrice}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-ink-muted block font-sans">Est. Monthly / $100K</span>
                      <span className="font-semibold text-emerald-400">+${opp.estMonthlyIncomePer100k}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                      Min Capital: ${opp.capitalRequiredUsd.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleExecuteArb(opp)}
                      className="px-3.5 py-1.5 rounded-lg bg-accent hover:brightness-105 text-black text-xs font-semibold transition-all"
                    >
                      Deploy Basket
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
