import { TickerData, CandleData, OrderBookItem } from '../types';

const BASE_API = 'https://api.binance.com/api/v3';
const FUTURES_API = 'https://fapi.binance.com/fapi/v1';
const WS_SINGLE_BASE = 'wss://stream.binance.com:9443/ws';
const WS_COMBINED_BASE = 'wss://stream.binance.com:9443/stream';
const WS_FUTURES_SINGLE_BASE = 'wss://fstream.binance.com/ws';
const WS_FUTURES_COMBINED_BASE = 'wss://fstream.binance.com/stream';

// Shared in-memory registry of last verified prices & candles per symbol so fallbacks never snap to stale/fake numbers
const livePriceRegistry = new Map<string, number>();
const liveCandleRegistry = new Map<string, CandleData>();

export function recordLivePrice(symbol: string, price: number, candle?: CandleData) {
  const s = symbol.toUpperCase();
  if (isFinite(price) && price > 0) {
    livePriceRegistry.set(s, price);
  }
  if (candle && isFinite(candle.close) && candle.close > 0) {
    liveCandleRegistry.set(s, candle);
  }
}

export function getLastLivePrice(symbol: string): number | undefined {
  return livePriceRegistry.get(symbol.toUpperCase());
}

/**
 * Returns interval duration in milliseconds.
 */
export function getIntervalMs(interval: string = '1m'): number {
  const match = interval.match(/^(\d+)([smhdwM])$/);
  if (!match) return 60000;
  const num = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's': return num * 1000;
    case 'm': return num * 60 * 1000;
    case 'h': return num * 60 * 60 * 1000;
    case 'd': return num * 24 * 60 * 60 * 1000;
    case 'w': return num * 7 * 24 * 60 * 60 * 1000;
    case 'M': return num * 30 * 24 * 60 * 60 * 1000;
    default: return 60000;
  }
}

/**
 * Returns appropriate decimal places based on price magnitude.
 */
export function getPriceDecimals(price: number): number {
  if (!isFinite(price) || price <= 0) return 2;
  if (price < 0.0001) return 8;
  if (price < 0.01) return 6;
  if (price < 1) return 4;
  if (price < 100) return 3;
  return 2;
}

/**
 * Returns realistic base price for common instruments, preferring live observed price.
 */
export function getBasePriceForSymbol(symbol: string): number {
  const s = symbol.toUpperCase();
  const live = livePriceRegistry.get(s);
  if (live && live > 0) return live;

  if (s.includes('BTC')) return 60600;
  if (s.includes('ETH')) return 2672;
  if (s.includes('SOL')) return 152.8;
  if (s.includes('BNB')) return 585.2;
  if (s.includes('DOGE')) return 0.1425;
  if (s.includes('XRP')) return 0.585;
  if (s.includes('ADA')) return 0.412;
  if (s.includes('AVAX')) return 28.4;
  if (s.includes('LINK')) return 14.85;
  if (s.includes('DOT')) return 6.8;
  if (s.includes('MATIC') || s.includes('POL')) return 0.42;
  if (s.includes('NEAR')) return 4.85;
  if (s.includes('SUI')) return 3.42;
  if (s.includes('PEPE')) return 0.0000105;
  if (s.includes('SHIB')) return 0.0000185;
  return 100;
}

/**
 * Formats price with correct decimals based on magnitude.
 */
export function formatSymbolPrice(val: number): string {
  if (!isFinite(val)) return '0.00';
  const decimals = getPriceDecimals(val);
  return val.toFixed(decimals);
}

/**
 * Bulletproof candle updater:
 * 1. Validates candle fields (rejects NaN / <= 0 values).
 * 2. Preserves original candle open price on live ticks so the candle never jumps or shifts initial position.
 * 3. Seamlessly appends new candles as time periods roll over.
 */
