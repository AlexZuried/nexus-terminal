import React, { useEffect, useState, useRef, useMemo } from 'react';
import { createWebSocket, fetchKlines, fetch24hrTicker, fetchOrderBook, formatSymbolPrice, getPriceDecimals, generateFallbackKlines, updateCandlesList } from '../services/binanceService';
import { ChartComponent } from './ChartComponent';
import { CandleData, OrderBookItem, Trade, IndicatorState, TickerData, TimeInForce, OrderAlgoType, RiskRewardBracketConfig, DOMPriceLevel, ViewState } from '../types';
import { SettingsModal } from './SettingsModal';
import { InstantLoader } from './InstantLoader';
import { DepthOfMarketLadder } from './DepthOfMarketLadder';
import { PreTradeRiskModal } from './PreTradeRiskModal';
import { MarketImbalanceBar } from './MarketImbalanceBar';
import { ScalperQuickDock } from './ScalperQuickDock';
import { FootprintOrderFlowModal } from './FootprintOrderFlowModal';
import { LiquidityHeatmapPanel } from './LiquidityHeatmapPanel';
import { KeyboardHotkeysModal } from './KeyboardHotkeysModal';
import { TradingHeaderStatsBar } from './TradingHeaderStatsBar';
import { generateFootprintBars, analyzeLiquidityDepth } from '../services/orderFlowService';
import { soundService } from '../services/soundService';
import { tradeAnalyticsService } from '../services/tradeAnalyticsService';
import { whaleIntelligenceService } from '../services/whaleIntelligenceService';
import { smartOrderRoutingService } from '../services/smartOrderRoutingService';
import { marketMakingService } from '../services/marketMakingService';
import { WorkspacePreset, InterfaceDensity } from '../types';

interface SpotTradingProps {
  symbol: string;
  onBack: () => void;
  onSymbolChange: (s: string) => void;
  onSwitchMarketMode?: (mode: 'SPOT' | 'FUTURES') => void;
  onNavigateToView?: (view: ViewState, symbol?: string) => void;
}

const INTERVALS = ['1m', '15m', '1h', '4h', '1d'];

