import React, { useEffect, useMemo, useState } from 'react';
import {
  CandleData,
  CustomFeatureColumns,
  CustomFeatureDefinition,
  CustomFeatureWidget,
  CustomWidgetType,
  IndicatorState,
  QuantKpiFeedSource,
  TickerData,
} from '@/types';
import {
  CUSTOM_WIDGET_CATALOG,
  customFeatureService,
  evaluateSpreadFormula,
} from '@/services/system/customFeatureService';
import {
  fetch24hrTicker,
  fetchKlines,
  formatSymbolPrice,
  generateFallbackKlines,
  getBasePriceForSymbol,
} from '@/services/market/binanceService';
import { macroDatastreamService } from '@/services/quant/macroDatastreamService';
import { aladdinLiquidityService } from '@/services/quant/aladdinLiquidityService';
import { MarketMakingService } from '@/services/marketMakingService';
import { BasisArbitrageService } from '@/services/basisArbitrageService';
import { VolatilitySurfaceService } from '@/services/volatilitySurfaceService';
import { soundService } from '@/services/system/soundService';
import { ChartComponent } from '@/components/chart/ChartComponent';
import { MetricStrip, StudioHeader } from '@/components/common/StudioPrimitives';

interface CustomFeatureStudioProps {
  selectedSymbol?: string;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: (tab?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
}

const DEFAULT_CHART_INDICATORS: IndicatorState = {
  vol: true,
  ma: true,
  ema: false,
  bb: false,
  rsi: false,
  macd: false,
};

const POPULAR_PAIRS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'AVAXUSDT',
  'SUIUSDT',
  'XRPUSDT',
  'LINKUSDT',
  'DOGEUSDT',
  'ADAUSDT',
];

const INTERVAL_OPTIONS: Array<'1m' | '5m' | '15m' | '1h' | '4h' | '1d'> = [
  '1m',
  '5m',
  '15m',
  '1h',
  '4h',
  '1d',
];

const KPI_SOURCE_LABELS: Record<QuantKpiFeedSource, string> = {
  MACRO_REGIME: 'Macro Regime',
  ALADDIN_RISK: 'Aladdin Liquidity',
  VPIN_TOXICITY: 'VPIN Toxicity',
  BASIS_CARRY: 'Basis Carry APR',
  OPTIONS_IV: 'Options ATM IV',
};

// ============================================================================
// WIDGET 1: LIVE INTERACTIVE CANDLESTICK CHART
// ============================================================================

const LiveChartWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  priceMap: Record<string, number>;
  isEditing: boolean;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
  onNavigateSpot?: (symbol: string) => void;
}> = ({ widget, priceMap, isEditing, onUpdateConfig, onNavigateSpot }) => {
  const symbol = (widget.config.symbol || 'BTCUSDT').toUpperCase();
  const interval = widget.config.interval || '15m';
  const [candles, setCandles] = useState<CandleData[]>(() =>
    generateFallbackKlines(symbol, interval, 160, priceMap[symbol] || getBasePriceForSymbol(symbol))
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchKlines(symbol, interval, 200);
        if (active && Array.isArray(res) && res.length > 0) {
          setCandles(res);
        }
      } catch {
        // Keep seeded fallback candles seamlessly
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const timer = setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [symbol, interval]);

  // Keep latest candle anchored to live 24hr ticker feed
  const livePrice = priceMap[symbol] || candles[candles.length - 1]?.close || getBasePriceForSymbol(symbol);
  const syncedCandles = useMemo(() => {
    if (candles.length === 0) return candles;
    const last = candles[candles.length - 1];
    if (!livePrice || Math.abs(last.close - livePrice) < 1e-8) return candles;
    const updatedLast: CandleData = {
      ...last,
      close: livePrice,
      high: Math.max(last.high, livePrice),
      low: Math.min(last.low, livePrice),
    };
    return [...candles.slice(0, -1), updatedLast];
  }, [candles, livePrice]);

  return (
    <div className="flex flex-col h-full gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={symbol}
            onChange={(e) => onUpdateConfig({ symbol: e.target.value })}
            aria-label="Chart trading pair"
            className="bg-surface-primary border border-line rounded-md px-2 py-1 text-xs font-mono text-ink-primary focus:outline-none focus:border-accent"
          >
            {POPULAR_PAIRS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="flex items-center border border-line rounded-md overflow-hidden bg-surface-primary">
            {INTERVAL_OPTIONS.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  onUpdateConfig({ interval: tf });
                }}
                className={`px-2 py-1 text-[11px] font-mono transition-colors ${
                  interval === tf
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="text-ink-primary font-semibold">${formatSymbolPrice(livePrice)}</span>
          {loading && <span className="text-[11px] text-ink-muted">Syncing</span>}
          {onNavigateSpot && !isEditing && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigateSpot(symbol);
              }}
              className="text-[11px] font-sans text-accent hover:underline"
            >
              Open Spot
            </button>
          )}
        </div>
      </div>

      <div className="relative flex-1 min-h-[260px] h-[280px] rounded-lg border border-line-subtle overflow-hidden bg-surface-primary">
        <ChartComponent
          data={syncedCandles}
          indicators={DEFAULT_CHART_INDICATORS}
          symbol={symbol}
          interval={interval}
          currentPrice={livePrice}
          showOnChartOrders={false}
        />
      </div>
    </div>
  );
};

// ============================================================================
// WIDGET 2: CUSTOM SPREAD / RATIO FORMULA MONITOR
// ============================================================================

const SpreadFormulaWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  priceMap: Record<string, number>;
  isConfiguring: boolean;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
}> = ({ widget, priceMap, isConfiguring, onUpdateConfig }) => {
  const formula = widget.config.formula || 'ETHUSDT / BTCUSDT';
  const unitLabel = widget.config.unitLabel || '';
  const alertCondition = widget.config.alertCondition || 'NONE';
  const alertThreshold = widget.config.alertThreshold ?? 0;

  const evalResult = useMemo(() => evaluateSpreadFormula(formula, priceMap), [formula, priceMap]);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    if (!evalResult.ok || evalResult.value === undefined) return;
    setHistory((prev) => {
      if (prev.length === 0) {
        // Seed smooth baseline points around current live value so sparkline renders immediately
        const v = evalResult.value!;
        const seed: number[] = [];
        for (let i = 16; i >= 1; i--) {
          const jitter = Math.sin(i * 0.7) * Math.abs(v) * 0.0025;
          seed.push(v + jitter);
        }
        seed.push(v);
        return seed;
      }
      const next = [...prev, evalResult.value!].slice(-28);
      return next;
    });
  }, [evalResult.ok, evalResult.value, formula]);

  const isAlertTriggered = useMemo(() => {
    if (!evalResult.ok || evalResult.value === undefined || alertCondition === 'NONE') return false;
    if (alertCondition === 'ABOVE') return evalResult.value >= alertThreshold;
    if (alertCondition === 'BELOW') return evalResult.value <= alertThreshold;
    return false;
  }, [evalResult, alertCondition, alertThreshold]);

  const sparklinePath = useMemo(() => {
    if (history.length < 2) return '';
    const min = Math.min(...history);
    const max = Math.max(...history);
    const span = max - min || Math.abs(min) * 0.001 || 1;
    const width = 260;
    const height = 58;
    return history
      .map((val, idx) => {
        const x = (idx / (history.length - 1)) * width;
        const y = height - 6 - ((val - min) / span) * (height - 12);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [history]);

  const deltaSinceStart =
    history.length >= 2 && Math.abs(history[0]) > 1e-9
      ? ((history[history.length - 1] - history[0]) / Math.abs(history[0])) * 100
      : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-ink-muted truncate">{formula}</div>
          {evalResult.ok && evalResult.value !== undefined ? (
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className="text-2xl font-mono font-semibold tabular-nums text-ink-primary">
                {Math.abs(evalResult.value) < 1
                  ? evalResult.value.toFixed(5)
                  : Math.abs(evalResult.value) < 100
                  ? evalResult.value.toFixed(3)
                  : evalResult.value.toFixed(2)}
              </span>
              {unitLabel && <span className="text-xs font-mono text-ink-muted">{unitLabel}</span>}
              <span
                className={`text-xs font-mono tabular-nums ${
                  deltaSinceStart >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {deltaSinceStart >= 0 ? '+' : ''}
                {deltaSinceStart.toFixed(3)}%
              </span>
            </div>
          ) : (
            <div className="mt-1 text-xs font-mono text-rose-400">{evalResult.error}</div>
          )}
        </div>

        <div className="text-right shrink-0 font-mono text-[11px]">
          {alertCondition !== 'NONE' && (
            <div className={isAlertTriggered ? 'text-amber-400 font-semibold' : 'text-ink-muted'}>
              {isAlertTriggered ? 'Trigger Hit' : 'Armed'} · {alertCondition === 'ABOVE' ? '>=' : '<='}{' '}
              {alertThreshold}
            </div>
          )}
          {evalResult.resolvedTokens.length > 0 && (
            <div className="text-ink-muted mt-0.5">{evalResult.resolvedTokens.join(' · ')}</div>
          )}
        </div>
      </div>

      {/* Inline Sparkline */}
      <div className="rounded-lg border border-line-subtle bg-surface-primary px-3 py-2">
        {sparklinePath ? (
          <svg
            viewBox="0 0 260 58"
            className="w-full h-14 overflow-visible"
            role="img"
            aria-label={`Formula trend for ${formula}`}
          >
            <path
              d={sparklinePath}
              fill="none"
              stroke={isAlertTriggered ? '#f59e0b' : 'var(--accent-color, #eab308)'}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <div className="h-14 flex items-center justify-center text-xs text-ink-muted">
            Collecting live formula samples...
          </div>
        )}
      </div>

      {isConfiguring && (
        <div className="pt-2 border-t border-line-subtle grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="text-[11px] text-ink-muted">
              Expression (supports +, -, *, /, parens, and symbols like ETHUSDT, BTCUSDT, SOL)
            </span>
            <input
              type="text"
              value={formula}
              onChange={(e) => {
                setHistory([]);
                onUpdateConfig({ formula: e.target.value });
              }}
              className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-ink-muted">Unit Suffix</span>
            <input
              type="text"
              value={unitLabel}
              onChange={(e) => onUpdateConfig({ unitLabel: e.target.value })}
              placeholder="ratio / USD / bps"
              className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:outline-none focus:border-accent"
            />
          </label>
          <div className="flex gap-2">
            <label className="flex-1 flex flex-col gap-1">
              <span className="text-[11px] text-ink-muted">Alert Rule</span>
              <select
                value={alertCondition}
                onChange={(e) =>
                  onUpdateConfig({ alertCondition: e.target.value as 'NONE' | 'ABOVE' | 'BELOW' })
                }
                className="bg-surface-primary border border-line rounded-md px-2 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
              >
                <option value="NONE">Off</option>
                <option value="ABOVE">Above &gt;=</option>
                <option value="BELOW">Below &lt;=</option>
              </select>
            </label>
            <label className="w-24 flex flex-col gap-1">
              <span className="text-[11px] text-ink-muted">Level</span>
              <input
                type="number"
                step="any"
                value={alertThreshold}
                onChange={(e) => onUpdateConfig({ alertThreshold: parseFloat(e.target.value) || 0 })}
                className="bg-surface-primary border border-line rounded-md px-2 py-1.5 font-mono text-xs text-ink-primary focus:outline-none focus:border-accent"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// WIDGET 3: MULTI-TICKER WATCH BASKET
// ============================================================================

const TickerBasketWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  tickers: TickerData[];
  priceMap: Record<string, number>;
  isConfiguring: boolean;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
}> = ({ widget, tickers, priceMap, isConfiguring, onUpdateConfig, onNavigateSpot, onNavigateFutures }) => {
  const symbols = widget.config.symbols || ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
  const [newPairInput, setNewPairInput] = useState('');

  const handleAddSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPairInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) return;
    const formatted = cleaned.endsWith('USDT') ? cleaned : `${cleaned}USDT`;
    if (!symbols.includes(formatted)) {
      onUpdateConfig({ symbols: [...symbols, formatted] });
    }
    setNewPairInput('');
  };

  return (
    <div className="space-y-2.5">
      <div className="border border-line-subtle rounded-lg overflow-hidden divide-y divide-line-subtle bg-surface-primary">
        {symbols.map((sym) => {
          const t = tickers.find((row) => row.symbol === sym);
          const price =
            (t ? parseFloat(t.lastPrice) : 0) || priceMap[sym] || getBasePriceForSymbol(sym);
          const chg = t ? parseFloat(t.priceChangePercent) || 0 : 0;
          const isPos = chg >= 0;

          return (
            <div
              key={sym}
              className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-surface-subtle/50 transition-colors"
            >
              <div className="min-w-0">
                <span className="font-mono font-semibold text-ink-primary">
                  {sym.replace('USDT', '')}
                </span>
                <span className="text-ink-muted font-mono">/USDT</span>
              </div>

              <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                <span className="text-ink-primary font-medium">${formatSymbolPrice(price)}</span>
                <span className={`w-16 text-right ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {isPos ? '+' : ''}
                  {chg.toFixed(2)}%
                </span>

                <div className="flex items-center gap-1">
                  {onNavigateSpot && (
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        onNavigateSpot(sym);
                      }}
                      className="px-2 py-1 rounded border border-line hover:border-accent text-[11px] font-sans text-ink-secondary hover:text-accent transition-colors"
                    >
                      Spot
                    </button>
                  )}
                  {onNavigateFutures && (
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        onNavigateFutures(sym);
                      }}
                      className="px-2 py-1 rounded border border-line hover:border-accent text-[11px] font-sans text-ink-secondary hover:text-accent transition-colors"
                    >
                      Perp
                    </button>
                  )}
                  {isConfiguring && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConfig({ symbols: symbols.filter((s) => s !== sym) })
                      }
                      aria-label={`Remove ${sym}`}
                      className="w-7 h-7 flex items-center justify-center text-ink-muted hover:text-rose-400"
                    >
                      <i className="fa-solid fa-xmark text-[11px]"></i>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {symbols.length === 0 && (
          <div className="py-4 text-center text-xs text-ink-muted">
            Basket is empty. Add a trading pair below.
          </div>
        )}
      </div>

      {isConfiguring && (
        <form onSubmit={handleAddSymbol} className="flex items-center gap-2">
          <input
            type="text"
            value={newPairInput}
            onChange={(e) => setNewPairInput(e.target.value)}
            placeholder="Add ticker (e.g. LINK or ARBUSDT)..."
            className="flex-1 bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-xs font-mono text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="px-3 min-h-[34px] rounded-md bg-accent text-surface-primary text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Add Pair
          </button>
        </form>
      )}
    </div>
  );
};

// ============================================================================
// WIDGET 4: LIVE QUANT & RISK TELEMETRY FEED
// ============================================================================

const QuantKpiFeedWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  isConfiguring: boolean;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
}> = ({ widget, isConfiguring, onUpdateConfig }) => {
  const sources = widget.config.feedSources || [
    'MACRO_REGIME',
    'ALADDIN_RISK',
    'VPIN_TOXICITY',
    'BASIS_CARRY',
    'OPTIONS_IV',
  ];

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 3500);
    return () => clearInterval(timer);
  }, []);

  const rows = useMemo(() => {
    void tick;
    const macro = macroDatastreamService.getState();
    const aladdin = aladdinLiquidityService.getState();
    const mm = MarketMakingService.getInstance().getState();
    const basis = BasisArbitrageService.getInstance().getState();
    const vol = VolatilitySurfaceService.getInstance().getTermStructure();

    const items: { source: QuantKpiFeedSource; label: string; value: string; detail: string; tone: string }[] = [];

    if (sources.includes('MACRO_REGIME')) {
      items.push({
        source: 'MACRO_REGIME',
        label: 'WECO Macro Regime',
        value: macro.regimeLabel,
        detail: `${macro.policyRateLabel} ${macro.currentPolicyRatePct.toFixed(2)}% · Crypto β ${macro.cryptoLiquidityBeta}`,
        tone: macro.macroRegime === 'GOLDILOCKS' || macro.macroRegime === 'REFLATION' ? 'text-emerald-400' : 'text-amber-400',
      });
    }
    if (sources.includes('ALADDIN_RISK')) {
      items.push({
        source: 'ALADDIN_RISK',
        label: 'Aladdin Liquidity Horizon',
        value: `${aladdin.weightedTimeToLiquidateDays.toFixed(2)}d TTL`,
        detail: `48h LCR ${aladdin.lcr48hPct.toFixed(1)}% · Impact ${aladdin.weightedImpactBps.toFixed(1)} bps`,
        tone: aladdin.lcr48hPct >= 110 ? 'text-emerald-400' : 'text-rose-400',
      });
    }
    if (sources.includes('VPIN_TOXICITY')) {
      items.push({
        source: 'VPIN_TOXICITY',
        label: 'HFT VPIN Order Toxicity',
        value: mm.vpinToxicity.toFixed(3),
        detail: `${mm.toxicityRegime} · Spread ${mm.spreadBps.toFixed(1)} bps`,
        tone: mm.vpinToxicity < 0.45 ? 'text-emerald-400' : 'text-amber-400',
      });
    }
    if (sources.includes('BASIS_CARRY')) {
      items.push({
        source: 'BASIS_CARRY',
        label: 'Cash & Carry Blended APR',
        value: `${basis.blendedAnnualizedYieldPct.toFixed(2)}%`,
        detail: `${basis.activeBaskets.length} active delta-neutral baskets`,
        tone: 'text-accent',
      });
    }
    if (sources.includes('OPTIONS_IV')) {
      const atm30 = vol.find((p) => p.dte >= 25) || vol[0];
      items.push({
        source: 'OPTIONS_IV',
        label: 'Options 30D ATM IV / RV',
        value: atm30 ? `${atm30.atmIv.toFixed(1)}% IV` : '54.2% IV',
        detail: atm30 ? `Realized ${atm30.realizedVol.toFixed(1)}% · VRP ${atm30.vrpSpread.toFixed(1)}%` : 'Term structure nominal',
        tone: 'text-sky-400',
      });
    }

    return items;
  }, [sources, tick]);

  const toggleSource = (src: QuantKpiFeedSource) => {
    const exists = sources.includes(src);
    const next = exists ? sources.filter((s) => s !== src) : [...sources, src];
    onUpdateConfig({ feedSources: next });
  };

  return (
    <div className="space-y-3">
      <div className="divide-y divide-line-subtle border border-line-subtle rounded-lg bg-surface-primary">
        {rows.map((row) => (
          <div key={row.source} className="px-3 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-ink-primary">{row.label}</div>
              <div className="text-[11px] font-mono text-ink-muted truncate">{row.detail}</div>
            </div>
            <div className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${row.tone}`}>
              {row.value}
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="py-5 text-center text-xs text-ink-muted">
            Select at least one telemetry feed in Configure.
          </div>
        )}
      </div>

      {isConfiguring && (
        <div className="pt-2 border-t border-line-subtle space-y-1.5">
          <div className="text-[11px] text-ink-muted">Subscribed Nexus Engines</div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(KPI_SOURCE_LABELS) as QuantKpiFeedSource[]).map((src) => {
              const active = sources.includes(src);
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => toggleSource(src)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                    active
                      ? 'bg-accent-soft border-accent/60 text-accent font-medium'
                      : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {KPI_SOURCE_LABELS[src]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// WIDGET 5: QUICK SMART EXECUTION TICKET (/api/v1/orders/smart)
// ============================================================================

const ExecutionTicketWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  priceMap: Record<string, number>;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
}> = ({ widget, priceMap, onUpdateConfig }) => {
  const symbol = (widget.config.symbol || 'BTCUSDT').toUpperCase();
  const liveMid = priceMap[symbol] || getBasePriceForSymbol(symbol);
  const [side, setSide] = useState<'Buy' | 'Sell'>(widget.config.defaultSide || 'Buy');
  const [orderType, setOrderType] = useState<'Market' | 'Limit'>(
    widget.config.defaultOrderType || 'Limit'
  );
  const [priceInput, setPriceInput] = useState(() => formatSymbolPrice(liveMid));
  const [amountInput, setAmountInput] = useState(widget.config.defaultAmount || '0.25');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (orderType === 'Market') {
      setPriceInput(formatSymbolPrice(liveMid));
    }
  }, [liveMid, orderType]);

  const parsedPrice = orderType === 'Market' ? liveMid : parseFloat(priceInput) || liveMid;
  const parsedAmount = parseFloat(amountInput) || 0;
  const notionalUsd = parsedPrice * parsedAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setReceipt({ ok: false, msg: 'Enter a positive order quantity.' });
      return;
    }

    setSubmitting(true);
    setReceipt(null);
    soundService.playClick();

    try {
      const response = await fetch('/api/v1/orders/smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          side,
          type: orderType,
          price: parsedPrice,
          amount: parsedAmount,
          currentMidPrice: liveMid,
          algoType: 'STANDARD',
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        setReceipt({ ok: false, msg: json.error || 'Pre-trade check rejected order.' });
      } else {
        setReceipt({
          ok: true,
          msg: `Routed ${side.toUpperCase()} ${parsedAmount} ${symbol.replace('USDT', '')} @ $${formatSymbolPrice(parsedPrice)}`,
        });
      }
    } catch {
      setReceipt({
        ok: false,
        msg: 'Unable to reach Smart Order Router endpoint.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <select
          value={symbol}
          onChange={(e) => {
            const nextSym = e.target.value;
            onUpdateConfig({ symbol: nextSym });
            const nextMid = priceMap[nextSym] || getBasePriceForSymbol(nextSym);
            setPriceInput(formatSymbolPrice(nextMid));
          }}
          aria-label="Execution ticket symbol"
          className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono text-xs text-ink-primary focus:outline-none focus:border-accent"
        >
          {POPULAR_PAIRS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <div className="flex items-center border border-line rounded-md overflow-hidden bg-surface-primary">
          {(['Limit', 'Market'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setOrderType(t);
                onUpdateConfig({ defaultOrderType: t });
              }}
              className={`px-2.5 py-1 text-xs transition-colors ${
                orderType === t
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Buy / Sell Segmented Toggle */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setSide('Buy');
            onUpdateConfig({ defaultSide: 'Buy' });
          }}
          className={`min-h-[38px] rounded-md border font-semibold transition-colors ${
            side === 'Buy'
              ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
              : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
          }`}
        >
          Buy / Long
        </button>
        <button
          type="button"
          onClick={() => {
            setSide('Sell');
            onUpdateConfig({ defaultSide: 'Sell' });
          }}
          className={`min-h-[38px] rounded-md border font-semibold transition-colors ${
            side === 'Sell'
              ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
              : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
          }`}
        >
          Sell / Short
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-muted">Price (USDT)</span>
          <input
            type="number"
            step="any"
            disabled={orderType === 'Market'}
            value={orderType === 'Market' ? formatSymbolPrice(liveMid) : priceInput}
            onChange={(e) => setPriceInput(e.target.value)}
            className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono tabular-nums text-xs text-ink-primary focus:outline-none focus:border-accent disabled:opacity-60"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-muted">Qty ({symbol.replace('USDT', '')})</span>
          <input
            type="number"
            step="any"
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              onUpdateConfig({ defaultAmount: e.target.value });
            }}
            className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono tabular-nums text-xs text-ink-primary focus:outline-none focus:border-accent"
          />
        </label>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-ink-muted">
        <span>Est. Notional</span>
        <span className="text-ink-primary font-semibold">
          ${notionalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className={`w-full min-h-[40px] rounded-lg font-semibold text-xs transition-opacity ${
          side === 'Buy'
            ? 'bg-emerald-500 text-slate-950 hover:opacity-90'
            : 'bg-rose-500 text-white hover:opacity-90'
        } disabled:opacity-50`}
      >
        {submitting ? 'Routing Order...' : `Submit ${side} ${orderType} via SOR`}
      </button>

      {receipt && (
        <div
          className={`px-2.5 py-2 rounded-md border text-[11px] font-mono ${
            receipt.ok
              ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-300'
              : 'bg-rose-950/30 border-rose-700/50 text-rose-300'
          }`}
        >
          {receipt.msg}
        </div>
      )}
    </form>
  );
};

// ============================================================================
// WIDGET 6: DESK RUNBOOK & INTERACTIVE CHECKLIST
// ============================================================================

const RunbookNotesWidgetBody: React.FC<{
  widget: CustomFeatureWidget;
  onUpdateConfig: (patch: Partial<CustomFeatureWidget['config']>) => void;
}> = ({ widget, onUpdateConfig }) => {
  const checklist = widget.config.checklist || [];
  const notes = widget.config.notes || '';
  const [newTask, setNewTask] = useState('');

  const handleToggleItem = (id: string) => {
    soundService.playClick();
    onUpdateConfig({
      checklist: checklist.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      ),
    });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTask.trim();
    if (!text) return;
    onUpdateConfig({
      checklist: [
        ...checklist,
        { id: `chk-${Date.now().toString(36)}`, text: text.slice(0, 180), done: false },
      ],
    });
    setNewTask('');
  };

  const completedCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-3 text-xs">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-medium text-ink-muted">Pre-Trade Checklist</span>
          <span className="text-[11px] font-mono tabular-nums text-ink-muted">
            {completedCount}/{checklist.length} done
          </span>
        </div>

        <div className="space-y-1">
          {checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-surface-primary border border-line-subtle"
            >
              <button
                type="button"
                onClick={() => handleToggleItem(item.id)}
                className="flex-1 min-w-0 flex items-center gap-2 text-left"
              >
                <i
                  className={`${
                    item.done ? 'fa-solid fa-square-check text-emerald-400' : 'fa-regular fa-square text-ink-muted'
                  } text-xs shrink-0`}
                ></i>
                <span className={item.done ? 'line-through text-ink-muted' : 'text-ink-primary'}>
                  {item.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({ checklist: checklist.filter((c) => c.id !== item.id) })
                }
                aria-label="Remove checklist item"
                className="text-ink-muted hover:text-rose-400 px-1"
              >
                <i className="fa-solid fa-xmark text-[10px]"></i>
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddTask} className="mt-1.5 flex gap-1.5">
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder="Add checklist step..."
            className="flex-1 bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="px-2.5 rounded-md border border-line bg-surface-primary hover:border-accent text-xs text-ink-secondary hover:text-accent transition-colors"
          >
            Add
          </button>
        </form>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-ink-muted">Desk Thesis & Execution Notes</span>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => onUpdateConfig({ notes: e.target.value })}
          placeholder="Document catalysts, invalidation levels, or liquidity rules..."
          className="bg-surface-primary border border-line rounded-md px-2.5 py-2 text-xs text-ink-primary placeholder-ink-muted focus:outline-none focus:border-accent resize-y"
        />
      </label>
    </div>
  );
};

// ============================================================================
// MAIN CUSTOM FEATURE STUDIO COMPONENT
// ============================================================================

export const CustomFeatureStudio: React.FC<CustomFeatureStudioProps> = ({
  selectedSymbol = 'BTCUSDT',
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
}) => {
  const [features, setFeatures] = useState<CustomFeatureDefinition[]>(() =>
    customFeatureService.getFeatures()
  );
  const [activeId, setActiveId] = useState<string>(() =>
    customFeatureService.getActiveFeatureId()
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [configuringWidgetId, setConfiguringWidgetId] = useState<string | null>(null);
  const [isAddWidgetOpen, setIsAddWidgetOpen] = useState(false);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [jsonModalMode, setJsonModalMode] = useState<'EXPORT' | 'IMPORT'>('EXPORT');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [tickers, setTickers] = useState<TickerData[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>(() => ({
    BTCUSDT: getBasePriceForSymbol('BTCUSDT'),
    ETHUSDT: getBasePriceForSymbol('ETHUSDT'),
    SOLUSDT: getBasePriceForSymbol('SOLUSDT'),
    BNBUSDT: getBasePriceForSymbol('BNBUSDT'),
    AVAXUSDT: getBasePriceForSymbol('AVAXUSDT'),
    SUIUSDT: getBasePriceForSymbol('SUIUSDT'),
  }));

  useEffect(() => {
    const unsub = customFeatureService.subscribe(() => {
      setFeatures([...customFeatureService.getFeatures()]);
      setActiveId(customFeatureService.getActiveFeatureId());
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    const syncPrices = async () => {
      try {
        const rows = await fetch24hrTicker();
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        setTickers(rows);
        const nextMap: Record<string, number> = {};
        for (const r of rows) {
          const p = parseFloat(r.lastPrice);
          if (r.symbol && isFinite(p) && p > 0) {
            nextMap[r.symbol.toUpperCase()] = p;
          }
        }
        if (Object.keys(nextMap).length > 0) {
          setPriceMap((prev) => ({ ...prev, ...nextMap }));
        }
      } catch {
        // retain fallback base prices seamlessly
      }
    };
    syncPrices();
    const timer = setInterval(syncPrices, 4500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const activeFeature = useMemo(
    () => features.find((f) => f.id === activeId) || features[0],
    [features, activeId]
  );

  const headerTabs = useMemo(
    () =>
      features.map((f) => ({
        id: f.id,
        label: f.name,
        count: f.cmd,
      })),
    [features]
  );

  const handleCreateFeature = () => {
    const created = customFeatureService.createFeature({
      anchorSymbol: selectedSymbol,
    });
    setActiveId(created.id);
    setIsEditMode(true);
    setIsAddWidgetOpen(false);
  };

  const handleOpenExport = () => {
    if (!activeFeature) return;
    setJsonModalMode('EXPORT');
    setJsonDraft(customFeatureService.exportFeatureJson(activeFeature.id));
    setJsonFeedback(null);
    setIsJsonModalOpen(true);
  };

  const handleOpenImport = () => {
    setJsonModalMode('IMPORT');
    setJsonDraft('');
    setJsonFeedback(null);
    setIsJsonModalOpen(true);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = customFeatureService.importFeatureJson(jsonDraft);
    if (!res.success) {
      setJsonFeedback({ ok: false, msg: res.error || 'Import failed.' });
      return;
    }
    setJsonFeedback({
      ok: true,
      msg: `Imported "${res.feature?.name}" (${res.feature?.cmd} <GO>).`,
    });
    setTimeout(() => setIsJsonModalOpen(false), 750);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonDraft);
      setJsonFeedback({ ok: true, msg: 'Copied feature JSON to clipboard.' });
    } catch {
      setJsonFeedback({ ok: false, msg: 'Clipboard copy unavailable—select text manually.' });
    }
  };

  const handleDownloadJson = () => {
    if (!activeFeature) return;
    const blob = new Blob([jsonDraft], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeFeature.cmd.toLowerCase()}-workspace.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setJsonFeedback({ ok: true, msg: 'Downloaded JSON workspace specification.' });
  };

  if (!activeFeature) return null;

  const gridColumnsClass =
    activeFeature.columns === 1
      ? 'grid-cols-1'
      : activeFeature.columns === 3
      ? 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 lg:grid-cols-2';

  const anchorPrice = priceMap[selectedSymbol] || getBasePriceForSymbol(selectedSymbol);

  return (
    <div className="h-full flex flex-col bg-surface-primary text-ink-primary overflow-hidden">
      <StudioHeader
        title="Custom Feature Studio"
        subtitle={activeFeature.subtitle || 'Compose custom multi-widget workflows, live formulas, charts & smart execution tickets'}
        contextLabel={`${activeFeature.cmd} <GO>`}
        tabs={headerTabs}
        activeTab={activeFeature.id}
        onTabChange={(id) => {
          customFeatureService.setActiveFeatureId(id);
          setConfiguringWidgetId(null);
          setConfirmDeleteId(null);
        }}
        actions={
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleCreateFeature}
              className="px-3 min-h-[38px] sm:min-h-[32px] rounded-md bg-accent text-surface-primary text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus text-[11px]" aria-hidden="true"></i>
              <span>New Feature</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                setIsEditMode((v) => !v);
                setIsAddWidgetOpen(false);
              }}
              className={`px-3 min-h-[38px] sm:min-h-[32px] rounded-md border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                isEditMode
                  ? 'bg-accent-soft border-accent/60 text-accent'
                  : 'bg-surface-card border-line text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${isEditMode ? 'fa-check' : 'fa-sliders'} text-[11px]`}></i>
              <span>{isEditMode ? 'Done Editing' : 'Customize'}</span>
            </button>

            <button
              type="button"
              onClick={() => customFeatureService.duplicateFeature(activeFeature.id)}
              className="px-2.5 min-h-[38px] sm:min-h-[32px] rounded-md border border-line bg-surface-card text-xs text-ink-secondary hover:text-ink-primary transition-colors"
              title="Duplicate current feature"
            >
              Duplicate
            </button>

            <button
              type="button"
              onClick={handleOpenExport}
              className="px-2.5 min-h-[38px] sm:min-h-[32px] rounded-md border border-line bg-surface-card text-xs text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Export / Import
            </button>

            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={() => onOpenOneTerminal('DESK')}
                className="px-2.5 min-h-[38px] sm:min-h-[32px] rounded-md border border-line bg-surface-card text-xs text-ink-secondary hover:text-ink-primary transition-colors"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 min-h-[38px] sm:min-h-[32px] rounded-md border border-line bg-surface-card text-xs text-ink-muted hover:text-ink-primary transition-colors"
              >
                Markets
              </button>
            )}
          </div>
        }
      />

      <MetricStrip
        items={[
          { label: 'Active Command', value: `${activeFeature.cmd} <GO>`, tone: 'accent' },
          { label: 'Widgets Loaded', value: activeFeature.widgets.length, subValue: `${activeFeature.columns}-Col Grid` },
          {
            label: `${selectedSymbol.replace('USDT', '')} Spot`,
            value: `$${formatSymbolPrice(anchorPrice)}`,
            tone: 'neutral',
          },
          {
            label: 'Rail Visibility',
            value: activeFeature.pinnedToRail ? 'Pinned to Desk Rail' : 'Studio Only',
            tone: activeFeature.pinnedToRail ? 'positive' : 'neutral',
          },
          { label: 'Custom Modules', value: features.length, subValue: 'Persisted Locally' },
        ]}
      />

      {/* Builder Toolbar (visible in Edit Mode) */}
      {isEditMode && (
        <div className="shrink-0 bg-surface-elevated border-b border-line px-4 py-3 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end text-xs">
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="text-[11px] text-ink-muted">Feature Title</span>
              <input
                type="text"
                value={activeFeature.name}
                onChange={(e) =>
                  customFeatureService.updateFeature(activeFeature.id, { name: e.target.value })
                }
                className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
              />
            </label>

            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="text-[11px] text-ink-muted">Subtitle / Desk Purpose</span>
              <input
                type="text"
                value={activeFeature.subtitle}
                onChange={(e) =>
                  customFeatureService.updateFeature(activeFeature.id, { subtitle: e.target.value })
                }
                className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 text-xs text-ink-primary focus:outline-none focus:border-accent"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1">
              <span className="text-[11px] text-ink-muted">&lt;GO&gt; Command</span>
              <input
                type="text"
                value={activeFeature.cmd}
                onChange={(e) =>
                  customFeatureService.updateFeature(activeFeature.id, { cmd: e.target.value })
                }
                className="bg-surface-primary border border-line rounded-md px-2.5 py-1.5 font-mono uppercase text-xs text-accent focus:outline-none focus:border-accent"
              />
            </label>

            <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
              <div className="flex items-center border border-line rounded-md overflow-hidden bg-surface-primary">
                {([1, 2, 3] as CustomFeatureColumns[]).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() =>
                      customFeatureService.updateFeature(activeFeature.id, { columns: cols })
                    }
                    className={`px-2.5 py-1.5 text-xs font-mono transition-colors ${
                      activeFeature.columns === cols
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {cols}C
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => customFeatureService.togglePinFeature(activeFeature.id)}
                className={`px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                  activeFeature.pinnedToRail
                    ? 'bg-accent-soft border-accent/60 text-accent'
                    : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
                }`}
              >
                <i className={`${activeFeature.pinnedToRail ? 'fa-solid' : 'fa-regular'} fa-star mr-1`}></i>
                Pin
              </button>

              <button
                type="button"
                onClick={() => setIsAddWidgetOpen((v) => !v)}
                className="px-3 py-1.5 rounded-md bg-accent text-surface-primary font-semibold text-xs hover:opacity-90 transition-opacity"
              >
                + Add Widget
              </button>

              {features.length > 1 && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeFeature.id)}
                  className="px-2.5 py-1.5 rounded-md border border-rose-700/50 text-rose-400 hover:bg-rose-950/30 text-xs transition-colors"
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          {confirmDeleteId === activeFeature.id && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-rose-700/50 bg-rose-950/25 text-xs">
              <span className="text-rose-200">
                Delete custom workspace <strong>{activeFeature.name}</strong> ({activeFeature.cmd} &lt;GO&gt;)?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-2.5 py-1 rounded border border-line text-ink-secondary hover:text-ink-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    customFeatureService.deleteFeature(activeFeature.id);
                    setConfirmDeleteId(null);
                  }}
                  className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-500"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}

          {isAddWidgetOpen && (
            <div className="pt-2 border-t border-line-subtle grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {CUSTOM_WIDGET_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    const added = customFeatureService.addWidget(
                      activeFeature.id,
                      item.type as CustomWidgetType,
                      selectedSymbol
                    );
                    if (added) {
                      setConfiguringWidgetId(added.id);
                    }
                    setIsAddWidgetOpen(false);
                  }}
                  className="p-2.5 rounded-lg border border-line bg-surface-card hover:border-accent text-left transition-colors flex items-start gap-2.5"
                >
                  <i className={`fa-solid ${item.icon} text-accent text-xs mt-1 shrink-0`}></i>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink-primary">{item.label}</div>
                    <div className="text-[11px] text-ink-muted line-clamp-2 mt-0.5">
                      {item.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Live Composable Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 custom-scrollbar">
        {activeFeature.widgets.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center border border-dashed border-line rounded-xl p-6 text-center space-y-3 bg-surface-card/40">
            <div className="text-sm font-display font-semibold text-ink-primary">
              This custom workspace has no widgets yet
            </div>
            <p className="text-xs text-ink-muted max-w-md">
              Add live charts, spread/ratio formulas, watch baskets, quant telemetry feeds, smart order tickets, or desk checklists.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsEditMode(true);
                setIsAddWidgetOpen(true);
              }}
              className="px-4 min-h-[40px] rounded-lg bg-accent text-surface-primary text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              + Add First Widget
            </button>
          </div>
        ) : (
          <div className={`grid ${gridColumnsClass} gap-3`}>
            {activeFeature.widgets.map((widget, idx) => {
              const isConfiguring = isEditMode && configuringWidgetId === widget.id;
              const spanClass =
                widget.colSpan === 2 && activeFeature.columns > 1 ? 'lg:col-span-2' : '';

              return (
                <section
                  key={widget.id}
                  className={`flex flex-col rounded-xl border border-line bg-surface-card overflow-hidden ${spanClass}`}
                >
                  <header className="px-3.5 py-2.5 border-b border-line-subtle bg-surface-elevated/60 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      {isEditMode ? (
                        <input
                          type="text"
                          value={widget.title}
                          onChange={(e) =>
                            customFeatureService.updateWidget(activeFeature.id, widget.id, {
                              title: e.target.value,
                            })
                          }
                          aria-label="Widget title"
                          className="bg-surface-primary border border-line rounded px-2 py-0.5 text-xs font-semibold text-ink-primary focus:outline-none focus:border-accent"
                        />
                      ) : (
                        <h2 className="font-display text-xs sm:text-sm font-semibold text-ink-primary truncate">
                          {widget.title}
                        </h2>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0 text-[11px]">
                      {isEditMode ? (
                        <>
                          {activeFeature.columns > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                customFeatureService.updateWidget(activeFeature.id, widget.id, {
                                  colSpan: widget.colSpan === 2 ? 1 : 2,
                                })
                              }
                              className="px-2 py-1 rounded border border-line bg-surface-primary text-ink-muted hover:text-ink-primary font-mono"
                              title="Toggle column width"
                            >
                              {widget.colSpan === 2 ? '2x' : '1x'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              customFeatureService.moveWidget(activeFeature.id, widget.id, 'UP')
                            }
                            aria-label="Move widget up"
                            className="w-7 h-7 rounded border border-line bg-surface-primary text-ink-muted hover:text-ink-primary disabled:opacity-35"
                          >
                            <i className="fa-solid fa-arrow-up text-[10px]"></i>
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeFeature.widgets.length - 1}
                            onClick={() =>
                              customFeatureService.moveWidget(activeFeature.id, widget.id, 'DOWN')
                            }
                            aria-label="Move widget down"
                            className="w-7 h-7 rounded border border-line bg-surface-primary text-ink-muted hover:text-ink-primary disabled:opacity-35"
                          >
                            <i className="fa-solid fa-arrow-down text-[10px]"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfiguringWidgetId((cur) => (cur === widget.id ? null : widget.id))
                            }
                            className={`px-2 py-1 rounded border text-[11px] ${
                              isConfiguring
                                ? 'bg-accent-soft border-accent/60 text-accent'
                                : 'bg-surface-primary border-line text-ink-secondary hover:text-ink-primary'
                            }`}
                          >
                            Config
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              customFeatureService.removeWidget(activeFeature.id, widget.id)
                            }
                            aria-label="Remove widget"
                            className="w-7 h-7 rounded border border-rose-700/50 text-rose-400 hover:bg-rose-950/30"
                          >
                            <i className="fa-solid fa-xmark text-[11px]"></i>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditMode(true);
                            setConfiguringWidgetId(widget.id);
                          }}
                          className="text-ink-muted hover:text-ink-primary px-1.5 py-0.5 rounded transition-colors"
                          title="Configure widget"
                        >
                          <i className="fa-solid fa-sliders text-[11px]"></i>
                        </button>
                      )}
                    </div>
                  </header>

                  <div className="p-3.5 flex-1">
                    {widget.type === 'LIVE_CHART' && (
                      <LiveChartWidgetBody
                        widget={widget}
                        priceMap={priceMap}
                        isEditing={isEditMode}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                        onNavigateSpot={onNavigateSpot}
                      />
                    )}
                    {widget.type === 'SPREAD_FORMULA' && (
                      <SpreadFormulaWidgetBody
                        widget={widget}
                        priceMap={priceMap}
                        isConfiguring={isConfiguring}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                      />
                    )}
                    {widget.type === 'TICKER_BASKET' && (
                      <TickerBasketWidgetBody
                        widget={widget}
                        tickers={tickers}
                        priceMap={priceMap}
                        isConfiguring={isConfiguring}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                        onNavigateSpot={onNavigateSpot}
                        onNavigateFutures={onNavigateFutures}
                      />
                    )}
                    {widget.type === 'QUANT_KPI_FEED' && (
                      <QuantKpiFeedWidgetBody
                        widget={widget}
                        isConfiguring={isConfiguring}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                      />
                    )}
                    {widget.type === 'EXECUTION_TICKET' && (
                      <ExecutionTicketWidgetBody
                        widget={widget}
                        priceMap={priceMap}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                      />
                    )}
                    {widget.type === 'RUNBOOK_NOTES' && (
                      <RunbookNotesWidgetBody
                        widget={widget}
                        onUpdateConfig={(patch) =>
                          customFeatureService.updateWidget(activeFeature.id, widget.id, {
                            config: patch,
                          })
                        }
                      />
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Export / Import JSON Modal */}
      {isJsonModalOpen && (
        <div
          className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
          onClick={() => setIsJsonModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-line bg-surface-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Export or import custom feature JSON"
          >
            <div className="px-5 py-3.5 border-b border-line-subtle bg-surface-elevated flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenExport}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    jsonModalMode === 'EXPORT'
                      ? 'bg-accent-soft text-accent border border-accent/60'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={handleOpenImport}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    jsonModalMode === 'IMPORT'
                      ? 'bg-accent-soft text-accent border border-accent/60'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  Import JSON
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                aria-label="Close JSON modal"
                className="w-8 h-8 rounded-md text-ink-muted hover:text-ink-primary flex items-center justify-center"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="p-5 space-y-3">
              <textarea
                rows={12}
                value={jsonDraft}
                readOnly={jsonModalMode === 'EXPORT'}
                onChange={(e) => setJsonDraft(e.target.value)}
                placeholder={
                  jsonModalMode === 'IMPORT'
                    ? 'Paste a shared CustomFeatureDefinition JSON payload here...'
                    : ''
                }
                className="w-full bg-surface-primary border border-line rounded-lg p-3 font-mono text-xs text-ink-primary focus:outline-none focus:border-accent"
              />

              {jsonFeedback && (
                <div
                  className={`px-3 py-2 rounded-md border text-xs ${
                    jsonFeedback.ok
                      ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-300'
                      : 'bg-rose-950/30 border-rose-700/50 text-rose-300'
                  }`}
                >
                  {jsonFeedback.msg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                {jsonModalMode === 'EXPORT' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="px-3.5 min-h-[36px] rounded-md border border-line bg-surface-elevated text-xs font-medium text-ink-primary hover:border-accent transition-colors"
                    >
                      Copy JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="px-3.5 min-h-[36px] rounded-md bg-accent text-surface-primary text-xs font-semibold hover:opacity-90 transition-opacity"
                    >
                      Download .json
                    </button>
                  </>
                ) : (
                  <button
                    type="submit"
                    className="px-4 min-h-[36px] rounded-md bg-accent text-surface-primary text-xs font-semibold hover:opacity-90 transition-opacity"
                  >
                    Import Workspace
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
