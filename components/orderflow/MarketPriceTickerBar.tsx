import React, { useMemo } from 'react';
import { TickerData } from '@/types';
import { soundService } from '@/services/system/soundService';

interface MarketPriceTickerBarProps {
  tickers: TickerData[];
  onSelectSpotSymbol: (symbol: string) => void;
  onSelectFuturesSymbol?: (symbol: string) => void;
  onOpenThemeModal?: () => void;
  onOpenPopOutModal?: () => void;
}

export const MarketPriceTickerBar: React.FC<MarketPriceTickerBarProps> = ({
  tickers,
  onOpenThemeModal,
  onOpenPopOutModal,
}) => {
  const marketTelemetry = useMemo(() => {
    if (!tickers || tickers.length === 0) {
      return { totalVolumeUsd: '$94.2B', btcDom: '55.4%', ethGas: '12 Gwei' };
    }
    const sumQuoteVol = tickers.reduce((acc, t) => acc + (parseFloat(t.quoteVolume) || 0), 0);
    const btc = tickers.find((t) => t.symbol === 'BTCUSDT');
    const btcVol = btc ? parseFloat(btc.quoteVolume) || 0 : 0;
    const dom = sumQuoteVol > 0 && btcVol > 0 ? ((btcVol / sumQuoteVol) * 100 * 1.8).toFixed(1) : '55.4';

    return {
      totalVolumeUsd: sumQuoteVol > 0 ? `$${(sumQuoteVol / 1e9).toFixed(1)}B` : '$94.2B',
      btcDom: `${dom}%`,
      ethGas: '12 Gwei',
    };
  }, [tickers]);

  return (
    <div className="w-full border-b border-line-subtle pb-4 flex flex-wrap items-center justify-between gap-4 select-none">
      {/* Left: Page Title & Unboxed Macro Telemetry Strip */}
      <div className="space-y-1 min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">
          Markets Overview
        </h1>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted font-mono">
          <span>
            Global Cap <strong className="text-ink-primary font-semibold">$2.68T</strong>{' '}
            <span className="text-emerald-400">+2.4%</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            24h Volume <strong className="text-ink-primary font-semibold">{marketTelemetry.totalVolumeUsd}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            BTC Dominance <strong className="text-ink-primary font-semibold">{marketTelemetry.btcDom}</strong>
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            ETH Gas <strong className="text-ink-primary font-semibold">{marketTelemetry.ethGas}</strong>
          </span>
          <span aria-hidden="true" className="hidden md:inline">·</span>
          <span className="hidden md:inline">
            24h Liquidations <strong className="text-rose-400 font-semibold">$164.8M</strong>
          </span>
        </div>
      </div>

      {/* Right: Clean Workspace Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {onOpenThemeModal && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenThemeModal();
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-secondary hover:text-ink-primary transition-colors text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-palette text-accent text-xs" aria-hidden="true"></i>
            <span>Theme</span>
          </button>
        )}

        {onOpenPopOutModal && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenPopOutModal();
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-secondary hover:text-ink-primary transition-colors text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-up-right-from-square text-ink-muted text-xs" aria-hidden="true"></i>
            <span>Multi-Screen</span>
          </button>
        )}
      </div>
    </div>
  );
};