export const SpotTrading: React.FC<SpotTradingProps> = ({ 
  symbol, 
  onBack, 
  onSymbolChange,
  onSwitchMarketMode,
  onNavigateToView,
}) => {
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [interval, setCurrentInterval] = useState<string>('1m');
  
  // UX State
  const [latency, setLatency] = useState<number>(28);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [isBlotterCollapsed, setIsBlotterCollapsed] = useState<boolean>(false);
  const [orderBookView, setOrderBookView] = useState<'ALL' | 'BUYS' | 'SELLS'>('ALL');
  const [mobileTab, setMobileTab] = useState<'WORKSPACE' | 'CHART' | 'BOOK' | 'TRADE' | 'POSITIONS'>('WORKSPACE');
  
  // Indicators State
  const [indicators, setIndicators] = useState<IndicatorState>({
      vol: true,
      ma: false,
      ema: false,
      bb: false,
      rsi: false,
      macd: false
  });
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);

  // Search & Navigation State
  const [marketList, setMarketList] = useState<TickerData[]>([]);
  const currentTicker = useMemo(() => marketList.find((t) => t.symbol === symbol), [marketList, symbol]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Dynamic Orders & Balance State
  const [activeTab, setActiveTab] = useState<'OPEN' | 'HISTORY' | 'TRADES' | 'ASSETS' | 'TCA' | 'WHALE' | 'SOR_ALGO' | 'HFT_MM'>('OPEN');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dbBalances, setDbBalances] = useState<any[]>([]);
  const [dbOpenOrders, setDbOpenOrders] = useState<any[]>([]);
  const [dbTrades, setDbTrades] = useState<any[]>([]);
  const [isRealExchange, setIsRealExchange] = useState(false);
  const [exchangeName, setExchangeName] = useState('');
  const [isTraderConfigured, setIsTraderConfigured] = useState(false);

  // Order Submission Form State
  const [orderMode, setOrderMode] = useState<'LIMIT' | 'MARKET'>('LIMIT');
  const [tradeSide, setTradeSide] = useState<'BUY' | 'SELL'>('BUY');
  const [inputPrice, setInputPrice] = useState<string>('');
  const [inputAmount, setInputAmount] = useState<string>('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // PHASE 1: Institutional Trading State
  const [rightPanelMode, setRightPanelMode] = useState<'BOOK' | 'DOM_LADDER' | 'HEATMAP'>('BOOK');
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [timeInForce, setTimeInForce] = useState<TimeInForce>('GTC');
  const [algoType, setAlgoType] = useState<OrderAlgoType>('STANDARD');
  const [icebergClipSize, setIcebergClipSize] = useState<string>('');
  const [twapDurationMinutes, setTwapDurationMinutes] = useState<number>(5);
  const [executionLatencyUs, setExecutionLatencyUs] = useState<number | null>(null);
  const [executionRuleCode, setExecutionRuleCode] = useState<string | null>(null);

  // PHASE 1: UI/UX Workspace & Ergonomics State
  const [workspacePreset, setWorkspacePreset] = useState<WorkspacePreset>('CLASSIC');
  const [interfaceDensity, setInterfaceDensity] = useState<InterfaceDensity>('COMPACT');
  const [isZenMode, setIsZenMode] = useState<boolean>(false);

  // PHASE 2: Interactive On-Chart Orders & SL/TP Bracket State
  const [showOnChartOrders, setShowOnChartOrders] = useState<boolean>(true);
  const [showBracketTool, setShowBracketTool] = useState<boolean>(false);
  const [bracketConfig, setBracketConfig] = useState<RiskRewardBracketConfig>({
    enabled: true,
    side: 'Long',
    entryPrice: 0,
    takeProfitPrice: 0,
    stopLossPrice: 0,
    quantity: 0.05,
    notionalUsd: 1000,
  });

  // PHASE 3: Order Flow, Footprint & Liquidity Depth State
  const [showVolumeProfile, setShowVolumeProfile] = useState<boolean>(true);
  const [showFootprintModal, setShowFootprintModal] = useState<boolean>(false);
  const [showLiquidityHeatmap, setShowLiquidityHeatmap] = useState<boolean>(false);
  const [showHotkeysModal, setShowHotkeysModal] = useState<boolean>(false);

  // Order Book Data
  const [asks, setAsks] = useState<OrderBookItem[]>([]);
  const [bids, setBids] = useState<OrderBookItem[]>([]);

  // Phase 3: Derived Footprint Clusters
  const footprintBars = useMemo(() => {
    return generateFootprintBars(candles, 8);
  }, [candles]);

  // Phase 3: Derived DOM Price Levels & Liquidity Heatmap Analysis
  const domLevels = useMemo<DOMPriceLevel[]>(() => {
    const map = new Map<number, { bidAmount: number; askAmount: number }>();
    bids.forEach((b) => {
      map.set(b.price, { bidAmount: b.amount, askAmount: 0 });
    });
    asks.forEach((a) => {
      const existing = map.get(a.price);
      if (existing) {
        existing.askAmount = a.amount;
      } else {
        map.set(a.price, { bidAmount: 0, askAmount: a.amount });
      }
    });
    const result: DOMPriceLevel[] = [];
    let cumBid = 0;
    let cumAsk = 0;
    Array.from(map.entries()).sort((a, b) => b[0] - a[0]).forEach(([lvlPrice, data]) => {
      cumBid += data.bidAmount;
      cumAsk += data.askAmount;
      result.push({
        price: lvlPrice,
        bidAmount: data.bidAmount,
        askAmount: data.askAmount,
        cumulativeBid: cumBid,
        cumulativeAsk: cumAsk,
        userOrderCount: 0,
      });
    });
    return result;
  }, [bids, asks]);

  const liquidityAnalysis = useMemo(() => {
    return analyzeLiquidityDepth(domLevels, price);
  }, [domLevels, price]);

  const wsRef = useRef<WebSocket | null>(null);
  const priceRef = useRef(price);
  priceRef.current = price;
  const userId = 'guest@nexus.com';

  useEffect(() => {
    fetch24hrTicker().then(data => setMarketList(data));
    const latInterval = setInterval(() => {
        setLatency(Math.floor(18 + Math.random() * 24));
    }, 2000);
    return () => clearInterval(latInterval);
  }, []);

  const fetchBackendPortfolio = async () => {
    try {
      const credStatusResp = await fetch(`/api/keys/status?userId=${userId}`);
      const credData = await credStatusResp.json();
      if (credData.success && credData.isConfigured) {
        setIsTraderConfigured(true);
        setExchangeName(credData.exchange);
      } else {
        setIsTraderConfigured(false);
      }

      const balResp = await fetch(`/api/balance?userId=${userId}`);
      const balData = await balResp.json();
      if (balData.success) {
        setDbBalances(balData.balances || []);
        setIsRealExchange(balData.isRealExchange || false);
      }

      const ordResp = await fetch(`/api/orders?userId=${userId}`);
      const ordData = await ordResp.json();
      if (ordData.success) {
        setDbOpenOrders(ordData.orders || []);
      }

      const tradeResp = await fetch(`/api/trades?userId=${userId}`);
      const tradeData = await tradeResp.json();
      if (tradeData.success) {
        setDbTrades(tradeData.trades || []);
      }
    } catch (error) {
      console.error('Failed to sync backend trading portfolio details', error);
    }
  };

  useEffect(() => {
    fetchBackendPortfolio();
  }, [symbol]);

  useEffect(() => {
    if (price > 0 && !inputPrice) {
      setInputPrice(price.toString());
    }
  }, [price]);

  const generateOrderBook = (basePrice: number) => {
      const _asks = [];
      const _bids = [];
      for(let i=1; i<=20; i++) {
          _asks.push({ price: basePrice * (1 + i*0.0004), amount: Math.random() * 4 + 0.1, total: 0 });
          _bids.push({ price: basePrice * (1 - i*0.0004), amount: Math.random() * 4 + 0.1, total: 0 });
      }
      return { a: _asks.reverse(), b: _bids };
  };

  useEffect(() => {
    let isBookActive = true;
    setAsks([]);
    setBids([]);

    const fetchDepth = async () => {
      const book = await fetchOrderBook(symbol, 20);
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

  // Reset bracket and input price cleanly when switching symbols
  useEffect(() => {
    setInputPrice('');
    setBracketConfig(prev => ({
      ...prev,
      entryPrice: 0,
      takeProfitPrice: 0,
      stopLossPrice: 0,
    }));
  }, [symbol]);

  useEffect(() => {
    setTrades([]);
    setCandles([]);
    setPrice(0);

    let isSubscribed = true;

    const connectLiveStream = (seedCandle?: CandleData) => {
      if (!isSubscribed) return;
      const streams = [
        `${symbol.toLowerCase()}@kline_${interval}`,
        `${symbol.toLowerCase()}@trade`
      ];

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      wsRef.current = createWebSocket(streams, (data) => {
        if (!isSubscribed) return;
        if (data.e === 'kline') {
          const k = data.k;
          const newCandle: CandleData = {
            time: Math.floor(k.t / 1000),
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v)
          };
          setPrice(newCandle.close);
          setCandles(prev => updateCandlesList(prev, newCandle));
        } else if (data.e === 'trade') {
          const newTrade: Trade = {
            id: data.t,
            price: parseFloat(data.p),
            amount: parseFloat(data.q),
            time: data.T,
            isBuyerMaker: data.m
          };
          setTrades(prev => [newTrade, ...prev].slice(0, 40));
        }
      }, seedCandle);
    };

    fetchKlines(symbol, interval)
      .then((data) => {
        if (!isSubscribed) return;
        const resolved = Array.isArray(data) && data.length > 0 ? data : generateFallbackKlines(symbol, interval, 300);
        setCandles(resolved);
        const lastCandle = resolved[resolved.length - 1];
        setPrice(lastCandle.close);
        setInputPrice(formatSymbolPrice(lastCandle.close));
        connectLiveStream(lastCandle);
      })
      .catch(() => {
        if (!isSubscribed) return;
        const fallback = generateFallbackKlines(symbol, interval, 300);
        setCandles(fallback);
        const lastCandle = fallback[fallback.length - 1];
        setPrice(lastCandle.close);
        setInputPrice(formatSymbolPrice(lastCandle.close));
        connectLiveStream(lastCandle);
      });

    return () => {
      isSubscribed = false;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [symbol, interval]);

  const filteredTrades = trades.filter(t => {
    if (filterType === 'ALL') return true;
    if (filterType === 'BUY') return !t.isBuyerMaker;
    if (filterType === 'SELL') return t.isBuyerMaker;
    return true;
  });

  const toggleIndicator = (key: keyof IndicatorState) => {
      if (key === 'rsi' && !indicators.rsi) {
          setIndicators(prev => ({...prev, rsi: true, macd: false}));
      } else if (key === 'macd' && !indicators.macd) {
          setIndicators(prev => ({...prev, macd: true, rsi: false}));
      } else {
          setIndicators(prev => ({...prev, [key]: !prev[key]}));
      }
  };

  const calculateSentiment = () => {
      const buyVol = trades.filter(t => !t.isBuyerMaker).reduce((acc, t) => acc + t.amount, 0);
      const sellVol = trades.filter(t => t.isBuyerMaker).reduce((acc, t) => acc + t.amount, 0);
      const total = buyVol + sellVol;
      if (total === 0) return 50;
      return (buyVol / total) * 100;
  };
  
  const sentiment = calculateSentiment();

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!inputAmount || Number(inputAmount) <= 0) {
      setSubmitError('Enter a valid quantity.');
      return;
    }

    const orderPrice = orderMode === 'LIMIT' ? Number(inputPrice) : price;
    if (orderMode === 'LIMIT' && (!orderPrice || orderPrice <= 0)) {
      setSubmitError('Provide a valid limit price.');
      return;
    }

    setSubmitting(true);
    setExecutionLatencyUs(null);
    setExecutionRuleCode(null);

    try {
      // Map UI side and type to smart order request
      const formattedSide = tradeSide === 'BUY' ? 'Buy' : 'Sell';
      const formattedType = orderMode === 'LIMIT' ? 'Limit' : 'Market';

      const response = await fetch('/api/v1/orders/smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          symbol,
          side: formattedSide,
          type: formattedType,
          amount: Number(inputAmount),
          price: orderPrice,
          timeInForce: orderMode === 'MARKET' ? 'IOC' : timeInForce,
          algoType,
          icebergClipSize: algoType === 'ICEBERG' ? Number(icebergClipSize) || undefined : undefined,
          twapDurationMinutes: algoType === 'TWAP' ? twapDurationMinutes : undefined,
          currentMidPrice: price
        })
      });

      const data = await response.json();
      if (data.success) {
        const latency = data.telemetry?.riskCheckLatencyUs || 54;
        setExecutionLatencyUs(latency);
        setExecutionRuleCode(data.telemetry?.timeInForce || timeInForce);

        if (data.telemetry?.status === 'FILLED') {
          soundService.playOrderFilled();
        } else {
          soundService.playOrderPlaced();
        }

        let fillMsg = data.message || 'Order executed.';
        if (data.telemetry?.postOnlyGuarantee) {
          fillMsg += ' (Maker Fee Guarantee)';
        }
        if (data.telemetry?.algoSlices > 1) {
          fillMsg += ` [Sliced into ${data.telemetry.algoSlices} algorithmic tranches]`;
        }

        setSubmitSuccess(fillMsg);
        setInputAmount('');
        fetchBackendPortfolio();
      } else {
        soundService.playRiskRejected();
        const latencyStr = data.latencyUs ? ` (${data.latencyUs}µs)` : '';
        setSubmitError(`[${data.code || 'RISK_CHECK_REJECTED'}] ${data.error}${latencyStr}`);
      }
    } catch (err: any) {
      soundService.playRiskRejected();
      setSubmitError('Order submission network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderCancel = async (orderId: string) => {
    try {
      soundService.playClick();
      const resp = await fetch('/api/order/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId })
      });
      const data = await resp.json();
      if (data.success) {
        soundService.playPanicFlatten();
        setSubmitSuccess('Order Cancelled.');
        fetchBackendPortfolio();
      } else {
        setSubmitError(data.error || 'Failed to cancel order.');
      }
    } catch (err) {
      setSubmitError('Cancellation error.');
    }
  };

  // Phase 1 Scalper Quick-Action: Instant 1-Click Market Execution
  const handleInstantMarketTrade = async (side: 'Buy' | 'Sell') => {
    setSubmitError('');
    setSubmitSuccess('');

    const targetAmount = inputAmount && Number(inputAmount) > 0 
      ? Number(inputAmount) 
      : Number((100 / (price || 1)).toFixed(4));

    try {
      const response = await fetch('/api/v1/orders/smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          symbol,
          side,
          type: 'Market',
          amount: targetAmount,
          price: price,
          timeInForce: 'IOC',
          algoType: 'STANDARD',
          currentMidPrice: price
        })
      });

      const data = await response.json();
      if (data.success) {
        soundService.playOrderFilled();
        setSubmitSuccess(`1-Click Market ${side} executed for ${targetAmount} ${baseAsset}.`);
        fetchBackendPortfolio();
      } else {
        soundService.playRiskRejected();
        setSubmitError(`[${data.code || 'REJECTED'}] ${data.error}`);
      }
    } catch (err) {
      soundService.playRiskRejected();
      setSubmitError('Instant trade failed.');
    }
  };

  // Phase 1 Scalper Quick-Action: Cancel All Orders by Side or All
  const handleCancelAllOrders = async (side?: 'Buy' | 'Sell') => {
    soundService.playPanicFlatten();
    try {
      const resp = await fetch('/api/v1/orders/cancel-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          symbol,
          side: side || 'ALL'
        })
      });
      const data = await resp.json();
      if (data.success) {
        setSubmitSuccess(data.message || 'Orders cancelled.');
        fetchBackendPortfolio();
      } else {
        setSubmitError(data.error || 'Cancel all failed.');
      }
    } catch (err) {
      setSubmitError('Cancel all network error.');
    }
  };

  // Phase 1 Scalper Quick-Action: Panic Flatten (Cancel All + Liquidate Base to USDT)
  const handleFlattenPosition = async () => {
    soundService.playPanicFlatten();
    await handleCancelAllOrders();

    // If there is any available base asset, market sell it
    if (baseAvailable > 0.0001 && price > 0) {
      try {
        const response = await fetch('/api/v1/orders/smart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            symbol,
            side: 'Sell',
            type: 'Market',
            amount: Number(baseAvailable.toFixed(4)),
            price: price,
            timeInForce: 'IOC',
            algoType: 'STANDARD',
            currentMidPrice: price
          })
        });
        const data = await response.json();
        if (data.success) {
          setSubmitSuccess(`Flattened position: Liquidated ${baseAvailable.toFixed(4)} ${baseAsset} to USDT.`);
          fetchBackendPortfolio();
        }
      } catch (err) {
        console.error('Flatten liquidation error:', err);
      }
    }
  };

  const baseAsset = symbol.replace('USDT', '');
  const baseBalanceItem = dbBalances.find(b => b.symbol === baseAsset);
  const quoteBalanceItem = dbBalances.find(b => b.symbol === 'USDT');

  const baseAvailable = baseBalanceItem ? baseBalanceItem.available : 0;
  const quoteAvailable = quoteBalanceItem ? quoteBalanceItem.available : 0;
  const currentActivePortOrders = dbOpenOrders.filter(o => o.status === 'Open');

  const filteredMarketList = marketList.filter(t => t.symbol.includes(searchQuery.toUpperCase()));

  // Phase 2: Sync Bracket prices when market price first loads
  useEffect(() => {
    if (price > 0 && bracketConfig.entryPrice === 0) {
      const decimals = getPriceDecimals(price);
      const isLong = bracketConfig.side === 'Long';
      setBracketConfig(prev => ({
        ...prev,
        entryPrice: price,
        takeProfitPrice: Number((isLong ? price * 1.05 : price * 0.95).toFixed(decimals)),
        stopLossPrice: Number((isLong ? price * 0.98 : price * 1.02).toFixed(decimals)),
        quantity: Number((prev.notionalUsd / price).toFixed(4)),
      }));
    }
  }, [price, bracketConfig.entryPrice]);

  const handleApplyBracketToTicket = (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => {
    soundService.playClick();
    setOrderMode('LIMIT');
    setTradeSide(side === 'Buy' ? 'BUY' : 'SELL');
    setInputPrice(formatSymbolPrice(entry));
    setInputAmount(amount.toFixed(4));
    setSubmitSuccess(`Bracket applied to ticket: ${side} @ $${formatSymbolPrice(entry)} | TP: $${formatSymbolPrice(tp)} | SL: $${formatSymbolPrice(sl)}`);
  };

  const handleExecuteBracket = async (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => {
    soundService.playClick();
    setSubmitError('');
    setSubmitSuccess('');
    try {
      setSubmitting(true);
      const response = await fetch('/api/v1/orders/smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          symbol,
          side,
          type: 'Limit',
          price: entry,
          amount,
          timeInForce: 'GTC',
          algoType: 'STANDARD',
          currentMidPrice: price,
        })
      });
      const data = await response.json();
      if (data.success) {
        soundService.playOrderPlaced();
        setSubmitSuccess(`Bracket Limit Placed: ${side} ${amount} @ $${formatSymbolPrice(entry)} (Target TP: $${formatSymbolPrice(tp)}, Stop SL: $${formatSymbolPrice(sl)})`);
        fetchBackendPortfolio();
      } else {
        soundService.playRiskRejection();
        setSubmitError(data.error || 'Failed to place bracket limit order.');
      }
    } catch (err: any) {
      soundService.playRiskRejection();
      setSubmitError(err.message || 'Execution error.');
    } finally {
      setSubmitting(false);
    }
  };

  // Phase 3 UX: Panic Flatten All Open Orders
  const handlePanicFlatten = async () => {
    soundService.playPanicFlatten();
    try {
      let cancelledCount = 0;
      for (const ord of currentActivePortOrders) {
        await fetch('/api/order/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: ord.id, userId })
        });
        cancelledCount++;
      }
      setSubmitSuccess(`PANIC FLATTEN: Cancelled ${cancelledCount} open orders.`);
      fetchBackendPortfolio();
    } catch {
      setSubmitError('Failed to panic flatten orders.');
    }
  };

  // Phase 3 UX: Quick Cash Size Chips ($100 - $10,000)
  const handleQuickCashChip = (cashDollars: number) => {
    if (price <= 0) return;
    const baseQty = (cashDollars / price).toFixed(4);
    setInputAmount(baseQty);
    soundService.playClick();
  };

  // Phase 3 UX: Institutional Global Keyboard Hotkeys Engine
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowHotkeysModal((prev) => !prev);
      } else if (e.key === 'b' || e.key === 'B') {
        soundService.playClick();
        setTradeSide('BUY');
      } else if (e.key === 's' || e.key === 'S') {
        soundService.playClick();
        setTradeSide('SELL');
      } else if (e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        handlePanicFlatten();
      } else if (e.shiftKey && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        soundService.playClick();
        setShowFootprintModal(true);
      } else if (e.key === 'v' || e.key === 'V') {
        soundService.playClick();
        setShowVolumeProfile((prev) => !prev);
      } else if (e.key === 'o' || e.key === 'O') {
        soundService.playClick();
        setShowOnChartOrders((prev) => !prev);
      } else if (e.key === 'p' || e.key === 'P') {
        soundService.playClick();
        setShowBracketTool((prev) => !prev);
      } else if (e.key === 'h' || e.key === 'H') {
        soundService.playClick();
        setShowLiquidityHeatmap((prev) => !prev);
      } else if (e.key === 'z' || e.key === 'Z') {
        soundService.playClick();
        setIsZenMode((prev) => !prev);
      } else if (e.key === '1') {
        handleQuickCashChip(100);
      } else if (e.key === '2') {
        handleQuickCashChip(500);
      } else if (e.key === '3') {
        handleQuickCashChip(1000);
      } else if (e.key === '4') {
        handleQuickCashChip(5000);
      } else if (e.key === '5') {
        handleQuickCashChip(10000);
      } else if (e.key === 'Escape') {
        setShowHotkeysModal(false);
        setShowFootprintModal(false);
        setShowLiquidityHeatmap(false);
        setIsRiskModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [price, currentActivePortOrders]);

  const renderPositionsDock = () => {
    return (
      <div className="flex flex-col h-full bg-surface-card border-t border-line-subtle overflow-hidden">
        {/* Dock Header Tabs */}
        <div className="flex items-center justify-between border-b border-line-subtle bg-surface-elevated px-3 h-9 shrink-0">
          <div className="flex overflow-x-auto custom-scrollbar gap-1">
            {[
              { id: 'OPEN', label: `Open Orders (${currentActivePortOrders.length})` },
              { id: 'HISTORY', label: 'Order Log' },
              { id: 'TRADES', label: 'Fills' },
              { id: 'ASSETS', label: 'Balances' },
              { id: 'TCA', label: 'Execution TCA' },
              { id: 'WHALE', label: 'Whale Flow' },
              { id: 'SOR_ALGO', label: 'SOR Slices' },
              { id: 'HFT_MM', label: 'MM Quotes' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setIsBlotterCollapsed(false);
                }}
                className={`px-3 py-2 text-xs font-medium transition-colors border-b-2 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-accent border-accent font-semibold'
                    : 'text-ink-muted border-transparent hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => fetchBackendPortfolio()}
              className="text-xs text-ink-muted hover:text-ink-primary px-2 py-1 transition-colors flex items-center gap-1.5 shrink-0"
              title="Refresh Portfolio State"
            >
              <i className="fa-solid fa-arrows-rotate text-[11px]" aria-hidden="true"></i>
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                setIsBlotterCollapsed((prev) => !prev);
              }}
              className="text-xs text-ink-muted hover:text-ink-primary px-2 py-1 rounded hover:bg-surface-subtle transition-colors flex items-center gap-1 shrink-0"
              title={isBlotterCollapsed ? 'Expand Orders & Positions Dock' : 'Collapse Dock to Maximize Chart'}
            >
              <i className={`fa-solid ${isBlotterCollapsed ? 'fa-chevron-up' : 'fa-chevron-down'} text-[11px]`} aria-hidden="true"></i>
            </button>
          </div>
        </div>

        {/* Dock Body */}
        {!isBlotterCollapsed && (
        <div className="flex-1 overflow-auto custom-scrollbar min-h-0">
          <table className="w-full text-xs text-left">
            <thead className="text-ink-muted font-medium bg-surface-elevated sticky top-0 text-[11px] border-b border-line-subtle z-10">
              {activeTab === 'TCA' ? (
                <tr>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Pair</th>
                  <th className="py-2 px-3">Side</th>
                  <th className="py-2 px-3 text-right">Arrival</th>
                  <th className="py-2 px-3 text-right">Executed</th>
                  <th className="py-2 px-3 text-right">Slippage</th>
                  <th className="py-2 px-3 text-right">Fee</th>
                  <th className="py-2 px-3 text-right">Realized PnL</th>
                </tr>
              ) : activeTab === 'WHALE' ? (
                <tr>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Asset</th>
                  <th className="py-2 px-3">From</th>
                  <th className="py-2 px-3">To</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3 text-right">Notional</th>
                  <th className="py-2 px-3">Flow</th>
                  <th className="py-2 px-3 text-right">Tier</th>
                </tr>
              ) : activeTab === 'SOR_ALGO' ? (
                <tr>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Algo / Pair</th>
                  <th className="py-2 px-3">Slice</th>
                  <th className="py-2 px-3">Venue</th>
                  <th className="py-2 px-3">Side</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3 text-right">Exec Price</th>
                  <th className="py-2 px-3 text-right">Slippage</th>
                  <th className="py-2 px-3 text-right">Status</th>
                </tr>
              ) : activeTab === 'HFT_MM' ? (
                <tr>
                  <th className="py-2 px-3">Level</th>
                  <th className="py-2 px-3 text-right text-emerald-400">Bid Price</th>
                  <th className="py-2 px-3 text-right text-emerald-400">Bid Size</th>
                  <th className="py-2 px-3 text-center">Reservation R(s,q)</th>
                  <th className="py-2 px-3 text-left text-rose-400">Ask Price</th>
                  <th className="py-2 px-3 text-right text-rose-400">Ask Size</th>
                  <th className="py-2 px-3 text-right">Spread</th>
                  <th className="py-2 px-3 text-right">Fill Prob</th>
                </tr>
              ) : (
                <tr>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Pair</th>
                  <th className="py-2 px-3">Side</th>
                  <th className="py-2 px-3 text-right">Price</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3 text-right">Total</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              )}
            </thead>
            <tbody className="text-ink-primary divide-y divide-line-subtle/60 font-mono tabular-nums">
              {activeTab === 'OPEN' && (
                currentActivePortOrders.length > 0 ? (
                  currentActivePortOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-surface-elevated transition-colors">
                      <td className="py-2 px-3 text-ink-muted text-[11px]">{order.date}</td>
                      <td className="py-2 px-3 font-sans font-semibold text-ink-primary">{order.pair}</td>
                      <td className={`py-2 px-3 font-semibold ${order.side === 'Buy' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {order.side}
                      </td>
                      <td className="py-2 px-3 text-right">${Number(order.price).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">{order.amount}</td>
                      <td className="py-2 px-3 text-right">${Number(order.total).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleOrderCancel(order.id)}
                          className="text-rose-400 hover:bg-rose-500/15 border border-rose-500/30 rounded px-2 py-0.5 text-[11px] font-sans font-medium transition-colors"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-6 text-center font-sans text-ink-muted">
                      No active open orders on {symbol}.
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'HISTORY' && (
                dbOpenOrders.length > 0 ? (
                  dbOpenOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-surface-elevated transition-colors">
                      <td className="py-2 px-3 text-ink-muted text-[11px]">{order.date}</td>
                      <td className="py-2 px-3 font-sans font-semibold text-ink-primary">{order.pair}</td>
                      <td className={`py-2 px-3 font-semibold ${order.side === 'Buy' ? 'text-emerald-400' : 'text-rose-400'}`}>{order.side}</td>
                      <td className="py-2 px-3 text-right">${Number(order.price).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">{order.amount}</td>
                      <td className="py-2 px-3 text-right">${Number(order.total).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-ink-muted text-[11px]">{order.status}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-6 text-center font-sans text-ink-muted">
                      Order history is empty.
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'TRADES' && (
                dbTrades.length > 0 ? (
                  dbTrades.map((trade) => (
                    <tr key={trade.id} className="hover:bg-surface-elevated transition-colors">
                      <td className="py-2 px-3 text-ink-muted text-[11px]">{trade.date}</td>
                      <td className="py-2 px-3 font-sans font-semibold text-ink-primary">{trade.pair}</td>
                      <td className={`py-2 px-3 font-semibold ${trade.side === 'Buy' ? 'text-emerald-400' : 'text-rose-400'}`}>{trade.side}</td>
                      <td className="py-2 px-3 text-right">${Number(trade.price).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">{trade.amount}</td>
                      <td className="py-2 px-3 text-right">${Number(trade.total).toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-emerald-400 text-[11px] font-semibold">Filled</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-6 text-center font-sans text-ink-muted">
                      No trade fills logged yet.
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'ASSETS' && (
                dbBalances.length > 0 ? (
                  dbBalances.map((bal) => (
                    <tr key={bal.symbol} className="hover:bg-surface-elevated transition-colors">
                      <td colSpan={2} className="py-2 px-3 font-sans font-semibold text-ink-primary">
                        {bal.symbol}
                      </td>
                      <td colSpan={2} className="py-2 px-3 text-right text-ink-muted">
                        Avail: <span className="text-ink-primary font-semibold">{bal.available.toLocaleString()}</span>
                      </td>
                      <td colSpan={3} className="py-2 px-3 text-right text-accent font-semibold">
                        Total: {bal.total.toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-6 text-center font-sans text-ink-muted">
                      Zero wallet balances.
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'TCA' && (
                tradeAnalyticsService.getExecutionJournal().length > 0 ? (
                  tradeAnalyticsService.getExecutionJournal().map((item) => (
                    <tr key={item.id} className="hover:bg-surface-elevated transition-colors">
                      <td className="py-2 px-3 text-ink-muted text-[11px]">{item.timeStr || new Date(item.timestamp).toLocaleTimeString()}</td>
                      <td className="py-2 px-3 font-sans font-semibold text-ink-primary">
                        {item.symbol} <span className="text-[11px] font-mono font-normal text-ink-muted">· {item.orderType || 'LIMIT'}</span>
                      </td>
                      <td className={`py-2 px-3 font-semibold ${item.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.side}
                      </td>
                      <td className="py-2 px-3 text-right text-ink-muted">${item.arrivalPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      <td className="py-2 px-3 text-right font-semibold">${item.executedPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      <td className={`py-2 px-3 text-right font-semibold ${item.slippageBps <= 1.0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {item.slippageBps > 0 ? `+${item.slippageBps.toFixed(1)}` : item.slippageBps.toFixed(1)} bps
                      </td>
                      <td className="py-2 px-3 text-right text-ink-muted">${item.feeUsd.toFixed(2)}</td>
                      <td className={`py-2 px-3 text-right font-semibold ${item.realizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.realizedPnlUsd >= 0 ? `+$${item.realizedPnlUsd.toLocaleString()}` : `-$${Math.abs(item.realizedPnlUsd).toLocaleString()}`}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-6 text-center font-sans text-ink-muted">
                      No execution fills logged yet.
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'WHALE' && (
                whaleIntelligenceService.getLiveWhaleTransfers().length > 0 ? (
                  whaleIntelligenceService.getLiveWhaleTransfers().slice(0, 10).map((w) => {
                    const isOutflow = w.direction === 'OUTFLOW_FROM_CEX';
                    const isInflow = w.direction === 'INFLOW_TO_CEX';
                    return (
                      <tr key={w.id} className="hover:bg-surface-elevated transition-colors">
                        <td className="py-2 px-3 text-ink-muted text-[11px]">
                          {new Date(w.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-2 px-3 font-sans font-semibold text-ink-primary">
                          {w.blockchain} <span className="text-ink-muted font-normal">({w.symbol.replace('USDT', '')})</span>
                        </td>
                        <td className="py-2 px-3 text-ink-muted truncate max-w-[140px] font-sans">{w.fromLabel}</td>
                        <td className="py-2 px-3 text-ink-primary truncate max-w-[140px] font-sans">{w.toLabel}</td>
                        <td className="py-2 px-3 text-right font-semibold">{w.amount.toLocaleString()}</td>
                        <td className="py-2 px-3 text-right font-semibold text-accent">${(w.amountUsd / 1e6).toFixed(2)}M</td>
                        <td className={`py-2 px-3 text-[11px] font-semibold ${isOutflow ? 'text-emerald-400' : isInflow ? 'text-rose-400' : 'text-sky-400'}`}>
                          {isOutflow ? 'CEX Out' : isInflow ? 'CEX In' : 'OTC'}
                        </td>
                        <td className={`py-2 px-3 text-right text-[11px] font-semibold ${w.alertLevel === 'MEGA_WHALE' ? 'text-rose-400' : 'text-ink-muted'}`}>
                          {w.alertLevel === 'MEGA_WHALE' ? 'Large' : 'Normal'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="p-6 text-center font-sans text-ink-muted">
                      Connecting to On-Chain Whale Radar...
                    </td>
                  </tr>
                )
              )}

              {activeTab === 'SOR_ALGO' && (
                (() => {
                  const allSlices = smartOrderRoutingService.getParentOrders().flatMap(o =>
                    o.slices.map(s => ({ ...s, algoType: o.algoType, parentSymbol: o.symbol }))
                  );
                  return allSlices.length > 0 ? (
                    allSlices.map((slice) => (
                      <tr key={slice.id} className="hover:bg-surface-elevated transition-colors">
                        <td className="py-2 px-3 text-ink-muted text-[11px]">{new Date(slice.timestamp).toLocaleTimeString()}</td>
                        <td className="py-2 px-3 font-sans font-semibold text-ink-primary">
                          {slice.parentSymbol} <span className="text-[11px] font-mono font-normal text-ink-muted">· {slice.algoType}</span>
                        </td>
                        <td className="py-2 px-3 text-ink-muted">#{slice.sliceNumber}</td>
                        <td className="py-2 px-3 font-medium text-ink-secondary">{slice.venue}</td>
                        <td className={`py-2 px-3 font-semibold ${slice.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {slice.side}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold">{slice.qty.toFixed(4)}</td>
                        <td className="py-2 px-3 text-right text-ink-secondary">
                          {slice.executedPrice > 0 ? `$${slice.executedPrice.toFixed(2)}` : 'Routing...'}
                        </td>
                        <td className={`py-2 px-3 text-right font-semibold ${slice.slippageBps <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {slice.status === 'FILLED' ? `${slice.slippageBps > 0 ? '+' : ''}${slice.slippageBps} bps` : '—'}
                        </td>
                        <td className={`py-2 px-3 text-right text-[11px] font-semibold ${
                          slice.status === 'FILLED' ? 'text-emerald-400' : slice.status === 'IN_FLIGHT' ? 'text-accent' : 'text-ink-muted'
                        }`}>
                          {slice.status}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={9} className="p-6 text-center font-sans text-ink-muted">
                        No active child order slices.
                      </td>
                    </tr>
                  );
                })()
              )}

              {activeTab === 'HFT_MM' && (
                (() => {
                  const mmState = marketMakingService.getState();
                  return mmState.quoteLevels.map((lvl) => (
                    <tr key={lvl.level} className="hover:bg-surface-elevated transition-colors">
                      <td className="py-2 px-3 font-medium text-ink-muted">Level {lvl.level}</td>
                      <td className="py-2 px-3 text-right font-semibold text-emerald-400">${lvl.bidPrice.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-semibold">{lvl.bidSize}</td>
                      <td className="py-2 px-3 text-center text-ink-secondary">
                        ${mmState.reservationPrice.toFixed(2)} (q: {mmState.inventoryQ > 0 ? '+' : ''}{mmState.inventoryQ})
                      </td>
                      <td className="py-2 px-3 text-left font-semibold text-rose-400">${lvl.askPrice.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-semibold">{lvl.askSize}</td>
                      <td className="py-2 px-3 text-right text-accent">{lvl.halfSpreadBps} bps</td>
                      <td className="py-2 px-3 text-right font-semibold text-ink-secondary">{lvl.fillProbabilityPct}%</td>
                    </tr>
                  ));
                })()
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>
    );
  };

  return (
    <div id="nexus_spot_trading_root" className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-hidden">
      {/* Unified 48px Single-Row Instrument & Workspace Header */}
      <TradingHeaderStatsBar
        symbol={symbol}
        currentPrice={price}
        openPrice={currentTicker ? parseFloat(currentTicker.openPrice) : (candles[0]?.open || price)}
        high24h={currentTicker ? parseFloat(currentTicker.highPrice) : (candles.length > 0 ? Math.max(...candles.slice(-96).map(c => c.high)) : price * 1.05)}
        low24h={currentTicker ? parseFloat(currentTicker.lowPrice) : (candles.length > 0 ? Math.min(...candles.slice(-96).map(c => c.low)) : price * 0.95)}
        volume24h={currentTicker ? parseFloat(currentTicker.volume) : 1845.2}
        quoteVolume24h={currentTicker ? parseFloat(currentTicker.quoteVolume) : 124800000}
        marketType="SPOT"
        onSwitchMarketMode={onSwitchMarketMode}
        onNavigateToView={onNavigateToView}
        currentPreset={workspacePreset}
        onSelectPreset={(p) => {
          setWorkspacePreset(p);
          if (p === 'SCALPER') setRightPanelMode('DOM_LADDER');
          if (p === 'ORDER_FLOW') setRightPanelMode('BOOK');
          if (p === 'ANALYST') {
            setIsBlotterCollapsed(true);
          } else {
            setIsBlotterCollapsed(false);
          }
        }}
        isZenMode={isZenMode}
        onToggleZenMode={() => setIsZenMode(z => !z)}
        onOpenRiskModal={() => setIsRiskModalOpen(true)}
        onBack={onBack}
        onSymbolChange={onSymbolChange}
        marketList={marketList}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Mobile View Switching Tab Bar */}
      <div className="lg:hidden flex items-center justify-between px-2 py-1.5 bg-surface-elevated border-b border-line-subtle shrink-0 z-30 overflow-x-auto no-scrollbar gap-1 text-xs font-medium">
        {(['WORKSPACE', 'CHART', 'BOOK', 'TRADE', 'POSITIONS'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 min-h-[34px] rounded-md transition-colors text-center whitespace-nowrap px-2 ${
              mobileTab === tab
                ? 'bg-accent text-black font-semibold'
                : 'text-ink-muted hover:text-ink-primary bg-surface-card border border-line-subtle'
            }`}
          >
            {tab === 'WORKSPACE' ? 'All' : tab === 'TRADE' ? 'Ticket' : tab === 'POSITIONS' ? `Orders (${currentActivePortOrders.length})` : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Live Market Microstructure & Imbalance Strip */}
      {!isZenMode && (
        <div className="px-1.5 pt-1.5 shrink-0">
          <MarketImbalanceBar
            bids={bids}
            asks={asks}
            currentPrice={price}
            recentTrades={trades}
            isCompact={interfaceDensity === 'COMPACT'}
          />
        </div>
      )}

      {/* High-Density Workspace Grid */}
      <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-1.5 p-1.5">
        {/* LEFT COLUMN: Chart + Docked Positions & Orders */}
        <div className={`flex flex-col ${
          isZenMode
            ? 'lg:col-span-12'
            : workspacePreset === 'ANALYST'
            ? 'lg:col-span-9'
            : workspacePreset === 'SCALPER' || workspacePreset === 'ORDER_FLOW'
            ? 'lg:col-span-7 xl:col-span-8'
            : 'lg:col-span-8 xl:col-span-9'
        } h-full min-h-0 border border-line rounded-lg bg-surface-card overflow-hidden ${
          mobileTab !== 'WORKSPACE' && mobileTab !== 'CHART' && mobileTab !== 'POSITIONS' ? 'hidden lg:flex' : ''
        }`}>
          {/* Chart Header Toolbar */}
          <div className="px-3 py-1.5 border-b border-line-subtle flex justify-between items-center bg-surface-elevated shrink-0 overflow-x-auto no-scrollbar gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-ink-muted hidden sm:block">Interval</span>
              <div className="text-xs text-ink-muted flex space-x-1 shrink-0 font-mono tabular-nums">
                {INTERVALS.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setCurrentInterval(tf)}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      interval === tf ? 'text-black bg-accent font-semibold' : 'hover:text-ink-primary hover:bg-surface-card'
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
                  setShowBracketTool(!showBracketTool);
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
                  setShowOnChartOrders(!showOnChartOrders);
                }}
                className={`text-xs flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap border ${
                  showOnChartOrders
                    ? 'bg-surface-card text-accent border-accent/40'
                    : 'bg-surface-card text-ink-muted border-line-subtle hover:text-ink-primary'
                }`}
                title="Toggle Visual Orders on Chart (O)"
              >
                <span>Orders{currentActivePortOrders.length > 0 ? ` (${currentActivePortOrders.length})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setShowVolumeProfile(!showVolumeProfile);
                }}
                className={`text-xs px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap border ${
                  showVolumeProfile
                    ? 'bg-accent-soft text-accent border-accent/40'
                    : 'bg-surface-card text-ink-muted border-line-subtle hover:text-ink-primary'
                }`}
                title="Toggle Volume Profile (V)"
              >
                VPVR
              </button>

              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setShowFootprintModal(true);
                }}
                className="text-xs px-2.5 py-1 rounded-md bg-surface-card hover:bg-surface-subtle text-emerald-400 border border-line-subtle transition-colors font-medium whitespace-nowrap"
                title="Cluster Footprint & CVD (Shift+O)"
              >
                Footprint
              </button>

              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setShowLiquidityHeatmap(!showLiquidityHeatmap);
                }}
                className={`text-xs px-2.5 py-1 rounded-md transition-colors font-medium whitespace-nowrap border ${
                  showLiquidityHeatmap
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-surface-card text-ink-muted border-line-subtle hover:text-ink-primary'
                }`}
                title="Toggle Liquidity Depth Heatmap (H)"
              >
                Heatmap{liquidityAnalysis.walls.length > 0 ? ` (${liquidityAnalysis.walls.length})` : ''}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowIndicatorMenu(!showIndicatorMenu)}
                  className="text-xs flex items-center gap-1.5 bg-surface-card hover:bg-surface-subtle border border-line-subtle px-2.5 py-1 rounded-md text-ink-secondary hover:text-ink-primary transition-colors font-medium whitespace-nowrap"
                >
                  <i className="fa-solid fa-sliders text-[11px] text-accent" aria-hidden="true"></i>
                  <span>Indicators</span>
                </button>
                {showIndicatorMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-44 bg-surface-card border border-line rounded-lg shadow-2xl z-50 p-2">
                    <div className="text-[11px] font-medium text-ink-muted mb-1.5 px-2">Overlays</div>
                    <div className="space-y-1">
                      {['ma', 'ema', 'bb', 'vol'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleIndicator(k as keyof IndicatorState)}
                          className={`w-full text-left px-2 py-1.5 rounded text-xs flex justify-between items-center ${
                            indicators[k as keyof IndicatorState] ? 'bg-accent-soft text-accent font-semibold' : 'hover:bg-surface-elevated text-ink-secondary'
                          }`}
                        >
                          <span>{k.toUpperCase()}</span>
                          {indicators[k as keyof IndicatorState] && <i className="fa-solid fa-check text-[11px]"></i>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button 
                type="button"
                onClick={() => setIsFocusMode(!isFocusMode)}
                className="text-xs p-1.5 rounded hover:bg-surface-subtle text-ink-muted hover:text-ink-primary transition-colors"
                title="Toggle Expanded View"
              >
                <i className={`fa-solid ${isFocusMode ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>
              </button>
            </div>
          </div>

          {/* Chart Display Area */}
          <div className={`relative w-full ${isFocusMode || mobileTab === 'CHART' || isBlotterCollapsed ? 'h-full flex-1' : 'flex-1 min-h-[380px] lg:min-h-0'} ${mobileTab === 'POSITIONS' ? 'hidden lg:flex' : 'flex'} min-h-0`}>
            {candles.length > 0 ? (
              <ChartComponent
                data={candles}
                indicators={indicators}
                symbol={symbol}
                interval={interval}
                currentPrice={price}
                openOrders={currentActivePortOrders}
                onCancelOrder={handleOrderCancel}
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
              <InstantLoader variant="chart" message="LOADING MARKET DATA" subtext={`Fetching ${symbol} ${interval} Candles`} />
            )}
          </div>

          {/* Docked Positions & Open Orders Panel (Collapsible to maximize chart canvas) */}
          {!isFocusMode && (
            <div className={`${isBlotterCollapsed ? 'h-9 shrink-0' : 'h-[184px] shrink-0'} min-h-0 border-t border-line bg-surface-card ${mobileTab === 'CHART' ? 'hidden lg:flex' : 'flex flex-col'}`}>
              {renderPositionsDock()}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Orderbook / DOM Ladder (Top) + Smart Trade Ticket (Bottom) */}
        <div className={`${
          isZenMode 
            ? 'hidden' 
            : workspacePreset === 'ANALYST' 
            ? 'lg:col-span-3' 
            : workspacePreset === 'SCALPER' || workspacePreset === 'ORDER_FLOW'
            ? 'lg:col-span-5 xl:col-span-4'
            : 'lg:col-span-4 xl:col-span-3'
        } flex flex-col h-full min-h-0 gap-1 ${
          mobileTab !== 'WORKSPACE' && mobileTab !== 'BOOK' && mobileTab !== 'TRADE' ? 'hidden lg:flex' : ''
        }`}>
          
          {/* Top Panel: DOM Ladder OR Classic Order Book OR Liquidity Heatmap */}
          {rightPanelMode === 'HEATMAP' ? (
            <div className={`${
              mobileTab === 'BOOK' ? 'h-full flex-1' : 'h-[50%] lg:h-[48%]'
            } flex flex-col overflow-hidden relative ${
              mobileTab === 'TRADE' ? 'hidden lg:flex' : ''
            }`}>
              <LiquidityHeatmapPanel
                walls={liquidityAnalysis.walls}
                bands={liquidityAnalysis.bands}
                midPrice={price}
                isEmbedded={true}
                onSelectPrice={(p) => setInputPrice(formatSymbolPrice(p))}
                onClose={() => setRightPanelMode('DOM_LADDER')}
              />
            </div>
          ) : rightPanelMode === 'DOM_LADDER' ? (
            <div className={`${
              mobileTab === 'BOOK' ? 'h-full flex-1' : 'h-[50%] lg:h-[48%]'
            } flex flex-col overflow-hidden relative ${
              mobileTab === 'TRADE' ? 'hidden lg:flex' : ''
            }`}>
              <div className="absolute top-2 right-28 z-20 flex gap-1">
                <button
                  type="button"
                  onClick={() => setRightPanelMode('HEATMAP')}
                  className="px-2 py-0.5 rounded bg-surface-card hover:bg-surface-subtle text-sky-400 text-[11px] font-medium border border-line-subtle"
                >
                  Heatmap
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanelMode('BOOK')}
                  className="px-2 py-0.5 rounded bg-surface-card hover:bg-surface-subtle text-ink-secondary text-[11px] font-medium border border-line-subtle"
                >
                  Book
                </button>
              </div>
              <DepthOfMarketLadder
                symbol={symbol}
                currentPrice={price}
                userId={userId}
                onOrderPlaced={fetchBackendPortfolio}
                onOpenRiskModal={() => setIsRiskModalOpen(true)}
              />
            </div>
          ) : (
            <div className={`bg-surface-card border border-line rounded-lg flex flex-col overflow-hidden ${
              mobileTab === 'TRADE'
                ? 'hidden lg:flex lg:h-[40%]'
                : mobileTab === 'BOOK'
                ? 'h-full flex-1'
                : 'h-[50%] lg:h-[48%]'
            }`}>
              <div className="px-3 py-2 border-b border-line-subtle flex justify-between items-center bg-surface-elevated shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-ink-primary">Order Book</span>
                  <div className="flex items-center p-0.5 rounded bg-surface-primary border border-line-subtle text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRightPanelMode('DOM_LADDER')}
                      className="px-1.5 py-0.5 rounded text-ink-muted hover:text-accent transition-colors font-medium"
                    >
                      DOM
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightPanelMode('HEATMAP')}
                      className="px-1.5 py-0.5 rounded text-ink-muted hover:text-sky-400 transition-colors font-medium"
                    >
                      Heatmap
                    </button>
                  </div>
                </div>

                <div className="flex gap-1 text-[11px]">
                  <button type="button" onClick={() => setOrderBookView('ALL')} className={`px-2 py-0.5 rounded font-medium ${orderBookView === 'ALL' ? 'bg-surface-subtle text-ink-primary' : 'text-ink-muted hover:text-ink-primary'}`}>All</button>
                  <button type="button" onClick={() => setOrderBookView('BUYS')} className={`px-2 py-0.5 rounded font-medium ${orderBookView === 'BUYS' ? 'bg-emerald-500/15 text-emerald-400' : 'text-ink-muted hover:text-ink-primary'}`}>Bids</button>
                  <button type="button" onClick={() => setOrderBookView('SELLS')} className={`px-2 py-0.5 rounded font-medium ${orderBookView === 'SELLS' ? 'bg-rose-500/15 text-rose-400' : 'text-ink-muted hover:text-ink-primary'}`}>Asks</button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5 font-mono tabular-nums text-xs custom-scrollbar flex flex-col justify-between">
                {(orderBookView === 'ALL' || orderBookView === 'SELLS') && (
                  <div className="flex flex-col-reverse space-y-0.5 space-y-reverse">
                    {(asks || []).slice(0, orderBookView === 'SELLS' ? 14 : 7).map((a, i) => (
                      <div
                        key={`ask-${i}`}
                        onClick={() => setInputPrice(formatSymbolPrice(a.price))}
                        className="flex justify-between hover:bg-surface-elevated cursor-pointer px-2 py-0.5 relative rounded"
                      >
                        <span className="text-rose-400 font-semibold z-10">${formatSymbolPrice(a.price)}</span>
                        <span className="text-ink-secondary z-10">{a.amount.toFixed(3)}</span>
                        <div className="absolute right-0 top-0 bottom-0 bg-rose-500/15 rounded" style={{ width: `${Math.min(a.amount * 15, 100)}%` }}></div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="py-1.5 my-1 px-2 border-y border-line-subtle bg-surface-elevated rounded flex justify-between items-center text-xs font-semibold text-ink-primary z-20">
                  <span className="text-sm">${formatSymbolPrice(price)}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-sans font-normal text-ink-muted">Bid Pressure</span>
                    <div className="w-16 h-1.5 bg-surface-subtle rounded-full overflow-hidden flex">
                      <div style={{ width: `${sentiment}%` }} className="h-full bg-emerald-500"></div>
                      <div style={{ width: `${100 - sentiment}%` }} className="h-full bg-rose-500"></div>
                    </div>
                  </div>
                </div>

                {(orderBookView === 'ALL' || orderBookView === 'BUYS') && (
                  <div className="space-y-0.5">
                    {(bids || []).slice(0, orderBookView === 'BUYS' ? 14 : 7).map((b, i) => (
                      <div
                        key={`bid-${i}`}
                        onClick={() => setInputPrice(formatSymbolPrice(b.price))}
                        className="flex justify-between hover:bg-surface-elevated cursor-pointer px-2 py-0.5 relative rounded"
                      >
                        <span className="text-emerald-400 font-semibold z-10">${formatSymbolPrice(b.price)}</span>
                        <span className="text-ink-secondary z-10">{b.amount.toFixed(3)}</span>
                        <div className="absolute right-0 top-0 bottom-0 bg-emerald-500/15 rounded" style={{ width: `${Math.min(b.amount * 15, 100)}%` }}></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Instant Smart Order Entry Ticket */}
          <div id="nexus_spot_order_ticket_container" className={`bg-surface-card border border-line rounded-lg p-3 flex flex-col justify-between overflow-y-auto ${
            mobileTab === 'BOOK' ? 'hidden lg:flex lg:flex-1' : 'flex-1'
          }`}>
            <form onSubmit={handleOrderSubmit} className="flex flex-col h-full justify-between space-y-2.5">
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-primary rounded-lg border border-line-subtle">
                  <button
                    type="button"
                    onClick={() => setTradeSide('BUY')}
                    className={`min-h-[36px] rounded-md font-semibold text-xs transition-colors text-center ${
                      tradeSide === 'BUY' ? 'bg-emerald-500 text-black' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Buy {baseAsset}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradeSide('SELL')}
                    className={`min-h-[36px] rounded-md font-semibold text-xs transition-colors text-center ${
                      tradeSide === 'SELL' ? 'bg-rose-500 text-white' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    Sell {baseAsset}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1 text-xs font-medium">
                    {(['STANDARD', 'ICEBERG', 'TWAP'] as OrderAlgoType[]).map((alg) => (
                      <button
                        key={alg}
                        type="button"
                        onClick={() => setAlgoType(alg)}
                        className={`px-2 py-1 rounded transition-colors ${
                          algoType === alg ? 'bg-surface-subtle text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {alg === 'STANDARD' ? 'Standard' : alg === 'ICEBERG' ? 'Iceberg' : 'TWAP'}
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] text-ink-muted font-mono tabular-nums">
                    Avail: {tradeSide === 'BUY' ? `${quoteAvailable.toFixed(2)} USDT` : `${baseAvailable.toFixed(4)} ${baseAsset}`}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setOrderMode('LIMIT')}
                      className={`px-2.5 py-1 rounded-md transition-colors border ${
                        orderMode === 'LIMIT' ? 'bg-accent-soft text-accent border-accent/40 font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Limit
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderMode('MARKET')}
                      className={`px-2.5 py-1 rounded-md transition-colors border ${
                        orderMode === 'MARKET' ? 'bg-accent-soft text-accent border-accent/40 font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      Market
                    </button>
                  </div>

                  {orderMode === 'LIMIT' && (
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-ink-muted">TIF</span>
                      {(['GTC', 'PO', 'IOC'] as TimeInForce[]).map((tif) => (
                        <button
                          key={tif}
                          type="button"
                          onClick={() => setTimeInForce(tif)}
                          className={`px-1.5 py-0.5 text-[11px] rounded font-mono font-medium transition-colors border ${
                            timeInForce === tif
                              ? 'bg-accent text-black border-accent font-semibold'
                              : 'border-line-subtle text-ink-muted hover:text-ink-primary'
                          }`}
                          title={tif === 'PO' ? 'Post-Only: guarantees maker fee' : tif}
                        >
                          {tif === 'PO' ? 'PO' : tif}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-ink-muted">Price</span>
                  <input
                    type="number"
                    step="any"
                    disabled={orderMode === 'MARKET'}
                    value={orderMode === 'MARKET' ? formatSymbolPrice(price) : inputPrice}
                    onChange={(e) => setInputPrice(e.target.value)}
                    className="w-full bg-surface-primary disabled:opacity-50 text-ink-primary font-mono tabular-nums border border-line focus:border-accent outline-none rounded-lg pl-14 pr-14 min-h-[38px] text-xs text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-ink-muted font-mono">USDT</span>
                </div>

                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-ink-muted">Quantity</span>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={inputAmount}
                    onChange={(e) => setInputAmount(e.target.value)}
                    className="w-full bg-surface-primary text-ink-primary font-mono tabular-nums border border-line focus:border-accent outline-none rounded-lg pl-16 pr-14 min-h-[38px] text-xs text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-ink-muted font-mono">{baseAsset}</span>
                </div>

                {algoType === 'ICEBERG' && (
                  <div className="relative animate-fadeIn">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-accent">Visible Clip</span>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.05"
                      value={icebergClipSize}
                      onChange={(e) => setIcebergClipSize(e.target.value)}
                      className="w-full bg-surface-primary text-ink-primary font-mono tabular-nums border border-accent/50 focus:border-accent outline-none rounded-lg pl-24 pr-14 min-h-[38px] text-xs text-right"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-ink-muted font-mono">{baseAsset}</span>
                  </div>
                )}

                {algoType === 'TWAP' && (
                  <div className="flex items-center justify-between p-2 bg-surface-elevated border border-line-subtle rounded-lg text-xs">
                    <span className="text-ink-muted">TWAP Horizon</span>
                    <div className="flex gap-1">
                      {[5, 15, 30, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTwapDurationMinutes(m)}
                          className={`px-2 py-0.5 text-[11px] rounded font-mono font-medium transition-colors ${
                            twapDurationMinutes === m ? 'bg-accent text-black font-semibold' : 'bg-surface-card text-ink-muted hover:text-ink-primary'
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5">
                  {[25, 50, 75, 100].map((percent) => (
                    <button
                      type="button"
                      key={percent}
                      onClick={() => {
                        if (tradeSide === 'BUY') {
                          const op = orderMode === 'LIMIT' ? Number(inputPrice) : price;
                          if (op > 0) {
                            const maxQuote = quoteAvailable * (percent / 100);
                            setInputAmount((maxQuote / op).toFixed(4));
                          }
                        } else {
                          setInputAmount((baseAvailable * (percent / 100)).toFixed(4));
                        }
                      }}
                      className="bg-surface-elevated hover:bg-surface-subtle border border-line-subtle text-[11px] py-1.5 rounded-md font-medium text-ink-muted hover:text-accent transition-colors font-mono tabular-nums"
                    >
                      {percent}%
                    </button>
                  ))}
                </div>

                <ScalperQuickDock
                  currentPrice={price}
                  baseAsset={baseAsset}
                  onSetAmount={(amt) => setInputAmount(amt)}
                  onInstantMarketTrade={handleInstantMarketTrade}
                  onCancelAllOrders={handleCancelAllOrders}
                  onFlattenPosition={handleFlattenPosition}
                  isCompact={interfaceDensity === 'COMPACT'}
                />
              </div>

              <div className="space-y-1.5 pt-1">
                {submitError && (
                  <div className="text-xs text-rose-300 bg-rose-950/40 border border-rose-800/50 px-3 py-2 rounded-md">
                    {submitError}
                  </div>
                )}
                {submitSuccess && (
                  <div className="text-xs text-emerald-300 flex items-center justify-between bg-emerald-950/40 border border-emerald-800/50 px-3 py-2 rounded-md">
                    <span className="truncate">{submitSuccess}</span>
                    {executionLatencyUs && (
                      <span className="font-mono tabular-nums text-[11px] text-emerald-400 shrink-0 ml-2">
                        {executionLatencyUs}µs
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full min-h-[42px] rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60 ${
                    tradeSide === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                      : 'bg-rose-500 hover:bg-rose-400 text-white'
                  }`}
                >
                  <span>
                    {submitting
                      ? 'Submitting Order...'
                      : `${tradeSide === 'BUY' ? 'Buy' : 'Sell'} ${baseAsset} ${algoType !== 'STANDARD' ? `(${algoType})` : ''}`}
                  </span>
                </button>
              </div>
            </form>
          </div>

        </div>

      </div>

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onSaveSuccess={fetchBackendPortfolio} 
      />

      <PreTradeRiskModal
        isOpen={isRiskModalOpen}
        onClose={() => setIsRiskModalOpen(false)}
        userId={userId}
      />

      {/* Phase 3: Footprint & Order Flow Cluster Modal */}
      <FootprintOrderFlowModal
        isOpen={showFootprintModal}
        onClose={() => setShowFootprintModal(false)}
        symbol={symbol}
        currentPrice={price}
        footprintBars={footprintBars}
        onSelectPrice={(p) => setInputPrice(formatSymbolPrice(p))}
      />

      {/* Phase 3: Institutional Keyboard Hotkeys HUD */}
      <KeyboardHotkeysModal
        isOpen={showHotkeysModal}
        onClose={() => setShowHotkeysModal(false)}
      />

      {/* Phase 3: Floating Liquidity Heatmap Drawer if toggled when right panel is not Heatmap */}
      {showLiquidityHeatmap && rightPanelMode !== 'HEATMAP' && (
        <div className="fixed bottom-12 right-6 w-96 max-w-[90vw] h-[480px] z-50 animate-fadeIn shadow-2xl">
          <LiquidityHeatmapPanel
            walls={liquidityAnalysis.walls}
            bands={liquidityAnalysis.bands}
            midPrice={price}
            onSelectPrice={(p) => setInputPrice(formatSymbolPrice(p))}
            onClose={() => setShowLiquidityHeatmap(false)}
          />
        </div>
      )}
    </div>
  );
};
