import React, { useState, useEffect, useRef } from 'react';
import {
  institutionalWorkspaceService,
  INSTITUTIONAL_DESKS,
  InstitutionalDeskId,
  WorkspaceTelemetry,
} from '@/services/system/institutionalWorkspaceService';
import { fetch24hrTicker, formatSymbolPrice } from '@/services/market/binanceService';
import { soundService } from '@/services/system/soundService';
import { ViewState } from '@/types';

interface InstitutionalTerminalBarProps {
  currentView: ViewState;
  selectedSymbol: string;
  isRailCollapsed: boolean;
  onToggleRail: () => void;
  onToggleMobileRail: () => void;
  onSwitchView: (view: ViewState, deskHint?: InstitutionalDeskId) => void;
  onSelectSymbol: (symbol: string) => void;
  onOpenOneTerminal: (tab?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
  onOpenCommandPalette?: () => void;
  onOpenHotkeys: () => void;
  onOpenRiskModal: () => void;
  onOpenThemeModal: () => void;
  onOpenLayoutModal: () => void;
  onOpenProfileModal: () => void;
  onLogout: () => void;
  userEmail?: string;
}

const DEFAULT_TOP_TICKERS = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', price: 60600.00, change: 0.0 },
  { symbol: 'ETHUSDT', name: 'Ethereum', price: 2672.50, change: 0.0 },
  { symbol: 'SOLUSDT', name: 'Solana', price: 152.80, change: 0.0 },
  { symbol: 'BNBUSDT', name: 'BNB', price: 585.20, change: 0.0 },
  { symbol: 'AVAXUSDT', name: 'Avalanche', price: 28.40, change: 0.0 },
  { symbol: 'SUIUSDT', name: 'Sui', price: 3.42, change: 0.0 },
];

const PRIMARY_NAV_ITEMS: { id: ViewState; label: string }[] = [
  { id: ViewState.WATCH, label: 'Markets' },
  { id: ViewState.SPOT, label: 'Spot' },
  { id: ViewState.FUTURES, label: 'Futures' },
  { id: ViewState.OPTIONS, label: 'Options' },
  { id: ViewState.ONE_TERMINAL, label: 'Cockpit' },
];

