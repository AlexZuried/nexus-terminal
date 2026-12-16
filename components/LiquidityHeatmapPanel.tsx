import React from 'react';
import { LiquidityWall, LiquidityDepthBand } from '../types';

interface LiquidityHeatmapPanelProps {
  walls: LiquidityWall[];
  bands: LiquidityDepthBand[];
  midPrice: number;
  onSelectPrice?: (price: number) => void;
  onClose?: () => void;
  isEmbedded?: boolean;
}

export const LiquidityHeatmapPanel: React.FC<LiquidityHeatmapPanelProps> = ({
  walls,
  bands,
  midPrice,
  onSelectPrice,
  onClose,
  isEmbedded = false,
}) => {
  return (
    <div className={`flex flex-col bg-binance-card font-mono text-xs select-none ${
      isEmbedded ? 'h-full border-t border-binance-border' : 'p-3 rounded-xl border border-binance-border shadow-xl'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-binance-border/80 bg-binance-bg/50">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-water text-sky-400"></i>
          <span className="font-extrabold text-white tracking-tight">LIQUIDITY HEATMAP & WALL RADAR</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-sky-500/10 text-sky-300 border border-sky-500/30 px-1.5 py-0.5 rounded font-bold">
            {walls.length} WALLS DETECTED
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="text-binance-muted hover:text-white text-xs px-1"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-4 overflow-y-auto custom-scrollbar flex-1">
        {/* 1. Depth Concentration Bands (±0.25%, ±0.5%, ±1.0%, ±2.0%) */}
        <div>
          <div className="text-[10px] uppercase font-bold text-binance-muted mb-2 flex items-center justify-between">
            <span>Depth Tier Distribution</span>
            <span className="text-white">Bids vs Asks</span>
          </div>
          <div className="space-y-1.5">
            {bands.map((band, idx) => {
              const totalNotional = band.bidNotional + band.askNotional || 1;
              const bidPct = Math.round((band.bidNotional / totalNotional) * 100);
              const askPct = 100 - bidPct;

              return (
                <div key={idx} className="bg-binance-bg/70 p-2 rounded-lg border border-binance-border/50">
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-sky-300 font-bold">{band.rangeLabel}</span>
                    <span className="text-binance-muted">
                      Δ {band.netDeltaNotional > 0 ? `+$${(band.netDeltaNotional / 1000).toFixed(1)}k` : `-$${(Math.abs(band.netDeltaNotional) / 1000).toFixed(1)}k`}
                    </span>
                    <span className="text-white">
                      ${((band.bidNotional + band.askNotional) / 1000).toFixed(1)}k Total
                    </span>
                  </div>

                  {/* Split Visual Bar */}
                  <div className="h-2 w-full bg-binance-bg rounded flex overflow-hidden">
                    <div
                      style={{ width: `${bidPct}%` }}
                      className="h-full bg-binance-green/80 transition-all duration-300"
                      title={`Bids: $${(band.bidNotional / 1000).toFixed(1)}k (${bidPct}%)`}
                    />
                    <div
                      style={{ width: `${askPct}%` }}
                      className="h-full bg-binance-red/80 transition-all duration-300"
                      title={`Asks: $${(band.askNotional / 1000).toFixed(1)}k (${askPct}%)`}
                    />
                  </div>

                  <div className="flex justify-between text-[9px] text-binance-muted mt-0.5">
                    <span className="text-binance-green font-bold">B: {bidPct}%</span>
                    <span className="text-binance-red font-bold">A: {askPct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Resting Liquidity Walls Radar */}
        <div>
          <div className="text-[10px] uppercase font-bold text-binance-muted mb-2 flex items-center justify-between">
            <span>Institutional Resting Walls</span>
            <span className="text-binance-yellow text-[9px]">Click price to target</span>
          </div>

          {walls.length === 0 ? (
            <div className="text-center py-4 text-binance-muted text-[11px] bg-binance-bg/40 rounded-lg border border-binance-border/30">
              No outsized liquidity walls exceeding threshold detected.
            </div>
          ) : (
            <div className="space-y-1.5">
              {walls.map((wall) => {
                const isBid = wall.side === 'Bid';
                return (
                  <div
                    key={wall.id}
                    onClick={() => onSelectPrice && onSelectPrice(wall.price)}
                    className="flex items-center justify-between p-2 rounded-lg bg-binance-bg/80 border border-binance-border hover:border-binance-yellow/50 cursor-pointer transition group"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-6 rounded-full ${isBid ? 'bg-binance-green' : 'bg-binance-red'}`}></span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className={`font-extrabold ${isBid ? 'text-binance-green' : 'text-binance-red'}`}>
                            ${wall.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[9px] text-binance-muted group-hover:text-binance-yellow">
                            ({wall.distancePercent > 0 ? `+${wall.distancePercent}%` : `${wall.distancePercent}%`})
                          </span>
                        </div>
                        <div className="text-[9px] text-binance-muted">
                          {wall.amount} base units
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-white font-bold text-xs">
                        ${(wall.notionalUsd / 1000).toFixed(1)}k
                      </div>
                      <div className="text-[9px] text-binance-yellow flex items-center justify-end gap-1">
                        <i className="fa-solid fa-bullseye text-[8px]"></i> Target
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
