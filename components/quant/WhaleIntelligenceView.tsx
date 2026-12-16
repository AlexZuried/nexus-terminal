import React, { useState, useEffect, useMemo } from 'react';
import { whaleIntelligenceService } from '@/services/quant/whaleIntelligenceService';
import { soundService } from '@/services/system/soundService';
import { WhaleTransferEvent, CexReserveFlow, SmartMoneyPositioningIndex, WhaleClusterPriceBand } from '@/types';

interface WhaleIntelligenceViewProps {
  currentPrice?: number;
  selectedSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
}

export const WhaleIntelligenceView: React.FC<WhaleIntelligenceViewProps> = ({
  currentPrice = 60600,
  selectedSymbol = 'BTCUSDT',
  onSelectSymbol,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [activeTab, setActiveTab] = useState<'LIVE_STREAM' | 'CEX_RESERVES' | 'WHALE_CLUSTERS' | 'SMART_MONEY'>('LIVE_STREAM');
  const [chainFilter, setChainFilter] = useState<'ALL' | 'BTC' | 'ETH' | 'SOL' | 'SUI' | 'AVAX'>('ALL');
  const [minNotionalFilter, setMinNotionalFilter] = useState<number>(0);
  const [events, setEvents] = useState<WhaleTransferEvent[]>(() => whaleIntelligenceService.getLiveWhaleTransfers());
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    const unsub = whaleIntelligenceService.subscribe((newEvent) => {
      setEvents((prev) => [newEvent, ...prev.slice(0, 49)]);
      if (newEvent.alertLevel === 'MEGA_WHALE') {
        soundService.playAlert();
        setNotification(`MEGA WHALE ALERT: $${(newEvent.amountUsd / 1e6).toFixed(1)}M ${newEvent.symbol} transferred (${newEvent.direction.replace(/_/g, ' ')})`);
        setTimeout(() => setNotification(null), 5000);
      }
    });
    return unsub;
  }, []);

  const reserveFlows: CexReserveFlow[] = useMemo(() => {
    return whaleIntelligenceService.getCexReserveFlows();
  }, []);

  const smpi: SmartMoneyPositioningIndex = useMemo(() => {
    return whaleIntelligenceService.getSmartMoneyIndex();
  }, []);

  const priceBands: WhaleClusterPriceBand[] = useMemo(() => {
    return whaleIntelligenceService.getWhaleClusterPriceBands(selectedSymbol, currentPrice);
  }, [selectedSymbol, currentPrice]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (chainFilter !== 'ALL' && e.blockchain !== chainFilter) return false;
      if (minNotionalFilter > 0 && e.amountUsd < minNotionalFilter) return false;
      return true;
    });
  }, [events, chainFilter, minNotionalFilter]);

  const totalNetOutflowUsd = useMemo(() => {
    return reserveFlows.reduce((acc, f) => acc + (f.netInflow24hUsd < 0 ? Math.abs(f.netInflow24hUsd) : 0), 0);
  }, [reserveFlows]);

  const totalTrackedVolume = useMemo(() => {
    return events.reduce((acc, e) => acc + e.amountUsd, 0);
  }, [events]);

  const handleTradeAsset = (sym: string) => {
    soundService.playClick();
    if (onSelectSymbol) onSelectSymbol(sym);
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none animate-fadeIn">
      <header className="flex items-center justify-between px-3 sm:px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0 z-40 gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onBackToTrade && (
            <button
              type="button"
              onClick={onBackToTrade}
              className="min-h-[44px] sm:min-h-0 text-ink-muted hover:text-ink-primary transition-colors duration-150 flex items-center gap-1.5 text-xs font-bold bg-surface-primary border border-line px-2.5 py-1.5 rounded-xl shrink-0"
            >
              <i className="fa-solid fa-arrow-left text-[10px]"></i>
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 text-sm font-bold">
              <i className="fa-solid fa-water"></i>
            </div>
            <div>
              <span className="font-display text-sm font-bold text-ink-primary tracking-tight">
                On-Chain Whale Flow & Smart Money Radar
              </span>
              <div className="text-[10px] text-ink-muted font-mono hidden md:block">
                High-Frequency Block Transfers, CEX Net Reserve Pressure & Realized Cost Bands
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center bg-surface-primary border border-line p-0.5 rounded-xl text-xs font-bold">
            {[
              { id: 'LIVE_STREAM', label: 'Live Whale Stream', icon: 'fa-satellite-dish' },
              { id: 'CEX_RESERVES', label: 'CEX Reserves', icon: 'fa-vault' },
              { id: 'WHALE_CLUSTERS', label: 'Whale Cost Bands', icon: 'fa-layer-group' },
              { id: 'SMART_MONEY', label: 'SMPI Index', icon: 'fa-brain' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { soundService.playClick(); setActiveTab(tab.id as typeof activeTab); }}
                className={`min-h-[44px] sm:min-h-0 px-2.5 sm:px-3 py-1 rounded-lg transition-colors duration-150 flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === tab.id ? 'bg-sky-500 text-black' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <i className={`fa-solid ${tab.icon} text-[10px]`}></i>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {onOpenOneTerminal && (
            <button
              type="button"
              onClick={onOpenOneTerminal}
              className="hidden lg:flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 text-amber-400 hover:bg-amber-500 hover:text-black px-2.5 py-1 rounded-xl text-xs font-mono font-bold transition-colors duration-150 shrink-0"
            >
              <i className="fa-solid fa-terminal text-[10px]"></i>
              <span>ONE Terminal</span>
            </button>
          )}
        </div>
      </header>

      {notification && (
        <div className="bg-rose-500/20 border-b border-rose-500/50 text-rose-300 text-xs py-1.5 px-4 font-mono font-bold flex items-center justify-between animate-fadeIn shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="text-ink-primary hover:text-rose-200">
            <i className="fa-solid fa-xmark text-xs"></i>
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-3 sm:p-4 shrink-0 bg-surface-primary border-b border-line-subtle font-mono tabular-nums">
        <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
            <span className="font-sans">24h Net CEX Outflow</span>
            <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
              ACCUMULATION
            </span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-emerald-400 flex items-baseline gap-1">
            <span>-${(totalNetOutflowUsd / 1e9).toFixed(2)}B</span>
            <span className="text-[10px] text-ink-muted font-normal font-sans">Cold Storage</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-sans">
            Sustained multi-sig cold withdrawals.
          </div>
        </div>

        <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
            <span className="font-sans">Smart Money Index (SMPI)</span>
            <span className="text-sky-400 font-bold">{smpi.score}/100</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded bg-surface-primary overflow-hidden relative border border-line">
              <div className="h-full bg-emerald-400 rounded" style={{ width: `${smpi.score}%` }}></div>
            </div>
            <span className="text-xs font-bold text-ink-primary">BULLISH</span>
          </div>
          <div className="text-[10px] text-sky-400 mt-1 truncate">
            {smpi.regime.replace(/_/g, ' ')}
          </div>
        </div>

        <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
            <span className="font-sans">Tracked Whale Volume</span>
            <span className="text-amber-400 font-bold">LIVE FEED</span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-ink-primary flex items-baseline gap-1">
            <span>${(totalTrackedVolume / 1e6).toFixed(0)}M</span>
            <span className="text-[10px] text-ink-muted font-normal font-sans">50 Blocks</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-sans">
            Filtered $500K+ on-chain transfers.
          </div>
        </div>

        <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
            <span className="font-sans">Whale Support Floor ({selectedSymbol.replace('USDT', '')})</span>
            <span className="text-emerald-400 font-bold">-$3.4B NOTIONAL</span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-amber-400 flex items-baseline gap-1">
            <span>${priceBands[0]?.heavyAccumulationFloor?.toLocaleString()}</span>
            <span className="text-[10px] text-emerald-400 font-bold">
              (-{priceBands[0]?.currentDistanceToFloorPct}%)
            </span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-sans">
            Institutional limit buy walls & OTC absorption.
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
        {activeTab === 'LIVE_STREAM' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-card border border-line p-2.5 rounded-xl">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-mono text-ink-muted uppercase mr-1">Chain:</span>
                {(['ALL', 'BTC', 'ETH', 'SOL', 'SUI', 'AVAX'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => { soundService.playClick(); setChainFilter(ch); }}
                    className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg text-xs font-bold font-mono transition-colors duration-150 ${
                      chainFilter === ch
                        ? 'bg-accent text-black'
                        : 'bg-surface-primary text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums flex-wrap">
                <span className="text-[10px] text-ink-muted uppercase">Min Size:</span>
                {[
                  { label: 'All ($500K+)', val: 0 },
                  { label: '$10M+', val: 10000000 },
                  { label: '$50M+ (Mega)', val: 50000000 },
                ].map((tier) => (
                  <button
                    key={tier.val}
                    type="button"
                    onClick={() => { soundService.playClick(); setMinNotionalFilter(tier.val); }}
                    className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg transition-colors duration-150 text-[11px] ${
                      minNotionalFilter === tier.val
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                        : 'bg-surface-primary text-ink-muted hover:text-ink-primary border border-line'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="grid grid-cols-12 text-[10px] font-mono text-ink-muted uppercase py-2 px-3 bg-surface-elevated border-b border-line-subtle font-bold">
                <div className="col-span-3 sm:col-span-2">Time / Asset</div>
                <div className="col-span-3 sm:col-span-2 text-right">Amount / Notional</div>
                <div className="hidden sm:block sm:col-span-3">From Entity</div>
                <div className="hidden sm:block sm:col-span-3">To Entity</div>
                <div className="col-span-4 sm:col-span-1 text-center">Direction</div>
                <div className="col-span-2 sm:col-span-1 text-right">Action</div>
              </div>

              <div className="divide-y divide-line-subtle font-mono tabular-nums text-xs">
                {filteredEvents.map((evt) => {
                  const isOutflow = evt.direction === 'OUTFLOW_FROM_CEX';
                  const isInflow = evt.direction === 'INFLOW_TO_CEX';
                  const isOtc = evt.direction === 'OTC_TRANSFER';
                  const isMega = evt.alertLevel === 'MEGA_WHALE';

                  return (
                    <div
                      key={evt.id}
                      className={`grid grid-cols-12 items-center py-2.5 px-3 hover:bg-surface-subtle/50 transition-colors duration-150 ${
                        isMega ? 'bg-amber-500/5' : ''
                      }`}
                    >
                      <div className="col-span-3 sm:col-span-2 flex items-center gap-2">
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold ${
                            evt.blockchain === 'BTC'
                              ? 'bg-amber-500/20 text-amber-400'
                              : evt.blockchain === 'ETH'
                              ? 'bg-sky-500/20 text-sky-400'
                              : 'bg-purple-500/20 text-purple-400'
                          }`}
                        >
                          {evt.blockchain}
                        </div>
                        <div>
                          <div className="font-bold text-ink-primary flex items-center gap-1">
                            <span>{evt.symbol.replace('USDT', '')}</span>
                            {isMega && (
                              <span className="text-[9px] bg-rose-500 text-black px-1 rounded font-bold">
                                MEGA
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-ink-muted">
                            {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </div>
                        </div>
                      </div>

                      <div className="col-span-3 sm:col-span-2 text-right">
                        <div className="font-bold text-ink-primary">
                          {evt.amount.toLocaleString()} {evt.blockchain}
                        </div>
                        <div className="text-[11px] text-amber-400 font-bold">
                          ${(evt.amountUsd / 1e6).toFixed(2)}M
                        </div>
                      </div>

                      <div className="hidden sm:block sm:col-span-3 text-ink-muted truncate font-sans">
                        <div className="text-ink-primary truncate font-medium">{evt.fromLabel}</div>
                        <div className="text-[10px] text-ink-muted">{evt.fromType}</div>
                      </div>

                      <div className="hidden sm:block sm:col-span-3 text-ink-muted truncate font-sans">
                        <div className="text-ink-primary truncate font-medium">{evt.toLabel}</div>
                        <div className="text-[10px] text-ink-muted">{evt.toType}</div>
                      </div>

                      <div className="col-span-4 sm:col-span-1 text-center">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            isOutflow
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                              : isInflow
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/40'
                              : 'bg-sky-500/15 text-sky-300 border border-sky-500/40'
                          }`}
                        >
                          {isOutflow ? 'CEX OUT' : isInflow ? 'CEX IN' : isOtc ? 'OTC' : 'INTERNAL'}
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => handleTradeAsset(evt.symbol)}
                          className="min-h-[44px] sm:min-h-0 bg-surface-primary hover:bg-accent hover:text-black border border-line text-ink-muted px-2 py-1 rounded-lg text-[10px] font-bold transition-colors duration-150"
                          title="Trade this asset"
                        >
                          Trade
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'CEX_RESERVES' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reserveFlows.map((flow, idx) => {
              const isAccum = flow.netInflow24hUsd < 0;
              return (
                <div key={idx} className="bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink-primary text-base">{flow.exchange}</span>
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                        {flow.asset}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded-lg ${
                        isAccum
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {isAccum ? 'NET OUTFLOW' : 'NET DEPOSIT'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums my-2">
                    <div>
                      <div className="text-ink-muted text-[10px] font-sans">24h Net Inflow / Outflow</div>
                      <div className={`text-base font-bold ${isAccum ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {flow.netInflow24hUsd < 0 ? '-' : '+'}${Math.abs(flow.netInflow24hUsd / 1e6).toFixed(1)}M
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        {flow.netInflow24hCoins.toLocaleString()} {flow.asset}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-ink-muted text-[10px] font-sans">Total Exchange Reserves</div>
                      <div className="text-base font-bold text-ink-primary">
                        ${(flow.totalReserveUsd / 1e9).toFixed(2)}B
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        {flow.totalReserveCoins.toLocaleString()} {flow.asset}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-line-subtle text-[10px] text-ink-muted flex justify-between items-center">
                    <span>7-Day Macro Trend: <strong className="text-ink-primary">{flow.trend7d}</strong></span>
                    <button
                      type="button"
                      onClick={() => handleTradeAsset(`${flow.asset}USDT`)}
                      className="text-sky-400 font-bold hover:underline"
                    >
                      View {flow.asset} Order Book →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'WHALE_CLUSTERS' && (
          <div className="bg-surface-card border border-line rounded-xl p-4">
            <h3 className="text-sm font-bold text-ink-primary mb-2 flex items-center gap-2">
              <i className="fa-solid fa-layer-group text-amber-400"></i>
              <span>Institutional Realized Price & Floor Bands ({selectedSymbol})</span>
            </h3>
            <p className="text-xs text-ink-muted mb-4 font-mono">
              Aggregated on-chain cost basis of addresses holding &gt;1,000 {selectedSymbol.replace('USDT', '')}.
            </p>

            {priceBands.map((pb) => (
              <div key={pb.symbol} className="space-y-4 font-mono tabular-nums">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="bg-surface-primary p-3 rounded-xl border border-line">
                    <div className="text-xs text-ink-muted mb-1 font-sans">Current Market Price</div>
                    <div className="text-xl font-bold text-ink-primary">${pb.currentPrice.toLocaleString()}</div>
                    <div className="text-[10px] text-ink-muted font-sans">Spot Index</div>
                  </div>

                  <div className="bg-surface-primary p-3 rounded-xl border border-emerald-500/40">
                    <div className="text-xs text-emerald-400 mb-1 flex items-center justify-between font-sans">
                      <span>Whale Accumulation Floor</span>
                      <span className="text-[9px] bg-emerald-500/20 px-1 rounded font-bold">BID WALL</span>
                    </div>
                    <div className="text-xl font-bold text-emerald-400">${pb.heavyAccumulationFloor.toLocaleString()}</div>
                    <div className="text-[10px] text-ink-muted">
                      Distance: -{pb.currentDistanceToFloorPct}% ($3.42B resting)
                    </div>
                  </div>

                  <div className="bg-surface-primary p-3 rounded-xl border border-rose-500/40">
                    <div className="text-xs text-rose-400 mb-1 flex items-center justify-between font-sans">
                      <span>Whale Take-Profit Ceiling</span>
                      <span className="text-[9px] bg-rose-500/20 px-1 rounded font-bold">SUPPLY</span>
                    </div>
                    <div className="text-xl font-bold text-rose-400">${pb.heavyDistributionCeiling.toLocaleString()}</div>
                    <div className="text-[10px] text-ink-muted">
                      Distance: +{pb.distanceToCeilingPct}% (Overhead supply)
                    </div>
                  </div>
                </div>

                <div className="bg-surface-primary p-4 rounded-xl border border-line space-y-2">
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span className="text-emerald-400 font-bold">Floor: ${pb.heavyAccumulationFloor.toLocaleString()}</span>
                    <span className="text-ink-primary font-bold">Current: ${pb.currentPrice.toLocaleString()}</span>
                    <span className="text-rose-400 font-bold">Ceiling: ${pb.heavyDistributionCeiling.toLocaleString()}</span>
                  </div>

                  <div className="w-full h-3 rounded bg-surface-subtle border border-line overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500"
                      style={{ width: '100%' }}
                    ></div>
                  </div>

                  <div className="text-[11px] text-ink-muted pt-1 font-sans">
                    Institutional Conviction: <strong className="text-emerald-400 font-bold">{pb.whaleConvictionRating}</strong>. Whales are defending the ${pb.heavyAccumulationFloor.toLocaleString()} floor.
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'SMART_MONEY' && (
          <div className="bg-surface-card border border-line rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
              <div>
                <h3 className="text-base font-bold text-ink-primary flex items-center gap-2">
                  <i className="fa-solid fa-brain text-sky-400"></i>
                  <span>Smart Money Positioning Index (SMPI) Model</span>
                </h3>
                <p className="text-xs text-ink-muted font-mono mt-0.5">
                  Multi-factor model weighting CEX net flows, OTC desk fills, and multi-sig reserve shifts.
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-2xl font-bold text-sky-400">{smpi.score}/100</div>
                <div className="text-[10px] text-emerald-400 font-bold">STRONG ACCUMULATION</div>
              </div>
            </div>

            <div className="bg-surface-primary p-4 rounded-xl border border-line text-xs font-mono space-y-2">
              <div className="font-bold text-ink-primary flex items-center gap-2 font-sans">
                <i className="fa-solid fa-circle-info text-sky-400"></i>
                <span>Institutional Intelligence Summary</span>
              </div>
              <p className="text-ink-muted leading-relaxed font-sans">{smpi.summary}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums text-xs">
              <div className="bg-surface-primary p-3 rounded-xl border border-line">
                <div className="text-ink-muted text-[10px] font-sans">Retail vs. Whale Flow Ratio</div>
                <div className="text-lg font-bold text-ink-primary mt-1">
                  {(smpi.retailVsWhaleRatio * 100).toFixed(0)}% / {((1 - smpi.retailVsWhaleRatio) * 100).toFixed(0)}%
                </div>
                <div className="text-[10px] text-sky-400 font-sans">Whales dominate volume</div>
              </div>

              <div className="bg-surface-primary p-3 rounded-xl border border-line">
                <div className="text-ink-muted text-[10px] font-sans">Top 100 Whale Concentration</div>
                <div className="text-lg font-bold text-ink-primary mt-1">{smpi.topWhalesHoldingPct}%</div>
                <div className="text-[10px] text-ink-muted font-sans">Non-exchange custody</div>
              </div>

              <div className="bg-surface-primary p-3 rounded-xl border border-line">
                <div className="text-ink-muted text-[10px] font-sans">7-Day Net Divergence</div>
                <div className="text-lg font-bold text-emerald-400 mt-1">+{smpi.weeklyDivergenceBps} bps</div>
                <div className="text-[10px] text-emerald-400 font-bold font-sans">Inflow advantage</div>
              </div>
            </div>

            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 font-mono text-xs text-emerald-300 space-y-1.5">
              <div className="font-bold flex items-center gap-2 text-ink-primary font-sans">
                <i className="fa-solid fa-shield-check text-emerald-400"></i>
                <span>Execution Desk Tactical Guidance</span>
              </div>
              <div>• Accumulate spot dips with limit bids clustered above the ${priceBands[0]?.heavyAccumulationFloor?.toLocaleString()} floor.</div>
              <div>• Exploit perpetual funding positive carry as spot supply shifts into cold storage.</div>
              <div>• Avoid unhedged high-leverage shorts vulnerable to supply squeeze sweeps.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
