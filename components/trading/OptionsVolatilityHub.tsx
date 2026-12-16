import React, { useState, useMemo, useEffect } from 'react';
import {
  generateOptionsChain,
  generateStrategyPayoff,
} from '@/services/optionsGreeksService';
import { volatilitySurfaceService } from '@/services/quant/volatilitySurfaceService';
import { fetch24hrTicker, getBasePriceForSymbol } from '@/services/market/binanceService';
import { soundService } from '@/services/system/soundService';
import {
  OptionChainRow,
  OptionStrategyType,
  OptionStrategyConfig,
  OptionLegData,
  VolTermStructurePoint,
} from '@/types';
import { OptionsStrategyPayoffChart } from '@/components/chart/OptionsStrategyPayoffChart';
import { OptionsVolatilitySmileChart } from '@/components/chart/OptionsVolatilitySmileChart';
import { VolatilitySurfaceStudio } from '@/components/quant/VolatilitySurfaceStudio';
import { DerivativesIntelligenceView } from '@/components/quant/DerivativesIntelligenceView';

export type OptionsHubTab = 'CHAIN' | 'STRATEGY' | 'VOL_SURFACE' | 'DERIVATIVES_INTEL';
type TableColumnsMode = 'STANDARD' | 'GREEKS';

const EXPIRIES = [
  { label: '0DTE · 24H', dte: 1 },
  { label: '7D WEEKLY', dte: 7 },
  { label: '14D BI-WK', dte: 14 },
  { label: '30D MONTHLY', dte: 30 },
  { label: '60D QUARTER', dte: 60 },
  { label: '90D TERM', dte: 90 },
  { label: '180D LONG', dte: 180 },
];

interface SelectedContractOrder {
  strike: number;
  type: 'CALL' | 'PUT';
  asset: string;
  expiry: string;
  leg: OptionLegData;
  price: number;
}

export interface OptionsVolatilityHubProps {
  initialTab?: OptionsHubTab;
  selectedSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onOpenRatesYieldHub?: () => void;
}

