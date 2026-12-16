import React, { useState, useEffect, useMemo } from 'react';
import { volatilitySurfaceService } from '@/services/quant/volatilitySurfaceService';
import { soundService } from '@/services/system/soundService';
import {
  VolSurfacePoint,
  VolTermStructurePoint,
  GammaScalpingSimulation,
  VrpTradeBasket,
} from '@/types';

interface VolatilitySurfaceStudioProps {
  embedded?: boolean;
  asset?: 'BTC' | 'ETH' | 'SOL';
  onAssetChange?: (asset: 'BTC' | 'ETH' | 'SOL') => void;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const VolatilitySurfaceStudio: React.FC<VolatilitySurfaceStudioProps> = ({
  embedded = false,
  asset: controlledAsset,
  onAssetChange,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [internalAsset, setInternalAsset] = useState<'BTC' | 'ETH' | 'SOL'>(() =>
    controlledAsset ?? volatilitySurfaceService.getAsset()
  );
  const asset = controlledAsset ?? internalAsset;

  const [surfacePoints, setSurfacePoints] = useState<VolSurfacePoint[]>(() =>
    volatilitySurfaceService.getSurfacePoints()
  );
  const [termStructure, setTermStructure] = useState<VolTermStructurePoint[]>(() =>
    volatilitySurfaceService.getTermStructure()
  );
  const [gammaScalp, setGammaScalp] = useState<GammaScalpingSimulation>(() =>
    volatilitySurfaceService.getGammaScalpState()
  );
  const [vrpBaskets, setVrpBaskets] = useState<VrpTradeBasket[]>(() =>
    volatilitySurfaceService.getVrpBaskets()
  );

  const [surfaceMode, setSurfaceMode] = useState<'3D_SURFACE' | 'SMILE_CURVES' | 'HEATMAP'>('3D_SURFACE');
  const [selectedDte, setSelectedDte] = useState<number>(30);
  const [hoveredPoint, setHoveredPoint] = useState<VolSurfacePoint | null>(null);

  const [vrpStrategy, setVrpStrategy] = useState<'SHORT_STRADDLE' | 'IRON_CONDOR' | 'VOL_CARRY'>('SHORT_STRADDLE');
  const [vrpCapital, setVrpCapital] = useState<number>(100000);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (controlledAsset && controlledAsset !== volatilitySurfaceService.getAsset()) {
      volatilitySurfaceService.setAsset(controlledAsset);
    }
  }, [controlledAsset]);

  useEffect(() => {
    const unsub = volatilitySurfaceService.subscribe(() => {
      setInternalAsset(volatilitySurfaceService.getAsset());
      setSurfacePoints(volatilitySurfaceService.getSurfacePoints());
      setTermStructure(volatilitySurfaceService.getTermStructure());
      setGammaScalp({ ...volatilitySurfaceService.getGammaScalpState() });
      setVrpBaskets([...volatilitySurfaceService.getVrpBaskets()]);
    });
    return unsub;
  }, []);

