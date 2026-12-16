import express from 'express';
import cors from 'cors';
import axios from 'axios';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import ccxt from 'ccxt';
import { 
  encrypt, 
  decrypt, 
  loadDatabase, 
  saveDatabase 
} from './services/backendService';
import { PreTradeRiskEngine } from './services/riskEngine';
import { SmartOrderRouter } from './services/smartOrderRouter';
import { SmartOrderRequest, DOMPriceLevel } from './types';
import { mcpServerService, MCP_TOOLS, MCP_RESOURCES, MCP_PROMPTS } from './services/mcpService';
import { agentSwarmEngine } from './services/agentSwarmEngine';
import { rlExecutionEngine } from './services/rlExecutionEngine';
import { genBacktestEngine, MACRO_REGIMES } from './services/genBacktestEngine';
import { pqcClearingService } from './services/pqcClearingService';
import { qapoEngine } from './services/qapoEngine';
import { neuromorphicEngine } from './services/neuromorphicEngine';
import { sovereignCbdcService } from './services/sovereignCbdcService';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // --- PHASE 1: SERVER SKELETON & CONNECTIVITY ---

  // Server Status Endpoint
  app.get('/api/status', (req, res) => {
    const start = Date.now();
    res.json({
      success: true,
      status: 'ONLINE',
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
      version: '1.2.0',
    });
  });

  // Public market details from CCXT
  app.get('/api/market/btc', async (req, res) => {
    try {
      const exchange = new ccxt.binance({ enableRateLimit: true });
      const ticker = await exchange.fetchTicker('BTC/USDT');
      res.json({
        success: true,
        exchange: 'binance',
        symbol: ticker.symbol,
        lastPrice: ticker.last,
        high: ticker.high,
        low: ticker.low,
        volume: ticker.baseVolume,
        quoteVolume: ticker.quoteVolume,
        timestamp: ticker.timestamp
      });
    } catch (error: any) {
      console.error('CCXT Market Fetch Error:', error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // In-memory cache for market data to prevent rate limits, CORS issues, and stale/jumpy fallbacks
  let spotTickerCache: { data: any[]; timestamp: number } = { data: [], timestamp: 0 };
  let futuresTickerCache: { data: any[]; timestamp: number } = { data: [], timestamp: 0 };
  const lastKnownPrices = new Map<string, number>();
  const spotKlineCache = new Map<string, { data: any[]; timestamp: number }>();
  const futuresKlineCache = new Map<string, { data: any[]; timestamp: number }>();

  const getPriceDecimals = (price: number): number => {
    if (!isFinite(price) || price <= 0) return 2;
    if (price < 0.0001) return 8;
    if (price < 0.01) return 6;
    if (price < 1) return 4;
    if (price < 100) return 3;
    return 2;
  };

  const getFallbackBasePrice = (symbol: string): number => {
    const s = symbol.toUpperCase();
    const cached = lastKnownPrices.get(s);
    if (cached && cached > 0) return cached;
    const spotTick = spotTickerCache.data.find((t: any) => t.symbol === s);
    if (spotTick && parseFloat(spotTick.lastPrice) > 0) return parseFloat(spotTick.lastPrice);
    const futTick = futuresTickerCache.data.find((t: any) => t.symbol === s);
    if (futTick && parseFloat(futTick.lastPrice) > 0) return parseFloat(futTick.lastPrice);
    const preset = BASE_POPULAR_PAIRS.find((p) => p.symbol === s);
    if (preset) return parseFloat(preset.lastPrice);
    if (s.includes('BTC')) return 60600;
    if (s.includes('ETH')) return 2670;
    if (s.includes('SOL')) return 152;
    if (s.includes('BNB')) return 585;
    if (s.includes('DOGE')) return 0.14;
    if (s.includes('XRP')) return 0.58;
    if (s.includes('ADA')) return 0.41;
    if (s.includes('PEPE')) return 0.0000105;
    if (s.includes('SHIB')) return 0.0000185;
    return 100;
  };

  const buildSyntheticKlines = (symbol: string, interval: string, limit: number) => {
    const now = Date.now();
    const intervalMs: Record<string, number> = {
      '1s': 1000,
      '1m': 60000,
      '3m': 180000,
      '5m': 300000,
      '15m': 900000,
      '30m': 1800000,
      '1h': 3600000,
      '2h': 7200000,
      '4h': 14400000,
      '1d': 86400000,
      '1w': 604800000,
    };
    const step = intervalMs[interval] || 60000;
    const snappedEnd = Math.floor(now / step) * step;
    const basePrice = getFallbackBasePrice(symbol);
    const decimals = getPriceDecimals(basePrice);

    const syntheticKlines: any[] = [];
    let currentClose = basePrice;
    for (let i = limit - 1; i >= 0; i--) {
      const openTime = snappedEnd - i * step;
      const volatility = currentClose * 0.0018;
      const change = (Math.random() - 0.5) * volatility * 2;
      const open = currentClose;
      const close = Math.max(open * 0.5, open + change);
      const high = Math.max(open, close) + Math.random() * volatility * 0.6;
      const low = Math.min(open, close) - Math.random() * volatility * 0.6;
      const volume = (Math.random() * 5 + 0.5) * (10000 / Math.max(basePrice, 0.00001));
      currentClose = close;
      syntheticKlines.push([
        openTime,
        open.toFixed(decimals),
        high.toFixed(decimals),
        low.toFixed(decimals),
        close.toFixed(decimals),
        volume.toFixed(4)
      ]);
    }
    return syntheticKlines;
  };

  // Proxy /api/klines for frontend charts to prevent CORS and geo-blocking issues
  app.get('/api/klines', async (req, res) => {
    const symbol = (req.query.symbol as string || 'BTCUSDT').toUpperCase();
    const interval = (req.query.interval as string || '1m');
    const limit = Math.min(parseInt(req.query.limit as string || '500', 10), 1000);
    const cacheKey = `${symbol}_${interval}_${limit}`;

    try {
      // 1. First attempt: Direct Binance REST with quick timeout
      const binanceRes = await axios.get(`https://api.binance.com/api/v3/klines`, {
        params: { symbol, interval, limit },
        timeout: 3000,
        headers: { 'Accept': 'application/json' }
      });
      if (Array.isArray(binanceRes.data) && binanceRes.data.length > 0) {
        const lastCandle = binanceRes.data[binanceRes.data.length - 1];
        const lastClose = parseFloat(lastCandle[4]);
        if (lastClose > 0) lastKnownPrices.set(symbol, lastClose);
        spotKlineCache.set(cacheKey, { data: binanceRes.data, timestamp: Date.now() });
        return res.json({ success: true, data: binanceRes.data });
      }
    } catch (e: any) {
      // Direct call failed or timed out, attempt CCXT fallback
    }

    try {
      // 2. Second attempt: CCXT ohlcv
      const formattedPair = symbol.endsWith('USDT')
        ? `${symbol.replace('USDT', '')}/USDT`
        : symbol;
      const exchange = new ccxt.binance({ enableRateLimit: true, timeout: 3000 });
      const ohlcv = await exchange.fetchOHLCV(formattedPair, interval, undefined, limit);
      if (Array.isArray(ohlcv) && ohlcv.length > 0) {
        const mapped = ohlcv.map(k => [
          k[0],
          k[1]?.toString() || '0',
          k[2]?.toString() || '0',
          k[3]?.toString() || '0',
          k[4]?.toString() || '0',
          k[5]?.toString() || '0'
        ]);
        const lastClose = parseFloat(String(mapped[mapped.length - 1][4]));
        if (lastClose > 0) lastKnownPrices.set(symbol, lastClose);
        spotKlineCache.set(cacheKey, { data: mapped, timestamp: Date.now() });
        return res.json({ success: true, data: mapped });
      }
    } catch (e: any) {
      // Fall through to cached or synthetic generation below
    }

    const cached = spotKlineCache.get(cacheKey);
    if (cached && cached.data.length > 0 && Date.now() - cached.timestamp < 60000) {
      return res.json({ success: true, data: cached.data, cached: true });
    }

    // 3. Fallback: High-fidelity synthetic klines anchored to last known price
    const syntheticKlines = buildSyntheticKlines(symbol, interval, limit);
    return res.json({ success: true, data: syntheticKlines, synthetic: true });
  });

  // Proxy /api/futures/klines
  app.get('/api/futures/klines', async (req, res) => {
    const symbol = (req.query.symbol as string || 'BTCUSDT').toUpperCase();
    const interval = (req.query.interval as string || '1m');
    const limit = Math.min(parseInt(req.query.limit as string || '500', 10), 1000);
    const cacheKey = `${symbol}_${interval}_${limit}`;

    try {
      const fapiRes = await axios.get(`https://fapi.binance.com/fapi/v1/klines`, {
        params: { symbol, interval, limit },
        timeout: 3000,
        headers: { 'Accept': 'application/json' }
      });
      if (Array.isArray(fapiRes.data) && fapiRes.data.length > 0) {
        const lastCandle = fapiRes.data[fapiRes.data.length - 1];
        const lastClose = parseFloat(lastCandle[4]);
        if (lastClose > 0) lastKnownPrices.set(symbol, lastClose);
        futuresKlineCache.set(cacheKey, { data: fapiRes.data, timestamp: Date.now() });
        return res.json({ success: true, data: fapiRes.data });
      }
    } catch (e: any) {
      // Fallback to cached or spot endpoint
    }

    const cached = futuresKlineCache.get(cacheKey);
    if (cached && cached.data.length > 0 && Date.now() - cached.timestamp < 60000) {
      return res.json({ success: true, data: cached.data, cached: true });
    }

    try {
      const spotRes = await axios.get(`https://api.binance.com/api/v3/klines`, {
        params: { symbol, interval, limit },
        timeout: 2500
      });
      if (Array.isArray(spotRes.data) && spotRes.data.length > 0) {
        return res.json({ success: true, data: spotRes.data });
      }
    } catch (e: any) {}

    return res.json({ success: true, data: buildSyntheticKlines(symbol, interval, limit), synthetic: true });
  });

  // Proxy /api/depth (Spot Order Book)
  app.get('/api/depth', async (req, res) => {
    const symbol = (req.query.symbol as string || 'BTCUSDT').toUpperCase();
    const limit = Math.min(parseInt(req.query.limit as string || '20', 10), 100);
    try {
      const binanceRes = await axios.get(`https://api.binance.com/api/v3/depth`, {
        params: { symbol, limit },
        timeout: 2500,
        headers: { 'Accept': 'application/json' }
      });
      if (binanceRes.data && Array.isArray(binanceRes.data.bids) && Array.isArray(binanceRes.data.asks)) {
        const bestBid = parseFloat(binanceRes.data.bids[0]?.[0] || '0');
        const bestAsk = parseFloat(binanceRes.data.asks[0]?.[0] || '0');
        if (bestBid > 0 && bestAsk > 0) {
          lastKnownPrices.set(symbol, (bestBid + bestAsk) / 2);
        }
        return res.json({ success: true, ...binanceRes.data });
      }
    } catch (e: any) {}

    // Fallback depth anchored strictly to last known price
    const mid = getFallbackBasePrice(symbol);
    const decimals = getPriceDecimals(mid);
    const bids: [string, string][] = [];
    const asks: [string, string][] = [];
    for (let i = 1; i <= limit; i++) {
      bids.push([(mid * (1 - i * 0.0002)).toFixed(decimals), (Math.random() * 2 + 0.1).toFixed(4)]);
      asks.push([(mid * (1 + i * 0.0002)).toFixed(decimals), (Math.random() * 2 + 0.1).toFixed(4)]);
    }
    return res.json({ success: true, lastUpdateId: Date.now(), bids, asks, synthetic: true });
  });

  // Proxy /api/futures/depth (Futures Order Book)
  app.get('/api/futures/depth', async (req, res) => {
    const symbol = (req.query.symbol as string || 'BTCUSDT').toUpperCase();
    const limit = Math.min(parseInt(req.query.limit as string || '20', 10), 100);
    try {
      const fapiRes = await axios.get(`https://fapi.binance.com/fapi/v1/depth`, {
        params: { symbol, limit },
        timeout: 2500,
        headers: { 'Accept': 'application/json' }
      });
      if (fapiRes.data && Array.isArray(fapiRes.data.bids) && Array.isArray(fapiRes.data.asks)) {
        const bestBid = parseFloat(fapiRes.data.bids[0]?.[0] || '0');
        const bestAsk = parseFloat(fapiRes.data.asks[0]?.[0] || '0');
        if (bestBid > 0 && bestAsk > 0) {
          lastKnownPrices.set(symbol, (bestBid + bestAsk) / 2);
        }
        return res.json({ success: true, ...fapiRes.data });
      }
    } catch (e: any) {}

    const mid = getFallbackBasePrice(symbol);
    const decimals = getPriceDecimals(mid);
    const bids: [string, string][] = [];
    const asks: [string, string][] = [];
    for (let i = 1; i <= limit; i++) {
      bids.push([(mid * (1 - i * 0.0002)).toFixed(decimals), (Math.random() * 5 + 0.2).toFixed(4)]);
      asks.push([(mid * (1 + i * 0.0002)).toFixed(decimals), (Math.random() * 5 + 0.2).toFixed(4)]);
    }
    return res.json({ success: true, lastUpdateId: Date.now(), bids, asks, synthetic: true });
  });

  const BASE_POPULAR_PAIRS = [
    { symbol: 'BTCUSDT', lastPrice: '60600.00', priceChangePercent: '-0.32', volume: '18500.5', quoteVolume: '1121100000', highPrice: '61400.00', lowPrice: '59800.00' },
    { symbol: 'ETHUSDT', lastPrice: '2672.50', priceChangePercent: '+0.15', volume: '252000.0', quoteVolume: '673400000', highPrice: '2710.00', lowPrice: '2615.00' },
    { symbol: 'SOLUSDT', lastPrice: '152.80', priceChangePercent: '+3.45', volume: '3200000.0', quoteVolume: '488960000', highPrice: '156.40', lowPrice: '146.20' },
    { symbol: 'BNBUSDT', lastPrice: '585.20', priceChangePercent: '+1.62', volume: '135000.0', quoteVolume: '79002000', highPrice: '592.00', lowPrice: '575.00' },
    { symbol: 'DOGEUSDT', lastPrice: '0.1425', priceChangePercent: '+5.20', volume: '620000000.0', quoteVolume: '88350000', highPrice: '0.1490', lowPrice: '0.1340' },
    { symbol: 'AVAXUSDT', lastPrice: '28.40', priceChangePercent: '+2.10', volume: '1800000.0', quoteVolume: '51120000', highPrice: '29.20', lowPrice: '27.50' },
    { symbol: 'SUIUSDT', lastPrice: '3.42', priceChangePercent: '+8.90', volume: '24000000.0', quoteVolume: '82080000', highPrice: '3.58', lowPrice: '3.12' },
    { symbol: 'LINKUSDT', lastPrice: '14.85', priceChangePercent: '+1.40', volume: '3100000.0', quoteVolume: '46035000', highPrice: '15.20', lowPrice: '14.40' },
    { symbol: 'PEPEUSDT', lastPrice: '0.0000105', priceChangePercent: '+6.80', volume: '4500000000000.0', quoteVolume: '47250000', highPrice: '0.0000112', lowPrice: '0.0000098' },
    { symbol: 'ADAUSDT', lastPrice: '0.4120', priceChangePercent: '-0.85', volume: '65000000.0', quoteVolume: '26780000', highPrice: '0.4280', lowPrice: '0.4050' },
    { symbol: 'NEARUSDT', lastPrice: '4.85', priceChangePercent: '+4.20', volume: '7200000.0', quoteVolume: '34920000', highPrice: '5.05', lowPrice: '4.62' },
    { symbol: 'APTUSDT', lastPrice: '8.40', priceChangePercent: '+1.90', volume: '3500000.0', quoteVolume: '29400000', highPrice: '8.65', lowPrice: '8.15' },
    { symbol: 'TAOUSDT', lastPrice: '365.00', priceChangePercent: '+7.40', volume: '85000.0', quoteVolume: '31025000', highPrice: '380.00', lowPrice: '338.00' },
    { symbol: 'RENDERUSDT', lastPrice: '5.60', priceChangePercent: '+3.10', volume: '4200000.0', quoteVolume: '23520000', highPrice: '5.85', lowPrice: '5.38' },
    { symbol: 'SHIBUSDT', lastPrice: '0.0000185', priceChangePercent: '+2.40', volume: '1200000000000.0', quoteVolume: '22200000', highPrice: '0.0000192', lowPrice: '0.0000178' },
    { symbol: 'ARBUSDT', lastPrice: '0.585', priceChangePercent: '-1.10', volume: '32000000.0', quoteVolume: '18720000', highPrice: '0.610', lowPrice: '0.575' },
    { symbol: 'OPUSDT', lastPrice: '1.45', priceChangePercent: '+0.70', volume: '11000000.0', quoteVolume: '15950000', highPrice: '1.52', lowPrice: '1.41' },
    { symbol: 'WIFUSDT', lastPrice: '2.15', priceChangePercent: '+9.40', volume: '18000000.0', quoteVolume: '38700000', highPrice: '2.32', lowPrice: '1.95' },
    { symbol: 'INJUSDT', lastPrice: '19.80', priceChangePercent: '+2.80', volume: '950000.0', quoteVolume: '18810000', highPrice: '20.60', lowPrice: '19.10' },
    { symbol: 'FETUSDT', lastPrice: '1.28', priceChangePercent: '+4.50', volume: '14000000.0', quoteVolume: '17920000', highPrice: '1.36', lowPrice: '1.21' },
  ];

  // Helper to filter dead/defunct coins and sort by volume
  function sanitizeTickers(rawList: any[]) {
    const DEAD_SYMBOLS = new Set(['BCCUSDT', 'VENUSDT', 'BCHSVUSDT', 'PAXUSDT', 'BULLUSDT', 'BEARUSDT']);
    return rawList
      .filter((t: any) => {
        if (!t || typeof t.symbol !== 'string' || !t.symbol.endsWith('USDT')) return false;
        if (DEAD_SYMBOLS.has(t.symbol)) return false;
        const price = parseFloat(t.lastPrice);
        const quoteVol = parseFloat(t.quoteVolume || t.volume || '0');
        return price > 0 && quoteVol > 5000;
      })
      .sort((a: any, b: any) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'));
  }

  // Proxy /api/ticker/24hr
  app.get('/api/ticker/24hr', async (req, res) => {
    const now = Date.now();
    if (spotTickerCache.data.length > 0 && now - spotTickerCache.timestamp < 3000) {
      return res.json(spotTickerCache.data);
    }

    try {
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr`, {
        timeout: 3000,
        headers: { 'Accept': 'application/json' }
      });
      if (Array.isArray(response.data) && response.data.length > 0) {
        const cleaned = sanitizeTickers(response.data);
        if (cleaned.length > 0) {
          const top = cleaned.slice(0, 150);
          top.forEach((t: any) => {
            const p = parseFloat(t.lastPrice);
            if (p > 0) lastKnownPrices.set(t.symbol, p);
          });
          spotTickerCache = { data: top, timestamp: now };
          return res.json(spotTickerCache.data);
        }
      }
    } catch (e: any) {
      // Ignore and fallback below
    }

    if (spotTickerCache.data.length > 0) {
      return res.json(spotTickerCache.data);
    }

    // High quality fallback anchored to lastKnownPrices
    const fallbackWithJitter = BASE_POPULAR_PAIRS.map((t) => {
      const p = lastKnownPrices.get(t.symbol) || parseFloat(t.lastPrice);
      const decimals = getPriceDecimals(p);
      return {
        ...t,
        lastPrice: p.toFixed(decimals),
      };
    });
    spotTickerCache = { data: fallbackWithJitter, timestamp: now };
    return res.json(spotTickerCache.data);
  });

  // Proxy /api/futures/ticker/24hr
  app.get('/api/futures/ticker/24hr', async (req, res) => {
    const now = Date.now();
    if (futuresTickerCache.data.length > 0 && now - futuresTickerCache.timestamp < 3000) {
      return res.json(futuresTickerCache.data);
    }

    try {
      const response = await axios.get(`https://fapi.binance.com/fapi/v1/ticker/24hr`, {
        timeout: 3000,
        headers: { 'Accept': 'application/json' }
      });
      if (Array.isArray(response.data) && response.data.length > 0) {
        const cleaned = sanitizeTickers(response.data);
        if (cleaned.length > 0) {
          const top = cleaned.slice(0, 150);
          top.forEach((t: any) => {
            const p = parseFloat(t.lastPrice);
            if (p > 0 && !lastKnownPrices.has(t.symbol)) lastKnownPrices.set(t.symbol, p);
          });
          futuresTickerCache = { data: top, timestamp: now };
          return res.json(futuresTickerCache.data);
        }
      }
    } catch (e: any) {
      // Ignore and fallback
    }

    if (futuresTickerCache.data.length > 0) {
      return res.json(futuresTickerCache.data);
    }

    if (spotTickerCache.data.length > 0) {
      futuresTickerCache = { data: spotTickerCache.data, timestamp: now };
      return res.json(futuresTickerCache.data);
    }

    return res.json(BASE_POPULAR_PAIRS);
  });

  // --- PHASE 2: SECURE API KEY MANAGEMENT ---

  // Save API Key Configuration
  app.post('/api/keys', (req, res) => {
    const { userId, exchange, apiKey, apiSecret } = req.body;
    if (!userId || !exchange || !apiKey || !apiSecret) {
      return res.status(400).json({ success: false, error: 'Missing required credentials fields.' });
    }

    try {
      const db = loadDatabase();
      const encryptedApiKey = encrypt(apiKey);
      const encryptedApiSecret = encrypt(apiSecret);

      db.keys[userId] = {
        userId,
        exchange: exchange.toLowerCase(),
        encryptedApiKey,
        encryptedApiSecret
      };

      saveDatabase(db);
      res.json({ success: true, message: 'Exchange API keys saved and encrypted successfully.' });
    } catch (error: any) {
      console.error('Save keys error:', error.message);
      res.status(500).json({ success: false, error: 'Encryption configuration error.' });
    }
  });

  // Retrieve current active keys configuration state (Safe; without revealing raw keys!)
  app.get('/api/keys/status', (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const db = loadDatabase();
    const config = db.keys[userId];

    if (!config) {
      return res.json({ success: true, isConfigured: false });
    }

    res.json({
      success: true,
      isConfigured: true,
      exchange: config.exchange,
      userId: config.userId
    });
  });

  // Clear keys
  app.delete('/api/keys', (req, res) => {
    const userId = (req.body.userId as string) || 'guest@nexus.com';
    try {
      const db = loadDatabase();
      if (db.keys[userId]) {
        delete db.keys[userId];
        saveDatabase(db);
        return res.json({ success: true, message: 'Credentials deleted successfully.' });
      }
      res.json({ success: true, message: 'No credentials found to delete.' });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // --- PHASE 3: REAL-TIME BALANCE & PORTFOLIO ---

  app.get('/api/balance', async (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const db = loadDatabase();
    const config = db.keys[userId];

    if (config) {
      // Connect to Real Exchange using Secure Encrypted Credentials
      try {
        const decryptedKey = decrypt(config.encryptedApiKey);
        const decryptedSecret = decrypt(config.encryptedApiSecret);

        let exchangeInstance: any;
        if (config.exchange === 'bybit') {
          exchangeInstance = new ccxt.bybit({
            apiKey: decryptedKey,
            secret: decryptedSecret,
            enableRateLimit: true
          });
        } else {
          exchangeInstance = new ccxt.binance({
            apiKey: decryptedKey,
            secret: decryptedSecret,
            enableRateLimit: true
          });
        }

        const balanceResponse = await exchangeInstance.fetchBalance();
        const outputBalances = [];
        
        for (const [symbol, info] of Object.entries(balanceResponse.total)) {
          const totalVal = Number(info);
          if (totalVal > 0) {
            const freeVal = Number(balanceResponse.free[symbol] || 0);
            const usedVal = Number(balanceResponse.used[symbol] || 0);
            outputBalances.push({
              symbol: symbol.toUpperCase(),
              total: totalVal,
              available: freeVal,
              inOrder: usedVal
            });
          }
        }

        return res.json({ success: true, isRealExchange: true, exchange: config.exchange, balances: outputBalances });
      } catch (error: any) {
        console.error('Real Exchange Balance Fetch Failed, falling back to Paper balance:', error.message);
        // Fall back to local Paper Wallet rather than crashing the interface
      }
    }

    // Default: Paper/Simulated balance fallback
    const userWallet = db.wallets[userId] || [
      { symbol: 'USDT', total: 10000.0, available: 10000.0, inOrder: 0.0 },
      { symbol: 'BTC', total: 0.05, available: 0.05, inOrder: 0.0 },
      { symbol: 'ETH', total: 1.5, available: 1.5, inOrder: 0.0 },
      { symbol: 'BNB', total: 10.0, available: 10.0, inOrder: 0.0 },
    ];

    res.json({ success: true, isRealExchange: false, balances: userWallet });
  });

  // --- PHASE 4: TRADE EXECUTION (SPOT) ---

  // Save Sandbox Open Orders
  app.get('/api/orders', (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const db = loadDatabase();
    const userOrders = db.orders.filter(o => o.userId === userId);
    res.json({ success: true, orders: userOrders });
  });

  // Save Sandbox Completed Trades
  app.get('/api/trades', (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const db = loadDatabase();
    const userTrades = db.trades.filter(t => t.userId === userId);
    res.json({ success: true, trades: userTrades });
  });

  // Cancel order endpoint
  app.post('/api/order/cancel', (req, res) => {
    const { orderId, userId = 'guest@nexus.com' } = req.body;
    try {
      const db = loadDatabase();
      const orderIdx = db.orders.findIndex(o => o.id === orderId && o.userId === userId);
      
      if (orderIdx === -1) {
        return res.status(404).json({ success: false, error: 'Order not found.' });
      }

      const order = db.orders[orderIdx];
      if (order.status !== 'Open') {
        return res.status(400).json({ success: false, error: 'Only Open orders can be cancelled.' });
      }

      // Restore locked funds in sandbox portfolio
      const wallet = db.wallets[userId] || [];
      const parts = order.pair.split('/');
      const assetToRefund = order.side === 'Buy' ? parts[1] : parts[0]; // Refund quote (USDT) on Buy, base token on Sell
      const amountToRefund = order.side === 'Buy' ? order.total : order.amount;

      const walletItem = wallet.find(w => w.symbol === assetToRefund);
      if (walletItem) {
        walletItem.inOrder = Math.max(0, walletItem.inOrder - amountToRefund);
        walletItem.available += amountToRefund;
      }

      order.status = 'Cancelled';
      saveDatabase(db);
      res.json({ success: true, message: 'Order cancelled successfully.', orders: db.orders.filter(o => o.userId === userId) });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Submit Order (Dynamic: Real exchange via CCXT if keys present, else Sandbox Paper Trading)
  app.post('/api/order', async (req, res) => {
    const { userId = 'guest@nexus.com', symbol, side, type, amount, price } = req.body;
    
    if (!symbol || !side || !type || !amount) {
      return res.status(400).json({ success: false, error: 'Missing order criteria.' });
    }

    const db = loadDatabase();
    const config = db.keys[userId];

    // Case A: Real exchange API execution
    if (config) {
      try {
        const decryptedKey = decrypt(config.encryptedApiKey);
        const decryptedSecret = decrypt(config.encryptedApiSecret);

        let exchangeInstance: any;
        if (config.exchange === 'bybit') {
          exchangeInstance = new ccxt.bybit({
            apiKey: decryptedKey,
            secret: decryptedSecret,
            enableRateLimit: true
          });
        } else {
          exchangeInstance = new ccxt.binance({
            apiKey: decryptedKey,
            secret: decryptedSecret,
            enableRateLimit: true
          });
        }

        // Format symbol from standard (e.g. BTCUSDT) to CCXT standard (BTC/USDT)
        let formattedSymbol = symbol;
        if (symbol.endsWith('USDT') && !symbol.includes('/')) {
          formattedSymbol = symbol.replace('USDT', '/USDT');
        }

        const realOrder = await exchangeInstance.createOrder(
          formattedSymbol,
          type.toLowerCase(),
          side.toLowerCase(),
          Number(amount),
          price ? Number(price) : undefined
        );

        return res.json({
          success: true,
          isRealExchange: true,
          exchange: config.exchange,
          orderId: realOrder.id,
          order: realOrder
        });
      } catch (error: any) {
        console.error('Exchange Order execution failed:', error.message);
        return res.status(500).json({ success: false, error: `Exchange Error: ${error.message}` });
      }
    }

    // Case B: Paper Sandbox Trade execution!
    try {
      const db = loadDatabase();
      let wallet = db.wallets[userId];
      if (!wallet) {
        wallet = [
          { symbol: 'USDT', total: 10000.0, available: 10000.0, inOrder: 0.0 },
          { symbol: 'BTC', total: 0.05, available: 0.05, inOrder: 0.0 },
          { symbol: 'ETH', total: 1.5, available: 1.5, inOrder: 0.0 },
          { symbol: 'BNB', total: 10.0, available: 10.0, inOrder: 0.0 },
        ];
        db.wallets[userId] = wallet;
      }

      // Normalize symbol: BTCUSDT -> BTC/USDT
      const normalizedPair = symbol.includes('/') ? symbol : symbol.replace('USDT', '/USDT');
      const [baseAsset, quoteAsset] = normalizedPair.split('/');

      const parsedPrice = Number(price) || 50000; // fallback mock price
      const parsedAmount = Number(amount);
      const totalCost = parsedAmount * parsedPrice;

      if (side.toUpperCase() === 'BUY') {
        const quoteWallet = wallet.find(w => w.symbol === quoteAsset);
        if (!quoteWallet || quoteWallet.available < totalCost) {
          return res.status(400).json({ success: false, error: `Insufficient ${quoteAsset} balance. Need $${totalCost.toFixed(2)}.` });
        }

        if (type.toUpperCase() === 'MARKET') {
          // Instantly execute buy order
          quoteWallet.available -= totalCost;
          quoteWallet.total -= totalCost;

          let baseWallet = wallet.find(w => w.symbol === baseAsset);
          if (!baseWallet) {
            baseWallet = { symbol: baseAsset, total: 0, available: 0, inOrder: 0 };
            wallet.push(baseWallet);
          }
          baseWallet.available += parsedAmount;
          baseWallet.total += parsedAmount;

          // Record completed trade
          const newTradeId = 'trade-' + Math.random().toString(36).substring(2, 9);
          db.trades.unshift({
            id: newTradeId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            side: 'Buy',
            price: parsedPrice,
            amount: parsedAmount,
            fee: `${(parsedAmount * 0.001).toFixed(6)} ${baseAsset}`,
            total: totalCost
          });
        } else {
          // Limit Order: freeze quote currency
          quoteWallet.available -= totalCost;
          quoteWallet.inOrder += totalCost;

          const newOrderId = 'order-' + Math.random().toString(36).substring(2, 9);
          db.orders.unshift({
            id: newOrderId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            type: 'Limit',
            side: 'Buy',
            price: parsedPrice,
            amount: parsedAmount,
            filled: '0.00%',
            total: totalCost,
            status: 'Open'
          });
        }
      } else {
        // SELL
        const baseWallet = wallet.find(w => w.symbol === baseAsset);
        if (!baseWallet || baseWallet.available < parsedAmount) {
          return res.status(400).json({ success: false, error: `Insufficient ${baseAsset} balance. Need ${parsedAmount} ${baseAsset}.` });
        }

        if (type.toUpperCase() === 'MARKET') {
          // Instantly execute sell order
          baseWallet.available -= parsedAmount;
          baseWallet.total -= parsedAmount;

          let quoteWallet = wallet.find(w => w.symbol === quoteAsset);
          if (!quoteWallet) {
            quoteWallet = { symbol: quoteAsset, total: 0, available: 0, inOrder: 0 };
            wallet.push(quoteWallet);
          }
          quoteWallet.available += totalCost;
          quoteWallet.total += totalCost;

          // Record completed trade
          const newTradeId = 'trade-' + Math.random().toString(36).substring(2, 9);
          db.trades.unshift({
            id: newTradeId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            side: 'Sell',
            price: parsedPrice,
            amount: parsedAmount,
            fee: `${(totalCost * 0.001).toFixed(4)} ${quoteAsset}`,
            total: totalCost
          });
        } else {
          // Limit Order: freeze base currency
          baseWallet.available -= parsedAmount;
          baseWallet.inOrder += parsedAmount;

          const newOrderId = 'order-' + Math.random().toString(36).substring(2, 9);
          db.orders.unshift({
            id: newOrderId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            type: 'Limit',
            side: 'Sell',
            price: parsedPrice,
            amount: parsedAmount,
            filled: '0.00%',
            total: totalCost,
            status: 'Open'
          });
        }
      }

      saveDatabase(db);
      res.json({
        success: true,
        isRealExchange: false,
        message: 'Sandbox order processed successfully.',
        orders: db.orders.filter(o => o.userId === userId),
        trades: db.trades.filter(t => t.userId === userId)
      });
    } catch (error: any) {
      console.error('Paper trade order exception:', error.message);
      res.status(500).json({ success: false, error: 'Database sandbox write exception: ' + error.message });
    }
  });

  // =========================================================================
  // --- ARCHITECTURE PHASE 1: INSTITUTIONAL PRE-TRADE RISK & SMART ROUTING ---
  // =========================================================================

  // 1. Smart Order Submission (with PTR price collar, STP, and SOR execution)
  app.post('/api/v1/orders/smart', async (req, res) => {
    const {
      userId = 'guest@nexus.com',
      symbol,
      side,
      type = 'Limit',
      price,
      amount,
      timeInForce = 'GTC',
      algoType = 'STANDARD',
      icebergClipSize,
      twapDurationMinutes,
      currentMidPrice
    } = req.body;

    if (!symbol || !side || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Missing required order fields or invalid quantity.' });
    }

    const parsedPrice = Number(price);
    const parsedAmount = Number(amount);
    const midPrice = Number(currentMidPrice) || parsedPrice;

    const db = loadDatabase();
    const existingOpenOrders = db.orders.filter(o => o.status === 'Open');

    // A. Sub-Millisecond Pre-Trade Risk Engine Check
    const riskCheck = PreTradeRiskEngine.evaluateOrder({
      userId,
      symbol,
      side,
      type,
      price: parsedPrice,
      amount: parsedAmount,
      currentMidPrice: midPrice,
      existingOpenOrders
    });

    // If STP mode is CANCEL_MAKER or CANCEL_BOTH, handle resting maker cancellation
    if (riskCheck.stpAction && riskCheck.stpAction.cancelledMakerOrderIds && riskCheck.stpAction.cancelledMakerOrderIds.length > 0) {
      const wallet = db.wallets[userId] || [];
      riskCheck.stpAction.cancelledMakerOrderIds.forEach(makerId => {
        const makerOrder = db.orders.find(o => o.id === makerId);
        if (makerOrder && makerOrder.status === 'Open') {
          makerOrder.status = 'Cancelled';
          const parts = makerOrder.pair.split('/');
          const refundAsset = makerOrder.side === 'Buy' ? parts[1] : parts[0];
          const refundAmount = makerOrder.side === 'Buy' ? makerOrder.total : makerOrder.amount;
          const w = wallet.find(item => item.symbol === refundAsset);
          if (w) {
            w.inOrder = Math.max(0, w.inOrder - refundAmount);
            w.available += refundAmount;
          }
        }
      });
      saveDatabase(db);
    }

    // If pre-trade risk check failed (Fat-Finger, Max Notional, or Taker Cancelled by STP)
    if (!riskCheck.passed) {
      return res.status(422).json({
        success: false,
        code: riskCheck.code,
        error: riskCheck.reason,
        latencyUs: riskCheck.latencyUs
      });
    }

    // B. Smart Order Routing (Post-Only, IOC, FOK, Iceberg, TWAP)
    const bestBid = midPrice * 0.9999;
    const bestAsk = midPrice * 1.0001;

    const routeResult = SmartOrderRouter.routeOrder(
      {
        userId,
        symbol,
        side,
        type,
        price: parsedPrice,
        amount: parsedAmount,
        timeInForce,
        algoType,
        icebergClipSize: icebergClipSize ? Number(icebergClipSize) : undefined,
        twapDurationMinutes: twapDurationMinutes ? Number(twapDurationMinutes) : undefined
      },
      riskCheck.latencyUs,
      { bestBid, bestAsk, lastPrice: midPrice }
    );

    if (!routeResult.success) {
      return res.status(400).json({
        success: false,
        code: 'SOR_ROUTING_REJECTED',
        error: routeResult.error,
        telemetry: routeResult.telemetry
      });
    }

    // C. Update internal ledger / wallet balances
    try {
      let wallet = db.wallets[userId];
      if (!wallet) {
        wallet = [
          { symbol: 'USDT', total: 10000.0, available: 10000.0, inOrder: 0.0 },
          { symbol: 'BTC', total: 0.05, available: 0.05, inOrder: 0.0 },
          { symbol: 'ETH', total: 1.5, available: 1.5, inOrder: 0.0 },
          { symbol: 'BNB', total: 10.0, available: 10.0, inOrder: 0.0 },
        ];
        db.wallets[userId] = wallet;
      }

      const normalizedPair = symbol.includes('/') ? symbol : symbol.replace('USDT', '/USDT');
      const [baseAsset, quoteAsset] = normalizedPair.split('/');
      const totalCost = parsedAmount * parsedPrice;

      if (side === 'Buy') {
        const quoteWallet = wallet.find(w => w.symbol === quoteAsset);
        if (!quoteWallet || quoteWallet.available < totalCost) {
          return res.status(400).json({ success: false, error: `Insufficient ${quoteAsset} balance ($${quoteWallet?.available.toFixed(2) || 0} available).` });
        }

        if (type === 'Market' || routeResult.telemetry.status === 'FILLED') {
          quoteWallet.available -= totalCost;
          quoteWallet.total -= totalCost;
          let baseWallet = wallet.find(w => w.symbol === baseAsset);
          if (!baseWallet) {
            baseWallet = { symbol: baseAsset, total: 0, available: 0, inOrder: 0 };
            wallet.push(baseWallet);
          }
          baseWallet.available += parsedAmount;
          baseWallet.total += parsedAmount;

          db.trades.unshift({
            id: 'trade-' + Math.random().toString(36).substring(2, 9),
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            side: 'Buy',
            price: parsedPrice,
            amount: parsedAmount,
            fee: `${(parsedAmount * 0.001).toFixed(6)} ${baseAsset}`,
            total: totalCost
          });
        } else {
          // Limit / Resting
          quoteWallet.available -= totalCost;
          quoteWallet.inOrder += totalCost;

          db.orders.unshift({
            id: routeResult.orderId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            type: `${timeInForce === 'PO' ? 'Post-Only' : 'Limit'}${algoType !== 'STANDARD' ? ` (${algoType})` : ''}`,
            side: 'Buy',
            price: parsedPrice,
            amount: parsedAmount,
            filled: '0.00%',
            total: totalCost,
            status: 'Open'
          });
        }
      } else {
        // Sell
        const baseWallet = wallet.find(w => w.symbol === baseAsset);
        if (!baseWallet || baseWallet.available < parsedAmount) {
          return res.status(400).json({ success: false, error: `Insufficient ${baseAsset} balance (${baseWallet?.available || 0} available).` });
        }

        if (type === 'Market' || routeResult.telemetry.status === 'FILLED') {
          baseWallet.available -= parsedAmount;
          baseWallet.total -= parsedAmount;
          let quoteWallet = wallet.find(w => w.symbol === quoteAsset);
          if (!quoteWallet) {
            quoteWallet = { symbol: quoteAsset, total: 0, available: 0, inOrder: 0 };
            wallet.push(quoteWallet);
          }
          quoteWallet.available += totalCost;
          quoteWallet.total += totalCost;

          db.trades.unshift({
            id: 'trade-' + Math.random().toString(36).substring(2, 9),
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            side: 'Sell',
            price: parsedPrice,
            amount: parsedAmount,
            fee: `${(totalCost * 0.001).toFixed(4)} ${quoteAsset}`,
            total: totalCost
          });
        } else {
          // Limit / Resting
          baseWallet.available -= parsedAmount;
          baseWallet.inOrder += parsedAmount;

          db.orders.unshift({
            id: routeResult.orderId,
            userId,
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            pair: normalizedPair,
            type: `${timeInForce === 'PO' ? 'Post-Only' : 'Limit'}${algoType !== 'STANDARD' ? ` (${algoType})` : ''}`,
            side: 'Sell',
            price: parsedPrice,
            amount: parsedAmount,
            filled: '0.00%',
            total: totalCost,
            status: 'Open'
          });
        }
      }

      saveDatabase(db);

      res.json({
        success: true,
        orderId: routeResult.orderId,
        telemetry: routeResult.telemetry,
        message: routeResult.telemetry.reason || 'Smart Order executed successfully.',
        orders: db.orders.filter(o => o.userId === userId),
        trades: db.trades.filter(t => t.userId === userId),
        balances: db.wallets[userId]
      });
    } catch (dbErr: any) {
      console.error('Ledger write error:', dbErr);
      res.status(500).json({ success: false, error: 'Ledger update failed: ' + dbErr.message });
    }
  });

  // 2. Pre-Trade Risk Profile Get & Update
  app.get('/api/v1/risk/profile', (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const profile = PreTradeRiskEngine.getOrCreateProfile(userId);
    res.json({ success: true, profile });
  });

  app.post('/api/v1/risk/profile', (req, res) => {
    const { userId = 'guest@nexus.com', priceBandPercent, maxNotionalPerOrder, maxSlippagePercent, stpMode } = req.body;
    const updated = PreTradeRiskEngine.updateProfile(userId, {
      priceBandPercent: priceBandPercent !== undefined ? Number(priceBandPercent) : undefined,
      maxNotionalPerOrder: maxNotionalPerOrder !== undefined ? Number(maxNotionalPerOrder) : undefined,
      maxSlippagePercent: maxSlippagePercent !== undefined ? Number(maxSlippagePercent) : undefined,
      stpMode
    });
    res.json({ success: true, message: 'Risk profile updated successfully.', profile: updated });
  });

  // 3. Pre-Trade Risk Audit Log
  app.get('/api/v1/risk/audit', (req, res) => {
    const userId = (req.query.userId as string) || 'guest@nexus.com';
    const auditLog = PreTradeRiskEngine.getAuditLog(userId);
    res.json({ success: true, auditLog });
  });

  // 4. Real-Time Engine Telemetry & Health HUD
  app.get('/api/v1/engine/telemetry', (req, res) => {
    const stats = SmartOrderRouter.getEngineStats();
    const riskStats = PreTradeRiskEngine.getTelemetryStats();
    const recentExecutions = SmartOrderRouter.getTelemetryLog(15);
    const activeAlgos = SmartOrderRouter.getActiveAlgos();

    res.json({
      success: true,
      stats,
      riskStats,
      recentExecutions,
      activeAlgos,
      timestamp: new Date().toISOString()
    });
  });

  // 5. Depth of Market (DOM) Ladder Feed
  app.get('/api/v1/dom/ladder', (req, res) => {
    const symbol = ((req.query.symbol as string) || 'BTCUSDT').toUpperCase();
    const midPrice = parseFloat(req.query.midPrice as string) || getFallbackBasePrice(symbol);
    const decimals = getPriceDecimals(midPrice);
    const defaultTick = midPrice > 1000 ? 5 : midPrice > 100 ? 0.5 : midPrice > 1 ? 0.05 : midPrice * 0.001;
    const tickSize = parseFloat(req.query.tickSize as string) || defaultTick;
    const userId = (req.query.userId as string) || 'guest@nexus.com';

    const db = loadDatabase();
    const normalizedSymbol = symbol.includes('/') ? symbol : symbol.replace('USDT', '/USDT');
    const userOpenOrders = db.orders.filter(o => o.userId === userId && o.status === 'Open' && o.pair === normalizedSymbol);

    // Generate 26 discrete price ticks around midPrice
    const halfTicks = 13;
    const ladder: DOMPriceLevel[] = [];

    let cumAsk = 0;
    let cumBid = 0;

    // Asks (above mid)
    const askLevels: DOMPriceLevel[] = [];
    for (let i = halfTicks; i >= 1; i--) {
      const priceTick = Number((midPrice + i * tickSize).toFixed(decimals));
      const depthFactor = Math.sin((i / halfTicks) * Math.PI) * 2.5 + (Math.random() * 0.8 + 0.2);
      const askAmount = Number(depthFactor.toFixed(3));
      cumAsk += askAmount;

      const userMatches = userOpenOrders.filter(o => Math.abs(o.price - priceTick) < (tickSize / 2));
      askLevels.push({
        price: priceTick,
        bidAmount: 0,
        askAmount,
        cumulativeBid: 0,
        cumulativeAsk: Number(cumAsk.toFixed(3)),
        userOrderCount: userMatches.length,
        userOrderSide: userMatches.length > 0 ? (userMatches[0].side as any) : undefined
      });
    }

    // Bids (below mid)
    const bidLevels: DOMPriceLevel[] = [];
    for (let i = 1; i <= halfTicks; i++) {
      const priceTick = Number((midPrice - i * tickSize).toFixed(decimals));
      const depthFactor = Math.cos(((i - 1) / halfTicks) * (Math.PI / 2)) * 2.8 + (Math.random() * 0.8 + 0.2);
      const bidAmount = Number(depthFactor.toFixed(3));
      cumBid += bidAmount;

      const userMatches = userOpenOrders.filter(o => Math.abs(o.price - priceTick) < (tickSize / 2));
      bidLevels.push({
        price: priceTick,
        bidAmount,
        askAmount: 0,
        cumulativeBid: Number(cumBid.toFixed(3)),
        cumulativeAsk: 0,
        userOrderCount: userMatches.length,
        userOrderSide: userMatches.length > 0 ? (userMatches[0].side as any) : undefined
      });
    }

    // Combine asks (highest to lowest), mid level, and bids (highest to lowest)
    ladder.push(...askLevels);
    ladder.push({
      price: Number(midPrice.toFixed(decimals)),
      bidAmount: 0.05,
      askAmount: 0.05,
      cumulativeBid: Number(cumBid.toFixed(3)),
      cumulativeAsk: Number(cumAsk.toFixed(3)),
      userOrderCount: 0
    });
    ladder.push(...bidLevels);

    res.json({
      success: true,
      symbol,
      midPrice,
      tickSize,
      ladder
    });
  });

  // 6. Mass Order Cancellation (Cancel All / Cancel by Side)
  app.post('/api/v1/orders/cancel-all', (req, res) => {
    const { userId = 'guest@nexus.com', symbol, side = 'ALL' } = req.body;
    try {
      const db = loadDatabase();
      const wallet = db.wallets[userId] || [];
      const normalizedSymbol = symbol ? (symbol.includes('/') ? symbol : symbol.replace('USDT', '/USDT')) : null;

      let cancelledCount = 0;
      db.orders.forEach(order => {
        if (order.userId === userId && order.status === 'Open') {
          if (normalizedSymbol && order.pair !== normalizedSymbol) return;
          if (side !== 'ALL' && order.side !== side) return;

          order.status = 'Cancelled';
          cancelledCount++;

          // Refund collateral
          const parts = order.pair.split('/');
          const refundAsset = order.side === 'Buy' ? parts[1] : parts[0];
          const refundAmount = order.side === 'Buy' ? order.total : order.amount;
          const w = wallet.find(item => item.symbol === refundAsset);
          if (w) {
            w.inOrder = Math.max(0, w.inOrder - refundAmount);
            w.available += refundAmount;
          }
        }
      });

      saveDatabase(db);
      res.json({
        success: true,
        message: `Cancelled ${cancelledCount} resting order(s).`,
        cancelledCount,
        orders: db.orders.filter(o => o.userId === userId),
        balances: wallet
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: 'Mass cancellation error: ' + err.message });
    }
  });

  // =========================================================================
  // --- MODEL CONTEXT PROTOCOL (MCP) SERVER SUITE (Agent Interactibility) ---
  // =========================================================================

  // 1. Direct JSON-RPC 2.0 Endpoint (Specification 2024-11-05)
  app.post('/mcp', async (req, res) => {
    try {
      const response = await mcpServerService.handleJsonRpc(req.body);
      res.json(response);
    } catch (err: any) {
      res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id || null,
        error: { code: -32603, message: err.message }
      });
    }
  });

  // 2. Server-Sent Events (SSE) Transport for streaming agent clients (Claude Desktop, etc.)
  const handleMcpSse = (req: express.Request, res: express.Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const sessionId = 'session_' + Math.random().toString(36).substring(2, 10);
    mcpServerService.registerSseClient(sessionId, res);

    // Initial MCP SSE endpoint handshake event
    res.write(`event: endpoint\ndata: /mcp/message?sessionId=${sessionId}\n\n`);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  };

  app.get('/mcp/sse', handleMcpSse);
  app.get('/sse', handleMcpSse);

  // 3. SSE Session Message Receiver
  app.post('/mcp/message', async (req, res) => {
    try {
      const response = await mcpServerService.handleJsonRpc(req.body);
      res.json(response);
    } catch (err: any) {
      res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id || null,
        error: { code: -32603, message: err.message }
      });
    }
  });

  // 4. REST Discovery: MCP Server Status & Config Templates
  app.get('/api/mcp/status', (req, res) => {
    const host = req.get('host') || 'localhost:3000';
    const baseUrl = `${req.protocol}://${host}`;

    res.json({
      success: true,
      protocolVersion: '2026-07-28',
      supportedProtocolVersions: ['2026-07-28', '2025-11-25', '2024-11-05'],
      governance: 'Agentic AI Foundation (Linux Foundation)',
      serverName: 'nexus-terminal-mcp-institutional',
      version: '2.0.0-oct2026',
      status: 'ONLINE',
      transports: ['json-rpc-2.0', 'sse', 'stdio', 'webtransport', 'websocket-binary'],
      capabilities: ['tools', 'resources', 'prompts', 'sampling', 'roots', 'extensions'],
      toolsCount: MCP_TOOLS.length,
      resourcesCount: MCP_RESOURCES.length,
      promptsCount: MCP_PROMPTS.length,
      endpoints: {
        jsonRpc: `${baseUrl}/mcp`,
        sse: `${baseUrl}/mcp/sse`,
        message: `${baseUrl}/mcp/message`,
        toolsList: `${baseUrl}/api/mcp/tools`,
        executeTool: `${baseUrl}/api/mcp/execute`,
        auditLogs: `${baseUrl}/api/mcp/logs`
      },
      clientConfigs: {
        claudeDesktop: {
          mcpServers: {
            "nexus-terminal": {
              command: "npx",
              args: ["-y", "tsx", path.resolve(process.cwd(), "mcp-server.ts")]
            }
          }
        },
        cursorSse: {
          name: "nexus-terminal",
          type: "sse",
          url: `${baseUrl}/mcp/sse`
        }
      }
    });
  });

  // 5. REST Discovery: Tools List
  app.get('/api/mcp/tools', (req, res) => {
    res.json({
      success: true,
      tools: MCP_TOOLS,
      resources: MCP_RESOURCES,
      prompts: MCP_PROMPTS
    });
  });

  // 6. Direct Interactive Tool Execution Runner (for UI & test consoles)
  app.post('/api/mcp/execute', async (req, res) => {
    const { tool, args = {} } = req.body;
    if (!tool) {
      return res.status(400).json({ success: false, error: 'Missing required "tool" name parameter.' });
    }
    try {
      const result = await mcpServerService.executeTool(tool, args);
      res.json({ success: true, tool, args, result });
    } catch (err: any) {
      res.status(500).json({ success: false, tool, error: err.message });
    }
  });

  // 7. Live MCP Audit Logs for Agent Monitoring
  app.get('/api/mcp/logs', (req, res) => {
    const limit = parseInt(req.query.limit as string || '50', 10);
    res.json({
      success: true,
      logs: mcpServerService.getAuditLog(limit)
    });
  });

  // =========================================================================
  // --- AUTONOMOUS AGENT SWARM ENGINE (Phase 45 Orchestration) ---
  // =========================================================================

  app.get('/api/v1/swarm/status', (req, res) => {
    res.json({
      success: true,
      mode: agentSwarmEngine.getMode(),
      simulationMetrics: agentSwarmEngine.getSimulationMetrics(),
      proposalsCount: agentSwarmEngine.getProposals().length
    });
  });

  app.get('/api/v1/swarm/proposals', (req, res) => {
    res.json({
      success: true,
      proposals: agentSwarmEngine.getProposals(),
      mode: agentSwarmEngine.getMode()
    });
  });

  app.post('/api/v1/swarm/mode', (req, res) => {
    const { mode } = req.body;
    if (['COPILOT_HITL', 'AUTONOMOUS', 'SHADOW_SIMULATION'].includes(mode)) {
      agentSwarmEngine.setMode(mode);
      res.json({ success: true, mode });
    } else {
      res.status(400).json({ success: false, error: 'Invalid swarm mode.' });
    }
  });

  app.post('/api/v1/swarm/generate', async (req, res) => {
    const { symbol = 'BTCUSDT' } = req.body;
    try {
      const proposal = await agentSwarmEngine.generateProposal(symbol);
      res.json({ success: true, proposal });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/v1/swarm/approve', async (req, res) => {
    const { id } = req.body;
    const result = await agentSwarmEngine.approveProposal(id);
    res.json(result);
  });

  app.post('/api/v1/swarm/reject', (req, res) => {
    const { id, reason } = req.body;
    const result = agentSwarmEngine.rejectProposal(id, reason);
    res.json(result);
  });

  // =========================================================================
  // --- REINFORCEMENT LEARNING EXECUTION & VPIN ARENA (Phase 46) ---
  // =========================================================================

  app.get('/api/v1/rlexec/status', (req, res) => {
    res.json({
      success: true,
      state: rlExecutionEngine.getState(),
      vpinBuckets: rlExecutionEngine.getVpinBuckets()
    });
  });

  app.post('/api/v1/rlexec/step', (req, res) => {
    const state = rlExecutionEngine.stepSimulation();
    res.json({
      success: true,
      state,
      vpinBuckets: rlExecutionEngine.getVpinBuckets()
    });
  });

  app.post('/api/v1/rlexec/shock', (req, res) => {
    const { shockType } = req.body;
    const state = rlExecutionEngine.injectMarketShock(shockType || 'INFORMED_BUY_SWEEP');
    res.json({
      success: true,
      state,
      vpinBuckets: rlExecutionEngine.getVpinBuckets()
    });
  });

  app.post('/api/v1/rlexec/reset', (req, res) => {
    const { symbol = 'BTCUSDT', targetQty = 50.0 } = req.body;
    const state = rlExecutionEngine.resetSimulation(symbol, targetQty);
    res.json({
      success: true,
      state,
      vpinBuckets: rlExecutionEngine.getVpinBuckets()
    });
  });

  app.post('/api/v1/rlexec/speed', (req, res) => {
    const { speed = '1X' } = req.body;
    const state = rlExecutionEngine.setSimulationSpeed(speed);
    res.json({
      success: true,
      state
    });
  });

  // =========================================================================
  // --- GENERATIVE BACKTESTING & DEFLATED SHARPE SUITE (Phase 47) ---
  // =========================================================================

  app.get('/api/v1/backtest/status', (req, res) => {
    res.json({
      success: true,
      state: genBacktestEngine.getState(),
      macroRegimes: MACRO_REGIMES
    });
  });

  app.get('/api/v1/backtest/regimes', (req, res) => {
    res.json({
      success: true,
      regimes: MACRO_REGIMES
    });
  });

  app.post('/api/v1/backtest/run', (req, res) => {
    const { 
      strategyName = 'Adaptive Mean-Reversion & Vol Breakout',
      symbol = 'BTCUSDT',
      numTrials = 1250,
      regimeId = 'BULL_MOMENTUM_2026'
    } = req.body;

    const state = genBacktestEngine.runBacktestSimulation(strategyName, symbol, Number(numTrials), regimeId);
    res.json({
      success: true,
      state
    });
  });

  app.post('/api/v1/backtest/queue-step', (req, res) => {
    const state = genBacktestEngine.stepQueueSimulation();
    res.json({
      success: true,
      state
    });
  });

  // =========================================================================
  // --- POST-QUANTUM CRYPTOGRAPHY & ZK PROOF-OF-SOLVENCY (Phase 48) ---
  // =========================================================================

  app.get('/api/v1/pqc/status', (req, res) => {
    res.json({
      success: true,
      state: pqcClearingService.getState()
    });
  });

  app.post('/api/v1/pqc/attestation', (req, res) => {
    const attestation = pqcClearingService.triggerSolvencyAttestation();
    res.json({
      success: true,
      attestation,
      state: pqcClearingService.getState()
    });
  });

  app.post('/api/v1/pqc/intent', (req, res) => {
    const {
      clientAccountId = 'nexus_prime_desk',
      sourceAsset = 'BTC',
      targetAsset = 'USDC',
      sourceAmount = 10.0,
      minTargetAmount = 845000.0,
      algorithm = 'ML-DSA-87'
    } = req.body;

    const intent = pqcClearingService.createVerifiableIntent(
      clientAccountId,
      sourceAsset,
      targetAsset,
      Number(sourceAmount),
      Number(minTargetAmount),
      algorithm
    );

    res.json({
      success: true,
      intent,
      state: pqcClearingService.getState()
    });
  });

  app.post('/api/v1/pqc/mode', (req, res) => {
    const { mode } = req.body;
    const state = pqcClearingService.setSystemMode(mode);
    res.json({
      success: true,
      state
    });
  });

  app.post('/api/v1/pqc/step', (req, res) => {
    const state = pqcClearingService.stepIntentLifecycle();
    res.json({
      success: true,
      state
    });
  });

  // =========================================================================
  // --- QUANTUM ANNEALING PORTFOLIO OPTIMIZATION (QAPO) (Phase 49) ---
  // =========================================================================

  app.get('/api/v1/qapo/status', (req, res) => {
    res.json({
      success: true,
      state: qapoEngine.getState()
    });
  });

  app.post('/api/v1/qapo/optimize', (req, res) => {
    const { solverType, targetK, riskLambda, turnoverGamma } = req.body;
    const state = qapoEngine.runOptimization(
      solverType,
      targetK !== undefined ? Number(targetK) : undefined,
      riskLambda !== undefined ? Number(riskLambda) : undefined,
      turnoverGamma !== undefined ? Number(turnoverGamma) : undefined
    );
    res.json({
      success: true,
      state
    });
  });

  app.post('/api/v1/qapo/solver', (req, res) => {
    const { solverType } = req.body;
    const state = qapoEngine.setSolverType(solverType);
    res.json({
      success: true,
      state
    });
  });

  // =========================================================================
  // --- NEUROMORPHIC EVENT-DRIVEN HFT & SNN ENGINE (Phase 50) ---
  // =========================================================================

  app.get('/api/v1/neuromorphic/status', (req, res) => {
    res.json({
      success: true,
      state: neuromorphicEngine.getState()
    });
  });

  app.post('/api/v1/neuromorphic/burst', (req, res) => {
    const { intensity = 'HIGH' } = req.body;
    const state = neuromorphicEngine.triggerTickBurst(intensity);
    res.json({
      success: true,
      state
    });
  });

  app.post('/api/v1/neuromorphic/mode', (req, res) => {
    const { mode } = req.body;
    const state = neuromorphicEngine.setSystemMode(mode);
    res.json({
      success: true,
      state
    });
  });

  // =========================================================================
  // --- SOVEREIGN INTERBANK LIQUIDITY MESH & wCBDC CLEARING (Phase 51) ---
  // =========================================================================

  app.get('/api/v1/cbdc/status', (req, res) => {
    res.json({
      success: true,
      state: sovereignCbdcService.getState()
    });
  });

  app.post('/api/v1/cbdc/instruction', (req, res) => {
    const {
      sendingBank = 'J.P. Morgan (US)',
      receivingBank = 'UBS Group (CH)',
      sourceCurrency = 'wUSD',
      targetCurrency = 'wEUR',
      sourceAmount = 10000000,
      targetAmount = 9215000,
      settlementType = 'PVP_ATOMIC_SWAP'
    } = req.body;

    const instruction = sovereignCbdcService.createInstruction(
      sendingBank,
      receivingBank,
      sourceCurrency,
      targetCurrency,
      Number(sourceAmount),
      Number(targetAmount),
      settlementType
    );

    res.json({
      success: true,
      instruction,
      state: sovereignCbdcService.getState()
    });
  });

  app.post('/api/v1/cbdc/protocol', (req, res) => {
    const { protocol } = req.body;
    const state = sovereignCbdcService.setProtocol(protocol);
    res.json({
      success: true,
      state
    });
  });

  app.post('/api/v1/cbdc/step', (req, res) => {
    const state = sovereignCbdcService.stepLifecycle();
    res.json({
      success: true,
      state
    });
  });

  // Binance P2P Proxy
  app.post('/api/p2p/binance', async (req, res) => {
    const { asset, fiat, tradeType, payTypes } = req.body;
    try {
      const url = 'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search';
      
      let resolvedPayTypes: string[] = [];
      if (Array.isArray(payTypes)) {
        resolvedPayTypes = payTypes.filter(p => typeof p === 'string' && p && p !== 'All Payments');
      } else if (typeof payTypes === 'string' && payTypes && payTypes !== 'All Payments') {
        resolvedPayTypes = [payTypes];
      }

      const payload = {
        page: 1,
        rows: 20,
        payTypes: resolvedPayTypes,
        asset: asset,
        tradeType: tradeType,
        fiat: fiat,
        publisherType: null
      };

      const response = await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (response.data && response.data.data) {
        res.json({ success: true, data: response.data.data });
      } else {
        throw new Error('No data received from Binance P2P');
      }
    } catch (error: any) {
      console.error("Binance P2P Fetch Error:", error.message);
      res.status(500).json({ success: false, error: "Failed to fetch Binance P2P data." });
    }
  });

  // Bybit P2P Proxy
  app.post('/api/p2p/bybit', async (req, res) => {
    const { asset, fiat, tradeType, payTypes } = req.body;
    try {
      const url = 'https://api2.bybit.com/fiat/otc/item/online';

      let resolvedPayTypes: string[] = [];
      if (Array.isArray(payTypes)) {
        resolvedPayTypes = payTypes.filter(p => typeof p === 'string' && p && p !== 'All Payments');
      } else if (typeof payTypes === 'string' && payTypes && payTypes !== 'All Payments') {
        resolvedPayTypes = [payTypes];
      }

      const payload = {
        userId: "",
        tokenId: asset,
        currencyId: fiat,
        payment: resolvedPayTypes,
        side: tradeType === 'BUY' ? '1' : '0',
        size: "20",
        page: "1",
        amount: "",
        authMaker: false,
        canTrade: false
      };

      const response = await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (response.data && response.data.result && response.data.result.items) {
        res.json({ success: true, data: response.data.result.items });
      } else {
        throw new Error('No data received from Bybit P2P');
      }
    } catch (error: any) {
      console.error("Bybit P2P Fetch Error:", error.message);
      res.status(500).json({ success: false, error: "Failed to fetch Bybit P2P data." });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
