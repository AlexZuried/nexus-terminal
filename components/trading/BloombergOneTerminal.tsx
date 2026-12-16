import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ChartComponent } from '@/components/chart/ChartComponent';
import { MarketImbalanceBar } from '@/components/orderflow/MarketImbalanceBar';
import { ScalperQuickDock } from '@/components/orderflow/ScalperQuickDock';
import { DepthOfMarketLadder } from '@/components/orderflow/DepthOfMarketLadder';
import { OptionsVolatilitySmileChart } from '@/components/chart/OptionsVolatilitySmileChart';
import { OptionsStrategyPayoffChart } from '@/components/chart/OptionsStrategyPayoffChart';
import { 
  fetchKlines, 
  fetchFuturesKlines, 
  fetch24hrTicker, 
  fetchFuturesTicker, 
  createWebSocket,
  createFuturesWebSocket,
  formatSymbolPrice,
  generateFallbackKlines,
  updateCandlesList
} from '@/services/market/binanceService';
import { 
  generateOptionsChain, 
  generateStrategyPayoff 
} from '@/services/quant/optionsGreeksService';
import { whaleIntelligenceService } from '@/services/quant/whaleIntelligenceService';
import { smartOrderRoutingService } from '@/services/quant/smartOrderRoutingService';
import { soundService } from '@/services/system/soundService';
import { themeService } from '@/services/system/themeService';
import { InstantLoader } from '@/components/common/InstantLoader';
import { BloombergEmsxStudio } from '@/components/quant/BloombergEmsxStudio';
import { BloombergPortStudio } from '@/components/quant/BloombergPortStudio';
import { BloombergAllqStudio } from '@/components/quant/BloombergAllqStudio';
import { BloombergMarsStudio } from '@/components/quant/BloombergMarsStudio';
import { BloombergIbStudio } from '@/components/quant/BloombergIbStudio';
import { institutionalWorkspaceService } from '@/services/system/institutionalWorkspaceService';
import { CandleData, OrderBookItem, Trade, TickerData, STPMode, TimeInForce, OptionChainRow, OptionStrategyType, ViewState, ColorTheme } from '@/types';

export type OneTerminalCockpitTab = 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB';

export interface BloombergOneTerminalProps {
  initialSymbol?: string;
  initialCockpitTab?: OneTerminalCockpitTab;
  onBackToMarkets?: () => void;
  onNavigateToView?: (view: ViewState | string) => void;
}

type TerminalCenterTab = 'CHART' | 'DOM_LADDER' | 'OPTIONS_CHAIN' | 'HEATMAP' | 'STRATEGY_PAYOFF' | 'WHALE_FLOW' | 'SOR_ALGO';
type TerminalBottomTab = 'ORDERS' | 'POSITIONS' | 'GREEKS_RISK' | 'NEWS_WIRE' | 'SYSTEM_LOG';
type TerminalMarketMode = 'SPOT' | 'FUTURES' | 'OPTIONS';

interface TerminalLogItem {
  id: string;
  time: string;
  category: 'EXEC' | 'FEED' | 'RISK' | 'SYS';
  message: string;
  level: 'info' | 'success' | 'warn' | 'error';
}

interface NewsItem {
  id: string;
  time: string;
  source: string;
  headline: string;
  sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  impact: 'HIGH' | 'MED' | 'LOW';
}

const TOP_WATCH_SYMBOLS = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', asset: 'BTC' },
  { symbol: 'ETHUSDT', name: 'Ethereum', asset: 'ETH' },
  { symbol: 'SOLUSDT', name: 'Solana', asset: 'SOL' },
  { symbol: 'BNBUSDT', name: 'BNB Chain', asset: 'BNB' },
  { symbol: 'XRPUSDT', name: 'Ripple', asset: 'XRP' },
  { symbol: 'DOGEUSDT', name: 'Dogecoin', asset: 'DOGE' },
  { symbol: 'AVAXUSDT', name: 'Avalanche', asset: 'AVAX' },
  { symbol: 'SUIUSDT', name: 'Sui Network', asset: 'SUI' },
];

