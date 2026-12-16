import React, { useMemo } from 'react';

interface MarketSparklineProps {
  changePercent: number;
  width?: number;
  height?: number;
  symbol?: string;
  isPositive?: boolean;
}

export const MarketSparkline: React.FC<MarketSparklineProps> = ({
  changePercent,
  width = 120,
  height = 36,
  symbol = '',
  isPositive,
}) => {
  const isUp = isPositive !== undefined ? isPositive : changePercent >= 0;

  // Generate deterministic, realistic pseudo-candlestick points based on symbol and change
  const points = useMemo(() => {
    const pts: number[] = [];
    let seed = 0;
    for (let i = 0; i < symbol.length; i++) {
      seed = (seed * 31 + symbol.charCodeAt(i)) % 1000;
    }

    const count = 16;
    let currentVal = 50 - (changePercent * 1.5);
    pts.push(Math.max(15, Math.min(85, currentVal)));

    for (let i = 1; i < count - 1; i++) {
      const stepSeed = (seed + i * 17) % 100;
      const noise = (stepSeed / 50 - 1) * 12;
      const trendProgress = i / count;
      const trendBias = changePercent * trendProgress * 2.2;
      currentVal = 50 + noise + trendBias;
      pts.push(Math.max(10, Math.min(90, currentVal)));
    }

    // Ensure last point aligns with the actual 24h change direction
    const lastVal = 50 + (changePercent * 2.5);
    pts.push(Math.max(10, Math.min(90, lastVal)));

    return pts;
  }, [symbol, changePercent]);

  // Construct smooth SVG path
  const { pathD, areaD, lastPt } = useMemo(() => {
    const minVal = Math.min(...points);
    const maxVal = Math.max(...points);
    const range = maxVal - minVal || 1;

    const coords = points.map((val, idx) => {
      const x = (idx / (points.length - 1)) * width;
      // Invert Y so higher value is near top (lower y)
      const y = height - 4 - ((val - minVal) / range) * (height - 8);
      return { x, y };
    });

    if (coords.length === 0) return { pathD: '', areaD: '', lastPt: { x: 0, y: 0 } };

    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cp1x = prev.x + (curr.x - prev.x) / 2;
      const cp1y = prev.y;
      const cp2x = prev.x + (curr.x - prev.x) / 2;
      const cp2y = curr.y;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
    }

    const last = coords[coords.length - 1];
    const area = `${d} L ${width} ${height} L 0 ${height} Z`;

    return { pathD: d, areaD: area, lastPt: last };
  }, [points, width, height]);

  const strokeColor = isUp ? '#16a34a' : '#dc2626';
  const gradientId = `spark-grad-${symbol.replace(/[^a-zA-Z0-9]/g, '')}-${isUp ? 'up' : 'down'}`;

  return (
    <div className="relative inline-flex items-center justify-center overflow-hidden">
      <svg width={width} height={height} className="overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#${gradientId})`} />
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={lastPt.x} cy={lastPt.y} r="2" fill={strokeColor} />
      </svg>
    </div>
  );
};