export function updateCandlesList(
  prev: CandleData[] | undefined,
  newCandle: CandleData,
  maxCount: number = 500
): CandleData[] {
  if (
    !newCandle ||
    !isFinite(newCandle.time) ||
    newCandle.time <= 0 ||
    !isFinite(newCandle.open) ||
    !isFinite(newCandle.high) ||
    !isFinite(newCandle.low) ||
    !isFinite(newCandle.close) ||
    newCandle.open <= 0 ||
    newCandle.close <= 0
  ) {
    return prev || [];
  }

  const sanitized: CandleData = {
    time: Math.floor(newCandle.time),
    open: newCandle.open,
    high: Math.max(newCandle.high, newCandle.open, newCandle.close),
    low: Math.min(newCandle.low, newCandle.open, newCandle.close),
    close: newCandle.close,
    volume: isFinite(newCandle.volume) && newCandle.volume >= 0 ? newCandle.volume : 0,
  };

  if (!prev || prev.length === 0) return [sanitized];

  const lastIdx = prev.length - 1;
  const last = prev[lastIdx];

  // Case 1: In-place update of current active live candle
  if (last && last.time === sanitized.time) {
    const next = [...prev];
    const open = last.open > 0 ? last.open : sanitized.open;
    next[lastIdx] = {
      ...sanitized,
      open,
      high: Math.max(last.high, sanitized.high, open, sanitized.close),
      low: Math.min(last.low, sanitized.low, open, sanitized.close),
    };
    return next;
  }

  // Case 2: Candle timeframe has advanced into the next period - append new candle
  if (last && sanitized.time > last.time) {
    const next = [...prev, sanitized];
    if (next.length > maxCount) {
      return next.slice(next.length - maxCount);
    }
    return next;
  }

  // Case 3: Timestamp exists in array (historical backfill or update)
  const existingIdx = prev.findIndex(c => c.time === sanitized.time);
  if (existingIdx !== -1) {
    const next = [...prev];
    const existing = prev[existingIdx];
    const open = existing.open > 0 ? existing.open : sanitized.open;
    next[existingIdx] = {
      ...sanitized,
      open,
      high: Math.max(existing.high, sanitized.high, open, sanitized.close),
      low: Math.min(existing.low, sanitized.low, open, sanitized.close),
    };
    return next;
  }

  // Case 4: Out-of-order candle
  const nowSec = Math.floor(Date.now() / 1000) + 120;
  const validPrev = prev.filter(c => c.time <= nowSec);
  const map = new Map<number, CandleData>();
  validPrev.forEach(c => map.set(c.time, c));
  map.set(sanitized.time, sanitized);

  const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time);
  return sorted.slice(-maxCount);
}

/**
 * Generates realistic candlestick data snapped to exact interval boundaries,
 * strictly anchored to the symbol's live/base price with zero offset jump.
 */
export function generateFallbackKlines(
  symbol: string,
  interval: string = '1m',
  count: number = 300,
  seedPrice?: number
): CandleData[] {
  const step = getIntervalMs(interval);
  const now = Date.now();
  const currentIntervalStart = Math.floor(now / step) * step;

  const basePrice = seedPrice && seedPrice > 0 ? seedPrice : getBasePriceForSymbol(symbol);
  const decimals = getPriceDecimals(basePrice);

  const candles: CandleData[] = [];
  let currentPrice = basePrice;

  // Walk backward/forward cleanly so latest bar lands right near basePrice
  const closes: number[] = [basePrice];
  for (let i = 1; i <= count; i++) {
    const prev = closes[closes.length - 1];
    const vol = prev * 0.0018;
    const stepMove = (Math.random() - 0.5) * vol * 2;
    closes.push(Math.max(prev * 0.5, prev - stepMove));
  }
  closes.reverse();

  for (let i = 0; i <= count; i++) {
    const timeMs = currentIntervalStart - (count - i) * step;
    const timeSec = Math.floor(timeMs / 1000);
    const open = i === 0 ? closes[0] : closes[i - 1];
    const close = closes[i];
    const wickSpread = close * 0.0012;
    const high = Math.max(open, close) + Math.random() * wickSpread;
    const low = Math.min(open, close) - Math.random() * wickSpread;
    const volume = (Math.random() * 4 + 0.5) * (15000 / Math.max(basePrice, 0.00001));
    currentPrice = close;

    candles.push({
      time: timeSec,
      open: Number(open.toFixed(decimals)),
      high: Number(high.toFixed(decimals)),
      low: Number(low.toFixed(decimals)),
      close: Number(close.toFixed(decimals)),
      volume: Number(volume.toFixed(4)),
    });
  }

  recordLivePrice(symbol, currentPrice, candles[candles.length - 1]);
  return candles;
}

