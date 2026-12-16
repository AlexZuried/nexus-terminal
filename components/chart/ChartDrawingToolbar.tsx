import React from 'react';
import { soundService } from '@/services/system/soundService';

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
    <div className="absolute left-2 top-10 z-20 flex flex-col items-center bg-surface-card/95 backdrop-blur-md border border-line rounded-lg p-1 shadow-xl gap-1 text-ink-muted select-none">
      {tools.map((t) => {
        const isActive = activeTool === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              soundService.playClick();
              onSelectTool(t.id);
            }}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors text-xs relative group ${
              isActive
                ? 'bg-accent text-black shadow-sm font-bold'
                : 'hover:bg-surface-subtle hover:text-ink-primary'
            }`}
            title={t.label}
          >
            <i className={`fa-solid ${t.icon}`} aria-hidden="true"></i>
            <div className="absolute left-full ml-2 hidden group-hover:block bg-surface-elevated border border-line text-ink-primary text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
              {t.label}
            </div>
          </button>
        );
      })}

      <div className="w-5 h-[1px] bg-line-subtle my-0.5" />

      {/* Snapshot / Camera tool */}
      {onTakeSnapshot && (
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onTakeSnapshot();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-surface-subtle hover:text-ink-primary transition-colors text-xs text-sky-400 group relative"
          title="Take HD Chart Screenshot (PNG)"
        >
          <i className="fa-solid fa-camera" aria-hidden="true"></i>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-surface-elevated border border-line text-ink-primary text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            Download Chart Screenshot
          </div>
        </button>
      )}

      {/* Fullscreen tool */}
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleFullscreen();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-surface-subtle hover:text-ink-primary transition-colors text-xs group relative"
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart Mode'}
        >
          <i className={`fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-surface-elevated border border-line text-ink-primary text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart'}
          </div>
        </button>
      )}

      {/* Trash / Clear drawings */}
      {drawingsCount > 0 && (
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onClearDrawings();
          }}
          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-rose-500/20 text-rose-400 transition-colors text-xs group relative"
          title={`Clear ${drawingsCount} Drawings`}
        >
          <i className="fa-solid fa-trash-can" aria-hidden="true"></i>
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white rounded px-1 text-[9px] leading-tight font-mono tabular-nums font-bold">
            {drawingsCount}
          </span>
          <div className="absolute left-full ml-2 hidden group-hover:block bg-surface-elevated border border-line text-ink-primary text-[10px] px-2 py-1 rounded shadow-xl whitespace-nowrap z-50 pointer-events-none">
            Clear all drawings ({drawingsCount})
          </div>
        </button>
      )}
    </div>
  );
};
