import React, { useState, useEffect, useMemo } from 'react';
import { statArbService } from '@/services/quant/statArbService';
import { soundService } from '@/services/system/soundService';
import { StatArbPair, ActivePairsBasket } from '@/types';

interface StatArbStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const StatArbStudio: React.FC<StatArbStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [pairs, setPairs] = useState<StatArbPair[]>(() => statArbService.getPairs());
  const [activeBaskets, setActiveBaskets] = useState<ActivePairsBasket[]>(() => statArbService.getActiveBaskets());
  const [selectedPairId, setSelectedPairId] = useState<string>('ETH-BTC');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [tradeCapital, setTradeCapital] = useState<number>(25000);
  const [bottomTab, setBottomTab] = useState<'BASKETS' | 'MATRIX'>('BASKETS');
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; y: number; zScore: number; spread: number; time: number } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = statArbService.subscribe((updatedPairs, updatedBaskets) => {
      setPairs(updatedPairs);
      setActiveBaskets(updatedBaskets);
    });
    return unsub;
  }, []);

  const selectedPair = useMemo(() => {
    return pairs.find((p) => p.id === selectedPairId) || pairs[0];
  }, [pairs, selectedPairId]);

  const filteredPairs = useMemo(() => {
    if (sectorFilter === 'ALL') return pairs;
    return pairs.filter((p) => p.sector === sectorFilter);
  }, [pairs, sectorFilter]);

  const totalAllocatedCapital = useMemo(() => {
    return activeBaskets.filter((b) => b.status === 'OPEN').reduce((sum, b) => sum + b.allocatedCapitalUsd, 0);
  }, [activeBaskets]);

  const totalUnrealizedPnl = useMemo(() => {
    return activeBaskets.filter((b) => b.status === 'OPEN').reduce((sum, b) => sum + b.unrealizedPnlUsd, 0);
  }, [activeBaskets]);

  const bestAlphaYield = useMemo(() => {
    return pairs.reduce((max, p) => (p.annualizedAlphaYield > max ? p.annualizedAlphaYield : max), 0);
  }, [pairs]);

  const handleExecuteBasket = () => {
    if (!selectedPair) return;
    const basket = statArbService.executePairsBasket(selectedPair.id, tradeCapital);
    if (basket) {
      setToastMessage(`Executed ${basket.pairLabel} Neutral Basket ($${(tradeCapital / 1000).toFixed(0)}k allocation)`);
      setTimeout(() => setToastMessage(null), 4500);
    }
  };

  const handleCloseBasket = (basketId: string) => {
    statArbService.closePairsBasket(basketId);
    setToastMessage(`Reverted and closed Basket ${basketId}`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const matrixAssets = ['BTC', 'ETH', 'SOL', 'AVAX', 'SUI', 'NEAR', 'LINK', 'DOGE'];
  const correlationMatrix: Record<string, Record<string, number>> = {
    BTC: { BTC: 1.0, ETH: 0.88, SOL: 0.74, AVAX: 0.69, SUI: 0.62, NEAR: 0.71, LINK: 0.78, DOGE: 0.65 },
    ETH: { BTC: 0.88, ETH: 1.0, SOL: 0.81, AVAX: 0.77, SUI: 0.68, NEAR: 0.79, LINK: 0.84, DOGE: 0.68 },
    SOL: { BTC: 0.74, ETH: 0.81, SOL: 1.0, AVAX: 0.82, SUI: 0.79, NEAR: 0.76, LINK: 0.72, DOGE: 0.71 },
    AVAX: { BTC: 0.69, ETH: 0.77, SOL: 0.82, AVAX: 1.0, SUI: 0.73, NEAR: 0.74, LINK: 0.75, DOGE: 0.67 },
    SUI: { BTC: 0.62, ETH: 0.68, SOL: 0.79, AVAX: 0.73, SUI: 1.0, NEAR: 0.72, LINK: 0.65, DOGE: 0.64 },
    NEAR: { BTC: 0.71, ETH: 0.79, SOL: 0.76, AVAX: 0.74, SUI: 0.72, NEAR: 1.0, LINK: 0.74, DOGE: 0.69 },
    LINK: { BTC: 0.78, ETH: 0.84, SOL: 0.72, AVAX: 0.75, SUI: 0.65, NEAR: 0.74, LINK: 1.0, DOGE: 0.66 },
    DOGE: { BTC: 0.65, ETH: 0.68, SOL: 0.71, AVAX: 0.67, SUI: 0.64, NEAR: 0.69, LINK: 0.66, DOGE: 1.0 },
  };

  const renderZScoreChart = () => {
    if (!selectedPair || !selectedPair.historicalSpread || selectedPair.historicalSpread.length === 0) {
      return null;
    }

    const width = 760;
    const height = 240;
    const padX = 40;
    const padY = 24;
    const minZ = -4.0;
    const maxZ = 4.0;

    const scaleX = (idx: number) => padX + (idx / (selectedPair.historicalSpread.length - 1)) * (width - padX * 2);
    const scaleY = (z: number) => {
      const clamped = Math.max(minZ, Math.min(maxZ, z));
      return height - padY - ((clamped - minZ) / (maxZ - minZ)) * (height - padY * 2);
    };

    const y0 = scaleY(0);
    const yUpper2 = scaleY(2.0);
    const yLower2 = scaleY(-2.0);
    const yUpper35 = scaleY(3.5);
    const yLower35 = scaleY(-3.5);

    const points = selectedPair.historicalSpread.map((pt, idx) => ({
      x: scaleX(idx),
      y: scaleY(pt.zScore),
      pt,
    }));

    const pathD = points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, '');

    const areaD = `${pathD} L ${points[points.length - 1].x} ${y0} L ${points[0].x} ${y0} Z`;
    const lastPoint = points[points.length - 1];

    return (
      <div className="relative w-full h-[240px] bg-surface-primary rounded-xl border border-line-subtle overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full"
          onMouseLeave={() => setHoveredPoint(null)}
        >
          <line x1={padX} y1={yUpper35} x2={width - padX} y2={yUpper35} stroke="#f43f5e" strokeDasharray="3 3" strokeOpacity={0.6} />
          <text x={width - padX + 4} y={yUpper35 + 3} fill="#f43f5e" fontSize="9" fontFamily="monospace" textAnchor="start">
            +3.5σ
          </text>

          <line x1={padX} y1={yUpper2} x2={width - padX} y2={yUpper2} stroke="#fb7185" strokeWidth={1.2} strokeOpacity={0.8} />
          <text x={width - padX + 4} y={yUpper2 + 3} fill="#fb7185" fontSize="9" fontFamily="monospace" textAnchor="start">
            +2.0σ Short
          </text>

          <line x1={padX} y1={y0} x2={width - padX} y2={y0} stroke="#f59e0b" strokeWidth={1} strokeDasharray="4 2" strokeOpacity={0.7} />
          <text x={width - padX + 4} y={y0 + 3} fill="#f59e0b" fontSize="9" fontFamily="monospace" textAnchor="start">
            0.0σ Mean
          </text>

          <line x1={padX} y1={yLower2} x2={width - padX} y2={yLower2} stroke="#34d399" strokeWidth={1.2} strokeOpacity={0.8} />
          <text x={width - padX + 4} y={yLower2 + 3} fill="#34d399" fontSize="9" fontFamily="monospace" textAnchor="start">
            -2.0σ Long
          </text>

          <line x1={padX} y1={yLower35} x2={width - padX} y2={yLower35} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.6} />
          <text x={width - padX + 4} y={yLower35 + 3} fill="#10b981" fontSize="9" fontFamily="monospace" textAnchor="start">
            -3.5σ
          </text>

          <path d={areaD} fill={selectedPair.currentZScore >= 0 ? '#f43f5e' : '#10b981'} fillOpacity={0.08} />

          <path
            d={pathD}
            fill="none"
            stroke={selectedPair.currentZScore >= 0 ? '#fb7185' : '#34d399'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {lastPoint && (
            <g transform={`translate(${lastPoint.x}, ${lastPoint.y})`}>
              <circle r={4} fill={selectedPair.currentZScore >= 0 ? '#f43f5e' : '#10b981'} stroke="#ffffff" strokeWidth={1.5} />
            </g>
          )}

          {points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={6}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => {
                setHoveredPoint({
                  x: p.x,
                  y: p.y,
                  zScore: p.pt.zScore,
                  spread: p.pt.spread,
                  time: p.pt.time,
                });
              }}
            />
          ))}

          {hoveredPoint && (
            <g pointerEvents="none">
              <line x1={hoveredPoint.x} y1={padY} x2={hoveredPoint.x} y2={height - padY} stroke="#94a3b8" strokeWidth={0.8} strokeDasharray="2 2" />
              <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r={4.5} fill="#38bdf8" stroke="#ffffff" strokeWidth={1.5} />
            </g>
          )}
        </svg>

        {hoveredPoint && (
          <div
            className="absolute z-20 pointer-events-none bg-surface-elevated/95 border border-line rounded-lg px-2.5 py-1 text-[11px] font-mono tabular-nums shadow-xl"
            style={{
              left: Math.min(width - 150, Math.max(10, hoveredPoint.x - 70)),
              top: Math.max(10, hoveredPoint.y - 45),
            }}
          >
            <div className="text-ink-primary font-bold flex items-center justify-between gap-3">
              <span>Z: {hoveredPoint.zScore > 0 ? `+${hoveredPoint.zScore}` : hoveredPoint.zScore}σ</span>
              <span className="text-ink-muted font-normal">{new Date(hoveredPoint.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div className="text-ink-muted text-[10px]">Spread: {hoveredPoint.spread.toFixed(4)}</div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden select-none animate-fadeIn">
      {!embedded ? (
        <header className="flex items-center justify-between px-3 sm:px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0 z-30 gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 text-ink-muted hover:text-ink-primary transition-colors duration-150 flex items-center gap-1.5 text-xs font-bold bg-surface-primary border border-line px-2.5 py-1.5 rounded-xl shrink-0"
                title="Return to Markets Watchlist"
              >
                <i className="fa-solid fa-arrow-left text-[10px]"></i>
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-sm font-black">
                <i className="fa-solid fa-scale-balanced"></i>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-ink-primary tracking-tight">
                    Statistical Arbitrage & Cointegration
                  </span>
                </div>
                <div className="text-[10px] text-ink-muted font-mono hidden md:block">
                  Engle-Granger Stationarity, Ornstein-Uhlenbeck Half-Life & Delta-Neutral Pairs
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-surface-primary border border-line p-0.5 rounded-xl text-xs font-bold font-mono overflow-x-auto no-scrollbar">
              {['ALL', 'LAYER_1', 'LAYER_2', 'AI', 'DEFI', 'RWA', 'MEME'].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setSectorFilter(sec);
                  }}
                  className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg transition-colors duration-150 whitespace-nowrap text-[11px] ${
                    sectorFilter === sec ? 'bg-emerald-500 text-black font-extrabold' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {sec.replace('_', ' ')}
                </button>
              ))}
            </div>

            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="hidden xl:flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 text-amber-400 hover:bg-amber-500 hover:text-black px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors duration-150 shrink-0"
                title="Open ONE Terminal Execution Desk"
              >
                <i className="fa-solid fa-terminal text-[10px]"></i>
                <span>ONE Terminal</span>
              </button>
            )}
          </div>
        </header>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-surface-elevated/60 border-b border-line-subtle shrink-0">
          <div className="flex items-center gap-1.5 bg-surface-primary border border-line p-0.5 rounded-lg text-xs font-bold font-mono overflow-x-auto no-scrollbar">
            {['ALL', 'LAYER_1', 'LAYER_2', 'AI', 'DEFI', 'RWA', 'MEME'].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setSectorFilter(sec);
                }}
                className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-md transition-colors duration-150 whitespace-nowrap text-[11px] ${
                  sectorFilter === sec ? 'bg-emerald-500 text-black font-extrabold' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {sec.replace('_', ' ')}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-ink-muted flex items-center gap-3">
            <span>Selected: <strong className="text-ink-primary">{selectedPair.id}</strong></span>
            <span>Z-Score: <strong className="text-amber-400">{selectedPair.currentZScore > 0 ? `+${selectedPair.currentZScore}` : selectedPair.currentZScore}σ</strong></span>
            <span className="hidden sm:inline">Peak Carry: <strong className="text-emerald-400">+{bestAlphaYield.toFixed(1)}%</strong></span>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/40 text-emerald-300 text-xs py-1.5 px-4 font-mono font-bold flex items-center justify-between animate-fadeIn shrink-0">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-circle-check text-emerald-400"></i>
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage(null)} className="text-ink-muted hover:text-ink-primary">✕</button>
        </div>
      )}

      {!embedded && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-3 sm:p-4 shrink-0 bg-surface-primary border-b border-line-subtle">
          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1">
              <span>StatArb Exposure</span>
              <span className="text-emerald-400 font-bold">DELTA-NEUTRAL</span>
            </div>
            <div className="text-lg sm:text-xl font-mono tabular-nums font-bold text-ink-primary flex items-baseline gap-1">
              <span>${totalAllocatedCapital.toLocaleString()}</span>
              <span className="text-[10px] text-ink-muted font-normal font-sans">Active Capital</span>
            </div>
            <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums">
              {activeBaskets.filter((b) => b.status === 'OPEN').length} live synthetic hedged positions
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1">
              <span>Unrealized Alpha PnL</span>
              <span className={`font-bold tabular-nums ${totalUnrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totalUnrealizedPnl >= 0 ? '+' : ''}${totalUnrealizedPnl.toFixed(2)}
              </span>
            </div>
            <div className="text-lg sm:text-xl font-mono tabular-nums font-bold flex items-baseline gap-1">
              <span className={totalUnrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {totalAllocatedCapital > 0 ? ((totalUnrealizedPnl / totalAllocatedCapital) * 100).toFixed(2) : '0.00'}%
              </span>
              <span className="text-[10px] text-ink-muted font-normal font-sans">Return on Capital</span>
            </div>
            <div className="text-[10px] text-ink-muted mt-1">
              Mark-to-market across synthetic long/short legs
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1">
              <span>Selected Pair Spread</span>
              <span className="text-amber-400 font-bold">{selectedPair.id}</span>
            </div>
            <div className="text-lg sm:text-xl font-mono tabular-nums font-bold text-amber-400 flex items-baseline gap-1">
              <span>{selectedPair.currentZScore > 0 ? `+${selectedPair.currentZScore}` : selectedPair.currentZScore}σ</span>
              <span className="text-[10px] text-ink-muted font-normal font-sans">Deviation</span>
            </div>
            <div className="text-[10px] text-ink-muted mt-1 truncate">
              {selectedPair.signal === 'LONG_A_SHORT_B'
                ? `Long ${selectedPair.assetA} / Short ${selectedPair.assetB}`
                : selectedPair.signal === 'SHORT_A_LONG_B'
                ? `Short ${selectedPair.assetA} / Long ${selectedPair.assetB}`
                : 'Equilibrium Baseline'}
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1">
              <span>Peak StatArb Carry Yield</span>
              <span className="text-emerald-400 font-bold">ANNUALIZED</span>
            </div>
            <div className="text-lg sm:text-xl font-mono tabular-nums font-bold text-emerald-400 flex items-baseline gap-1">
              <span>+{bestAlphaYield.toFixed(1)}%</span>
              <span className="text-[10px] text-ink-muted font-normal font-sans">Alpha IRR</span>
            </div>
            <div className="text-[10px] text-ink-muted mt-1">
              Compounded mean-reverting swing extraction
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Grid */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-12 gap-3 min-h-0">
        {/* Left Column: Cointegrated Pairs Screener Ladder */}
        <div className="col-span-12 lg:col-span-5 bg-surface-card border border-line rounded-xl flex flex-col overflow-hidden min-h-[280px]">
          <div className="px-3 py-2 border-b border-line-subtle bg-surface-elevated/60 flex items-center justify-between font-mono text-xs font-bold text-ink-muted">
            <span>COINTEGRATED PAIR</span>
            <span className="text-right">Z-SCORE / SIGNAL</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line-subtle">
            {filteredPairs.map((pair) => {
              const isSelected = pair.id === selectedPairId;
              const isLongSignal = pair.signal === 'LONG_A_SHORT_B';
              const isShortSignal = pair.signal === 'SHORT_A_LONG_B';

              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setSelectedPairId(pair.id);
                  }}
                  className={`w-full text-left min-h-[44px] p-3 transition-colors duration-150 flex items-center justify-between ${
                    isSelected ? 'bg-emerald-500/10 border-l-4 border-emerald-400' : 'hover:bg-surface-subtle/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink-primary text-sm">{pair.assetA} / {pair.assetB}</span>
                      <span className="text-[10px] text-ink-muted font-mono tabular-nums">ρ: {pair.correlation30d}</span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-ink-muted flex items-center gap-2 mt-0.5">
                      <span>Ratio: {pair.priceRatio}</span>
                      <span>·</span>
                      <span>Half-life: {pair.halfLifeHours}h</span>
                      <span>·</span>
                      <span className="text-emerald-400">p={pair.cointegrationPValue}</span>
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className={`text-sm font-bold ${pair.currentZScore >= 2.0 ? 'text-rose-400' : pair.currentZScore <= -2.0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {pair.currentZScore > 0 ? `+${pair.currentZScore}` : pair.currentZScore}σ
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider mt-0.5">
                      {isLongSignal && <span className="text-emerald-400">LONG {pair.assetA}</span>}
                      {isShortSignal && <span className="text-rose-400">SHORT {pair.assetA}</span>}
                      {!isLongSignal && !isShortSignal && <span className="text-ink-muted">EQUILIBRIUM</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Selected Pair Deep-Dive & Execution Ticket */}
        <div className="col-span-12 lg:col-span-7 flex flex-col gap-3">
          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-ink-primary">{selectedPair.assetA}/{selectedPair.assetB} Spread Residuals</span>
                <span className="text-xs font-mono tabular-nums text-ink-muted">(OLS Beta: {selectedPair.hedgeRatioBeta})</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-emerald-400 font-bold">
                Alpha IRR: +{selectedPair.annualizedAlphaYield}%
              </div>
            </div>

            {renderZScoreChart()}

            <div className="bg-surface-primary/80 border border-line-subtle rounded-lg p-2.5 text-xs text-ink-secondary font-sans leading-relaxed">
              <span className="font-bold text-amber-400 font-mono mr-1.5">[ESTIMATION]</span>
              {selectedPair.recommendation}
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-3 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-mono font-bold text-ink-primary">SYNTHETIC BASKET EXECUTION DESK</span>
              <span className="text-[11px] font-mono tabular-nums text-emerald-400 font-bold">NET DELTA: 0.00</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono tabular-nums">
              <div className="bg-surface-primary p-2.5 rounded-lg border border-emerald-500/30">
                <div className="text-[10px] text-emerald-400 font-bold mb-1">LONG LEG (UNDERVALUED)</div>
                <div className="text-sm font-bold text-ink-primary">
                  {selectedPair.currentZScore <= 0 ? selectedPair.assetA : selectedPair.assetB}
                </div>
                <div className="text-ink-muted text-[11px] mt-1">
                  Est. Qty: {((tradeCapital / 2) / (selectedPair.currentZScore <= 0 ? selectedPair.priceA : selectedPair.priceB)).toFixed(4)}
                </div>
                <div className="text-ink-muted text-[11px]">
                  Price: ${selectedPair.currentZScore <= 0 ? selectedPair.priceA.toLocaleString() : selectedPair.priceB.toLocaleString()}
                </div>
              </div>

              <div className="bg-surface-primary p-2.5 rounded-lg border border-rose-500/30">
                <div className="text-[10px] text-rose-400 font-bold mb-1">SHORT LEG (OVERVALUED)</div>
                <div className="text-sm font-bold text-ink-primary">
                  {selectedPair.currentZScore <= 0 ? selectedPair.assetB : selectedPair.assetA}
                </div>
                <div className="text-ink-muted text-[11px] mt-1">
                  Est. Qty: {((tradeCapital / 2) / (selectedPair.currentZScore <= 0 ? selectedPair.priceB : selectedPair.priceA)).toFixed(4)}
                </div>
                <div className="text-ink-muted text-[11px]">
                  Price: ${selectedPair.currentZScore <= 0 ? selectedPair.priceB.toLocaleString() : selectedPair.priceA.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 font-mono text-xs flex-wrap">
                <span className="text-ink-muted text-[11px]">Capital:</span>
                {[10000, 25000, 50000, 100000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setTradeCapital(amt);
                    }}
                    className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded text-[11px] font-mono tabular-nums transition-colors duration-150 ${
                      tradeCapital === amt ? 'bg-emerald-500 text-black font-bold' : 'bg-surface-primary text-ink-muted hover:text-ink-primary border border-line-subtle'
                    }`}
                  >
                    ${amt / 1000}k
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExecuteBasket}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs font-mono transition-colors duration-150 flex items-center gap-2"
              >
                <i className="fa-solid fa-bolt"></i>
                <span>EXECUTE PAIRS BASKET</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Blotter: Active Baskets & Correlation Matrix */}
      <div className="h-56 shrink-0 bg-surface-card border-t border-line flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-line-subtle bg-surface-elevated/50 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 text-xs font-bold font-mono">
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                setBottomTab('BASKETS');
              }}
              className={`min-h-[44px] sm:min-h-0 px-3 py-1 rounded-lg transition-colors duration-150 whitespace-nowrap tabular-nums ${
                bottomTab === 'BASKETS' ? 'bg-emerald-500 text-black' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              ACTIVE STATARB BASKETS ({activeBaskets.filter((b) => b.status === 'OPEN').length})
            </button>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                setBottomTab('MATRIX');
              }}
              className={`min-h-[44px] sm:min-h-0 px-3 py-1 rounded-lg transition-colors duration-150 whitespace-nowrap ${
                bottomTab === 'MATRIX' ? 'bg-emerald-500 text-black' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              CROSS-ASSET CORRELATION MATRIX (8x8)
            </button>
          </div>
        </div>

        {bottomTab === 'BASKETS' && (
          <div className="flex-1 overflow-auto p-2">
            <table className="w-full text-[11px] text-left font-mono tabular-nums">
              <thead className="text-ink-muted uppercase text-[10px] bg-surface-elevated/60 border-b border-line-subtle">
                <tr>
                  <th className="p-1.5 pl-3">Basket ID</th>
                  <th className="p-1.5">Pair</th>
                  <th className="p-1.5 text-right">Entry Z</th>
                  <th className="p-1.5 text-right">Target Z</th>
                  <th className="p-1.5 text-right">Allocation</th>
                  <th className="p-1.5">Long Leg</th>
                  <th className="p-1.5">Short Leg</th>
                  <th className="p-1.5 text-right">Unrealized Alpha</th>
                  <th className="p-1.5 text-center pr-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {activeBaskets.filter((b) => b.status === 'OPEN').map((b) => (
                  <tr key={b.id} className="hover:bg-surface-subtle/40 transition-colors duration-150">
                    <td className="p-1.5 pl-3 text-ink-muted font-bold">{b.id}</td>
                    <td className="p-1.5 font-bold text-ink-primary">{b.pairLabel}</td>
                    <td className="p-1.5 text-right text-amber-400">{b.entryZScore}σ</td>
                    <td className="p-1.5 text-right text-emerald-400">{b.targetZScore}σ</td>
                    <td className="p-1.5 text-right font-bold text-ink-primary">${b.allocatedCapitalUsd.toLocaleString()}</td>
                    <td className="p-1.5 text-emerald-400 truncate max-w-[120px]">
                      {b.longLeg.qty} {b.longLeg.symbol.replace('USDT', '')} @ ${b.longLeg.currentPrice}
                    </td>
                    <td className="p-1.5 text-rose-400 truncate max-w-[120px]">
                      {b.shortLeg.qty} {b.shortLeg.symbol.replace('USDT', '')} @ ${b.shortLeg.currentPrice}
                    </td>
                    <td className="p-1.5 text-right font-bold">
                      <span className={b.unrealizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {b.unrealizedPnlUsd >= 0 ? '+' : ''}${b.unrealizedPnlUsd.toFixed(2)} ({b.unrealizedPnlPct}%)
                      </span>
                    </td>
                    <td className="p-1.5 text-center pr-3">
                      <button
                        type="button"
                        onClick={() => handleCloseBasket(b.id)}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500 hover:text-black text-emerald-400 border border-emerald-500/40 text-[10px] font-bold transition-colors duration-150"
                      >
                        CLOSE
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bottomTab === 'MATRIX' && (
          <div className="flex-1 overflow-auto p-2">
            <div className="grid grid-cols-9 gap-1 font-mono tabular-nums text-[10px] text-center max-w-2xl mx-auto py-1">
              <div className="p-1 text-ink-muted font-bold">CORR</div>
              {matrixAssets.map((asset) => (
                <div key={asset} className="p-1 text-ink-secondary font-bold bg-surface-primary rounded">
                  {asset}
                </div>
              ))}

              {matrixAssets.map((rowAsset) => (
                <React.Fragment key={rowAsset}>
                  <div className="p-1 text-ink-secondary font-bold bg-surface-primary rounded text-left pl-2">
                    {rowAsset}
                  </div>
                  {matrixAssets.map((colAsset) => {
                    const corr = correlationMatrix[rowAsset]?.[colAsset] ?? 1.0;
                    const isSelf = rowAsset === colAsset;
                    return (
                      <div
                        key={colAsset}
                        className={`p-1 rounded font-bold ${
                          isSelf
                            ? 'bg-surface-subtle text-ink-muted'
                            : corr >= 0.8
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : corr >= 0.7
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                        title={`${rowAsset} vs ${colAsset}: ρ = ${corr}`}
                      >
                        {corr.toFixed(2)}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