export const OptionsVolatilityHub: React.FC<OptionsVolatilityHubProps> = ({
  initialTab = 'CHAIN',
  selectedSymbol,
  onSelectSymbol,
  onBackToTrade,
  onOpenOneTerminal,
  onOpenRatesYieldHub,
}) => {
  const deriveInitialAsset = (): 'BTC' | 'ETH' | 'SOL' => {
    if (selectedSymbol?.startsWith('ETH')) return 'ETH';
    if (selectedSymbol?.startsWith('SOL')) return 'SOL';
    return volatilitySurfaceService.getAsset();
  };

  const [selectedAsset, setSelectedAsset] = useState<'BTC' | 'ETH' | 'SOL'>(deriveInitialAsset);
  const [activeTab, setActiveTab] = useState<OptionsHubTab>(initialTab);
  const [selectedExpiryIndex, setSelectedExpiryIndex] = useState(3); // 30D default
  const [columnsMode, setColumnsMode] = useState<TableColumnsMode>('STANDARD');
  const [selectedStrategyType, setSelectedStrategyType] = useState<OptionStrategyType>('LONG_CALL');
  const [termStructure, setTermStructure] = useState<VolTermStructurePoint[]>(() =>
    volatilitySurfaceService.getTermStructure()
  );

  // Selected Contract Drawer
  const [selectedOrder, setSelectedOrder] = useState<SelectedContractOrder | null>(null);
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET'>('LIMIT');
  const [orderPrice, setOrderPrice] = useState<string>('');
  const [orderContracts, setOrderContracts] = useState<string>('1');
  const [orderSuccessToast, setOrderSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsub = volatilitySurfaceService.subscribe(() => {
      setTermStructure(volatilitySurfaceService.getTermStructure());
    });
    return unsub;
  }, []);

  // Underlying Price Stream hydrated from live market ticker
  const targetSymbol = `${selectedAsset}USDT`;
  const [currentPrice, setCurrentPrice] = useState<number>(() => getBasePriceForSymbol(targetSymbol));

  useEffect(() => {
    let active = true;
    const syncPrice = async () => {
      try {
        const tickers = await fetch24hrTicker();
        if (!active || !Array.isArray(tickers)) return;
        const match = tickers.find((t: any) => t.symbol === targetSymbol);
        if (match) {
          const p = parseFloat(match.lastPrice);
          if (isFinite(p) && p > 0) setCurrentPrice(p);
        }
      } catch (e) {}
    };

    setCurrentPrice(getBasePriceForSymbol(targetSymbol));
    syncPrice();
    const timer = setInterval(syncPrice, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [targetSymbol]);

  const handleAssetChange = (asset: 'BTC' | 'ETH' | 'SOL') => {
    soundService.playClick();
    setSelectedAsset(asset);
    setSelectedOrder(null);
    volatilitySurfaceService.setAsset(asset);
    onSelectSymbol?.(`${asset}USDT`);
  };

  const handleDeltaZero = () => {
    volatilitySurfaceService.triggerManualDeltaZeroing();
    setOrderSuccessToast('Rebalanced straddle net delta to 0.00 via Perpetual Futures');
    setTimeout(() => setOrderSuccessToast(null), 3200);
  };

  const activeExpiry = EXPIRIES[selectedExpiryIndex];

  const chain: OptionChainRow[] = useMemo(() => {
    return generateOptionsChain(currentPrice, selectedAsset, activeExpiry.dte);
  }, [currentPrice, selectedAsset, activeExpiry.dte]);

  const activeStrategy: OptionStrategyConfig = useMemo(() => {
    return generateStrategyPayoff(selectedStrategyType, currentPrice, selectedAsset, chain);
  }, [selectedStrategyType, currentPrice, selectedAsset, chain]);

  const atmRow = Array.isArray(chain) && chain.length > 0
    ? chain.find((r) => r.isAtm) || chain[Math.floor(chain.length / 2)]
    : null;
  const totalCallVol = Array.isArray(chain) ? chain.reduce((acc, r) => acc + (r?.call?.volume || 0), 0) : 0;
  const totalPutVol = Array.isArray(chain) ? chain.reduce((acc, r) => acc + (r?.put?.volume || 0), 0) : 0;
  const pcrRatio = (totalPutVol / (totalCallVol || 1)).toFixed(2);
  const atm30dTerm = termStructure.find((t) => t.dte === 30) || termStructure[0];

  const handleSelectLeg = (strike: number, type: 'CALL' | 'PUT', leg: OptionLegData) => {
    soundService.playClick();
    setSelectedOrder({
      strike,
      type,
      asset: selectedAsset,
      expiry: activeExpiry.label,
      leg,
      price: leg.ask,
    });
    setOrderPrice(leg.ask.toFixed(2));
    setOrderContracts('1');
  };

  const handleExecuteOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    soundService.playOrderPlaced();
    setOrderSuccessToast(
      `Filled: ${orderSide} ${orderContracts}x ${selectedOrder.asset} ${selectedOrder.expiry} $${selectedOrder.strike} ${selectedOrder.type} @ $${orderPrice}`
    );
    setTimeout(() => {
      setOrderSuccessToast(null);
      setSelectedOrder(null);
    }, 3500);
  };

  const hubTabs: { id: OptionsHubTab; label: string }[] = [
    { id: 'CHAIN', label: 'Option Chain (OMON)' },
    { id: 'STRATEGY', label: 'Strategy Payoff' },
    { id: 'VOL_SURFACE', label: '3D Vol Surface & Gamma' },
    { id: 'DERIVATIVES_INTEL', label: 'Funding & OI Intel' },
  ];

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Unified Studio Masthead */}
      <header className="shrink-0 bg-surface-elevated border-b border-line-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary">
              Options & Volatility Studio
            </h1>
            <p className="text-[11px] text-ink-muted">
              European BS-76 Chain · SABR/SVI Surface · Multi-Venue Perp Intelligence
            </p>
          </div>

          {/* Shared Underlying Selector */}
          <div className="flex items-center bg-surface-primary border border-line rounded-lg p-0.5">
            {(['BTC', 'ETH', 'SOL'] as const).map((ast) => (
              <button
                key={ast}
                type="button"
                onClick={() => handleAssetChange(ast)}
                className={`px-3 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                  selectedAsset === ast
                    ? 'bg-accent text-black'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {ast}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Tabular Telemetry Strip */}
        <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
          <div>
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">Index</span>
            <span className="font-semibold text-ink-primary">
              ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="hidden sm:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">30D ATM IV</span>
            <span className="font-semibold text-accent">
              {atm30dTerm ? atm30dTerm.atmIv.toFixed(1) : atmRow ? atmRow.call.iv.toFixed(1) : '58.5'}%
            </span>
          </div>

          <div className="hidden md:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">30D RV</span>
            <span className="font-semibold text-ink-secondary">
              {atm30dTerm ? atm30dTerm.realizedVol.toFixed(1) : '48.0'}%
            </span>
          </div>

          <div className="hidden lg:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">VRP</span>
            <span className="font-semibold text-emerald-400">
              +{atm30dTerm ? atm30dTerm.vrpSpread.toFixed(1) : '10.5'} pts
            </span>
          </div>

          <div className="hidden xl:block">
            <span className="text-[11px] font-sans text-ink-muted mr-1.5">P/C Vol</span>
            <span className="font-semibold text-ink-primary">{pcrRatio}</span>
          </div>

          <div className="flex items-center gap-2 pl-2 border-l border-line-subtle font-sans">
            <button
              type="button"
              onClick={handleDeltaZero}
              className="px-3 py-1.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-xs transition-all"
              title="Rebalance straddle net delta to zero"
            >
              Delta Zero
            </button>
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
        aria-label="Options and Volatility Studio sections"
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

        {onOpenRatesYieldHub && (
          <button
            type="button"
            onClick={onOpenRatesYieldHub}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-accent transition-colors whitespace-nowrap"
          >
            <span>Rates & Yield Hub</span>
            <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </button>
        )}
      </nav>

      {/* Main Hub Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* TAB 1: OPTION CHAIN (OMON) */}
        {activeTab === 'CHAIN' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 max-w-[1680px] w-full mx-auto">
            {/* Expiry Ribbon + Columns Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {EXPIRIES.map((exp, idx) => {
                  const isSelected = selectedExpiryIndex === idx;
                  return (
                    <button
                      key={exp.label}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setSelectedExpiryIndex(idx);
                        setSelectedOrder(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors whitespace-nowrap border ${
                        isSelected
                          ? 'bg-accent text-black border-accent font-semibold'
                          : 'bg-surface-card border-line text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {exp.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center bg-surface-card p-0.5 rounded-lg border border-line text-xs">
                <button
                  type="button"
                  onClick={() => setColumnsMode('STANDARD')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    columnsMode === 'STANDARD'
                      ? 'bg-surface-subtle text-ink-primary font-semibold'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Prices & IV
                </button>
                <button
                  type="button"
                  onClick={() => setColumnsMode('GREEKS')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    columnsMode === 'GREEKS'
                      ? 'bg-surface-subtle text-ink-primary font-semibold'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Greeks (Δ, Γ, Θ, ν)
                </button>
              </div>
            </div>

            {/* Option Chain Table */}
            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums min-w-[860px] border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase bg-surface-elevated text-ink-muted">
                      <th colSpan={5} className="py-2.5 px-3 text-center text-emerald-400 border-r border-line">
                        Calls ({selectedAsset})
                      </th>
                      <th className="py-2.5 px-3 text-center text-ink-primary border-r border-line">
                        Strike
                      </th>
                      <th colSpan={5} className="py-2.5 px-3 text-center text-rose-400">
                        Puts ({selectedAsset})
                      </th>
                    </tr>
                    <tr className="border-b border-line-subtle text-[10px] font-medium uppercase text-ink-muted bg-surface-elevated/50">
                      {columnsMode === 'STANDARD' ? (
                        <>
                          <th className="py-2 px-3 text-left">IV%</th>
                          <th className="py-2 px-2 text-right">Vol</th>
                          <th className="py-2 px-2 text-right">Bid</th>
                          <th className="py-2 px-2 text-right">Ask</th>
                          <th className="py-2 px-3 text-right border-r border-line">Last</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 px-3 text-left">Delta (Δ)</th>
                          <th className="py-2 px-2 text-right">Gamma (Γ)</th>
                          <th className="py-2 px-2 text-right">Theta (Θ/d)</th>
                          <th className="py-2 px-2 text-right">Vega (ν)</th>
                          <th className="py-2 px-3 text-right border-r border-line">Ask</th>
                        </>
                      )}

                      <th className="py-2 px-4 text-center border-r border-line font-sans">Strike</th>

                      {columnsMode === 'STANDARD' ? (
                        <>
                          <th className="py-2 px-3 text-left">Last</th>
                          <th className="py-2 px-2 text-right">Bid</th>
                          <th className="py-2 px-2 text-right">Ask</th>
                          <th className="py-2 px-2 text-right">Vol</th>
                          <th className="py-2 px-3 text-right">IV%</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 px-3 text-left">Ask</th>
                          <th className="py-2 px-2 text-right">Vega (ν)</th>
                          <th className="py-2 px-2 text-right">Theta (Θ/d)</th>
                          <th className="py-2 px-2 text-right">Gamma (Γ)</th>
                          <th className="py-2 px-3 text-right">Delta (Δ)</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {chain.map((row) => {
                      const isAtm = row.isAtm;
                      const isCallActive = selectedOrder?.type === 'CALL' && selectedOrder.strike === row.strike;
                      const isPutActive = selectedOrder?.type === 'PUT' && selectedOrder.strike === row.strike;

                      return (
                        <tr
                          key={row.strike}
                          className={`hover:bg-surface-subtle/50 transition-colors ${isAtm ? 'bg-accent-soft/40' : ''}`}
                        >
                          {columnsMode === 'STANDARD' ? (
                            <>
                              <td className="py-2.5 px-3 text-left text-ink-muted">{row.call.iv.toFixed(1)}%</td>
                              <td className="py-2.5 px-2 text-right text-ink-muted">{row.call.volume}</td>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'CALL', row.call)}
                                className="py-2.5 px-2 text-right text-emerald-400 hover:bg-emerald-500/10 cursor-pointer font-medium"
                              >
                                ${row.call.bid.toLocaleString()}
                              </td>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'CALL', row.call)}
                                className={`py-2.5 px-2 text-right hover:bg-emerald-500/15 cursor-pointer font-semibold ${
                                  isCallActive ? 'bg-emerald-500/20 text-emerald-300' : 'text-ink-primary'
                                }`}
                              >
                                ${row.call.ask.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right text-ink-secondary border-r border-line">
                                ${row.call.last.toLocaleString()}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 px-3 text-left text-emerald-400 font-semibold">{row.call.greeks.delta}</td>
                              <td className="py-2.5 px-2 text-right text-ink-muted">{row.call.greeks.gamma}</td>
                              <td className="py-2.5 px-2 text-right text-rose-400">${row.call.greeks.theta}</td>
                              <td className="py-2.5 px-2 text-right text-sky-400">${row.call.greeks.vega}</td>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'CALL', row.call)}
                                className={`py-2.5 px-3 text-right border-r border-line cursor-pointer hover:bg-emerald-500/15 font-semibold ${
                                  isCallActive ? 'bg-emerald-500/20 text-emerald-300' : 'text-emerald-400'
                                }`}
                              >
                                ${row.call.ask.toLocaleString()}
                              </td>
                            </>
                          )}

                          <td
                            className={`py-2.5 px-3 text-center border-r border-line font-semibold ${
                              isAtm ? 'bg-accent-soft text-accent' : 'bg-surface-elevated/40 text-ink-primary'
                            }`}
                          >
                            ${row.strike.toLocaleString()}
                            {isAtm && <span className="ml-1.5 text-[10px] font-sans text-accent">ATM</span>}
                          </td>

                          {columnsMode === 'STANDARD' ? (
                            <>
                              <td className="py-2.5 px-3 text-left text-ink-secondary">
                                ${row.put.last.toLocaleString()}
                              </td>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'PUT', row.put)}
                                className="py-2.5 px-2 text-right text-rose-400 hover:bg-rose-500/10 cursor-pointer font-medium"
                              >
                                ${row.put.bid.toLocaleString()}
                              </td>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'PUT', row.put)}
                                className={`py-2.5 px-2 text-right hover:bg-rose-500/15 cursor-pointer font-semibold ${
                                  isPutActive ? 'bg-rose-500/20 text-rose-300' : 'text-ink-primary'
                                }`}
                              >
                                ${row.put.ask.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-2 text-right text-ink-muted">{row.put.volume}</td>
                              <td className="py-2.5 px-3 text-right text-ink-muted">{row.put.iv.toFixed(1)}%</td>
                            </>
                          ) : (
                            <>
                              <td
                                onClick={() => handleSelectLeg(row.strike, 'PUT', row.put)}
                                className={`py-2.5 px-3 text-left cursor-pointer hover:bg-rose-500/15 font-semibold ${
                                  isPutActive ? 'bg-rose-500/20 text-rose-300' : 'text-rose-400'
                                }`}
                              >
                                ${row.put.ask.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-2 text-right text-sky-400">${row.put.greeks.vega}</td>
                              <td className="py-2.5 px-2 text-right text-rose-400">${row.put.greeks.theta}</td>
                              <td className="py-2.5 px-2 text-right text-ink-muted">{row.put.greeks.gamma}</td>
                              <td className="py-2.5 px-3 text-right text-rose-400 font-semibold">{row.put.greeks.delta}</td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <OptionsVolatilitySmileChart chain={chain} currentPrice={currentPrice} />
          </div>
        )}

        {/* TAB 2: STRATEGY PAYOFF */}
        {activeTab === 'STRATEGY' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 max-w-[1680px] w-full mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 bg-surface-card border border-line rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-display font-semibold uppercase tracking-wide text-ink-muted mb-1">
                  Multi-Leg Strategy Presets
                </div>

                {[
                  { type: 'LONG_CALL' as OptionStrategyType, label: 'Long Call', sentiment: 'Bullish upside convexity' },
                  { type: 'LONG_PUT' as OptionStrategyType, label: 'Long Put', sentiment: 'Downside tail protection' },
                  { type: 'BULL_CALL_SPREAD' as OptionStrategyType, label: 'Bull Call Spread', sentiment: 'Capped directional debit spread' },
                  { type: 'BEAR_PUT_SPREAD' as OptionStrategyType, label: 'Bear Put Spread', sentiment: 'Structured bearish hedge' },
                  { type: 'STRADDLE' as OptionStrategyType, label: 'Long Straddle', sentiment: 'Direction-neutral breakout play' },
                  { type: 'STRANGLE' as OptionStrategyType, label: 'Long Strangle', sentiment: 'OTM tail volatility exposure' },
                ].map((strat) => {
                  const isSelected = selectedStrategyType === strat.type;
                  return (
                    <button
                      key={strat.type}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setSelectedStrategyType(strat.type);
                      }}
                      className={`w-full p-3 rounded-lg border text-left transition-colors flex items-center justify-between ${
                        isSelected
                          ? 'bg-accent-soft border-accent text-ink-primary'
                          : 'bg-surface-primary border-line-subtle text-ink-secondary hover:border-line hover:text-ink-primary'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-xs text-ink-primary">{strat.label}</div>
                        <div className="text-[11px] text-ink-muted mt-0.5">{strat.sentiment}</div>
                      </div>
                      {isSelected && <i className="fa-solid fa-check text-accent text-xs"></i>}
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 space-y-4">
                <OptionsStrategyPayoffChart strategy={activeStrategy} currentPrice={currentPrice} />

                <div className="bg-surface-card border border-line rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3 text-xs">
                    <span className="font-display font-semibold text-ink-primary">Payoff & Cost Metrics</span>
                    <span className="font-mono tabular-nums text-accent">
                      {activeExpiry.label} ({activeExpiry.dte}D)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                    <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                      <div className="text-[10px] text-ink-muted font-sans uppercase">Max Profit</div>
                      <div className="text-sm font-semibold text-emerald-400 mt-0.5">{activeStrategy.maxProfit}</div>
                    </div>

                    <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                      <div className="text-[10px] text-ink-muted font-sans uppercase">Max Loss</div>
                      <div className="text-sm font-semibold text-rose-400 mt-0.5">{activeStrategy.maxLoss}</div>
                    </div>

                    <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                      <div className="text-[10px] text-ink-muted font-sans uppercase">Net Premium</div>
                      <div className="text-sm font-semibold text-ink-primary mt-0.5">
                        ${activeStrategy.netDebitCredit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle">
                      <div className="text-[10px] text-ink-muted font-sans uppercase">Risk / Reward</div>
                      <div className="text-sm font-semibold text-sky-400 mt-0.5">{activeStrategy.riskReward}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: 3D VOL SURFACE & GAMMA SCALPING */}
        {activeTab === 'VOL_SURFACE' && (
          <div className="flex-1 min-h-0 overflow-hidden">
            <VolatilitySurfaceStudio
              embedded
              asset={selectedAsset}
              onAssetChange={handleAssetChange}
            />
          </div>
        )}

        {/* TAB 4: DERIVATIVES & FUNDING INTELLIGENCE */}
        {activeTab === 'DERIVATIVES_INTEL' && (
          <div className="flex-1 min-h-0 overflow-hidden">
            <DerivativesIntelligenceView
              embedded
              currentPrice={currentPrice}
              selectedSymbol={`${selectedAsset}USDT`}
              onOpenBasisHub={onOpenRatesYieldHub}
            />
          </div>
        )}
      </div>

      {/* Contract Order Drawer */}
      {selectedOrder && (
        <div className="fixed bottom-16 md:bottom-4 right-4 w-full max-w-md bg-surface-elevated border border-line border-t-2 border-t-accent rounded-xl shadow-2xl p-4 z-50 animate-fadeIn">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-line-subtle">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className={`font-semibold ${selectedOrder.type === 'CALL' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {selectedOrder.asset} ${selectedOrder.strike.toLocaleString()} {selectedOrder.type}
              </span>
              <span className="text-ink-muted">· {selectedOrder.expiry}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="text-ink-muted hover:text-ink-primary p-1"
              aria-label="Close order drawer"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          <form onSubmit={handleExecuteOrder} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex bg-surface-primary p-0.5 rounded-lg border border-line text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setOrderSide('BUY')}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    orderSide === 'BUY' ? 'bg-emerald-500 text-black' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSide('SELL')}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    orderSide === 'SELL' ? 'bg-rose-500 text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Sell
                </button>
              </div>

              <div className="flex bg-surface-primary p-0.5 rounded-lg border border-line text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setOrderType('LIMIT')}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    orderType === 'LIMIT' ? 'bg-surface-card text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Limit
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    orderType === 'MARKET' ? 'bg-surface-card text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Market
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[11px] text-ink-muted block mb-1">Limit Price (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={orderPrice}
                  onChange={(e) => setOrderPrice(e.target.value)}
                  disabled={orderType === 'MARKET'}
                  className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary font-mono tabular-nums text-xs focus:border-accent outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-ink-muted block mb-1">Contracts</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={orderContracts}
                  onChange={(e) => setOrderContracts(e.target.value)}
                  className="w-full bg-surface-primary border border-line rounded-lg px-3 py-2 text-ink-primary font-mono tabular-nums text-xs focus:border-accent outline-none"
                  required
                />
              </div>
            </div>

            <div className="bg-surface-primary p-2.5 rounded-lg border border-line-subtle text-[11px] font-mono tabular-nums space-y-1">
              <div className="flex justify-between text-ink-muted">
                <span className="font-sans">Total Premium</span>
                <strong className="text-ink-primary">
                  ${((parseFloat(orderPrice) || 0) * (parseFloat(orderContracts) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
              <div className="flex justify-between text-[10px] text-ink-muted pt-1 border-t border-line-subtle">
                <span>Δ {(selectedOrder.leg.greeks.delta * (parseFloat(orderContracts) || 1)).toFixed(3)}</span>
                <span>Θ ${(selectedOrder.leg.greeks.theta * (parseFloat(orderContracts) || 1)).toFixed(2)}/d</span>
                <span>ν ${(selectedOrder.leg.greeks.vega * (parseFloat(orderContracts) || 1)).toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full py-2.5 rounded-lg font-semibold text-xs transition-all ${
                orderSide === 'BUY'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              {orderSide} {selectedOrder.type} Contract
            </button>
          </form>
        </div>
      )}

      {orderSuccessToast && (
        <div className="fixed top-16 right-6 bg-surface-elevated border border-emerald-500/50 text-ink-primary font-mono text-xs px-4 py-2.5 rounded-lg shadow-2xl z-50 flex items-center gap-2 animate-fadeIn">
          <i className="fa-solid fa-check text-emerald-400"></i>
          <span>{orderSuccessToast}</span>
        </div>
      )}
    </div>
  );
};