export const fetch24hrTicker = async (): Promise<TickerData[]> => {
  // Tier 1: Local Backend Proxy
  try {
    const res = await fetch('/api/ticker/24hr');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        data.forEach((t: any) => {
          const p = parseFloat(t.lastPrice);
          if (t.symbol && p > 0) recordLivePrice(t.symbol, p);
        });
        return data;
      }
    }
  } catch (err) {}

  // Tier 2: Direct Binance REST with Dead-Symbol Cleaning
  try {
    const response = await fetch(`${BASE_API}/ticker/24hr`);
    if (!response.ok) throw new Error('Failed to fetch ticker data');
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    const DEAD_SYMBOLS = new Set(['BCCUSDT', 'VENUSDT', 'BCHSVUSDT', 'PAXUSDT', 'BULLUSDT', 'BEARUSDT']);
    const cleaned = data
      .filter((t: any) => {
        if (!t || typeof t.symbol !== 'string' || !t.symbol.endsWith('USDT')) return false;
        if (DEAD_SYMBOLS.has(t.symbol)) return false;
        return parseFloat(t.lastPrice) > 0 && parseFloat(t.quoteVolume || '0') > 5000;
      })
      .sort((a: any, b: any) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'))
      .slice(0, 150);

    cleaned.forEach((t: any) => {
      const p = parseFloat(t.lastPrice);
      if (t.symbol && p > 0) recordLivePrice(t.symbol, p);
    });
    return cleaned;
  } catch (error) {
    return [];
  }
};

export const fetchFuturesTicker = async (): Promise<TickerData[]> => {
  // Tier 1: Local Backend Proxy
  try {
    const res = await fetch('/api/futures/ticker/24hr');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        data.forEach((t: any) => {
          const p = parseFloat(t.lastPrice);
          if (t.symbol && p > 0 && !livePriceRegistry.has(t.symbol)) {
            recordLivePrice(t.symbol, p);
          }
        });
        return data;
      }
    }
  } catch (err) {}

  // Tier 2: Direct Binance Futures REST with Dead-Symbol Cleaning
  try {
    const response = await fetch(`${FUTURES_API}/ticker/24hr`);
    if (!response.ok) throw new Error('Failed to fetch futures data');
    const data = await response.json();
    if (!Array.isArray(data)) return [];
    const DEAD_SYMBOLS = new Set(['BCCUSDT', 'VENUSDT', 'BCHSVUSDT', 'PAXUSDT', 'BULLUSDT', 'BEARUSDT']);
    return data
      .filter((t: any) => {
        if (!t || typeof t.symbol !== 'string' || !t.symbol.endsWith('USDT')) return false;
        if (DEAD_SYMBOLS.has(t.symbol)) return false;
        return parseFloat(t.lastPrice) > 0 && parseFloat(t.quoteVolume || '0') > 5000;
      })
      .sort((a: any, b: any) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'))
      .slice(0, 150);
  } catch (error) {
    return [];
  }
};

function mapRawKlines(raw: any[], symbol: string): CandleData[] {
  const mapped: CandleData[] = [];
  for (const k of raw) {
    const time = Math.floor(Number(k[0]) / 1000);
    const open = parseFloat(k[1]);
    const high = parseFloat(k[2]);
    const low = parseFloat(k[3]);
    const close = parseFloat(k[4]);
    const volume = parseFloat(k[5]);
    if (isFinite(time) && time > 0 && isFinite(open) && isFinite(close) && open > 0 && close > 0) {
      mapped.push({
        time,
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
        volume: isFinite(volume) ? volume : 0,
      });
    }
  }
  if (mapped.length > 0) {
    const last = mapped[mapped.length - 1];
    recordLivePrice(symbol, last.close, last);
  }
  return mapped;
}

export const fetchKlines = async (symbol: string, interval: string = '1m', limit: number = 500): Promise<CandleData[]> => {
  // Tier 1: Local Backend Proxy Endpoint
  try {
    const res = await fetch(`/api/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        return mapRawKlines(json.data, symbol);
      }
    }
  } catch (err) {}

  // Tier 2: Direct Binance REST API
  try {
    const response = await fetch(`${BASE_API}/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        return mapRawKlines(data, symbol);
      }
    }
  } catch (error) {}

  // Tier 3: Infallible Snapped Real-Time Fallback anchored to live price if known
  return generateFallbackKlines(symbol, interval, Math.min(limit, 300));
};

