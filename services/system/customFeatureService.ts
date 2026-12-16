import {
  CustomFeatureColumns,
  CustomFeatureDefinition,
  CustomFeatureWidget,
  CustomFeatureWidgetConfig,
  CustomWidgetType,
  QuantKpiFeedSource,
} from '@/types';
import { getBasePriceForSymbol } from '@/services/market/binanceService';
import { soundService } from './soundService';

const FEATURES_STORAGE_KEY = 'nexus_custom_features';
const ACTIVE_FEATURE_STORAGE_KEY = 'nexus_active_custom_feature_id';

const VALID_WIDGET_TYPES: CustomWidgetType[] = [
  'LIVE_CHART',
  'SPREAD_FORMULA',
  'TICKER_BASKET',
  'QUANT_KPI_FEED',
  'EXECUTION_TICKET',
  'RUNBOOK_NOTES',
];

const VALID_FEED_SOURCES: QuantKpiFeedSource[] = [
  'MACRO_REGIME',
  'ALADDIN_RISK',
  'VPIN_TOXICITY',
  'BASIS_CARRY',
  'OPTIONS_IV',
];

export const CUSTOM_WIDGET_CATALOG: {
  type: CustomWidgetType;
  label: string;
  description: string;
  icon: string;
}[] = [
  {
    type: 'LIVE_CHART',
    label: 'Live Candlestick Chart',
    description: 'Interactive TradingView chart hydrated with live pair klines and timeframe selector.',
    icon: 'fa-chart-candlestick',
  },
  {
    type: 'SPREAD_FORMULA',
    label: 'Spread & Ratio Formula',
    description: 'Real-time arithmetic evaluator (e.g. ETHUSDT / BTCUSDT) with alert threshold & sparkline.',
    icon: 'fa-square-root-variable',
  },
  {
    type: 'TICKER_BASKET',
    label: 'Multi-Ticker Watch Basket',
    description: 'Curated symbol tape with live prices, 24h changes, and 1-click Spot/Perp routing.',
    icon: 'fa-table-list',
  },
  {
    type: 'QUANT_KPI_FEED',
    label: 'Quant & Risk Telemetry Feed',
    description: 'Live readouts from Macro Regime, Aladdin Liquidity, VPIN Toxicity, Basis Carry & ATM IV.',
    icon: 'fa-wave-square',
  },
  {
    type: 'EXECUTION_TICKET',
    label: 'Quick Smart Execution Ticket',
    description: 'Pre-trade risk checked Spot/Limit/Market order ticket routed to /api/v1/orders/smart.',
    icon: 'fa-bolt',
  },
  {
    type: 'RUNBOOK_NOTES',
    label: 'Desk Runbook & Checklist',
    description: 'Persisted desk playbook notes and interactive pre-session execution checklist.',
    icon: 'fa-list-check',
  },
];

