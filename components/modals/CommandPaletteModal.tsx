import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CustomFeatureDefinition, ViewState } from '@/types';
import {
  INSTITUTIONAL_DESKS,
  InstitutionalDeskId,
  institutionalWorkspaceService,
} from '@/services/system/institutionalWorkspaceService';
import { customFeatureService } from '@/services/system/customFeatureService';
import { fetch24hrTicker, formatSymbolPrice } from '@/services/market/binanceService';
import { soundService } from '@/services/system/soundService';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSymbol: (symbol: string) => void;
  onSelectFuturesSymbol?: (symbol: string) => void;
  onSwitchView: (view: ViewState, deskHint?: InstitutionalDeskId) => void;
  onOpenRiskModal?: () => void;
  onOpenHotkeysModal?: () => void;
  onOpenThemeModal?: () => void;
  onOpenLayoutModal?: () => void;
  onOpenPopOutModal?: () => void;
}

interface LiveAssetQuote {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
}

const ASSET_DISPLAY_NAMES: Record<string, string> = {
  BTCUSDT: 'Bitcoin',
  ETHUSDT: 'Ethereum',
  SOLUSDT: 'Solana',
  BNBUSDT: 'BNB',
  XRPUSDT: 'Ripple',
  AVAXUSDT: 'Avalanche',
  SUIUSDT: 'Sui',
  DOGEUSDT: 'Dogecoin',
  LINKUSDT: 'Chainlink',
  ADAUSDT: 'Cardano',
  ARBUSDT: 'Arbitrum',
  OPUSDT: 'Optimism',
};

const CORE_PAIR_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'AVAXUSDT', 'SUIUSDT', 'XRPUSDT', 'LINKUSDT'];