export const BloombergOneTerminal: React.FC<BloombergOneTerminalProps> = ({
  initialSymbol = 'BTCUSDT',
  initialCockpitTab = 'DESK',
  onBackToMarkets,
  onNavigateToView,
}) => {
  // 1. Core State
  const [symbol, setSymbol] = useState<string>(initialSymbol);
  const [cockpitTab, setCockpitTab] = useState<OneTerminalCockpitTab>(initialCockpitTab);
  const [marketMode, setMarketMode] = useState<TerminalMarketMode>('FUTURES');
  const [interval, setInterval] = useState<string>('15m');
  const [activeThemeId, setActiveThemeId] = useState<ColorTheme>(() => themeService.getTheme());
  const [centerTab, setCenterTab] = useState<TerminalCenterTab>('CHART');
  const [bottomTab, setBottomTab] = useState<TerminalBottomTab>('POSITIONS');

  // Sync external cockpit tab & symbol navigation with institutionalWorkspaceService
  useEffect(() => {
    if (initialCockpitTab) {
      setCockpitTab(initialCockpitTab);
    }
  }, [initialCockpitTab]);

  useEffect(() => {
    if (initialSymbol && initialSymbol !== symbol) {
      setSymbol(initialSymbol);
    }
  }, [initialSymbol]);

  useEffect(() => {
    const unsub = institutionalWorkspaceService.subscribe(() => {
      const gSym = institutionalWorkspaceService.getActiveSymbol();
      if (gSym && gSym !== symbol) {
        setSymbol(gSym);
      }
      const cTab = institutionalWorkspaceService.getCockpitTab();
      if (cTab && cTab !== cockpitTab) {
        setCockpitTab(cTab);
      }
    });
    return unsub;
  }, [symbol, cockpitTab]);

  // Global Bloomberg Hotkeys (F1-F4) for Instant Workspace Cockpit Switching
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.key === 'F1') {
        e.preventDefault();
        setCockpitTab('DESK');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: DESK / CHART (F1)');
      } else if (e.key === 'F2') {
        e.preventDefault();
        setCockpitTab('EMSX');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: EMSX BLOTTER (F2)');
      } else if (e.key === 'F3') {
        e.preventDefault();
        setCockpitTab('PORT');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: PORT RISK (F3)');
      } else if (e.key === 'F4') {
        e.preventDefault();
        setCockpitTab('ALLQ');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: ALLQ & RFQ (F4)');
      } else if (e.key === 'F5') {
        e.preventDefault();
        setCockpitTab('MARS');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: MARS MULTI-ASSET RISK & SIMM (F5)');
      } else if (e.key === 'F6') {
        e.preventDefault();
        setCockpitTab('IB');
        soundService.playClick();
        setCommandFeedback('Cockpit Tab: IB DEALER MESH & CHAT-TO-TRADE (F6)');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 2. Market Data State
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [price, setPrice] = useState<number>(64250.0);
  const [ticker, setTicker] = useState<TickerData | null>(null);
  const [orderBook, setOrderBook] = useState<{ bids: OrderBookItem[]; asks: OrderBookItem[] }>({ bids: [], asks: [] });
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // 3. Command Bar (<GO> prompt)
  const [commandInput, setCommandInput] = useState<string>('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);

  // 4. Futures / Order State
  const [leverage, setLeverage] = useState<number>(20);
  const [marginMode, setMarginMode] = useState<'CROSS' | 'ISOLATED'>('CROSS');
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET' | 'STOP_MARKET' | 'TRAILING'>('LIMIT');
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderPrice, setOrderPrice] = useState<string>('');
  const [orderAmount, setOrderAmount] = useState<string>('0.15');
  const [tif, setTif] = useState<TimeInForce>('GTC');
  const [stp, setStp] = useState<STPMode>('CANCEL_TAKER');
  const [tpPrice, setTpPrice] = useState<string>('');
  const [slPrice, setSlPrice] = useState<string>('');
  const [bracketEnabled, setBracketEnabled] = useState<boolean>(false);

  // Active Portfolio Blotter
  const [openOrders, setOpenOrders] = useState<any[]>([
    { id: 'ORD-901', symbol: 'BTCUSDT', side: 'Buy', type: 'Limit', price: 63800.0, amount: '0.25', status: 'Working', time: '14:22:04' },
    { id: 'ORD-902', symbol: 'BTCUSDT', side: 'Sell', type: 'Take Profit', price: 66500.0, amount: '0.15', status: 'Working', time: '14:20:10' },
  ]);

  const [positions, setPositions] = useState<any[]>([
    {
      symbol: 'BTCUSDT',
      side: 'Long',
      size: '0.45 BTC',
      entryPrice: 63950.0,
      markPrice: 64250.0,
      liqPrice: 59120.0,
      margin: 1438.87,
      leverage: 20,
      unrealizedPnl: 135.0,
      roe: 9.38,
      marginRatio: 12.4
    }
  ]);

  // Terminal Execution Logs
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogItem[]>([
    { id: '1', time: '14:28:01', category: 'SYS', message: 'Bloomberg ONE Omni-Engine connected to ultra-low-latency gateways.', level: 'info' },
    { id: '2', time: '14:28:05', category: 'FEED', message: 'L2 Order Book snapshot normalized & imbalance matrix ready.', level: 'success' },
    { id: '3', time: '14:28:12', category: 'RISK', message: 'Pre-Trade Risk Engine: Notional limits ($500k) validated, VaR model OK.', level: 'info' },
  ]);

  // Options State
  const baseAsset = useMemo(() => symbol.replace('USDT', ''), [symbol]);
  const [optionExpiry, setOptionExpiry] = useState<string>('27-SEP-2024');
  const [selectedStrategy, setSelectedStrategy] = useState<OptionStrategyType>('BULL_CALL_SPREAD');
  const [optionChain, setOptionChain] = useState<OptionChainRow[]>([]);

  // News Wire State
  const [newsList] = useState<NewsItem[]>([
    { id: 'n1', time: '14:26', source: 'BLOOMBERG', headline: 'Fed Swaps Price In 88% Odds of 25bps Rate Cut at Upcoming FOMC Meeting', sentiment: 'BULLISH', impact: 'HIGH' },
    { id: 'n2', time: '14:21', source: 'REUTERS', headline: 'U.S. Spot Bitcoin ETFs Log $248M Net Daily Inflows, BlackRock Leads Accumulation', sentiment: 'BULLISH', impact: 'HIGH' },
    { id: 'n3', time: '14:15', source: 'COINDESK', headline: 'Deribit Bitcoin Options Open Interest Crosses $19.2 Billion as Call Skew Steeper', sentiment: 'BULLISH', impact: 'MED' },
    { id: 'n4', time: '13:58', source: 'MACRO_RADAR', headline: 'U.S. 10-Year Treasury Yield Eases to 4.28% Following Dovish Labor Print', sentiment: 'NEUTRAL', impact: 'MED' },
    { id: 'n5', time: '13:42', source: 'CRYPTO_ALERTS', headline: 'Whale Alert: 4,500 BTC Transferred from Coinbase Pro to Cold Custody', sentiment: 'BULLISH', impact: 'MED' }
  ]);

  // WebSocket Ref
  const wsRef = useRef<WebSocket | null>(null);

  // Global Theme Subscription for chart background synchronization
  useEffect(() => {
    const unsub = themeService.subscribe((nextTheme) => {
      setActiveThemeId(nextTheme);
    });
    return unsub;
  }, []);

  const chartColors = useMemo(() => {
    const cfg = themeService.getThemeConfig(activeThemeId);
    return {
      backgroundColor: cfg.primaryBg,
      textColor: '#949eae',
    };
  }, [activeThemeId]);

  // Log message helper
  const addLog = (category: 'EXEC' | 'FEED' | 'RISK' | 'SYS', message: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const time = new Date().toLocaleTimeString();
    setTerminalLogs((prev) => [
      { id: Math.random().toString(36).substr(2, 9), time, category, message, level },
      ...prev.slice(0, 49),
    ]);
  };

  // Generate / refresh option chain
  useEffect(() => {
    if (price > 0) {
      const chain = generateOptionsChain(price, baseAsset, 7);
      setOptionChain(chain);
    }
  }, [baseAsset, price]);

  // Strategy payoff calculation
  const strategyPayoff = useMemo(() => {
    if (!optionChain || optionChain.length === 0) return null;
    return generateStrategyPayoff(selectedStrategy, price, baseAsset, optionChain);
  }, [selectedStrategy, price, baseAsset, optionChain]);

  // Fetch Klines & Ticker Data
  useEffect(() => {
    let isCancelled = false;
    setCandles([]);
    setTrades([]);
    setPrice(0);
    setLoading(true);

    const fetchTickerPromise = marketMode === 'FUTURES'
      ? fetchFuturesTicker()
      : fetch24hrTicker();

    fetchTickerPromise
      .then((tickers) => {
        if (!isCancelled && Array.isArray(tickers)) {
          const tick = tickers.find((t: any) => t.symbol === symbol) || tickers[0];
          if (tick) {
            setTicker(tick);
            const p = parseFloat(tick.lastPrice);
            if (p > 0) {
              setPrice((prev) => (prev > 0 ? prev : p));
              setOrderPrice((prev) => prev || p.toString());
            }
          }
        }
      })
      .catch((err) => console.warn('Ticker fetch error', err));

    const connectStream = (seedCandle?: CandleData) => {
      if (isCancelled) return;
      const tradeStream = marketMode === 'FUTURES'
        ? `${symbol.toLowerCase()}@aggTrade`
        : `${symbol.toLowerCase()}@trade`;
      const streams = [
        `${symbol.toLowerCase()}@kline_${interval}`,
        tradeStream,
        `${symbol.toLowerCase()}@depth20@100ms`,
      ];

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const wsCreator = marketMode === 'FUTURES' ? createFuturesWebSocket : createWebSocket;
      try {
        wsRef.current = wsCreator(streams, (data) => {
          if (isCancelled) return;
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
            setCandles((prev) => updateCandlesList(prev, newCandle));
          } else if (data.e === 'trade' || data.e === 'aggTrade') {
            const newTrade: Trade = {
              id: data.t ?? data.a,
              price: parseFloat(data.p),
              amount: parseFloat(data.q),
              time: data.T,
              isBuyerMaker: data.m,
            };
            if (isFinite(newTrade.price) && newTrade.price > 0) {
              setPrice(newTrade.price);
            }
            setTrades((prev) => [newTrade, ...(prev || []).slice(0, 25)]);
          } else if (data.bids && data.asks) {
            const mappedBids = (data.bids || []).slice(0, 15).map((b: any) => ({
              price: parseFloat(b[0]),
              amount: parseFloat(b[1]),
              total: parseFloat(b[0]) * parseFloat(b[1]),
            }));
            const mappedAsks = (data.asks || []).slice(0, 15).map((a: any) => ({
              price: parseFloat(a[0]),
              amount: parseFloat(a[1]),
              total: parseFloat(a[0]) * parseFloat(a[1]),
            }));
            setOrderBook({ bids: mappedBids, asks: mappedAsks });
          }
        }, seedCandle);
      } catch (e) {
        console.warn('WS Init caught', e);
      }
    };

    const fetchKlinesPromise = marketMode === 'FUTURES'
      ? fetchFuturesKlines(symbol, interval)
      : fetchKlines(symbol, interval);

    fetchKlinesPromise
      .then((data) => {
        if (isCancelled) return;
        const resolved = Array.isArray(data) && data.length > 0 ? data : generateFallbackKlines(symbol, interval, 300);
        setCandles(resolved);
        const lastCandle = resolved[resolved.length - 1];
        setPrice(lastCandle.close);
        setOrderPrice(lastCandle.close.toString());
        setLoading(false);
        addLog('FEED', `${symbol} ${marketMode} chart data synchronized`, 'success');
        connectStream(lastCandle);
      })
      .catch((err) => {
        console.warn('Klines fetch error', err);
        if (isCancelled) return;
        const fallback = generateFallbackKlines(symbol, interval, 300);
        setCandles(fallback);
        const lastCandle = fallback[fallback.length - 1];
        setPrice(lastCandle.close);
        setOrderPrice(lastCandle.close.toString());
        setLoading(false);
        connectStream(lastCandle);
      });

    return () => {
      isCancelled = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [symbol, marketMode, interval]);

  // Command Execution Handler (<GO> Bar)
  const handleExecuteCommand = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;

    soundService.playClick();
    const cmd = raw.toUpperCase().replace('<GO>', '').trim();
    setCommandHistory((prev) => [raw, ...prev.slice(0, 19)]);
    setCommandInput('');

    // Command Dispatcher
    const parts = cmd.split(' ');
    const firstWord = parts[0];

    // Symbol Switch (e.g. BTC, ETH, SOL, BTCUSDT)
    const matchedWatch = TOP_WATCH_SYMBOLS.find(
      (s) => s.asset === firstWord || s.symbol === firstWord || s.symbol === `${firstWord}USDT`
    );
    if (matchedWatch) {
      setSymbol(matchedWatch.symbol);
      institutionalWorkspaceService.setActiveSymbol(matchedWatch.symbol);
      setCommandFeedback(`Switched underlying to ${matchedWatch.symbol}`);
      addLog('EXEC', `Switched active instrument to ${matchedWatch.symbol}`, 'success');
      return;
    }

    // Market Switch: SPOT, FUTURES, PERP, OPTIONS, MULTI, ALGO
    if (['MULTI', 'MULTICHART', 'TILES', 'SPLIT'].includes(cmd)) {
      if (onNavigateToView) onNavigateToView(ViewState.MULTI_CHART);
      setCommandFeedback('Navigating to MULTI-CHART MATRIX');
      addLog('SYS', 'Command dispatched: Open Multi-Chart Matrix', 'info');
      return;
    }
    if (['ALGO', 'BOTS', 'STRATEGY', 'BACKTEST', 'QUANT'].includes(cmd)) {
      if (onNavigateToView) onNavigateToView(ViewState.ALGO_BOTS);
      setCommandFeedback('Navigating to ALGO STRATEGY LAB & BACKTESTER');
      addLog('SYS', 'Command dispatched: Open Algo Strategy Lab', 'info');
      return;
    }
    if (['SPOT', 'CASH'].includes(cmd)) {
      setMarketMode('SPOT');
      setCommandFeedback('Mode switched to SPOT MARKET');
      addLog('SYS', 'Switched engine mode to SPOT CASH', 'info');
      return;
    }
    if (['FUTURES', 'PERP', 'PERPETUAL', 'SWAP'].includes(cmd)) {
      setMarketMode('FUTURES');
      setCommandFeedback('Mode switched to FUTURES PERPETUAL');
      addLog('SYS', 'Switched engine mode to FUTURES PERPETUAL', 'info');
      return;
    }
    if (['OPTIONS', 'GREEKS', 'CHAIN'].includes(cmd)) {
      setMarketMode('OPTIONS');
      setCenterTab('OPTIONS_CHAIN');
      setCommandFeedback('Mode switched to OPTIONS GREEKS ARENA');
      addLog('SYS', 'Switched engine mode to OPTIONS GREEKS', 'info');
      return;
    }

    // View Switching: CHART, DOM, HEATMAP, FOOTPRINT, PAYOFF
    if (['CHART', 'GRAPH'].includes(cmd)) {
      setCenterTab('CHART');
      setCommandFeedback('Display switched to PRO CHART');
      return;
    }
    if (['DOM', 'LADDER', 'BOOK'].includes(cmd)) {
      setCenterTab('DOM_LADDER');
      setCommandFeedback('Display switched to DOM LADDER');
      return;
    }
    if (['HEATMAP', 'LIQUIDITY'].includes(cmd)) {
      setCenterTab('HEATMAP');
      setCommandFeedback('Display switched to LIQUIDITY HEATMAP');
      return;
    }
    if (['PAYOFF', 'CURVE'].includes(cmd)) {
      setCenterTab('STRATEGY_PAYOFF');
      setCommandFeedback('Display switched to STRATEGY PAYOFF');
      return;
    }
    if (['STATARB', 'PAIRS', 'COINT'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.STAT_ARB);
      }
      setCommandFeedback('Opening Quantitative StatArb Pairs Lab');
      return;
    }
    if (['SOR', 'ALGO', 'TWAP', 'VWAP', 'ROUTER'].includes(cmd)) {
      setCenterTab('SOR_ALGO');
      setCommandFeedback('Display switched to SMART ORDER ROUTER & ALGO SUITE');
      return;
    }
    if (['VOL', 'SURFACE', 'SKEW', 'VRP', 'GREEKS'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.VOL_SURFACE);
      }
      setCommandFeedback('Opening 3D Volatility Surface & Greeks Lab');
      return;
    }
    if (['PRIME', 'MARGIN', 'COLLATERAL', 'CUSTODY'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.PRIME_BROKER);
      }
      setCommandFeedback('Opening Institutional Prime Brokerage & Collateral Pool');
      return;
    }
    if (['MM', 'MARKETMAKING', 'AVELLANEDA', 'QUOTES', 'VPIN'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.MARKET_MAKING);
      }
      setCommandFeedback('Opening HFT Market Making & Avellaneda-Stoikov Lab');
      return;
    }
    if (['BASIS', 'CARRY', 'CASHANDCARRY', 'CONTANGO', 'YIELD'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.BASIS_ARBITRAGE);
      }
      setCommandFeedback('Opening Quantitative Basis Arbitrage & Carry Lab');
      return;
    }
    if (['CORR', 'CORRELATION', 'PCA', 'EIGEN', 'FACTORS', 'HEATMAP'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.CORRELATION_PCA);
      }
      setCommandFeedback('Opening Cross-Asset Correlation Matrix & PCA Studio');
      return;
    }
    if (['DARKPOOL', 'DARK_POOL', 'RFQ', 'CROSS', 'ALMGREN', 'BLOCK', 'OTC_RFQ', 'DARK'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.DARK_POOL);
      }
      setCommandFeedback('Opening Institutional Dark Pool, Crossing Network & Bilateral RFQ Studio');
      return;
    }
    if (['MEV', 'FLASHLOAN', 'FLASHLARGE', 'TRIANGLE', 'BELLMAN', 'CEXDEX', 'ARBITRAGE', 'SANDWICH'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.MEV_ARBITRAGE);
      }
      setCommandFeedback('Opening Cross-DEX Triangulation, Flash Loan & MEV Arbitrage Radar');
      return;
    }
    if (['STRUCTURED', 'VAULT', 'SHARKFIN', 'PPN', 'WHEEL', 'EXOTIC', 'BARRIER'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.STRUCTURED_PRODUCTS);
      }
      setCommandFeedback('Opening Institutional Structured Products & Exotic Vaults Lab');
      return;
    }
    if (['CLMM', 'UNIV3', 'UNIV4', 'LIQUIDITY', 'IMPERMANENT', 'HEDGELP', 'TICK', 'CONCENTRATED'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.CLMM_STUDIO);
      }
      setCommandFeedback('Opening CLMM & Delta-Neutral Concentrated LP Studio');
      return;
    }
    if (['IRS', 'FIXEDINCOME', 'YIELD', 'STAKING', 'PENDLE', 'PTYT', 'SWAPRATE', 'NELSONSIEGEL', 'FIXED_INCOME'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.FIXED_INCOME_IRS);
      }
      setCommandFeedback('Opening Fixed Income, Staking Yield Curve & IRS Studio');
      return;
    }
    if (['CDS', 'XVA', 'CVA', 'DVA', 'FVA', 'PFE', 'CRDX', 'HAZARD', 'COUNTERPARTY', 'CREDIT'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.CDS_XVA_STUDIO);
      }
      setCommandFeedback('Opening Credit Default Swaps (CDS) & XVA Valuation Studio');
      return;
    }
    if (['RWA', 'REPO', 'TBILL', 'BUIDL', 'OUSG', 'USDY', 'SOFR', 'REVERSE', 'HAIRCUT', 'TRIPARTY'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.RWA_REPO_STUDIO);
      }
      setCommandFeedback('Opening Real-World Assets (RWA), Tokenized Treasuries & Tri-Party Repo Studio');
      return;
    }
    if (['CLEAR', 'CCP', 'COMPRESS', 'WATERFALL', 'NOVATE', 'CLEARING', 'MARGIN CALL', 'TRIOPTIMA'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.CLEARING_HOUSE);
      }
      setCommandFeedback('Opening Clearing House, CCP Netting & Multilateral Compression Studio');
      return;
    }
    if (['SETTLE', 'DVP', 'PVP', 'INTENT', 'SOLVER', 'FINALITY', 'ATOMIC', 'FILLER', 'BATCH'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.ATOMIC_SETTLEMENT);
      }
      setCommandFeedback('Opening Cross-Chain Atomic Settlement, Intent Solvers & DvP Mesh Studio');
      return;
    }
    if (['MPC', 'POR', 'CUSTODY', 'VAULT', 'RESERVES', 'SOLVENCY', 'MERKLE', 'QUORUM', 'ENCLAVE', 'TIMELOCK'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.MPC_CUSTODY);
      }
      setCommandFeedback('Opening MPC Threshold Custody, Policy Co-Signing & Proof of Reserves Studio');
      return;
    }
    if (['COLLATERAL', 'CROSSMARGIN', 'MOBILITY', 'REHYPOTHECATE', 'HAIRCUT', 'MARGINOPT', 'XMARGIN'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.REAL_TIME_COLLATERAL);
      }
      setCommandFeedback('Opening Real-Time Cross-Margin Optimizer & Collateral Mobility Mesh');
      return;
    }
    if (['FIX', 'DROPPY', 'DROPCOPY', 'ITCH', 'OUCH', 'GATEWAY', 'TAGS', 'FIXLOG', 'SESSION'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.FIX_ORC_ENGINE);
      }
      setCommandFeedback('Opening FIX 4.4/5.0SP2 Protocol Gateway, Drop-Copy & ITCH Market Data Engine');
      return;
    }
    if (['FPGA', 'COLO', 'COLOCATION', 'LATENCY', 'EFVI', 'DPDK', 'PTP', 'HARDWARE', 'NANOSECOND', 'MICROWAVE', 'ALVEO'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.FPGA_ACCELERATION);
      }
      setCommandFeedback('Opening FPGA Hardware Acceleration, Kernel-Bypass & Colocation Mesh');
      return;
    }
    if (['PTBB', 'BASKET', 'BASKETS', 'PT', 'LIST', 'AUCTION'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.PORTFOLIO_TRADING);
      }
      setCommandFeedback('Opening Bloomberg PTBB Portfolio Trading & Multi-Asset Basket Auction Studio');
      return;
    }
    if (['AIEX', 'AUTOX', 'AUTO-X', 'NOTOUCH', 'NO-TOUCH', 'TAKE', 'SEEK', 'PROVIDE'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.AIEX_ENGINE);
      }
      setCommandFeedback('Opening AiEX Automated Intelligent Execution Engine (Tradeweb / Auto-X)');
      return;
    }
    if (['EMSX', 'BLOTTER', 'STAGED', 'SLICES', 'EXECUTION', 'TCA', 'PARENT', 'VWAP', 'TWAP', 'BROKER'].includes(cmd)) {
      setCockpitTab('EMSX');
      setCommandFeedback('Active Cockpit: Bloomberg EMSX Execution Management System & Algorithmic Blotter (F2)');
      addLog('SYS', 'Cockpit switched to EMSX Execution Blotter', 'info');
      soundService.playClick();
      return;
    }
    if (['PORT', 'PORTFOLIO', 'BRINSON', 'ATTRIBUTION', 'ATTR', 'FACTORS', 'BARRA', 'VAR', 'CVAR', 'STRESS', 'SCENARIO', 'REBALANCE', 'OPTIMIZE'].includes(cmd)) {
      setCockpitTab('PORT');
      setCommandFeedback('Active Cockpit: Bloomberg PORT: Portfolio & Risk Analytics (Brinson Attribution, Barra Factors, VaR) (F3)');
      addLog('SYS', 'Cockpit switched to PORT Portfolio & Risk Analytics', 'info');
      soundService.playClick();
      return;
    }
    if (['MARS', 'XVA', 'SIMM', 'GREEKS', 'WHATIF', 'STRESS'].includes(cmd)) {
      setCockpitTab('MARS');
      setCommandFeedback('Active Cockpit: Bloomberg MARS: Multi-Asset Risk & Enterprise ISDA SIMM Engine (F5)');
      addLog('SYS', 'Cockpit switched to MARS Multi-Asset Risk', 'info');
      soundService.playClick();
      return;
    }
    if (['ALLQ', 'CBBT', 'BVAL', 'AXES', 'AXE', 'IOI', 'RUNS', 'RUNSHEET', 'QUOTES', 'RFQ', 'RFQS'].includes(cmd)) {
      setCockpitTab('ALLQ');
      setCommandFeedback('Active Cockpit: Bloomberg ALLQ: All Quotes, Dealer Axes & BVAL Evaluated Pricing Hub (F4)');
      addLog('SYS', 'Cockpit switched to ALLQ Multi-Dealer Hub', 'info');
      soundService.playClick();
      return;
    }
    if (['DESK', 'MAIN', 'CHART', 'ORDERBOOK', 'TERMINAL', 'LADDER'].includes(cmd)) {
      setCockpitTab('DESK');
      setCommandFeedback('Active Cockpit: Bloomberg ONE Trading Desk & Market Engine (F1)');
      addLog('SYS', 'Cockpit switched to ONE Trading Desk', 'info');
      soundService.playClick();
      return;
    }
    if (['IB'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.DARK_POOL);
      }
      setCommandFeedback('Opening Instant Bloomberg (IB): Institutional Bilateral RFQ & Chat');
      return;
    }
    if (['OMON'].includes(cmd)) {
      setMarketMode('OPTIONS');
      setCommandFeedback(`Opening OMON: Options Volatility Smile & Greeks Monitor for ${symbol}`);
      return;
    }
    if (['GIP', 'HP'].includes(cmd)) {
      setMarketMode('SPOT');
      setCommandFeedback(`Opening GIP / HP: Intraday Tick & Price History for ${symbol}`);
      return;
    }
    if (['DES'].includes(cmd)) {
      setCommandFeedback(`DES <GO>: ${symbol} • Market Cap: Tier-1 Institutional Asset • Margin: Portfolio 125x • Clearing: Multilateral CCP`);
      return;
    }
    if (['WALLET', 'BALANCES', 'TREASURY', 'FUNDS', 'DEPOSIT', 'WITHDRAW'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.WALLET);
      }
      setCommandFeedback('Opening Institutional Treasury, Wallet & Balances');
      return;
    }
    if (['PROFILE', 'SECURITY', 'APIKEY', 'VIP', 'KYC', 'SETTINGS', 'USER'].includes(cmd)) {
      if (onNavigateToView) {
        onNavigateToView(ViewState.PROFILE);
      }
      setCommandFeedback('Opening Institutional Profile, VIP & Security Suite');
      return;
    }

    // Global Workspace Theme Commands
    if (['AMBER', 'BLOOMBERG', 'THEME AMBER'].includes(cmd)) {
      themeService.setTheme('BLOOMBERG_AMBER');
      setCommandFeedback('Global terminal theme set to Terminal Amber');
      return;
    }
    if (['OBSIDIAN', 'OLED', 'THEME OBSIDIAN'].includes(cmd)) {
      themeService.setTheme('OLED_BLACK');
      setCommandFeedback('Global terminal theme set to OLED Obsidian');
      return;
    }
    if (['NAVY', 'MIDNIGHT', 'THEME NAVY'].includes(cmd)) {
      themeService.setTheme('MIDNIGHT_NAVY');
      setCommandFeedback('Global terminal theme set to Midnight Navy');
      return;
    }
    if (['SLATE', 'DEFAULT', 'THEME DEFAULT'].includes(cmd)) {
      themeService.setTheme('BINANCE_DARK');
      setCommandFeedback('Global terminal theme set to Exchange Slate');
      return;
    }

    // Quick Order Commands: e.g. BUY 0.25, SELL 0.5, FLATTEN
    if (firstWord === 'BUY' || firstWord === 'LONG') {
      const amt = parts[1] || orderAmount || '0.1';
      const p = parts[2] ? parseFloat(parts[2]) : price;
      handlePlaceOrder('Buy', amt, p);
      setCommandFeedback(`ORDER SENT: BUY ${amt} ${baseAsset} @ $${p}`);
      return;
    }
    if (firstWord === 'SELL' || firstWord === 'SHORT') {
      const amt = parts[1] || orderAmount || '0.1';
      const p = parts[2] ? parseFloat(parts[2]) : price;
      handlePlaceOrder('Sell', amt, p);
      setCommandFeedback(`ORDER SENT: SELL ${amt} ${baseAsset} @ $${p}`);
      return;
    }
    if (['FLATTEN', 'CLOSE ALL', 'PANIC'].includes(cmd)) {
      handleFlattenAll();
      setCommandFeedback('EMERGENCY: ALL POSITIONS FLATTENED AT MARKET');
      return;
    }

    if (cmd === 'HELP') {
      setCommandFeedback('CMDS: BTC, ETH, SOL | SPOT, PERP, OPTIONS | CHART, DOM, PAYOFF | BUY <qty>, SELL <qty>, FLATTEN');
      return;
    }

    setCommandFeedback(`Unrecognized command "${raw}". Type HELP <GO> for cheat sheet.`);
    soundService.playError();
  };

  // Order Placement
  const handlePlaceOrder = (side: 'Buy' | 'Sell', amt: string, p: number) => {
    soundService.playOrderPlaced();
    const newOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      symbol,
      side,
      type: orderType,
      price: p,
      amount: amt,
      status: 'Filled',
      time: new Date().toLocaleTimeString(),
    };
    setOpenOrders((prev) => [newOrder, ...prev]);
    addLog('EXEC', `${side.toUpperCase()} ${amt} ${symbol} @ $${p.toLocaleString()} filled`, 'success');

    // If Futures, update simulated position
    if (marketMode === 'FUTURES') {
      const numAmt = parseFloat(amt) || 0.1;
      const isBuy = side === 'Buy';
      const newPos = {
        symbol,
        side: isBuy ? 'Long' : 'Short',
        size: `${amt} ${baseAsset}`,
        entryPrice: p,
        markPrice: price,
        liqPrice: isBuy ? p * (1 - 0.85 / leverage) : p * (1 + 0.85 / leverage),
        margin: (p * numAmt) / leverage,
        leverage,
        unrealizedPnl: 0,
        roe: 0.0,
        marginRatio: 8.5,
      };
      setPositions((prev) => [newPos, ...prev.filter((pos) => pos.symbol !== symbol)]);
    }
  };

  // Emergency Flatten
  const handleFlattenAll = () => {
    soundService.playEmergency();
    setPositions([]);
    setOpenOrders((prev) => prev.filter((o) => o.status !== 'Working'));
    addLog('RISK', 'ALL OPEN ORDERS CANCELLED & POSITIONS FLATTENED AT MARKET', 'warn');
  };

  // Cancel Order
  const handleCancelOrder = (orderId: string) => {
    soundService.playClick();
    setOpenOrders((prev) => prev.filter((o) => o.id !== orderId));
    addLog('EXEC', `Order ${orderId} cancelled`, 'info');
  };

  // Options Greeks Calculations for Total Portfolio
  const portfolioGreeks = useMemo(() => {
    return {
      netDelta: '+0.38',
      netGamma: '+0.0014',
      netVega: '+48.20',
      netTheta: '-18.50',
      ivAtm: '52.4%',
      pcr: '0.82',
    };
  }, []);

  return (
    <div className="h-full min-h-0 bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden">
      {/* 1. Unified Cockpit Control Strip & <GO> Command Bar */}
      <header className="shrink-0 border-b border-line bg-surface-elevated px-3 py-2 flex flex-col gap-1.5 z-30">
        {/* Row A: Market Mode, Cockpit Tabs, <GO> Prompt, Active Price & Flatten */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 shrink-0">
            {onBackToMarkets && (
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  onBackToMarkets();
                }}
                className="px-2 min-h-[32px] rounded-md bg-surface-primary border border-line-subtle text-ink-muted hover:text-ink-primary text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                title="Back to Markets Watchlist"
              >
                <i className="fa-solid fa-arrow-left text-[10px]" aria-hidden="true"></i>
                <span className="hidden sm:inline">Markets</span>
              </button>
            )}

            {/* Market Mode Segmented Toggle */}
            <div className="flex items-center rounded-md p-0.5 border border-line-subtle bg-surface-primary">
              {(['SPOT', 'FUTURES', 'OPTIONS'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setMarketMode(mode);
                    if (mode === 'OPTIONS') setCenterTab('OPTIONS_CHAIN');
                    addLog('SYS', `Mode switched to ${mode}`, 'info');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                    marketMode === mode
                      ? 'bg-surface-card text-accent font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {mode === 'SPOT' ? 'Spot' : mode === 'FUTURES' ? 'Perp 20x' : 'Options'}
                </button>
              ))}
            </div>
          </div>

          {/* Cockpit Module Switcher (DESK / EMSX / PORT / ALLQ / MARS / IB) */}
          <div className="hidden lg:flex items-center rounded-md p-0.5 border border-line-subtle bg-surface-primary gap-0.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'DESK' as const, label: 'Desk', hotkey: 'F1', icon: 'fa-chart-candlestick' },
              { id: 'EMSX' as const, label: 'EMSX', hotkey: 'F2', icon: 'fa-table-list' },
              { id: 'PORT' as const, label: 'Port', hotkey: 'F3', icon: 'fa-chart-pie' },
              { id: 'ALLQ' as const, label: 'AllQ', hotkey: 'F4', icon: 'fa-receipt' },
              { id: 'MARS' as const, label: 'MARS', hotkey: 'F5', icon: 'fa-atom' },
              { id: 'IB' as const, label: 'IB Chat', hotkey: 'F6', icon: 'fa-comments' },
            ].map((tab) => {
              const isActive = cockpitTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setCockpitTab(tab.id);
                    setCommandFeedback(`Cockpit switched to ${tab.label} (${tab.hotkey})`);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-accent text-black font-semibold'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} text-[10px]`} aria-hidden="true"></i>
                  <span>{tab.label}</span>
                  <span className={`text-[10px] font-mono ${isActive ? 'text-black/70' : 'text-ink-muted/60'}`}>
                    {tab.hotkey}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive <GO> Command Bar */}
          <form onSubmit={handleExecuteCommand} className="flex-1 min-w-[240px] max-w-lg flex items-center">
            <div className="w-full flex items-center gap-2 px-2.5 py-1 rounded-md border border-line bg-surface-primary focus-within:border-accent font-mono text-xs transition-colors">
              <span className="text-accent font-semibold select-none">CMD&gt;</span>
              <input
                ref={commandInputRef}
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="BTC <GO>, BUY 0.25, PERP, DOM, HELP"
                className="flex-1 bg-transparent text-ink-primary placeholder-ink-muted focus:outline-none text-xs"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded font-semibold text-[11px] bg-accent text-black hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                &lt;GO&gt;
              </button>
            </div>
          </form>

          {/* Active Quote & Emergency Flatten */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-baseline gap-2 font-mono tabular-nums text-xs">
              <span className="font-semibold text-ink-primary">{symbol}</span>
              <span className={`font-bold ${ticker && parseFloat(ticker.priceChangePercent) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ${formatSymbolPrice(price)}
                {ticker && ` (${parseFloat(ticker.priceChangePercent) >= 0 ? '+' : ''}${parseFloat(ticker.priceChangePercent).toFixed(2)}%)`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleFlattenAll}
              className="px-2.5 min-h-[32px] bg-rose-500/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/35 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="Close all positions and cancel working orders immediately"
            >
              <i className="fa-solid fa-triangle-exclamation text-[11px]" aria-hidden="true"></i>
              <span>Flatten</span>
            </button>
          </div>
        </div>

        {/* Row B: Command Feedback or Macro Context + Quick Function Jumps */}
        <div className="flex items-center justify-between gap-4 text-[11px] font-mono py-1 px-2 rounded bg-surface-primary border border-line-subtle overflow-x-auto no-scrollbar">
          {commandFeedback ? (
            <div className="flex items-center gap-2 font-medium text-accent whitespace-nowrap">
              <i className="fa-solid fa-circle-info text-[11px]" aria-hidden="true"></i>
              <span>{commandFeedback}</span>
              <button
                type="button"
                onClick={() => setCommandFeedback(null)}
                className="ml-1 text-ink-muted hover:text-ink-primary px-1"
                aria-label="Dismiss feedback"
              >
                ×
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 whitespace-nowrap text-ink-muted tabular-nums">
              <span>
                DXY <strong className="text-ink-primary">103.82</strong>{' '}
                <span className="text-emerald-400">(-0.14%)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                US 10Y <strong className="text-ink-primary">4.28%</strong>{' '}
                <span className="text-emerald-400">(-2bps)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Crypto Cap <strong className="text-ink-primary">$2.48T</strong>{' '}
                <span className="text-emerald-400">(+2.3%)</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                BTC Dom <strong className="text-accent">54.8%</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Options PCR <strong className="text-emerald-400">0.82</strong>
              </span>
            </div>
          )}

          {/* Quick Function Shortcuts (No static sector badges) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {[
              { label: 'OMON', cmd: 'OMON' },
              { label: 'DES', cmd: 'DES' },
              { label: 'PTBB', cmd: 'PTBB' },
              { label: 'AiEX', cmd: 'AIEX' },
            ].map((fn) => (
              <button
                key={fn.cmd}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  if (fn.cmd === 'PTBB' && onNavigateToView) onNavigateToView(ViewState.PORTFOLIO_TRADING);
                  else if (fn.cmd === 'AIEX' && onNavigateToView) onNavigateToView(ViewState.AIEX_ENGINE);
                  else if (fn.cmd === 'OMON') {
                    setMarketMode('OPTIONS');
                    setCenterTab('OPTIONS_CHAIN');
                    setCockpitTab('DESK');
                  } else if (fn.cmd === 'DES') {
                    setCommandFeedback(`DES <GO>: ${symbol} · Portfolio Margin up to 125x · Multilateral Clearing`);
                  }
                }}
                className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-accent border border-line-subtle transition-colors whitespace-nowrap"
              >
                {fn.label} &lt;GO&gt;
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* 2. Main 4-Quadrant Workspace / Embedded Institutional Studios */}
      {cockpitTab === 'DESK' ? (
        <main className="flex-1 min-h-0 grid grid-cols-12 gap-1.5 p-1.5 overflow-y-auto lg:overflow-hidden">
          {/* QUADRANT 1: LEFT PANE - FAST ASSET WATCHLIST & MICROSTRUCTURE */}
          <aside className="col-span-12 md:col-span-3 lg:col-span-2 bg-surface-card border border-line rounded-lg p-2 flex flex-col gap-2 overflow-hidden min-h-0">
            <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle text-[11px] font-medium">
              <span className="text-accent font-semibold">Asset Radar</span>
              <span className="text-ink-muted font-mono tabular-nums">{TOP_WATCH_SYMBOLS.length} pairs</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 font-mono tabular-nums text-xs custom-scrollbar">
              {TOP_WATCH_SYMBOLS.map((item) => {
                const isSelected = item.symbol === symbol;
                return (
                  <div
                    key={item.symbol}
                    onClick={() => {
                      soundService.playClick();
                      setSymbol(item.symbol);
                      institutionalWorkspaceService.setActiveSymbol(item.symbol);
                      addLog('FEED', `Switched instrument to ${item.symbol}`, 'info');
                    }}
                    className={`p-2 rounded-md cursor-pointer transition-colors flex items-center justify-between ${
                      isSelected
                        ? 'bg-accent-soft text-accent border border-accent/40 font-semibold'
                        : 'hover:bg-surface-subtle text-ink-secondary'
                    }`}
                  >
                    <div>
                      <div className="text-ink-primary font-semibold">{item.asset}</div>
                      <div className="text-[10px] text-ink-muted font-sans">{item.name}</div>
                    </div>
                    <div className="text-right text-ink-primary text-xs">
                      {item.symbol === symbol ? `$${formatSymbolPrice(price)}` : '--'}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Microstructure Imbalance */}
            <div className="pt-2 border-t border-line-subtle flex flex-col gap-1.5 text-[11px] font-mono tabular-nums">
              <div className="flex justify-between text-ink-secondary font-medium font-sans">
                <span>Book Imbalance</span>
                <span className="text-emerald-400 font-mono">64% Bid Skew</span>
              </div>
              <MarketImbalanceBar
                bids={orderBook?.bids || []}
                asks={orderBook?.asks || []}
                currentPrice={price}
                recentTrades={trades}
                orderBook={orderBook}
              />
              <div className="flex justify-between text-ink-muted text-[10px]">
                <span>Spread 0.50</span>
                <span>24h Vol ${ticker ? (parseFloat(ticker.quoteVolume) / 1e6).toFixed(1) : '842.1'}M</span>
              </div>
            </div>
          </aside>

          {/* QUADRANT 2: CENTER PANE - CHART, DOM, OPTIONS CHAIN, PAYOFF, WHALE, SOR */}
          <section className="col-span-12 md:col-span-6 lg:col-span-7 flex flex-col gap-1.5 overflow-hidden min-h-0">
            {/* Center Stage Nav Tabs */}
            <div className="bg-surface-elevated border border-line rounded-lg px-2.5 py-1 flex items-center justify-between gap-2 flex-wrap text-xs shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { id: 'CHART' as const, label: 'Chart' },
                  { id: 'DOM_LADDER' as const, label: 'DOM Ladder' },
                  { id: 'OPTIONS_CHAIN' as const, label: 'Options Chain' },
                  { id: 'STRATEGY_PAYOFF' as const, label: 'Payoff Curve' },
                  { id: 'WHALE_FLOW' as const, label: 'Whale Flow' },
                  { id: 'SOR_ALGO' as const, label: 'SOR & Algo' },
                ].map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setCenterTab(ct.id);
                    }}
                    className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap font-medium ${
                      centerTab === ct.id
                        ? 'bg-surface-card text-accent font-semibold shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {ct.label}
                  </button>
                ))}
              </div>

              {centerTab === 'CHART' && (
                <div className="flex items-center gap-0.5 text-[11px] font-mono">
                  {['1m', '5m', '15m', '1h', '4h', '1d'].map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setInterval(tf);
                      }}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        interval === tf
                          ? 'text-accent bg-surface-card font-semibold'
                          : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Center Stage Display */}
            <div className="flex-1 bg-surface-card border border-line rounded-lg overflow-hidden relative flex flex-col min-h-[320px]">
              {centerTab === 'CHART' && (
                <div className="flex-1 w-full h-full relative">
                  {candles.length > 0 ? (
                    <ChartComponent
                      symbol={symbol}
                      data={candles}
                      candles={candles}
                      interval={interval}
                      currentPrice={price}
                      indicators={{ vol: true, ma: true, ema: false, bb: false, rsi: false, macd: false }}
                      openOrders={openOrders}
                      showOnChartOrders={true}
                      colors={chartColors}
                    />
                  ) : (
                    <InstantLoader />
                  )}
                </div>
              )}

              {centerTab === 'DOM_LADDER' && (
                <div className="flex-1 p-2 overflow-y-auto">
                  <DepthOfMarketLadder
                    symbol={symbol}
                    currentPrice={price}
                    onOrderPlaced={() => addLog('EXEC', `DOM ladder order placed for ${symbol}`, 'success')}
                  />
                </div>
              )}

              {centerTab === 'OPTIONS_CHAIN' && (
                <div className="flex-1 flex flex-col p-3 overflow-y-auto space-y-3 font-mono text-xs custom-scrollbar">
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                    <div className="flex items-center gap-2 font-sans">
                      <span className="font-semibold text-ink-primary text-sm">{baseAsset} Options Chain</span>
                      <select
                        value={optionExpiry}
                        onChange={(e) => setOptionExpiry(e.target.value)}
                        className="bg-surface-primary border border-line rounded px-2 py-0.5 text-[11px] font-mono text-accent outline-none"
                      >
                        <option value="27-SEP-2024">27-SEP</option>
                        <option value="25-OCT-2024">25-OCT</option>
                        <option value="27-DEC-2024">27-DEC</option>
                      </select>
                    </div>
                    <div className="text-[11px] text-ink-muted tabular-nums">
                      ATM IV <strong className="text-emerald-400">52.4%</strong> · P/C Ratio <strong className="text-accent">0.82</strong>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px] tabular-nums border-collapse">
                      <thead>
                        <tr className="text-ink-muted border-b border-line-subtle text-[10px] font-sans">
                          <th className="py-1.5 px-2">Call Bid</th>
                          <th className="py-1.5 px-2">Call Ask</th>
                          <th className="py-1.5 px-2">Call IV</th>
                          <th className="py-1.5 px-2 text-center font-semibold text-ink-primary bg-surface-elevated">Strike</th>
                          <th className="py-1.5 px-2 text-right">Put IV</th>
                          <th className="py-1.5 px-2 text-right">Put Bid</th>
                          <th className="py-1.5 px-2 text-right">Put Ask</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle/60">
                        {(optionChain || []).slice(0, 10).map((row) => (
                          <tr
                            key={row.strike}
                            className={`hover:bg-surface-subtle/40 transition-colors cursor-pointer ${
                              row.isAtm ? 'bg-accent-soft font-semibold' : ''
                            }`}
                          >
                            <td className="py-1.5 px-2 text-emerald-400">${row.call.bid.toFixed(1)}</td>
                            <td className="py-1.5 px-2 text-ink-secondary">${row.call.ask.toFixed(1)}</td>
                            <td className="py-1.5 px-2 text-ink-muted">{row.call.iv.toFixed(1)}%</td>
                            <td className={`py-1.5 px-2 text-center font-semibold bg-surface-elevated ${row.isAtm ? 'text-accent' : 'text-ink-primary'}`}>
                              ${row.strike.toLocaleString()}
                            </td>
                            <td className="py-1.5 px-2 text-right text-ink-muted">{row.put.iv.toFixed(1)}%</td>
                            <td className="py-1.5 px-2 text-right text-rose-400">${row.put.bid.toFixed(1)}</td>
                            <td className="py-1.5 px-2 text-right text-ink-secondary">${row.put.ask.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-2 border-t border-line-subtle">
                    <div className="text-[11px] font-sans font-medium text-ink-muted mb-1 flex justify-between">
                      <span>Volatility Smile (IV vs Strike)</span>
                      <span className="text-accent">Black-Scholes Surface</span>
                    </div>
                    <OptionsVolatilitySmileChart chain={optionChain} currentPrice={price} />
                  </div>
                </div>
              )}

              {centerTab === 'STRATEGY_PAYOFF' && (
                <div className="flex-1 flex flex-col p-3 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between border-b border-line-subtle pb-2 flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-medium text-ink-muted mr-1">Strategy:</span>
                      {(['LONG_CALL', 'BULL_CALL_SPREAD', 'LONG_STRADDLE', 'PROTECTIVE_PUT'] as OptionStrategyType[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            soundService.playClick();
                            setSelectedStrategy(st);
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                            selectedStrategy === st
                              ? 'bg-accent text-black font-semibold'
                              : 'bg-surface-primary border border-line-subtle text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {st.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {strategyPayoff && (
                    <div className="flex-1 flex flex-col">
                      <OptionsStrategyPayoffChart strategy={strategyPayoff} currentPrice={price} />
                    </div>
                  )}
                </div>
              )}

              {centerTab === 'WHALE_FLOW' && (
                <div className="flex-1 flex flex-col p-3 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-ink-primary">Institutional Whale Flow</span>
                      <span className="text-ink-muted font-mono tabular-nums">SMPI 78/100 · Accumulation</span>
                    </div>
                    {onNavigateToView && (
                      <button
                        type="button"
                        onClick={() => onNavigateToView(ViewState.WHALE_RADAR)}
                        className="text-xs text-accent hover:underline"
                      >
                        Full Whale Studio →
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-line-subtle/60 text-xs font-mono tabular-nums">
                    {whaleIntelligenceService.getLiveWhaleTransfers().slice(0, 10).map((evt) => (
                      <div key={evt.id} className="py-2 flex items-center justify-between gap-2 hover:bg-surface-subtle/40 px-2 rounded">
                        <div className="flex items-center gap-2">
                          <span className="text-accent font-semibold">{evt.symbol.replace('USDT', '')}</span>
                          <span className="text-ink-primary">${(evt.amountUsd / 1e6).toFixed(1)}M</span>
                          <span className="text-ink-muted text-[11px] font-sans">{evt.direction.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="text-right text-[11px] text-ink-secondary truncate max-w-[240px] font-sans">
                          {evt.fromLabel} → {evt.toLabel}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {centerTab === 'SOR_ALGO' && (
                <div className="flex-1 flex flex-col p-3 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-ink-primary">Smart Order Router & Algo Desk</span>
                      <span className="text-ink-muted">TWAP · VWAP · POV · IS</span>
                    </div>
                    {onNavigateToView && (
                      <button
                        type="button"
                        onClick={() => onNavigateToView(ViewState.SOR_ALGO)}
                        className="text-xs text-accent hover:underline flex items-center gap-1"
                      >
                        <span>Full Algo Studio</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 bg-surface-primary border border-line-subtle rounded-md">
                      <span className="text-[11px] text-ink-muted block">Routing Engine</span>
                      <span className="font-semibold text-emerald-400">Multi-Venue Active</span>
                    </div>
                    <div className="p-2.5 bg-surface-primary border border-line-subtle rounded-md">
                      <span className="text-[11px] text-ink-muted block">Adverse Selection</span>
                      <span className="font-mono tabular-nums font-semibold text-ink-primary">0.8 bps</span>
                    </div>
                    <div className="p-2.5 bg-surface-primary border border-line-subtle rounded-md">
                      <span className="text-[11px] text-ink-muted block">Maker Rebate</span>
                      <span className="font-mono tabular-nums font-semibold text-accent">+1.2 bps</span>
                    </div>
                    <div className="p-2.5 bg-surface-primary border border-line-subtle rounded-md">
                      <span className="text-[11px] text-ink-muted block">Connected Venues</span>
                      <span className="font-semibold text-ink-primary">7 CEX/DEX Pools</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <div className="text-[11px] font-medium text-ink-muted">Active Execution Trajectories</div>
                    {smartOrderRoutingService.getParentOrders().map((algo) => (
                      <div
                        key={algo.id}
                        className="p-2.5 bg-surface-primary border border-line-subtle rounded-md flex items-center justify-between text-xs font-mono tabular-nums"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`font-semibold ${algo.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {algo.algoType} {algo.side}
                          </span>
                          <div>
                            <span className="font-semibold text-ink-primary mr-2">{algo.symbol}</span>
                            <span className="text-[11px] text-ink-muted">
                              {algo.filledQty.toFixed(2)} / {algo.totalQty.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-right">
                          <div>
                            <span className="text-[10px] text-ink-muted block font-sans">Avg Fill</span>
                            <span className="font-semibold text-ink-primary">${algo.averageExecutionPrice.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-ink-muted block font-sans">Slippage</span>
                            <span className={`font-semibold ${algo.slippageVsArrivalBps <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                              {algo.slippageVsArrivalBps > 0 ? '+' : ''}{algo.slippageVsArrivalBps.toFixed(1)} bps
                            </span>
                          </div>
                          <span className={`text-[11px] font-sans font-medium ${algo.status === 'ACTIVE' ? 'text-emerald-400' : 'text-ink-muted'}`}>
                            {algo.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* QUADRANT 3: RIGHT PANE - SCALPER DOCK & ORDER ENTRY */}
          <aside className="col-span-12 md:col-span-3 lg:col-span-3 bg-surface-card border border-line rounded-lg p-2.5 flex flex-col gap-2.5 overflow-y-auto custom-scrollbar min-h-0">
            <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle">
              <span className="text-xs font-semibold text-ink-primary">Order Entry Desk</span>
              <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-ink-muted">
                <span>{marketMode}</span>
                {marketMode === 'FUTURES' && (
                  <span className="text-accent font-semibold">{leverage}x</span>
                )}
              </div>
            </div>

            <ScalperQuickDock
              currentPrice={price}
              baseAsset={baseAsset}
              onSetAmount={(amt) => setOrderAmount(amt)}
              onInstantMarketTrade={(side) => handlePlaceOrder(side, orderAmount || '0.1', price)}
              onCancelAllOrders={() => {
                setOpenOrders((prev) => prev.filter((o) => o.status !== 'Working'));
                addLog('EXEC', 'All working orders cancelled', 'info');
              }}
              onFlattenPosition={handleFlattenAll}
            />

            <div className="flex flex-col gap-2 pt-2 border-t border-line-subtle text-xs">
              <div className="grid grid-cols-2 gap-1 bg-surface-primary p-0.5 rounded-md border border-line-subtle">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setOrderSide('BUY');
                  }}
                  className={`py-1.5 rounded font-semibold text-xs transition-colors ${
                    orderSide === 'BUY' ? 'bg-emerald-500 text-black' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Buy / Long
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setOrderSide('SELL');
                  }}
                  className={`py-1.5 rounded font-semibold text-xs transition-colors ${
                    orderSide === 'SELL' ? 'bg-rose-500 text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Sell / Short
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <label className="text-ink-muted block mb-1 font-medium">Type</label>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value as any)}
                    className="w-full bg-surface-primary border border-line rounded-md px-2 py-1.5 text-ink-primary text-xs outline-none focus:border-accent"
                  >
                    <option value="LIMIT">Limit</option>
                    <option value="MARKET">Market</option>
                    <option value="STOP_MARKET">Stop Market</option>
                    <option value="TRAILING">Trailing Stop</option>
                  </select>
                </div>
                <div>
                  <label className="text-ink-muted block mb-1 font-medium">TIF</label>
                  <select
                    value={tif}
                    onChange={(e) => setTif(e.target.value as any)}
                    className="w-full bg-surface-primary border border-line rounded-md px-2 py-1.5 text-ink-primary font-mono text-xs outline-none focus:border-accent"
                  >
                    <option value="GTC">GTC</option>
                    <option value="IOC">IOC</option>
                    <option value="FOK">FOK</option>
                    <option value="PO">Post-Only</option>
                  </select>
                </div>
              </div>

              {orderType !== 'MARKET' && (
                <div>
                  <div className="flex justify-between text-ink-muted text-[11px] mb-1">
                    <span>Price (USDT)</span>
                    <button
                      type="button"
                      onClick={() => setOrderPrice(price.toString())}
                      className="text-accent hover:underline"
                    >
                      Last
                    </button>
                  </div>
                  <input
                    type="number"
                    value={orderPrice}
                    onChange={(e) => setOrderPrice(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-ink-primary font-mono tabular-nums text-xs outline-none focus:border-accent"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-ink-muted text-[11px] mb-1">
                  <span>Amount ({baseAsset})</span>
                  <span className="font-mono tabular-nums">Max 4.82</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={orderAmount}
                  onChange={(e) => setOrderAmount(e.target.value)}
                  className="w-full bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-ink-primary font-mono tabular-nums text-xs outline-none focus:border-accent"
                />
              </div>

              {marketMode === 'FUTURES' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-ink-muted">
                    <span>Leverage</span>
                    <span className="text-accent font-mono tabular-nums font-semibold">{leverage}x</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    className="w-full accent-[var(--accent-color)] cursor-pointer"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] pt-1">
                <label className="text-ink-secondary flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bracketEnabled}
                    onChange={(e) => setBracketEnabled(e.target.checked)}
                    className="rounded accent-[var(--accent-color)]"
                  />
                  <span>Bracket TP / SL Guard</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => handlePlaceOrder(orderSide === 'BUY' ? 'Buy' : 'Sell', orderAmount, parseFloat(orderPrice) || price)}
                className={`w-full py-2.5 rounded-md font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 ${
                  orderSide === 'BUY'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                <span>{orderSide === 'BUY' ? 'Execute Buy / Long' : 'Execute Sell / Short'}</span>
                <span className="opacity-80">({baseAsset})</span>
              </button>
            </div>
          </aside>

          {/* QUADRANT 4: BOTTOM PANE - POSITIONS, ORDERS, GREEKS, NEWS WIRE, LOGS */}
          <section className="col-span-12 bg-surface-card border border-line rounded-lg flex flex-col max-h-48 overflow-hidden shrink-0">
            <div className="flex items-center justify-between border-b border-line-subtle bg-surface-elevated px-2.5 py-1.5 text-xs overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1">
                {[
                  { id: 'POSITIONS' as const, label: `Positions (${positions.length})` },
                  { id: 'ORDERS' as const, label: `Open Orders (${openOrders.length})` },
                  { id: 'GREEKS_RISK' as const, label: 'Portfolio Greeks' },
                  { id: 'NEWS_WIRE' as const, label: 'News Wire' },
                  { id: 'SYSTEM_LOG' as const, label: 'Audit Log' },
                ].map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setBottomTab(bt.id);
                    }}
                    className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap font-medium ${
                      bottomTab === bt.id
                        ? 'bg-surface-card text-accent font-semibold shadow-sm'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto text-xs custom-scrollbar">
              {bottomTab === 'POSITIONS' && (
                <div className="overflow-x-auto">
                  {positions.length === 0 ? (
                    <div className="py-6 text-center text-ink-muted">No active positions open in this session.</div>
                  ) : (
                    <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                      <thead className="sticky top-0 bg-surface-elevated text-ink-muted font-sans border-b border-line-subtle">
                        <tr>
                          <th className="py-1.5 px-3 font-medium">Symbol</th>
                          <th className="py-1.5 px-2 font-medium">Side</th>
                          <th className="py-1.5 px-2 font-medium">Size</th>
                          <th className="py-1.5 px-2 text-right font-medium">Entry</th>
                          <th className="py-1.5 px-2 text-right font-medium">Mark</th>
                          <th className="py-1.5 px-2 text-right font-medium">Liq Price</th>
                          <th className="py-1.5 px-2 text-right font-medium">PnL (ROE%)</th>
                          <th className="py-1.5 px-3 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle/60">
                        {positions.map((pos, idx) => (
                          <tr key={idx} className="hover:bg-surface-subtle/40 transition-colors">
                            <td className="py-1.5 px-3 font-semibold text-ink-primary">{pos.symbol}</td>
                            <td className="py-1.5 px-2">
                              <span className={`font-semibold ${pos.side === 'Long' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {pos.side} {pos.leverage}x
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-ink-primary">{pos.size}</td>
                            <td className="py-1.5 px-2 text-right text-ink-secondary">${pos.entryPrice.toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-right text-ink-primary">${pos.markPrice.toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-right text-amber-400 font-semibold">${pos.liqPrice.toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-right font-semibold text-emerald-400">
                              +${pos.unrealizedPnl.toFixed(2)} (+{pos.roe.toFixed(1)}%)
                            </td>
                            <td className="py-1.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  setPositions((prev) => prev.filter((_, i) => i !== idx));
                                  addLog('EXEC', `Closed position on ${pos.symbol}`, 'info');
                                }}
                                className="px-2 py-0.5 bg-surface-primary border border-line hover:bg-rose-600 text-ink-secondary hover:text-white rounded text-[11px] font-sans transition-colors"
                              >
                                Market Close
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {bottomTab === 'ORDERS' && (
                <div className="overflow-x-auto">
                  {openOrders.length === 0 ? (
                    <div className="py-6 text-center text-ink-muted">No working orders.</div>
                  ) : (
                    <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                      <thead className="sticky top-0 bg-surface-elevated text-ink-muted font-sans border-b border-line-subtle">
                        <tr>
                          <th className="py-1.5 px-3 font-medium">ID</th>
                          <th className="py-1.5 px-2 font-medium">Symbol</th>
                          <th className="py-1.5 px-2 font-medium">Type</th>
                          <th className="py-1.5 px-2 font-medium">Side</th>
                          <th className="py-1.5 px-2 text-right font-medium">Price</th>
                          <th className="py-1.5 px-2 text-right font-medium">Amount</th>
                          <th className="py-1.5 px-2 font-medium">Status</th>
                          <th className="py-1.5 px-3 text-right font-medium">Cancel</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle/60">
                        {openOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-surface-subtle/40 transition-colors">
                            <td className="py-1.5 px-3 text-ink-muted">{ord.id}</td>
                            <td className="py-1.5 px-2 font-semibold text-ink-primary">{ord.symbol}</td>
                            <td className="py-1.5 px-2 text-ink-secondary">{ord.type}</td>
                            <td className="py-1.5 px-2">
                              <span className={ord.side === 'Buy' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                                {ord.side}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-right text-ink-primary">${Number(ord.price).toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-right text-ink-secondary">{ord.amount}</td>
                            <td className="py-1.5 px-2 text-accent">{ord.status}</td>
                            <td className="py-1.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(ord.id)}
                                className="px-2 py-0.5 bg-surface-primary border border-line hover:bg-rose-600 text-ink-secondary hover:text-white rounded text-[11px] font-sans transition-colors"
                              >
                                Cancel
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {bottomTab === 'GREEKS_RISK' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 p-2.5">
                  {[
                    { label: 'Net Delta (Δ)', val: portfolioGreeks.netDelta, sub: 'Directional bias', cls: 'text-emerald-400' },
                    { label: 'Net Gamma (Γ)', val: portfolioGreeks.netGamma, sub: 'Curvature risk', cls: 'text-ink-primary' },
                    { label: 'Net Vega (ν)', val: portfolioGreeks.netVega, sub: 'Vol sensitivity', cls: 'text-accent' },
                    { label: 'Net Theta (θ)', val: portfolioGreeks.netTheta, sub: 'Time decay / day', cls: 'text-rose-400' },
                    { label: 'ATM IV', val: portfolioGreeks.ivAtm, sub: '30D Implied Vol', cls: 'text-accent' },
                    { label: 'Put / Call Ratio', val: portfolioGreeks.pcr, sub: 'Market skew', cls: 'text-emerald-400' },
                  ].map((g) => (
                    <div key={g.label} className="p-2 bg-surface-primary rounded-md border border-line-subtle">
                      <div className="text-[10px] text-ink-muted font-medium">{g.label}</div>
                      <div className={`text-sm font-mono tabular-nums font-bold ${g.cls}`}>{g.val}</div>
                      <div className="text-[10px] text-ink-muted">{g.sub}</div>
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === 'NEWS_WIRE' && (
                <div className="p-2 space-y-1">
                  {newsList.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-surface-subtle/50 transition-colors">
                      <span className="text-ink-muted font-mono tabular-nums text-[11px] shrink-0">{item.time}</span>
                      <span className="text-accent font-mono text-[11px] font-semibold shrink-0">{item.source}</span>
                      <span className="flex-1 text-ink-primary text-xs truncate">{item.headline}</span>
                      <span
                        className={`text-[10px] font-medium shrink-0 ${
                          item.sentiment === 'BULLISH' ? 'text-emerald-400' : 'text-ink-muted'
                        }`}
                      >
                        {item.sentiment}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === 'SYSTEM_LOG' && (
                <div className="p-2 space-y-1 font-mono text-[11px]">
                  {terminalLogs.map((log) => (
                    <div key={log.id} className="flex items-center gap-2 px-2 py-1">
                      <span className="text-ink-muted tabular-nums">{log.time}</span>
                      <span className="text-ink-secondary font-semibold">[{log.category}]</span>
                      <span className={log.level === 'error' ? 'text-rose-400 font-semibold' : log.level === 'success' ? 'text-emerald-400' : 'text-ink-primary'}>
                        {log.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>
      ) : cockpitTab === 'EMSX' ? (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface-primary">
          <BloombergEmsxStudio
            embeddedInOneTerminal={true}
            onBackToTrade={() => setCockpitTab('DESK')}
            onNavigateSpot={(s) => {
              const clean = s.replace('/', '');
              setSymbol(clean);
              setCockpitTab('DESK');
            }}
            onOpenOneTerminal={() => setCockpitTab('DESK')}
          />
        </div>
      ) : cockpitTab === 'PORT' ? (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface-primary">
          <BloombergPortStudio
            embeddedInOneTerminal={true}
            onBackToTrade={() => setCockpitTab('DESK')}
            onNavigateSpot={(s) => {
              setSymbol(s);
              setCockpitTab('DESK');
            }}
            onOpenOneTerminal={() => setCockpitTab('DESK')}
            onNavigateEmsx={() => setCockpitTab('EMSX')}
          />
        </div>
      ) : cockpitTab === 'ALLQ' ? (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface-primary">
          <BloombergAllqStudio
            embeddedInOneTerminal={true}
            onBackToTrade={() => setCockpitTab('DESK')}
            onNavigateSpot={(s) => {
              setSymbol(s);
              setCockpitTab('DESK');
            }}
            onOpenOneTerminal={() => setCockpitTab('DESK')}
          />
        </div>
      ) : cockpitTab === 'MARS' ? (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface-primary">
          <BloombergMarsStudio
            onBackToTrade={() => setCockpitTab('DESK')}
            onNavigateSpot={(s) => {
              setSymbol(s.replace('/', ''));
              setCockpitTab('DESK');
            }}
            onOpenOneTerminal={() => setCockpitTab('DESK')}
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface-primary">
          <BloombergIbStudio
            embeddedInOneTerminal={true}
            onBackToTrade={() => setCockpitTab('DESK')}
            onNavigateSpot={(s) => {
              setSymbol(s.replace('/', ''));
              setCockpitTab('DESK');
            }}
            onOpenOneTerminal={() => setCockpitTab('DESK')}
            onNavigateEmsx={() => setCockpitTab('EMSX')}
          />
        </div>
      )}
    </div>
  );
};
