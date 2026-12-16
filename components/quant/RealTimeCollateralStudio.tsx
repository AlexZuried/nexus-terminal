import React, { useState, useEffect } from 'react';
import { realTimeCollateralService } from '../../services/quant/realTimeCollateralService';
import { soundService } from '../../services/system/soundService';
import { RealTimeCollateralState } from '../../types';

interface RealTimeCollateralStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const RealTimeCollateralStudio: React.FC<RealTimeCollateralStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<RealTimeCollateralState>(realTimeCollateralService.getState());
  const [activeTab, setActiveTab] = useState<'VENUES' | 'ASSETS' | 'ROUTES' | 'STRESS' | 'MATH'>('VENUES');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [rebalanceVenueId, setRebalanceVenueId] = useState('VENUE-DERIBIT-OPTIONS');
  const [rebalanceAmountUsd, setRebalanceAmountUsd] = useState<number>(10000000);
  const [rebalanceAsset, setRebalanceAsset] = useState('TBILL_BUIDL');

  useEffect(() => {
    const unsubscribe = realTimeCollateralService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const formatCurrency = (val: number) => {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}k`;
    return `$${val.toLocaleString()}`;
  };

  const handleExecuteRebalance = (e: React.FormEvent) => {
    e.preventDefault();
    const success = realTimeCollateralService.executeRebalance(
      rebalanceVenueId,
      Number(rebalanceAmountUsd),
      rebalanceAsset
    );
    if (success) {
      showToast(
        `Transferred ${formatCurrency(rebalanceAmountUsd)} of ${rebalanceAsset} to ${rebalanceVenueId}.`
      );
    }
  };

  const handleRunOptimization = () => {
    const res = realTimeCollateralService.runOptimizationSolver();
    showToast(
      `LP Solver solved: freed +${formatCurrency(res.freedUpCapitalUsd)} idle margin, yield +${formatCurrency(
        res.optimalYieldIncreaseUsd
      )}/yr.`
    );
  };

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col select-none overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated text-emerald-400 font-mono tabular-nums text-xs px-4 py-2.5 rounded-lg shadow-xl border border-emerald-500/40 flex items-center gap-3">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-ink-muted hover:text-ink-primary whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Standalone Header */}
      {!embedded && (
        <header className="shrink-0 border-b border-line-subtle bg-surface-elevated px-4 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-base text-ink-primary tracking-tight">
              Real-Time Cross-Margin Optimizer & Collateral Mesh
            </h1>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Cross-Venue Margin Mobility · Yield-Bearing Collateral Routing · Linear Programming Haircut Optimization
            </p>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums text-xs flex-wrap">
            <div>
              <span className="text-[10px] font-sans text-ink-muted block">PLEDGED</span>
              <span className="font-semibold text-ink-primary">{formatCurrency(state.totalCollateralPledgedUsd)}</span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-ink-muted block">EXCESS LIQ</span>
              <span className="font-semibold text-emerald-400">+{formatCurrency(state.netExcessLiquidityUsd)}</span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-ink-muted block">HEALTH</span>
              <span className="font-semibold text-sky-400">{state.systemicMarginHealthPct.toFixed(1)}%</span>
            </div>
            <div>
              <span className="text-[10px] font-sans text-ink-muted block">MARGIN YIELD</span>
              <span className="font-semibold text-accent">{formatCurrency(state.annualizedYieldEarnedOnMarginUsd)}/yr</span>
            </div>

            <div className="flex items-center gap-2 font-sans">
              <button
                type="button"
                onClick={handleRunOptimization}
                className="px-3 py-1.5 bg-accent hover:opacity-90 text-black rounded-lg text-xs font-semibold transition-opacity whitespace-nowrap shrink-0"
              >
                Solve LP Optimum
              </button>

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-secondary rounded-lg text-xs border border-line whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}
              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary rounded-lg text-xs border border-line whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* 2. Navigation Tabs */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/60 px-4 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar text-xs">
        <div className="flex items-center gap-5">
          {[
            { id: 'VENUES', label: `Venue Obligations (${state.venueObligations.length})` },
            { id: 'ASSETS', label: `Collateral Tiers (${state.assetTiers.length})` },
            { id: 'ROUTES', label: 'Allocation Routes' },
            { id: 'STRESS', label: 'Shock Scenarios' },
            { id: 'MATH', label: 'LP Solver Spec' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setActiveTab(tab.id as typeof activeTab);
                }}
                className={`py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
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
              Yield: <strong className="text-accent">{formatCurrency(state.annualizedYieldEarnedOnMarginUsd)}/yr</strong>
            </span>
            <button
              type="button"
              onClick={handleRunOptimization}
              className="px-2.5 py-1 bg-accent hover:opacity-90 text-black rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-opacity"
            >
              Solve LP Optimum
            </button>
          </div>
        )}
      </div>

      {/* 3. Main Content */}
      <main className="flex-1 p-4 overflow-y-auto custom-scrollbar">
        {activeTab === 'VENUES' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-surface-card border border-line-subtle rounded-xl p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Cross-Venue Initial & Variation Margin Blotter
                </h3>
                <span className="text-[11px] font-mono text-ink-muted">
                  {state.venueObligations.length} Clearing Venues · Live MTM
                </span>
              </div>

              <div className="space-y-3 font-mono tabular-nums text-xs">
                {state.venueObligations.map((venue) => {
                  const isSelected = state.selectedVenueId === venue.venueId;
                  return (
                    <div
                      key={venue.venueId}
                      onClick={() => {
                        soundService.playClick();
                        realTimeCollateralService.selectVenue(venue.venueId);
                        setRebalanceVenueId(venue.venueId);
                      }}
                      className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-surface-elevated border-accent/60'
                          : 'bg-surface-primary/60 border-line-subtle hover:border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-sans font-semibold text-ink-primary text-sm">
                              {venue.venueName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                venue.status === 'SAFE'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : venue.status === 'WARNING'
                                  ? 'bg-accent-soft text-accent'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {venue.status} ({venue.marginHealthRatioPct.toFixed(1)}%)
                            </span>
                          </div>
                          <span className="text-[10px] text-ink-muted">{venue.venueType}</span>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-semibold text-ink-primary">
                            Pledged: {formatCurrency(venue.collateralPledgedUsd)}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            Required IM: {formatCurrency(venue.initialMarginRequiredUsd)}
                          </div>
                        </div>
                      </div>

                      <div className="my-2 w-full h-1.5 rounded bg-surface-elevated overflow-hidden">
                        <div
                          className={`h-full ${
                            venue.marginHealthRatioPct < 112 ? 'bg-accent' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.min(100, (venue.marginHealthRatioPct / 150) * 100)}%` }}
                        />
                      </div>

                      <div className="pt-2 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span>
                          VM PnL:{' '}
                          <strong className={venue.variationMarginPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {venue.variationMarginPnlUsd >= 0 ? '+' : ''}
                            {formatCurrency(venue.variationMarginPnlUsd)}
                          </strong>
                        </span>
                        <span>
                          Liquidation Buffer:{' '}
                          <strong className="text-ink-primary">{formatCurrency(venue.liquidationBufferUsd)}</strong>
                        </span>
                        <span className="text-sky-400">Maint Margin: {formatCurrency(venue.maintenanceMarginUsd)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between font-mono tabular-nums text-xs">
              <div>
                <h3 className="font-sans font-semibold text-ink-primary uppercase tracking-wider pb-3 border-b border-line-subtle mb-3 text-xs">
                  Dispatch Margin Rebalance Route
                </h3>
                <p className="font-sans text-[11px] text-ink-muted mb-4 leading-relaxed">
                  Route unencumbered yield-bearing collateral (BUIDL T-Bills or Staked ETH) to under-margined venues without unwinding positions.
                </p>

                <form onSubmit={handleExecuteRebalance} className="space-y-3">
                  <div>
                    <label className="font-sans text-ink-muted text-[10px] uppercase font-semibold block mb-1">
                      Target Margin Venue
                    </label>
                    <select
                      value={rebalanceVenueId}
                      onChange={(e) => setRebalanceVenueId(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                    >
                      {state.venueObligations.map((v) => (
                        <option key={v.venueId} value={v.venueId}>
                          {v.venueName} ({v.marginHealthRatioPct.toFixed(1)}%)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-sans text-ink-muted text-[10px] uppercase font-semibold block mb-1">
                      Collateral Asset Tranche
                    </label>
                    <select
                      value={rebalanceAsset}
                      onChange={(e) => setRebalanceAsset(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                    >
                      {state.assetTiers.map((a) => (
                        <option key={a.symbol} value={a.symbol}>
                          {a.symbol} · {a.name} ({a.yieldApyPct}% APY, {a.baseHaircutPct}% HC)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-sans text-ink-muted text-[10px] uppercase font-semibold block mb-1">
                      Rebalance Notional (USD)
                    </label>
                    <input
                      type="number"
                      step="1000000"
                      value={rebalanceAmountUsd}
                      onChange={(e) => setRebalanceAmountUsd(Number(e.target.value))}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-semibold font-mono focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle space-y-1.5 text-[11px]">
                    <div className="flex justify-between text-ink-muted">
                      <span>Effective Collateral Credit</span>
                      <span className="text-emerald-400 font-semibold">
                        {formatCurrency(rebalanceAmountUsd * 0.985)}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Annualized Yield Retained</span>
                      <span className="text-accent font-semibold">~4.95% APY</span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Mobility Latency</span>
                      <span className="text-sky-400 font-semibold">&lt; 1.2s</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-sans font-semibold rounded-lg transition-opacity mt-2 whitespace-nowrap shrink-0"
                  >
                    Dispatch Collateral Transfer
                  </button>
                </form>
              </div>

              <div className="mt-4 pt-3 border-t border-line-subtle font-sans text-[10px] text-ink-muted text-center">
                Automated Linear Optimization · Minimizes Cash Drag
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ASSETS' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 font-mono tabular-nums text-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
              <h3 className="font-sans font-semibold text-ink-primary text-xs uppercase tracking-wider">
                Eligible Collateral Asset Tiers & Haircuts
              </h3>
              <span className="text-[10px] text-ink-muted">{state.assetTiers.length} Multi-Asset Tranches</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.assetTiers.map((asset) => (
                <div key={asset.symbol} className="p-3.5 bg-surface-elevated border border-line-subtle rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-sans font-semibold text-ink-primary text-xs">{asset.name}</span>
                    <span className="text-[10px] bg-accent-soft text-accent px-1.5 py-0.5 rounded font-semibold">
                      {asset.symbol}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] text-ink-muted">
                    <div>
                      Type: <span className="text-ink-primary">{asset.type}</span>
                    </div>
                    <div>
                      Base Haircut: <span className="text-rose-400 font-semibold">{asset.baseHaircutPct}%</span>
                    </div>
                    <div>
                      Yield APY: <span className="text-emerald-400 font-semibold">{asset.yieldApyPct}% APY</span>
                    </div>
                    <div>
                      Total Pledged:{' '}
                      <span className="text-ink-primary font-semibold">{formatCurrency(asset.totalPledgedUsd)}</span>
                    </div>
                    <div>
                      Unencumbered Buffer:{' '}
                      <span className="text-sky-400 font-semibold">
                        {formatCurrency(asset.availableUnencumberedUsd)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-line-subtle flex justify-between text-[10px] text-ink-muted">
                    <span>Limit: {formatCurrency(asset.concentrationLimitUsd)}</span>
                    <span>Cap: {asset.rehypothecationCapPct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ROUTES' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 font-mono tabular-nums text-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
              <h3 className="font-sans font-semibold text-ink-primary text-xs uppercase tracking-wider">
                Active Real-Time Collateral Allocation Pipelines
              </h3>
              <span className="text-[10px] text-ink-muted">{state.activeRoutes.length} Live Flows</span>
            </div>

            <div className="space-y-2.5">
              {state.activeRoutes.map((route) => (
                <div
                  key={route.id}
                  className="p-3 bg-surface-elevated border border-line-subtle rounded-lg flex items-center justify-between flex-wrap gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-ink-primary">{route.id}</span>
                      <span className="text-[10px] text-accent font-semibold">{route.sourceAsset}</span>
                      <span className="text-ink-muted">-&gt;</span>
                      <span className="text-[11px] text-ink-secondary font-semibold">{route.targetVenue}</span>
                      <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded font-semibold">
                        {route.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted mt-1">
                      Notional: <strong className="text-ink-primary">{formatCurrency(route.notionalUsd)}</strong> · Effective:{' '}
                      <strong className="text-emerald-400">{formatCurrency(route.effectiveCollateralValueUsd)}</strong> (HC:{' '}
                      {route.haircutAppliedPct}%)
                    </div>
                  </div>

                  <span className="text-[10px] text-accent font-semibold bg-accent-soft border border-accent/30 px-2 py-1 rounded whitespace-nowrap shrink-0">
                    Yield Drag Saved: +{route.yieldDragReductionBps} bps
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'STRESS' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 font-mono tabular-nums text-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
              <h3 className="font-sans font-semibold text-ink-primary text-xs uppercase tracking-wider">
                Multi-Venue Margin Stress Scenarios
              </h3>
              <span className="text-[10px] bg-rose-500/15 text-rose-300 px-2 py-0.5 rounded font-semibold">
                TAIL RISK MODEL
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {state.optimizationScenarios.map((scen) => (
                <div key={scen.id} className="p-4 bg-surface-elevated border border-line-subtle rounded-xl space-y-3">
                  <div className="font-sans font-semibold text-ink-primary text-xs">{scen.name}</div>
                  <p className="font-sans text-[11px] text-ink-muted leading-relaxed">{scen.description}</p>

                  <div className="space-y-1.5 pt-2 border-t border-line-subtle text-[11px]">
                    <div className="flex justify-between text-ink-muted">
                      <span>BTC / ETH Shock</span>
                      <span className="text-rose-400 font-semibold">
                        {scen.marketShockBtcPct}% / {scen.marketShockEthPct}%
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>IV Volatility Spike</span>
                      <span className="text-accent font-semibold">+{scen.volatilitySpikePct}% IV</span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Post-Shock IM Req</span>
                      <span className="text-ink-primary font-semibold">
                        {formatCurrency(scen.postShockImRequirementUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Remaining Buffer</span>
                      <span className="text-emerald-400 font-semibold">
                        +{formatCurrency(scen.postShockBufferUsd)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        `Applied ${scen.name}. Remaining capital buffer: +${formatCurrency(
                          scen.postShockBufferUsd
                        )}.`
                      )
                    }
                    className="w-full py-1.5 bg-surface-card hover:bg-rose-500/20 text-rose-300 rounded-lg border border-rose-500/30 transition-colors text-center font-sans font-semibold whitespace-nowrap shrink-0"
                  >
                    Simulate Scenario
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'MATH' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
              <div className="text-accent font-sans font-semibold uppercase tracking-wider">
                Collateral Mobility Linear Programming Objective
              </div>
              <p className="font-sans text-ink-secondary leading-relaxed">
                Allocates collateral asset tranches across venues to maximize earned yield while enforcing haircut and margin safety constraints:
              </p>
              <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-emerald-400 font-semibold">
                max SUM(i,j) x[i,j] * Y[i] - SUM(i,j) x[i,j] * h[i]
              </div>
              <p className="font-sans text-ink-muted text-[11px]">
                Subject to venue IM coverage SUM(i) x[i,j](1 - h[i]) &gt;= IM[j] and concentration limits SUM(j) x[i,j] &lt;= C[i].
              </p>
            </div>

            <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
              <div className="text-sky-400 font-sans font-semibold uppercase tracking-wider">
                Yield-Bearing Cash Rehypothecation Ratio
              </div>
              <p className="font-sans text-ink-secondary leading-relaxed">
                Replaces non-yielding USD cash collateral with tokenized T-Bills (BUIDL) and staked ETH while maintaining zero directional delta exposure:
              </p>
              <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle text-sky-300 font-semibold">
                Carry Gain = SUM Pledged[i] * APY[i] = +$14.28M / year
              </div>
              <p className="font-sans text-ink-muted text-[11px]">
                Preserves instant cross-venue margin mobility across Deribit, CME, Binance, and CCP clearing.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
