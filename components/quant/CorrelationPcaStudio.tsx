import React, { useState, useEffect, useMemo } from 'react';
import { correlationPcaService } from '@/services/quant/correlationPcaService';
import { soundService } from '@/services/system/soundService';
import { PcaEigenFactor } from '@/types';

interface CorrelationPcaStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const CorrelationPcaStudio: React.FC<CorrelationPcaStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState(() => correlationPcaService.getState());
  const [selectedFactorId, setSelectedFactorId] = useState<string>('PC1');
  const [selectedPair, setSelectedPair] = useState<{ a1: string; a2: string }>({ a1: 'BTC', a2: 'SOL' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = correlationPcaService.subscribe(() => {
      setState({ ...correlationPcaService.getState() });
    });
    return unsub;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleTimeframeChange = (tf: '7D' | '30D' | '90D' | '180D') => {
    correlationPcaService.setTimeframe(tf);
    showToast(`Matrix re-calibrated to ${tf} rolling window`);
  };

  const handleDeployBasket = (type: 'PC1_NEUTRAL_ALPHA' | 'PC2_SECTOR_SPREAD') => {
    soundService.playClick();
    const basket = correlationPcaService.deployEigenBasket(type, 100000);
    showToast(`Deployed $100K ${basket.name} Basket`);
  };

  const handleCloseBasket = (id: string) => {
    correlationPcaService.closeEigenBasket(id);
    showToast('Liquidated and closed Eigen-Basket');
  };

  const currentFactor: PcaEigenFactor | undefined = useMemo(() => {
    return state.eigenFactors.find(f => f.id === selectedFactorId) || state.eigenFactors[0];
  }, [state.eigenFactors, selectedFactorId]);

  const selectedPairCorr = useMemo(() => {
    const { a1, a2 } = selectedPair;
    return state.matrixData.matrix[a1]?.[a2] ?? 0.70;
  }, [state.matrixData, selectedPair]);

  const getCorrelationColor = (val: number, isSelf: boolean) => {
    if (isSelf) return 'bg-surface-subtle text-ink-muted font-bold';
    if (val >= 0.80) return 'bg-emerald-500/25 text-emerald-300 font-bold';
    if (val >= 0.65) return 'bg-sky-500/20 text-sky-300';
    if (val >= 0.40) return 'bg-amber-500/20 text-amber-300';
    if (val >= 0.20) return 'bg-purple-500/15 text-purple-300';
    return 'bg-rose-500/20 text-rose-300';
  };

  const timeframeBar = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-surface-elevated border-b border-line-subtle shrink-0">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center bg-surface-primary p-0.5 border border-line rounded">
          {(['7D', '30D', '90D', '180D'] as const).map(tf => (
            <button
              key={tf}
              type="button"
              onClick={() => handleTimeframeChange(tf)}
              className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono font-bold rounded transition-colors duration-150 ${
                state.matrixData.timeframe === tf
                  ? 'bg-accent-soft text-accent border border-accent/40'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <span
          className={`px-2 py-1 text-[10px] font-mono font-bold border rounded ${
            state.matrixData.regime === 'HIGH_SYSTEMIC_RISK'
              ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
          }`}
        >
          REGIME: {state.matrixData.regime.replace(/_/g, ' ')}
        </span>
      </div>

      <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
        <span className="text-ink-muted">
          Avg r: <strong className="text-sky-400">{state.matrixData.avgCrossCorrelation}</strong>
        </span>
        <span className="text-ink-muted">
          PC1 Beta: <strong className="text-amber-400">{state.eigenFactors[0]?.varianceExplainedPct}%</strong>
        </span>
        <span className="text-ink-muted hidden sm:inline">
          Eigen PnL:{' '}
          <strong className="text-emerald-400">
            +${state.totalUnrealizedPnlUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-hidden font-mono text-xs">
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 bg-surface-elevated border border-line text-sky-300 px-4 py-2 text-xs rounded-lg flex items-center gap-2 shadow-2xl">
          <i className="fa-solid fa-circle-check text-sky-400"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {!embedded && (
        <div className="px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <i className="fa-solid fa-braille text-sky-400 text-sm"></i>
            </div>
            <div>
              <span className="font-display text-sm font-bold text-ink-primary tracking-tight">
                Cross-Asset Correlation & PCA Eigen-Portfolio Lab
              </span>
              <p className="text-[11px] text-ink-muted font-sans">
                Multi-Asset Correlation Matrix, PCA Eigen-Factor Decomposition & Market-Neutral Alpha
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={() => { soundService.playClick(); onOpenOneTerminal(); }}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line text-sky-300 rounded text-xs font-bold transition-colors duration-150 flex items-center gap-1.5"
              >
                <i className="fa-solid fa-terminal text-[11px]"></i>
                <span>ONE CLI</span>
              </button>
            )}

            {onBackToTrade && (
              <button
                type="button"
                onClick={() => { soundService.playClick(); onBackToTrade(); }}
                className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary rounded text-xs transition-colors duration-150"
              >
                <i className="fa-solid fa-arrow-left mr-1"></i> Exit
              </button>
            )}
          </div>
        </div>
      )}

      {timeframeBar}

      {/* Main Multi-Column Cockpit */}
      <div className="flex-1 grid grid-cols-12 overflow-y-auto lg:overflow-hidden tabular-nums">
        {/* COLUMN 1: DYNAMIC CORRELATION HEATMAP MATRIX */}
        <div className="col-span-12 lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-hidden">
          <div className="p-3 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="font-bold text-ink-primary text-xs uppercase flex items-center gap-1.5">
              <i className="fa-solid fa-border-all text-sky-400"></i>
              <span>Rolling Pearson Heatmap ({state.matrixData.timeframe})</span>
            </span>
            <span className="text-[10px] text-ink-muted">10 Assets · Return Vectors</span>
          </div>

          <div className="flex-1 overflow-auto p-3 flex flex-col gap-3">
            <div className="border border-line bg-surface-card rounded overflow-x-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-surface-elevated text-[10px] text-ink-muted border-b border-line-subtle">
                    <th className="p-1.5 text-left pl-2 font-bold text-ink-primary">PAIR</th>
                    {state.matrixData.assets.map(sym => (
                      <th key={sym} className="p-1.5 font-bold">{sym}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[10px] divide-y divide-line-subtle">
                  {state.matrixData.assets.map(rowSym => (
                    <tr key={rowSym} className="hover:bg-surface-subtle/40">
                      <td className="p-1.5 text-left pl-2 font-bold text-ink-primary bg-surface-elevated/40">
                        {rowSym}
                      </td>
                      {state.matrixData.assets.map(colSym => {
                        const val = state.matrixData.matrix[rowSym]?.[colSym] ?? 0;
                        const isSelf = rowSym === colSym;
                        const isSelected = (selectedPair.a1 === rowSym && selectedPair.a2 === colSym) ||
                          (selectedPair.a1 === colSym && selectedPair.a2 === rowSym);
                        return (
                          <td
                            key={colSym}
                            onClick={() => {
                              if (!isSelf) {
                                soundService.playClick();
                                setSelectedPair({ a1: rowSym, a2: colSym });
                              }
                            }}
                            className={`p-1.5 cursor-pointer transition-colors duration-150 border border-line-subtle/40 ${getCorrelationColor(val, isSelf)} ${
                              isSelected ? 'ring-2 ring-sky-400 font-bold z-10' : ''
                            }`}
                            title={`${rowSym} vs ${colSym}: ${val}`}
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-surface-card border border-line rounded flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-1 bg-surface-primary border border-line rounded text-ink-primary font-bold text-xs">
                  {selectedPair.a1} ➔ {selectedPair.a2}
                </span>
                <div>
                  <span className="text-ink-muted block text-[10px]">Rolling Correlation</span>
                  <span className="text-sky-400 font-bold text-sm">{selectedPairCorr.toFixed(2)} r</span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-ink-muted block">Divergence Regime</span>
                <span className={`font-bold text-xs ${selectedPairCorr >= 0.75 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {selectedPairCorr >= 0.75 ? 'SYNCHRONIZED MACRO BETA' : 'IDIOSYNCRATIC DECOUPLING'}
                </span>
              </div>
            </div>

            <div className="p-3 bg-surface-card border border-line rounded space-y-1 text-[10px] text-ink-muted font-sans">
              <div className="flex items-center gap-1.5 text-ink-primary font-bold uppercase text-[11px]">
                <i className="fa-solid fa-square-root-variable text-sky-400"></i>
                <span>Pearson & Covariance Formulation</span>
              </div>
              <p className="font-mono">• r(X, Y) = Cov(X, Y) / (σ_X · σ_Y)</p>
              <p>• Systemic correlation (r &gt; 0.75) signals macro liquidity cascades overriding token fundamentals.</p>
              <p>• Low correlation (&lt; 0.40) reveals altcoin decoupling for pure relative-value alpha.</p>
            </div>
          </div>
        </div>

        {/* COLUMN 2: PCA EIGEN-FACTORS & ATTRIBUTION */}
        <div className="col-span-12 lg:col-span-4 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-y-auto">
          <div className="p-3 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="font-bold text-ink-primary text-xs uppercase flex items-center gap-1.5">
              <i className="fa-solid fa-chart-column text-amber-400"></i>
              <span>PCA Scree Plot & Eigenvalues</span>
            </span>
          </div>

          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[11px] text-ink-muted">
                <span>Principal Component Variance</span>
                <span className="text-amber-400 font-bold">Total Explained: 95.6%</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {state.eigenFactors.map(f => {
                  const isSelected = f.id === selectedFactorId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => { soundService.playClick(); setSelectedFactorId(f.id); }}
                      className={`min-h-[44px] sm:min-h-0 p-2 rounded border text-left flex flex-col gap-1 transition-colors duration-150 ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-500/50 text-ink-primary'
                          : 'bg-surface-card border-line text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-xs text-amber-400">{f.id}</span>
                        <span className="text-[10px] text-ink-muted">λ={f.eigenvalue}</span>
                      </div>
                      <span className="text-sm font-bold text-ink-primary">{f.varianceExplainedPct}%</span>
                      <div className="w-full bg-surface-primary h-1 rounded overflow-hidden">
                        <div
                          className="bg-amber-400 h-full"
                          style={{ width: `${(f.varianceExplainedPct / 70) * 100}%` }}
                        ></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {currentFactor && (
              <div className="p-3 bg-surface-card border border-line rounded space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-ink-primary text-xs uppercase">
                    {currentFactor.id}: {currentFactor.name}
                  </span>
                  <span className="text-[10px] text-sky-400">Eigenvector Loadings</span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                  {Object.entries(currentFactor.assetWeights).map(([sym, weight]) => (
                    <div key={sym} className="flex justify-between items-center py-0.5 border-b border-line-subtle">
                      <span className="text-ink-secondary font-bold">{sym}</span>
                      <span className={`font-mono font-bold ${weight > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {weight > 0 ? '+' : ''}{weight.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border border-line bg-surface-card rounded overflow-hidden">
              <div className="px-3 py-2 bg-surface-elevated border-b border-line-subtle flex justify-between items-center">
                <span className="font-bold text-ink-primary text-xs uppercase">30D Factor Attribution</span>
                <span className="text-[10px] text-emerald-400 font-bold">Rᵢ = βᵢ·Rₘ + αᵢ</span>
              </div>
              <table className="w-full text-[11px] text-left">
                <thead className="bg-surface-primary text-ink-muted border-b border-line-subtle">
                  <tr>
                    <th className="p-2">Asset</th>
                    <th className="p-2">30D Return</th>
                    <th className="p-2">Market Beta</th>
                    <th className="p-2 text-right">Alpha (α)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.attributions.map(att => (
                    <tr key={att.asset} className="hover:bg-surface-subtle/40 transition-colors duration-150">
                      <td className="p-2 font-bold text-ink-primary">{att.asset}</td>
                      <td className="p-2 text-ink-secondary">+{att.totalReturn30d}%</td>
                      <td className="p-2 text-amber-400">{att.marketBeta}x</td>
                      <td className={`p-2 text-right font-bold ${att.idiosyncraticAlpha > 5 ? 'text-emerald-400' : 'text-ink-muted'}`}>
                        {att.idiosyncraticAlpha > 0 ? '+' : ''}{att.idiosyncraticAlpha}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* COLUMN 3: 1-CLICK EIGEN-BASKETS & MONITOR */}
        <div className="col-span-12 lg:col-span-3 flex flex-col bg-surface-primary overflow-hidden">
          <div className="p-3 bg-surface-elevated/60 border-b border-line-subtle flex items-center justify-between">
            <span className="font-bold text-ink-primary text-xs uppercase flex items-center gap-1.5">
              <i className="fa-solid fa-shapes text-emerald-400"></i>
              <span>Eigen-Portfolios ({state.activeBaskets.filter(b => b.status === 'ACTIVE').length})</span>
            </span>
          </div>

          <div className="p-3 border-b border-line-subtle bg-surface-card space-y-2">
            <span className="text-[10px] text-ink-muted block uppercase font-bold">1-Click Pure Factor Deployment</span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleDeployBasket('PC1_NEUTRAL_ALPHA')}
                className="min-h-[44px] sm:min-h-0 w-full py-2 px-3 rounded bg-sky-500 hover:bg-sky-400 text-black font-bold text-xs transition-colors duration-150 flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <i className="fa-solid fa-scale-balanced text-[11px]"></i>
                  <span>Deploy PC1-Neutral Alpha</span>
                </span>
                <span className="text-[10px] bg-black/20 px-1.5 py-0.5 rounded">$100K</span>
              </button>

              <button
                type="button"
                onClick={() => handleDeployBasket('PC2_SECTOR_SPREAD')}
                className="min-h-[44px] sm:min-h-0 w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors duration-150 flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <i className="fa-solid fa-arrows-split-up-and-left text-[11px]"></i>
                  <span>Deploy PC2 Sector Spread</span>
                </span>
                <span className="text-[10px] bg-black/20 px-1.5 py-0.5 rounded">$100K</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {state.activeBaskets.map((basket) => {
              const isActive = basket.status === 'ACTIVE';
              return (
                <div
                  key={basket.id}
                  className={`p-3 border rounded transition-colors duration-150 flex flex-col gap-2 ${
                    isActive
                      ? 'bg-surface-card border-sky-500/30'
                      : 'bg-surface-primary border-line opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink-primary text-xs">{basket.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                      isActive ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' : 'bg-surface-subtle text-ink-muted border-line'
                    }`}>
                      {basket.status}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] bg-surface-primary p-2 rounded border border-line-subtle">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Capital Sized:</span>
                      <span className="text-ink-primary font-bold">${basket.notionalUsd.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Neutrality Score:</span>
                      <span className="text-emerald-400 font-bold">{basket.factorNeutralityScore}% Beta Flat</span>
                    </div>

                    <div className="pt-1 border-t border-line-subtle space-y-0.5">
                      <span className="text-[10px] text-ink-muted block uppercase">Leg Allocation:</span>
                      {basket.legs.map((leg, i) => (
                        <div key={i} className="flex justify-between text-[10px]">
                          <span className={leg.side === 'LONG' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                            {leg.side} {leg.asset}
                          </span>
                          <span className="text-ink-secondary">${leg.notionalUsd.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between pt-1 border-t border-line-subtle">
                      <span className="text-ink-muted">Unrealized PnL:</span>
                      <span className={`font-bold ${basket.unrealizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {basket.unrealizedPnlUsd >= 0 ? '+' : ''}${basket.unrealizedPnlUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {isActive && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCloseBasket(basket.id)}
                        className="min-h-[44px] sm:min-h-0 w-full py-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-bold transition-colors duration-150 flex items-center justify-center gap-1"
                      >
                        <i className="fa-solid fa-xmark"></i>
                        <span>Liquidate & Unwind Basket</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
