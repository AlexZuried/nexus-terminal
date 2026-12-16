import React, { useMemo } from 'react';
import { OrderBookItem, Trade } from '@/types';

interface MarketImbalanceBarProps {
  bids?: OrderBookItem[];
  asks?: OrderBookItem[];
  orderBook?: { bids: OrderBookItem[]; asks: OrderBookItem[] };
  currentPrice?: number;
  recentTrades?: Trade[];
  isCompact?: boolean;
}

export const MarketImbalanceBar: React.FC<MarketImbalanceBarProps> = ({
  bids: propBids,
  asks: propAsks,
  orderBook,
  currentPrice = 0,
  recentTrades = [],
  isCompact = false,
}) => {
  const bids = propBids || orderBook?.bids || [];
  const asks = propAsks || orderBook?.asks || [];

  const stats = useMemo(() => {
    const topBids = (bids || []).slice(0, 15);
    const topAsks = (asks || []).slice(0, 15);

    const bidNotional = topBids.reduce((acc, b) => acc + (b?.price || 0) * (b?.amount || 0), 0);
    const askNotional = topAsks.reduce((acc, a) => acc + (a?.price || 0) * (a?.amount || 0), 0);
    const totalNotional = bidNotional + askNotional;

    const bidPct = totalNotional > 0 ? (bidNotional / totalNotional) * 100 : 50;
    const askPct = 100 - bidPct;

    const bestBid = bids[0]?.price || currentPrice || 0;
    const bestAsk = asks[0]?.price || currentPrice || 0;
    const spread = Math.max(0, bestAsk - bestBid);
    const spreadBps = currentPrice > 0 ? (spread / currentPrice) * 10000 : 0;

    const now = Date.now();
    const recentCount = (recentTrades || []).filter((t) => t && now - t.time < 10000).length;
    const tps = (recentCount / 10).toFixed(1);

    return {
      bidNotional,
      askNotional,
      bidPct,
      askPct,
      spread,
      spreadBps,
      tps,
    };
  }, [bids, asks, currentPrice, recentTrades]);

  const formatNotional = (n: number) => {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
    return `$${n.toFixed(0)}`;
  };

  return (
    <div
      className={`bg-surface-card border border-line-subtle rounded-lg ${
        isCompact ? 'px-3 py-1.5' : 'px-3.5 py-2'
      } flex flex-col gap-1.5 select-none`}
    >
      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
        <div className="flex items-center gap-2">
          <span className="text-emerald-400 font-semibold">
            {stats.bidPct.toFixed(1)}% Bid Depth
          </span>
          <span className="text-ink-muted text-[11px]">
            {formatNotional(stats.bidNotional)}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-ink-muted">
          <span>Spread</span>
          <span className="text-ink-primary font-semibold">${stats.spread.toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>{stats.spreadBps.toFixed(1)} bps</span>
          <span aria-hidden="true">·</span>
          <span>{stats.tps} tx/s</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-ink-muted text-[11px]">
            {formatNotional(stats.askNotional)}
          </span>
          <span className="text-rose-400 font-semibold">
            {stats.askPct.toFixed(1)}% Ask Depth
          </span>
        </div>
      </div>

      <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden flex relative">
        <div
          style={{ width: `${stats.bidPct}%` }}
          className="h-full bg-emerald-500/80 transition-all duration-200"
          title={`Bid Liquidity: ${stats.bidPct.toFixed(1)}%`}
        />
        <div
          style={{ width: `${stats.askPct}%` }}
          className="h-full bg-rose-500/80 transition-all duration-200"
          title={`Ask Liquidity: ${stats.askPct.toFixed(1)}%`}
        />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-ink-primary/40 -translate-x-1/2" />
      </div>
    </div>
  );
};
