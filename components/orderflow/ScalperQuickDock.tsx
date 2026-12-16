import React, { useState } from 'react';
import { soundService } from '@/services/system/soundService';

interface ScalperQuickDockProps {
  currentPrice: number;
  baseAsset: string;
  onSetAmount: (amountStr: string) => void;
  onInstantMarketTrade: (side: 'Buy' | 'Sell') => void;
  onCancelAllOrders: (side?: 'Buy' | 'Sell') => void;
  onFlattenPosition?: () => void;
  isCompact?: boolean;
}

const CASH_CHIPS = [100, 500, 1000, 5000, 10000];

export const ScalperQuickDock: React.FC<ScalperQuickDockProps> = ({
  currentPrice,
  baseAsset,
  onSetAmount,
  onInstantMarketTrade,
  onCancelAllOrders,
  onFlattenPosition,
  isCompact = false,
}) => {
  const [activeChip, setActiveChip] = useState<number | null>(null);
  const [isConfirmingFlatten, setIsConfirmingFlatten] = useState(false);

  const handleCashChipClick = (cashVal: number) => {
    soundService.playClick();
    setActiveChip(cashVal);
    if (currentPrice > 0) {
      const computedQty = cashVal / currentPrice;
      const precision = currentPrice > 1000 ? 4 : currentPrice > 1 ? 3 : 2;
      onSetAmount(computedQty.toFixed(precision));
    }
  };

  const handleFlattenTrigger = () => {
    if (!isConfirmingFlatten) {
      setIsConfirmingFlatten(true);
      soundService.playClick();
      setTimeout(() => setIsConfirmingFlatten(false), 4000);
    } else {
      soundService.playPanicFlatten();
      setIsConfirmingFlatten(false);
      if (onFlattenPosition) {
        onFlattenPosition();
      } else {
        onCancelAllOrders();
      }
    }
  };

  return (
    <div
      className={`bg-surface-elevated border border-line-subtle rounded-lg ${
        isCompact ? 'p-2' : 'p-2.5'
      } flex flex-col gap-2 font-sans select-none`}
    >
      {/* Quick Notional Sizing */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-ink-muted whitespace-nowrap">
          Notional
        </span>
        <div className="flex gap-1 overflow-x-auto custom-scrollbar">
          {CASH_CHIPS.map((cash) => (
            <button
              key={cash}
              type="button"
              onClick={() => handleCashChipClick(cash)}
              className={`text-[11px] px-2 py-1 rounded font-mono tabular-nums font-medium transition-colors border whitespace-nowrap ${
                activeChip === cash
                  ? 'bg-accent text-black border-accent font-semibold'
                  : 'bg-surface-card border-line-subtle hover:border-line text-ink-secondary hover:text-ink-primary'
              }`}
            >
              ${cash >= 1000 ? `${cash / 1000}k` : cash}
            </button>
          ))}
        </div>
      </div>

      {/* Fast Market Triggers */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onInstantMarketTrade('Buy');
          }}
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold min-h-[34px] px-2 rounded-md text-xs transition-colors flex items-center justify-center whitespace-nowrap"
          title={`Execute Market Buy (${baseAsset})`}
        >
          Market Buy {baseAsset}
        </button>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onInstantMarketTrade('Sell');
          }}
          className="bg-rose-500 hover:bg-rose-400 text-white font-semibold min-h-[34px] px-2 rounded-md text-xs transition-colors flex items-center justify-center whitespace-nowrap"
          title={`Execute Market Sell (${baseAsset})`}
        >
          Market Sell {baseAsset}
        </button>
      </div>

      {/* Mass Cancel & Flatten Controls */}
      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-line-subtle text-[11px]">
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onCancelAllOrders('Buy');
          }}
          className="px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line-subtle text-ink-muted hover:text-ink-primary transition-colors font-medium whitespace-nowrap"
        >
          Cancel Bids
        </button>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onCancelAllOrders('Sell');
          }}
          className="px-2 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line-subtle text-ink-muted hover:text-ink-primary transition-colors font-medium whitespace-nowrap"
        >
          Cancel Asks
        </button>

        <button
          type="button"
          onClick={handleFlattenTrigger}
          className={`px-2 py-1 rounded font-semibold transition-colors border whitespace-nowrap ${
            isConfirmingFlatten
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border-rose-800/50'
          }`}
          title="Cancel all resting orders and flatten position"
        >
          {isConfirmingFlatten ? 'Confirm Flatten' : 'Flatten All'}
        </button>
      </div>
    </div>
  );
};
