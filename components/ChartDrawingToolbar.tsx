import React from 'react';
import { soundService } from '../services/soundService';

export type ChartDrawingTool = 
  | 'CURSOR' 
  | 'TRENDLINE' 
  | 'HORIZONTAL_RAY' 
  | 'FIBONACCI' 
  | 'RULER' 
  | 'TEXT';

export interface ChartDrawingItem {
  id: string;
  type: ChartDrawingTool;
  startX: number;
  startY: number;
  endX?: number;
  endY?: number;
  startPrice?: number;
  endPrice?: number;
  color?: string;
  text?: string;
}

interface ChartDrawingToolbarProps {
  activeTool: ChartDrawingTool;
  onSelectTool: (tool: ChartDrawingTool) => void;
  drawingsCount: number;
  onClearDrawings: () => void;
  onTakeSnapshot?: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
}

export const ChartDrawingToolbar: React.FC<ChartDrawingToolbarProps> = ({
  activeTool,
  onSelectTool,
  drawingsCount,
  onClearDrawings,
  onTakeSnapshot,
  onToggleFullscreen,
  isFullscreen,
}) => {
  const tools: { id: ChartDrawingTool; icon: string; label: string; shortcut?: string }[] = [
    { id: 'CURSOR', icon: 'fa-arrow-pointer', label: 'Crosshair / Pointer' },
    { id: 'TRENDLINE', icon: 'fa-chart-line', label: 'Trendline' },
    { id: 'HORIZONTAL_RAY', icon: 'fa-arrows-left-right', label: 'Horizontal Ray / S&R' },
    { id: 'FIBONACCI', icon: 'fa-bars-staggered', label: 'Fibonacci Retracement' },
    { id: 'RULER', icon: 'fa-ruler-combined', label: 'Price & Range Ruler' },
  ];

  return (
    <div className="absolute left-2 top-10 z-20 flex flex-col items-center bg-binance-card/90 backdrop-blur-md border border-binance-border/80 rounded-xl p-1 shadow-2xl gap-1 text-binance-muted select-none">
      {tools.map((t) => {
        const isActive = activeTool === t.id;
        return (
          <button
            key={t.id}
            onClick={() => {
              soundService.playClick();
              onSelectTool(t.id);
            }}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition text-xs relative group ${
              isActive
                ? 'bg-binance-yellow text-black shadow-md font-bold'
                : 'hover:bg-binance-bg hover:text-white'
            }`}
            title={t.label}
          >
            <i className={`fa-solid ${t.icon}`}></i>
            <div className="absolute left-full ml-2 hidden group-hover:block bg-binance-card border border-binance-border text-white text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
              {t.label}
            </div>
          </button>
        );
      })}

      <div className="w-5 h-[1px] bg-binance-border/60 my-0.5" />

      {/* Snapshot / Camera tool */}
      {onTakeSnapshot && (
        <button
          onClick={() => {
            soundService.playClick();
            onTakeSnapshot();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-binance-bg hover:text-white transition text-xs text-sky-400 group relative"
          title="Take HD Chart Screenshot (PNG)"
        >
          <i className="fa-solid fa-camera"></i>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-binance-card border border-binance-border text-white text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            Download Chart Screenshot
          </div>
        </button>
      )}

      {/* Fullscreen tool */}
      {onToggleFullscreen && (
        <button
          onClick={() => {
            soundService.playClick();
            onToggleFullscreen();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-binance-bg hover:text-white transition text-xs group relative"
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart Mode'}
        >
          <i className={`fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-binance-card border border-binance-border text-white text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart'}
          </div>
        </button>
      )}

      {/* Trash / Clear drawings */}
      {drawingsCount > 0 && (
        <button
          onClick={() => {
            soundService.playClick();
            onClearDrawings();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-rose-500/20 text-rose-400 transition text-xs group relative"
          title={`Clear ${drawingsCount} Drawings`}
        >
          <i className="fa-solid fa-trash-can"></i>
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white rounded-full text-[8px] w-3.5 h-3.5 flex items-center justify-center font-bold">
            {drawingsCount}
          </span>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-binance-card border border-binance-border text-white text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            Clear all drawings ({drawingsCount})
          </div>
        </button>
      )}
    </div>
  );
};
