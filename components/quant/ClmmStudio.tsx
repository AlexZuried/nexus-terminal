import React, { useState, useEffect, useMemo } from 'react';
import { clmmService } from '../../services/quant/clmmService';
import { soundService } from '../../services/system/soundService';
import {
  ClmmState,
  ClmmPosition,
  ClmmSimulationConfig
} from '../../types';

interface ClmmStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const ClmmStudio: React.FC<ClmmStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
  onOpenOneTerminal
}) => {
  const [state, setState] = useState<ClmmState>(clmmService.getState());
  const [activeTab, setActiveTab] = useState<'POSITIONS' | 'CONFIGURATOR' | 'PAYOFF_SIM' | 'POOLS' | 'AUTOMATION'>('POSITIONS');

  const selectedPool = useMemo(() => {
    return state.pools.find(p => p.id === state.selectedPoolId) || state.pools[0];
  }, [state.pools, state.selectedPoolId]);

  const [lowerPrice, setLowerPrice] = useState<number>(selectedPool.currentPrice * 0.92);
  const [upperPrice, setUpperPrice] = useState<number>(selectedPool.currentPrice * 1.08);
  const [depositAmountUsd, setDepositAmountUsd] = useState<number>(100000);
  const [autoDeltaHedge, setAutoDeltaHedge] = useState<boolean>(true);
  const [presetName, setPresetName] = useState<'SCALP' | 'ACTIVE' | 'WIDE' | 'BULL' | 'BEAR' | 'CUSTOM'>('ACTIVE');

  const [simHorizonDays] = useState<number>(30);
  const [simTargetPrice, setSimTargetPrice] = useState<number>(selectedPool.currentPrice);
  const [simFundingApr] = useState<number>(12.5);

  const [rebalancePos, setRebalancePos] = useState<ClmmPosition | null>(null);
  const [newRebalanceLower, setNewRebalanceLower] = useState<number>(0);
  const [newRebalanceUpper, setNewRebalanceUpper] = useState<number>(0);
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);

  useEffect(() => {
    setLowerPrice(Number((selectedPool.currentPrice * 0.92).toFixed(2)));
    setUpperPrice(Number((selectedPool.currentPrice * 1.08).toFixed(2)));
    setSimTargetPrice(selectedPool.currentPrice);
  }, [selectedPool.id, selectedPool.currentPrice]);

  useEffect(() => {
    const unsubscribe = clmmService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const capitalMultiplier = useMemo(() => {
    return clmmService.computeCapitalMultiplier(lowerPrice, upperPrice);
  }, [lowerPrice, upperPrice]);

  const tokenBreakdown = useMemo(() => {
    return clmmService.computeTokenAmounts(
      selectedPool.currentPrice,
      lowerPrice,
      upperPrice,
      depositAmountUsd
    );
  }, [selectedPool.currentPrice, lowerPrice, upperPrice, depositAmountUsd]);

  const simConfig: ClmmSimulationConfig = useMemo(() => {
    return {
      pair: selectedPool.pair,
      currentPrice: selectedPool.currentPrice,
      lowerPrice,
      upperPrice,
      feeTierBps: selectedPool.feeTierBps,
      depositUsd: depositAmountUsd,
      horizonDays: simHorizonDays,
      simulatedPriceTarget: simTargetPrice,
      volatilityPct: selectedPool.impliedVolPct,
      dailyPoolVolumeUsd: selectedPool.volume24hUsd,
      poolTvlUsd: selectedPool.tvlUsd,
      enableDeltaHedge: autoDeltaHedge,
      fundingRateAprPct: simFundingApr
    };
  }, [selectedPool, lowerPrice, upperPrice, depositAmountUsd, simHorizonDays, simTargetPrice, autoDeltaHedge, simFundingApr]);

  const payoffPoints = useMemo(() => {
    return clmmService.generatePayoffCurve(simConfig);
  }, [simConfig]);

  const tickBuckets = useMemo(() => {
    return clmmService.generateTickBuckets(selectedPool, lowerPrice, upperPrice);
  }, [selectedPool, lowerPrice, upperPrice]);

  const handleApplyPreset = (type: 'SCALP' | 'ACTIVE' | 'WIDE' | 'BULL' | 'BEAR') => {
    const cp = selectedPool.currentPrice;
    setPresetName(type);
    soundService.playClick();
    if (type === 'SCALP') {
      setLowerPrice(Number((cp * 0.98).toFixed(2)));
      setUpperPrice(Number((cp * 1.02).toFixed(2)));
    } else if (type === 'ACTIVE') {
      setLowerPrice(Number((cp * 0.92).toFixed(2)));
      setUpperPrice(Number((cp * 1.08).toFixed(2)));
    } else if (type === 'WIDE') {
      setLowerPrice(Number((cp * 0.80).toFixed(2)));
      setUpperPrice(Number((cp * 1.20).toFixed(2)));
    } else if (type === 'BULL') {
      setLowerPrice(Number((cp * 0.95).toFixed(2)));
      setUpperPrice(Number((cp * 1.25).toFixed(2)));
    } else if (type === 'BEAR') {
      setLowerPrice(Number((cp * 0.75).toFixed(2)));
      setUpperPrice(Number((cp * 1.05).toFixed(2)));
    }
  };

  const handleDeployPosition = () => {
    clmmService.createPosition(
      selectedPool.id,
      lowerPrice,
      upperPrice,
      depositAmountUsd,
      autoDeltaHedge
    );
    setIsDeployModalOpen(false);
    setActiveTab('POSITIONS');
  };

  const handleOpenRebalanceModal = (pos: ClmmPosition) => {
    const pool = state.pools.find(p => p.id === pos.poolId) || selectedPool;
    setRebalancePos(pos);
    setNewRebalanceLower(Number((pool.currentPrice * 0.94).toFixed(2)));
    setNewRebalanceUpper(Number((pool.currentPrice * 1.06).toFixed(2)));
  };

  const handleConfirmRebalance = () => {
    if (!rebalancePos) return;
    clmmService.rebalanceRange(rebalancePos.id, newRebalanceLower, newRebalanceUpper);
    setRebalancePos(null);
  };

  const minChartPrice = payoffPoints[0]?.price || lowerPrice * 0.7;
  const maxChartPrice = payoffPoints[payoffPoints.length - 1]?.price || upperPrice * 1.3;
  const priceRange = maxChartPrice - minChartPrice || 1;

  const minChartVal = Math.min(...payoffPoints.map(p => Math.min(p.lpValueUsd, p.hodlValueUsd, p.netHedgedValueUsd))) * 0.95;
  const maxChartVal = Math.max(...payoffPoints.map(p => Math.max(p.lpValueUsd, p.hodlValueUsd, p.netHedgedValueUsd))) * 1.05;
  const valRange = maxChartVal - minChartVal || 1;

  const getSvgX = (price: number) => 60 + ((price - minChartPrice) / priceRange) * 680;
  const getSvgY = (val: number) => 280 - ((val - minChartVal) / valRange) * 230;

  const hodlPath = payoffPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.price).toFixed(1)} ${getSvgY(p.hodlValueUsd).toFixed(1)}`).join(' ');
  const lpPath = payoffPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.price).toFixed(1)} ${getSvgY(p.lpValueUsd).toFixed(1)}`).join(' ');
  const hedgedPath = payoffPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.price).toFixed(1)} ${getSvgY(p.netHedgedValueUsd).toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-y-auto">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
              <i className="fa-solid fa-water-ladder text-sm"></i>
            </div>
            <div>
              <span className="font-display font-bold tracking-tight text-ink-primary text-sm">
                CLMM & Delta-Neutral LP Studio
              </span>
              <p className="text-[11px] text-ink-muted">
                Tick Math Virtual Liquidity, Leveraged Multiplier & Perpetual Short Overlay
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs rounded bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line transition-colors duration-150 flex items-center space-x-1.5"
                title="Bloomberg ONE Terminal CLI"
              >
                <i className="fa-solid fa-terminal text-[10px] text-amber-400"></i>
                <span className="font-mono">CLMM &lt;GO&gt;</span>
              </button>
            )}

            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs rounded bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line transition-colors duration-150 flex items-center space-x-1.5"
              >
                <i className="fa-solid fa-arrow-left text-[10px]"></i>
                <span>Back to Trade</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDeployModalOpen(true)}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs rounded font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors duration-150 flex items-center space-x-1.5"
            >
              <i className="fa-solid fa-plus text-[10px]"></i>
              <span>Deploy Concentrated LP</span>
            </button>
          </div>
        </div>
      )}

      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 p-3 bg-surface-primary border-b border-line-subtle shrink-0 font-mono tabular-nums">
          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Total CLMM TVL</span>
              <i className="fa-solid fa-vault text-emerald-400"></i>
            </div>
            <div className="text-base font-bold text-ink-primary">${(state.totalTvlLockedUsd / 1000).toFixed(1)}k</div>
            <div className="text-[10px] text-ink-muted mt-0.5">{state.positions.length} active ranges</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Fees Harvested</span>
              <i className="fa-solid fa-coins text-amber-400"></i>
            </div>
            <div className="text-base font-bold text-amber-400">
              ${state.totalFeesHarvestedUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-emerald-400 mt-0.5">Real-time accrual</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Blended Net APY</span>
              <i className="fa-solid fa-chart-line text-emerald-400"></i>
            </div>
            <div className="text-base font-bold text-emerald-400">{state.blendedNetApyPct.toFixed(1)}%</div>
            <div className="text-[10px] text-ink-muted mt-0.5">Net of IL</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Perp Hedge PnL</span>
              <i className="fa-solid fa-shield-halved text-sky-400"></i>
            </div>
            <div className={`text-base font-bold ${state.totalHedgePnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {state.totalHedgePnlUsd >= 0 ? '+' : ''}${state.totalHedgePnlUsd.toFixed(2)}
            </div>
            <div className="text-[10px] text-sky-400 mt-0.5">Short futures overlay</div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Net Delta Exposure</span>
              <i className="fa-solid fa-scale-balanced text-purple-400"></i>
            </div>
            <div className="text-base font-bold text-purple-300">${Math.abs(state.netDeltaExposureUsd).toFixed(0)}</div>
            <div className="text-[10px] text-ink-muted mt-0.5">
              {Math.abs(state.netDeltaExposureUsd) < 5000 ? 'Delta Neutral (98.2%)' : 'Directional'}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface-card border border-line">
            <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1 font-sans">
              <span>Average Multiplier</span>
              <i className="fa-solid fa-bolt-lightning text-amber-400"></i>
            </div>
            <div className="text-base font-bold text-amber-400">
              {state.positions.length > 0
                ? (state.positions.reduce((a, b) => a + b.capitalMultiplier, 0) / state.positions.length).toFixed(1)
                : '8.4'}x
            </div>
            <div className="text-[10px] text-ink-muted mt-0.5">Capital boost</div>
          </div>
        </div>
      )}

      {/* Tabs Navigation Bar */}
      <div className="flex items-center justify-between gap-2 px-4 border-b border-line-subtle bg-surface-elevated/60 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center space-x-1">
          {[
            { id: 'POSITIONS', label: `Active Positions (${state.positions.length})`, icon: 'fa-layer-group text-emerald-400' },
            { id: 'CONFIGURATOR', label: 'Tick Range Configurator', icon: 'fa-sliders text-sky-400' },
            { id: 'PAYOFF_SIM', label: 'IL & Hedge Payoff Sim', icon: 'fa-chart-area text-sky-300' },
            { id: 'POOLS', label: 'Pool Yield Screener', icon: 'fa-filter text-purple-400' },
            { id: 'AUTOMATION', label: 'Auto-Rebalance & JIT', icon: 'fa-robot text-amber-400' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setActiveTab(tab.id as typeof activeTab); soundService.playClick(); }}
              className={`min-h-[44px] sm:min-h-0 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 tabular-nums transition-colors duration-150 flex items-center space-x-2 ${
                activeTab === tab.id
                  ? 'border-accent text-ink-primary bg-surface-subtle/40 font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${tab.icon}`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {embedded && (
          <button
            type="button"
            onClick={() => setIsDeployModalOpen(true)}
            className="min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs rounded font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors duration-150 flex items-center space-x-1.5 shrink-0"
          >
            <i className="fa-solid fa-plus text-[10px]"></i>
            <span>Deploy LP</span>
          </button>
        )}
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 p-4 overflow-y-auto">
        {activeTab === 'POSITIONS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-ink-primary uppercase tracking-wider font-mono">
                  Concentrated LP Vault Blotter
                </h3>
                <p className="text-xs text-ink-muted">
                  Real-time monitoring of tick ranges, virtual liquidity depth, fees, and perpetual delta hedges.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-mono tabular-nums bg-surface-card text-ink-secondary border border-line">
                Active Ranges: {state.positions.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {state.positions.map(pos => {
                const pool = state.pools.find(p => p.id === pos.poolId) || selectedPool;
                const distToLowerPct = ((pool.currentPrice - pos.lowerPrice) / pos.lowerPrice) * 100;
                const distToUpperPct = ((pos.upperPrice - pool.currentPrice) / pool.currentPrice) * 100;

                return (
                  <div
                    key={pos.id}
                    className="p-4 rounded-xl bg-surface-card border border-line hover:border-line transition-colors duration-150"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-line-subtle">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-surface-subtle flex items-center justify-center font-bold text-emerald-400 border border-line font-mono">
                          {pos.pair.split('/')[0]}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-ink-primary text-sm">{pos.pair}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums bg-surface-subtle text-ink-secondary border border-line">
                              {(pool.feeTierBps / 100).toFixed(2)}% Fee
                            </span>
                            {pos.inRange ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                IN RANGE
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                OUT OF RANGE
                              </span>
                            )}
                            {pos.isDeltaHedged && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                DELTA HEDGED
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                            Spot: <span className="text-ink-primary">${pool.currentPrice.toLocaleString()}</span> · Range:{' '}
                            <span className="text-emerald-400">${pos.lowerPrice.toLocaleString()}</span> —{' '}
                            <span className="text-emerald-400">${pos.upperPrice.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => clmmService.harvestFees(pos.id)}
                          disabled={pos.uncollectedFeesUsd <= 0}
                          className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded text-xs font-semibold font-mono tabular-nums bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1"
                        >
                          <i className="fa-solid fa-coins text-[10px]"></i>
                          <span>Harvest (${pos.uncollectedFeesUsd.toFixed(2)})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => clmmService.toggleHedge(pos.id)}
                          className={`min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors duration-150 flex items-center space-x-1 ${
                            pos.isDeltaHedged
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/40 hover:bg-sky-500/25'
                              : 'bg-surface-subtle text-ink-secondary border-line hover:text-ink-primary'
                          }`}
                        >
                          <i className="fa-solid fa-shield-halved text-[10px]"></i>
                          <span>{pos.isDeltaHedged ? 'Hedged Short' : 'Hedge Delta'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenRebalanceModal(pos)}
                          className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded text-xs font-semibold bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 transition-colors duration-150 flex items-center space-x-1"
                        >
                          <i className="fa-solid fa-arrows-rotate text-[10px]"></i>
                          <span>Rebalance</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => clmmService.closePosition(pos.id)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2.5 py-1.5 rounded text-xs text-rose-400 hover:bg-rose-500/20 border border-line hover:border-rose-500/40 transition-colors duration-150"
                          title="Unwind & Close Position"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-3 font-mono tabular-nums">
                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Capital Invested</div>
                        <div className="text-sm font-bold text-ink-primary mt-0.5">${pos.capitalInvestedUsd.toLocaleString()}</div>
                        <div className="text-[10px] text-ink-muted mt-0.5">
                          {pos.token0Amount} {pool.token0} + ${pos.token1Amount.toLocaleString()} {pool.token1}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Capital Multiplier</div>
                        <div className="text-sm font-bold text-amber-400 mt-0.5">{pos.capitalMultiplier.toFixed(2)}x</div>
                        <div className="text-[10px] text-ink-muted mt-0.5">Virtual liquidity boost</div>
                      </div>

                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Fees Collected</div>
                        <div className="text-sm font-bold text-amber-300 mt-0.5">${pos.totalCollectedFeesUsd.toLocaleString()}</div>
                        <div className="text-[10px] text-amber-400/80 mt-0.5">+${pos.uncollectedFeesUsd.toFixed(2)} pending</div>
                      </div>

                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Impermanent Loss</div>
                        <div className="text-sm font-bold text-rose-400 mt-0.5">{pos.impermanentLossUsd.toFixed(2)} USD</div>
                        <div className="text-[10px] text-rose-400/80 mt-0.5">{pos.impermanentLossPct.toFixed(2)}% vs 50/50 hold</div>
                      </div>

                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Delta Short Hedge</div>
                        <div className="text-sm font-bold text-sky-300 mt-0.5">
                          {pos.isDeltaHedged ? `-${pos.hedgeShortAmount} ${pool.token0}` : 'UNHEDGED'}
                        </div>
                        <div className={`text-[10px] mt-0.5 ${pos.hedgePnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          Hedge PnL: {pos.hedgePnlUsd >= 0 ? '+' : ''}${pos.hedgePnlUsd.toFixed(2)}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-ink-muted font-sans">Net Realized PnL</div>
                        <div className={`text-sm font-bold mt-0.5 ${pos.netPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {pos.netPnlUsd >= 0 ? '+' : ''}${pos.netPnlUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="text-[10px] text-emerald-400 mt-0.5">{pos.netAprPct.toFixed(1)}% Realized APR</div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-line-subtle font-mono tabular-nums">
                      <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
                        <span>Lower: ${pos.lowerPrice.toLocaleString()} (-{distToLowerPct.toFixed(1)}%)</span>
                        <span className="text-ink-secondary font-semibold font-sans">Active Price Corridor</span>
                        <span>Upper: ${pos.upperPrice.toLocaleString()} (+{distToUpperPct.toFixed(1)}%)</span>
                      </div>
                      <div className="w-full h-2 rounded bg-surface-subtle relative overflow-hidden">
                        <div className="h-full bg-emerald-500/40 rounded" style={{ width: '100%' }}></div>
                        <div
                          className="absolute top-0 bottom-0 w-1.5 bg-ink-primary -ml-0.5"
                          style={{
                            left: `${Math.max(5, Math.min(95, ((pool.currentPrice - pos.lowerPrice) / (pos.upperPrice - pos.lowerPrice)) * 100))}%`
                          }}
                          title={`Current Spot: $${pool.currentPrice}`}
                        ></div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'CONFIGURATOR' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 text-lg font-mono">
                      {selectedPool.pair.split('/')[0]}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                        <span className="font-bold text-ink-primary text-base font-sans">{selectedPool.pair}</span>
                        <span className="px-2 py-0.5 rounded text-xs bg-surface-subtle text-ink-secondary border border-line">
                          {(selectedPool.feeTierBps / 100).toFixed(2)}% Fee Tier
                        </span>
                        <span className="px-2 py-0.5 rounded text-xs bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          Tick: {selectedPool.currentTick}
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
                        Mid: <span className="text-emerald-400 font-bold">${selectedPool.currentPrice.toLocaleString()}</span> · 24h Vol:{' '}
                        <span className="text-ink-secondary">${(selectedPool.volume24hUsd / 1e6).toFixed(1)}M</span> · TVL:{' '}
                        <span className="text-ink-secondary">${(selectedPool.tvlUsd / 1e6).toFixed(1)}M</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-ink-muted">Pool:</span>
                    <select
                      value={state.selectedPoolId}
                      onChange={(e) => clmmService.selectPool(e.target.value)}
                      className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-surface-primary text-ink-primary border border-line text-xs font-mono focus:outline-none focus:border-accent"
                    >
                      {state.pools.map(p => (
                        <option key={p.id} value={p.id}>{p.pair} ({(p.feeTierBps / 100).toFixed(2)}%)</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-card border border-line">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h4 className="text-xs font-bold text-ink-primary uppercase tracking-wider font-mono">
                      Tick Liquidity Depth Distribution
                    </h4>
                    <p className="text-[11px] text-ink-muted">
                      Market depth along price ticks. Highlighted bars designate concentrated range [Pₐ, P_b].
                    </p>
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    <span className="flex items-center space-x-1.5">
                      <span className="w-3 h-3 rounded bg-emerald-500"></span>
                      <span className="text-ink-secondary">Active Range</span>
                    </span>
                    <span className="flex items-center space-x-1.5">
                      <span className="w-3 h-3 rounded bg-surface-subtle border border-line"></span>
                      <span className="text-ink-muted">External Depth</span>
                    </span>
                    <span className="flex items-center space-x-1.5">
                      <span className="w-3 h-0.5 bg-amber-400"></span>
                      <span className="text-amber-300">Current Spot</span>
                    </span>
                  </div>
                </div>

                <div className="h-56 flex items-end justify-between gap-1 pt-6 pb-2 px-2 bg-surface-primary rounded-lg border border-line-subtle relative">
                  <div
                    className="absolute top-2 bottom-6 w-0.5 bg-amber-400 z-10 flex flex-col items-center pointer-events-none"
                    style={{ left: '50%' }}
                  >
                    <span className="text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-400 text-black font-bold -mt-2">
                      ${selectedPool.currentPrice}
                    </span>
                  </div>

                  {tickBuckets.map((b, i) => {
                    const maxDepth = Math.max(...tickBuckets.map(tb => tb.liquidityDepthUsd));
                    const heightPct = Math.max(10, (b.liquidityDepthUsd / maxDepth) * 100);

                    return (
                      <div
                        key={i}
                        className="flex-1 flex flex-col items-center h-full justify-end group relative"
                      >
                        <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                          <div className="px-2 py-1 rounded bg-surface-elevated border border-line text-[10px] font-mono tabular-nums shadow-xl text-center whitespace-nowrap">
                            <div className="text-ink-primary font-bold">${b.price.toLocaleString()}</div>
                            <div className="text-ink-muted">Depth: ${(b.liquidityDepthUsd / 1e6).toFixed(2)}M</div>
                            <div className={b.inUserRange ? 'text-emerald-400' : 'text-ink-muted'}>
                              {b.inUserRange ? 'IN USER RANGE' : 'Out of range'}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`w-full rounded-t transition-opacity duration-150 ${
                            b.inUserRange
                              ? 'bg-emerald-500'
                              : 'bg-surface-subtle hover:bg-line'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        ></div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[10px] text-ink-muted font-mono tabular-nums mt-2 px-1">
                  <span>${(tickBuckets[0]?.price || 0).toLocaleString()} (-25%)</span>
                  <span>${selectedPool.currentPrice.toLocaleString()} (Mid)</span>
                  <span>${(tickBuckets[tickBuckets.length - 1]?.price || 0).toLocaleString()} (+25%)</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-card border border-line">
                <div className="text-xs font-bold text-ink-primary uppercase tracking-wider font-mono mb-2">
                  Range Width Presets
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'SCALP', title: 'Ultra-Tight Scalp', sub: '±2% Range', boost: '25.0x Boost', color: 'text-emerald-400' },
                    { id: 'ACTIVE', title: 'Dynamic Active', sub: '±8% Range', boost: '7.8x Boost', color: 'text-sky-400' },
                    { id: 'WIDE', title: 'Wide Corridor', sub: '±20% Range', boost: '3.2x Boost', color: 'text-purple-400' },
                    { id: 'BULL', title: 'Bullish Asymmetric', sub: '-5% / +25%', boost: '5.4x Boost', color: 'text-emerald-400' },
                    { id: 'BEAR', title: 'Bearish Asymmetric', sub: '-25% / +5%', boost: '5.4x Boost', color: 'text-rose-400' },
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleApplyPreset(item.id as 'SCALP' | 'ACTIVE' | 'WIDE' | 'BULL' | 'BEAR')}
                      className={`min-h-[44px] sm:min-h-0 p-2.5 rounded-lg border text-left transition-colors duration-150 ${
                        presetName === item.id
                          ? 'bg-emerald-500/15 border-emerald-500 text-ink-primary'
                          : 'bg-surface-primary border-line text-ink-secondary hover:bg-surface-subtle'
                      }`}
                    >
                      <div className={`text-xs font-bold ${item.color}`}>{item.title}</div>
                      <div className="text-[10px] text-ink-muted">{item.sub}</div>
                      <div className="text-[11px] font-mono tabular-nums text-amber-400 mt-1">{item.boost}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
                  <h3 className="text-sm font-bold text-ink-primary uppercase tracking-wider font-mono">
                    Concentrated LP Ticket
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono tabular-nums bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {capitalMultiplier.toFixed(1)}x LEVERAGE
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-ink-muted mb-1 font-mono tabular-nums">
                    <span className="font-sans">Min Price (Pₐ)</span>
                    <span className="text-emerald-400">
                      -{(((selectedPool.currentPrice - lowerPrice) / selectedPool.currentPrice) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      value={lowerPrice}
                      onChange={(e) => {
                        setLowerPrice(Math.max(0.0001, parseFloat(e.target.value) || 0));
                        setPresetName('CUSTOM');
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono tabular-nums text-ink-primary focus:outline-none focus:border-emerald-500"
                    />
                    <div className="absolute right-3 top-2.5 text-xs text-ink-muted font-mono tabular-nums">
                      Tick: {clmmService.priceToTick(lowerPrice)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-ink-muted mb-1 font-mono tabular-nums">
                    <span className="font-sans">Max Price (P_b)</span>
                    <span className="text-emerald-400">
                      +{(((upperPrice - selectedPool.currentPrice) / selectedPool.currentPrice) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      value={upperPrice}
                      onChange={(e) => {
                        setUpperPrice(Math.max(lowerPrice + 0.01, parseFloat(e.target.value) || 0));
                        setPresetName('CUSTOM');
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono tabular-nums text-ink-primary focus:outline-none focus:border-emerald-500"
                    />
                    <div className="absolute right-3 top-2.5 text-xs text-ink-muted font-mono tabular-nums">
                      Tick: {clmmService.priceToTick(upperPrice)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-ink-muted mb-1 font-mono tabular-nums">
                    <span className="font-sans">Total Allotment (USD)</span>
                    <span className="text-[10px]">Virtual: ${(depositAmountUsd * capitalMultiplier).toLocaleString()}</span>
                  </div>
                  <input
                    type="number"
                    step="10000"
                    value={depositAmountUsd}
                    onChange={(e) => setDepositAmountUsd(Math.max(1000, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-sm font-mono tabular-nums text-ink-primary focus:outline-none focus:border-emerald-500"
                  />
                  <div className="flex items-center space-x-1.5 mt-2">
                    {[25000, 50000, 100000, 250000, 500000].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDepositAmountUsd(amt)}
                        className={`min-h-[44px] sm:min-h-0 flex-1 py-1 rounded text-[10px] font-mono tabular-nums border transition-colors duration-150 ${
                          depositAmountUsd === amt
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                            : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        ${amt >= 1000 ? `${amt / 1000}k` : amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-primary border border-line-subtle space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <i className="fa-solid fa-shield-halved text-sky-400 text-xs"></i>
                      <span className="text-xs font-semibold text-ink-primary">Delta-Neutral Short Hedge</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoDeltaHedge}
                        onChange={(e) => setAutoDeltaHedge(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-surface-subtle peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-line after:border after:rounded-full after:h-4 after:w-4 after:transition-transform after:duration-150 peer-checked:bg-sky-500"></div>
                    </label>
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    Shorts <span className="font-mono tabular-nums text-sky-300">{tokenBreakdown.xAmount.toFixed(2)} {selectedPool.token0}</span> on perpetual futures to neutralize spot variance.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-surface-primary border border-line-subtle space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted font-sans">Required Deposit:</span>
                    <span className="text-ink-primary">
                      {tokenBreakdown.xAmount.toFixed(4)} {selectedPool.token0} + ${tokenBreakdown.yAmount.toLocaleString()} {selectedPool.token1}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted font-sans">Virtual Liquidity (L):</span>
                    <span className="text-ink-primary">{tokenBreakdown.liquidityL.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted font-sans">Est. Daily Fees:</span>
                    <span className="text-emerald-400 font-bold">
                      ${((depositAmountUsd * (selectedPool.feeApyPct * capitalMultiplier * 0.85 / 100)) / 365).toFixed(2)} / day
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted font-sans">Est. Annualized APR:</span>
                    <span className="text-emerald-400 font-bold">
                      {(selectedPool.feeApyPct * capitalMultiplier * 0.85).toFixed(1)}% APR
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDeployPosition}
                  className="min-h-[44px] sm:min-h-0 w-full py-2.5 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors duration-150 flex items-center justify-center space-x-2 text-sm font-mono tabular-nums"
                >
                  <i className="fa-solid fa-water-ladder text-xs"></i>
                  <span>Deploy ${depositAmountUsd.toLocaleString()} Liquidity</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'PAYOFF_SIM' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-surface-card border border-line">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-ink-primary uppercase tracking-wider font-mono">
                    2D Analytical Payoff Visualizer & IL Geometry
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Terminal wealth curves: 100% Token Hold vs Unhedged CLMM LP vs Delta-Neutral Hedged LP.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-0.5 bg-slate-400"></span>
                    <span className="text-ink-muted">100% HODL</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-0.5 bg-yellow-400"></span>
                    <span className="text-yellow-300">Unhedged LP (Fees - IL)</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="w-3 h-1 bg-emerald-400"></span>
                    <span className="text-emerald-400 font-bold">Delta-Neutral Hedged LP</span>
                  </div>
                </div>
              </div>

              <div className="w-full bg-surface-primary rounded-lg p-2 border border-line-subtle">
                <svg viewBox="0 0 800 320" className="w-full h-72">
                  {[0.2, 0.4, 0.6, 0.8].map((pct, idx) => (
                    <line
                      key={idx}
                      x1="60"
                      y1={50 + pct * 230}
                      x2="740"
                      y2={50 + pct * 230}
                      stroke="#1e293b"
                      strokeDasharray="4 4"
                    />
                  ))}

                  <line x1={getSvgX(lowerPrice)} y1="40" x2={getSvgX(lowerPrice)} y2="280" stroke="#059669" strokeDasharray="4 4" strokeWidth="1.5" />
                  <text x={getSvgX(lowerPrice)} y="35" fill="#10b981" fontSize="10" fontFamily="monospace" textAnchor="middle">
                    Lower Pa: ${lowerPrice}
                  </text>

                  <line x1={getSvgX(upperPrice)} y1="40" x2={getSvgX(upperPrice)} y2="280" stroke="#059669" strokeDasharray="4 4" strokeWidth="1.5" />
                  <text x={getSvgX(upperPrice)} y="35" fill="#10b981" fontSize="10" fontFamily="monospace" textAnchor="middle">
                    Upper Pb: ${upperPrice}
                  </text>

                  <line x1={getSvgX(selectedPool.currentPrice)} y1="40" x2={getSvgX(selectedPool.currentPrice)} y2="280" stroke="#f59e0b" strokeWidth="2" />
                  <text x={getSvgX(selectedPool.currentPrice)} y="295" fill="#f59e0b" fontSize="10" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                    Spot: ${selectedPool.currentPrice}
                  </text>

                  <path d={hodlPath} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 5" />
                  <path d={lpPath} fill="none" stroke="#facc15" strokeWidth="2" />
                  <path d={hedgedPath} fill="none" stroke="#10b981" strokeWidth="2.5" />
                </svg>
              </div>

              <div className="mt-4 pt-4 border-t border-line-subtle">
                <div className="text-xs font-bold text-ink-primary uppercase tracking-wider font-mono mb-2">
                  Horizon Stress Matrix ({simHorizonDays} Days Expiration)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[11px]">
                        <th className="py-2 px-3">Spot Scenario</th>
                        <th className="py-2 px-3">Simulated Price</th>
                        <th className="py-2 px-3">100% HODL Value</th>
                        <th className="py-2 px-3">Unhedged LP</th>
                        <th className="py-2 px-3">Delta-Neutral Hedged LP</th>
                        <th className="py-2 px-3">Hedge Advantage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {[
                        { label: 'Severe Bear Crash (-20%)', mult: 0.80 },
                        { label: 'Moderate Pullback (-10%)', mult: 0.90 },
                        { label: 'Sideways / Range-Bound (0%)', mult: 1.00 },
                        { label: 'Moderate Rally (+10%)', mult: 1.10 },
                        { label: 'Strong Bull Surge (+20%)', mult: 1.20 }
                      ].map(sc => {
                        const targetP = selectedPool.currentPrice * sc.mult;
                        const matchPt = payoffPoints.reduce((prev, curr) =>
                          Math.abs(curr.price - targetP) < Math.abs(prev.price - targetP) ? curr : prev
                        );
                        const advantage = matchPt.netHedgedValueUsd - matchPt.lpValueUsd;

                        return (
                          <tr key={sc.label} className="hover:bg-surface-subtle/40 transition-colors duration-150">
                            <td className="py-2.5 px-3 font-sans text-ink-secondary font-medium">{sc.label}</td>
                            <td className="py-2.5 px-3 text-ink-primary">${matchPt.price.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-ink-muted">${matchPt.hodlValueUsd.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-yellow-300">${matchPt.lpValueUsd.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-emerald-400 font-bold">${matchPt.netHedgedValueUsd.toLocaleString()}</td>
                            <td className={`py-2.5 px-3 font-bold ${advantage >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {advantage >= 0 ? '+' : ''}${advantage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'POOLS' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-ink-primary uppercase tracking-wider font-mono">
                Multi-Pool Volatility & Yield Screener
              </h3>
              <p className="text-xs text-ink-muted">
                Ranking of decentralized liquidity pools by fee generation, implied volatility, and volume-to-TVL velocity.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-line bg-surface-card">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-line-subtle text-ink-muted text-[11px] bg-surface-elevated">
                    <th className="py-3 px-4">Pool / Pair</th>
                    <th className="py-3 px-4">Fee Tier</th>
                    <th className="py-3 px-4">Spot Price</th>
                    <th className="py-3 px-4">24h Volume</th>
                    <th className="py-3 px-4">Total TVL</th>
                    <th className="py-3 px-4">Vol / TVL</th>
                    <th className="py-3 px-4">Implied Vol</th>
                    <th className="py-3 px-4">Base Fee APY</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.pools.map(p => {
                    const turnover = p.volume24hUsd / p.tvlUsd;
                    const isSelected = p.id === state.selectedPoolId;

                    return (
                      <tr key={p.id} className={`hover:bg-surface-subtle/40 transition-colors duration-150 ${isSelected ? 'bg-emerald-500/5' : ''}`}>
                        <td className="py-3 px-4 font-sans font-bold text-ink-primary flex items-center space-x-2">
                          <span className="w-7 h-7 rounded bg-surface-subtle flex items-center justify-center text-emerald-400 text-xs font-mono">
                            {p.token0.slice(0, 3)}
                          </span>
                          <span>{p.pair}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] bg-surface-subtle text-ink-secondary border border-line">
                            {(p.feeTierBps / 100).toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-emerald-300 font-bold">${p.currentPrice.toLocaleString()}</td>
                        <td className="py-3 px-4 text-ink-secondary">${(p.volume24hUsd / 1e6).toFixed(1)}M</td>
                        <td className="py-3 px-4 text-ink-muted">${(p.tvlUsd / 1e6).toFixed(1)}M</td>
                        <td className="py-3 px-4 text-amber-300">{turnover.toFixed(2)}x</td>
                        <td className="py-3 px-4 text-purple-300">{p.impliedVolPct.toFixed(1)}%</td>
                        <td className="py-3 px-4 text-emerald-400 font-bold">{p.feeApyPct.toFixed(1)}%</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              clmmService.selectPool(p.id);
                              setActiveTab('CONFIGURATOR');
                              soundService.playClick();
                            }}
                            className="min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors duration-150"
                          >
                            Configure Range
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

        {activeTab === 'AUTOMATION' && (
          <div className="p-4 rounded-xl bg-surface-card border border-line space-y-4">
            <div>
              <h3 className="text-sm font-bold text-ink-primary uppercase tracking-wider font-mono">
                Algorithmic JIT Liquidity & Dynamic Range Shift Engine
              </h3>
              <p className="text-xs text-ink-muted">
                Autonomous rebalancing rules to maintain high capital efficiency while neutralizing gamma and inventory drift.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-3">
                <div className="flex items-center space-x-2 text-emerald-400 font-bold text-xs font-mono">
                  <i className="fa-solid fa-arrows-split-up-and-left"></i>
                  <span>Boundary Breach Auto-Rebalance</span>
                </div>
                <p className="text-xs text-ink-muted">
                  Harvests accrued fees and re-centers the range around current spot whenever price breaches 90% of upper or lower tick.
                </p>
                <div className="flex items-center justify-between text-xs text-ink-secondary pt-2 border-t border-line-subtle font-mono tabular-nums">
                  <span>Status</span>
                  <span className="text-emerald-400 font-bold">ACTIVE (100ms Polling)</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-3">
                <div className="flex items-center space-x-2 text-sky-400 font-bold text-xs font-mono">
                  <i className="fa-solid fa-shield-halved"></i>
                  <span>Dynamic Delta Hedge Sizing</span>
                </div>
                <p className="text-xs text-ink-muted">
                  Continuously adjusts perpetual short contracts as spot moves across the bonding curve, eliminating non-linear Gamma risk.
                </p>
                <div className="flex items-center justify-between text-xs text-ink-secondary pt-2 border-t border-line-subtle font-mono tabular-nums">
                  <span>Re-hedge Band</span>
                  <span className="text-sky-400 font-bold">Δ &gt; 0.05 Token0</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-3">
                <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs font-mono">
                  <i className="fa-solid fa-bolt"></i>
                  <span>Atomic Flash Rebalance</span>
                </div>
                <p className="text-xs text-ink-muted">
                  Executes zero-capital token swap rebalances using Flash Loans to eliminate slippage and upfront capital lockup.
                </p>
                <div className="flex items-center justify-between text-xs text-ink-secondary pt-2 border-t border-line-subtle font-mono">
                  <span>Aggregator</span>
                  <span className="text-amber-400 font-bold">1inch / UniswapX Routing</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {rebalancePos && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-line p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
              <div className="flex items-center space-x-2">
                <i className="fa-solid fa-arrows-rotate text-sky-400"></i>
                <h3 className="font-bold text-ink-primary text-sm">Rebalance Range: {rebalancePos.pair}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRebalancePos(null)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-ink-muted hover:text-ink-primary"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono tabular-nums">
              <div>
                <label className="text-ink-muted font-sans block mb-1">New Lower Price (Pₐ)</label>
                <input
                  type="number"
                  value={newRebalanceLower}
                  onChange={(e) => setNewRebalanceLower(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                />
              </div>

              <div>
                <label className="text-ink-muted font-sans block mb-1">New Upper Price (P_b)</label>
                <input
                  type="number"
                  value={newRebalanceUpper}
                  onChange={(e) => setNewRebalanceUpper(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                />
              </div>

              <div className="p-3 rounded-lg bg-surface-primary border border-line-subtle space-y-1 text-[11px] text-ink-secondary">
                <div className="flex justify-between">
                  <span className="font-sans">Current Capital:</span>
                  <span className="text-ink-primary">${rebalancePos.capitalInvestedUsd.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">Harvest Pending Fees:</span>
                  <span className="text-emerald-400">+${rebalancePos.uncollectedFeesUsd.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">New Capital Multiplier:</span>
                  <span className="text-amber-400">
                    {clmmService.computeCapitalMultiplier(newRebalanceLower, newRebalanceUpper).toFixed(1)}x
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setRebalancePos(null)}
                className="min-h-[44px] sm:min-h-0 flex-1 py-2 rounded-lg bg-surface-subtle hover:bg-line text-ink-secondary text-xs font-semibold transition-colors duration-150"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRebalance}
                className="min-h-[44px] sm:min-h-0 flex-1 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors duration-150"
              >
                Confirm Rebalance
              </button>
            </div>
          </div>
        </div>
      )}

      {isDeployModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-card border border-line p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line-subtle">
              <div className="flex items-center space-x-2">
                <i className="fa-solid fa-water-ladder text-emerald-400"></i>
                <h3 className="font-bold text-ink-primary text-sm">Deploy Concentrated Liquidity Position</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeployModalOpen(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-ink-muted hover:text-ink-primary"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono tabular-nums">
              <div>
                <label className="text-ink-muted font-sans block mb-1">Target Pool</label>
                <select
                  value={state.selectedPoolId}
                  onChange={(e) => clmmService.selectPool(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                >
                  {state.pools.map(p => (
                    <option key={p.id} value={p.id}>{p.pair} ({(p.feeTierBps / 100).toFixed(2)}%)</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-ink-muted font-sans block mb-1">Min Price (Pₐ)</label>
                  <input
                    type="number"
                    value={lowerPrice}
                    onChange={(e) => setLowerPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                  />
                </div>
                <div>
                  <label className="text-ink-muted font-sans block mb-1">Max Price (P_b)</label>
                  <input
                    type="number"
                    value={upperPrice}
                    onChange={(e) => setUpperPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-ink-muted font-sans block mb-1">Deposit Capital (USD)</label>
                <input
                  type="number"
                  value={depositAmountUsd}
                  onChange={(e) => setDepositAmountUsd(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-ink-primary"
                />
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-primary border border-line-subtle font-sans">
                <span className="text-ink-secondary">Delta-Neutral Short Hedge</span>
                <input
                  type="checkbox"
                  checked={autoDeltaHedge}
                  onChange={(e) => setAutoDeltaHedge(e.target.checked)}
                  className="rounded bg-surface-subtle text-emerald-500 focus:ring-0"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeployModalOpen(false)}
                className="min-h-[44px] sm:min-h-0 flex-1 py-2 rounded-lg bg-surface-subtle hover:bg-line text-ink-secondary text-xs font-semibold transition-colors duration-150"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeployPosition}
                className="min-h-[44px] sm:min-h-0 flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors duration-150"
              >
                Deploy Vault Position
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
