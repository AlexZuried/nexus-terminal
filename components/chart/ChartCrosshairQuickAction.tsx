import React from 'react';
import { soundService } from '@/services/system/soundService';
import { formatSymbolPrice, getPriceDecimals } from '@/services/market/binanceService';

interface ChartCrosshairQuickActionProps {
  price: number;
  currentMidPrice: number;
  baseAsset: string;
  onSetLimitPrice: (price: number, side: 'Buy' | 'Sell') => void;
  onSetBracketEntry?: (price: number) => void;
  onClose?: () => void;
}

export const ChartCrosshairQuickAction: React.FC<ChartCrosshairQuickActionProps> = ({
  price,
  currentMidPrice,
  baseAsset,
  onSetLimitPrice,
  onSetBracketEntry,
  onClose,
}) => {
  if (price <= 0) return null;

  const diff = price - currentMidPrice;
  const diffPct = currentMidPrice > 0 ? (diff / currentMidPrice) * 100 : 0;
  const isAboveMarket = diff > 0;

  const handleBuyClick = () => {
    soundService.playClick();
    onSetLimitPrice(price, 'Buy');
  };

  const handleSellClick = () => {
    soundService.playClick();
    onSetLimitPrice(price, 'Sell');
  };

  const handleBracketClick = () => {
    soundService.playClick();
    if (onSetBracketEntry) {
      onSetBracketEntry(price);
    }
  };

  return (
    <div className="absolute right-14 top-2 z-20 bg-binance-card/95 border border-binance-border/90 rounded-xl px-2.5 py-1.5 shadow-2xl flex items-center gap-2 text-xs font-mono backdrop-blur-md select-none transition-all animate-fadeIn">
      {/* Price Badge */}
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className="text-binance-muted text-[10px] font-bold">Cursor:</span>
          <span className="text-white font-extrabold text-xs">${formatSymbolPrice(price)}</span>
        </div>
        <span
          className={`text-[9px] font-bold ${
            isAboveMarket ? 'text-binance-green' : 'text-binance-red'
          }`}
        >
          {isAboveMarket ? '+' : '-'}${Math.abs(diff).toFixed(getPriceDecimals(price))} ({isAboveMarket ? '+' : ''}
          {diffPct.toFixed(2)}%)
        </span>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={handleBuyClick}
          className="bg-binance-green/20 hover:bg-binance-green text-binance-green hover:text-black border border-binance-green/40 hover:border-binance-green px-2 py-1 rounded text-[10px] font-extrabold transition flex items-center gap-1"
          title={`Set Buy Limit @ $${formatSymbolPrice(price)}`}
        >
          <i className="fa-solid fa-plus text-[8px]"></i>
          <span>BUY LIMIT</span>
        </button>

        <button
          type="button"
          onClick={handleSellClick}
          className="bg-binance-red/20 hover:bg-binance-red text-binance-red hover:text-white border border-binance-red/40 hover:border-binance-red px-2 py-1 rounded text-[10px] font-extrabold transition flex items-center gap-1"
          title={`Set Sell Limit @ $${formatSymbolPrice(price)}`}
        >
          <i className="fa-solid fa-minus text-[8px]"></i>
          <span>SELL LIMIT</span>
        </button>

        {onSetBracketEntry && (
          <button
            type="button"
            onClick={handleBracketClick}
            className="bg-binance-yellow/20 hover:bg-binance-yellow text-binance-yellow hover:text-black border border-binance-yellow/40 hover:border-binance-yellow px-2 py-1 rounded text-[10px] font-extrabold transition flex items-center gap-1"
            title={`Set Entry Price for SL/TP Bracket @ $${formatSymbolPrice(price)}`}
          >
            <i className="fa-solid fa-crosshairs text-[9px]"></i>
            <span>BRACKET</span>
          </button>
        )}

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-binance-muted hover:text-white"
            title="Dismiss"
          >
            <i className="fa-solid fa-xmark text-[10px]"></i>
          </button>
        )}
      </div>
    </div>
  );
};
