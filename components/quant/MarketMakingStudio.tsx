import React, { useState, useEffect, useMemo } from 'react';
import { marketMakingService } from '@/services/quant/marketMakingService';
import {
  MarketMakingState,
  AvellanedaStoikovParams,
  MarketMakingFillEvent
} from '@/types';

interface MarketMakingStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const MarketMakingStudio: React.FC<MarketMakingStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<MarketMakingState>(() => marketMakingService.getState());
  const [params, setParams] = useState<AvellanedaStoikovParams>(() => marketMakingService.getParams());
  const [fills, setFills] = useState<MarketMakingFillEvent[]>(() => marketMakingService.getRecentFills());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = marketMakingService.subscribe(() => {
      setState({ ...marketMakingService.getState() });
      setParams({ ...marketMakingService.getParams() });
      setFills([...marketMakingService.getRecentFills()]);
    });
    return unsub;
  }, []);

  const handleAssetSelect = (symbol: string) => {
    marketMakingService.setSymbol(symbol);
  };

  const handleParamChange = (key: keyof AvellanedaStoikovParams, val: number) => {
    marketMakingService.updateParams({ [key]: val });
  };

  const handlePanicCancel = () => {
    marketMakingService.panicCancelAllQuotes();
    setToastMessage('PANIC: Cancelled all resting maker quote levels');
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleResumeQuoting = () => {
    marketMakingService.resumeQuoting();
    setToastMessage('Resumed Avellaneda-Stoikov quoting engine');
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleFlattenInventory = () => {
    marketMakingService.flattenInventory();
    setToastMessage('Swept book: Flattened inventory position to 0.00');
    setTimeout(() => setToastMessage(null), 3500);
  };

  const inventoryPct = useMemo(() => {
    return Math.min(100, Math.max(-100, (state.inventoryQ / params.maxInventoryLimit) * 100));
  }, [state.inventoryQ, params.maxInventoryLimit]);

  const controlsStrip = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-surface-elevated border-b border-line-subtle shrink-0">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1 text-xs">
          {['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleAssetSelect(s)}
              className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded font-bold font-mono border transition-colors duration-150 ${
                state.symbol === s
                  ? 'bg-accent-soft border-accent text-accent'
                  : 'bg-surface-card border-line text-ink-muted hover:text-ink-primary'
              }`}
            >
              {s.replace('USDT', '')}
            </button>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3 text-xs font-mono tabular-nums ml-2">
          <span className="text-ink-muted">
            Mid: <strong className="text-ink-primary">${state.midPrice.toFixed(2)}</strong>
          </span>
          <span className="text-ink-muted">
            Reserv R(s,q): <strong className="text-sky-400">${state.reservationPrice.toFixed(2)}</strong>
          </span>
          <span className="text-ink-muted">
            q:{' '}
            <strong className={state.inventoryQ > 0 ? 'text-emerald-400' : state.inventoryQ < 0 ? 'text-rose-400' : 'text-ink-secondary'}>
              {state.inventoryQ > 0 ? '+' : ''}{state.inventoryQ} ({state.inventoryQ >= 0 ? '+' : ''}${(state.inventoryNotionalUsd / 1000).toFixed(1)}k)
            </strong>
          </span>
          <span className="text-ink-muted">
            VPIN:{' '}
            <strong
              className={
                state.toxicityRegime === 'TOXIC_SPIKE'
                  ? 'text-rose-400'
                  : state.toxicityRegime === 'ELEVATED'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }
            >
              {state.vpinToxicity} ({state.toxicityRegime})
            </strong>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs font-mono">
        {state.status === 'QUOTING' ? (
          <button
            type="button"
            onClick={handlePanicCancel}
            className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 uppercase font-bold text-[11px] transition-colors duration-150"
            title="Cancel all resting maker orders on book"
          >
            <i className="fa-solid fa-hand text-[10px]"></i>
            <span>Pause Quotes</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleResumeQuoting}
            className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 uppercase font-bold text-[11px] transition-colors duration-150"
          >
            <i className="fa-solid fa-play text-[10px]"></i>
            <span>Resume Quoting</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleFlattenInventory}
          className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-card hover:bg-surface-subtle border border-line text-amber-300 text-[11px] font-bold transition-colors duration-150"
          title="Market flatten current inventory position back to zero"
        >
          <i className="fa-solid fa-arrows-to-circle text-[10px]"></i>
          <span>Flatten q</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none">
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 bg-surface-elevated border border-line text-xs font-mono text-sky-300 shadow-2xl rounded-lg animate-fadeIn">
          <i className="fa-solid fa-bolt text-sky-400"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {!embedded && (
        <header className="shrink-0 flex flex-wrap items-center justify-between px-4 py-2.5 bg-surface-elevated border-b border-line-subtle gap-2">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-sm font-bold tracking-tight text-ink-primary">
              HFT Market Making & Avellaneda-Stoikov Lab
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line text-sky-300 transition-colors duration-150"
              >
                <i className="fa-solid fa-terminal text-[10px]"></i>
                <span>ONE Terminal</span>
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary transition-colors duration-150"
              >
                <i className="fa-solid fa-arrow-left text-[10px]"></i>
                <span>Back</span>
              </button>
            )}
          </div>
        </header>
      )}

      {controlsStrip}

      {/* Main Multi-Column Cockpit */}
      <div className="flex-1 grid grid-cols-12 gap-0 overflow-y-auto lg:overflow-hidden text-xs font-mono tabular-nums">
        {/* COLUMN 1: AVELLANEDA-STOIKOV PARAMETRIC ENGINE */}
        <div className="col-span-12 lg:col-span-3 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-bold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-sliders text-sky-400"></i>
              <span>Stochastic Parameters</span>
            </span>
            <span className="text-[10px] text-ink-muted">HFT Model</span>
          </div>

          <div className="p-3.5 space-y-3.5">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-ink-muted uppercase">Risk Aversion (γ)</span>
                <span className="text-sky-300 font-bold">{params.gammaRiskAversion}</span>
              </div>
              <input
                type="range"
                min="0.02"
                max="0.40"
                step="0.01"
                value={params.gammaRiskAversion}
                onChange={(e) => handleParamChange('gammaRiskAversion', parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-1.5 bg-surface-subtle rounded cursor-pointer"
              />
              <span className="text-[10px] text-ink-muted block mt-1 font-sans">
                Higher γ penalizes inventory holding and widens reservation skew.
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-ink-muted uppercase">Volatility (σ)</span>
                <span className="text-sky-300 font-bold">{params.volatilitySigma}</span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.06"
                step="0.002"
                value={params.volatilitySigma}
                onChange={(e) => handleParamChange('volatilitySigma', parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-1.5 bg-surface-subtle rounded cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-ink-muted uppercase">Book Density (κ)</span>
                <span className="text-sky-300 font-bold">{params.orderBookDensityKappa}</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="3.5"
                step="0.1"
                value={params.orderBookDensityKappa}
                onChange={(e) => handleParamChange('orderBookDensityKappa', parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-1.5 bg-surface-subtle rounded cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-ink-muted uppercase">Max Inventory (q_max)</span>
                <span className="text-ink-primary font-bold">±{params.maxInventoryLimit} Units</span>
              </div>
              <input
                type="range"
                min="2.0"
                max="20.0"
                step="1.0"
                value={params.maxInventoryLimit}
                onChange={(e) => handleParamChange('maxInventoryLimit', parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-1.5 bg-surface-subtle rounded cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-ink-muted uppercase">Quote Sizing / Level</span>
                <span className="text-ink-primary font-bold">{params.orderSizePerLevel} Units</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.5"
                step="0.05"
                value={params.orderSizePerLevel}
                onChange={(e) => handleParamChange('orderSizePerLevel', parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-1.5 bg-surface-subtle rounded cursor-pointer"
              />
            </div>

            <div className="p-2.5 bg-surface-card border border-line rounded-lg text-[10px] text-ink-muted space-y-1 mt-4 font-sans">
              <span className="font-bold text-ink-primary block uppercase mb-1">
                <i className="fa-solid fa-square-root-variable mr-1 text-sky-400"></i>
                Indifference Pricing Theorem
              </span>
              <p className="font-mono">• R(s, q, t) = s - q · γ · σ² · (T - t)</p>
              <p className="font-mono">• Optimal spread: δᵃ + δᵇ = γ·σ²·T + (2/γ)·ln(1 + γ/κ)</p>
              <p>• Suppresses quoting on adverse side to induce mean reversion of inventory back to zero.</p>
            </div>
          </div>
        </div>

        {/* COLUMN 2: DYNAMIC QUOTE LADDER & INVENTORY DEPTH */}
        <div className="col-span-12 lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-bold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-bars-staggered text-sky-400"></i>
              <span>Multi-Level Quote Ladder</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-bold">MAKER REBATES ACTIVE</span>
          </div>

          <div className="p-3 space-y-3">
            <div className="p-3 bg-surface-card border border-line rounded-lg space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-ink-muted uppercase">Inventory Equilibrium Gauge</span>
                <span className={`font-bold ${state.inventoryQ > 0 ? 'text-emerald-400' : state.inventoryQ < 0 ? 'text-rose-400' : 'text-ink-secondary'}`}>
                  {state.inventoryQ > 0 ? '+' : ''}{state.inventoryQ} / {params.maxInventoryLimit} ({inventoryPct.toFixed(0)}%)
                </span>
              </div>

              <div className="relative w-full h-3 bg-surface-primary border border-line rounded overflow-hidden">
                <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-ink-muted z-10"></div>

                {state.inventoryQ >= 0 ? (
                  <div
                    className="h-full bg-emerald-500 transition-transform duration-150 origin-left"
                    style={{
                      marginLeft: '50%',
                      width: '50%',
                      transform: `scaleX(${Math.max(0, inventoryPct / 100)})`,
                    }}
                  />
                ) : (
                  <div
                    className="h-full bg-rose-500 transition-transform duration-150 origin-right"
                    style={{
                      width: '50%',
                      transform: `scaleX(${Math.max(0, Math.abs(inventoryPct) / 100)})`,
                    }}
                  />
                )}
              </div>

              <div className="flex justify-between text-[10px] text-ink-muted">
                <span>Short Limit (-{params.maxInventoryLimit})</span>
                <span>Zero Equilibrium</span>
                <span>Long Limit (+{params.maxInventoryLimit})</span>
              </div>
            </div>

            <div className="bg-surface-card border border-line rounded-lg p-3 space-y-2 overflow-x-auto">
              <span className="text-[10px] text-ink-muted uppercase font-bold block mb-1">
                Active Order Book Placement (Skewed Around Reservation: ${state.reservationPrice.toFixed(2)})
              </span>

              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="border-b border-line-subtle text-[10px] text-ink-muted uppercase">
                    <th className="py-1 text-left">Level</th>
                    <th className="py-1 text-right text-emerald-400">Bid Price</th>
                    <th className="py-1 text-right text-emerald-400">Bid Size</th>
                    <th className="py-1 text-center">Spread</th>
                    <th className="py-1 text-left text-rose-400 pl-3">Ask Price</th>
                    <th className="py-1 text-right text-rose-400">Ask Size</th>
                    <th className="py-1 text-right text-ink-muted">Fill Prob</th>
                  </tr>
                </thead>
                <tbody>
                  {state.quoteLevels.map((lvl) => (
                    <tr key={lvl.level} className="border-b border-line-subtle hover:bg-surface-subtle/50 transition-colors duration-150">
                      <td className="py-2 text-left font-bold text-ink-muted">L{lvl.level}</td>
                      <td className="py-2 text-right font-bold text-emerald-400">${lvl.bidPrice.toFixed(2)}</td>
                      <td className="py-2 text-right text-ink-primary font-bold">{lvl.bidSize}</td>
                      <td className="py-2 text-center text-[10px] text-sky-300">{lvl.halfSpreadBps} bps</td>
                      <td className="py-2 text-left font-bold text-rose-400 pl-3">${lvl.askPrice.toFixed(2)}</td>
                      <td className="py-2 text-right text-ink-primary font-bold">{lvl.askSize}</td>
                      <td className="py-2 text-right text-ink-muted">{lvl.fillProbabilityPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex items-center justify-between p-2 bg-surface-primary border border-line rounded text-[11px]">
                <span className="text-ink-muted">Current Market Mid:</span>
                <span className="font-bold text-ink-primary">${state.midPrice.toFixed(2)}</span>
                <span className="text-ink-muted">Base Spread:</span>
                <span className="text-sky-300 font-bold">{state.spreadBps} bps</span>
              </div>
            </div>

            <div className="p-3 bg-surface-card border border-line rounded-lg space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-ink-muted uppercase flex items-center gap-1.5">
                  <i className="fa-solid fa-shield-virus text-amber-400"></i>
                  <span>VPIN Informed Toxicity Radar</span>
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${
                    state.toxicityRegime === 'TOXIC_SPIKE'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : state.toxicityRegime === 'ELEVATED'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {state.toxicityRegime}
                </span>
              </div>

              <div className="w-full h-1.5 bg-surface-primary border border-line rounded overflow-hidden">
                <div
                  className={`h-full ${
                    state.vpinToxicity > 0.65 ? 'bg-rose-500' : state.vpinToxicity > 0.45 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${state.vpinToxicity * 100}%` }}
                />
              </div>

              <div className="flex justify-between text-[10px] text-ink-muted">
                <span>0.00 (Zero Toxicity)</span>
                <span>Threshold: 0.70</span>
                <span>1.00 (Severe Toxicity)</span>
              </div>

              {state.toxicityRegime === 'TOXIC_SPIKE' && (
                <div className="p-2 bg-rose-500/10 border border-rose-500/40 rounded text-rose-300 text-[10px] flex items-center gap-2 font-sans">
                  <i className="fa-solid fa-triangle-exclamation"></i>
                  <span>Informed toxic flow detected. Quotes widened 2.2x to prevent adverse fills.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COLUMN 3: MAKER ALPHA BREAKDOWN & FILL TAPE */}
        <div className="col-span-12 lg:col-span-4 flex flex-col bg-surface-primary overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-bold text-ink-primary uppercase tracking-wider flex items-center gap-1.5">
              <i className="fa-solid fa-receipt text-emerald-400"></i>
              <span>Maker Alpha & Live Fills</span>
            </span>
            <span className="text-[10px] text-ink-muted">{state.totalFilledTradesCount} Fills Total</span>
          </div>

          <div className="p-3 space-y-3">
            <div className="p-3 bg-surface-card border border-line rounded-lg space-y-2">
              <span className="text-[10px] text-ink-muted uppercase font-bold block">
                Maker Alpha Decomposition
              </span>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Spread Capture PnL:</span>
                  <span className="text-emerald-400 font-bold">+${state.realizedSpreadPnlUsd.toFixed(2)}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-ink-muted">Inventory Mark-to-Market:</span>
                  <span className={`font-bold ${state.inventoryMarkToMarketPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {state.inventoryMarkToMarketPnlUsd >= 0 ? '+' : ''}${state.inventoryMarkToMarketPnlUsd.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-ink-muted">Maker Rebates (-1 bps):</span>
                  <span className="text-sky-300 font-bold">+${state.makerRebatesEarnedUsd.toFixed(2)}</span>
                </div>

                <div className="flex justify-between pt-1.5 border-t border-line-subtle text-sm">
                  <span className="text-ink-primary font-bold">Total Net Alpha:</span>
                  <span className="text-emerald-400 font-bold">+${state.netMakerPnlUsd.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col">
              <span className="text-[10px] text-ink-muted uppercase font-bold block mb-1.5">
                Real-Time Maker Fills Stream
              </span>

              <div className="space-y-1 max-h-80 overflow-y-auto">
                {fills.length > 0 ? (
                  fills.map((f) => (
                    <div
                      key={f.id}
                      className="p-2 bg-surface-card border border-line-subtle rounded flex items-center justify-between text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                            f.side === 'BUY'
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          }`}
                        >
                          {f.side}
                        </span>
                        <span className="font-bold text-ink-primary">${f.price.toFixed(2)}</span>
                        <span className="text-ink-muted">({f.size})</span>
                      </div>

                      <div className="text-right">
                        <span className="text-emerald-400 font-bold block">
                          +{f.spreadCapturedBps} bps (+${f.makerRebateUsd} reb)
                        </span>
                        <span className="text-[9px] text-ink-muted">
                          q post: {f.postInventoryQ > 0 ? '+' : ''}{f.postInventoryQ}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-ink-muted text-xs">
                    Listening for incoming market taker order fills...
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
