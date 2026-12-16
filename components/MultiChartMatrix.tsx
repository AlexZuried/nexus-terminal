import React, { useState, useEffect, useRef } from 'react';
import { ChartComponent } from './ChartComponent';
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
} from '../services/binanceService';
import { soundService } from '../services/soundService';
import { InstantLoader } from './InstantLoader';
import { CandleData, IndicatorState, MultiChartLayoutMode } from '../types';

interface TileState {
  id: string;
  symbol: string;
  interval: string;
  marketMode: 'SPOT' | 'FUTURES';
  price: number;
  change24h: number;
  high24h: number;
  low24h: number;
  candles: CandleData[];
  indicators: IndicatorState;
  quickAmount: string;
}

const AVAILABLE_SYMBOLS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'DOGEUSDT',
  'XRPUSDT',
  'AVAXUSDT',
  'LINKUSDT',
  'NEARUSDT',
  'SUIUSDT'
];

const INTERVALS = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d'];

const DEFAULT_INDICATORS: IndicatorState = {
  vol: true,
  ma: true,
  ema: false,
  bb: false,
  rsi: false,
  macd: false,
};

export const MultiChartMatrix: React.FC = () => {
  const [layout, setLayout] = useState<MultiChartLayoutMode>('2x2');
  const [maximizedTileId, setMaximizedTileId] = useState<string | null>(null);
  const [syncTimeframe, setSyncTimeframe] = useState<boolean>(false);
  const [syncCrosshairs, setSyncCrosshairs] = useState<boolean>(true);
  const [notification, setNotification] = useState<string | null>(null);

  // Initialize 4 default tiles
  const [tiles, setTiles] = useState<TileState[]>([
    {
      id: 'tile_1',
      symbol: 'BTCUSDT',
      interval: '15m',
      marketMode: 'SPOT',
      price: 0,
      change24h: 0,
      high24h: 0,
      low24h: 0,
      candles: [],
      indicators: { ...DEFAULT_INDICATORS },
      quickAmount: '0.01'
    },
    {
      id: 'tile_2',
      symbol: 'ETHUSDT',
      interval: '15m',
      marketMode: 'SPOT',
      price: 0,
      change24h: 0,
      high24h: 0,
      low24h: 0,
      candles: [],
      indicators: { ...DEFAULT_INDICATORS },
      quickAmount: '0.1'
    },
    {
      id: 'tile_3',
      symbol: 'SOLUSDT',
      interval: '15m',
      marketMode: 'SPOT',
      price: 0,
      change24h: 0,
      high24h: 0,
      low24h: 0,
      candles: [],
      indicators: { ...DEFAULT_INDICATORS },
      quickAmount: '1'
    },
    {
      id: 'tile_4',
      symbol: 'BNBUSDT',
      interval: '15m',
      marketMode: 'SPOT',
      price: 0,
      change24h: 0,
      high24h: 0,
      low24h: 0,
      candles: [],
      indicators: { ...DEFAULT_INDICATORS },
      quickAmount: '0.5'
    }
  ]);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // Determine how many tiles to show based on layout
  const activeTiles = React.useMemo(() => {
    if (maximizedTileId) {
      const found = tiles.find(t => t.id === maximizedTileId);
      return found ? [found] : [tiles[0]];
    }
    switch (layout) {
      case '1x1':
        return [tiles[0]];
      case '1x2':
      case '2x1':
        return [tiles[0], tiles[1]];
      case '1x3':
      case '3x1':
      case '1+2':
        return [tiles[0], tiles[1], tiles[2]];
      case '2x2':
      default:
        return tiles.slice(0, 4);
    }
  }, [layout, tiles, maximizedTileId]);

  // Update specific tile property
  const updateTile = (id: string, updates: Partial<TileState>) => {
    setTiles(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  // Preset Bundles
  const applyPreset = (presetName: string) => {
    soundService.playClick();
    if (presetName === 'MAJORS') {
      setLayout('2x2');
      setMaximizedTileId(null);
      setTiles(prev => [
        { ...prev[0], symbol: 'BTCUSDT', interval: '15m', marketMode: 'SPOT' },
        { ...prev[1], symbol: 'ETHUSDT', interval: '15m', marketMode: 'SPOT' },
        { ...prev[2], symbol: 'SOLUSDT', interval: '15m', marketMode: 'SPOT' },
        { ...prev[3], symbol: 'BNBUSDT', interval: '15m', marketMode: 'SPOT' },
      ]);
      showNotification('Preset applied: Top 4 Majors (BTC, ETH, SOL, BNB on 15m)');
    } else if (presetName === 'BTC_MTF') {
      setLayout('2x2');
      setMaximizedTileId(null);
      setTiles(prev => [
        { ...prev[0], symbol: 'BTCUSDT', interval: '1m', marketMode: 'SPOT' },
        { ...prev[1], symbol: 'BTCUSDT', interval: '5m', marketMode: 'SPOT' },
        { ...prev[2], symbol: 'BTCUSDT', interval: '15m', marketMode: 'SPOT' },
        { ...prev[3], symbol: 'BTCUSDT', interval: '1h', marketMode: 'SPOT' },
      ]);
      showNotification('Preset applied: BTC Multi-Timeframe Matrix (1m, 5m, 15m, 1h)');
    } else if (presetName === 'ETH_MTF') {
      setLayout('2x2');
      setMaximizedTileId(null);
      setTiles(prev => [
        { ...prev[0], symbol: 'ETHUSDT', interval: '3m', marketMode: 'SPOT' },
        { ...prev[1], symbol: 'ETHUSDT', interval: '15m', marketMode: 'SPOT' },
        { ...prev[2], symbol: 'ETHUSDT', interval: '1h', marketMode: 'SPOT' },
        { ...prev[3], symbol: 'ETHUSDT', interval: '4h', marketMode: 'SPOT' },
      ]);
      showNotification('Preset applied: ETH Multi-Timeframe Matrix (3m, 15m, 1h, 4h)');
    } else if (presetName === 'ALTS') {
      setLayout('2x2');
      setMaximizedTileId(null);
      setTiles(prev => [
        { ...prev[0], symbol: 'SOLUSDT', interval: '5m', marketMode: 'SPOT' },
        { ...prev[1], symbol: 'DOGEUSDT', interval: '5m', marketMode: 'SPOT' },
        { ...prev[2], symbol: 'AVAXUSDT', interval: '5m', marketMode: 'SPOT' },
        { ...prev[3], symbol: 'LINKUSDT', interval: '5m', marketMode: 'SPOT' },
      ]);
      showNotification('Preset applied: High-Beta Altcoins (SOL, DOGE, AVAX, LINK)');
    }
  };

  // Broadcast Symbol to all active panes
  const broadcastSymbol = (symbol: string) => {
    soundService.playClick();
    setTiles(prev => prev.map(t => ({ ...t, symbol })));
    showNotification(`Synchronized symbol across all panes: ${symbol}`);
  };

  // Broadcast Timeframe to all active panes
  const broadcastInterval = (interval: string) => {
    soundService.playClick();
    setTiles(prev => prev.map(t => ({ ...t, interval })));
    showNotification(`Synchronized timeframe across all panes: ${interval}`);
  };

  // Layout grid CSS determination
  const getGridClasses = () => {
    if (maximizedTileId) return 'grid-cols-1 grid-rows-1';
    switch (layout) {
      case '1x1': return 'grid-cols-1 grid-rows-1';
      case '1x2': return 'grid-cols-1 lg:grid-cols-2 grid-rows-1';
      case '2x1': return 'grid-cols-1 grid-rows-2';
      case '1x3': return 'grid-cols-1 lg:grid-cols-3 grid-rows-1';
      case '3x1': return 'grid-cols-1 grid-rows-3';
      case '1+2': return 'grid-cols-1 lg:grid-cols-3 grid-rows-2';
      case '2x2':
      default: return 'grid-cols-1 lg:grid-cols-2 grid-rows-2';
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-surface-primary text-ink-primary select-none overflow-hidden h-full min-h-0 relative">
      {/* Top Multi-Chart Control Bar */}
      <div className="h-12 bg-surface-elevated border-b border-line flex items-center justify-between px-3 md:px-5 shrink-0 z-20 overflow-x-auto no-scrollbar gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-table-cells text-accent text-sm" aria-hidden="true"></i>
            <span className="text-xs font-bold tracking-wider text-ink-primary font-mono">
              MULTI-CHART MATRIX
            </span>
          </div>

          <div className="h-4 w-[1px] bg-line hidden sm:block"></div>

          {/* Layout Grid Buttons */}
          <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
            {(['1x1', '1x2', '2x1', '2x2', '1x3', '1+2'] as MultiChartLayoutMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setLayout(mode);
                  setMaximizedTileId(null);
                }}
                className={`px-2 py-1 rounded text-[11px] font-mono font-semibold transition-colors flex items-center gap-1 ${
                  layout === mode && !maximizedTileId
                    ? 'bg-accent text-black shadow-sm'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
                title={`Layout ${mode}`}
              >
                {mode === '1x1' && <i className="fa-regular fa-square text-[10px]" aria-hidden="true"></i>}
                {mode === '1x2' && <i className="fa-solid fa-table-columns text-[10px]" aria-hidden="true"></i>}
                {mode === '2x1' && <i className="fa-solid fa-bars text-[10px]" aria-hidden="true"></i>}
                {mode === '2x2' && <i className="fa-solid fa-table-cells-large text-[10px]" aria-hidden="true"></i>}
                {mode === '1x3' && <span className="text-[10px] font-bold">1:3</span>}
                {mode === '1+2' && <span className="text-[10px] font-bold">1+2</span>}
                <span className="hidden xl:inline">{mode}</span>
              </button>
            ))}
          </div>

          {/* Preset Bundles */}
          <div className="hidden md:flex items-center gap-1">
            <span className="text-[11px] font-medium text-ink-muted ml-2">Presets:</span>
            <button
              type="button"
              onClick={() => applyPreset('MAJORS')}
              className="text-[11px] font-medium px-2 py-1 bg-surface-card hover:bg-surface-subtle border border-line rounded text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Majors (4)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('BTC_MTF')}
              className="text-[11px] font-medium px-2 py-1 bg-surface-card hover:bg-surface-subtle border border-line rounded text-ink-secondary hover:text-ink-primary transition-colors"
            >
              BTC MTF
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ETH_MTF')}
              className="text-[11px] font-medium px-2 py-1 bg-surface-card hover:bg-surface-subtle border border-line rounded text-ink-secondary hover:text-ink-primary transition-colors"
            >
              ETH MTF
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ALTS')}
              className="text-[11px] font-medium px-2 py-1 bg-surface-card hover:bg-surface-subtle border border-line rounded text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Alts
            </button>
          </div>
        </div>

        {/* Global Broadcast Tools */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Broadcast Symbol */}
          <div className="hidden lg:flex items-center gap-1.5 bg-surface-card px-2 py-1 rounded border border-line">
            <span className="text-[11px] text-ink-muted font-medium">Sync Symbol:</span>
            <select
              onChange={(e) => broadcastSymbol(e.target.value)}
              className="bg-transparent text-[11px] font-semibold font-mono text-accent focus:outline-none cursor-pointer"
              defaultValue=""
            >
              <option value="" disabled>Choose...</option>
              {AVAILABLE_SYMBOLS.map(s => (
                <option key={s} value={s} className="bg-surface-card text-ink-primary">{s}</option>
              ))}
            </select>
          </div>

          {/* Quick Broadcast Timeframe */}
          <div className="hidden lg:flex items-center gap-1.5 bg-surface-card px-2 py-1 rounded border border-line">
            <span className="text-[11px] text-ink-muted font-medium">Sync TF:</span>
            <select
              onChange={(e) => broadcastInterval(e.target.value)}
              className="bg-transparent text-[11px] font-semibold font-mono text-sky-400 focus:outline-none cursor-pointer"
              defaultValue=""
            >
              <option value="" disabled>Choose...</option>
              {INTERVALS.map(i => (
                <option key={i} value={i} className="bg-surface-card text-ink-primary">{i}</option>
              ))}
            </select>
          </div>

          {/* Reset View Button if Maximized */}
          {maximizedTileId && (
            <button
              type="button"
              onClick={() => setMaximizedTileId(null)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-accent-soft border border-accent/40 text-accent text-xs font-semibold hover:opacity-90 transition"
            >
              <i className="fa-solid fa-compress text-xs" aria-hidden="true"></i>
              <span>Restore Matrix</span>
            </button>
          )}

          {/* Active Panes Counter */}
          <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-surface-card border border-line text-ink-muted">
            {activeTiles.length} {activeTiles.length === 1 ? 'Pane' : 'Panes'}
          </span>
        </div>
      </div>

      {/* Floating Notification Toast */}
      {notification && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-surface-card border border-accent text-ink-primary text-xs font-medium px-4 py-2 rounded-lg shadow-2xl flex items-center gap-2 animate-fadeIn">
          <i className="fa-solid fa-circle-check text-accent" aria-hidden="true"></i>
          <span>{notification}</span>
        </div>
      )}

      {/* Matrix Chart Canvas Grid */}
      <div className={`flex-1 min-h-0 grid ${getGridClasses()} gap-1.5 p-1.5 bg-surface-primary overflow-hidden`}>
        {activeTiles.map((tile, index) => {
          // If 1+2 layout and index is 0, span 2 rows on desktop
          const spanClass = (layout === '1+2' && !maximizedTileId && index === 0) 
            ? 'lg:col-span-2 lg:row-span-2' 
            : '';

          return (
            <div 
              key={tile.id}
              className={`flex flex-col bg-surface-card rounded-lg border border-line overflow-hidden relative min-h-0 ${spanClass}`}
            >
              <ChartTile
                tile={tile}
                onUpdateTile={(updates) => updateTile(tile.id, updates)}
                isMaximized={maximizedTileId === tile.id}
                onToggleMaximize={() => {
                  soundService.playClick();
                  setMaximizedTileId(prev => prev === tile.id ? null : tile.id);
                }}
                onNotify={showNotification}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ChartTileProps {
  tile: TileState;
  onUpdateTile: (updates: Partial<TileState>) => void;
  isMaximized: boolean;
  onToggleMaximize: () => void;
  onNotify: (msg: string) => void;
}

const ChartTile: React.FC<ChartTileProps> = ({
  tile,
  onUpdateTile,
  isMaximized,
  onToggleMaximize,
  onNotify
}) => {
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [ticker, setTicker] = useState<{ change24h: number; high24h: number; low24h: number }>({
    change24h: 0,
    high24h: 0,
    low24h: 0
  });
  const [showIndicatorsModal, setShowIndicatorsModal] = useState<boolean>(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Load Klines first, then attach WebSocket seeded from the resolved snapshot
  useEffect(() => {
    let isCancelled = false;
    setCandles([]);
    setPrice(0);

    const connectTileStream = (seedCandle?: CandleData) => {
      if (isCancelled) return;
      const streamName = `${tile.symbol.toLowerCase()}@kline_${tile.interval}`;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const wsCreator = tile.marketMode === 'FUTURES' ? createFuturesWebSocket : createWebSocket;
      wsRef.current = wsCreator([streamName], (data) => {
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
          setCandles(prev => updateCandlesList(prev, newCandle));
        }
      }, seedCandle);
    };

    const fetchPromise = tile.marketMode === 'FUTURES'
      ? fetchFuturesKlines(tile.symbol, tile.interval)
      : fetchKlines(tile.symbol, tile.interval);

    fetchPromise
      .then(data => {
        if (isCancelled) return;
        const resolved = Array.isArray(data) && data.length > 0 ? data : generateFallbackKlines(tile.symbol, tile.interval, 300);
        setCandles(resolved);
        const lastCandle = resolved[resolved.length - 1];
        setPrice(lastCandle.close);
        connectTileStream(lastCandle);
      })
      .catch(() => {
        if (isCancelled) return;
        const fallback = generateFallbackKlines(tile.symbol, tile.interval, 300);
        setCandles(fallback);
        const lastCandle = fallback[fallback.length - 1];
        setPrice(lastCandle.close);
        connectTileStream(lastCandle);
      });

    // Fetch 24hr ticker data
    const tickerPromise = tile.marketMode === 'FUTURES'
      ? fetchFuturesTicker()
      : fetch24hrTicker();

    tickerPromise.then(tickers => {
      if (!isCancelled && Array.isArray(tickers)) {
        const t = tickers.find((item: any) => item.symbol === tile.symbol) || tickers[0];
        if (t) {
          setTicker({
            change24h: parseFloat(t.priceChangePercent) || 0,
            high24h: parseFloat(t.highPrice || t.lastPrice) || 0,
            low24h: parseFloat(t.lowPrice || t.lastPrice) || 0
          });
        }
      }
    }).catch(() => {});

    return () => {
      isCancelled = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [tile.symbol, tile.interval, tile.marketMode]);

  const handleQuickTrade = (side: 'BUY' | 'SELL') => {
    soundService.playOrderPlaced();
    setTimeout(() => soundService.playOrderFilled(), 250);
    const amount = parseFloat(tile.quickAmount) || 0.01;
    onNotify(`Executed ${side} ${amount} ${tile.symbol} @ $${price.toLocaleString()}`);
  };

  const isPositive = ticker.change24h >= 0;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden relative">
      {/* Tile Header Bar */}
      <div className="h-9 bg-surface-elevated border-b border-line-subtle px-2.5 flex items-center justify-between shrink-0 z-10 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Symbol Select */}
          <select
            value={tile.symbol}
            onChange={(e) => onUpdateTile({ symbol: e.target.value })}
            className="bg-surface-primary text-ink-primary font-mono font-semibold text-xs px-2 py-0.5 rounded border border-line focus:border-accent focus:outline-none cursor-pointer"
          >
            {AVAILABLE_SYMBOLS.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          {/* Market Mode Toggle */}
          <button
            type="button"
            onClick={() => onUpdateTile({ marketMode: tile.marketMode === 'SPOT' ? 'FUTURES' : 'SPOT' })}
            className={`text-[10px] font-semibold font-mono px-1.5 py-0.5 rounded transition-colors border ${
              tile.marketMode === 'FUTURES'
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                : 'bg-sky-500/15 text-sky-400 border-sky-500/40'
            }`}
            title="Toggle Spot / Perpetual Futures"
          >
            {tile.marketMode}
          </button>

          {/* Current Live Price & 24h Change */}
          <div className="flex items-baseline gap-1.5 font-mono tabular-nums truncate">
            <span className="text-xs font-semibold text-ink-primary">
              ${price > 0 ? formatSymbolPrice(price) : '---'}
            </span>
            <span className={`text-[10px] font-semibold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isPositive ? '+' : ''}{ticker.change24h.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Right Header: Interval buttons & tile controls */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Intervals */}
          <div className="flex items-center gap-0.5 bg-surface-primary p-0.5 rounded border border-line-subtle">
            {['1m', '5m', '15m', '1h', '4h', '1d'].map(int => (
              <button
                key={int}
                type="button"
                onClick={() => onUpdateTile({ interval: int })}
                className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded transition-colors ${
                  tile.interval === int
                    ? 'bg-accent text-black'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {int}
              </button>
            ))}
          </div>

          {/* Indicator toggles dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowIndicatorsModal(!showIndicatorsModal)}
              className={`p-1 rounded text-[11px] border transition-colors ${
                showIndicatorsModal 
                  ? 'bg-accent text-black border-accent'
                  : 'bg-surface-primary text-ink-muted border-line hover:text-ink-primary'
              }`}
              title="Technical Indicators"
            >
              <i className="fa-solid fa-sliders text-[10px]" aria-hidden="true"></i>
            </button>

            {showIndicatorsModal && (
              <div className="absolute right-0 top-7 w-40 bg-surface-card border border-line rounded-lg shadow-xl p-2 z-30 text-xs">
                <div className="font-semibold text-ink-primary text-[11px] mb-1.5 border-b border-line-subtle pb-1">Indicators</div>
                {(['vol', 'ma', 'ema', 'bb', 'rsi', 'macd'] as Array<keyof IndicatorState>).map(key => (
                  <label key={key} className="flex items-center justify-between py-1 cursor-pointer hover:bg-surface-subtle px-1 rounded">
                    <span className="uppercase font-mono text-[10px] text-ink-muted">{key}</span>
                    <input
                      type="checkbox"
                      checked={tile.indicators[key]}
                      onChange={(e) => {
                        onUpdateTile({
                          indicators: { ...tile.indicators, [key]: e.target.checked }
                        });
                      }}
                      className="accent-[var(--accent-color)] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Maximize / Restore Button */}
          <button
            type="button"
            onClick={onToggleMaximize}
            className="p-1 rounded bg-surface-primary text-ink-muted border border-line hover:text-ink-primary hover:border-accent/50 transition-colors text-[11px]"
            title={isMaximized ? 'Restore Matrix' : 'Maximize Pane'}
          >
            <i className={`fa-solid ${isMaximized ? 'fa-compress' : 'fa-expand'} text-[10px]`} aria-hidden="true"></i>
          </button>
        </div>
      </div>

      {/* Main Chart Canvas */}
      <div className="flex-1 min-h-[140px] relative bg-surface-primary">
        {candles && candles.length > 0 ? (
          <ChartComponent
            key={`${tile.id}-${tile.symbol}-${tile.interval}`}
            data={candles}
            candles={candles}
            symbol={tile.symbol}
            interval={tile.interval}
            currentPrice={price}
            indicators={tile.indicators}
          />
        ) : (
          <InstantLoader
            variant="chart"
            message={`Loading ${tile.symbol}`}
            subtext={`Syncing ${tile.interval} stream`}
          />
        )}
      </div>

      {/* Bottom Mini Execution Strip */}
      <div className="h-8 bg-surface-elevated border-t border-line-subtle px-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-medium text-ink-muted font-mono">QTY:</span>
          <input
            type="text"
            value={tile.quickAmount}
            onChange={(e) => onUpdateTile({ quickAmount: e.target.value })}
            className="w-16 bg-surface-primary border border-line text-ink-primary text-[10px] font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded focus:border-accent focus:outline-none"
          />
          <span className="text-[10px] font-medium text-ink-muted font-mono">{tile.symbol.replace('USDT', '')}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleQuickTrade('BUY')}
            className="px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-black font-mono font-semibold text-[10px] transition-colors"
          >
            BUY
          </button>
          <button
            type="button"
            onClick={() => handleQuickTrade('SELL')}
            className="px-2.5 py-0.5 rounded bg-rose-500 hover:bg-rose-400 text-white font-mono font-semibold text-[10px] transition-colors"
          >
            SELL
          </button>
        </div>
      </div>
    </div>
  );
};
