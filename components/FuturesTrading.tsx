import React, { useEffect, useState, useRef, useMemo } from 'react';
import { 
  createFuturesWebSocket, 
  fetchFuturesKlines, 
  fetchFuturesTicker,
  fetchFuturesOrderBook,
  formatSymbolPrice,
  getPriceDecimals,
  generateFallbackKlines,
  updateCandlesList
} from '../services/binanceService';
import { ChartComponent } from './ChartComponent';
import { 
  CandleData, 
  OrderBookItem, 
  Trade, 
  IndicatorState, 
  TickerData,
  FuturesContractInfo,
  FuturesPositionItem,
  RiskRewardBracketConfig,
  WorkspacePreset,
  ViewState
} from '../types';
import { FuturesCalculator } from './FuturesCalculator';
import { TradingHeaderStatsBar } from './TradingHeaderStatsBar';
import { InstantLoader } from './InstantLoader';
import { DepthOfMarketLadder } from './DepthOfMarketLadder';
import { MarketImbalanceBar } from './MarketImbalanceBar';
import { soundService } from '../services/soundService';

interface FuturesTradingProps {
  symbol: string;
  onBack: () => void;
  onSymbolChange: (s: string) => void;
  onSwitchMarketMode?: (mode: 'SPOT' | 'FUTURES') => void;
  onNavigateToView?: (view: ViewState, symbol?: string) => void;
}

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'];
const LEVERAGE_PRESETS = [5, 10, 20, 50, 75, 100, 125];