export const InstitutionalTerminalBar: React.FC<InstitutionalTerminalBarProps> = ({
  currentView,
  selectedSymbol,
  isRailCollapsed,
  onToggleRail,
  onToggleMobileRail,
  onSwitchView,
  onSelectSymbol,
  onOpenOneTerminal,
  onOpenCommandPalette,
  onOpenHotkeys,
  onOpenRiskModal,
  onOpenThemeModal,
  onOpenLayoutModal,
  onOpenProfileModal,
  onLogout,
  userEmail = 'trader@nexus.terminal',
}) => {
  const [activeDeskId, setActiveDeskId] = useState<InstitutionalDeskId>(() =>
    institutionalWorkspaceService.getActiveDesk()
  );
  const [telemetry, setTelemetry] = useState<WorkspaceTelemetry>(() =>
    institutionalWorkspaceService.getTelemetry()
  );
  const [pinnedViews, setPinnedViews] = useState<ViewState[]>(() =>
    institutionalWorkspaceService.getPinnedViews()
  );
  const [isAudioMuted, setIsAudioMuted] = useState(soundService.getIsMuted());
  const [isBreadcrumbOpen, setIsBreadcrumbOpen] = useState(false);
  const [isSymbolDropdownOpen, setIsSymbolDropdownOpen] = useState(false);
  const [isUtilitiesMenuOpen, setIsUtilitiesMenuOpen] = useState(false);
  const [liveTopTickers, setLiveTopTickers] = useState(DEFAULT_TOP_TICKERS);

  const breadcrumbRef = useRef<HTMLDivElement>(null);
  const symbolRef = useRef<HTMLDivElement>(null);
  const utilsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = institutionalWorkspaceService.subscribe(() => {
      setActiveDeskId(institutionalWorkspaceService.getActiveDesk());
      setTelemetry(institutionalWorkspaceService.getTelemetry());
      setPinnedViews([...institutionalWorkspaceService.getPinnedViews()]);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (selectedSymbol && selectedSymbol !== telemetry.symbol) {
      institutionalWorkspaceService.setActiveSymbol(selectedSymbol, false);
      setTelemetry(institutionalWorkspaceService.getTelemetry());
    }
  }, [selectedSymbol, telemetry.symbol]);

  useEffect(() => {
    let active = true;
    const syncTickers = async () => {
      try {
        const tickers = await fetch24hrTicker();
        if (!active || !Array.isArray(tickers) || tickers.length === 0) return;

        setLiveTopTickers(prev =>
          prev.map(item => {
            const match = tickers.find((t: any) => t.symbol === item.symbol);
            if (!match) return item;
            return {
              ...item,
              price: parseFloat(match.lastPrice) || item.price,
              change: parseFloat(match.priceChangePercent) || 0,
            };
          })
        );

        const activeSym = selectedSymbol || institutionalWorkspaceService.getActiveSymbol();
        const activeMatch = tickers.find((t: any) => t.symbol === activeSym);
        if (activeMatch) {
          const p = parseFloat(activeMatch.lastPrice);
          if (p > 0) {
            institutionalWorkspaceService.updateTelemetry({
              symbol: activeSym,
              price: p,
              priceChangePercent: parseFloat(activeMatch.priceChangePercent) || 0,
              high24h: parseFloat(activeMatch.highPrice) || p * 1.02,
              low24h: parseFloat(activeMatch.lowPrice) || p * 0.98,
              volume24hUsd: parseFloat(activeMatch.quoteVolume) || 0,
            });
          }
        }
      } catch {
        // retain latest quote silently
      }
    };

    syncTickers();
    const timer = setInterval(syncTickers, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedSymbol]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (breadcrumbRef.current && !breadcrumbRef.current.contains(e.target as Node)) {
        setIsBreadcrumbOpen(false);
      }
      if (symbolRef.current && !symbolRef.current.contains(e.target as Node)) {
        setIsSymbolDropdownOpen(false);
      }
      if (utilsRef.current && !utilsRef.current.contains(e.target as Node)) {
        setIsUtilitiesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const effectiveView: ViewState = (() => {
    if (currentView !== ViewState.ONE_TERMINAL) return currentView;
    const tab = institutionalWorkspaceService.getCockpitTab();
    if (tab === 'EMSX') return ViewState.BLOOMBERG_EMSX;
    if (tab === 'PORT') return ViewState.BLOOMBERG_PORT;
    if (tab === 'ALLQ') return ViewState.BLOOMBERG_ALLQ;
    if (tab === 'MARS') return ViewState.BLOOMBERG_MARS;
    if (tab === 'IB') return ViewState.BLOOMBERG_IB;
    return ViewState.ONE_TERMINAL;
  })();

  const toolMeta = institutionalWorkspaceService.getToolMeta(effectiveView);
  const currentDesk =
    toolMeta?.desk ||
    INSTITUTIONAL_DESKS.find((d) => d.id === activeDeskId) ||
    INSTITUTIONAL_DESKS[0];
  const currentTool = toolMeta?.tool || currentDesk.tools[0];
  const isPos = telemetry.priceChangePercent >= 0;

  const pinnedExternalTools = pinnedViews
    .map((v) => institutionalWorkspaceService.getToolMeta(v))
    .filter((m): m is NonNullable<typeof m> => Boolean(m && m.desk.id !== currentDesk.id))
    .slice(0, 5);

  return (
    <header className="h-12 md:h-[52px] px-3 sm:px-5 bg-surface-elevated border-b border-line-subtle flex items-center justify-between gap-3 sm:gap-6 select-none shrink-0 z-40">
      {/* Zone 1: Brand Wordmark, Rail Control & Interactive Desk Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleMobileRail();
          }}
          className="md:hidden min-w-[44px] min-h-[44px] w-11 h-11 -ml-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-card flex items-center justify-center transition-[color,background-color] duration-150"
          aria-label="Open workspace navigation"
        >
          <i className="fa-solid fa-bars text-sm"></i>
        </button>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleRail();
          }}
          className="hidden md:flex w-9 h-9 -ml-1 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-card items-center justify-center transition-colors"
          title={isRailCollapsed ? 'Expand workspace rail ([)' : 'Collapse workspace rail ([)'}
          aria-label={isRailCollapsed ? 'Expand workspace rail' : 'Collapse workspace rail'}
        >
          <i className="fa-solid fa-bars-staggered text-xs"></i>
        </button>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onSwitchView(ViewState.WATCH, 'CORE_MARKETS');
          }}
          className="font-display text-base font-bold tracking-tight text-ink-primary hover:text-accent transition-colors whitespace-nowrap shrink-0"
        >
          Nexus
        </button>

        {/* Interactive Hub · Module Breadcrumb on md+ */}
        <div className="relative hidden md:block pl-2.5 border-l border-line-subtle min-w-0" ref={breadcrumbRef}>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsBreadcrumbOpen((v) => !v);
            }}
            aria-expanded={isBreadcrumbOpen}
            title={`Switch module within ${currentDesk.name}`}
            className="h-8 px-2 rounded-md hover:bg-surface-card border border-transparent hover:border-line flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap max-w-[230px] lg:max-w-[280px]"
          >
            <span className="hidden lg:inline text-ink-muted font-medium truncate max-w-[96px]">
              {currentDesk.shortLabel}
            </span>
            <span className="hidden lg:inline text-ink-muted/60" aria-hidden="true">·</span>
            <span className="text-ink-primary font-medium truncate">
              {currentTool ? currentTool.label : 'Workspace'}
            </span>
            <i className="fa-solid fa-chevron-down text-[9px] text-ink-muted shrink-0" aria-hidden="true"></i>
          </button>

          {isBreadcrumbOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-72 bg-surface-card border border-line rounded-xl shadow-2xl p-1.5 z-50 animate-fadeIn max-h-[70vh] overflow-y-auto custom-scrollbar">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-ink-muted border-b border-line-subtle mb-1 flex items-center justify-between">
                <span className="truncate">{currentDesk.name}</span>
                <span className="font-mono text-[10px]">{currentDesk.tools.length}</span>
              </div>
              <div className="space-y-0.5">
                {currentDesk.tools.map((tool) => {
                  const isToolActive = tool.id === effectiveView;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setIsBreadcrumbOpen(false);
                        onSwitchView(tool.id, currentDesk.id);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 min-h-[36px] rounded-lg text-xs transition-colors text-left ${
                        isToolActive
                          ? 'bg-accent-soft text-accent font-semibold'
                          : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                      }`}
                    >
                      <span className="truncate pr-2">{tool.label}</span>
                      <span className="font-mono text-[11px] text-ink-muted shrink-0">{tool.cmd}</span>
                    </button>
                  );
                })}
              </div>

              {pinnedExternalTools.length > 0 && (
                <>
                  <div className="px-2.5 pt-2.5 pb-1 mt-1.5 border-t border-line-subtle text-[11px] font-medium text-ink-muted">
                    Pinned Across Desks
                  </div>
                  <div className="space-y-0.5">
                    {pinnedExternalTools.map(({ desk, tool }) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          soundService.playClick();
                          setIsBreadcrumbOpen(false);
                          onSwitchView(tool.id, desk.id);
                        }}
                        className="w-full flex items-center justify-between px-2.5 min-h-[34px] rounded-lg text-xs text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors text-left"
                      >
                        <span className="truncate pr-2 flex items-center gap-1.5">
                          <i className="fa-solid fa-star text-[10px] text-accent shrink-0" aria-hidden="true"></i>
                          <span className="truncate">{tool.label}</span>
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted shrink-0">{tool.cmd}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Primary Typographic Navigation Links (4–5 concise items) */}
      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5 lg:gap-6 h-full">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const isActive =
            item.id === ViewState.ONE_TERMINAL
              ? currentView === ViewState.ONE_TERMINAL ||
                currentView === ViewState.BLOOMBERG_EMSX ||
                currentView === ViewState.BLOOMBERG_PORT ||
                currentView === ViewState.BLOOMBERG_ALLQ ||
                currentView === ViewState.BLOOMBERG_MARS ||
                currentView === ViewState.BLOOMBERG_IB
              : item.id === ViewState.OPTIONS
              ? currentView === ViewState.OPTIONS ||
                currentView === ViewState.VOL_SURFACE ||
                currentView === ViewState.DERIVATIVES_INTEL
              : currentView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                if (item.id === ViewState.ONE_TERMINAL) {
                  onOpenOneTerminal('DESK');
                } else {
                  onSwitchView(item.id, 'CORE_MARKETS');
                }
              }}
              className={`h-full px-1 inline-flex items-center text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-accent text-ink-primary font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink-primary'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Active Pair Readout, Command Trigger, Workspace Menu & Primary Action */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global Pair Selector */}
        <div className="relative hidden sm:block" ref={symbolRef}>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsSymbolDropdownOpen((v) => !v);
            }}
            className="h-9 px-2.5 rounded-lg hover:bg-surface-card border border-transparent hover:border-line flex items-center gap-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0"
            title="Switch active global market pair"
          >
            <span className="font-semibold text-ink-primary">{telemetry.symbol}</span>
            <span className="text-ink-secondary">
              ${formatSymbolPrice(telemetry.price)}
            </span>
            <span className={isPos ? 'text-emerald-400' : 'text-rose-400'}>
              {isPos ? '+' : ''}{telemetry.priceChangePercent.toFixed(2)}%
            </span>
            <i className="fa-solid fa-chevron-down text-[9px] text-ink-muted" aria-hidden="true"></i>
          </button>

          {isSymbolDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-64 bg-surface-card border border-line rounded-xl shadow-2xl p-1.5 z-50 animate-fadeIn">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-ink-muted border-b border-line-subtle mb-1">
                Active Market Pair
              </div>
              {liveTopTickers.map((t) => (
                <button
                  key={t.symbol}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setIsSymbolDropdownOpen(false);
                    onSelectSymbol(t.symbol);
                    institutionalWorkspaceService.setActiveSymbol(t.symbol);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 min-h-[44px] sm:min-h-[36px] rounded-lg text-xs font-mono transition-[color,background-color] duration-150 ${
                    telemetry.symbol === t.symbol
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                  }`}
                >
                  <span>{t.symbol}</span>
                  <span className="flex items-center gap-2.5">
                    <span>${formatSymbolPrice(t.price)}</span>
                    <span className={t.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {t.change >= 0 ? '+' : ''}{t.change.toFixed(2)}%
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Command Palette Trigger */}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenCommandPalette();
            }}
            className="min-h-[44px] sm:min-h-0 h-9 px-3 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-xs text-ink-secondary hover:text-ink-primary flex items-center gap-2 transition-[color,border-color,background-color] duration-150 whitespace-nowrap shrink-0"
            title="Open Command Palette & <GO> Runner (⌘K)"
          >
            <i className="fa-solid fa-magnifying-glass text-[11px] text-ink-muted" aria-hidden="true"></i>
            <span className="hidden lg:inline">Search</span>
            <span className="text-[11px] font-mono text-ink-muted">⌘K</span>
          </button>
        )}

        {/* Consolidated Workspace Settings Dropdown */}
        <div className="relative" ref={utilsRef}>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsUtilitiesMenuOpen((v) => !v);
            }}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 w-10 sm:w-9 h-10 sm:h-9 rounded-lg border border-line bg-surface-card hover:border-ink-muted text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-[color,border-color,background-color] duration-150 shrink-0"
            title="Workspace preferences & account"
            aria-label="Workspace preferences and account"
            aria-expanded={isUtilitiesMenuOpen}
          >
            <i className="fa-solid fa-sliders text-xs"></i>
          </button>

          {isUtilitiesMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-60 bg-surface-card border border-line rounded-xl shadow-2xl p-1.5 z-50 animate-fadeIn text-xs">
              <div className="px-2.5 py-2 border-b border-line-subtle mb-1">
                <div className="font-medium text-ink-primary truncate">{userEmail}</div>
                <div className="text-[11px] text-ink-muted">Workspace Controls</div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onOpenRiskModal();
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className="fa-solid fa-shield-halved text-ink-muted w-3.5 text-center"></i>
                  <span>Pre-Trade Risk Guard</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onOpenThemeModal();
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className="fa-solid fa-palette text-ink-muted w-3.5 text-center"></i>
                  <span>Theme Palette</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onOpenLayoutModal();
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className="fa-solid fa-table-columns text-ink-muted w-3.5 text-center"></i>
                  <span>Saved Layouts</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const muted = soundService.toggleMute();
                  setIsAudioMuted(muted);
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className={`fa-solid ${!isAudioMuted ? 'fa-volume-high' : 'fa-volume-xmark'} text-ink-muted w-3.5 text-center`}></i>
                  <span>Acoustic Chimes</span>
                </span>
                <span className="text-[11px] font-mono text-ink-muted">{isAudioMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onOpenHotkeys();
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className="fa-regular fa-keyboard text-ink-muted w-3.5 text-center"></i>
                  <span>Keyboard Shortcuts</span>
                </span>
                <span className="text-[11px] font-mono text-ink-muted">?</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onOpenProfileModal();
                }}
                className="w-full flex items-center justify-between px-2.5 min-h-[38px] rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <i className="fa-regular fa-user text-ink-muted w-3.5 text-center"></i>
                  <span>Trader Profile</span>
                </span>
              </button>

              <div className="my-1 border-t border-line-subtle" />

              <button
                type="button"
                onClick={() => {
                  setIsUtilitiesMenuOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 min-h-[38px] rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <i className="fa-solid fa-right-from-bracket w-3.5 text-center"></i>
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

        {/* Single Primary CTA */}
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            if (currentView === ViewState.SPOT) {
              onOpenOneTerminal('DESK');
            } else {
              onSwitchView(ViewState.SPOT, 'CORE_MARKETS');
            }
          }}
          className="h-9 px-3.5 sm:px-4 rounded-lg bg-accent hover:opacity-90 text-black text-xs font-semibold transition-[opacity,transform] duration-150 whitespace-nowrap shrink-0"
        >
          {currentView === ViewState.SPOT ? 'One Terminal' : 'Trade Spot'}
        </button>
      </div>
    </header>
  );
};
