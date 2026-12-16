import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { DOMPriceLevel, TimeInForce } from '@/types';

interface DepthOfMarketLadderProps {
  symbol: string;
  currentPrice: number;
  userId?: string;
  onOrderPlaced?: () => void;
  onOpenRiskModal?: () => void;
}

export const DepthOfMarketLadder: React.FC<DepthOfMarketLadderProps> = ({
  symbol,
  currentPrice,
  userId = 'guest@nexus.com',
  onOrderPlaced,
  onOpenRiskModal,
}) => {
  const [ladder, setLadder] = useState<DOMPriceLevel[]>([]);
  const [tickSize, setTickSize] = useState<number>(currentPrice > 1000 ? 5 : currentPrice > 10 ? 0.1 : 0.01);
  const [orderQty, setOrderQty] = useState<number>(0.01);
  const [orderTif, setOrderTif] = useState<TimeInForce>('GTC');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
    latencyUs?: number;
  } | null>(null);
  const ladderContainerRef = useRef<HTMLDivElement>(null);

  const fetchLadder = async () => {
    try {
      const res = await axios.get('/api/v1/dom/ladder', {
        params: {
          symbol,
          midPrice: currentPrice,
          tickSize,
          userId,
        },
      });
      if (res.data && res.data.ladder) {
        setLadder(res.data.ladder);
      }
    } catch (err) {
      console.error('DOM ladder fetch error:', err);
    }
  };

  useEffect(() => {
    fetchLadder();
    const interval = setInterval(fetchLadder, 1500);
    return () => clearInterval(interval);
  }, [symbol, currentPrice, tickSize, userId]);

  const handleCenterLadder = () => {
    if (ladderContainerRef.current) {
      const scrollTarget =
        ladderContainerRef.current.scrollHeight / 2 - ladderContainerRef.current.clientHeight / 2;
      ladderContainerRef.current.scrollTo({ top: scrollTarget, behavior: 'smooth' });
    }
  };

  const handleLadderClick = async (side: 'Buy' | 'Sell', price: number) => {
    if (orderQty <= 0) {
      setActionFeedback({ text: 'Order quantity must be greater than 0.', type: 'error' });
      return;
    }

    setIsLoading(true);
    setActionFeedback({
      text: `Routing ${side} limit at $${price.toFixed(2)}...`,
      type: 'info',
    });

    try {
      const res = await axios.post('/api/v1/orders/smart', {
        userId,
        symbol,
        side,
        type: 'Limit',
        price,
        amount: orderQty,
        timeInForce: orderTif,
        algoType: 'STANDARD',
        currentMidPrice: currentPrice,
      });

      if (res.data && res.data.success) {
        const latency = res.data.telemetry?.riskCheckLatencyUs || 48;
        setActionFeedback({
          text: `Order Placed: ${side} ${orderQty} @ $${price.toFixed(2)} (${res.data.telemetry?.timeInForce || orderTif})`,
          type: 'success',
          latencyUs: latency,
        });
        fetchLadder();
        if (onOrderPlaced) onOrderPlaced();
      }
    } catch (err: any) {
      const errRes = err.response?.data;
      const errorMsg = errRes?.error || err.message || 'Order rejected by risk engine';
      setActionFeedback({
        text: `Rejected: ${errorMsg}`,
        type: 'error',
        latencyUs: errRes?.latencyUs,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleMassCancel = async (side: 'ALL' | 'Buy' | 'Sell') => {
    try {
      const res = await axios.post('/api/v1/orders/cancel-all', {
        userId,
        symbol,
        side,
      });
      if (res.data && res.data.success) {
        setActionFeedback({
          text: res.data.message || `Cancelled ${side} orders.`,
          type: 'info',
        });
        fetchLadder();
        if (onOrderPlaced) onOrderPlaced();
      }
    } catch (err: any) {
      console.error('Mass cancel error:', err);
    }
  };

  const maxCumDepth = Math.max(
    ...ladder.map((l) => Math.max(l.cumulativeBid || 0, l.cumulativeAsk || 0)),
    5
  );

  return (
    <div className="bg-surface-card rounded-lg border border-line flex flex-col h-full overflow-hidden select-none">
      {/* Header Controls */}
      <div className="px-3 py-2 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2 bg-surface-elevated">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
          <span>DOM Ladder</span>
          {isLoading && <span className="text-[11px] font-normal text-ink-muted">Routing…</span>}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-ink-muted text-[11px]">Tick</span>
          <select
            value={tickSize}
            onChange={(e) => setTickSize(parseFloat(e.target.value))}
            aria-label="Tick Size"
            className="bg-surface-primary border border-line text-ink-primary font-mono tabular-nums text-[11px] rounded px-1.5 py-0.5 focus:outline-none focus:border-accent"
          >
            {currentPrice > 1000 ? (
              <>
                <option value={1}>1.00</option>
                <option value={2.5}>2.50</option>
                <option value={5}>5.00</option>
                <option value={10}>10.00</option>
              </>
            ) : (
              <>
                <option value={0.01}>0.01</option>
                <option value={0.05}>0.05</option>
                <option value={0.1}>0.10</option>
                <option value={0.5}>0.50</option>
              </>
            )}
          </select>

          <button
            type="button"
            onClick={handleCenterLadder}
            className="text-[11px] px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line-subtle text-ink-secondary hover:text-ink-primary transition-colors"
            title="Center ladder on current mid price"
          >
            Center
          </button>
        </div>
      </div>

      {/* Quantity Presets & TIF */}
      <div className="px-3 py-2 border-b border-line-subtle bg-surface-card flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-ink-muted text-[11px]">Qty</span>
          <input
            type="number"
            step="0.001"
            value={orderQty}
            onChange={(e) => setOrderQty(Math.max(0.0001, parseFloat(e.target.value) || 0))}
            className="w-20 bg-surface-primary border border-line rounded px-2 py-0.5 text-ink-primary font-mono tabular-nums text-xs focus:outline-none focus:border-accent"
            aria-label="Order Quantity"
          />
          <div className="flex gap-1">
            {[0.005, 0.01, 0.05, 0.1].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setOrderQty(preset)}
                className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded border transition-colors ${
                  orderQty === preset
                    ? 'bg-accent-soft border-accent/40 text-accent font-semibold'
                    : 'border-line-subtle text-ink-muted hover:text-ink-primary'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {(['GTC', 'PO', 'IOC'] as TimeInForce[]).map((tif) => (
            <button
              key={tif}
              type="button"
              onClick={() => setOrderTif(tif)}
              className={`px-2 py-0.5 text-[11px] rounded font-medium transition-colors border ${
                orderTif === tif
                  ? 'bg-accent text-black border-accent font-semibold'
                  : 'bg-surface-primary border-line-subtle text-ink-muted hover:text-ink-primary'
              }`}
              title={tif === 'PO' ? 'Post-Only (Maker fee guarantee)' : tif}
            >
              {tif === 'PO' ? 'Post-Only' : tif}
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          className={`px-3 py-1.5 text-xs flex items-center justify-between border-b ${
            actionFeedback.type === 'error'
              ? 'bg-rose-950/30 text-rose-300 border-rose-800/40'
              : actionFeedback.type === 'success'
              ? 'bg-emerald-950/30 text-emerald-300 border-emerald-800/40'
              : 'bg-surface-elevated text-accent border-line-subtle'
          }`}
        >
          <span className="truncate">{actionFeedback.text}</span>
          {actionFeedback.latencyUs !== undefined && (
            <span className="font-mono tabular-nums text-[11px] opacity-80 shrink-0 ml-2">
              {actionFeedback.latencyUs}µs
            </span>
          )}
        </div>
      )}

      {/* Table Headers */}
      <div className="grid grid-cols-12 text-[11px] font-medium text-ink-muted border-b border-line-subtle px-2 py-1.5 bg-surface-elevated text-center">
        <div className="col-span-3 text-left">Bid Vol</div>
        <div className="col-span-2 text-right">Orders</div>
        <div className="col-span-2 text-center text-ink-primary">Price</div>
        <div className="col-span-2 text-left">Orders</div>
        <div className="col-span-3 text-right">Ask Vol</div>
      </div>

      {/* Vertical Ladder */}
      <div
        ref={ladderContainerRef}
        className="flex-1 overflow-y-auto divide-y divide-line-subtle/60 font-mono tabular-nums text-xs"
      >
        {ladder.map((level, idx) => {
          const isMid = Math.abs(level.price - currentPrice) < tickSize / 2;
          const isAsk = level.price > currentPrice;
          const isBid = level.price < currentPrice;

          const askDepthPercent = Math.min(100, ((level.cumulativeAsk || 0) / maxCumDepth) * 100);
          const bidDepthPercent = Math.min(100, ((level.cumulativeBid || 0) / maxCumDepth) * 100);

          return (
            <div
              key={idx}
              className={`grid grid-cols-12 items-center py-1 px-2 relative transition-colors ${
                isMid ? 'bg-accent-soft font-semibold' : 'hover:bg-surface-subtle/50'
              }`}
            >
              <button
                type="button"
                onClick={() => handleLadderClick('Buy', level.price)}
                className="col-span-3 relative h-6 flex items-center pr-1 cursor-pointer group text-left"
                title={`Place Buy Limit at $${level.price.toFixed(2)}`}
              >
                {isBid && (
                  <div
                    className="absolute right-0 top-0.5 bottom-0.5 bg-emerald-500/20 rounded-l transition-all pointer-events-none"
                    style={{ width: `${bidDepthPercent}%` }}
                  />
                )}
                <span className="relative z-10 text-emerald-400 text-xs group-hover:underline">
                  {level.bidAmount > 0 ? level.bidAmount.toFixed(3) : '—'}
                </span>
              </button>

              <div className="col-span-2 text-right pr-1 text-[11px]">
                {level.userOrderCount > 0 && level.userOrderSide === 'Buy' && (
                  <span className="text-emerald-300 font-semibold">{level.userOrderCount}</span>
                )}
              </div>

              <div
                className={`col-span-2 text-center text-xs font-semibold ${
                  isMid ? 'text-accent' : isAsk ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {level.price.toFixed(2)}
              </div>

              <div className="col-span-2 text-left pl-1 text-[11px]">
                {level.userOrderCount > 0 && level.userOrderSide === 'Sell' && (
                  <span className="text-rose-300 font-semibold">{level.userOrderCount}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleLadderClick('Sell', level.price)}
                className="col-span-3 relative h-6 flex items-center justify-end pl-1 cursor-pointer group text-right"
                title={`Place Sell Limit at $${level.price.toFixed(2)}`}
              >
                {isAsk && (
                  <div
                    className="absolute left-0 top-0.5 bottom-0.5 bg-rose-500/20 rounded-r transition-all pointer-events-none"
                    style={{ width: `${askDepthPercent}%` }}
                  />
                )}
                <span className="relative z-10 text-rose-400 text-xs group-hover:underline">
                  {level.askAmount > 0 ? level.askAmount.toFixed(3) : '—'}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Action Footer */}
      <div className="p-2 border-t border-line-subtle bg-surface-elevated flex items-center justify-between text-xs gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleMassCancel('Buy')}
            className="px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle text-emerald-400 border border-line-subtle text-[11px] font-medium transition-colors whitespace-nowrap"
          >
            Cancel Bids
          </button>
          <button
            type="button"
            onClick={() => handleMassCancel('Sell')}
            className="px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle text-rose-400 border border-line-subtle text-[11px] font-medium transition-colors whitespace-nowrap"
          >
            Cancel Asks
          </button>
          <button
            type="button"
            onClick={() => handleMassCancel('ALL')}
            className="px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line-subtle text-[11px] font-medium transition-colors whitespace-nowrap"
          >
            Cancel All
          </button>
        </div>

        {onOpenRiskModal && (
          <button
            type="button"
            onClick={onOpenRiskModal}
            className="flex items-center gap-1.5 text-[11px] text-ink-secondary hover:text-accent px-2 py-1 rounded bg-surface-card border border-line-subtle transition-colors whitespace-nowrap"
          >
            <i className="fa-solid fa-shield-halved text-accent" aria-hidden="true"></i>
            <span>Risk Guard</span>
          </button>
        )}
      </div>
    </div>
  );
};