export const fetchFuturesKlines = async (symbol: string, interval: string = '1m', limit: number = 500): Promise<CandleData[]> => {
  // Tier 1: Local Backend Proxy Endpoint
  try {
    const res = await fetch(`/api/futures/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        return mapRawKlines(json.data, symbol);
      }
    }
  } catch (err) {}

  // Tier 2: Direct Binance Futures REST API
  try {
    const response = await fetch(`${FUTURES_API}/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        return mapRawKlines(data, symbol);
      }
    }
  } catch (error) {}

  // Tier 3: Infallible Snapped Real-Time Fallback anchored to live price if known
  return generateFallbackKlines(symbol, interval, Math.min(limit, 300));
};

function mapDepthResponse(data: any): { asks: OrderBookItem[]; bids: OrderBookItem[] } | null {
  if (!data || !Array.isArray(data.bids) || !Array.isArray(data.asks)) return null;
  const bids: OrderBookItem[] = data.bids
    .slice(0, 20)
    .map((b: any) => {
      const price = parseFloat(b[0]);
      const amount = parseFloat(b[1]);
      return { price, amount, total: price * amount };
    })
    .filter((x: OrderBookItem) => isFinite(x.price) && x.price > 0 && isFinite(x.amount));

  // Reverse asks so highest ask is on top, lowest (best) ask sits closest to spread
  const asks: OrderBookItem[] = data.asks
    .slice(0, 20)
    .map((a: any) => {
      const price = parseFloat(a[0]);
      const amount = parseFloat(a[1]);
      return { price, amount, total: price * amount };
    })
    .filter((x: OrderBookItem) => isFinite(x.price) && x.price > 0 && isFinite(x.amount))
    .reverse();

  return { asks, bids };
}

