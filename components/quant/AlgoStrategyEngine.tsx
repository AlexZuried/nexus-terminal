import React, { useState, useEffect, useMemo } from 'react';
import {
  fetchKlines,
  generateFallbackKlines,
  getPriceDecimals,
  createWebSocket,
  updateCandlesList
} from '@/services/market/binanceService';
import {
  simulateBacktest,
  createActiveBot,
  tickActiveBot,
  calculateGridLevels
} from '@/services/quant/algoStrategyService';
import { soundService } from '@/services/system/soundService';
import {
  AlgoStrategyType,
  BacktestParams,
  BacktestResult,
  ActiveAlgoBot,
  CandleData
} from '@/types';

interface AlgoStrategyEngineProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
}

export const AlgoStrategyEngine: React.FC<AlgoStrategyEngineProps> = ({
  embedded = false,
  onBackToTrade: _onBackToTrade,
  onNavigateSpot: _onNavigateSpot,
}) => {
  const [activeTab, setActiveTab] = useState<'BACKTEST' | 'ACTIVE_BOTS' | 'TEMPLATES'>('BACKTEST');

  const [strategyType, setStrategyType] = useState<AlgoStrategyType>('GRID');
  const [symbol, setSymbol] = useState<string>('BTCUSDT');
  const [timeframe, setTimeframe] = useState<string>('1h');
  const [dateRangeDays, setDateRangeDays] = useState<number>(90);
  const [initialCapital, setInitialCapital] = useState<number>(10000);

  const [gridLower, setGridLower] = useState<number>(55000);
  const [gridUpper, setGridUpper] = useState<number>(75000);
  const [gridCount, setGridCount] = useState<number>(20);
  const [gridMode, setGridMode] = useState<'ARITHMETIC' | 'GEOMETRIC'>('ARITHMETIC');
  const [gridLeverage] = useState<number>(1);

  const [dcaBaseOrder, setDcaBaseOrder] = useState<number>(1000);
  const [dcaSafetyOrder, setDcaSafetyOrder] = useState<number>(1500);
  const [dcaMaxSafetyOrders, setDcaMaxSafetyOrders] = useState<number>(4);
  const [dcaStepPercent, setDcaStepPercent] = useState<number>(2.5);
  const [dcaStepMultiplier] = useState<number>(1.2);
  const [dcaTakeProfit, setDcaTakeProfit] = useState<number>(2.5);
  const [dcaStopLoss] = useState<number>(12);

  const [fastPeriod, setFastPeriod] = useState<number>(12);
  const [slowPeriod, setSlowPeriod] = useState<number>(26);
  const [signalPeriod, setSignalPeriod] = useState<number>(9);

  const [isBacktesting, setIsBacktesting] = useState<boolean>(false);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [currentMarketPrice, setCurrentMarketPrice] = useState<number>(65000);

  const [activeBots, setActiveBots] = useState<ActiveAlgoBot[]>(() => {
    const defaultBot = createActiveBot(
      'BTC Institutional Neutral Grid',
      'GRID',
      'BTCUSDT',
      10000,
      67400,
      {
        lowerPrice: 62000,
        upperPrice: 72000,
        gridCount: 16,
        gridMode: 'ARITHMETIC',
        leverage: 1
      }
    );
    return [defaultBot];
  });

  const [notification, setNotification] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  useEffect(() => {
    let isSubscribed = true;
    let ws: WebSocket | null = null;
    setCandles([]);

    const connectWs = (seedCandle?: CandleData) => {
      if (!isSubscribed) return;
      const stream = `${symbol.toLowerCase()}@kline_${timeframe}`;
      ws = createWebSocket([stream], (data) => {
        if (!isSubscribed) return;
        if (data.e === 'kline') {
          const k = data.k;
          const newCandle: CandleData = {
            time: Math.floor(k.t / 1000),
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v),
          };
          setCandles(prev => updateCandlesList(prev, newCandle));
          const p = newCandle.close;
          setCurrentMarketPrice(p);

          setActiveBots(prevBots =>
            prevBots.map(bot => {
              if (bot.symbol === symbol && bot.status === 'RUNNING') {
                const { updatedBot, fills } = tickActiveBot(bot, p);
                if (fills.length > 0) {
                  soundService.playOrderFilled();
                }
                return updatedBot;
              }
              return bot;
            })
          );
        }
      }, seedCandle);
    };

    fetchKlines(symbol, timeframe)
      .then(data => {
        if (!isSubscribed) return;
        const resolved = Array.isArray(data) && data.length > 0 ? data : generateFallbackKlines(symbol, timeframe, 500);
        setCandles(resolved);
        const lastCandle = resolved[resolved.length - 1];
        const lastClose = lastCandle.close;
        const dec = getPriceDecimals(lastClose);
        setCurrentMarketPrice(lastClose);
        setGridLower(parseFloat((lastClose * 0.88).toFixed(dec)));
        setGridUpper(parseFloat((lastClose * 1.12).toFixed(dec)));
        connectWs(lastCandle);
      })
      .catch(() => {
        if (!isSubscribed) return;
        const fallback = generateFallbackKlines(symbol, timeframe, 500);
        setCandles(fallback);
        const lastCandle = fallback[fallback.length - 1];
        const lastClose = lastCandle.close;
        const dec = getPriceDecimals(lastClose);
        setCurrentMarketPrice(lastClose);
        setGridLower(parseFloat((lastClose * 0.88).toFixed(dec)));
        setGridUpper(parseFloat((lastClose * 1.12).toFixed(dec)));
        connectWs(lastCandle);
      });

    return () => {
      isSubscribed = false;
      if (ws) {
        ws.close();
        ws = null;
      }
    };
  }, [symbol, timeframe]);

  const handleRunBacktest = () => {
    setIsBacktesting(true);
    soundService.playClick();

    setTimeout(() => {
      const activeCandles = candles.length > 0 ? candles : generateFallbackKlines(symbol, timeframe, 500);

      const params: BacktestParams = {
        strategyType,
        symbol,
        timeframe,
        dateRangeDays,
        initialCapital,
        gridConfig: {
          lowerPrice: gridLower,
          upperPrice: gridUpper,
          gridCount,
          gridMode,
          investment: initialCapital,
          leverage: gridLeverage,
        },
        dcaConfig: {
          baseOrderSize: dcaBaseOrder,
          safetyOrderSize: dcaSafetyOrder,
          maxSafetyOrders: dcaMaxSafetyOrders,
          priceDeviationStepPercent: dcaStepPercent,
          safetyOrderStepMultiplier: dcaStepMultiplier,
          takeProfitPercent: dcaTakeProfit,
          stopLossPercent: dcaStopLoss,
        },
        indicatorConfig: {
          fastPeriod,
          slowPeriod,
          signalPeriod,
          stopLossPercent: 5,
          takeProfitPercent: 10,
        }
      };

      const result = simulateBacktest(activeCandles, params);
      setBacktestResult(result);
      setIsBacktesting(false);
      soundService.playOrderFilled();
      showNotification(`Backtest complete: ${result.totalReturnPercent >= 0 ? '+' : ''}${result.totalReturnPercent}% Total Return`);
    }, 350);
  };

  const handleDeployBot = () => {
    soundService.playOrderPlaced();
    const botName = `${symbol} ${strategyType.replace('_', ' ')} Bot`;
    const newBot = createActiveBot(
      botName,
      strategyType,
      symbol,
      initialCapital,
      currentMarketPrice,
      strategyType === 'GRID'
        ? { lowerPrice: gridLower, upperPrice: gridUpper, gridCount, gridMode, leverage: gridLeverage }
        : { baseOrder: dcaBaseOrder, safetyOrder: dcaSafetyOrder, takeProfit: dcaTakeProfit }
    );

    setActiveBots(prev => [newBot, ...prev]);
    setActiveTab('ACTIVE_BOTS');
    showNotification(`Algorithmic Bot "${botName}" deployed to live simulation.`);
  };

  const handleToggleBot = (botId: string) => {
    soundService.playClick();
    setActiveBots(prev => prev.map(b => {
      if (b.id === botId) {
        const nextStatus = b.status === 'RUNNING' ? 'PAUSED' : 'RUNNING';
        return {
          ...b,
          status: nextStatus,
          logs: [
            { timestamp: Date.now(), message: `Bot state changed to ${nextStatus}`, type: 'INFO' },
            ...b.logs
          ]
        };
      }
      return b;
    }));
  };

  const handleTerminateBot = (botId: string) => {
    soundService.playWarning();
    setActiveBots(prev => prev.map(b => {
      if (b.id === botId) {
        return {
          ...b,
          status: 'STOPPED',
          activeOrders: [],
          logs: [
            { timestamp: Date.now(), message: 'EMERGENCY PANIC: All resting orders cancelled & position liquidated', type: 'WARNING' },
            ...b.logs
          ]
        };
      }
      return b;
    }));
    showNotification('Bot terminated: All staged orders cancelled.');
  };

  useMemo(() => {
    if (strategyType !== 'GRID') return [];
    return calculateGridLevels(gridLower, gridUpper, gridCount, gridMode);
  }, [strategyType, gridLower, gridUpper, gridCount, gridMode]);

  const loadTemplate = (templateName: string) => {
    soundService.playClick();
    if (templateName === 'BTC_CONSERVATIVE_GRID') {
      setStrategyType('GRID');
      setSymbol('BTCUSDT');
      setTimeframe('1h');
      setGridCount(18);
      setGridMode('ARITHMETIC');
      setGridLower(parseFloat((currentMarketPrice * 0.88).toFixed(0)));
      setGridUpper(parseFloat((currentMarketPrice * 1.14).toFixed(0)));
      showNotification('Loaded: BTC Conservative Neutral Grid Template');
    } else if (templateName === 'ETH_DCA_ACCUMULATOR') {
      setStrategyType('DCA_MARTINGALE');
      setSymbol('ETHUSDT');
      setTimeframe('15m');
      setDcaBaseOrder(1000);
      setDcaSafetyOrder(1500);
      setDcaMaxSafetyOrders(5);
      setDcaStepPercent(3.0);
      setDcaTakeProfit(3.5);
      showNotification('Loaded: ETH High-Confidence DCA Dip Accumulator');
    } else if (templateName === 'SOL_MOMENTUM_TREND') {
      setStrategyType('MACD_TREND');
      setSymbol('SOLUSDT');
      setTimeframe('1h');
      setFastPeriod(12);
      setSlowPeriod(26);
      setSignalPeriod(9);
      showNotification('Loaded: SOL MACD Trend Rider Template');
    } else if (templateName === 'MEAN_REVERSION_BB') {
      setStrategyType('BOLLINGER_REVERSION');
      setSymbol('BTCUSDT');
      setTimeframe('15m');
      showNotification('Loaded: Bollinger Band Mean Reversion Template');
    }
    setActiveTab('BACKTEST');
  };

  const tabBar = (
    <div className="bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between px-4 py-1.5 shrink-0 gap-2">
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
        {!embedded && (
          <>
            <div className="flex items-center gap-2 shrink-0">
              <i className="fa-solid fa-microchip text-accent text-base"></i>
              <span className="font-display text-sm font-bold tracking-tight text-ink-primary">
                Algo Strategy Lab & Backtester
              </span>
            </div>
            <div className="h-4 w-[1px] bg-line hidden sm:block"></div>
          </>
        )}

        <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('BACKTEST')}
            className={`min-h-[44px] sm:min-h-0 px-3 py-1 rounded-md text-xs font-mono font-bold transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'BACKTEST'
                ? 'bg-accent text-black'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-chart-line text-[11px]"></i>
            <span>Backtest Lab</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE_BOTS')}
            className={`min-h-[44px] sm:min-h-0 px-3 py-1 rounded-md text-xs font-mono font-bold tabular-nums transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'ACTIVE_BOTS'
                ? 'bg-accent text-black'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-robot text-[11px]"></i>
            <span>Active Bots ({activeBots.filter(b => b.status === 'RUNNING').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('TEMPLATES')}
            className={`min-h-[44px] sm:min-h-0 px-3 py-1 rounded-md text-xs font-mono font-bold transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'TEMPLATES'
                ? 'bg-accent text-black'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-folder-open text-[11px]"></i>
            <span>Templates</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
        <span className="text-ink-muted font-bold">
          {symbol}: <strong className="text-ink-primary">${currentMarketPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
        </span>
        <span className="hidden sm:inline text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
          Simulated Execution Feed
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col bg-surface-primary text-ink-primary select-none overflow-hidden relative h-full min-h-0">
      {tabBar}

      {notification && (
        <div className="bg-surface-elevated border-b border-accent/60 text-ink-primary text-xs font-bold px-4 py-1.5 flex items-center justify-between shrink-0 animate-fadeIn">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-circle-check text-accent"></i>
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="text-ink-muted hover:text-ink-primary">✕</button>
        </div>
      )}

      {activeTab === 'BACKTEST' && (
        <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left Strategy Configuration Desk */}
          <div className="w-full lg:w-96 bg-surface-card border-b lg:border-b-0 lg:border-r border-line flex flex-col shrink-0 lg:overflow-y-auto p-4 space-y-4">
            <div>
              <div className="text-xs font-bold text-ink-primary uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>1. Strategy Configuration</span>
                <span className="text-[10px] text-accent font-mono font-bold">QUANT ENGINE</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 mb-3">
                {[
                  { id: 'GRID', label: 'Grid Trading', icon: 'fa-table-cells' },
                  { id: 'DCA_MARTINGALE', label: 'DCA Martingale', icon: 'fa-layer-group' },
                  { id: 'MACD_TREND', label: 'MACD Trend', icon: 'fa-arrow-trend-up' },
                  { id: 'BOLLINGER_REVERSION', label: 'Mean Reversion', icon: 'fa-wave-square' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setStrategyType(item.id as AlgoStrategyType);
                    }}
                    className={`min-h-[44px] sm:min-h-0 p-2 rounded-lg text-left text-xs font-bold transition-colors duration-150 flex items-center gap-2 border ${
                      strategyType === item.id
                        ? 'bg-accent-soft border-accent text-ink-primary'
                        : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    <i className={`fa-solid ${item.icon} text-accent text-xs`}></i>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <label className="text-[10px] font-bold text-ink-muted uppercase block mb-1">Symbol</label>
                  <select
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-mono font-bold rounded-lg p-2 focus:border-accent focus:outline-none cursor-pointer"
                  >
                    {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'DOGEUSDT', 'AVAXUSDT'].map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-ink-muted uppercase block mb-1">Timeframe</label>
                  <select
                    value={timeframe}
                    onChange={(e) => setTimeframe(e.target.value)}
                    className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-mono font-bold rounded-lg p-2 focus:border-accent focus:outline-none cursor-pointer"
                  >
                    {['5m', '15m', '1h', '4h', '1d'].map(tf => (
                      <option key={tf} value={tf}>{tf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3 font-mono tabular-nums">
                <div>
                  <label className="text-[10px] font-bold font-sans text-ink-muted uppercase block mb-1">Initial Capital ($)</label>
                  <input
                    type="number"
                    value={initialCapital}
                    onChange={(e) => setInitialCapital(Math.max(100, parseFloat(e.target.value) || 1000))}
                    className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded-lg p-2 focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold font-sans text-ink-muted uppercase block mb-1">History Range</label>
                  <select
                    value={dateRangeDays}
                    onChange={(e) => setDateRangeDays(parseInt(e.target.value, 10))}
                    className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded-lg p-2 focus:border-accent focus:outline-none cursor-pointer"
                  >
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                    <option value={180}>180 Days</option>
                    <option value={365}>1 Year</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <div className="text-xs font-bold text-ink-primary uppercase tracking-wider mb-2">
                2. Parameters Tuning
              </div>

              {strategyType === 'GRID' && (
                <div className="space-y-2.5 font-mono tabular-nums">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Lower Bound ($)</label>
                      <input
                        type="number"
                        value={gridLower}
                        onChange={(e) => setGridLower(parseFloat(e.target.value) || 0)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Upper Bound ($)</label>
                      <input
                        type="number"
                        value={gridUpper}
                        onChange={(e) => setGridUpper(parseFloat(e.target.value) || 0)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Grid Levels</label>
                      <input
                        type="number"
                        min="2"
                        max="80"
                        value={gridCount}
                        onChange={(e) => setGridCount(Math.min(80, Math.max(2, parseInt(e.target.value, 10) || 10)))}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Spacing Mode</label>
                      <select
                        value={gridMode}
                        onChange={(e) => setGridMode(e.target.value as 'ARITHMETIC' | 'GEOMETRIC')}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none cursor-pointer"
                      >
                        <option value="ARITHMETIC">Arithmetic ($)</option>
                        <option value="GEOMETRIC">Geometric (%)</option>
                      </select>
                    </div>
                  </div>

                  <div className="bg-surface-primary p-2.5 rounded-lg border border-line text-[11px] space-y-1">
                    <div className="flex justify-between text-ink-muted text-[10px]">
                      <span>Grid Width:</span>
                      <span className="text-ink-primary font-bold">
                        ${(gridUpper - gridLower).toLocaleString()} ({(((gridUpper - gridLower) / Math.max(1, gridLower)) * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted text-[10px]">
                      <span>Est. Profit / Grid:</span>
                      <span className="text-emerald-400 font-bold">
                        ~{(((gridUpper - gridLower) / Math.max(1, gridCount - 1)) / Math.max(1, currentMarketPrice) * 100).toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {strategyType === 'DCA_MARTINGALE' && (
                <div className="space-y-2.5 font-mono tabular-nums">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Base Order ($)</label>
                      <input
                        type="number"
                        value={dcaBaseOrder}
                        onChange={(e) => setDcaBaseOrder(parseFloat(e.target.value) || 100)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Safety Order ($)</label>
                      <input
                        type="number"
                        value={dcaSafetyOrder}
                        onChange={(e) => setDcaSafetyOrder(parseFloat(e.target.value) || 100)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Drop Step %</label>
                      <input
                        type="number"
                        step="0.5"
                        value={dcaStepPercent}
                        onChange={(e) => setDcaStepPercent(parseFloat(e.target.value) || 1)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Take Profit %</label>
                      <input
                        type="number"
                        step="0.5"
                        value={dcaTakeProfit}
                        onChange={(e) => setDcaTakeProfit(parseFloat(e.target.value) || 1)}
                        className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {strategyType === 'MACD_TREND' && (
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div>
                    <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Fast EMA</label>
                    <input
                      type="number"
                      value={fastPeriod}
                      onChange={(e) => setFastPeriod(parseInt(e.target.value, 10) || 12)}
                      className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Slow EMA</label>
                    <input
                      type="number"
                      value={slowPeriod}
                      onChange={(e) => setSlowPeriod(parseInt(e.target.value, 10) || 26)}
                      className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold font-sans text-ink-muted block mb-1">Signal EMA</label>
                    <input
                      type="number"
                      value={signalPeriod}
                      onChange={(e) => setSignalPeriod(parseInt(e.target.value, 10) || 9)}
                      className="w-full bg-surface-primary border border-line text-ink-primary text-xs font-bold rounded p-1.5 focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {strategyType === 'BOLLINGER_REVERSION' && (
                <div className="bg-surface-primary p-2.5 rounded-lg border border-line text-xs text-ink-muted space-y-1">
                  <div className="font-bold text-ink-primary text-[11px]">Mean Reversion Rule:</div>
                  <p className="text-[10px]">
                    Triggers BUY below lower 2.0σ Bollinger Band with RSI &lt; 32; exits at 20-period SMA or RSI &gt; 68.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleRunBacktest}
                disabled={isBacktesting}
                className="min-h-[44px] sm:min-h-0 w-full py-2.5 rounded-xl bg-accent hover:opacity-90 text-black font-bold font-mono text-xs transition-opacity duration-150 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <i className="fa-solid fa-bolt text-sm"></i>
                <span>{isBacktesting ? 'COMPUTING HISTORICAL SIMULATION...' : 'RUN INSTITUTIONAL BACKTEST'}</span>
              </button>

              <button
                type="button"
                onClick={handleDeployBot}
                className="min-h-[44px] sm:min-h-0 w-full py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-400 font-bold font-mono text-xs transition-colors duration-150 flex items-center justify-center gap-2"
              >
                <i className="fa-solid fa-play text-xs"></i>
                <span>DEPLOY TO LIVE SIMULATION</span>
              </button>
            </div>
          </div>

          {/* Right Backtest Results & Analytics Canvas */}
          <div className="flex-1 flex flex-col bg-surface-primary lg:overflow-y-auto p-4 md:p-6 space-y-5">
            {backtestResult ? (
              <>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2 font-mono tabular-nums">
                    <span className="text-xs font-bold text-ink-muted uppercase">
                      Backtest Telemetry ({backtestResult.trades.length} bars simulated)
                    </span>
                    <span className="text-xs font-bold text-ink-primary">
                      Alpha:{' '}
                      <span className={backtestResult.alphaPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {backtestResult.alphaPercent >= 0 ? '+' : ''}{backtestResult.alphaPercent}% vs Buy & Hold
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono tabular-nums">
                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Total Return</div>
                      <div className={`text-lg font-bold ${backtestResult.totalReturnPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {backtestResult.totalReturnPercent >= 0 ? '+' : ''}{backtestResult.totalReturnPercent}%
                      </div>
                      <div className="text-[10px] text-ink-muted mt-0.5">End: ${backtestResult.finalEquity.toLocaleString()}</div>
                    </div>

                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Buy & Hold</div>
                      <div className={`text-lg font-bold ${backtestResult.benchmarkReturnPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {backtestResult.benchmarkReturnPercent >= 0 ? '+' : ''}{backtestResult.benchmarkReturnPercent}%
                      </div>
                      <div className="text-[10px] text-ink-muted mt-0.5">Passive Baseline</div>
                    </div>

                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Win Rate %</div>
                      <div className="text-lg font-bold text-accent">{backtestResult.winRatePercent}%</div>
                      <div className="text-[10px] text-ink-muted mt-0.5">{backtestResult.winningTrades}W / {backtestResult.losingTrades}L</div>
                    </div>

                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Profit Factor</div>
                      <div className="text-lg font-bold text-sky-400">
                        {backtestResult.profitFactor >= 99 ? '99.9+' : backtestResult.profitFactor.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-ink-muted mt-0.5">Gross P / L</div>
                    </div>

                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Max Drawdown</div>
                      <div className="text-lg font-bold text-rose-400">-{backtestResult.maxDrawdownPercent}%</div>
                      <div className="text-[10px] text-ink-muted mt-0.5">Peak to Trough</div>
                    </div>

                    <div className="bg-surface-card border border-line p-3 rounded-xl">
                      <div className="text-[10px] font-bold text-ink-muted uppercase mb-1 font-sans">Sharpe / Sortino</div>
                      <div className="text-lg font-bold text-ink-primary">
                        {backtestResult.sharpeRatio} <span className="text-xs text-ink-muted">/ {backtestResult.sortinoRatio}</span>
                      </div>
                      <div className="text-[10px] text-ink-muted mt-0.5">Risk-Adjusted</div>
                    </div>
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-ink-primary font-mono uppercase">Cumulative Equity Curve</span>
                      <div className="flex items-center gap-3 text-[10px] font-mono">
                        <span className="flex items-center gap-1 text-emerald-400">
                          <span className="w-2.5 h-0.5 bg-emerald-400"></span>
                          Strategy Capital ($)
                        </span>
                        <span className="flex items-center gap-1 text-sky-400">
                          <span className="w-2.5 h-0.5 bg-sky-400"></span>
                          Buy & Hold ($)
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-ink-muted">
                      Start: ${backtestResult.initialCapital.toLocaleString()} ➔ End: ${backtestResult.finalEquity.toLocaleString()}
                    </span>
                  </div>

                  <div className="w-full h-56 relative bg-surface-primary rounded-lg p-2 border border-line-subtle">
                    <EquityCurveSvg data={backtestResult.equityCurve} />
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-ink-primary font-mono uppercase">
                      Simulated Order Blotter ({backtestResult.trades.length} Actions)
                    </span>
                    <span className="text-[10px] font-mono text-ink-muted">0.04% Maker Fee Deducted</span>
                  </div>

                  <div className="overflow-x-auto max-h-64 border border-line rounded-lg">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-surface-elevated text-[10px] text-ink-muted uppercase sticky top-0 border-b border-line-subtle">
                        <tr>
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Time</th>
                          <th className="py-2 px-3">Side</th>
                          <th className="py-2 px-3">Fill Price</th>
                          <th className="py-2 px-3">Amount</th>
                          <th className="py-2 px-3">Notional</th>
                          <th className="py-2 px-3">PnL ($)</th>
                          <th className="py-2 px-3">Trigger Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle">
                        {backtestResult.trades.slice(0, 50).map((t, idx) => (
                          <tr key={t.id || idx} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                            <td className="py-1.5 px-3 text-ink-muted">{idx + 1}</td>
                            <td className="py-1.5 px-3 text-ink-muted">
                              {new Date(t.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="py-1.5 px-3">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                t.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                              }`}>
                                {t.side}
                              </span>
                            </td>
                            <td className="py-1.5 px-3 font-bold text-ink-primary">${t.price.toLocaleString()}</td>
                            <td className="py-1.5 px-3 text-ink-muted">{t.amount}</td>
                            <td className="py-1.5 px-3 text-ink-muted">${t.notional.toLocaleString()}</td>
                            <td className="py-1.5 px-3 font-bold">
                              {t.pnl !== undefined ? (
                                <span className={t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                  {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)} ({t.pnlPercent?.toFixed(1)}%)
                                </span>
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </td>
                            <td className="py-1.5 px-3 text-[11px] text-ink-muted">{t.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-surface-card border border-dashed border-line rounded-xl">
                <i className="fa-solid fa-flask-vial text-accent text-4xl mb-3 opacity-60"></i>
                <div className="text-base font-bold text-ink-primary mb-1">Strategy Lab Ready</div>
                <p className="text-xs text-ink-muted max-w-md mb-4">
                  Select an algorithmic model from the configuration deck and run a bar-by-bar simulation to inspect Sharpe ratio and equity curves.
                </p>
                <button
                  type="button"
                  onClick={handleRunBacktest}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 bg-accent text-black font-bold font-mono text-xs rounded-xl hover:opacity-90 transition-opacity duration-150"
                >
                  Run Initial Backtest on {symbol}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'ACTIVE_BOTS' && (
        <div className="flex-1 flex flex-col p-4 md:p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold font-mono text-ink-primary">ACTIVE ALGORITHMIC TRADING BOTS</h2>
              <p className="text-xs text-ink-muted">Real-time simulated automated execution and order staging engine</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('BACKTEST')}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-accent text-black font-bold font-mono text-xs rounded-xl hover:opacity-90 transition-opacity duration-150 flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus text-xs"></i>
              <span>Deploy New Bot</span>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {activeBots.map(bot => (
              <div key={bot.id} className="bg-surface-card border border-line rounded-xl p-4 flex flex-col space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${bot.status === 'RUNNING' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                    <span className="text-sm font-bold text-ink-primary font-mono">{bot.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-primary border border-line text-accent">
                      {bot.strategyType}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleBot(bot.id)}
                      className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded text-xs font-mono font-bold transition-colors duration-150 ${
                        bot.status === 'RUNNING'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                      }`}
                    >
                      {bot.status === 'RUNNING' ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTerminateBot(bot.id)}
                      className="min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded text-xs font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30 transition-colors duration-150"
                      title="Emergency Panic Close & Cancel All"
                    >
                      Panic Close
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-surface-primary p-3 rounded-lg border border-line text-center font-mono tabular-nums">
                  <div>
                    <div className="text-[9px] text-ink-muted uppercase font-bold">Allocated</div>
                    <div className="text-xs font-bold text-ink-primary">${bot.allocatedCapital.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-ink-muted uppercase font-bold">Realized Profit</div>
                    <div className="text-xs font-bold text-emerald-400">+${bot.gridProfit.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-ink-muted uppercase font-bold">Unrealized PnL</div>
                    <div className={`text-xs font-bold ${bot.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {bot.unrealizedPnl >= 0 ? '+' : ''}${bot.unrealizedPnl.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] text-ink-muted uppercase font-bold">Total Fills</div>
                    <div className="text-xs font-bold text-accent">{bot.totalFills} Orders</div>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold text-ink-muted uppercase mb-1.5 flex justify-between font-mono tabular-nums">
                    <span>Staged Limit Orders ({bot.activeOrders.length})</span>
                    <span>Ref: ${currentMarketPrice.toLocaleString()}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto p-1 bg-surface-primary rounded border border-line font-mono tabular-nums">
                    {bot.activeOrders.slice(0, 10).map((ord) => (
                      <div key={ord.id} className="flex justify-between items-center text-[10px] px-2 py-1 rounded bg-surface-card border border-line-subtle">
                        <span className={ord.side === 'BUY' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {ord.side} {ord.amount}
                        </span>
                        <span className="text-ink-primary">${ord.price.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold text-ink-muted uppercase mb-1">Live Execution Audit</div>
                  <div className="max-h-20 overflow-y-auto bg-surface-primary p-2 rounded border border-line font-mono tabular-nums text-[10px] space-y-1">
                    {bot.logs.map((lg, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-ink-muted">
                          {new Date(lg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <span className={
                          lg.type === 'FILL' ? 'text-emerald-400 font-bold' :
                          lg.type === 'WARNING' ? 'text-rose-400 font-bold' : 'text-ink-primary'
                        }>
                          {lg.message}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'TEMPLATES' && (
        <div className="flex-1 flex flex-col p-4 md:p-6 overflow-y-auto space-y-4">
          <div>
            <h2 className="text-base font-bold font-mono text-ink-primary">QUANT STRATEGY TEMPLATES</h2>
            <p className="text-xs text-ink-muted">Pre-optimized algorithms engineered for crypto market regimes</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                key: 'BTC_CONSERVATIVE_GRID',
                category: 'GRID ALGORITHM',
                catColor: 'text-accent',
                tag: 'High Sharpe',
                tagCls: 'bg-emerald-500/20 text-emerald-400',
                title: 'BTC Conservative Neutral Grid',
                desc: 'Engineered for range-bound volatility. Places 18 arithmetic orders to capture micro-oscillations.',
                rows: [['Instrument', 'BTCUSDT'], ['Grids', '18 Levels'], ['Timeframe', '1h / 4h']]
              },
              {
                key: 'ETH_DCA_ACCUMULATOR',
                category: 'DCA MARTINGALE',
                catColor: 'text-sky-400',
                tag: 'Dip Buyer',
                tagCls: 'bg-sky-500/20 text-sky-400',
                title: 'ETH Dip Accumulator',
                desc: 'Averages down during sudden pullbacks with 5 stepped safety orders and exits into profit at +3.5%.',
                rows: [['Instrument', 'ETHUSDT'], ['Step', '3.0% Drop'], ['Take Profit', '+3.5%']]
              },
              {
                key: 'SOL_MOMENTUM_TREND',
                category: 'TREND MOMENTUM',
                catColor: 'text-emerald-400',
                tag: 'High Beta',
                tagCls: 'bg-amber-500/20 text-amber-400',
                title: 'SOL MACD Trend Rider',
                desc: 'Rides strong directional impulse legs on high-beta L1s using 12/26/9 EMA convergence divergences.',
                rows: [['Instrument', 'SOLUSDT'], ['Signals', '12/26 EMA Cross'], ['Regime', 'Trending']]
              },
              {
                key: 'MEAN_REVERSION_BB',
                category: 'STATISTICAL ARB',
                catColor: 'text-purple-400',
                tag: 'Mean Reversion',
                tagCls: 'bg-purple-500/20 text-purple-400',
                title: 'Bollinger Mean Reversion',
                desc: 'Fades 2.0σ statistical extremes when paired with 14-period RSI overextension below 32 or above 68.',
                rows: [['Bands', '20 SMA, 2.0σ'], ['Filter', 'RSI < 32 / > 68'], ['Target', '20 SMA Middle']]
              }
            ].map(tpl => (
              <div key={tpl.key} className="bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between hover:border-accent/50 transition-colors duration-150">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-mono font-bold ${tpl.catColor}`}>{tpl.category}</span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${tpl.tagCls}`}>{tpl.tag}</span>
                  </div>
                  <h3 className="text-sm font-bold text-ink-primary mb-1">{tpl.title}</h3>
                  <p className="text-xs text-ink-muted mb-3">{tpl.desc}</p>
                  <div className="space-y-1 text-[11px] font-mono tabular-nums text-ink-muted border-t border-line-subtle pt-2 mb-4">
                    {tpl.rows.map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <span>{k}:</span>
                        <span className="text-ink-primary">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => loadTemplate(tpl.key)}
                  className="min-h-[44px] sm:min-h-0 w-full py-2 bg-accent text-black font-bold font-mono text-xs rounded-lg hover:opacity-90 transition-opacity duration-150"
                >
                  Load & Backtest
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface EquityCurveSvgProps {
  data: Array<{ time: number; equity: number; benchmarkEquity: number; drawdownPercent: number }>;
}

const EquityCurveSvg: React.FC<EquityCurveSvgProps> = ({ data }) => {
  if (!data || data.length < 2) {
    return (
      <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted font-mono">
        No equity curve series available
      </div>
    );
  }

  const minEquity = Math.min(...data.map(d => Math.min(d.equity, d.benchmarkEquity)));
  const maxEquity = Math.max(...data.map(d => Math.max(d.equity, d.benchmarkEquity)));
  const range = maxEquity - minEquity || 1;

  const width = 1000;
  const height = 200;
  const paddingY = 15;

  const pointsStrat: string[] = [];
  const pointsBench: string[] = [];

  data.forEach((d, i) => {
    const x = (i / (data.length - 1)) * width;
    const yStrat = height - paddingY - ((d.equity - minEquity) / range) * (height - 2 * paddingY);
    const yBench = height - paddingY - ((d.benchmarkEquity - minEquity) / range) * (height - 2 * paddingY);

    pointsStrat.push(`${x.toFixed(1)},${yStrat.toFixed(1)}`);
    pointsBench.push(`${x.toFixed(1)},${yBench.toFixed(1)}`);
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
      <defs>
        <linearGradient id="stratGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      <line x1="0" y1={height * 0.25} x2={width} y2={height * 0.25} stroke="#2b313a" strokeDasharray="3 3" />
      <line x1="0" y1={height * 0.5} x2={width} y2={height * 0.5} stroke="#2b313a" strokeDasharray="3 3" />
      <line x1="0" y1={height * 0.75} x2={width} y2={height * 0.75} stroke="#2b313a" strokeDasharray="3 3" />

      <polyline fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 4" points={pointsBench.join(' ')} />
      <polygon fill="url(#stratGradient)" points={`0,${height} ${pointsStrat.join(' ')} ${width},${height}`} />
      <polyline fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={pointsStrat.join(' ')} />
    </svg>
  );
};
