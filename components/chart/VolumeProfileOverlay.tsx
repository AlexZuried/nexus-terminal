import React, { useMemo } from 'react';
import { VolumeProfileData } from '@/types';
import { formatSymbolPrice } from '@/services/market/binanceService';

interface VolumeProfileOverlayProps {
  profile: VolumeProfileData | null;
  visible: boolean;
  onToggleVisible: () => void;
  binsCount: number;
  onChangeBins: (bins: number) => void;
  showValueAreaOnly?: boolean;
}

export const VolumeProfileOverlay: React.FC<VolumeProfileOverlayProps> = ({
  profile,
  visible,
  onToggleVisible,
  binsCount,
  onChangeBins,
}) => {
  // Always invoke hooks unconditionally before early returns
  const maxVolume = useMemo(() => {
    if (!profile || profile.bins.length === 0) return 1;
    return Math.max(...profile.bins.map((b) => b.totalVolume), 1);
  }, [profile]);

  if (!visible || !profile || profile.bins.length === 0) {
    return null;
  }

  return (
    <div className="absolute top-10 right-16 bottom-8 w-44 pointer-events-none z-20 flex flex-col justify-between select-none">
      {/* Volume Profile Header Badge */}
      <div className="flex items-center justify-between pointer-events-auto bg-binance-card/90 border border-binance-border/80 backdrop-blur-md px-2 py-1 rounded text-[10px] text-binance-muted font-mono mb-1 shadow-lg">
        <span className="flex items-center gap-1.5 font-bold text-binance-yellow">
          <i className="fa-solid fa-chart-column"></i> VPVR
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onChangeBins(binsCount === 24 ? 36 : binsCount === 36 ? 48 : 24)}
            className="hover:text-white px-1 bg-binance-bg rounded border border-binance-border/40"
            title="Cycle Row Resolution"
          >
            {binsCount}R
          </button>
          <button
            onClick={onToggleVisible}
            className="hover:text-binance-red text-xs px-0.5"
            title="Hide Volume Profile"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>

      {/* Profile Bars Container */}
      <div className="flex-1 flex flex-col-reverse justify-between py-1 relative">
        {profile.bins.map((bin, idx) => {
          const totalWidthPct = (bin.totalVolume / maxVolume) * 100;
          const buyRatio = bin.totalVolume > 0 ? bin.buyVolume / bin.totalVolume : 0.5;
          const buyWidthPct = totalWidthPct * buyRatio;
          const sellWidthPct = totalWidthPct * (1 - buyRatio);

          return (
            <div
              key={idx}
              className={`h-[2px] w-full flex justify-end items-center relative group transition-opacity ${
                bin.isValueArea ? 'opacity-90' : 'opacity-40'
              }`}
            >
              {/* Point of Control (POC) Marker Line */}
              {bin.isPoc && (
                <div className="absolute left-[-180px] right-0 h-[1.5px] bg-binance-yellow z-30 pointer-events-none flex items-center justify-start shadow-[0_0_8px_rgba(252,213,53,0.8)]">
                  <span className="bg-binance-yellow text-black font-extrabold text-[8px] px-1 py-0.2 rounded-r font-mono tracking-tight shadow">
                    POC ${formatSymbolPrice(bin.price)}
                  </span>
                </div>
              )}

              {/* VAH / VAL Border Accents */}
              {Math.abs(bin.highPrice - profile.vahPrice) < (profile.vahPrice * 0.001) && (
                <div className="absolute left-[-120px] right-0 h-[1px] border-b border-dashed border-sky-400/80 z-20 pointer-events-none flex items-center">
                  <span className="bg-sky-500/20 text-sky-300 text-[8px] px-1 font-mono">
                    VAH ${formatSymbolPrice(profile.vahPrice)}
                  </span>
                </div>
              )}

              {Math.abs(bin.lowPrice - profile.valPrice) < (profile.valPrice * 0.001) && (
                <div className="absolute left-[-120px] right-0 h-[1px] border-b border-dashed border-sky-400/80 z-20 pointer-events-none flex items-center">
                  <span className="bg-sky-500/20 text-sky-300 text-[8px] px-1 font-mono">
                    VAL ${formatSymbolPrice(profile.valPrice)}
                  </span>
                </div>
              )}

              {/* Horizontal Bar: Sell (Red) + Buy (Green) */}
              <div className="flex h-full items-center justify-end pointer-events-auto cursor-crosshair">
                {/* Sell Volume Slice */}
                <div
                  style={{ width: `${sellWidthPct}%` }}
                  className={`h-full ${bin.isPoc ? 'bg-amber-400/90' : 'bg-binance-red/70'} rounded-l-sm`}
                />
                {/* Buy Volume Slice */}
                <div
                  style={{ width: `${buyWidthPct}%` }}
                  className={`h-full ${bin.isPoc ? 'bg-amber-300' : 'bg-binance-green/80'} rounded-r-sm`}
                />
              </div>

              {/* Hover Tooltip for Volume at Price */}
              <div className="hidden group-hover:flex absolute right-44 bg-binance-card border border-binance-border px-2 py-1 rounded shadow-xl text-[9px] font-mono z-40 whitespace-nowrap gap-2 items-center text-white">
                <span className="text-binance-muted">${formatSymbolPrice(bin.price)}</span>
                <span className="text-binance-green font-bold">B: {bin.buyVolume.toFixed(2)}</span>
                <span className="text-binance-red font-bold">S: {bin.sellVolume.toFixed(2)}</span>
                <span className="text-binance-yellow font-bold">Tot: {bin.totalVolume.toFixed(2)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Footer */}
      <div className="pointer-events-auto bg-binance-card/90 border border-binance-border/80 backdrop-blur-md px-2 py-0.5 rounded text-[9px] text-binance-muted font-mono flex items-center justify-between shadow">
        <span className="text-sky-400">VA 70%</span>
        <span>Vol: {profile.totalVolume > 1000 ? `${(profile.totalVolume / 1000).toFixed(1)}k` : profile.totalVolume.toFixed(1)}</span>
      </div>
    </div>
  );
};
