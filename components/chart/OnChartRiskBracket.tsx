import React, { useState } from 'react';
import { RiskRewardBracketConfig } from '@/types';
import { soundService } from '@/services/system/soundService';
import { formatSymbolPrice, getPriceDecimals } from '@/services/market/binanceService';

interface OnChartRiskBracketProps {
  currentPrice: number;
  baseAsset: string;
  config: RiskRewardBracketConfig;
  onChangeConfig: (newConfig: RiskRewardBracketConfig) => void;
  onApplyToTicket: (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => void;
  onExecuteBracket?: (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => void;
  onClose: () => void;
  isCompact?: boolean;
}

const RR_PRESETS = [1.5, 2.0, 2.5, 3.0, 4.0];
const SIZING_CHIPS = [250, 500, 1000, 2500, 5000];

export const OnChartRiskBracket: React.FC<OnChartRiskBracketProps> = ({
  currentPrice,
  baseAsset,
  config,
  onChangeConfig,
  onApplyToTicket,
  onExecuteBracket,
  onClose,
  isCompact = false,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeChip, setActiveChip] = useState<number>(config.notionalUsd || 1000);

  // Derive computations
  const isLong = config.side === 'Long';
  const entry = config.entryPrice > 0 ? config.entryPrice : currentPrice;
  const tp = config.takeProfitPrice;
  const sl = config.stopLossPrice;
  const notional = config.notionalUsd;

  // Percentage calculations
  const tpDeltaPercent = entry > 0 
    ? (isLong ? (tp - entry) / entry : (entry - tp) / entry) * 100 
    : 0;

  const slDeltaPercent = entry > 0 
    ? (isLong ? (entry - sl) / entry : (sl - entry) / entry) * 100 
    : 0;

  // Dollar gains/losses
  const qty = entry > 0 ? notional / entry : 0;
  const profitUsd = (tpDeltaPercent / 100) * notional;
  const riskUsd = (slDeltaPercent / 100) * notional;

  // Risk Reward Ratio
  const rrRatio = slDeltaPercent > 0 ? tpDeltaPercent / slDeltaPercent : 0;

  const priceDecimals = getPriceDecimals(entry || currentPrice);

  const handleSideToggle = (newSide: 'Long' | 'Short') => {
    soundService.playClick();
    const newIsLong = newSide === 'Long';
    const defaultSlPct = 0.02; // 2%
    const defaultTpPct = 0.05; // 5%

    const newTp = newIsLong ? entry * (1 + defaultTpPct) : entry * (1 - defaultTpPct);
    const newSl = newIsLong ? entry * (1 - defaultSlPct) : entry * (1 + defaultSlPct);

    onChangeConfig({
      ...config,
      side: newSide,
      takeProfitPrice: Number(newTp.toFixed(priceDecimals)),
      stopLossPrice: Number(newSl.toFixed(priceDecimals)),
    });
  };

  const handleRRPreset = (ratio: number) => {
    soundService.playClick();
    const slDist = Math.abs(entry - sl);
    const targetTpDist = slDist * ratio;
    const newTp = isLong ? entry + targetTpDist : entry - targetTpDist;

    onChangeConfig({
      ...config,
      takeProfitPrice: Number(newTp.toFixed(priceDecimals)),
    });
  };

  const handleNudgeTP = (deltaPct: number) => {
    soundService.playClick();
    const currentPct = isLong ? (tp - entry) / entry : (entry - tp) / entry;
    const targetPct = Math.max(0.005, currentPct + deltaPct);
    const newTp = isLong ? entry * (1 + targetPct) : entry * (1 - targetPct);

    onChangeConfig({
      ...config,
      takeProfitPrice: Number(newTp.toFixed(priceDecimals)),
    });
  };

  const handleNudgeSL = (deltaPct: number) => {
    soundService.playClick();
    const currentPct = isLong ? (entry - sl) / entry : (sl - entry) / entry;
    const targetPct = Math.max(0.005, currentPct + deltaPct);
    const newSl = isLong ? entry * (1 - targetPct) : entry * (1 + targetPct);

    onChangeConfig({
      ...config,
      stopLossPrice: Number(newSl.toFixed(priceDecimals)),
    });
  };

  const handleCashSizing = (cash: number) => {
    soundService.playClick();
    setActiveChip(cash);
    const computedQty = entry > 0 ? cash / entry : 0;
    onChangeConfig({
      ...config,
      notionalUsd: cash,
      quantity: Number(computedQty.toFixed(4)),
    });
  };

  const handleResetToMarket = () => {
    soundService.playClick();
    const marketDecimals = getPriceDecimals(currentPrice);
    const defaultSlPct = 0.02;
    const defaultTpPct = 0.05;
    const newTp = isLong ? currentPrice * (1 + defaultTpPct) : currentPrice * (1 - defaultTpPct);
    const newSl = isLong ? currentPrice * (1 - defaultSlPct) : currentPrice * (1 + defaultSlPct);
    onChangeConfig({
      ...config,
      entryPrice: currentPrice,
      takeProfitPrice: Number(newTp.toFixed(marketDecimals)),
      stopLossPrice: Number(newSl.toFixed(marketDecimals)),
    });
  };

  const handleApply = () => {
    soundService.playClick();
    const side = isLong ? 'Buy' : 'Sell';
    onApplyToTicket(entry, qty, tp, sl, side);
  };

  const handleExecute = () => {
    if (onExecuteBracket) {
      soundService.playOrderPlaced();
      const side = isLong ? 'Buy' : 'Sell';
      onExecuteBracket(entry, qty, tp, sl, side);
    } else {
      handleApply();
    }
  };

  // Badge color for R:R
  const getRRBadgeColor = () => {
    if (rrRatio >= 2.0) return 'bg-emerald-500/20 text-binance-green border-emerald-500/40';
    if (rrRatio >= 1.5) return 'bg-yellow-500/20 text-binance-yellow border-yellow-500/40';
    if (rrRatio >= 1.0) return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
    return 'bg-rose-500/20 text-binance-red border-rose-500/40';
  };

  if (isMinimized) {
    return (
      <div className="absolute top-2 left-2 z-30 bg-binance-card/95 border border-binance-border/90 rounded-lg px-2.5 py-1.5 shadow-xl flex items-center gap-2 text-xs font-mono backdrop-blur-sm select-none">
        <span className="w-2 h-2 rounded-full bg-binance-yellow animate-pulse" />
        <span className="font-bold text-white">R:R Bracket:</span>
        <span className={`px-1.5 py-0.5 rounded font-extrabold border text-[11px] ${getRRBadgeColor()}`}>
          1 : {rrRatio.toFixed(2)}
        </span>
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            setIsMinimized(false);
          }}
          className="p-1 text-binance-muted hover:text-white"
          title="Expand Bracket HUD"
        >
          <i className="fa-solid fa-expand text-[10px]"></i>
        </button>
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onClose();
          }}
          className="p-1 text-binance-muted hover:text-binance-red"
          title="Close Bracket Tool"
        >
          <i className="fa-solid fa-xmark text-[10px]"></i>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-2 left-2 z-30 bg-binance-card/95 border border-binance-border/90 rounded-xl p-3 shadow-2xl flex flex-col gap-2.5 text-xs font-mono backdrop-blur-md max-w-[340px] select-none">
      {/* 1. Header: Side Toggle & R:R Ratio */}
      <div className="flex items-center justify-between border-b border-binance-border/60 pb-2">
        <div className="flex items-center gap-1 bg-binance-bg p-0.5 rounded-lg border border-binance-border/60">
          <button
            type="button"
            onClick={() => handleSideToggle('Long')}
            className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
              isLong ? 'bg-binance-green text-black shadow-sm' : 'text-binance-muted hover:text-white'
            }`}
          >
            LONG
          </button>
          <button
            type="button"
            onClick={() => handleSideToggle('Short')}
            className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
              !isLong ? 'bg-binance-red text-white shadow-sm' : 'text-binance-muted hover:text-white'
            }`}
          >
            SHORT
          </button>
        </div>

        {/* Prominent R:R Ratio Badge */}
        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border font-extrabold text-[11px] ${getRRBadgeColor()}`}>
          <span>R:R</span>
          <span>1 : {rrRatio.toFixed(2)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsMinimized(true);
            }}
            className="p-1 rounded text-binance-muted hover:text-white"
            title="Minimize Bracket HUD"
          >
            <i className="fa-solid fa-minus text-[10px]"></i>
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onClose();
            }}
            className="p-1 rounded text-binance-muted hover:text-binance-red"
            title="Close Bracket Tool"
          >
            <i className="fa-solid fa-xmark text-[11px]"></i>
          </button>
        </div>
      </div>

      {/* 2. Take Profit (TP) Row */}
      <div className="bg-emerald-950/20 border border-emerald-900/40 rounded-lg p-2 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-binance-green font-bold flex items-center gap-1">
            <i className="fa-solid fa-circle-arrow-up text-[10px]"></i> Take Profit (TP)
          </span>
          <span className="text-binance-green font-extrabold">
            +${profitUsd.toFixed(2)} (+{tpDeltaPercent.toFixed(2)}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 text-[11px]">
          <span className="text-white font-bold text-xs">${formatSymbolPrice(tp)}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleNudgeTP(-0.005)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Decrease TP by 0.5%"
            >
              -0.5%
            </button>
            <button
              type="button"
              onClick={() => handleNudgeTP(0.005)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Increase TP by 0.5%"
            >
              +0.5%
            </button>
            <button
              type="button"
              onClick={() => handleNudgeTP(0.01)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Increase TP by 1.0%"
            >
              +1%
            </button>
          </div>
        </div>
      </div>

      {/* 3. Entry Price Row */}
      <div className="bg-binance-bg/90 border border-binance-border/80 rounded-lg p-1.5 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="text-binance-muted font-bold">Entry:</span>
          <span className="text-white font-bold">${formatSymbolPrice(entry)}</span>
        </div>
        <button
          type="button"
          onClick={handleResetToMarket}
          className="text-[10px] text-binance-yellow hover:underline flex items-center gap-1 font-bold"
          title="Reset Entry to Current Market Price"
        >
          <i className="fa-solid fa-crosshairs text-[9px]"></i> Snap to Market
        </button>
      </div>

      {/* 4. Stop Loss (SL) Row */}
      <div className="bg-rose-950/20 border border-rose-900/40 rounded-lg p-2 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-binance-red font-bold flex items-center gap-1">
            <i className="fa-solid fa-circle-arrow-down text-[10px]"></i> Stop Loss (SL)
          </span>
          <span className="text-binance-red font-extrabold">
            -${riskUsd.toFixed(2)} (-{slDeltaPercent.toFixed(2)}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 text-[11px]">
          <span className="text-white font-bold text-xs">${formatSymbolPrice(sl)}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleNudgeSL(-0.005)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Tighten SL by 0.5%"
            >
              -0.5%
            </button>
            <button
              type="button"
              onClick={() => handleNudgeSL(0.005)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Widen SL by 0.5%"
            >
              +0.5%
            </button>
            <button
              type="button"
              onClick={() => handleNudgeSL(0.01)}
              className="px-1.5 py-0.5 rounded bg-binance-card hover:bg-binance-border border border-binance-border/80 text-binance-muted hover:text-white text-[10px]"
              title="Widen SL by 1.0%"
            >
              +1%
            </button>
          </div>
        </div>
      </div>

      {/* 5. R:R Preset Chips & Sizing */}
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-binance-muted font-bold">Presets:</span>
        <div className="flex gap-1">
          {RR_PRESETS.map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => handleRRPreset(ratio)}
              className="px-1.5 py-0.5 rounded bg-binance-bg hover:bg-binance-border border border-binance-border/60 text-binance-text hover:text-white font-bold"
            >
              1:{ratio}
            </button>
          ))}
        </div>
      </div>

      {/* Cash Sizing Chips */}
      <div className="flex items-center justify-between text-[10px] pt-1 border-t border-binance-border/40">
        <span className="text-binance-muted font-bold">Size:</span>
        <div className="flex gap-1">
          {SIZING_CHIPS.map((cash) => (
            <button
              key={cash}
              type="button"
              onClick={() => handleCashSizing(cash)}
              className={`px-1.5 py-0.5 rounded font-bold border ${
                activeChip === cash
                  ? 'bg-binance-yellow text-black border-binance-yellow'
                  : 'bg-binance-bg border-binance-border/60 text-binance-muted hover:text-white'
              }`}
            >
              ${cash >= 1000 ? `${cash / 1000}k` : cash}
            </button>
          ))}
        </div>
      </div>

      {/* 6. Execution / Apply Actions */}
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <button
          type="button"
          onClick={handleApply}
          className="bg-binance-card hover:bg-binance-border border border-binance-border/80 text-white font-bold py-1.5 px-2 rounded-lg text-xs transition flex items-center justify-center gap-1"
          title="Copy Entry, TP, and SL to Order Ticket"
        >
          <i className="fa-solid fa-arrow-right-to-bracket text-[10px] text-binance-yellow"></i>
          <span>Apply to Ticket</span>
        </button>

        <button
          type="button"
          onClick={handleExecute}
          className={`font-extrabold py-1.5 px-2 rounded-lg text-xs transition flex items-center justify-center gap-1 shadow-sm ${
            isLong
              ? 'bg-binance-green hover:bg-emerald-500 text-black'
              : 'bg-binance-red hover:bg-rose-500 text-white'
          }`}
          title="Instant execution with bracket SL/TP"
        >
          <i className="fa-solid fa-bolt text-[10px]"></i>
          <span>1-Click Bracket</span>
        </button>
      </div>
    </div>
  );
};