function createDefaultWidgets(type: CustomWidgetType, anchorSymbol: string = 'BTCUSDT'): CustomFeatureWidget {
  const uid = `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'LIVE_CHART':
      return {
        id: uid,
        type,
        title: `${anchorSymbol.replace('USDT', '')} Live Execution Canvas`,
        colSpan: 2,
        config: {
          symbol: anchorSymbol,
          interval: '15m',
        },
      };
    case 'SPREAD_FORMULA':
      return {
        id: uid,
        type,
        title: 'Custom Spread / Ratio Monitor',
        colSpan: 1,
        config: {
          formula: 'ETHUSDT / BTCUSDT',
          unitLabel: 'ratio',
          alertCondition: 'ABOVE',
          alertThreshold: 0.045,
        },
      };
    case 'TICKER_BASKET':
      return {
        id: uid,
        type,
        title: 'Desk Watchlist Basket',
        colSpan: 1,
        config: {
          symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'],
        },
      };
    case 'QUANT_KPI_FEED':
      return {
        id: uid,
        type,
        title: 'Quant & Risk Telemetry Feed',
        colSpan: 1,
        config: {
          feedSources: ['MACRO_REGIME', 'ALADDIN_RISK', 'VPIN_TOXICITY', 'BASIS_CARRY', 'OPTIONS_IV'],
        },
      };
    case 'EXECUTION_TICKET':
      return {
        id: uid,
        type,
        title: `${anchorSymbol.replace('USDT', '')} Quick Order Ticket`,
        colSpan: 1,
        config: {
          symbol: anchorSymbol,
          defaultSide: 'Buy',
          defaultOrderType: 'Limit',
          defaultAmount: '0.25',
        },
      };
    case 'RUNBOOK_NOTES':
      return {
        id: uid,
        type,
        title: 'Execution Runbook & Checklist',
        colSpan: 1,
        config: {
          notes: 'Verify funding carry basis and 48h Aladdin liquidity coverage before scaling notional.',
          checklist: [
            { id: `${uid}-1`, text: 'Check BTC & ETH overnight funding skew', done: false },
            { id: `${uid}-2`, text: 'Confirm pre-trade risk collar & max notional', done: false },
            { id: `${uid}-3`, text: 'Monitor spread ratio trigger levels', done: false },
          ],
        },
      };
  }
}

const STARTER_CUSTOM_FEATURES: CustomFeatureDefinition[] = [
  {
    id: 'cf-eth-btc-macro',
    name: 'ETH/BTC Macro & Basis Desk',
    subtitle: 'Cross-pair ratio monitor, live ETH chart, quant telemetry & smart ticket',
    cmd: 'MACROPAIR',
    columns: 2,
    pinnedToRail: true,
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    widgets: [
      {
        id: 'w-starter-chart-eth',
        type: 'LIVE_CHART',
        title: 'ETH/USDT 15m Execution Canvas',
        colSpan: 2,
        config: {
          symbol: 'ETHUSDT',
          interval: '15m',
        },
      },
      {
        id: 'w-starter-formula-ethbtc',
        type: 'SPREAD_FORMULA',
        title: 'ETH / BTC Synthetic Ratio',
        colSpan: 1,
        config: {
          formula: 'ETHUSDT / BTCUSDT',
          unitLabel: 'ratio',
          alertCondition: 'ABOVE',
          alertThreshold: 0.045,
        },
      },
      {
        id: 'w-starter-kpi-macro',
        type: 'QUANT_KPI_FEED',
        title: 'Macro, Liquidity & Carry Feed',
        colSpan: 1,
        config: {
          feedSources: ['MACRO_REGIME', 'ALADDIN_RISK', 'BASIS_CARRY', 'OPTIONS_IV'],
        },
      },
      {
        id: 'w-starter-ticket-eth',
        type: 'EXECUTION_TICKET',
        title: 'ETH Spot Smart Ticket',
        colSpan: 1,
        config: {
          symbol: 'ETHUSDT',
          defaultSide: 'Buy',
          defaultOrderType: 'Limit',
          defaultAmount: '0.5',
        },
      },
      {
        id: 'w-starter-runbook-macro',
        type: 'RUNBOOK_NOTES',
        title: 'Macro Pair Desk Playbook',
        colSpan: 1,
        config: {
          notes: 'Monitor ETH/BTC ratio expansion above 0.0450 alongside WECO inflation impulse and contango carry.',
          checklist: [
            { id: 'chk-1', text: 'Verify ETH/BTC ratio breakout confirmation on 15m close', done: true },
            { id: 'chk-2', text: 'Check Aladdin 48h LCR > 110% before adding leverage', done: false },
            { id: 'chk-3', text: 'Route slice via Smart Order Router', done: false },
          ],
        },
      },
    ],
  },
  {
    id: 'cf-sol-arb-scalper',
    name: 'SOL/ETH Cross-Market Scalper',
    subtitle: 'High-beta L1 watchlist tape, beta-adjusted spread & VPIN toxicity monitor',
    cmd: 'SOLARB',
    columns: 2,
    pinnedToRail: true,
    createdAt: '2026-11-02T09:30:00.000Z',
    updatedAt: '2026-11-02T09:30:00.000Z',
    widgets: [
      {
        id: 'w-sol-chart',
        type: 'LIVE_CHART',
        title: 'SOL/USDT 5m Scalping Canvas',
        colSpan: 1,
        config: {
          symbol: 'SOLUSDT',
          interval: '5m',
        },
      },
      {
        id: 'w-sol-basket',
        type: 'TICKER_BASKET',
        title: 'L1 High-Beta Momentum Basket',
        colSpan: 1,
        config: {
          symbols: ['SOLUSDT', 'ETHUSDT', 'AVAXUSDT', 'SUIUSDT', 'BTCUSDT'],
        },
      },
      {
        id: 'w-sol-spread',
        type: 'SPREAD_FORMULA',
        title: 'SOL Beta-Adjusted Residual',
        colSpan: 1,
        config: {
          formula: 'SOLUSDT - 0.055 * ETHUSDT',
          unitLabel: 'USD',
          alertCondition: 'ABOVE',
          alertThreshold: 8,
        },
      },
      {
        id: 'w-sol-kpi',
        type: 'QUANT_KPI_FEED',
        title: 'Microstructure & Vol Telemetry',
        colSpan: 1,
        config: {
          feedSources: ['VPIN_TOXICITY', 'OPTIONS_IV', 'BASIS_CARRY'],
        },
      },
    ],
  },
];

// ============================================================================
// SAFE ARITHMETIC FORMULA PARSER (NO eval / Function)
// ============================================================================

type MathToken =
  | { type: 'NUM'; value: number }
  | { type: 'IDENT'; value: string }
  | { type: 'OP'; value: '+' | '-' | '*' | '/' }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' };

export function evaluateSpreadFormula(
  rawFormula: string,
  priceMap: Record<string, number>
): { ok: boolean; value?: number; error?: string; resolvedTokens: string[] } {
  const trimmed = (rawFormula || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Formula is empty', resolvedTokens: [] };
  }

  // 1. Tokenize
  const tokens: MathToken[] = [];
  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < trimmed.length && /[0-9.]/.test(trimmed[i])) {
        if (trimmed[i] === '.') dotCount++;
        numStr += trimmed[i++];
      }
      if (dotCount > 1 || numStr === '.') {
        return { ok: false, error: `Invalid number "${numStr}"`, resolvedTokens: [] };
      }
      const parsed = parseFloat(numStr);
      if (!isFinite(parsed)) {
        return { ok: false, error: `Invalid number "${numStr}"`, resolvedTokens: [] };
      }
      tokens.push({ type: 'NUM', value: parsed });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < trimmed.length && /[A-Za-z0-9_]/.test(trimmed[i])) {
        ident += trimmed[i++];
      }
      tokens.push({ type: 'IDENT', value: ident.toUpperCase() });
      continue;
    }
    return { ok: false, error: `Unsupported character "${ch}"`, resolvedTokens: [] };
  }

  if (tokens.length === 0) {
    return { ok: false, error: 'Formula has no tokens', resolvedTokens: [] };
  }

  // 2. Recursive-descent parser
  let pos = 0;
  const resolvedTokens = new Set<string>();

  const resolveSymbolPrice = (sym: string): number | null => {
    const upper = sym.toUpperCase();
    if (priceMap[upper] && priceMap[upper] > 0) {
      resolvedTokens.add(upper);
      return priceMap[upper];
    }
    const withUsdt = upper.endsWith('USDT') ? upper : `${upper}USDT`;
    if (priceMap[withUsdt] && priceMap[withUsdt] > 0) {
      resolvedTokens.add(withUsdt);
      return priceMap[withUsdt];
    }
    const fallback = getBasePriceForSymbol(withUsdt);
    if (fallback > 0 && ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'NEARUSDT', 'SUIUSDT', 'PEPEUSDT', 'SHIBUSDT'].includes(withUsdt)) {
      resolvedTokens.add(withUsdt);
      return fallback;
    }
    return null;
  };

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek()?.type === 'OP' && (peek() as { type: 'OP'; value: string }).value.match(/[+-]/)) {
      const op = (consume() as { type: 'OP'; value: '+' | '-' }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek()?.type === 'OP' && (peek() as { type: 'OP'; value: string }).value.match(/[*/]/)) {
      const op = (consume() as { type: 'OP'; value: '*' | '/' }).value;
      const right = parseFactor();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of formula');
    if (tok.type === 'OP' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseFactor();
      return tok.value === '-' ? -val : val;
    }
    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseExpression();
      const closing = peek();
      if (!closing || closing.type !== 'RPAREN') {
        throw new Error('Missing closing parenthesis ")"');
      }
      consume();
      return inner;
    }
    if (tok.type === 'NUM') {
      consume();
      return tok.value;
    }
    if (tok.type === 'IDENT') {
      consume();
      const price = resolveSymbolPrice(tok.value);
      if (price === null) {
        throw new Error(`Unknown pair "${tok.value}"`);
      }
      return price;
    }
    throw new Error('Unexpected syntax token');
  };

  try {
    const result = parseExpression();
    if (pos < tokens.length) {
      return { ok: false, error: 'Unexpected trailing tokens in formula', resolvedTokens: Array.from(resolvedTokens) };
    }
    if (!isFinite(result)) {
      return { ok: false, error: 'Non-finite calculation result', resolvedTokens: Array.from(resolvedTokens) };
    }
    return { ok: true, value: result, resolvedTokens: Array.from(resolvedTokens) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Formula syntax error',
      resolvedTokens: Array.from(resolvedTokens),
    };
  }
}

// ============================================================================
// SERVICE IMPLEMENTATION
// ============================================================================

type Listener = () => void;

function sanitizeMnemonic(raw: string, fallback: string = 'CUSTOM'): string {
  const cleaned = (raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 14);
  return cleaned || fallback;
}

class CustomFeatureService {
  private features: CustomFeatureDefinition[] = [];
  private activeFeatureId: string = '';
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const raw = localStorage.getItem(FEATURES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.features = parsed.map((f) => this.sanitizeFeature(f));
        }
      }
    } catch {
      // ignore corrupted storage
    }

    if (this.features.length === 0) {
      this.features = STARTER_CUSTOM_FEATURES.map((f) => JSON.parse(JSON.stringify(f)));
      this.persist();
    }

    try {
      const savedActive = localStorage.getItem(ACTIVE_FEATURE_STORAGE_KEY);
      if (savedActive && this.features.some((f) => f.id === savedActive)) {
        this.activeFeatureId = savedActive;
      } else {
        this.activeFeatureId = this.features[0]?.id || '';
      }
    } catch {
      this.activeFeatureId = this.features[0]?.id || '';
    }
  }

  private sanitizeWidget(raw: any): CustomFeatureWidget {
    const type: CustomWidgetType = VALID_WIDGET_TYPES.includes(raw?.type) ? raw.type : 'LIVE_CHART';
    const defaults = createDefaultWidgets(type, raw?.config?.symbol || 'BTCUSDT');
    const cfg = raw?.config && typeof raw.config === 'object' ? raw.config : {};

    const cleanConfig: CustomFeatureWidgetConfig = {
      ...defaults.config,
      symbol: typeof cfg.symbol === 'string' && cfg.symbol.trim() ? cfg.symbol.trim().toUpperCase() : defaults.config.symbol,
      interval: ['1m', '5m', '15m', '1h', '4h', '1d'].includes(cfg.interval) ? cfg.interval : defaults.config.interval,
      formula: typeof cfg.formula === 'string' ? cfg.formula : defaults.config.formula,
      unitLabel: typeof cfg.unitLabel === 'string' ? cfg.unitLabel.slice(0, 16) : defaults.config.unitLabel,
      alertCondition: ['NONE', 'ABOVE', 'BELOW'].includes(cfg.alertCondition) ? cfg.alertCondition : defaults.config.alertCondition,
      alertThreshold: typeof cfg.alertThreshold === 'number' && isFinite(cfg.alertThreshold) ? cfg.alertThreshold : defaults.config.alertThreshold,
      symbols: Array.isArray(cfg.symbols)
        ? cfg.symbols.filter((s: unknown) => typeof s === 'string' && s.trim()).map((s: string) => s.trim().toUpperCase()).slice(0, 14)
        : defaults.config.symbols,
      feedSources: Array.isArray(cfg.feedSources)
        ? cfg.feedSources.filter((s: unknown): s is QuantKpiFeedSource => VALID_FEED_SOURCES.includes(s as QuantKpiFeedSource))
        : defaults.config.feedSources,
      defaultSide: cfg.defaultSide === 'Sell' ? 'Sell' : 'Buy',
      defaultOrderType: cfg.defaultOrderType === 'Market' ? 'Market' : 'Limit',
      defaultAmount: typeof cfg.defaultAmount === 'string' ? cfg.defaultAmount : defaults.config.defaultAmount,
      notes: typeof cfg.notes === 'string' ? cfg.notes : defaults.config.notes,
      checklist: Array.isArray(cfg.checklist)
        ? cfg.checklist
            .filter((item: any) => item && typeof item.text === 'string')
            .map((item: any, idx: number) => ({
              id: typeof item.id === 'string' ? item.id : `chk-${idx}`,
              text: item.text.slice(0, 180),
              done: Boolean(item.done),
            }))
        : defaults.config.checklist,
    };

    return {
      id: typeof raw?.id === 'string' && raw.id.trim() ? raw.id : defaults.id,
      type,
      title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 80) : defaults.title,
      colSpan: raw?.colSpan === 2 ? 2 : 1,
      config: cleanConfig,
    };
  }

  private sanitizeFeature(raw: any): CustomFeatureDefinition {
    const nowIso = new Date().toISOString();
    const cols: CustomFeatureColumns = raw?.columns === 1 || raw?.columns === 3 ? raw.columns : 2;
    const widgets: CustomFeatureWidget[] = Array.isArray(raw?.widgets)
      ? raw.widgets.map((w: any) => this.sanitizeWidget(w))
      : [createDefaultWidgets('LIVE_CHART', 'BTCUSDT')];

    return {
      id: typeof raw?.id === 'string' && raw.id.trim() ? raw.id : `cf-${Date.now().toString(36)}`,
      name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 64) : 'Custom Workspace',
      subtitle: typeof raw?.subtitle === 'string' ? raw.subtitle.trim().slice(0, 140) : 'User-defined multi-widget workflow',
      cmd: sanitizeMnemonic(raw?.cmd || 'CUSTOM', 'CUSTOM'),
      columns: cols,
      pinnedToRail: raw?.pinnedToRail !== false,
      widgets,
      createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : nowIso,
      updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : nowIso,
    };
  }

  private persist() {
    try {
      localStorage.setItem(FEATURES_STORAGE_KEY, JSON.stringify(this.features));
      if (this.activeFeatureId) {
        localStorage.setItem(ACTIVE_FEATURE_STORAGE_KEY, this.activeFeatureId);
      }
    } catch {
      // ignore storage quota errors
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getFeatures(): CustomFeatureDefinition[] {
    return this.features;
  }

  public getFeatureById(id: string): CustomFeatureDefinition | undefined {
    return this.features.find((f) => f.id === id);
  }

  public getActiveFeatureId(): string {
    return this.activeFeatureId;
  }

  public getActiveFeature(): CustomFeatureDefinition {
    return (
      this.features.find((f) => f.id === this.activeFeatureId) ||
      this.features[0] ||
      STARTER_CUSTOM_FEATURES[0]
    );
  }

  public setActiveFeatureId(id: string) {
    if (!this.features.some((f) => f.id === id)) return;
    this.activeFeatureId = id;
    this.persist();
    this.notify();
  }

  public resolveCommand(cmdUpper: string): CustomFeatureDefinition | undefined {
    const target = cmdUpper.trim().toUpperCase();
    return this.features.find((f) => f.cmd.toUpperCase() === target);
  }

  public createFeature(input?: {
    name?: string;
    subtitle?: string;
    cmd?: string;
    columns?: CustomFeatureColumns;
    anchorSymbol?: string;
    initialWidgets?: CustomWidgetType[];
  }): CustomFeatureDefinition {
    const anchor = (input?.anchorSymbol || 'BTCUSDT').toUpperCase();
    const num = this.features.length + 1;
    const nowIso = new Date().toISOString();
    const widgetTypes: CustomWidgetType[] = input?.initialWidgets?.length
      ? input.initialWidgets
      : ['LIVE_CHART', 'SPREAD_FORMULA', 'QUANT_KPI_FEED', 'EXECUTION_TICKET'];

    const newFeature: CustomFeatureDefinition = {
      id: `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: input?.name?.trim() || `Custom Desk ${num}`,
      subtitle: input?.subtitle?.trim() || `Tailored execution & telemetry workflow anchored to ${anchor.replace('USDT', '')}`,
      cmd: sanitizeMnemonic(input?.cmd || `DESK${num}`, `DESK${num}`),
      columns: input?.columns || 2,
      pinnedToRail: true,
      widgets: widgetTypes.map((wt) => createDefaultWidgets(wt, anchor)),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.features = [newFeature, ...this.features];
    this.activeFeatureId = newFeature.id;
    this.persist();
    soundService.playClick();
    this.notify();
    return newFeature;
  }

  public updateFeature(
    id: string,
    patch: Partial<Pick<CustomFeatureDefinition, 'name' | 'subtitle' | 'cmd' | 'columns' | 'pinnedToRail'>>
  ): CustomFeatureDefinition | null {
    let updated: CustomFeatureDefinition | null = null;
    this.features = this.features.map((f) => {
      if (f.id !== id) return f;
      updated = {
        ...f,
        name: patch.name !== undefined ? patch.name.slice(0, 64) : f.name,
        subtitle: patch.subtitle !== undefined ? patch.subtitle.slice(0, 140) : f.subtitle,
        cmd: patch.cmd !== undefined ? sanitizeMnemonic(patch.cmd, f.cmd) : f.cmd,
        columns: patch.columns ?? f.columns,
        pinnedToRail: patch.pinnedToRail ?? f.pinnedToRail,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    });

    if (updated) {
      this.persist();
      this.notify();
    }
    return updated;
  }

  public duplicateFeature(id: string): CustomFeatureDefinition | null {
    const source = this.getFeatureById(id);
    if (!source) return null;
    const nowIso = new Date().toISOString();
    const copy: CustomFeatureDefinition = {
      ...JSON.parse(JSON.stringify(source)),
      id: `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${source.name} (Copy)`.slice(0, 64),
      cmd: sanitizeMnemonic(`${source.cmd}2`, 'COPY'),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    copy.widgets = copy.widgets.map((w, idx) => ({
      ...w,
      id: `w-${Date.now().toString(36)}-${idx}`,
    }));

    this.features = [copy, ...this.features];
    this.activeFeatureId = copy.id;
    this.persist();
    soundService.playClick();
    this.notify();
    return copy;
  }

  public deleteFeature(id: string): void {
    const remaining = this.features.filter((f) => f.id !== id);
    if (remaining.length === 0) {
      this.features = STARTER_CUSTOM_FEATURES.map((f) => JSON.parse(JSON.stringify(f)));
    } else {
      this.features = remaining;
    }

    if (this.activeFeatureId === id || !this.features.some((f) => f.id === this.activeFeatureId)) {
      this.activeFeatureId = this.features[0]?.id || '';
    }
    this.persist();
    soundService.playClick();
    this.notify();
  }

  public togglePinFeature(id: string): void {
    this.features = this.features.map((f) =>
      f.id === id ? { ...f, pinnedToRail: !f.pinnedToRail, updatedAt: new Date().toISOString() } : f
    );
    this.persist();
    soundService.playClick();
    this.notify();
  }

  public addWidget(featureId: string, type: CustomWidgetType, anchorSymbol: string = 'BTCUSDT'): CustomFeatureWidget | null {
    const widget = createDefaultWidgets(type, anchorSymbol);
    let found = false;
    this.features = this.features.map((f) => {
      if (f.id !== featureId) return f;
      found = true;
      return {
        ...f,
        widgets: [...f.widgets, widget],
        updatedAt: new Date().toISOString(),
      };
    });
    if (!found) return null;
    this.persist();
    soundService.playClick();
    this.notify();
    return widget;
  }

  public updateWidget(
    featureId: string,
    widgetId: string,
    patch: Partial<Pick<CustomFeatureWidget, 'title' | 'colSpan'>> & {
      config?: Partial<CustomFeatureWidgetConfig>;
    }
  ): void {
    this.features = this.features.map((f) => {
      if (f.id !== featureId) return f;
      return {
        ...f,
        widgets: f.widgets.map((w) => {
          if (w.id !== widgetId) return w;
          return {
            ...w,
            title: patch.title !== undefined ? patch.title.slice(0, 80) : w.title,
            colSpan: patch.colSpan ?? w.colSpan,
            config: patch.config ? { ...w.config, ...patch.config } : w.config,
          };
        }),
        updatedAt: new Date().toISOString(),
      };
    });
    this.persist();
    this.notify();
  }

  public removeWidget(featureId: string, widgetId: string): void {
    this.features = this.features.map((f) => {
      if (f.id !== featureId) return f;
      return {
        ...f,
        widgets: f.widgets.filter((w) => w.id !== widgetId),
        updatedAt: new Date().toISOString(),
      };
    });
    this.persist();
    soundService.playClick();
    this.notify();
  }

  public moveWidget(featureId: string, widgetId: string, direction: 'UP' | 'DOWN'): void {
    this.features = this.features.map((f) => {
      if (f.id !== featureId) return f;
      const idx = f.widgets.findIndex((w) => w.id === widgetId);
      if (idx === -1) return f;
      const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= f.widgets.length) return f;
      const next = [...f.widgets];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return {
        ...f,
        widgets: next,
        updatedAt: new Date().toISOString(),
      };
    });
    this.persist();
    soundService.playClick();
    this.notify();
  }

  public exportFeatureJson(id: string): string {
    const feature = this.getFeatureById(id) || this.getActiveFeature();
    return JSON.stringify(feature, null, 2);
  }

  public importFeatureJson(rawJson: string): {
    success: boolean;
    feature?: CustomFeatureDefinition;
    error?: string;
  } {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { success: false, error: 'JSON must represent a CustomFeatureDefinition object.' };
      }
      const sanitized = this.sanitizeFeature(parsed);
      // Always mint a fresh local ID on import unless identical
      sanitized.id = `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      sanitized.updatedAt = new Date().toISOString();
      this.features = [sanitized, ...this.features];
      this.activeFeatureId = sanitized.id;
      this.persist();
      soundService.playClick();
      this.notify();
      return { success: true, feature: sanitized };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Invalid JSON payload.',
      };
    }
  }
}

export const customFeatureService = new CustomFeatureService();
