import React from 'react';
import { OptionChainRow } from '@/types';

interface OptionsVolatilitySmileChartProps {
  chain: OptionChainRow[];
  currentPrice: number;
}

export const OptionsVolatilitySmileChart: React.FC<OptionsVolatilitySmileChartProps> = ({
  chain,
  currentPrice,
}) => {
  if (!Array.isArray(chain) || chain.length === 0) return null;

  const chartWidth = 600;
  const chartHeight = 180;
  const padX = 48;
  const padY = 22;

  const strikes = chain.map((c) => c.strike);
  const minStrike = Math.min(...strikes);
  const maxStrike = Math.max(...strikes);
  const strikeRange = maxStrike - minStrike || 1;

  const allIvs = chain.flatMap((c) => [c.call.iv, c.put.iv]);
  const minIv = Math.max(10, Math.min(...allIvs) - 5);
  const maxIv = Math.max(...allIvs) + 5;
  const ivRange = maxIv - minIv || 1;

  const getX = (strike: number) => padX + ((strike - minStrike) / strikeRange) * (chartWidth - 2 * padX);
  const getY = (iv: number) => padY + ((maxIv - iv) / ivRange) * (chartHeight - 2 * padY);

  const callPathD = chain.reduce((acc, row, i) => {
    const x = getX(row.strike);
    const y = getY(row.call.iv);
    return `${acc} ${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }, '');

  const putPathD = chain.reduce((acc, row, i) => {
    const x = getX(row.strike);
    const y = getY(row.put.iv);
    return `${acc} ${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }, '');

  const currentX = getX(currentPrice);

  return (
    <div className="bg-surface-card border border-line rounded-xl p-4 select-none">
      <div className="flex items-center justify-between mb-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="font-display font-semibold text-sm text-ink-primary">Implied Volatility Smile & Skew</span>
          <span className="text-[11px] text-ink-muted font-mono">IV % vs. Strike</span>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block"></span>
            Call IV
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="w-3 h-0.5 bg-rose-400 inline-block"></span>
            Put IV
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-40 overflow-visible">
        {[minIv, (minIv + maxIv) / 2, maxIv].map((val, idx) => {
          const y = getY(val);
          return (
            <g key={`grid-${idx}`}>
              <line
                x1={padX}
                y1={y}
                x2={chartWidth - padX}
                y2={y}
                stroke="var(--border-subtle, #1c222b)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 8}
                y={y + 3}
                fill="var(--text-muted, #949eae)"
                fontSize="10"
                textAnchor="end"
                fontFamily="JetBrains Mono, monospace"
              >
                {val.toFixed(0)}%
              </text>
            </g>
          );
        })}

        <line
          x1={currentX}
          y1={padY}
          x2={currentX}
          y2={chartHeight - padY}
          stroke="var(--accent-color, #fcd535)"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <text
          x={currentX}
          y={chartHeight - 4}
          fill="var(--accent-color, #fcd535)"
          fontSize="10"
          fontWeight="600"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
        >
          ATM
        </text>

        <path d={callPathD} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
        <path d={putPathD} fill="none" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 2" />

        {chain.map((row) => (
          <g key={row.strike}>
            <circle cx={getX(row.strike)} cy={getY(row.call.iv)} r="2.5" fill="#10b981" />
            <circle cx={getX(row.strike)} cy={getY(row.put.iv)} r="2.5" fill="#f43f5e" />
          </g>
        ))}
      </svg>
    </div>
  );
};
