import React, { useState } from 'react';
import { FootprintBar } from '../types';

interface FootprintOrderFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbol: string;
  currentPrice: number;
  footprintBars: FootprintBar[];
  onSelectPrice?: (price: number) => void;
}

export const FootprintOrderFlowModal: React.FC<FootprintOrderFlowModalProps> = ({
  isOpen,
  onClose,
  symbol,
  currentPrice,
  footprintBars,
  onSelectPrice,
}) => {
  const [filterBigTrades, setFilterBigTrades] = useState(false);
  const [activeTab, setActiveTab] = useState<'CLUSTERS' | 'CVD'>('CLUSTERS');

  if (!isOpen) return null;

  const latestCvd = footprintBars.length > 0 ? footprintBars[footprintBars.length - 1].cvd : 0;
  const isCvdPositive = latestCvd >= 0;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div 
        className="bg-binance-card border border-binance-border/90 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-binance-border bg-binance-bg/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-binance-yellow/10 border border-binance-yellow/30 flex items-center justify-center text-binance-yellow">
              <i className="fa-solid fa-layer-group text-sm"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-white font-extrabold text-sm sm:text-base tracking-tight">
                  {symbol} Order Flow & Cluster Footprint
                </h2>
                <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-bold">
                  BID x ASK DELTA
                </span>
              </div>
              <p className="text-binance-muted text-xs">
                Microstructure cluster volume, diagonal imbalance ratios & cumulative volume delta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Tab Buttons */}
            <div className="flex bg-binance-bg border border-binance-border rounded-lg p-0.5 text-xs font-mono">
              <button
                onClick={() => setActiveTab('CLUSTERS')}
                className={`px-3 py-1 rounded transition font-bold ${
                  activeTab === 'CLUSTERS' ? 'bg-binance-border text-white' : 'text-binance-muted hover:text-white'
                }`}
              >
                Footprint Grid
              </button>
              <button
                onClick={() => setActiveTab('CVD')}
                className={`px-3 py-1 rounded transition font-bold ${
                  activeTab === 'CVD' ? 'bg-binance-border text-white' : 'text-binance-muted hover:text-white'
                }`}
              >
                CVD Curve
              </button>
            </div>

            {/* Filter Toggle */}
            <button
              onClick={() => setFilterBigTrades(!filterBigTrades)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono transition flex items-center gap-1.5 ${
                filterBigTrades
                  ? 'bg-binance-yellow/20 border-binance-yellow text-binance-yellow'
                  : 'bg-binance-bg border-binance-border text-binance-muted hover:text-white'
              }`}
              title="Filter and highlight heavy trade clusters"
            >
              <i className="fa-solid fa-filter text-[10px]"></i>
              <span>Imbalances Only</span>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="text-binance-muted hover:text-white p-2 rounded-lg hover:bg-binance-border transition"
            >
              <i className="fa-solid fa-xmark text-base"></i>
            </button>
          </div>
        </div>

        {/* Microstructure Metrics Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-5 py-2.5 bg-binance-bg/40 border-b border-binance-border text-xs font-mono">
          <div>
            <span className="text-binance-muted text-[10px] uppercase">Current Mid:</span>
            <div className="text-white font-bold text-sm">
              ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <span className="text-binance-muted text-[10px] uppercase">Session CVD:</span>
            <div className={`font-bold text-sm flex items-center gap-1 ${isCvdPositive ? 'text-binance-green' : 'text-binance-red'}`}>
              <i className={`fa-solid ${isCvdPositive ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}`}></i>
              {latestCvd > 0 ? `+${latestCvd}` : latestCvd}
            </div>
          </div>
          <div>
            <span className="text-binance-muted text-[10px] uppercase">Imbalance Rule:</span>
            <div className="text-binance-yellow font-bold text-xs">Diagonal 2.8x (280%)</div>
          </div>
          <div>
            <span className="text-binance-muted text-[10px] uppercase">Cluster Resolution:</span>
            <div className="text-sky-400 font-bold text-xs">6 Ticks / Bar</div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-auto p-4 custom-scrollbar">
          {activeTab === 'CLUSTERS' ? (
            <div className="flex gap-3 overflow-x-auto pb-2 min-w-max">
              {footprintBars.map((bar, barIdx) => {
                const isBull = bar.close >= bar.open;
                const isDeltaPositive = bar.totalDelta >= 0;

                return (
                  <div
                    key={barIdx}
                    className="w-48 bg-binance-bg/80 border border-binance-border/80 rounded-xl flex flex-col overflow-hidden shrink-0 shadow-sm"
                  >
                    {/* Bar Header */}
                    <div className="p-2 border-b border-binance-border/60 flex items-center justify-between text-[11px] font-mono bg-binance-card/40">
                      <span className={`font-bold ${isBull ? 'text-binance-green' : 'text-binance-red'}`}>
                        {isBull ? '▲ BULL' : '▼ BEAR'}
                      </span>
                      <span className="text-binance-muted text-[10px]">
                        {new Date(bar.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    {/* Cluster Column Table */}
                    <div className="flex-1 flex flex-col divide-y divide-binance-border/40 font-mono text-[10px]">
                      {bar.clusters.map((cluster, cIdx) => {
                        const isPoc = Math.abs(cluster.price - bar.pocPrice) < 0.01;
                        if (filterBigTrades && !cluster.isAskImbalance && !cluster.isBidImbalance && !isPoc) {
                          return null;
                        }

                        return (
                          <div
                            key={cIdx}
                            onClick={() => onSelectPrice && onSelectPrice(cluster.price)}
                            className={`flex items-center justify-between px-2 py-1 cursor-pointer transition hover:bg-binance-yellow/10 ${
                              isPoc ? 'bg-binance-yellow/15 font-bold' : ''
                            }`}
                            title={`Click to stage $${cluster.price} into order ticket`}
                          >
                            {/* Bid Volume (Left) */}
                            <div className={`w-14 text-right pr-1 flex items-center justify-end gap-1 ${
                              cluster.isBidImbalance ? 'text-binance-red font-bold bg-binance-red/20 px-1 rounded' : 'text-binance-muted'
                            }`}>
                              {cluster.isBidImbalance && <i className="fa-solid fa-bolt text-[8px] text-binance-red"></i>}
                              <span>{cluster.bidVol.toFixed(2)}</span>
                            </div>

                            {/* Discrete Price Level (Center) */}
                            <div className={`px-1 text-[9px] ${isPoc ? 'text-binance-yellow font-extrabold' : 'text-white/80'}`}>
                              {cluster.price.toFixed(1)}
                            </div>

                            {/* Ask Volume (Right) */}
                            <div className={`w-14 text-left pl-1 flex items-center justify-start gap-1 ${
                              cluster.isAskImbalance ? 'text-binance-green font-bold bg-binance-green/20 px-1 rounded' : 'text-binance-muted'
                            }`}>
                              <span>{cluster.askVol.toFixed(2)}</span>
                              {cluster.isAskImbalance && <i className="fa-solid fa-bolt text-[8px] text-binance-green"></i>}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Bar Footer: Total Vol & Delta */}
                    <div className="p-2 border-t border-binance-border/80 bg-binance-card/70 font-mono text-[10px] space-y-1">
                      <div className="flex justify-between text-binance-muted">
                        <span>Total Vol:</span>
                        <span className="text-white font-bold">{bar.totalVolume}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-binance-muted">Delta:</span>
                        <span className={`font-extrabold ${isDeltaPositive ? 'text-binance-green' : 'text-binance-red'}`}>
                          {isDeltaPositive ? `+${bar.totalDelta}` : bar.totalDelta}
                        </span>
                      </div>
                      <div className="flex justify-between text-[9px] text-binance-muted border-t border-binance-border/30 pt-1">
                        <span>Bar CVD:</span>
                        <span className="text-sky-400 font-bold">{bar.cvd}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* CVD Trajectory Chart */
            <div className="h-72 flex flex-col justify-between bg-binance-bg/60 border border-binance-border rounded-xl p-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-binance-muted font-bold">CUMULATIVE VOLUME DELTA (CVD) OSCILLATOR</span>
                <span className="text-binance-yellow">Zero-Line Absorption Analysis</span>
              </div>
              
              {/* CVD Bars & Trend Visualization */}
              <div className="flex-1 flex items-center gap-4 px-2 py-4">
                {footprintBars.map((b, i) => {
                  const maxAbsCvd = Math.max(...footprintBars.map(fb => Math.abs(fb.cvd)), 1);
                  const barHeightPct = Math.min((Math.abs(b.cvd) / maxAbsCvd) * 80, 90);
                  const isPos = b.cvd >= 0;

                  return (
                    <div key={i} className="flex-1 flex flex-col items-center h-full justify-center">
                      <div className="h-1/2 w-full flex items-end justify-center">
                        {isPos && (
                          <div 
                            style={{ height: `${barHeightPct}%` }} 
                            className="w-4/5 bg-binance-green/80 hover:bg-binance-green rounded-t transition" 
                            title={`CVD: +${b.cvd}`}
                          />
                        )}
                      </div>
                      <div className="w-full h-[1px] bg-binance-border/80 my-0.5"></div>
                      <div className="h-1/2 w-full flex items-start justify-center">
                        {!isPos && (
                          <div 
                            style={{ height: `${barHeightPct}%` }} 
                            className="w-4/5 bg-binance-red/80 hover:bg-binance-red rounded-b transition" 
                            title={`CVD: ${b.cvd}`}
                          />
                        )}
                      </div>
                      <span className="text-[9px] font-mono text-binance-muted mt-1">
                        {b.cvd}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono text-binance-muted border-t border-binance-border/50 pt-2">
                <span>Divergence Hint: Price higher high + CVD lower high = Bearish Absorption</span>
                <span className="text-emerald-400">Institutional Aggression Gauge</span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-binance-border bg-binance-bg/90 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-4 text-binance-muted text-[11px]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded bg-binance-green"></span>
              <span>Ask Imbalance (Buyers)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded bg-binance-red"></span>
              <span>Bid Imbalance (Sellers)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded bg-binance-yellow"></span>
              <span>POC (Point of Control)</span>
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-binance-border hover:bg-binance-border/80 text-white rounded-lg transition font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