type PaletteEntry =
  | { key: string; kind: 'TOOL'; view: ViewState; deskId: InstitutionalDeskId; label: string; cmd: string; sublabel: string }
  | { key: string; kind: 'CUSTOM'; feature: CustomFeatureDefinition }
  | { key: string; kind: 'ACTION'; label: string; sublabel: string; shortcut?: string; run: () => void }
  | { key: string; kind: 'ASSET'; asset: LiveAssetQuote };

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onSelectSymbol,
  onSelectFuturesSymbol,
  onSwitchView,
  onOpenRiskModal,
  onOpenHotkeysModal,
  onOpenThemeModal,
  onOpenLayoutModal,
  onOpenPopOutModal,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [pinnedViews, setPinnedViews] = useState<ViewState[]>(() =>
    institutionalWorkspaceService.getPinnedViews()
  );
  const [recentViews, setRecentViews] = useState<ViewState[]>(() =>
    institutionalWorkspaceService.getRecentViews()
  );
  const [liveAssets, setLiveAssets] = useState<LiveAssetQuote[]>([]);
  const [customFeatures, setCustomFeatures] = useState<CustomFeatureDefinition[]>(() =>
    customFeatureService.getFeatures()
  );
  const itemRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    const unsub = institutionalWorkspaceService.subscribe(() => {
      setPinnedViews([...institutionalWorkspaceService.getPinnedViews()]);
      setRecentViews([...institutionalWorkspaceService.getRecentViews()]);
    });
    const unsubCustom = customFeatureService.subscribe(() => {
      setCustomFeatures([...customFeatureService.getFeatures()]);
    });
    return () => {
      unsub();
      unsubCustom();
    };
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery('');
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    setPinnedViews([...institutionalWorkspaceService.getPinnedViews()]);
    setRecentViews([...institutionalWorkspaceService.getRecentViews()]);

    let active = true;
    const loadQuotes = async () => {
      try {
        const tickers = await fetch24hrTicker();
        if (!active || !Array.isArray(tickers) || tickers.length === 0) return;

        const mapped: LiveAssetQuote[] = tickers
          .filter((t: any) => t?.symbol?.endsWith('USDT') && parseFloat(t.lastPrice) > 0)
          .sort((a: any, b: any) => {
            const aCore = CORE_PAIR_SYMBOLS.includes(a.symbol) ? 1 : 0;
            const bCore = CORE_PAIR_SYMBOLS.includes(b.symbol) ? 1 : 0;
            if (aCore !== bCore) return bCore - aCore;
            return parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0');
          })
          .slice(0, 24)
          .map((t: any) => ({
            symbol: t.symbol,
            name: ASSET_DISPLAY_NAMES[t.symbol] || t.symbol.replace('USDT', ''),
            price: parseFloat(t.lastPrice),
            changePct: parseFloat(t.priceChangePercent) || 0,
          }));

        if (mapped.length > 0) setLiveAssets(mapped);
      } catch {
        // Fallback smoothly to workspace telemetry if request is temporarily unavailable
        const tel = institutionalWorkspaceService.getTelemetry();
        if (active && tel.price > 0) {
          setLiveAssets([
            {
              symbol: tel.symbol,
              name: ASSET_DISPLAY_NAMES[tel.symbol] || tel.symbol.replace('USDT', ''),
              price: tel.price,
              changePct: tel.priceChangePercent,
            },
          ]);
        }
      }
    };

    loadQuotes();
    return () => {
      active = false;
    };
  }, [isOpen]);

  const allDeskTools = useMemo(
    () =>
      INSTITUTIONAL_DESKS.flatMap((desk) =>
        desk.tools.map((tool) => ({
          ...tool,
          deskName: desk.name,
          deskId: desk.id,
        }))
      ),
    []
  );

  const quickActions = useMemo(() => {
    const actions: { key: string; label: string; sublabel: string; shortcut?: string; run: () => void }[] = [
      {
        key: 'act-create-custom',
        label: 'Create Custom Feature Workspace',
        sublabel: 'Compose live charts, spread formulas, baskets & smart execution tickets',
        shortcut: 'CUSTOM',
        run: () => {
          const created = customFeatureService.createFeature({
            anchorSymbol: institutionalWorkspaceService.getActiveSymbol(),
          });
          customFeatureService.setActiveFeatureId(created.id);
          onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
        },
      },
      {
        key: 'act-wallet',
        label: 'Open Wallet & Treasury',
        sublabel: 'Balances, collateral vaults, deposits & transfers',
        shortcut: 'WALLET',
        run: () => onSwitchView(ViewState.WALLET, 'CORE_MARKETS'),
      },
      {
        key: 'act-profile',
        label: 'Open Profile & API Keys',
        sublabel: 'Security controls, API permissions & session audit',
        shortcut: 'PROFILE',
        run: () => onSwitchView(ViewState.PROFILE, 'CORE_MARKETS'),
      },
    ];
    if (onOpenThemeModal) {
      actions.push({
        key: 'act-theme',
        label: 'Switch Theme Palette',
        sublabel: 'Obsidian, OLED Black, Midnight Navy, Bloomberg Amber',
        run: onOpenThemeModal,
      });
    }
    if (onOpenLayoutModal) {
      actions.push({
        key: 'act-layouts',
        label: 'Manage Workspace Layouts',
        sublabel: 'Save or load multi-panel trading desk presets',
        run: onOpenLayoutModal,
      });
    }
    if (onOpenPopOutModal) {
      actions.push({
        key: 'act-popout',
        label: 'Multi-Monitor Pop-Out Manager',
        sublabel: 'Launch dedicated Chart, DOM, Heatmap or Footprint panes',
        run: onOpenPopOutModal,
      });
    }
    if (onOpenRiskModal) {
      actions.push({
        key: 'act-risk',
        label: 'Pre-Trade Risk Guard',
        sublabel: 'Configure max notional caps, collars & fat-finger limits',
        run: onOpenRiskModal,
      });
    }
    if (onOpenHotkeysModal) {
      actions.push({
        key: 'act-hotkeys',
        label: 'Keyboard Shortcuts & Syntax HUD',
        sublabel: 'Execution keys, <GO> commands & chart hotkeys',
        shortcut: '?',
        run: onOpenHotkeysModal,
      });
    }
    return actions;
  }, [onSwitchView, onOpenThemeModal, onOpenLayoutModal, onOpenPopOutModal, onOpenRiskModal, onOpenHotkeysModal]);

  const q = query.trim().toLowerCase().replace('<go>', '').trim();

  const pinnedAndRecentTools = useMemo(() => {
    if (q) return [];
    const seen = new Set<ViewState>();
    const combined: { view: ViewState; deskId: InstitutionalDeskId; label: string; cmd: string; sublabel: string; isPinned: boolean }[] = [];

    for (const v of pinnedViews) {
      const meta = institutionalWorkspaceService.getToolMeta(v);
      if (meta && !seen.has(v)) {
        seen.add(v);
        combined.push({
          view: v,
          deskId: meta.desk.id,
          label: meta.tool.label,
          cmd: meta.tool.cmd,
          sublabel: `Pinned · ${meta.desk.shortLabel}`,
          isPinned: true,
        });
      }
    }
    for (const v of recentViews) {
      const meta = institutionalWorkspaceService.getToolMeta(v);
      if (meta && !seen.has(v)) {
        seen.add(v);
        combined.push({
          view: v,
          deskId: meta.desk.id,
          label: meta.tool.label,
          cmd: meta.tool.cmd,
          sublabel: `Recent · ${meta.desk.shortLabel}`,
          isPinned: false,
        });
      }
    }
    return combined.slice(0, 6);
  }, [q, pinnedViews, recentViews]);

  const filteredTools = useMemo(() => {
    if (!q) return allDeskTools.slice(0, 8);
    return allDeskTools.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.cmd.toLowerCase().includes(q) ||
        t.deskName.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [q, allDeskTools]);

  const filteredActions = useMemo(() => {
    if (!q) return quickActions;
    return quickActions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.sublabel.toLowerCase().includes(q) ||
        (a.shortcut && a.shortcut.toLowerCase().includes(q))
    );
  }, [q, quickActions]);

  const filteredAssets = useMemo(() => {
    if (!q) return liveAssets.slice(0, 6);
    return liveAssets
      .filter((a) => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [q, liveAssets]);

  const filteredCustomFeatures = useMemo(() => {
    if (!q) return customFeatures.slice(0, 4);
    return customFeatures.filter(
      (cf) =>
        cf.name.toLowerCase().includes(q) ||
        cf.cmd.toLowerCase().includes(q) ||
        cf.subtitle.toLowerCase().includes(q)
    );
  }, [q, customFeatures]);

  // Unified navigable entry list for ArrowUp / ArrowDown / Enter keyboard control
  const flatEntries = useMemo<PaletteEntry[]>(() => {
    const entries: PaletteEntry[] = [];

    for (const item of pinnedAndRecentTools) {
      entries.push({
        key: `pr-${item.view}`,
        kind: 'TOOL',
        view: item.view,
        deskId: item.deskId,
        label: item.label,
        cmd: item.cmd,
        sublabel: item.sublabel,
      });
    }

    for (const cf of filteredCustomFeatures) {
      entries.push({
        key: `cf-${cf.id}`,
        kind: 'CUSTOM',
        feature: cf,
      });
    }

    for (const tool of filteredTools) {
      entries.push({
        key: `tool-${tool.id}`,
        kind: 'TOOL',
        view: tool.id,
        deskId: tool.deskId,
        label: tool.label,
        cmd: tool.cmd,
        sublabel: tool.deskName,
      });
    }

    for (const act of filteredActions) {
      entries.push({
        key: act.key,
        kind: 'ACTION',
        label: act.label,
        sublabel: act.sublabel,
        shortcut: act.shortcut,
        run: act.run,
      });
    }

    for (const asset of filteredAssets) {
      entries.push({
        key: `asset-${asset.symbol}`,
        kind: 'ASSET',
        asset,
      });
    }

    return entries;
  }, [pinnedAndRecentTools, filteredCustomFeatures, filteredTools, filteredActions, filteredAssets]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const activateEntry = (entry: PaletteEntry) => {
    soundService.playClick();
    if (entry.kind === 'TOOL') {
      onSwitchView(entry.view, entry.deskId);
      onClose();
    } else if (entry.kind === 'CUSTOM') {
      customFeatureService.setActiveFeatureId(entry.feature.id);
      onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
      onClose();
    } else if (entry.kind === 'ACTION') {
      onClose();
      entry.run();
    } else if (entry.kind === 'ASSET') {
      onSelectSymbol(entry.asset.symbol);
      onClose();
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatEntries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatEntries.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatEntries.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatEntries.length) % flatEntries.length);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleEnterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = query.trim();

    if (raw && (raw.includes('<') || raw.includes(' '))) {
      const result = institutionalWorkspaceService.executeBloombergCommand(raw);
      if (result.success) {
        if (result.targetView) {
          onSwitchView(result.targetView);
        } else if (['help', '?', 'hotkeys', 'hud'].includes(q) && onOpenHotkeysModal) {
          onOpenHotkeysModal();
        }
        onClose();
        return;
      }
    }

    const highlighted = flatEntries[activeIndex];
    if (highlighted) {
      activateEntry(highlighted);
      return;
    }

    if (raw) {
      const result = institutionalWorkspaceService.executeBloombergCommand(raw);
      if (result.success && result.targetView) {
        onSwitchView(result.targetView);
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  let runningIndex = 0;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-12 sm:pt-20 bg-black/75 backdrop-blur-sm p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-surface-card w-full max-w-2xl rounded-xl border border-line shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <form onSubmit={handleEnterSubmit} className="px-4 py-3 border-b border-line-subtle flex items-center gap-3 bg-surface-elevated">
          <i className="fa-solid fa-magnifying-glass text-ink-muted text-sm" aria-hidden="true"></i>
          <input
            autoFocus
            type="text"
            placeholder="Search modules, actions, live pairs, or run <GO> (e.g. BTC EMSX, OMON, WALLET)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            className="flex-1 bg-transparent text-ink-primary placeholder-ink-muted font-sans text-sm outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-ink-muted hover:text-ink-primary text-xs px-1.5 py-1"
              aria-label="Clear query"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          )}
          <span className="text-[11px] font-mono text-ink-muted shrink-0">ESC</span>
        </form>

        <div className="max-h-[480px] overflow-y-auto p-3 custom-scrollbar space-y-4">
          {/* Section 1: Pinned & Recent (when query empty) */}
          {pinnedAndRecentTools.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-medium text-ink-muted">
                Pinned & Recent
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {pinnedAndRecentTools.map((item) => {
                  const idx = runningIndex++;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <div
                      key={`pr-row-${item.view}`}
                      className={`flex items-center rounded-lg border transition-colors ${
                        isHighlighted
                          ? 'bg-surface-subtle border-accent/60'
                          : 'bg-surface-elevated border-line-subtle hover:bg-surface-subtle hover:border-line'
                      }`}
                    >
                      <button
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() =>
                          activateEntry({
                            key: `pr-${item.view}`,
                            kind: 'TOOL',
                            view: item.view,
                            deskId: item.deskId,
                            label: item.label,
                            cmd: item.cmd,
                            sublabel: item.sublabel,
                          })
                        }
                        className="flex-1 min-w-0 flex items-center justify-between px-3 min-h-[44px] text-left"
                      >
                        <div className="min-w-0 pr-2">
                          <div className={`text-xs font-semibold truncate ${isHighlighted ? 'text-accent' : 'text-ink-primary'}`}>
                            {item.label}
                          </div>
                          <div className="text-[11px] text-ink-muted truncate">{item.sublabel}</div>
                        </div>
                        <span className="text-[11px] font-mono text-ink-muted shrink-0">{item.cmd}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 1.5: User Custom Features */}
          {filteredCustomFeatures.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-medium text-ink-muted">
                Custom Features
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {filteredCustomFeatures.map((cf) => {
                  const idx = runningIndex++;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={`cf-row-${cf.id}`}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        activateEntry({
                          key: `cf-${cf.id}`,
                          kind: 'CUSTOM',
                          feature: cf,
                        })
                      }
                      className={`flex items-center justify-between px-3 min-h-[44px] rounded-lg border transition-colors text-left ${
                        isHighlighted
                          ? 'bg-surface-subtle border-accent/60'
                          : 'bg-surface-elevated border-line-subtle hover:bg-surface-subtle hover:border-line'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className={`text-xs font-semibold truncate ${isHighlighted ? 'text-accent' : 'text-ink-primary'}`}>
                          {cf.name}
                        </div>
                        <div className="text-[11px] text-ink-muted truncate">
                          Custom · {cf.widgets.length} widgets
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-ink-muted shrink-0">{cf.cmd}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 2: Workspace Modules */}
          <div>
            <div className="flex items-center justify-between px-2 pb-1.5 text-xs font-medium text-ink-muted">
              <span>{q ? `Workspace Modules (${filteredTools.length})` : 'Workspace Modules'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredTools.map((tool) => {
                const idx = runningIndex++;
                const isHighlighted = idx === activeIndex;
                const isPinned = pinnedViews.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    className={`flex items-center rounded-lg border transition-colors ${
                      isHighlighted
                        ? 'bg-surface-subtle border-accent/60'
                        : 'bg-surface-elevated border-line-subtle hover:bg-surface-subtle hover:border-line'
                    }`}
                  >
                    <button
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        activateEntry({
                          key: `tool-${tool.id}`,
                          kind: 'TOOL',
                          view: tool.id,
                          deskId: tool.deskId,
                          label: tool.label,
                          cmd: tool.cmd,
                          sublabel: tool.deskName,
                        })
                      }
                      className="flex-1 min-w-0 flex items-center justify-between pl-3 pr-1.5 min-h-[46px] text-left"
                    >
                      <div className="min-w-0 pr-2">
                        <div className={`text-xs font-semibold truncate ${isHighlighted ? 'text-accent' : 'text-ink-primary'}`}>
                          {tool.label}
                        </div>
                        <div className="text-[11px] text-ink-muted truncate">{tool.deskName}</div>
                      </div>
                      <span className="text-[11px] font-mono text-ink-muted shrink-0">{tool.cmd}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        institutionalWorkspaceService.togglePin(tool.id);
                      }}
                      aria-label={isPinned ? `Unpin ${tool.label}` : `Pin ${tool.label}`}
                      title={isPinned ? 'Unpin module' : 'Pin module to Desk Rail'}
                      className={`w-8 h-8 mr-1 rounded flex items-center justify-center shrink-0 transition-colors ${
                        isPinned ? 'text-accent' : 'text-ink-muted/60 hover:text-accent'
                      }`}
                    >
                      <i className={`${isPinned ? 'fa-solid' : 'fa-regular'} fa-star text-[11px]`} aria-hidden="true"></i>
                    </button>
                  </div>
                );
              })}
            </div>

            {filteredTools.length === 0 && (
              <div className="py-2.5 text-center text-xs text-ink-muted">
                No workspace modules match "{query}".
              </div>
            )}
          </div>

          {/* Section 3: Workspace Actions */}
          {filteredActions.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-xs font-medium text-ink-muted">
                Workspace Actions
              </div>
              <div className="divide-y divide-line-subtle border border-line-subtle rounded-lg bg-surface-elevated overflow-hidden">
                {filteredActions.map((act) => {
                  const idx = runningIndex++;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={act.key}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        activateEntry({
                          key: act.key,
                          kind: 'ACTION',
                          label: act.label,
                          sublabel: act.sublabel,
                          shortcut: act.shortcut,
                          run: act.run,
                        })
                      }
                      className={`w-full flex items-center justify-between px-3 min-h-[42px] text-left transition-colors ${
                        isHighlighted ? 'bg-surface-subtle' : 'hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className={`text-xs font-medium truncate ${isHighlighted ? 'text-accent' : 'text-ink-primary'}`}>
                          {act.label}
                        </div>
                        <div className="text-[11px] text-ink-muted truncate">{act.sublabel}</div>
                      </div>
                      {act.shortcut && (
                        <span className="text-[11px] font-mono text-ink-muted shrink-0">{act.shortcut}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 4: Live Market Pairs */}
          <div>
            <div className="px-2 pb-1.5 text-xs font-medium text-ink-muted">
              {q ? `Live Market Pairs (${filteredAssets.length})` : 'Live Market Pairs'}
            </div>
            {filteredAssets.length > 0 ? (
              <div className="divide-y divide-line-subtle border border-line-subtle rounded-lg bg-surface-elevated overflow-hidden">
                {filteredAssets.map((asset) => {
                  const idx = runningIndex++;
                  const isHighlighted = idx === activeIndex;
                  const isPos = asset.changePct >= 0;
                  return (
                    <div
                      key={asset.symbol}
                      className={`flex items-center justify-between pr-2 transition-colors ${
                        isHighlighted ? 'bg-surface-subtle' : 'hover:bg-surface-subtle'
                      }`}
                    >
                      <button
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() =>
                          activateEntry({
                            key: `asset-${asset.symbol}`,
                            kind: 'ASSET',
                            asset,
                          })
                        }
                        className="flex-1 flex items-center justify-between px-3 min-h-[44px] text-left"
                      >
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className={`font-semibold text-xs ${isHighlighted ? 'text-accent' : 'text-ink-primary'}`}>
                            {asset.symbol.replace('USDT', '')} / USDT
                          </span>
                          <span className="text-xs text-ink-muted truncate">{asset.name}</span>
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                          <span className="text-ink-primary font-medium">
                            ${formatSymbolPrice(asset.price)}
                          </span>
                          <span className={isPos ? 'text-emerald-400' : 'text-rose-400'}>
                            {isPos ? '+' : ''}{asset.changePct.toFixed(2)}%
                          </span>
                        </div>
                      </button>

                      {onSelectFuturesSymbol && (
                        <button
                          type="button"
                          onClick={() => {
                            soundService.playClick();
                            onSelectFuturesSymbol(asset.symbol);
                            onClose();
                          }}
                          className="px-2 py-1 rounded text-[11px] font-medium text-ink-muted hover:text-accent hover:bg-surface-card border border-transparent hover:border-line transition-colors shrink-0"
                          title={`Open ${asset.symbol} Perpetual Futures`}
                        >
                          Perp
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-2.5 text-center text-xs text-ink-muted">
                {liveAssets.length === 0 ? 'Loading live market pairs...' : `No matching pairs for "${query}".`}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 bg-surface-elevated border-t border-line-subtle flex flex-wrap justify-between items-center gap-2 text-[11px] text-ink-muted font-mono">
          <span>{allDeskTools.length} Modules Indexed · ↑↓ Navigate · Enter Open</span>
          <span>⌘K Toggle · ★ Pin</span>
        </div>
      </div>
    </div>
  );
};