export const FuturesTrading: React.FC<FuturesTradingProps> = ({ 
  symbol, 
  onBack, 
  onSymbolChange,
  onSwitchMarketMode,
  onNavigateToView,
}) => {
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [price, setPrice] = useState<number>(0);
  const priceRef = useRef(price);
  priceRef.current = price;
  const [markPrice, setMarkPrice] = useState<number>(0);
  const [indexPrice, setIndexPrice] = useState<number>(0);
  const [fundingRate] = useState<number>(0.0001); // 0.0100%
  const [fundingCountdown, setFundingCountdown] = useState<string>('04:22:18');
  const [openInterest] = useState<string>('$1.84B');
  
  const [trades, setTrades] = useState<Trade[]>([]);
  const [interval, setCurrentInterval] = useState<string>('1m');

  // Workspace & Ergonomics
  const [workspacePreset, setWorkspacePreset] = useState<WorkspacePreset>('CLASSIC');
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [isBlotterCollapsed, setIsBlotterCollapsed] = useState<boolean>(false);
  const [rightPanelMode, setRightPanelMode] = useState<'BOOK' | 'DOM_LADDER'>('BOOK');
  const [mobileTab, setMobileTab] = useState<'WORKSPACE' | 'CHART' | 'BOOK' | 'TRADE' | 'POSITIONS'>('WORKSPACE');

  // Interactive Chart Parity State (Orders, VPVR, Bracket Tool)
  const [showOnChartOrders, setShowOnChartOrders] = useState<boolean>(true);
  const [showBracketTool, setShowBracketTool] = useState<boolean>(false);
  const [showVolumeProfile, setShowVolumeProfile] = useState<boolean>(true);
  const [bracketConfig, setBracketConfig] = useState<RiskRewardBracketConfig>({
    enabled: true,
    side: 'Long',
    entryPrice: 0,
    takeProfitPrice: 0,
    stopLossPrice: 0,
    quantity: 0.05,
    notionalUsd: 1000,
  });

  const [marketList, setMarketList] = useState<TickerData[]>([]);

  const currentTicker = useMemo(() => marketList.find(m => m.symbol === symbol), [marketList, symbol]);
  const basisBps = useMemo(() => {
    if (!markPrice || !indexPrice || indexPrice === 0) return 0.85;
    return ((markPrice - indexPrice) / indexPrice) * 10000;
  }, [markPrice, indexPrice]);

  // Indicators State
  const [indicators, setIndicators] = useState<IndicatorState>({
    vol: true,
    ma: false,
    ema: false,
    bb: false,
    rsi: false,
    macd: false,
  });
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);
  const [isCalcOpen, setIsCalcOpen] = useState(false);

  // Order Book
  const [orderBookView, setOrderBookView] = useState<'ALL' | 'BUYS' | 'SELLS'>('ALL');
  const [asks, setAsks] = useState<OrderBookItem[]>([]);
  const [bids, setBids] = useState<OrderBookItem[]>([]);

  // Execution State
  const [marginMode, setMarginMode] = useState<'CROSS' | 'ISOLATED'>('CROSS');
  const [leverage, setLeverage] = useState<number>(20);
  const [isLeverageModalOpen, setIsLeverageModalOpen] = useState(false);
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET' | 'STOP_MARKET'>('LIMIT');
  const [inputPrice, setInputPrice] = useState<string>('');
  const [inputAmount, setInputAmount] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [stopLoss, setStopLoss] = useState<string>('');
  const [reduceOnly, setReduceOnly] = useState<boolean>(false);

  // Account Balances
  const [marginBalance, setMarginBalance] = useState<number>(10000.0);
  const [availableBalance, setAvailableBalance] = useState<number>(6720.5);

  // Active Positions & Orders (live user executions, no stale hardcoded prices)
  const [positions, setPositions] = useState<FuturesPositionItem[]>([]);
  const [openOrders, setOpenOrders] = useState<any[]>([]);

  const [activeTab, setActiveTab] = useState<'POSITIONS' | 'OPEN' | 'HISTORY' | 'ASSETS'>('POSITIONS');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  // Countdown clock simulation for Funding Rate (8h reset cycle)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const nextFundingHours = Math.ceil(now.getUTCHours() / 8) * 8;
      const targetTime = new Date(now);
      targetTime.setUTCHours(nextFundingHours, 0, 0, 0);
      const diffMs = Math.max(0, targetTime.getTime() - now.getTime());

      const h = String(Math.floor(diffMs / 3600000)).padStart(2, '0');
      const m = String(Math.floor((diffMs % 3600000) / 60000)).padStart(2, '0');
      const s = String(Math.floor((diffMs % 60000) / 1000)).padStart(2, '0');
      setFundingCountdown(`${h}:${m}:${s}`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch market list
  useEffect(() => {
    fetchFuturesTicker().then((data) => setMarketList(data));
  }, []);

  // Generate synthetic orderbook around mark price
  const generateOrderBook = (basePrice: number) => {
    const _asks = [];
    const _bids = [];
    for (let i = 1; i <= 20; i++) {
      _asks.push({ price: basePrice * (1 + i * 0.0004), amount: Math.random() * 18 + 2, total: 0 });
      _bids.push({ price: basePrice * (1 - i * 0.0004), amount: Math.random() * 18 + 2, total: 0 });
    }
    return { a: _asks.reverse(), b: _bids };
  };

  useEffect(() => {
    let isBookActive = true;
    setAsks([]);
    setBids([]);

    const fetchDepth = async () => {
      const book = await fetchFuturesOrderBook(symbol, 20);
      if (!isBookActive) return;
      if (book && (book.asks.length > 0 || book.bids.length > 0)) {
        setAsks(book.asks);
        setBids(book.bids);
      } else {
        const cur = priceRef.current;
        if (cur > 0) {
          setAsks(prev => {
            if (prev.length > 0) return prev;
            const { a, b } = generateOrderBook(cur);
            setBids(b);
            return a;
          });
        }
      }
    };

    fetchDepth();
    const intervalId = window.setInterval(fetchDepth, 2500);
    return () => {
      isBookActive = false;
      window.clearInterval(intervalId);
    };
  }, [symbol]);

  // Clear input price & bracket config when switching symbol
  useEffect(() => {
    setInputPrice('');
    setBracketConfig((prev) => ({
      ...prev,
      entryPrice: 0,
      takeProfitPrice: 0,
      stopLossPrice: 0,
    }));
  }, [symbol]);

  // Sync initial bracket prices when live mark price arrives
  useEffect(() => {
    if (price > 0 && bracketConfig.entryPrice === 0) {
      const decimals = getPriceDecimals(price);
      const isLong = bracketConfig.side === 'Long';
      setBracketConfig((prev) => ({
        ...prev,
        entryPrice: price,
        takeProfitPrice: Number((isLong ? price * 1.05 : price * 0.95).toFixed(decimals)),
        stopLossPrice: Number((isLong ? price * 0.98 : price * 1.02).toFixed(decimals)),
        quantity: Number((prev.notionalUsd / price).toFixed(4)),
      }));
    }
  }, [price, bracketConfig.entryPrice]);

  // Load Klines and WebSocket sequentially so live ticks never mix with stale symbol candles
  useEffect(() => {
    setTrades([]);
    setCandles([]);
    setPrice(0);
    let isSubscribed = true;

    const connectFuturesStream = (seedCandle?: CandleData) => {
      if (!isSubscribed) return;
      const streams = [
        `${symbol.toLowerCase()}@kline_${interval}`,
        `${symbol.toLowerCase()}@aggTrade`,
      ];

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      wsRef.current = createFuturesWebSocket(streams, (data) => {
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
          setPrice(newCandle.close);
          setMarkPrice(newCandle.close * (1 + 0.00008));
          setIndexPrice(newCandle.close * (1 - 0.00008));
          setCandles((prev) => updateCandlesList(prev, newCandle));
        } else if (data.e === 'aggTrade') {
          const newTrade: Trade = {
            id: data.a,
            price: parseFloat(data.p),
            amount: parseFloat(data.q),
            time: data.T,
            isBuyerMaker: data.m,
          };
          setTrades((prev) => [newTrade, ...prev.slice(0, 49)]);
        }
      }, seedCandle);
    };

    fetchFuturesKlines(symbol, interval)
      .then((data) => {
        if (!isSubscribed) return;
        const resolved = Array.isArray(data) && data.length > 0 ? data : generateFallbackKlines(symbol, interval, 300);
        setCandles(resolved);
        const lastCandle = resolved[resolved.length - 1];
        setPrice(lastCandle.close);
        setMarkPrice(lastCandle.close * (1 + 0.0001));
        setIndexPrice(lastCandle.close * (1 - 0.0001));
        setInputPrice(formatSymbolPrice(lastCandle.close));
        connectFuturesStream(lastCandle);
      })
      .catch(() => {
        if (!isSubscribed) return;
        const fallback = generateFallbackKlines(symbol, interval, 300);
        setCandles(fallback);
        const lastCandle = fallback[fallback.length - 1];
        setPrice(lastCandle.close);
        setMarkPrice(lastCandle.close * (1 + 0.0001));
        setIndexPrice(lastCandle.close * (1 - 0.0001));
        setInputPrice(formatSymbolPrice(lastCandle.close));
        connectFuturesStream(lastCandle);
      });

    return () => {
      isSubscribed = false;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [symbol, interval]);

  // Dynamic Liquidation Price & Margin Calculations
  const calculatedLiqPrice = useMemo(() => {
    const entry = parseFloat(inputPrice) || price;
    if (entry <= 0 || leverage <= 0) return 0;
    const mmr = 0.005; // 0.5% maintenance margin rate
    if (orderSide === 'BUY') {
      // Long liquidation
      return entry * (1 - 1 / leverage + mmr);
    } else {
      // Short liquidation
      return entry * (1 + 1 / leverage - mmr);
    }
  }, [inputPrice, price, leverage, orderSide]);

  const requiredMargin = useMemo(() => {
    const qty = parseFloat(inputAmount) || 0;
    const entry = parseFloat(inputPrice) || price;
    const notional = qty * entry;
    return notional > 0 && leverage > 0 ? notional / leverage : 0;
  }, [inputAmount, inputPrice, price, leverage]);

  // Handle Quick Cash Sizing Chips
  const handleApplyCashAmount = (usd: number) => {
    soundService.playClick();
    const currentP = parseFloat(inputPrice) || price;
    if (currentP > 0) {
      const qty = (usd * leverage) / currentP;
      setInputAmount(qty.toFixed(4));
    }
  };

  const handleApplyPercentage = (pct: number) => {
    soundService.playClick();
    const maxMarginToSpend = availableBalance * (pct / 100);
    const maxNotional = maxMarginToSpend * leverage;
    const currentP = parseFloat(inputPrice) || price;
    if (currentP > 0) {
      const qty = maxNotional / currentP;
      setInputAmount(qty.toFixed(4));
    }
  };

  // Submit Order Execution
  const handleExecuteFuturesOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(inputAmount);
    const entry = parseFloat(inputPrice) || price;
    if (!qty || qty <= 0) return;

    if (requiredMargin > availableBalance) {
      soundService.playCancel();
      setToastMessage('Error: Insufficient available margin balance.');
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    soundService.playOrderPlaced();

    const newPosition: FuturesPositionItem = {
      id: `pos-${Date.now()}`,
      symbol,
      side: orderSide === 'BUY' ? 'LONG' : 'SHORT',
      size: qty,
      entryPrice: entry,
      markPrice: price || entry,
      liqPrice: calculatedLiqPrice,
      margin: requiredMargin,
      pnl: 0,
      roe: 0,
      leverage,
      marginMode,
      takeProfit: parseFloat(takeProfit) || undefined,
      stopLoss: parseFloat(stopLoss) || undefined,
    };

    setPositions((prev) => [newPosition, ...prev]);
    setAvailableBalance((prev) => Math.max(0, prev - requiredMargin));
    setToastMessage(`Executed: ${orderSide === 'BUY' ? 'Long' : 'Short'} ${qty} ${symbol} @ $${entry}`);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1-Click Reverse Position
  const handleReversePosition = (posId: string) => {
    soundService.playClick();
    setPositions((prev) =>
      prev.map((pos) => {
        if (pos.id === posId) {
          const newSide = pos.side === 'LONG' ? 'SHORT' : 'LONG';
          return {
            ...pos,
            side: newSide,
            entryPrice: price,
            pnl: 0,
            roe: 0,
          };
        }
        return pos;
      })
    );
    setToastMessage('Position reversed successfully.');
    setTimeout(() => setToastMessage(null), 2500);
  };

  // 1-Click Close Market Position
  const handleClosePosition = (posId: string) => {
    soundService.playOrderFilled();
    const target = positions.find((p) => p.id === posId);
    if (target) {
      setAvailableBalance((prev) => prev + target.margin + target.pnl);
      setPositions((prev) => prev.filter((p) => p.id !== posId));
      setToastMessage(`Closed position: ${target.symbol} (${target.side})`);
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  const handleApplyBracketToTicket = (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => {
    soundService.playClick();
    setOrderType('LIMIT');
    setOrderSide(side === 'Buy' ? 'BUY' : 'SELL');
    setInputPrice(formatSymbolPrice(entry));
    setInputAmount(amount.toFixed(4));
    setTakeProfit(formatSymbolPrice(tp));
    setStopLoss(formatSymbolPrice(sl));
    setToastMessage(`Bracket applied to futures ticket: ${side === 'Buy' ? 'Long' : 'Short'} @ $${formatSymbolPrice(entry)}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleExecuteBracket = (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => {
    soundService.playOrderPlaced();
    const qty = amount > 0 ? amount : 0.05;
    const mmr = 0.005;
    const isLong = side === 'Buy';
    const marginNeeded = (qty * entry) / leverage;
    if (marginNeeded > availableBalance) {
      soundService.playCancel();
      setToastMessage('Error: Insufficient available margin balance for bracket size.');
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }
    const liqPrice = isLong ? entry * (1 - 1 / leverage + mmr) : entry * (1 + 1 / leverage - mmr);
    const newPosition: FuturesPositionItem = {
      id: `pos-${Date.now()}`,
      symbol,
      side: isLong ? 'LONG' : 'SHORT',
      size: qty,
      entryPrice: entry,
      markPrice: price || entry,
      liqPrice,
      margin: marginNeeded,
      pnl: 0,
      roe: 0,
      leverage,
      marginMode,
      takeProfit: tp,
      stopLoss: sl,
    };
    setPositions((prev) => [newPosition, ...prev]);
    setAvailableBalance((prev) => Math.max(0, prev - marginNeeded));
    setToastMessage(`Bracket Executed: ${isLong ? 'Long' : 'Short'} ${qty} ${symbol} @ $${formatSymbolPrice(entry)}`);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSelectPreset = (preset: WorkspacePreset) => {
    setWorkspacePreset(preset);
    if (preset === 'SCALPER') {
      setIsFocusMode(false);
      setIsBlotterCollapsed(false);
      setRightPanelMode('DOM_LADDER');
    } else if (preset === 'ANALYST') {
      setIsFocusMode(false);
      setIsBlotterCollapsed(true);
    } else {
      setIsFocusMode(false);
      setIsBlotterCollapsed(false);
      setRightPanelMode('BOOK');
    }
  };

  const orderBookPayload = useMemo(() => ({ bids, asks }), [bids, asks]);

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden">
      {/* 1. Unified 48px Instrument Ribbon (Pair + Spot/Perp + Presets + Risk/Calc) */}
      <TradingHeaderStatsBar
        symbol={symbol}
        currentPrice={price}
        openPrice={currentTicker?.openPrice ? parseFloat(currentTicker.openPrice) : (candles[0]?.open || price)}
        high24h={currentTicker?.highPrice ? parseFloat(currentTicker.highPrice) : (candles.length > 0 ? Math.max(...candles.slice(-96).map(c => c.high)) : price * 1.05)}
        low24h={currentTicker?.lowPrice ? parseFloat(currentTicker.lowPrice) : (candles.length > 0 ? Math.min(...candles.slice(-96).map(c => c.low)) : price * 0.95)}
        volume24h={currentTicker?.volume ? parseFloat(currentTicker.volume) : 2415.8}
        quoteVolume24h={currentTicker?.quoteVolume ? parseFloat(currentTicker.quoteVolume) : 185000000}
        marketType="FUTURES"
        onSwitchMarketMode={onSwitchMarketMode}
        onNavigateToView={onNavigateToView}
        markPrice={markPrice}
        indexPrice={indexPrice}
        fundingRate={fundingRate}
        fundingCountdown={fundingCountdown}
        basisBps={basisBps}
        openInterest={openInterest}
        currentPreset={workspacePreset}
        onSelectPreset={handleSelectPreset}
        isZenMode={isFocusMode}
        onToggleZenMode={() => setIsFocusMode((prev) => !prev)}
        onOpenCalculator={() => setIsCalcOpen(true)}
        onBack={onBack}
        onSymbolChange={onSymbolChange}
        marketList={marketList}
      />

      {/* Dedicated Tablet & Mobile View Switching Tab Bar */}
      <div className="lg:hidden flex items-center justify-between px-2 py-1.5 bg-surface-elevated border-b border-line-subtle shrink-0 z-30 overflow-x-auto no-scrollbar gap-1 text-xs font-medium">
        {(['WORKSPACE', 'CHART', 'BOOK', 'TRADE', 'POSITIONS'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 py-1.5 rounded-md transition text-center whitespace-nowrap px-2 ${
              mobileTab === tab
                ? 'bg-accent text-black font-semibold'
                : 'text-ink-muted hover:text-ink-primary bg-surface-card border border-line-subtle'
            }`}
          >
            {tab === 'WORKSPACE' ? 'All' : tab === 'TRADE' ? 'Ticket' : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Calculator Modal */}
      <FuturesCalculator
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        currentPrice={price}
      />

      {/* 2. Zero-Scroll Derivatives Cockpit Grid */}
      <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-1.5 p-1.5 min-h-0">
        {/* LEFT COLUMN: Chart + Docked Positions/Orders Blotter */}
        <div
          className={`flex flex-col ${
            mobileTab === 'WORKSPACE' || mobileTab === 'CHART' || mobileTab === 'POSITIONS'
              ? 'flex'
              : 'hidden lg:flex'
          } ${
            isFocusMode
              ? 'lg:col-span-12'
              : workspacePreset === 'ANALYST'
              ? 'lg:col-span-9'
              : workspacePreset === 'SCALPER' || workspacePreset === 'ORDER_FLOW'
              ? 'lg:col-span-7 xl:col-span-8'
              : 'lg:col-span-8 xl:col-span-9'
          } min-h-0 h-auto lg:h-full gap-1.5`}
        >
          {/* Chart Viewport */}
          <div
            className={`flex flex-col bg-surface-card border border-line rounded-lg overflow-hidden ${
              mobileTab === 'POSITIONS' ? 'hidden lg:flex' : 'flex'
            } flex-1 min-h-[380px] lg:min-h-0`}
          >
            {/* Chart Toolbar */}
            <div className="px-2.5 py-1.5 border-b border-line-subtle flex items-center justify-between text-xs bg-surface-elevated overflow-x-auto no-scrollbar gap-2 shrink-0">
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-ink-muted text-[11px] font-medium hidden sm:inline">Timeframe</span>
                <div className="flex gap-0.5 shrink-0">
                  {INTERVALS.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setCurrentInterval(tf);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                        interval === tf
                          ? 'bg-accent text-black font-semibold'
                          : 'text-ink-muted hover:text-ink-primary hover:bg-surface-card'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setShowBracketTool((b) => !b);
                  }}
                  className={`text-xs flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap ${
                    showBracketTool
                      ? 'bg-accent text-black font-semibold'
                      : 'bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line-subtle'
                  }`}
                  title="Toggle Interactive SL/TP Bracket on Chart"
                >
                  <i className="fa-solid fa-crosshairs text-[11px]" aria-hidden="true"></i>
                  <span className="hidden sm:inline">SL/TP Bracket</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setShowOnChartOrders((o) => !o);
                  }}
                  className={`text-xs flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap border ${
                    showOnChartOrders
                      ? 'bg-surface-card text-accent border-accent/40'
                      : 'bg-surface-card text-ink-muted border-line-subtle hover:text-ink-primary'
                  }`}
                  title="Toggle Resting Orders on Chart"
                >
                  <span>Orders{openOrders.length > 0 ? ` (${openOrders.length})` : ''}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setShowVolumeProfile((v) => !v);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap border ${
                    showVolumeProfile
                      ? 'bg-accent-soft text-accent border-accent/40'
                      : 'bg-surface-card text-ink-muted border-line-subtle hover:text-ink-primary'
                  }`}
                  title="Toggle Volume Profile (VPVR)"
                >
                  VPVR
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowIndicatorMenu(!showIndicatorMenu)}
                    className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary px-2.5 py-1 rounded-md bg-surface-card border border-line-subtle whitespace-nowrap"
                  >
                    <i className="fa-solid fa-sliders text-[11px] text-accent" aria-hidden="true"></i>
                    <span>Indicators</span>
                  </button>

                  {showIndicatorMenu && (
                    <div className="absolute right-0 top-full mt-1 w-44 bg-surface-card border border-line rounded-lg shadow-xl z-50 p-1.5 space-y-0.5">
                      {(['vol', 'ma', 'ema', 'bb', 'rsi', 'macd'] as const).map((ind) => (
                        <label
                          key={ind}
                          className="flex items-center justify-between px-2 py-1.5 text-xs cursor-pointer hover:bg-surface-subtle rounded"
                        >
                          <span className="uppercase text-ink-primary font-medium">{ind}</span>
                          <input
                            type="checkbox"
                            checked={indicators[ind]}
                            onChange={() =>
                              setIndicators((prev) => ({ ...prev, [ind]: !prev[ind] }))
                            }
                            className="accent-[var(--accent-color)] rounded"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsFocusMode(!isFocusMode)}
                  className="text-ink-muted hover:text-ink-primary px-2 py-1 rounded hover:bg-surface-subtle transition-colors"
                  title="Expand Chart"
                >
                  <i className={`fa-solid ${isFocusMode ? 'fa-compress' : 'fa-expand'} text-xs`} aria-hidden="true"></i>
                </button>
              </div>
            </div>

            {/* Chart Area */}
            <div className="flex-1 min-h-[340px] lg:min-h-0 relative bg-surface-primary">
              {candles && candles.length > 0 ? (
                <ChartComponent
                  data={candles}
                  candles={candles}
                  symbol={symbol}
                  interval={interval}
                  currentPrice={price}
                  indicators={indicators}
                  openOrders={openOrders.map((o) => ({
                    id: o.id,
                    symbol: o.symbol,
                    type: o.type,
                    side: o.side,
                    price: o.price,
                    amount: o.amount,
                    filled: 0,
                    time: Date.now(),
                  }))}
                  onCancelOrder={(orderId) => {
                    soundService.playCancel();
                    setOpenOrders((prev) => prev.filter((o) => o.id !== orderId));
                  }}
                  onSetInputPrice={(p) => setInputPrice(p)}
                  bracketConfig={bracketConfig}
                  onChangeBracketConfig={setBracketConfig}
                  onApplyBracketToTicket={handleApplyBracketToTicket}
                  onExecuteBracket={handleExecuteBracket}
                  showOnChartOrders={showOnChartOrders}
                  showBracketTool={showBracketTool}
                  onToggleBracketTool={() => setShowBracketTool((b) => !b)}
                  showVolumeProfile={showVolumeProfile}
                  onToggleVolumeProfile={() => setShowVolumeProfile((v) => !v)}
                />
              ) : (
                <InstantLoader
                  variant="chart"
                  message="LOADING FUTURES STREAM"
                  subtext={`Fetching ${symbol} ${interval} Perpetuals`}
                />
              )}
            </div>
          </div>

          {/* Docked Positions & Open Orders Tabular Blotter */}
          {!isFocusMode && (
            <div
              className={`flex flex-col bg-surface-card border border-line rounded-lg overflow-hidden ${
                mobileTab === 'CHART' ? 'hidden lg:flex' : 'flex'
              } ${isBlotterCollapsed ? 'h-9 shrink-0' : 'h-[180px] shrink-0'}`}
            >
              {/* Blotter Tabs Strip */}
              <div className="flex items-center justify-between px-3 h-9 border-b border-line-subtle bg-surface-elevated text-xs gap-2 overflow-x-auto no-scrollbar shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('POSITIONS');
                      setIsBlotterCollapsed(false);
                    }}
                    className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap font-medium ${
                      activeTab === 'POSITIONS'
                        ? 'bg-surface-card text-accent font-semibold shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Positions ({positions.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('OPEN');
                      setIsBlotterCollapsed(false);
                    }}
                    className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap font-medium ${
                      activeTab === 'OPEN'
                        ? 'bg-surface-card text-accent font-semibold shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Open Orders ({openOrders.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('ASSETS');
                      setIsBlotterCollapsed(false);
                    }}
                    className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap font-medium ${
                      activeTab === 'ASSETS'
                        ? 'bg-surface-card text-accent font-semibold shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Margin Account
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {positions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        positions.forEach((p) => handleClosePosition(p.id));
                      }}
                      className="text-[11px] font-semibold text-rose-400 hover:text-white hover:bg-rose-600 bg-rose-500/10 px-2.5 py-0.5 rounded transition-colors border border-rose-500/30 whitespace-nowrap"
                    >
                      Close All Positions
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setIsBlotterCollapsed((prev) => !prev);
                    }}
                    className="text-xs text-ink-muted hover:text-ink-primary px-2 py-1 rounded hover:bg-surface-subtle transition-colors"
                    title={isBlotterCollapsed ? 'Expand Positions Blotter' : 'Collapse Blotter to Maximize Chart'}
                  >
                    <i className={`fa-solid ${isBlotterCollapsed ? 'fa-chevron-up' : 'fa-chevron-down'} text-[11px]`} aria-hidden="true"></i>
                  </button>
                </div>
              </div>

              {/* Tabular Blotter Body */}
              {!isBlotterCollapsed && (
              <div className="flex-1 overflow-y-auto custom-scrollbar text-xs">
                {activeTab === 'POSITIONS' && (
                  positions.length === 0 ? (
                    <div className="py-8 text-center text-ink-muted text-xs">No active futures positions</div>
                  ) : (
                    <table className="w-full text-left font-mono tabular-nums border-collapse">
                      <thead className="sticky top-0 bg-surface-elevated text-[11px] text-ink-muted font-sans border-b border-line-subtle">
                        <tr>
                          <th className="py-2 px-3 font-medium">Contract</th>
                          <th className="py-2 px-2 font-medium">Side / Lev</th>
                          <th className="py-2 px-2 text-right font-medium">Size</th>
                          <th className="py-2 px-2 text-right font-medium">Entry Price</th>
                          <th className="py-2 px-2 text-right font-medium">Mark Price</th>
                          <th className="py-2 px-2 text-right font-medium">Liq. Price</th>
                          <th className="py-2 px-2 text-right font-medium">Unrealized PnL (ROE)</th>
                          <th className="py-2 px-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle/60">
                        {positions.map((pos) => {
                          const isLong = pos.side === 'LONG';
                          const currentP = price || pos.entryPrice;
                          const pnl = isLong
                            ? (currentP - pos.entryPrice) * pos.size
                            : (pos.entryPrice - currentP) * pos.size;
                          const roe = (pnl / (pos.margin || 1)) * 100;
                          const isPnlPos = pnl >= 0;

                          return (
                            <tr key={pos.id} className="hover:bg-surface-subtle/40 transition-colors">
                              <td className="py-2 px-3 font-semibold text-ink-primary">{pos.symbol}</td>
                              <td className="py-2 px-2">
                                <span className={`font-semibold ${isLong ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {pos.side} {pos.leverage}x
                                </span>
                              </td>
                              <td className="py-2 px-2 text-right text-ink-primary">{pos.size}</td>
                              <td className="py-2 px-2 text-right text-ink-secondary">
                                ${pos.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2 px-2 text-right text-ink-primary">
                                ${currentP.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2 px-2 text-right text-amber-400 font-semibold">
                                ${pos.liqPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className={`py-2 px-2 text-right font-semibold ${isPnlPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {isPnlPos ? '+' : ''}${pnl.toFixed(2)} ({isPnlPos ? '+' : ''}{roe.toFixed(2)}%)
                              </td>
                              <td className="py-2 px-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleReversePosition(pos.id)}
                                    className="px-2 py-0.5 rounded bg-surface-primary border border-line text-[11px] text-accent hover:text-ink-primary font-sans font-medium transition-colors"
                                    title="Reverse Long/Short"
                                  >
                                    Reverse
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleClosePosition(pos.id)}
                                    className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-[11px] font-sans font-medium transition-colors"
                                  >
                                    Close
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )
                )}

                {activeTab === 'OPEN' && (
                  openOrders.length === 0 ? (
                    <div className="py-8 text-center text-ink-muted text-xs">No resting limit orders</div>
                  ) : (
                    <table className="w-full text-left font-mono tabular-nums border-collapse">
                      <thead className="sticky top-0 bg-surface-elevated text-[11px] text-ink-muted font-sans border-b border-line-subtle">
                        <tr>
                          <th className="py-2 px-3 font-medium">Contract</th>
                          <th className="py-2 px-2 font-medium">Type</th>
                          <th className="py-2 px-2 font-medium">Side</th>
                          <th className="py-2 px-2 text-right font-medium">Price</th>
                          <th className="py-2 px-2 text-right font-medium">Qty</th>
                          <th className="py-2 px-2 text-right font-medium">Filled</th>
                          <th className="py-2 px-3 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle/60">
                        {openOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-surface-subtle/40 transition-colors">
                            <td className="py-2 px-3 font-semibold text-ink-primary">{ord.symbol}</td>
                            <td className="py-2 px-2 text-ink-secondary">{ord.type}</td>
                            <td className={`py-2 px-2 font-semibold ${ord.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {ord.side}
                            </td>
                            <td className="py-2 px-2 text-right text-ink-primary">${Number(ord.price).toLocaleString()}</td>
                            <td className="py-2 px-2 text-right text-ink-secondary">{ord.amount}</td>
                            <td className="py-2 px-2 text-right text-ink-muted">{ord.filled}</td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  soundService.playCancel();
                                  setOpenOrders((prev) => prev.filter((o) => o.id !== ord.id));
                                }}
                                className="text-[11px] font-sans text-rose-400 hover:text-white hover:bg-rose-600 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 transition-colors"
                              >
                                Cancel
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                )}

                {activeTab === 'ASSETS' && (
                  <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-surface-primary p-2.5 rounded-md border border-line-subtle">
                      <span className="text-[11px] text-ink-muted block">Margin Balance</span>
                      <span className="text-ink-primary font-mono tabular-nums font-semibold">
                        ${marginBalance.toLocaleString()} USDT
                      </span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-md border border-line-subtle">
                      <span className="text-[11px] text-ink-muted block">Available Margin</span>
                      <span className="text-emerald-400 font-mono tabular-nums font-semibold">
                        ${availableBalance.toLocaleString()} USDT
                      </span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-md border border-line-subtle">
                      <span className="text-[11px] text-ink-muted block">Margin Ratio</span>
                      <span className="text-accent font-mono tabular-nums font-semibold">12.4% (Safe)</span>
                    </div>
                    <div className="bg-surface-primary p-2.5 rounded-md border border-line-subtle">
                      <span className="text-[11px] text-ink-muted block">Maintenance Margin</span>
                      <span className="text-ink-primary font-mono tabular-nums font-semibold">$124.00 USDT</span>
                    </div>
                  </div>
                )}
              </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Order Flow + Book / DOM Ladder + Margin Order Ticket */}
        {!isFocusMode && (
          <div
            className={`flex flex-col ${
              mobileTab === 'WORKSPACE' || mobileTab === 'BOOK' || mobileTab === 'TRADE'
                ? 'flex'
                : 'hidden lg:flex'
            } ${
              workspacePreset === 'ANALYST'
                ? 'lg:col-span-3'
                : workspacePreset === 'SCALPER' || workspacePreset === 'ORDER_FLOW'
                ? 'lg:col-span-5 xl:col-span-4'
                : 'lg:col-span-4 xl:col-span-3'
            } min-h-0 h-auto lg:h-full gap-1.5`}
          >
            {/* Market Imbalance Bar */}
            <MarketImbalanceBar
              bids={bids}
              asks={asks}
              currentPrice={price}
              recentTrades={trades}
              orderBook={orderBookPayload}
            />

            {/* Top Right: Order Book / DOM Ladder */}
            <div
              className={`flex flex-col bg-surface-card border border-line rounded-lg overflow-hidden ${
                mobileTab === 'TRADE' ? 'hidden lg:flex' : 'flex'
              } flex-1 min-h-[260px] lg:min-h-0`}
            >
              <div className="px-2.5 py-1.5 border-b border-line-subtle flex items-center justify-between text-xs bg-surface-elevated shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRightPanelMode('BOOK')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      rightPanelMode === 'BOOK' ? 'bg-surface-card text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Order Book
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelMode('DOM_LADDER')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      rightPanelMode === 'DOM_LADDER' ? 'bg-surface-card text-accent shadow-sm' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    DOM Ladder
                  </button>
                </div>

                {rightPanelMode === 'BOOK' && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setOrderBookView('ALL')}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                        orderBookView === 'ALL' ? 'bg-surface-card text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Both
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderBookView('BUYS')}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                        orderBookView === 'BUYS' ? 'bg-surface-card text-emerald-400' : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Bids
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderBookView('SELLS')}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                        orderBookView === 'SELLS' ? 'bg-surface-card text-rose-400' : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Asks
                    </button>
                  </div>
                )}
              </div>

              {rightPanelMode === 'DOM_LADDER' ? (
                <div className="flex-1 min-h-0 overflow-hidden">
                  <DepthOfMarketLadder
                    symbol={symbol}
                    currentPrice={price}
                    onOrderPlaced={() => {
                      setToastMessage(`DOM order routed for ${symbol}`);
                      setTimeout(() => setToastMessage(null), 2500);
                    }}
                  />
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-1.5 font-mono tabular-nums text-xs custom-scrollbar flex flex-col justify-between">
                  {/* Asks */}
                  {(orderBookView === 'ALL' || orderBookView === 'SELLS') && (
                    <div className="flex flex-col-reverse space-y-reverse space-y-0.5">
                      {(asks || []).slice(0, orderBookView === 'SELLS' ? 16 : 8).map((a, i) => (
                        <div
                          key={`ask-${i}`}
                          onClick={() => setInputPrice(formatSymbolPrice(a.price))}
                          className="flex justify-between px-1.5 py-0.5 text-[11px] hover:bg-surface-subtle cursor-pointer relative rounded-sm"
                        >
                          <span className="text-rose-400 z-10 font-medium">{formatSymbolPrice(a.price)}</span>
                          <span className="text-ink-secondary z-10">{a.amount.toFixed(2)}</span>
                          <div
                            className="absolute right-0 top-0 bottom-0 bg-rose-500/10 pointer-events-none"
                            style={{ width: `${Math.min(a.amount * 5, 100)}%` }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Middle Price & Index Strip */}
                  <div className="py-1.5 px-2 my-1 border-y border-line-subtle bg-surface-elevated flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="font-bold text-ink-primary text-sm">
                      ${formatSymbolPrice(price)}
                    </span>
                    <span className="text-[11px] text-ink-muted">Index ${formatSymbolPrice(indexPrice)}</span>
                  </div>

                  {/* Bids */}
                  {(orderBookView === 'ALL' || orderBookView === 'BUYS') && (
                    <div className="space-y-0.5">
                      {(bids || []).slice(0, orderBookView === 'BUYS' ? 16 : 8).map((b, i) => (
                        <div
                          key={`bid-${i}`}
                          onClick={() => setInputPrice(formatSymbolPrice(b.price))}
                          className="flex justify-between px-1.5 py-0.5 text-[11px] hover:bg-surface-subtle cursor-pointer relative rounded-sm"
                        >
                          <span className="text-emerald-400 z-10 font-medium">{formatSymbolPrice(b.price)}</span>
                          <span className="text-ink-secondary z-10">{b.amount.toFixed(2)}</span>
                          <div
                            className="absolute right-0 top-0 bottom-0 bg-emerald-500/10 pointer-events-none"
                            style={{ width: `${Math.min(b.amount * 5, 100)}%` }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Right: Futures Order Execution Ticket */}
            <div
              className={`flex flex-col bg-surface-card border border-line rounded-lg p-3 ${
                mobileTab === 'BOOK' ? 'hidden lg:flex' : 'flex'
              } flex-1 min-h-[300px] lg:min-h-0 overflow-y-auto custom-scrollbar`}
            >
              {/* Margin Mode & Leverage Selector Header */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-line-subtle">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setMarginMode(marginMode === 'CROSS' ? 'ISOLATED' : 'CROSS');
                    }}
                    className="px-2.5 py-1 rounded text-[11px] font-semibold bg-surface-primary border border-line hover:border-accent text-ink-primary transition-colors"
                  >
                    {marginMode}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsLeverageModalOpen(!isLeverageModalOpen)}
                    className="px-2.5 py-1 rounded text-[11px] font-semibold bg-accent text-black hover:opacity-90 transition flex items-center gap-1 font-mono tabular-nums"
                  >
                    <span>{leverage}x</span>
                    <i className="fa-solid fa-caret-down text-[9px]" aria-hidden="true"></i>
                  </button>
                </div>

                <div className="text-[11px] text-ink-muted font-mono tabular-nums">
                  Avail: <strong className="text-ink-primary">${availableBalance.toFixed(1)}</strong>
                </div>
              </div>

              {/* Leverage Adjuster */}
              {isLeverageModalOpen && (
                <div className="mb-2.5 p-2.5 bg-surface-primary border border-line rounded-lg space-y-2 animate-fadeIn">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-muted font-medium">Adjust Leverage</span>
                    <span className="text-accent font-bold font-mono tabular-nums">{leverage}x</span>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max="125"
                    value={leverage}
                    onChange={(e) => setLeverage(parseInt(e.target.value))}
                    className="w-full accent-[var(--accent-color)] h-1 bg-surface-subtle rounded cursor-pointer"
                  />

                  <div className="flex justify-between gap-1">
                    {LEVERAGE_PRESETS.map((lev) => (
                      <button
                        key={lev}
                        type="button"
                        onClick={() => {
                          setLeverage(lev);
                          setIsLeverageModalOpen(false);
                        }}
                        className={`flex-1 py-1 rounded text-[11px] font-mono tabular-nums font-medium transition-colors ${
                          leverage === lev ? 'bg-accent text-black font-semibold' : 'bg-surface-card text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {lev}x
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Side (Long vs Short) */}
              <div className="grid grid-cols-2 gap-1.5 mb-2.5 p-0.5 rounded-lg bg-surface-primary border border-line-subtle">
                <button
                  type="button"
                  onClick={() => setOrderSide('BUY')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    orderSide === 'BUY'
                      ? 'bg-emerald-500 text-black'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Buy / Long
                </button>

                <button
                  type="button"
                  onClick={() => setOrderSide('SELL')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    orderSide === 'SELL'
                      ? 'bg-rose-500 text-white'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Sell / Short
                </button>
              </div>

              {/* Order Form */}
              <form onSubmit={handleExecuteFuturesOrder} className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between text-[11px] text-ink-muted mb-1">
                    <span>Order Price</span>
                    <button
                      type="button"
                      onClick={() => setInputPrice(formatSymbolPrice(price))}
                      className="text-accent hover:underline"
                    >
                      Use Mark Price
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={inputPrice}
                      onChange={(e) => setInputPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-surface-primary border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono tabular-nums text-xs focus:border-accent outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted text-[11px]">USDT</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-ink-muted mb-1">
                    <span>Size / Amount</span>
                    <span className="font-mono tabular-nums">
                      Max {((availableBalance * leverage) / (price || 1)).toFixed(3)}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.001"
                      value={inputAmount}
                      onChange={(e) => setInputAmount(e.target.value)}
                      placeholder="0.000"
                      className="w-full bg-surface-primary border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono tabular-nums text-xs focus:border-accent outline-none"
                      required
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted text-[11px]">
                      {symbol.replace('USDT', '')}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between gap-1">
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleApplyPercentage(pct)}
                      className="flex-1 py-1 rounded bg-surface-primary border border-line-subtle text-[11px] font-mono tabular-nums text-ink-muted hover:text-ink-primary hover:border-line transition-colors"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>

                <div className="bg-surface-primary px-2.5 py-2 rounded-md border border-line-subtle text-[11px] font-mono tabular-nums space-y-1">
                  <div className="flex justify-between text-ink-muted">
                    <span className="font-sans">Required Margin</span>
                    <strong className="text-ink-primary">${requiredMargin.toFixed(2)} USDT</strong>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span className="font-sans">Est. Liquidation Price</span>
                    <strong className="text-rose-400 font-semibold">${formatSymbolPrice(calculatedLiqPrice)}</strong>
                  </div>
                </div>

                <button
                  type="submit"
                  className={`w-full py-2.5 rounded-md font-semibold text-xs transition-colors ${
                    orderSide === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                      : 'bg-rose-500 hover:bg-rose-400 text-white'
                  }`}
                >
                  {orderSide === 'BUY' ? 'Open Long' : 'Open Short'} {symbol.replace('USDT', '')} ({leverage}x)
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Global Notification Toast */}
      {toastMessage && (
        <div className="fixed top-16 right-4 bg-surface-card border border-line text-ink-primary text-xs font-medium px-4 py-2.5 rounded-lg shadow-2xl z-50 flex items-center gap-2 animate-fadeIn">
          <i className="fa-solid fa-circle-info text-accent text-sm" aria-hidden="true"></i>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