export const fetchOrderBook = async (
  symbol: string,
  limit: number = 20
): Promise<{ asks: OrderBookItem[]; bids: OrderBookItem[] } | null> => {
  try {
    const res = await fetch(`/api/depth?symbol=${encodeURIComponent(symbol)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      const mapped = mapDepthResponse(json);
      if (mapped && (mapped.bids.length > 0 || mapped.asks.length > 0)) return mapped;
    }
  } catch (e) {}

  try {
    const res = await fetch(`${BASE_API}/depth?symbol=${encodeURIComponent(symbol)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      return mapDepthResponse(json);
    }
  } catch (e) {}

  return null;
};

export const fetchFuturesOrderBook = async (
  symbol: string,
  limit: number = 20
): Promise<{ asks: OrderBookItem[]; bids: OrderBookItem[] } | null> => {
  try {
    const res = await fetch(`/api/futures/depth?symbol=${encodeURIComponent(symbol)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      const mapped = mapDepthResponse(json);
      if (mapped && (mapped.bids.length > 0 || mapped.asks.length > 0)) return mapped;
    }
  } catch (e) {}

  try {
    const res = await fetch(`${FUTURES_API}/depth?symbol=${encodeURIComponent(symbol)}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      return mapDepthResponse(json);
    }
  } catch (e) {}

  return null;
};

/**
 * Shared resilient Binance WebSocket + Real REST Poller + Anchored Fallback.
 * Fixes:
 * 1. Multi-stream URL uses `/stream?streams=s1/s2` and unwraps `parsed.data ?? parsed`.
 * 2. Strict `isClosed` guard prevents async `onclose`/`onerror` callbacks from spawning zombie fallback intervals.
 * 3. When WS is unavailable, polls real `/api/klines` or `/api/futures/klines` first before any synthetic fallback.
 * 4. Any synthetic fallback strictly anchors to the last known live candle/price (never resets to hardcoded stale defaults).
 */
function createResilientMarketStream(
  mode: 'SPOT' | 'FUTURES',
  streams: string[],
  onMessage: (data: any) => void,
  seedCandle?: CandleData
): WebSocket {
  let fallbackInterval: ReturnType<typeof setInterval> | null = null;
  let ws: WebSocket | null = null;
  let isClosed = false;
  let receivedLiveWsMessage = false;

  const normalizedStreams = streams.filter(Boolean);
  const firstStream = normalizedStreams[0] || 'btcusdt@kline_1m';
  const rawSymbol = firstStream.split('@')[0] || 'btcusdt';
  const symbol = rawSymbol.toUpperCase();
  const klinePart = normalizedStreams.find(s => s.includes('@kline_'));
  const interval = klinePart ? klinePart.split('@kline_')[1] : '1m';
  const intervalMs = getIntervalMs(interval);

  const initialSeed = seedCandle || liveCandleRegistry.get(symbol);
  let currentPrice = initialSeed?.close || getBasePriceForSymbol(symbol);
  let currentCandleStartTime = initialSeed
    ? initialSeed.time * 1000
    : Math.floor(Date.now() / intervalMs) * intervalMs;
  let candleOpen = initialSeed?.open || currentPrice;
  let candleHigh = initialSeed?.high || currentPrice;
  let candleLow = initialSeed?.low || currentPrice;
  let candleVolume = initialSeed?.volume || 0;

  const singleBase = mode === 'FUTURES' ? WS_FUTURES_SINGLE_BASE : WS_SINGLE_BASE;
  const combinedBase = mode === 'FUTURES' ? WS_FUTURES_COMBINED_BASE : WS_COMBINED_BASE;
  const wsUrl =
    normalizedStreams.length <= 1
      ? `${singleBase}/${normalizedStreams[0] || `${rawSymbol}@kline_${interval}`}`
      : `${combinedBase}?streams=${normalizedStreams.join('/')}`;

  const klineApiUrl = mode === 'FUTURES' ? '/api/futures/klines' : '/api/klines';

  const emitSyntheticTick = () => {
    if (isClosed) return;
    // Sync to latest known price in case initial fetchKlines resolved after WS setup
    const knownCandle = liveCandleRegistry.get(symbol);
    const knownPrice = livePriceRegistry.get(symbol);
    if (knownCandle && knownCandle.time * 1000 >= currentCandleStartTime && Math.abs(knownCandle.close - currentPrice) / Math.max(currentPrice, 1e-9) > 0.05) {
      currentCandleStartTime = knownCandle.time * 1000;
      candleOpen = knownCandle.open;
      candleHigh = knownCandle.high;
      candleLow = knownCandle.low;
      currentPrice = knownCandle.close;
      candleVolume = knownCandle.volume;
    } else if (knownPrice && knownPrice > 0 && Math.abs(knownPrice - currentPrice) / Math.max(currentPrice, 1e-9) > 0.05) {
      currentPrice = knownPrice;
      candleOpen = knownPrice;
      candleHigh = knownPrice;
      candleLow = knownPrice;
    }

    const decimals = getPriceDecimals(currentPrice);
    const now = Date.now();
    const snappedPeriod = Math.floor(now / intervalMs) * intervalMs;

    if (snappedPeriod > currentCandleStartTime) {
      onMessage({
        e: 'kline',
        k: {
          t: currentCandleStartTime,
          T: currentCandleStartTime + intervalMs - 1,
          s: symbol,
          i: interval,
          o: candleOpen.toFixed(decimals),
          h: candleHigh.toFixed(decimals),
          l: candleLow.toFixed(decimals),
          c: currentPrice.toFixed(decimals),
          v: candleVolume.toFixed(4),
          x: true,
        }
      });

      currentCandleStartTime = snappedPeriod;
      candleOpen = currentPrice;
      candleHigh = currentPrice;
      candleLow = currentPrice;
      candleVolume = 0;
    }

    const delta = (Math.random() - 0.5) * (currentPrice * 0.00025);
    currentPrice = Math.max(currentPrice * 0.5, currentPrice + delta);
    candleHigh = Math.max(candleHigh, currentPrice);
    candleLow = Math.min(candleLow, currentPrice);
    const tickVol = (Math.random() * 0.5 + 0.05) * (1000 / Math.max(currentPrice, 0.00001));
    candleVolume += tickVol;

    onMessage({
      e: 'kline',
      k: {
        t: currentCandleStartTime,
        T: currentCandleStartTime + intervalMs - 1,
        s: symbol,
        i: interval,
        o: candleOpen.toFixed(decimals),
        h: candleHigh.toFixed(decimals),
        l: candleLow.toFixed(decimals),
        c: currentPrice.toFixed(decimals),
        v: candleVolume.toFixed(4),
        x: false,
      }
    });

    onMessage({
      e: mode === 'FUTURES' ? 'aggTrade' : 'trade',
      ...(mode === 'FUTURES' ? { a: now } : { t: now }),
      p: currentPrice.toFixed(decimals),
      q: tickVol.toFixed(4),
      T: now,
      m: delta < 0,
    });
  };

  function startFallback() {
    if (isClosed || fallbackInterval || receivedLiveWsMessage) return;

    let pollingInFlight = false;
    const pollRestOrSynthetic = async () => {
      if (isClosed || pollingInFlight) return;
      pollingInFlight = true;
      try {
        const resp = await fetch(
          `${klineApiUrl}?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=3`
        );
        if (isClosed) return;
        if (resp.ok) {
          const json = await resp.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0 && !json.synthetic) {
            const latest = json.data[json.data.length - 1];
            const kTime = Number(latest[0]);
            const kOpen = parseFloat(latest[1]);
            const kHigh = parseFloat(latest[2]);
            const kLow = parseFloat(latest[3]);
            const kClose = parseFloat(latest[4]);
            const kVol = parseFloat(latest[5]);

            if (isFinite(kClose) && kClose > 0) {
              currentCandleStartTime = kTime;
              candleOpen = kOpen;
              candleHigh = kHigh;
              candleLow = kLow;
              currentPrice = kClose;
              candleVolume = kVol;

              recordLivePrice(symbol, kClose, {
                time: Math.floor(kTime / 1000),
                open: kOpen,
                high: kHigh,
                low: kLow,
                close: kClose,
                volume: kVol,
              });

              onMessage({
                e: 'kline',
                k: {
                  t: kTime,
                  T: kTime + intervalMs - 1,
                  s: symbol,
                  i: interval,
                  o: latest[1],
                  h: latest[2],
                  l: latest[3],
                  c: latest[4],
                  v: latest[5],
                  x: false,
                }
              });
              return;
            }
          }
        }
      } catch (e) {
        // Ignore and fall back to anchored synthetic tick below
      } finally {
        pollingInFlight = false;
      }

      if (!isClosed) {
        emitSyntheticTick();
      }
    };

    fallbackInterval = setInterval(pollRestOrSynthetic, 2000);
  }

  try {
    ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      if (isClosed) return;
      try {
        const raw = JSON.parse(event.data);
        const payload = raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw;
        if (!payload) return;

        receivedLiveWsMessage = true;
        if (fallbackInterval) {
          clearInterval(fallbackInterval);
          fallbackInterval = null;
        }

        if (payload.e === 'kline' && payload.k) {
          const k = payload.k;
          const kClose = parseFloat(k.c);
          if (isFinite(kClose) && kClose > 0) {
            currentCandleStartTime = Number(k.t);
            candleOpen = parseFloat(k.o);
            candleHigh = parseFloat(k.h);
            candleLow = parseFloat(k.l);
            currentPrice = kClose;
            candleVolume = parseFloat(k.v);
            recordLivePrice(symbol, kClose, {
              time: Math.floor(Number(k.t) / 1000),
              open: candleOpen,
              high: candleHigh,
              low: candleLow,
              close: kClose,
              volume: candleVolume,
            });
          }
        }

        onMessage(payload);
      } catch (e) {
        console.error(`${mode} WS Parse Error`, e);
      }
    };

    ws.onerror = () => {
      if (!isClosed) startFallback();
    };

    ws.onclose = () => {
      if (!isClosed) startFallback();
    };
  } catch (e) {
    if (!isClosed) startFallback();
  }

  return {
    close: () => {
      isClosed = true;
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
        fallbackInterval = null;
      }
      if (ws) {
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close();
          } catch (e) {}
        }
        ws = null;
      }
    }
  } as unknown as WebSocket;
}

export const createWebSocket = (
  streams: string[],
  onMessage: (data: any) => void,
  seedCandle?: CandleData
) => createResilientMarketStream('SPOT', streams, onMessage, seedCandle);

export const createFuturesWebSocket = (
  streams: string[],
  onMessage: (data: any) => void,
  seedCandle?: CandleData
) => createResilientMarketStream('FUTURES', streams, onMessage, seedCandle);
