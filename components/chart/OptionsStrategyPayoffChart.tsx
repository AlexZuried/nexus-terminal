import React, { useState, useRef } from 'react';
import { OptionStrategyConfig } from '@/types';

interface OptionsStrategyPayoffChartProps {
  strategy: OptionStrategyConfig;
  currentPrice: number;
  height?: number;
}

export const OptionsStrategyPayoffChart: React.FC<OptionsStrategyPayoffChartProps> = ({
  strategy,
  currentPrice,
  height = 240,
}) => {
  const [hoverPoint, setHoverPoint] = useState<{ price: number; pnl: number; x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const points = strategy.payoffPoints;
  if (!points || points.length === 0) return null;

  const minPrice = points[0].price;
  const maxPrice = points[points.length - 1].price;
  const priceRange = maxPrice - minPrice || 1;

  const pnlValues = points.map((p) => p.pnl);
  const maxPnl = Math.max(...pnlValues, 100);
  const minPnl = Math.min(...pnlValues, -100);
  const pnlRange = maxPnl - minPnl || 1;

  const padX = 48;
  const padY = 26;
  const chartWidth = 640;
  const chartHeight = height;

  const getX = (price: number) => padX + ((price - minPrice) / priceRange) * (chartWidth - 2 * padX);
  const getY = (pnl: number) => padY + ((maxPnl - pnl) / pnlRange) * (chartHeight - 2 * padY);

  const zeroY = getY(0);
  const currentPriceX = getX(currentPrice);

  const pathD = points.reduce((acc, pt, i) => {
    const x = getX(pt.price);
    const y = getY(pt.pnl);
    return `${acc} ${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }, '');

  const areaD = `${pathD} L ${getX(maxPrice).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(minPrice).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const relX = (mouseX / rect.width) * chartWidth;

    const clampedX = Math.max(padX, Math.min(chartWidth - padX, relX));
    const targetPrice = minPrice + ((clampedX - padX) / (chartWidth - 2 * padX)) * priceRange;

    let closest = points[0];
    let minDiff = Math.abs(points[0].price - targetPrice);
    for (const pt of points) {
      const diff = Math.abs(pt.price - targetPrice);
      if (diff < minDiff) {
        minDiff = diff;
        closest = pt;
      }
    }

    setHoverPoint({
      price: closest.price,
      pnl: closest.pnl,
      x: getX(closest.price),
      y: getY(closest.pnl),
    });
  };

  return (
    <div ref={containerRef} className="relative w-full bg-surface-card border border-line rounded-xl p-4 select-none">
      {/* Chart Top Metrics Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-2.5 border-b border-line-subtle text-xs">
        <div className="flex items-center gap-2.5">
          <span className="font-display font-semibold text-sm text-ink-primary">{strategy.name}</span>
          <span className="text-[11px] font-mono tabular-nums text-accent">
            R/R {strategy.riskReward}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums">
          <span className="text-ink-muted">
            Max Profit: <strong className="text-emerald-400">{strategy.maxProfit}</strong>
          </span>
          <span className="text-ink-muted">
            Max Loss: <strong className="text-rose-400">{strategy.maxLoss}</strong>
          </span>
          {Array.isArray(strategy.breakevens) && strategy.breakevens.length > 0 && (
            <span className="text-ink-muted hidden sm:inline">
              Breakeven: <strong className="text-sky-400">${strategy.breakevens.map((b) => b.toLocaleString()).join(', ')}</strong>
            </span>
          )}
        </div>
      </div>

      {/* SVG Payoff Curve */}
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-48 sm:h-56 overflow-visible cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverPoint(null)}
      >
        <defs>
          <linearGradient id="profitFillSemantic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Zero PnL Baseline */}
        <line
          x1={padX}
          y1={zeroY}
          x2={chartWidth - padX}
          y2={zeroY}
          stroke="var(--border-color, #272e3a)"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />
        <text
          x={padX - 8}
          y={zeroY + 3}
          fill="var(--text-muted, #949eae)"
          fontSize="10"
          textAnchor="end"
          fontFamily="JetBrains Mono, monospace"
        >
          $0
        </text>

        {/* Current Underlying Price Vertical Line */}
        <line
          x1={currentPriceX}
          y1={padY}
          x2={currentPriceX}
          y2={chartHeight - padY}
          stroke="var(--accent-color, #fcd535)"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <text
          x={currentPriceX}
          y={padY - 8}
          fill="var(--accent-color, #fcd535)"
          fontSize="10"
          fontWeight="600"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
        >
          Spot ${currentPrice.toLocaleString()}
        </text>

        {/* Breakeven Lines */}
        {strategy.breakevens.map((be, idx) => {
          const beX = getX(be);
          return (
            <g key={`be-${idx}`}>
              <line
                x1={beX}
                y1={zeroY - 12}
                x2={beX}
                y2={zeroY + 12}
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
              <circle cx={beX} cy={zeroY} r="3" fill="#38BDF8" />
              <text
                x={beX}
                y={zeroY + 22}
                fill="#38BDF8"
                fontSize="9"
                fontWeight="600"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                BE ${be.toLocaleString()}
              </text>
            </g>
          );
        })}

        {/* Area under curve */}
        <path d={areaD} fill="url(#profitFillSemantic)" />

        {/* Main Payoff Line */}
        <path d={pathD} fill="none" stroke="var(--accent-color, #fcd535)" strokeWidth="2.2" strokeLinecap="round" />

        {/* Hover Point Cursor */}
        {hoverPoint && (
          <g>
            <line
              x1={hoverPoint.x}
              y1={padY}
              x2={hoverPoint.x}
              y2={chartHeight - padY}
              stroke="var(--text-secondary, #c2cad6)"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle
              cx={hoverPoint.x}
              cy={hoverPoint.y}
              r="4.5"
              fill={hoverPoint.pnl >= 0 ? '#10b981' : '#f43f5e'}
              stroke="var(--bg-card, #161b22)"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>

      {/* Floating Hover Metric Readout */}
      {hoverPoint && (
        <div
          className="absolute pointer-events-none bg-surface-elevated border border-line text-ink-primary text-[11px] font-mono tabular-nums px-2.5 py-1.5 rounded-lg shadow-xl z-30 transform -translate-x-1/2 -translate-y-full"
          style={{
            left: `${(hoverPoint.x / chartWidth) * 100}%`,
            top: `${(hoverPoint.y / chartHeight) * 100 - 6}%`,
          }}
        >
          <div className="text-ink-muted text-[10px]">Expiry Underlying</div>
          <div className="font-semibold text-ink-primary">${hoverPoint.price.toLocaleString()}</div>
          <div className={`font-semibold mt-0.5 ${hoverPoint.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            PnL {hoverPoint.pnl >= 0 ? '+' : ''}${hoverPoint.pnl.toLocaleString()}
          </div>
        </div>
      )}

      {/* Strategy Description Footer */}
      <div className="mt-3 pt-2.5 border-t border-line-subtle text-xs text-ink-secondary leading-relaxed">
        {strategy.description}
      </div>
    </div>
  );
};
