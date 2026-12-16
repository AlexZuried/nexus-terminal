import React from 'react';
import { OnChartOrder } from '@/types';
import { soundService } from '@/services/system/soundService';
import { formatSymbolPrice } from '@/services/market/binanceService';

interface OnChartOrderPillsProps {
  orders: OnChartOrder[];
  currentPrice: number;
  baseAsset: string;
  onCancelOrder: (orderId: string) => void;
  onSelectPrice: (price: number) => void;
}

export const OnChartOrderPills: React.FC<OnChartOrderPillsProps> = ({
  orders,
  currentPrice,
  baseAsset,
  onCancelOrder,
  onSelectPrice,
}) => {
  if (!orders || orders.length === 0) return null;

  return (
    <div className="absolute top-2 right-2 z-20 flex flex-col gap-1 max-w-[280px] pointer-events-auto select-none">
      {orders.slice(0, 4).map((order) => {
        const isBuy = order.side === 'Buy';
        const orderPrice = Number(order.price);
        const diff = currentPrice > 0 ? orderPrice - currentPrice : 0;
        const diffPct = currentPrice > 0 ? (diff / currentPrice) * 100 : 0;

        return (
          <div
            key={order.id}
            className="bg-binance-card/90 border border-binance-border/80 hover:border-binance-muted/80 rounded-lg px-2 py-1 shadow-lg flex items-center justify-between gap-1.5 backdrop-blur-sm text-[10px] font-mono transition group"
          >
            <div
              className="flex items-center gap-1.5 cursor-pointer"
              onClick={() => onSelectPrice(orderPrice)}
              title="Click to view price on ticket"
            >
              <span
                className={`px-1 py-0.5 rounded font-extrabold text-[9px] ${
                  isBuy
                    ? 'bg-emerald-500/20 text-binance-green border border-emerald-500/40'
                    : 'bg-rose-500/20 text-binance-red border border-rose-500/40'
                }`}
              >
                {order.side.toUpperCase()}
              </span>
              <span className="text-white font-bold">${formatSymbolPrice(orderPrice)}</span>
              <span className="text-binance-muted text-[9px]">
                ({order.amount} {baseAsset})
              </span>
            </div>

            <div className="flex items-center gap-1">
              <span
                className={`text-[9px] font-bold ${
                  diff > 0 ? 'text-binance-green' : 'text-binance-red'
                }`}
              >
                {diff > 0 ? '+' : ''}
                {diffPct.toFixed(2)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  onCancelOrder(order.id);
                }}
                className="text-binance-muted hover:text-binance-red p-0.5 rounded hover:bg-rose-500/20 transition"
                title="Cancel this order"
              >
                <i className="fa-solid fa-xmark text-[10px]"></i>
              </button>
            </div>
          </div>
        );
      })}
      {orders.length > 4 && (
        <span className="text-[9px] text-binance-muted text-right pr-1">
          +{orders.length - 4} more orders resting
        </span>
      )}
    </div>
  );
};
