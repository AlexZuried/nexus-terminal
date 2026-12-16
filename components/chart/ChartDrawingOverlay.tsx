import React from 'react';
import { ChartDrawingItem, ChartDrawingTool } from '@/components/chart/ChartDrawingToolbar';
import { formatSymbolPrice } from '@/services/market/binanceService';

interface ChartDrawingOverlayProps {
  drawings: ChartDrawingItem[];
  activeTool: ChartDrawingTool;
  currentDrawing: ChartDrawingItem | null;
  width: number;
  height: number;
  onMouseDown: (e: React.MouseEvent<SVGSVGElement>) => void;
  onMouseMove: (e: React.MouseEvent<SVGSVGElement>) => void;
  onMouseUp: (e: React.MouseEvent<SVGSVGElement>) => void;
}

export const ChartDrawingOverlay: React.FC<ChartDrawingOverlayProps> = ({
  drawings,
  activeTool,
  currentDrawing,
  width,
  height,
  onMouseDown,
  onMouseMove,
  onMouseUp,
}) => {
  const isDrawingMode = activeTool !== 'CURSOR';

  const renderItem = (item: ChartDrawingItem, isLive = false) => {
    const strokeColor = item.color || (isLive ? '#fcd535' : '#38bdf8');
    const endX = item.endX !== undefined ? item.endX : item.startX;
    const endY = item.endY !== undefined ? item.endY : item.startY;

    if (item.type === 'HORIZONTAL_RAY') {
      return (
        <g key={item.id}>
          <line
            x1={0}
            y1={item.startY}
            x2={width}
            y2={item.startY}
            stroke={strokeColor}
            strokeWidth={1.5}
            strokeDasharray={isLive ? '4 4' : 'none'}
          />
          <circle cx={item.startX} cy={item.startY} r={3} fill={strokeColor} />
          {item.startPrice && (
            <rect
              x={width - 70}
              y={item.startY - 10}
              width={65}
              height={20}
              fill="#1e2329"
              stroke={strokeColor}
              rx={4}
            />
          )}
          {item.startPrice && (
            <text
              x={width - 38}
              y={item.startY + 4}
              fill="#ffffff"
              fontSize={10}
              fontFamily="monospace"
              textAnchor="middle"
            >
              ${formatSymbolPrice(item.startPrice)}
            </text>
          )}
        </g>
      );
    }

    if (item.type === 'TRENDLINE') {
      return (
        <g key={item.id}>
          <line
            x1={item.startX}
            y1={item.startY}
            x2={endX}
            y2={endY}
            stroke={strokeColor}
            strokeWidth={2}
            strokeDasharray={isLive ? '3 3' : 'none'}
          />
          <circle cx={item.startX} cy={item.startY} r={3.5} fill={strokeColor} />
          <circle cx={endX} cy={endY} r={3.5} fill={strokeColor} />
        </g>
      );
    }

    if (item.type === 'FIBONACCI') {
      const minY = Math.min(item.startY, endY);
      const maxY = Math.max(item.startY, endY);
      const diffY = maxY - minY;
      const leftX = Math.min(item.startX, endX);
      const rightX = Math.max(item.startX, endX) + 80;

      const levels = [
        { pct: 0, label: '0.0% (1.0)', color: '#0ecb81' },
        { pct: 0.236, label: '23.6%', color: '#38bdf8' },
        { pct: 0.382, label: '38.2%', color: '#fcd535' },
        { pct: 0.5, label: '50.0%', color: '#fb923c' },
        { pct: 0.618, label: '61.8% (Golden)', color: '#f43f5e' },
        { pct: 0.786, label: '78.6%', color: '#a855f7' },
        { pct: 1.0, label: '100.0% (0.0)', color: '#94a3b8' },
      ];

      return (
        <g key={item.id}>
          {levels.map((lvl) => {
            const y = minY + diffY * lvl.pct;
            return (
              <g key={lvl.label}>
                <line
                  x1={leftX}
                  y1={y}
                  x2={Math.min(width, rightX + 160)}
                  y2={y}
                  stroke={lvl.color}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <text
                  x={leftX + 4}
                  y={y - 3}
                  fill={lvl.color}
                  fontSize={9}
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  Fib {lvl.label}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    if (item.type === 'RULER') {
      const deltaY = Math.abs(endY - item.startY);
      const deltaX = Math.abs(endX - item.startX);
      return (
        <g key={item.id}>
          <rect
            x={Math.min(item.startX, endX)}
            y={Math.min(item.startY, endY)}
            width={deltaX}
            height={deltaY}
            fill="rgba(56, 189, 248, 0.12)"
            stroke={strokeColor}
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          <text
            x={Math.min(item.startX, endX) + 6}
            y={Math.min(item.startY, endY) + 16}
            fill="#38bdf8"
            fontSize={10}
            fontFamily="monospace"
            fontWeight="bold"
          >
            Δ Range: {deltaY.toFixed(0)}px
          </text>
        </g>
      );
    }

    return null;
  };

  return (
    <svg
      className={`absolute inset-0 w-full h-full ${
        isDrawingMode ? 'cursor-crosshair pointer-events-auto z-10' : 'pointer-events-none z-10'
      }`}
      width={width}
      height={height}
      onMouseDown={isDrawingMode ? onMouseDown : undefined}
      onMouseMove={isDrawingMode ? onMouseMove : undefined}
      onMouseUp={isDrawingMode ? onMouseUp : undefined}
    >
      {/* Existing confirmed drawings */}
      {drawings.map((d) => renderItem(d, false))}

      {/* Currently in-progress live drawing */}
      {currentDrawing && renderItem(currentDrawing, true)}
    </svg>
  );
};