  const handleAssetChange = (newAsset: 'BTC' | 'ETH' | 'SOL') => {
    setInternalAsset(newAsset);
    volatilitySurfaceService.setAsset(newAsset);
    onAssetChange?.(newAsset);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleExecuteVrp = () => {
    const basket = volatilitySurfaceService.executeVrpBasket(asset, vrpStrategy, vrpCapital);
    showToast(`Deployed ${basket.strategy.replace('_', ' ')} VRP Basket ($${(vrpCapital / 1000).toFixed(0)}k)`);
  };

  const handleCloseBasket = (id: string) => {
    volatilitySurfaceService.closeVrpBasket(id);
    showToast(`Closed VRP basket ${id}`);
  };

  const handleZeroDelta = () => {
    volatilitySurfaceService.triggerManualDeltaZeroing();
    showToast('Hedged net delta to 0.00 via Perpetual Futures');
  };

  const handleResetScalp = () => {
    volatilitySurfaceService.resetScalpingSimulation();
    showToast('Reset dynamic gamma scalping simulation');
  };

  const selectedExpiryPoints = useMemo(() => {
    return surfacePoints.filter((p) => p.dte === selectedDte);
  }, [surfacePoints, selectedDte]);

  const atm30dTerm = useMemo(() => {
    return termStructure.find((t) => t.dte === 30) || termStructure[0];
  }, [termStructure]);

  const totalVrpPnl = useMemo(() => {
    return vrpBaskets.reduce((sum, b) => sum + (b.status === 'ACTIVE' ? b.unrealizedPnlUsd : 0), 0);
  }, [vrpBaskets]);

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none">
      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 flex items-center gap-2 px-4 py-2.5 bg-surface-elevated border border-accent/50 shadow-2xl rounded-lg text-xs font-mono text-ink-primary animate-fadeIn">
          <i className="fa-solid fa-check text-emerald-400"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Standalone Masthead (Hidden when embedded inside Options & Volatility Studio) */}
      {!embedded && (
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-surface-elevated border-b border-line-subtle">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="font-display text-sm font-semibold text-ink-primary">
                3D Volatility Surface & Greeks
              </h1>
              <p className="text-[11px] text-ink-muted">SABR / SVI Calibration · Dynamic Gamma Scalping</p>
            </div>

            <div className="flex items-center bg-surface-primary border border-line rounded-lg p-0.5">
              {(['BTC', 'ETH', 'SOL'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => handleAssetChange(a)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                    asset === a ? 'bg-accent text-black' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
            <div>
              <span className="text-ink-muted mr-1.5">Spot</span>
              <span className="font-semibold text-ink-primary">${gammaScalp.underlyingPrice.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-ink-muted mr-1.5">30D ATM IV</span>
              <span className="font-semibold text-accent">{atm30dTerm?.atmIv}%</span>
            </div>
            <div>
              <span className="text-ink-muted mr-1.5">30D RV</span>
              <span className="font-semibold text-ink-secondary">{atm30dTerm?.realizedVol}%</span>
            </div>
            <div>
              <span className="text-ink-muted mr-1.5">VRP</span>
              <span className="font-semibold text-emerald-400">+{atm30dTerm?.vrpSpread} pts</span>
            </div>
            <button
              type="button"
              onClick={handleZeroDelta}
              className="px-3 py-1.5 rounded-lg bg-accent text-black font-sans font-semibold text-xs hover:brightness-105 transition-all"
            >
              Delta Zero
            </button>
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-3 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary font-sans text-xs transition-colors"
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
                Back
              </button>
            )}
          </div>
        </header>
      )}

      {/* Main 3-Column Analytical Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
        {/* Column 1: Term Structure & VRP Harvest (3/12) */}
        <section className="lg:col-span-3 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-elevated/40 overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-display font-semibold text-ink-primary">Term Structure & Skew</span>
            <span className="text-[11px] font-mono text-ink-muted">SABR Fit · {asset}</span>
          </div>

          <div className="p-2.5 border-b border-line-subtle">
            <table className="w-full text-left text-[11px] font-mono tabular-nums">
              <thead>
                <tr className="border-b border-line-subtle text-[10px] text-ink-muted uppercase">
                  <th className="py-1.5 font-medium">Exp</th>
                  <th className="py-1.5 text-right font-medium">ATM IV</th>
                  <th className="py-1.5 text-right font-medium">RV</th>
                  <th className="py-1.5 text-right font-medium">VRP</th>
                  <th className="py-1.5 text-right font-medium">25Δ RR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {termStructure.map((term) => (
                  <tr
                    key={term.expiry}
                    onClick={() => {
                      soundService.playClick();
                      setSelectedDte(term.dte);
                    }}
                    className={`cursor-pointer transition-colors ${
                      selectedDte === term.dte
                        ? 'bg-accent-soft text-ink-primary font-semibold'
                        : 'hover:bg-surface-card text-ink-secondary'
                    }`}
                  >
                    <td className="py-2 font-semibold">{term.expiry}</td>
                    <td className="py-2 text-right text-accent">{term.atmIv}%</td>
                    <td className="py-2 text-right text-ink-secondary">{term.realizedVol}%</td>
                    <td className="py-2 text-right text-emerald-400 font-semibold">+{term.vrpSpread}</td>
                    <td className="py-2 text-right text-ink-muted">
                      {term.rr25 > 0 ? '+' : ''}{term.rr25}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* VRP Harvest Yield Engine */}
          <div className="p-3.5 border-b border-line-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-semibold text-ink-primary">Harvest VRP Yield</span>
              <span className="text-[11px] font-mono text-ink-muted">IV vs RV</span>
            </div>

            <div>
              <label className="text-[10px] font-mono text-ink-muted uppercase block mb-1.5">Structure</label>
              <div className="grid grid-cols-3 gap-1">
                {(['SHORT_STRADDLE', 'IRON_CONDOR', 'VOL_CARRY'] as const).map((strat) => (
                  <button
                    key={strat}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setVrpStrategy(strat);
                    }}
                    className={`py-1.5 px-1 text-[10px] font-mono font-semibold rounded border transition-colors ${
                      vrpStrategy === strat
                        ? 'bg-accent-soft border-accent/50 text-accent'
                        : 'bg-surface-card border-line text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {strat.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1.5">
                <span className="text-ink-muted uppercase">Allocation</span>
                <span className="text-ink-primary font-semibold">${(vrpCapital / 1000).toLocaleString()}k</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[50000, 100000, 250000].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setVrpCapital(cap)}
                    className={`py-1.5 text-[11px] font-mono tabular-nums rounded border transition-colors ${
                      vrpCapital === cap
                        ? 'bg-surface-subtle border-accent/50 text-ink-primary font-semibold'
                        : 'bg-surface-card border-line text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    ${cap / 1000}k
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExecuteVrp}
              className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition-colors"
            >
              Deploy {vrpStrategy.replace('_', ' ')}
            </button>
          </div>

          {/* Active VRP Baskets */}
          <div className="p-3.5 flex-1">
            <div className="flex justify-between items-center mb-2 text-[11px]">
              <span className="font-semibold text-ink-secondary uppercase tracking-wide">Active VRP Baskets</span>
              <span className={`font-mono tabular-nums font-semibold ${totalVrpPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totalVrpPnl >= 0 ? '+' : ''}${totalVrpPnl.toFixed(2)}
              </span>
            </div>

            <div className="divide-y divide-line-subtle border border-line rounded-lg bg-surface-card">
              {vrpBaskets.map((basket) => (
                <div
                  key={basket.id}
                  className="p-2.5 flex items-center justify-between text-xs font-mono tabular-nums"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-ink-primary font-semibold">
                      <span>{basket.asset}</span>
                      <span className="text-ink-muted font-normal">·</span>
                      <span className="text-[11px] text-ink-secondary font-normal">{basket.strategy.replace('_', ' ')}</span>
                    </div>
                    <div className="text-[10px] text-ink-muted mt-0.5">
                      IV {basket.entryIv}% vs RV {basket.entryRv}% (+{basket.vrpSpread} pts)
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`font-semibold block ${basket.unrealizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {basket.unrealizedPnlUsd >= 0 ? '+' : ''}${basket.unrealizedPnlUsd.toFixed(2)}
                    </span>
                    {basket.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => handleCloseBasket(basket.id)}
                        className="text-[10px] text-rose-400 hover:underline font-sans"
                      >
                        Unwind
                      </button>
                    ) : (
                      <span className="text-[10px] text-ink-muted font-sans">Closed</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Column 2: 3D Surface / Smile / Heatmap + Greeks Chain (6/12) */}
        <section className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-line-subtle bg-surface-primary overflow-hidden">
          <div className="px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between gap-2">
            <span className="font-display font-semibold text-xs text-ink-primary">
              Implied Volatility Surface ({asset})
            </span>

            <div className="flex items-center bg-surface-primary border border-line rounded-lg p-0.5 font-mono text-[11px]">
              {(['3D_SURFACE', 'SMILE_CURVES', 'HEATMAP'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setSurfaceMode(mode);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    surfaceMode === mode
                      ? 'bg-surface-card text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {mode === '3D_SURFACE' ? '3D Wireframe' : mode === 'SMILE_CURVES' ? 'Smile Skew' : 'Heatmap'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 p-3.5 overflow-y-auto space-y-3.5">
            {surfaceMode === '3D_SURFACE' && (
              <div className="bg-surface-card border border-line rounded-xl p-3">
                <div className="w-full flex justify-between text-[11px] font-mono text-ink-muted mb-2">
                  <span>Maturity (DTE) × Moneyness (σ)</span>
                  <span className="text-accent font-semibold">Interactive SVI Fit · {selectedDte}D Active</span>
                </div>

                <svg viewBox="0 0 640 250" className="w-full h-60 bg-surface-primary border border-line-subtle rounded-lg">
                  {[
                    { dte: 1, yOffset: 185 },
                    { dte: 7, yOffset: 162 },
                    { dte: 14, yOffset: 138 },
                    { dte: 30, yOffset: 114 },
                    { dte: 60, yOffset: 90 },
                    { dte: 90, yOffset: 66 },
                    { dte: 180, yOffset: 42 },
                  ].map((row, rIdx) => {
                    const pointsInRow = surfacePoints.filter((p) => p.dte === row.dte);
                    if (pointsInRow.length === 0) return null;

                    const pathStr = pointsInRow
                      .map((p, pIdx) => {
                        const x = 54 + pIdx * 60 + rIdx * 12;
                        const y = row.yOffset - (p.ivPct - 35) * 1.8;
                        return `${pIdx === 0 ? 'M' : 'L'} ${x} ${y}`;
                      })
                      .join(' ');

                    return (
                      <g key={row.dte}>
                        <path
                          d={pathStr}
                          fill="none"
                          stroke={row.dte === selectedDte ? 'var(--accent-color, #fcd535)' : '#38BDF8'}
                          strokeWidth={row.dte === selectedDte ? '2.4' : '1.2'}
                          strokeOpacity={row.dte === selectedDte ? '1.0' : '0.55'}
                        />
                        {pointsInRow.map((p, pIdx) => {
                          const x = 54 + pIdx * 60 + rIdx * 12;
                          const y = row.yOffset - (p.ivPct - 35) * 1.8;
                          const isHovered = hoveredPoint?.strike === p.strike && hoveredPoint?.dte === p.dte;
                          return (
                            <circle
                              key={`${p.dte}-${p.strike}`}
                              cx={x}
                              cy={y}
                              r={isHovered ? 5 : 2.6}
                              fill={isHovered ? '#10b981' : row.dte === selectedDte ? 'var(--accent-color, #fcd535)' : '#38BDF8'}
                              className="cursor-pointer transition-all"
                              onMouseEnter={() => setHoveredPoint(p)}
                            />
                          );
                        })}
                        <text x={32 + rIdx * 12} y={row.yOffset} fill="var(--text-muted, #949eae)" fontSize="9" fontFamily="JetBrains Mono, monospace">
                          {row.dte}D
                        </text>
                      </g>
                    );
                  })}

                  <text x="320" y="240" fill="var(--text-muted, #949eae)" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                    Strike Moneyness (0.80x Put Wing → 1.00x ATM → 1.20x Call Wing)
                  </text>
                </svg>

                {hoveredPoint && (
                  <div className="mt-2.5 pt-2.5 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
                    <span className="font-semibold text-ink-primary">
                      {asset} {hoveredPoint.expiryLabel} ${hoveredPoint.strike.toLocaleString()} ({(hoveredPoint.moneyness * 100).toFixed(0)}%)
                    </span>
                    <span className="text-accent font-semibold">IV {hoveredPoint.ivPct}%</span>
                    <span className="text-sky-400">Δ {hoveredPoint.delta}</span>
                    <span className="text-emerald-400">𝒱 ${hoveredPoint.vega}</span>
                    <span className="text-ink-secondary">
                      C/P ${hoveredPoint.callPrice} / ${hoveredPoint.putPrice}
                    </span>
                  </div>
                )}
              </div>
            )}

            {surfaceMode === 'SMILE_CURVES' && (
              <div className="bg-surface-card border border-line rounded-xl p-3">
                <div className="flex justify-between text-[11px] font-mono text-ink-muted mb-2">
                  <span>Term Skew Overlay</span>
                  <div className="flex items-center gap-3">
                    <span className="text-accent">— 0DTE</span>
                    <span className="text-sky-400">— 30D</span>
                    <span className="text-emerald-400">— 180D</span>
                  </div>
                </div>

                <svg viewBox="0 0 600 220" className="w-full h-56 bg-surface-primary border border-line-subtle rounded-lg">
                  <line x1="40" y1="45" x2="580" y2="45" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />
                  <line x1="40" y1="105" x2="580" y2="105" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />
                  <line x1="40" y1="165" x2="580" y2="165" stroke="var(--border-subtle, #1c222b)" strokeDasharray="3,3" />

                  <path d="M 60 70 Q 200 150, 320 145 T 560 110" fill="none" stroke="var(--accent-color, #fcd535)" strokeWidth="2.2" />
                  <path d="M 60 85 Q 200 135, 320 130 T 560 100" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
                  <path d="M 60 95 Q 200 120, 320 115 T 560 90" fill="none" stroke="#10b981" strokeWidth="2.2" />

                  <text x="50" y="36" fill="var(--text-muted, #949eae)" fontSize="10" fontFamily="JetBrains Mono, monospace">70% IV</text>
                  <text x="50" y="100" fill="var(--text-muted, #949eae)" fontSize="10" fontFamily="JetBrains Mono, monospace">55% IV</text>
                  <text x="50" y="160" fill="var(--text-muted, #949eae)" fontSize="10" fontFamily="JetBrains Mono, monospace">40% IV</text>
                  <text x="60" y="206" fill="var(--text-muted, #949eae)" fontSize="10" fontFamily="JetBrains Mono, monospace">0.80x Put</text>
                  <text x="320" y="206" fill="var(--text-muted, #949eae)" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono, monospace">1.00x ATM</text>
                  <text x="560" y="206" fill="var(--text-muted, #949eae)" fontSize="10" textAnchor="end" fontFamily="JetBrains Mono, monospace">1.20x Call</text>
                </svg>
              </div>
            )}

            {surfaceMode === 'HEATMAP' && (
              <div className="bg-surface-card border border-line rounded-xl p-3 overflow-x-auto">
                <table className="w-full text-center text-[11px] font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th className="py-2 text-left">Expiry</th>
                      {[0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2].map((m) => (
                        <th key={m} className="py-2 font-medium">{m.toFixed(2)}x</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {termStructure.map((term) => {
                      const pts = surfacePoints.filter((p) => p.dte === term.dte);
                      return (
                        <tr key={term.dte}>
                          <td className="py-2 text-left font-semibold text-ink-primary">{term.expiry}</td>
                          {pts.map((p) => {
                            const intensity = Math.min(1, Math.max(0.08, (p.ivPct - 35) / 40));
                            return (
                              <td
                                key={p.strike}
                                className="py-2 px-1.5"
                                style={{ backgroundColor: `rgba(56, 189, 248, ${intensity * 0.28})` }}
                              >
                                <span className="font-semibold text-ink-primary">{p.ivPct}%</span>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Selected Expiry Contract Greeks Strip */}
            <div className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex justify-between items-center text-xs">
                <span className="font-display font-semibold text-ink-primary">
                  {asset} {selectedDte}D Greeks Strip
                </span>
                <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                  Underlying ${gammaScalp.underlyingPrice.toFixed(2)}
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left text-[11px] font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-line-subtle text-[10px] text-ink-muted uppercase bg-surface-elevated/40">
                      <th className="py-2 px-3">Strike</th>
                      <th className="py-2 px-2 text-right">Moneyness</th>
                      <th className="py-2 px-2 text-right">IV</th>
                      <th className="py-2 px-2 text-right">Delta (Δ)</th>
                      <th className="py-2 px-2 text-right">Gamma (Γ)</th>
                      <th className="py-2 px-2 text-right">Vega (𝒱)</th>
                      <th className="py-2 px-2 text-right">Call</th>
                      <th className="py-2 px-3 text-right">Put</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {selectedExpiryPoints.map((p) => (
                      <tr key={p.strike} className="hover:bg-surface-subtle/60 transition-colors">
                        <td className="py-2 px-3 font-semibold text-ink-primary">${p.strike.toLocaleString()}</td>
                        <td className="py-2 px-2 text-right text-ink-muted">{p.moneyness}x</td>
                        <td className="py-2 px-2 text-right text-accent font-semibold">{p.ivPct}%</td>
                        <td className="py-2 px-2 text-right text-sky-400">{p.delta}</td>
                        <td className="py-2 px-2 text-right text-ink-secondary">{p.gamma}</td>
                        <td className="py-2 px-2 text-right text-emerald-400">${p.vega}</td>
                        <td className="py-2 px-2 text-right text-ink-primary">${p.callPrice}</td>
                        <td className="py-2 px-3 text-right text-ink-primary">${p.putPrice}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Column 3: Dynamic Gamma Scalping & Net Greeks (3/12) */}
        <section className="lg:col-span-3 flex flex-col bg-surface-elevated/40 overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between">
            <span className="text-xs font-display font-semibold text-ink-primary">Dynamic Gamma Scalp</span>
            <span className="text-[11px] font-mono text-emerald-400">Auto-Hedge On</span>
          </div>

          <div className="p-3.5 space-y-4">
            {/* Net Greeks Grid */}
            <div>
              <span className="text-[10px] font-mono text-ink-muted uppercase block mb-2">
                Straddle Net Greeks ($150k Book)
              </span>
              <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                <div className="p-2.5 bg-surface-card border border-line rounded-lg">
                  <span className="text-[10px] text-ink-muted block uppercase">Net Delta</span>
                  <span
                    className={`font-semibold text-sm ${
                      Math.abs(gammaScalp.netDelta) >= gammaScalp.rebalanceThresholdDelta
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {gammaScalp.netDelta > 0 ? '+' : ''}{gammaScalp.netDelta} {asset}
                  </span>
                </div>

                <div className="p-2.5 bg-surface-card border border-line rounded-lg">
                  <span className="text-[10px] text-ink-muted block uppercase">Net Gamma</span>
                  <span className="font-semibold text-sm text-accent">+{gammaScalp.netGamma}</span>
                </div>

                <div className="p-2.5 bg-surface-card border border-line rounded-lg">
                  <span className="text-[10px] text-ink-muted block uppercase">Net Vega</span>
                  <span className="font-semibold text-sm text-sky-400">+${gammaScalp.netVega}/%</span>
                </div>

                <div className="p-2.5 bg-surface-card border border-line rounded-lg">
                  <span className="text-[10px] text-ink-muted block uppercase">Daily Theta</span>
                  <span className="font-semibold text-sm text-rose-400">${gammaScalp.netTheta}/d</span>
                </div>
              </div>
            </div>

            {/* Alpha vs Theta Breakdown */}
            <div className="p-3 bg-surface-card border border-line rounded-lg space-y-2 text-xs font-mono tabular-nums">
              <span className="text-[10px] text-ink-muted uppercase block font-semibold">
                Scalp Alpha vs. Theta Drag
              </span>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-ink-muted font-sans">Volatility Alpha</span>
                  <span className="text-emerald-400 font-semibold">+${gammaScalp.accumulatedScalpPnlUsd.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted font-sans">Theta Decay</span>
                  <span className="text-rose-400 font-semibold">-${gammaScalp.thetaDecayCostUsd.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-line-subtle">
                  <span className="text-ink-primary font-sans font-semibold">Net Gamma Harvest</span>
                  <span
                    className={`font-semibold text-sm ${
                      gammaScalp.netGammaHarvestUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {gammaScalp.netGammaHarvestUsd >= 0 ? '+' : ''}${gammaScalp.netGammaHarvestUsd.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between text-[10px] text-ink-muted pt-1">
                <span>{gammaScalp.rebalanceEventsCount} hedge fills</span>
                <span>Band ±{gammaScalp.rebalanceThresholdDelta} Δ</span>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleZeroDelta}
                className="w-full py-2.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-xs transition-all"
              >
                Rebalance Delta to Zero
              </button>

              <button
                type="button"
                onClick={handleResetScalp}
                className="w-full py-2 rounded-lg bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary transition-colors text-xs"
              >
                Reset Scalping Simulation
              </button>
            </div>

            <div className="p-3 bg-surface-card border border-line-subtle rounded-lg text-[11px] text-ink-muted space-y-1 leading-relaxed">
              <div className="font-semibold text-ink-secondary">Gamma Scalping Identity</div>
              <p className="font-mono text-[10px] text-ink-secondary">ΔΠ ≈ ½ Γ (ΔS)² + Θ Δt</p>
              <p>Continuous delta zeroing locks in convexity when realized volatility outpaces implied volatility.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
