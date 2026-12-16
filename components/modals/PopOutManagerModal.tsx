import React, { useState } from 'react';
import { soundService } from '@/services/system/soundService';

interface PopOutManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbol: string;
}

export const PopOutManagerModal: React.FC<PopOutManagerModalProps> = ({
  isOpen,
  onClose,
  symbol,
}) => {
  const [detachedSession, setDetachedSession] = useState<{ target: string; url: string } | null>(null);

  if (!isOpen) return null;

  const handlePreparePaneLink = (target: 'CHART' | 'DOM' | 'HEATMAP' | 'FOOTPRINT') => {
    soundService.playClick();
    const url = `${window.location.origin}/?symbol=${encodeURIComponent(symbol)}&view=SPOT&popout=${target}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setDetachedSession({ target, url });
  };

  const panels = [
    {
      id: 'CHART' as const,
      title: 'Real-Time Chart & VPVR Engine',
      desc: 'Standalone multi-timeframe candlestick chart link with dynamic Volume Profile & Risk/Reward tools.',
      icon: 'fa-chart-line',
      tag: 'CANVAS WINDOW',
    },
    {
      id: 'DOM' as const,
      title: 'Depth of Market (DOM) Click-To-Trade',
      desc: 'Dedicated 26-tick click-to-trade vertical ladder link with volume distribution profile.',
      icon: 'fa-layer-group',
      tag: 'SCALPER DESK',
    },
    {
      id: 'HEATMAP' as const,
      title: 'Liquidity Depth Heatmap & Wall Radar',
      desc: 'Resting limit wall scanner link with real-time liquidity concentration levels.',
      icon: 'fa-water',
      tag: 'MICROSTRUCTURE',
    },
    {
      id: 'FOOTPRINT' as const,
      title: 'Tick Footprint & Cumulative Volume Delta',
      desc: 'Order flow cluster matrix link with bid/ask aggressive flow imbalance readouts.',
      icon: 'fa-boxes-stacked',
      tag: 'ORDER FLOW',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-surface-card border border-line rounded-xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Multi-monitor pane links"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between bg-surface-elevated">
          <div>
            <h2 className="font-display text-lg font-bold text-ink-primary tracking-tight">
              Multi-Monitor Pane Links
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Copy deep-linked execution panes for secondary windows or multi-display setups.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multi-monitor manager"
            className="w-9 h-9 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-muted hover:text-ink-primary flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col gap-3 max-h-[65vh] overflow-y-auto custom-scrollbar">
          {detachedSession && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-300 flex items-center justify-between gap-3 animate-fadeIn">
              <div className="min-w-0">
                <div className="font-semibold">
                  Copied {detachedSession.target} pane URL for <span className="font-mono">{symbol}</span>
                </div>
                <div className="text-[11px] text-emerald-300/75 font-mono truncate mt-0.5">
                  {detachedSession.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetachedSession(null)}
                className="text-emerald-300/80 hover:text-emerald-200 text-xs font-medium shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {panels.map((p) => (
            <div
              key={p.id}
              className="p-4 rounded-lg border border-line-subtle bg-surface-elevated hover:border-line transition-colors flex items-center justify-between gap-4 group"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-surface-card border border-line flex items-center justify-center text-sm text-accent shrink-0 mt-0.5">
                  <i className={`fa-solid ${p.icon}`}></i>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="text-sm font-semibold text-ink-primary group-hover:text-accent transition-colors">
                      {p.title}
                    </span>
                    <span className="text-[10px] font-mono text-ink-muted uppercase">
                      · {p.tag}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePreparePaneLink(p.id)}
                className="px-3 min-h-[38px] rounded-lg bg-surface-card border border-line hover:border-accent hover:text-accent text-ink-primary font-medium text-xs transition-colors flex items-center gap-1.5 shrink-0"
              >
                <span>Copy Pane URL</span>
                <i className="fa-solid fa-up-right-from-square text-[10px]" aria-hidden="true"></i>
              </button>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-surface-elevated border-t border-line-subtle flex items-center justify-between text-xs text-ink-muted">
          <span>
            Target Symbol: <strong className="text-ink-primary font-mono">{symbol}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-primary font-medium transition-colors text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
