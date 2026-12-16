import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundService } from '@/services/system/soundService';
import { institutionalWorkspaceService } from '@/services/system/institutionalWorkspaceService';
import { ViewState, WorkspacePreset } from '@/types';

interface TradingHeaderStatsBarProps {
  symbol: string;
  currentPrice: number;
  openPrice?: number;
  high24h?: number;
  low24h?: number;
  volume24h?: number;
  quoteVolume24h?: number;
  marketType?: 'SPOT' | 'FUTURES';
  onSwitchMarketMode?: (mode: 'SPOT' | 'FUTURES') => void;
  onNavigateToView?: (view: ViewState, symbol?: string) => void;
  markPrice?: number;
  indexPrice?: number;
  fundingRate?: number;
  fundingCountdown?: string;
  basisBps?: number;
  openInterest?: string;
  currentPreset?: WorkspacePreset;
  onSelectPreset?: (preset: WorkspacePreset) => void;
  isZenMode?: boolean;
  onToggleZenMode?: () => void;
  onOpenRiskModal?: () => void;
  onOpenCalculator?: () => void;
  onBack?: () => void;
  onSymbolChange?: (symbol: string) => void;
  marketList?: any[];
  onOpenSettings?: () => void;
}

const SYMBOL_WORKFLOW_JUMPS: { view: ViewState; label: string; cmd: string }[] = [
  { view: ViewState.MULTI_CHART, label: 'Multi-Chart Matrix', cmd: 'MULTI' },
  { view: ViewState.OPTIONS, label: 'Options Chain', cmd: 'OMON' },
  { view: ViewState.VOL_SURFACE, label: '3D Vol Surface', cmd: 'VOL' },
  { view: ViewState.DERIVATIVES_INTEL, label: 'Funding & OI Intel', cmd: 'DERIV' },
  { view: ViewState.WHALE_RADAR, label: 'On-Chain Whale Flow', cmd: 'WHALE' },
  { view: ViewState.ALADDIN_LIQUIDITY, label: 'Aladdin Liquidity Risk', cmd: 'ALADDIN' },
  { view: ViewState.SOR_ALGO, label: 'Smart Order Routing', cmd: 'SOR' },
];

const PRESETS: { id: WorkspacePreset; label: string; title: string }[] = [
  { id: 'CLASSIC', label: 'Classic', title: 'Balanced chart, book, and order ticket' },
  { id: 'SCALPER', label: 'DOM', title: 'Depth of Market ladder & scalper focus' },
  { id: 'ANALYST', label: 'Chart', title: 'Expanded charting & indicator workspace' },
  { id: 'ORDER_FLOW', label: 'Flow', title: 'Microstructure book & order flow split' },
];

