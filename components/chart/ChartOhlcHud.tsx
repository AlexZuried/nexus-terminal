import React, { useEffect, useState } from 'react';
import { CandleData } from '@/types';
import { formatSymbolPrice, getIntervalMs } from '@/services/market/binanceService';

export type ChartTypeMode = 'CANDLES' | 'LINE' | 'AREA';

interface ChartOhlcHudProps {
  symbol: string;
  interval?: string;
  hoverCandle: CandleData | null;
  lastCandle: CandleData | null;
  chartType: ChartTypeMode;
  onChangeChartType: (type: ChartTypeMode) => void;
}

export const ChartOhlcHud: React.FC<ChartOhlcHudProps> = ({
  symbol,
  interval = '15m',
  hoverCandle,
  lastCandle,
  chartType,
  onChangeChartType,
}) => {
  const [countdown, setCountdown] = useState<string>('00:00');

  const intervalSeconds = Math.max(1, Math.floor(getIntervalMs(interval) / 1000));

  useEffect(() => {
    const updateCountdown = () => {
      const now = Math.floor(Date.now() / 1000);
      const secondsRemaining = intervalSeconds - (now % intervalSeconds);
      const h = Math.floor(secondsRemaining / 3600);
      const m = Math.floor((secondsRemaining % 3600) / 60);
      const s = secondsRemaining % 60;
      if (h > 0) {
        setCountdown(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
      } else {
        setCountdown(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
      }
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    return () => clearInterval(intervalId);
  }, [intervalSeconds]);

  const activeCandle = hoverCandle || lastCandle;
  if (!activeCandle) return null;

  const change = activeCandle.close - activeCandle.open;
  const changePct = activeCandle.open > 0 ? (change / activeCandle.open) * 100 : 0;
  const isPositive = change >= 0;

  return (
    <div className="absolute top-2 left-12 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 bg-surface-card/90 backdrop-blur-sm border border-line px-3 py-1 rounded-xl shadow-lg text-[11px] font-mono tabular-nums select-none pointer-events-auto">
      {/* Symbol & Interval */}
      <div className="flex items-center gap-1.5 font-semibold font-sans">
        <span className="text-ink-primary">{symbol}</span>
        <span className="text-accent bg-accent-soft px-1.5 py-0.5 rounded text-[10px] font-mono">
          {interval}
        </span>
      </div>

      <div className="h-3 w-px bg-line hidden sm:block" />

      {/* OHLC Readings */}
      <div className="flex items-center gap-2">
        <div>
          <span className="text-ink-muted">O </span>
          <span className="text-ink-primary font-semibold">${formatSymbolPrice(activeCandle.open)}</span>
        </div>
        <div>
          <span className="text-ink-muted">H </span>
          <span className="text-ink-primary font-semibold">${formatSymbolPrice(activeCandle.high)}</span>
        </div>
        <div>
          <span className="text-ink-muted">L </span>
          <span className="text-ink-primary font-semibold">${formatSymbolPrice(activeCandle.low)}</span>
        </div>
        <div>
          <span className="text-ink-muted">C </span>
          <span className={`font-semibold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            ${formatSymbolPrice(activeCandle.close)}
          </span>
        </div>
        <div className={`font-semibold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
          {isPositive ? '+' : ''}{changePct.toFixed(2)}%
        </div>
      </div>

      <div className="h-3 w-px bg-line hidden md:block" />

      {/* Bar Countdown Timer */}
      <div
        className="flex items-center gap-1 text-[10px] text-accent bg-surface-primary px-2 py-0.5 rounded-lg border border-line-subtle"
        title="Time remaining until current candle closes"
      >
        <i className="fa-regular fa-clock text-[9px]" aria-hidden="true"></i>
        <span className="font-semibold">{countdown}</span>
      </div>

      {/* Chart Style Switcher */}
      <div className="hidden lg:flex items-center gap-1 ml-1 pl-2 border-l border-line-subtle">
        {(['CANDLES', 'LINE', 'AREA'] as ChartTypeMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeChartType(mode)}
            className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold transition-[color,background-color] duration-150 ${
              chartType === mode
                ? 'bg-accent text-black'
                : 'text-ink-muted hover:text-ink-primary hover:bg-surface-subtle'
            }`}
          >
            {mode === 'CANDLES' ? 'Candles' : mode === 'LINE' ? 'Line' : 'Area'}
          </button>
        ))}
      </div>
    </div>
  );
};