export const TradingHeaderStatsBar: React.FC<TradingHeaderStatsBarProps> = ({
  symbol,
  currentPrice,
  openPrice,
  high24h,
  low24h,
  volume24h,
  quoteVolume24h,
  marketType = 'SPOT',
  onSwitchMarketMode,
  onNavigateToView,
  markPrice,
  indexPrice,
  fundingRate,
  fundingCountdown,
  basisBps,
  openInterest,
  currentPreset,
  onSelectPreset,
  isZenMode,
  onToggleZenMode,
  onOpenRiskModal,
  onOpenCalculator,
  onBack,
  onSymbolChange,
  marketList = [],
  onOpenSettings,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isWorkflowOpen, setIsWorkflowOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const workflowRef = useRef<HTMLDivElement>(null);
  const baseAsset = symbol.replace('USDT', '').replace('PERP', '');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (workflowRef.current && !workflowRef.current.contains(e.target as Node)) {
        setIsWorkflowOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const priceChange = useMemo(() => {
    if (!openPrice || openPrice === 0 || currentPrice === 0) return { change: 0, percent: 0 };
    const change = currentPrice - openPrice;
    const percent = (change / openPrice) * 100;
    return { change, percent };
  }, [currentPrice, openPrice]);

  const isPositive = priceChange.percent >= 0;

  const rangePercent = useMemo(() => {
    if (!high24h || !low24h || high24h <= low24h) return 50;
    const pct = ((currentPrice - low24h) / (high24h - low24h)) * 100;
    return Math.max(2, Math.min(98, pct));
  }, [currentPrice, high24h, low24h]);

  const filteredMarketList = useMemo(() => {
    if (!marketList || marketList.length === 0) return [];
    if (!searchQuery.trim()) return marketList.slice(0, 30);
    const q = searchQuery.toUpperCase().trim();
    return marketList.filter((m) => m && m.symbol && m.symbol.includes(q)).slice(0, 30);
  }, [marketList, searchQuery]);

  return (
    <div className="w-full min-h-[48px] bg-surface-elevated border-b border-line-subtle px-3 py-1.5 flex items-center justify-between gap-3 select-none shrink-0 text-xs z-30 relative">
      {/* 1. Left: Pair Switcher, Spot/Perp Segmented Mode, Live Tabular Quote */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        {onBack && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onBack();
            }}
            className="text-ink-muted hover:text-ink-primary transition flex items-center gap-1.5 text-xs font-medium px-2 min-h-[34px] rounded-md hover:bg-surface-card shrink-0 whitespace-nowrap"
            title="Return to Markets Watchlist"
          >
            <i className="fa-solid fa-arrow-left text-[11px]" aria-hidden="true"></i>
            <span className="hidden sm:inline">Markets</span>
          </button>
        )}

        {/* Pair Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsSearchOpen((prev) => !prev);
            }}
            className="flex items-center gap-2 hover:bg-surface-card px-2 min-h-[36px] rounded-md transition whitespace-nowrap"
            title="Switch trading pair"
          >
            <span className="font-display font-bold text-ink-primary text-sm tracking-tight">
              {baseAsset}/USDT
            </span>
            <span className="text-[11px] font-mono text-ink-muted">
              {marketType === 'FUTURES' ? 'Perp' : 'Spot'}
            </span>
            <i className="fa-solid fa-chevron-down text-[10px] text-ink-muted" aria-hidden="true"></i>
          </button>

          {isSearchOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsSearchOpen(false)} />
              <div className="absolute top-full left-0 mt-1.5 w-80 bg-surface-card border border-line rounded-lg shadow-2xl z-50 flex flex-col max-h-[400px] animate-fadeIn overflow-hidden">
                <div className="p-2.5 border-b border-line-subtle bg-surface-elevated">
                  <div className="relative">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted text-xs" aria-hidden="true"></i>
                    <input
                      autoFocus
                      type="text"
                      placeholder="Filter pair (BTC, ETH, SOL)..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded-md pl-8 pr-3 py-1.5 text-xs text-ink-primary placeholder-ink-muted focus:border-accent outline-none font-sans"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                  <div className="grid grid-cols-3 px-3 py-2 text-[11px] text-ink-muted font-medium bg-surface-elevated border-b border-line-subtle">
                    <span>Pair</span>
                    <span className="text-right">Price</span>
                    <span className="text-right">24h Chg</span>
                  </div>
                  {filteredMarketList.length > 0 ? (
                    filteredMarketList.map((t: any) => {
                      const isPos = parseFloat(t.priceChangePercent) >= 0;
                      return (
                        <button
                          key={t.symbol}
                          type="button"
                          onClick={() => {
                            if (onSymbolChange) onSymbolChange(t.symbol);
                            setIsSearchOpen(false);
                            setSearchQuery('');
                          }}
                          className="w-full grid grid-cols-3 px-3 min-h-[40px] hover:bg-surface-subtle border-b border-line-subtle/60 items-center text-left transition-colors"
                        >
                          <span className="font-semibold text-xs text-ink-primary">{t.symbol.replace('USDT', '')}</span>
                          <span className="text-right text-xs font-mono tabular-nums text-ink-primary">
                            ${parseFloat(t.lastPrice || '0').toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                          <span className={`text-right text-xs font-mono tabular-nums font-medium ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isPos ? '+' : ''}{parseFloat(t.priceChangePercent || '0').toFixed(2)}%
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-ink-muted text-xs">No matching pairs</div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* In-Place Spot / Perp Switch */}
        {onSwitchMarketMode && (
          <div className="hidden sm:flex items-center p-0.5 rounded-md bg-surface-primary border border-line-subtle shrink-0">
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onSwitchMarketMode('SPOT');
              }}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                marketType === 'SPOT'
                  ? 'bg-surface-card text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Spot
            </button>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onSwitchMarketMode('FUTURES');
              }}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                marketType === 'FUTURES'
                  ? 'bg-surface-card text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Perp
            </button>
          </div>
        )}

        {/* Contextual Symbol-Synced Related Desks Menu */}
        {onNavigateToView && (
          <div className="relative hidden md:block shrink-0" ref={workflowRef}>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                setIsWorkflowOpen((v) => !v);
              }}
              aria-expanded={isWorkflowOpen}
              className="px-2 min-h-[30px] rounded-md border border-line-subtle bg-surface-primary hover:border-line text-[11px] font-medium text-ink-secondary hover:text-ink-primary flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title={`Open related analytical desks for ${baseAsset}`}
            >
              <span>Desks</span>
              <i className="fa-solid fa-chevron-down text-[9px] text-ink-muted" aria-hidden="true"></i>
            </button>

            {isWorkflowOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 bg-surface-card border border-line rounded-xl shadow-2xl p-1.5 z-50 animate-fadeIn">
                <div className="px-2.5 py-1.5 text-[11px] text-ink-muted border-b border-line-subtle mb-1 flex items-center justify-between">
                  <span>{baseAsset} Workflows</span>
                  <span className="font-mono text-[10px]">SYNCED</span>
                </div>
                {SYMBOL_WORKFLOW_JUMPS.map((jump) => (
                  <button
                    key={jump.view}
                    type="button"
                    onClick={() => {
                      soundService.playClick();
                      setIsWorkflowOpen(false);
                      institutionalWorkspaceService.setActiveSymbol(symbol, false);
                      onNavigateToView(jump.view, symbol);
                    }}
                    className="w-full flex items-center justify-between px-2.5 min-h-[34px] rounded-lg text-xs text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors text-left"
                  >
                    <span className="truncate pr-2">{jump.label}</span>
                    <span className="font-mono text-[11px] text-ink-muted shrink-0">{jump.cmd}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Quote & Signed Delta */}
        <div className="flex items-baseline gap-2 border-l border-line-subtle pl-3 shrink-0 font-mono tabular-nums">
          <span className={`text-sm sm:text-base font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className={`text-xs font-medium flex items-center gap-0.5 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            <span aria-hidden="true">{isPositive ? '▲' : '▼'}</span>
            {isPositive ? '+' : ''}{priceChange.percent.toFixed(2)}%
          </span>
        </div>
      </div>

      {/* 2. Middle: High/Low Range + 24h Volume + Futures Funding/Mark */}
      <div className="hidden xl:flex items-center gap-5 border-l border-line-subtle pl-4 text-xs min-w-0">
        <div className="flex flex-col gap-1 w-32 shrink-0">
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-ink-muted">
            <span>{low24h ? `$${low24h.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '---'}</span>
            <span>{high24h ? `$${high24h.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '---'}</span>
          </div>
          <div className="w-full h-1 rounded-full bg-surface-subtle overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-200"
              style={{ width: `${rangePercent}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col shrink-0">
          <span className="text-[11px] text-ink-muted">24h Vol ({baseAsset})</span>
          <span className="text-ink-primary font-mono tabular-nums font-medium">
            {volume24h ? volume24h.toLocaleString(undefined, { maximumFractionDigits: 1 }) : '---'}
          </span>
        </div>

        <div className="flex flex-col shrink-0">
          <span className="text-[11px] text-ink-muted">24h Turnover</span>
          <span className="text-ink-primary font-mono tabular-nums font-medium">
            ${quoteVolume24h ? `${(quoteVolume24h / 1e6).toFixed(2)}M` : '---'}
          </span>
        </div>

        {marketType === 'FUTURES' && (
          <>
            {markPrice !== undefined && markPrice > 0 && (
              <div className="flex flex-col shrink-0">
                <span className="text-[11px] text-ink-muted">Mark Price</span>
                <span className="text-ink-primary font-mono tabular-nums font-medium">
                  ${markPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}

            {fundingRate !== undefined && (
              <div className="flex flex-col shrink-0">
                <span className="text-[11px] text-ink-muted">Funding / Next</span>
                <span className="text-accent font-mono tabular-nums font-medium">
                  {(fundingRate * 100).toFixed(4)}% <span className="text-ink-muted font-normal">· {fundingCountdown || '04:00:00'}</span>
                </span>
              </div>
            )}

            {basisBps !== undefined && (
              <div className="hidden 2xl:flex flex-col shrink-0">
                <span className="text-[11px] text-ink-muted">Basis</span>
                <span className="text-emerald-400 font-mono tabular-nums font-medium">
                  {basisBps >= 0 ? '+' : ''}{basisBps.toFixed(2)} bps
                </span>
              </div>
            )}

            {openInterest && (
              <div className="hidden 2xl:flex flex-col shrink-0">
                <span className="text-[11px] text-ink-muted">Open Interest</span>
                <span className="text-ink-primary font-mono tabular-nums font-medium">{openInterest}</span>
              </div>
            )}

            {indexPrice !== undefined && indexPrice > 0 && (
              <div className="hidden 2xl:flex flex-col shrink-0">
                <span className="text-[11px] text-ink-muted">Index</span>
                <span className="text-ink-secondary font-mono tabular-nums">
                  ${indexPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Right: Merged Workspace Presets, Zen Toggle & Trading Utilities */}
      <div className="flex items-center gap-2 shrink-0">
        {currentPreset && onSelectPreset && (
          <div className="hidden md:flex items-center p-0.5 rounded-md bg-surface-primary border border-line-subtle">
            {PRESETS.map((p) => {
              const isActive = currentPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    onSelectPreset(p.id);
                  }}
                  title={p.title}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-surface-card text-accent font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}

        {onToggleZenMode && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onToggleZenMode();
            }}
            className={`px-2.5 min-h-[34px] rounded-md border text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              isZenMode
                ? 'bg-accent text-black border-accent font-semibold'
                : 'bg-surface-card border-line text-ink-secondary hover:text-ink-primary'
            }`}
            title={isZenMode ? 'Exit Zen Chart Focus (Z)' : 'Zen Chart Focus Mode (Z)'}
          >
            <i className={`fa-solid ${isZenMode ? 'fa-minimize' : 'fa-maximize'} text-[11px]`} aria-hidden="true"></i>
            <span className="hidden 2xl:inline">Focus</span>
          </button>
        )}

        {onOpenCalculator && marketType === 'FUTURES' && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenCalculator();
            }}
            className="flex items-center gap-1.5 px-2.5 min-h-[34px] bg-surface-card border border-line hover:border-ink-muted/50 rounded-md text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
            title="Futures PnL & Liquidation Calculator"
          >
            <i className="fa-solid fa-calculator text-[11px] text-accent" aria-hidden="true"></i>
            <span className="hidden sm:inline">Calc</span>
          </button>
        )}

        {onOpenRiskModal && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenRiskModal();
            }}
            className="flex items-center gap-1.5 px-2.5 min-h-[34px] bg-surface-card border border-line hover:border-ink-muted/50 rounded-md text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
            title="Pre-Trade Risk Policy & Collars"
          >
            <i className="fa-solid fa-shield-halved text-[11px] text-accent" aria-hidden="true"></i>
            <span className="hidden sm:inline">Risk Guard</span>
          </button>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-2.5 min-h-[34px] bg-surface-card border border-line hover:border-ink-muted/50 rounded-md text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors whitespace-nowrap"
            title="Exchange API Settings"
          >
            <i className="fa-solid fa-sliders text-[11px]" aria-hidden="true"></i>
            <span className="hidden md:inline">API</span>
          </button>
        )}
      </div>
    </div>
  );
};
