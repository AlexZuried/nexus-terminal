import React, { useEffect, useState, useMemo } from 'react';
import { fetch24hrTicker, fetchFuturesTicker } from '@/services/market/binanceService';
import { TickerData, MarketSector, ColorTheme, ViewState } from '@/types';
import { MarketSparkline } from '@/components/chart/MarketSparkline';
import { MarketPriceTickerBar } from '@/components/orderflow/MarketPriceTickerBar';
import { ThemeMatrixModal } from '@/components/modals/ThemeMatrixModal';
import { PopOutManagerModal } from '@/components/modals/PopOutManagerModal';
import { soundService } from '@/services/system/soundService';
import { themeService } from '@/services/system/themeService';

interface WatchListProps {
  onSelectSymbol: (symbol: string) => void;
  onSelectFuturesSymbol?: (symbol: string) => void;
  onNavigateToView?: (view: ViewState, symbol?: string) => void;
}

type ListViewType = 'SPOT' | 'FUTURES' | 'GAINERS' | 'LOSERS' | 'HOT';
type SortKey = 'symbol' | 'lastPrice' | 'priceChangePercent' | 'volume' | 'quoteVolume';
type DisplayMode = 'TABLE' | 'GRID';

const SECTOR_TAGS: Record<string, MarketSector[]> = {
  BTCUSDT: ['LAYER_1'],
  ETHUSDT: ['LAYER_1'],
  SOLUSDT: ['LAYER_1'],
  BNBUSDT: ['LAYER_1'],
  AVAXUSDT: ['LAYER_1'],
  ADAUSDT: ['LAYER_1'],
  DOTUSDT: ['LAYER_1'],
  NEARUSDT: ['LAYER_1', 'AI'],
  SUIUSDT: ['LAYER_1'],
  APTUSDT: ['LAYER_1'],
  UNIUSDT: ['DEFI'],
  AAVEUSDT: ['DEFI'],
  LINKUSDT: ['DEFI', 'RWA'],
  MKRUSDT: ['DEFI'],
  CRVUSDT: ['DEFI'],
  SNXUSDT: ['DEFI'],
  INJUSDT: ['DEFI'],
  RENDERUSDT: ['AI'],
  FETUSDT: ['AI'],
  GRTUSDT: ['AI'],
  TAOUSDT: ['AI'],
  ARBUSDT: ['LAYER_2'],
  OPUSDT: ['LAYER_2'],
  MATICUSDT: ['LAYER_2'],
  STRKUSDT: ['LAYER_2'],
  DOGEUSDT: ['MEME'],
  SHIBUSDT: ['MEME'],
  PEPEUSDT: ['MEME'],
  WIFUSDT: ['MEME'],
  FLOKIUSDT: ['MEME'],
  BONKUSDT: ['MEME'],
  ONDOUSDT: ['RWA'],
  FILUSDT: ['RWA'],
  ARUSDT: ['RWA', 'AI'],
};

const FAVORITES_STORAGE_KEY = 'nexus_watchlist_favorites';

export const WatchList: React.FC<WatchListProps> = ({
  onSelectSymbol,
  onSelectFuturesSymbol,
  onNavigateToView,
}) => {
  const [spotData, setSpotData] = useState<TickerData[]>([]);
  const [futuresData, setFuturesData] = useState<TickerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [listView, setListView] = useState<ListViewType>('SPOT');
  const [selectedSector, setSelectedSector] = useState<MarketSector>('ALL');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('TABLE');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = displayMode === 'TABLE' ? 16 : 12;

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? new Set(JSON.parse(saved)) : new Set(['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT']);
    } catch {
      return new Set(['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT']);
    }
  });

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isPopOutModalOpen, setIsPopOutModalOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ColorTheme>(() => themeService.getTheme());

  useEffect(() => {
    const unsub = themeService.subscribe((t) => setCurrentTheme(t));
    return unsub;
  }, []);

  const toggleFavorite = (symbol: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundService.playClick();
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(symbol)) next.delete(symbol);
      else next.add(symbol);
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch (err) {
        console.error('Failed to save favorites', err);
      }
      return next;
    });
  };

  useEffect(() => {
    let isMounted = true;
    const loadAllData = async () => {
      try {
        const [spot, futures] = await Promise.all([fetch24hrTicker(), fetchFuturesTicker()]);
        if (isMounted) {
          setSpotData(Array.isArray(spot) ? spot : []);
          setFuturesData(Array.isArray(futures) ? futures : []);
          setLoading(false);
        }
      } catch (e) {
        console.error('Error loading market data', e);
        if (isMounted) setLoading(false);
      }
    };

    loadAllData();
    const intervalId = setInterval(loadAllData, 4000);
    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [listView, selectedSector, searchTerm, sortConfig, displayMode]);

  const handleSort = (key: SortKey) => {
    soundService.playClick();
    let direction: 'asc' | 'desc' = 'desc';
    if (sortConfig && sortConfig.key === key) {
      direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    } else if (key === 'symbol') {
      direction = 'asc';
    }
    setSortConfig({ key, direction });
  };

  const formatPrice = (priceVal: string | number): string => {
    const p = typeof priceVal === 'string' ? parseFloat(priceVal) : priceVal;
    if (isNaN(p) || p <= 0) return '0.00';
    if (p >= 1000) return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p >= 1) return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return p.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 6 });
  };

  const { topGainer, topVolume, btcData, ethData, solData } = useMemo(() => {
    if (!spotData || spotData.length === 0) {
      return { topGainer: null, topVolume: null, btcData: null, ethData: null, solData: null };
    }

    const STABLECOINS = new Set(['USDCUSDT', 'FDUSDUSDT', 'TUSDUSDT', 'USDPUSDT', 'EURUSDT', 'BUSDUSDT', 'BCCUSDT']);
    const liquidCandidates = spotData.filter(
      (t) => parseFloat(t.quoteVolume || '0') >= 2500000 && !STABLECOINS.has(t.symbol)
    );
    const sortedByGain = [...(liquidCandidates.length > 0 ? liquidCandidates : spotData)].sort(
      (a, b) => parseFloat(b.priceChangePercent) - parseFloat(a.priceChangePercent)
    );

    const nonBtcEthVol = spotData
      .filter((t) => !STABLECOINS.has(t.symbol) && t.symbol !== 'BTCUSDT' && t.symbol !== 'ETHUSDT')
      .sort((a, b) => parseFloat(b.quoteVolume || '0') - parseFloat(a.quoteVolume || '0'));

    return {
      topGainer: sortedByGain[0] || spotData[0] || null,
      topVolume: nonBtcEthVol[0] || spotData.find((t) => t.symbol === 'SOLUSDT') || spotData[0] || null,
      btcData: spotData.find((t) => t && t.symbol === 'BTCUSDT') || null,
      ethData: spotData.find((t) => t && t.symbol === 'ETHUSDT') || null,
      solData: spotData.find((t) => t && t.symbol === 'SOLUSDT') || null,
    };
  }, [spotData]);

  const currentList = useMemo(() => {
    let data: TickerData[] = listView === 'FUTURES' ? [...futuresData] : [...spotData];

    if (selectedSector === 'FAVORITES') {
      data = data.filter((t) => favorites.has(t.symbol));
    } else if (selectedSector !== 'ALL') {
      data = data.filter((t) => {
        const tags = SECTOR_TAGS[t.symbol];
        return tags ? tags.includes(selectedSector) : false;
      });
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toUpperCase();
      data = data.filter((t) => t.symbol.includes(q));
    }

    if (listView === 'GAINERS') {
      data = data.filter((t) => parseFloat(t.priceChangePercent) > 0);
    } else if (listView === 'LOSERS') {
      data = data.filter((t) => parseFloat(t.priceChangePercent) < 0);
    }

    if (sortConfig) {
      data.sort((a, b) => {
        let valA: number | string = 0;
        let valB: number | string = 0;
        switch (sortConfig.key) {
          case 'symbol':
            valA = a.symbol;
            valB = b.symbol;
            break;
          case 'lastPrice':
            valA = parseFloat(a.lastPrice);
            valB = parseFloat(b.lastPrice);
            break;
          case 'priceChangePercent':
            valA = parseFloat(a.priceChangePercent);
            valB = parseFloat(b.priceChangePercent);
            break;
          case 'volume':
            valA = parseFloat(a.volume);
            valB = parseFloat(b.volume);
            break;
          case 'quoteVolume':
            valA = parseFloat(a.quoteVolume);
            valB = parseFloat(b.quoteVolume);
            break;
        }
        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      if (listView === 'GAINERS') {
        data.sort((a, b) => parseFloat(b.priceChangePercent) - parseFloat(a.priceChangePercent));
      } else if (listView === 'LOSERS') {
        data.sort((a, b) => parseFloat(a.priceChangePercent) - parseFloat(b.priceChangePercent));
      } else if (listView === 'HOT') {
        data.sort((a, b) => parseFloat(b.quoteVolume) - parseFloat(a.quoteVolume));
      }
    }

    return data;
  }, [listView, selectedSector, spotData, futuresData, searchTerm, sortConfig, favorites]);

  const totalPages = Math.max(1, Math.ceil((currentList?.length || 0) / itemsPerPage));
  const paginatedList = (currentList || []).slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleOpenInstrument = (symbol: string) => {
    soundService.playClick();
    if (listView === 'FUTURES' && onSelectFuturesSymbol) {
      onSelectFuturesSymbol(symbol);
    } else {
      onSelectSymbol(symbol);
    }
  };

  const handlePageChange = (p: number) => {
    soundService.playClick();
    if (p >= 1 && p <= totalPages) setCurrentPage(p);
  };

  const handleResetFilters = () => {
    soundService.playClick();
    setSelectedSector('ALL');
    setSearchTerm('');
    setListView('SPOT');
  };

  if (loading) {
    return (
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="h-14 border-b border-line-subtle flex items-center justify-between">
          <div className="h-7 w-48 rounded bg-surface-card skeleton-shimmer" />
          <div className="h-9 w-40 rounded-lg bg-surface-card skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-36 rounded-xl bg-surface-card border border-line p-5 space-y-3">
              <div className="h-4 w-28 rounded bg-surface-subtle skeleton-shimmer" />
              <div className="h-7 w-36 rounded bg-surface-subtle skeleton-shimmer" />
              <div className="h-2 w-full rounded bg-surface-subtle skeleton-shimmer mt-4" />
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-surface-card border border-line overflow-hidden">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-12 px-5 border-b border-line-subtle flex items-center justify-between">
              <div className="h-4 w-32 rounded bg-surface-subtle skeleton-shimmer" />
              <div className="h-4 w-24 rounded bg-surface-subtle skeleton-shimmer" />
              <div className="h-4 w-16 rounded bg-surface-subtle skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const benchmarkCards = [
    btcData && {
      key: 'btc',
      kicker: 'Market Anchor · BTC/USDT',
      title: 'Bitcoin',
      item: btcData,
      showRange: true,
    },
    ethData && {
      key: 'eth',
      kicker: 'Smart Contracts · ETH/USDT',
      title: 'Ethereum',
      item: ethData,
      showRange: true,
    },
    topGainer && {
      key: 'gainer',
      kicker: `24h Top Gainer · ${topGainer.symbol.replace('USDT', '')}/USDT`,
      title: topGainer.symbol.replace('USDT', ''),
      item: topGainer,
      showRange: false,
    },
    topVolume && {
      key: 'volume',
      kicker: `Highest Turnover · ${topVolume.symbol.replace('USDT', '')}/USDT`,
      title: topVolume.symbol.replace('USDT', ''),
      item: topVolume,
      showRange: false,
    },
  ].filter(Boolean) as {
    key: string;
    kicker: string;
    title: string;
    item: TickerData;
    showRange: boolean;
  }[];

  const marqueeTickers = [btcData, ethData, solData, topGainer, topVolume].filter(Boolean) as TickerData[];

  return (
    <div className="min-h-full w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6 font-sans select-none animate-fadeIn">
      {/* 1. Unified Macro Masthead */}
      <MarketPriceTickerBar
        tickers={spotData.length > 0 ? spotData : marqueeTickers}
        onSelectSpotSymbol={onSelectSymbol}
        onSelectFuturesSymbol={onSelectFuturesSymbol}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenPopOutModal={() => setIsPopOutModalOpen(true)}
      />

      {/* 2. 4-Column Single-Elevation Market Benchmark Strip */}
      <section aria-label="Market benchmarks" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {benchmarkCards.map(({ key, kicker, title, item, showRange }) => {
          const pct = parseFloat(item.priceChangePercent);
          const isPos = pct >= 0;
          const low = parseFloat(item.lowPrice || '0');
          const high = parseFloat(item.highPrice || '0');
          const last = parseFloat(item.lastPrice || '0');
          const rangePct = high > low ? Math.max(4, Math.min(96, ((last - low) / (high - low)) * 100)) : 50;

          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                soundService.playClick();
                onSelectSymbol(item.symbol);
              }}
              className="text-left p-5 rounded-xl bg-surface-card border border-line hover:border-ink-muted transition-colors flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div className="min-w-0">
                  <div className="text-xs text-ink-muted truncate">{kicker}</div>
                  <div className="font-display text-base font-semibold text-ink-primary group-hover:text-accent transition-colors mt-0.5">
                    {title}
                  </div>
                </div>
                <span
                  className={`text-xs font-mono font-semibold shrink-0 ${
                    isPos ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isPos ? '▲ +' : '▼ '}
                  {pct.toFixed(2)}%
                </span>
              </div>

              <div className="flex items-end justify-between gap-3 w-full">
                <span className="text-2xl font-mono font-semibold text-ink-primary tracking-tight">
                  ${formatPrice(item.lastPrice)}
                </span>
                <MarketSparkline changePercent={pct} symbol={item.symbol} width={88} height={28} />
              </div>

              {showRange ? (
                <div className="pt-2.5 border-t border-line-subtle w-full space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono text-ink-muted">
                    <span>L ${formatPrice(low)}</span>
                    <span>H ${formatPrice(high)}</span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-surface-primary overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${rangePct}%` }} />
                  </div>
                </div>
              ) : (
                <div className="pt-2.5 border-t border-line-subtle w-full flex items-center justify-between text-xs font-mono text-ink-muted">
                  <span>24h Turnover</span>
                  <span className="text-ink-secondary font-medium">
                    ${(parseFloat(item.quoteVolume) / 1e6).toFixed(1)}M
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </section>

      {/* 3. Unified Controls Row (Market Mode + Sector Filter + Search + Display Mode) */}
      <section aria-label="Market filters" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Market Type Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-surface-elevated border border-line rounded-lg overflow-x-auto custom-scrollbar">
            {(
              [
                { id: 'SPOT', label: 'Spot' },
                { id: 'FUTURES', label: 'Perpetual Futures' },
                { id: 'GAINERS', label: 'Top Gainers' },
                { id: 'LOSERS', label: 'Top Losers' },
                { id: 'HOT', label: 'Volume Leaders' },
              ] as { id: ListViewType; label: string }[]
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setListView(v.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  listView === v.id
                    ? 'bg-surface-card text-ink-primary font-semibold border border-line'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Search & View Mode */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <i
                className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted text-xs"
                aria-hidden="true"
              ></i>
              <input
                type="text"
                placeholder="Filter pairs (e.g. BTC, SOL)..."
                aria-label="Filter trading pairs"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-h-[40px] bg-surface-card border border-line rounded-lg text-xs pl-9 pr-8 text-ink-primary focus:outline-none focus:border-accent placeholder-ink-muted transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary text-xs p-1"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              )}
            </div>

            <div className="flex items-center p-1 bg-surface-elevated border border-line rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setDisplayMode('TABLE');
                }}
                className={`w-8 h-8 rounded-md text-xs transition-colors flex items-center justify-center ${
                  displayMode === 'TABLE'
                    ? 'bg-surface-card text-ink-primary border border-line'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
                title="Table view"
                aria-label="Table view"
              >
                <i className="fa-solid fa-list"></i>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setDisplayMode('GRID');
                }}
                className={`w-8 h-8 rounded-md text-xs transition-colors flex items-center justify-center ${
                  displayMode === 'GRID'
                    ? 'bg-surface-card text-ink-primary border border-line'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
                title="Card grid view"
                aria-label="Card grid view"
              >
                <i className="fa-solid fa-table-cells"></i>
              </button>
            </div>
          </div>
        </div>

        {/* Clean Sector Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
            {(
              [
                { id: 'ALL', label: 'All Sectors' },
                { id: 'FAVORITES', label: `Watchlist (${favorites.size})` },
                { id: 'LAYER_1', label: 'Layer 1' },
                { id: 'DEFI', label: 'DeFi' },
                { id: 'AI', label: 'AI & Compute' },
                { id: 'LAYER_2', label: 'Layer 2' },
                { id: 'RWA', label: 'RWA & Storage' },
                { id: 'MEME', label: 'Memes' },
              ] as { id: MarketSector; label: string }[]
            ).map((sec) => {
              const isAct = selectedSector === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setSelectedSector(sec.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isAct
                      ? 'bg-accent text-black font-semibold'
                      : 'text-ink-muted hover:text-ink-primary hover:bg-surface-card'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-mono text-ink-muted shrink-0">
            {currentList?.length || 0} pairs
          </span>
        </div>
      </section>

      {/* 4. Main Markets Data Container */}
      <section className="bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
        {displayMode === 'TABLE' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-elevated border-b border-line text-xs font-medium text-ink-muted">
                  <th className="py-3 pl-4 pr-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('symbol')}
                      className="inline-flex items-center gap-1.5 hover:text-ink-primary transition-colors"
                    >
                      <span>Pair</span>
                      {sortConfig?.key === 'symbol' && (
                        <i className={`fa-solid fa-arrow-${sortConfig.direction === 'asc' ? 'up' : 'down'} text-accent text-[10px]`}></i>
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('lastPrice')}
                      className="inline-flex items-center justify-end gap-1.5 hover:text-ink-primary transition-colors"
                    >
                      <span>Last Price</span>
                      {sortConfig?.key === 'lastPrice' && (
                        <i className={`fa-solid fa-arrow-${sortConfig.direction === 'asc' ? 'up' : 'down'} text-accent text-[10px]`}></i>
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('priceChangePercent')}
                      className="inline-flex items-center justify-end gap-1.5 hover:text-ink-primary transition-colors"
                    >
                      <span>24h Change</span>
                      {sortConfig?.key === 'priceChangePercent' && (
                        <i className={`fa-solid fa-arrow-${sortConfig.direction === 'asc' ? 'up' : 'down'} text-accent text-[10px]`}></i>
                      )}
                    </button>
                  </th>
                  <th className="hidden md:table-cell py-3 px-3 text-center font-medium">
                    24h Trend
                  </th>
                  <th className="hidden lg:table-cell py-3 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('quoteVolume')}
                      className="inline-flex items-center justify-end gap-1.5 hover:text-ink-primary transition-colors"
                    >
                      <span>24h Turnover</span>
                      {sortConfig?.key === 'quoteVolume' && (
                        <i className={`fa-solid fa-arrow-${sortConfig.direction === 'asc' ? 'up' : 'down'} text-accent text-[10px]`}></i>
                      )}
                    </button>
                  </th>
                  <th className="py-3 pl-3 pr-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {paginatedList.map((item) => {
                  const pct = parseFloat(item.priceChangePercent);
                  const isPos = pct >= 0;
                  const isFav = favorites.has(item.symbol);
                  const baseAsset = item.symbol.replace('USDT', '');

                  return (
                    <tr
                      key={item.symbol}
                      onClick={() => handleOpenInstrument(item.symbol)}
                      className="h-12 hover:bg-surface-elevated/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-2 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(item.symbol, e)}
                            className={`w-8 h-8 -ml-1 rounded-md flex items-center justify-center transition-colors ${
                              isFav ? 'text-accent' : 'text-ink-muted/40 group-hover:text-ink-muted'
                            }`}
                            aria-label={isFav ? `Remove ${item.symbol} from watchlist` : `Add ${item.symbol} to watchlist`}
                          >
                            <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star text-xs`}></i>
                          </button>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-semibold text-sm text-ink-primary group-hover:text-accent transition-colors">
                              {baseAsset}
                            </span>
                            <span className="text-xs text-ink-muted">/ USDT</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-2 px-3 text-right font-mono font-medium text-sm text-ink-primary">
                        ${formatPrice(item.lastPrice)}
                      </td>

                      <td
                        className={`py-2 px-3 text-right font-mono font-semibold text-sm ${
                          isPos ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {pct.toFixed(2)}%
                      </td>

                      <td className="hidden md:table-cell py-2 px-3 text-center">
                        <div className="inline-flex justify-center">
                          <MarketSparkline changePercent={pct} symbol={item.symbol} width={96} height={24} />
                        </div>
                      </td>

                      <td className="hidden lg:table-cell py-2 px-3 text-right font-mono text-xs text-ink-secondary">
                        ${(parseFloat(item.quoteVolume) / 1e6).toFixed(2)}M
                      </td>

                      <td className="py-2 pl-3 pr-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              soundService.playClick();
                              onSelectSymbol(item.symbol);
                            }}
                            className="px-2 py-1 rounded-md bg-surface-elevated border border-line hover:border-accent hover:text-accent text-ink-secondary text-[11px] font-medium transition-colors"
                            title={`Trade ${baseAsset} Spot`}
                          >
                            Spot
                          </button>
                          {onSelectFuturesSymbol && (
                            <button
                              type="button"
                              onClick={() => {
                                soundService.playClick();
                                onSelectFuturesSymbol(item.symbol);
                              }}
                              className="px-2 py-1 rounded-md bg-surface-elevated border border-line hover:border-accent hover:text-accent text-ink-secondary text-[11px] font-medium transition-colors"
                              title={`Trade ${baseAsset} Perpetual Futures`}
                            >
                              Perp
                            </button>
                          )}
                          {onNavigateToView && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  onNavigateToView(ViewState.OPTIONS, item.symbol);
                                }}
                                className="hidden xl:inline-flex px-2 py-1 rounded-md bg-surface-elevated border border-line hover:border-accent hover:text-accent text-ink-muted text-[11px] font-mono transition-colors"
                                title={`Open ${baseAsset} Options Chain (OMON)`}
                              >
                                OMON
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  onNavigateToView(ViewState.MULTI_CHART, item.symbol);
                                }}
                                className="hidden xl:inline-flex px-2 py-1 rounded-md bg-surface-elevated border border-line hover:border-accent hover:text-accent text-ink-muted text-[11px] font-medium transition-colors"
                                title={`Open Multi-Chart Matrix for ${baseAsset}`}
                              >
                                Multi
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedList.map((item) => {
              const pct = parseFloat(item.priceChangePercent);
              const isPos = pct >= 0;
              const isFav = favorites.has(item.symbol);
              const baseAsset = item.symbol.replace('USDT', '');

              return (
                <div
                  key={item.symbol}
                  onClick={() => handleOpenInstrument(item.symbol)}
                  className="p-4 rounded-xl border border-line bg-surface-elevated hover:border-ink-muted transition-colors cursor-pointer flex flex-col justify-between gap-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(item.symbol, e)}
                        className={`w-7 h-7 -ml-1 rounded flex items-center justify-center ${
                          isFav ? 'text-accent' : 'text-ink-muted/50 hover:text-ink-primary'
                        }`}
                        aria-label={isFav ? `Remove ${item.symbol} from watchlist` : `Add ${item.symbol} to watchlist`}
                      >
                        <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star text-xs`}></i>
                      </button>
                      <div>
                        <span className="font-semibold text-sm text-ink-primary group-hover:text-accent transition-colors">
                          {baseAsset}
                        </span>
                        <span className="text-xs text-ink-muted ml-1">/ USDT</span>
                      </div>
                    </div>

                    <span className={`text-xs font-mono font-semibold ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isPos ? '+' : ''}
                      {pct.toFixed(2)}%
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <span className="text-lg font-mono font-semibold text-ink-primary">
                      ${formatPrice(item.lastPrice)}
                    </span>
                    <MarketSparkline changePercent={pct} symbol={item.symbol} width={76} height={24} />
                  </div>

                  <div className="pt-2 border-t border-line-subtle flex items-center justify-between gap-2 text-xs font-mono text-ink-muted">
                    <span>Vol ${(parseFloat(item.quoteVolume) / 1e6).toFixed(1)}M</span>
                    <div className="inline-flex items-center gap-1 font-sans" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          soundService.playClick();
                          onSelectSymbol(item.symbol);
                        }}
                        className="px-2 py-1 rounded bg-surface-card border border-line hover:border-accent text-[11px] text-ink-secondary hover:text-accent transition-colors"
                      >
                        Spot
                      </button>
                      {onSelectFuturesSymbol && (
                        <button
                          type="button"
                          onClick={() => {
                            soundService.playClick();
                            onSelectFuturesSymbol(item.symbol);
                          }}
                          className="px-2 py-1 rounded bg-surface-card border border-line hover:border-accent text-[11px] text-ink-secondary hover:text-accent transition-colors"
                        >
                          Perp
                        </button>
                      )}
                      {onNavigateToView && (
                        <button
                          type="button"
                          onClick={() => {
                            soundService.playClick();
                            onNavigateToView(ViewState.OPTIONS, item.symbol);
                          }}
                          className="px-2 py-1 rounded bg-surface-card border border-line hover:border-accent text-[11px] font-mono text-ink-muted hover:text-accent transition-colors"
                        >
                          OMON
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {(!currentList || currentList.length === 0) && (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center space-y-3">
            <h3 className="font-display font-semibold text-base text-ink-primary">No matching pairs found</h3>
            <p className="text-xs text-ink-muted max-w-sm leading-relaxed">
              {selectedSector === 'FAVORITES'
                ? 'Your Watchlist is empty. Star any market pair to track it here.'
                : `No pairs match "${searchTerm}". Adjust your search query or sector filter.`}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-1 px-4 py-2 rounded-lg bg-accent text-black text-xs font-semibold hover:brightness-105 transition-all"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-line-subtle bg-surface-elevated flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-ink-muted font-mono">
              Page <strong className="text-ink-primary">{currentPage}</strong> of{' '}
              <strong className="text-ink-primary">{totalPages}</strong>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => handlePageChange(currentPage - 1)}
                aria-label="Previous page"
                className="w-9 h-9 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-xs"
              >
                <i className="fa-solid fa-chevron-left"></i>
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5 && currentPage > 3) {
                  pageNum = Math.min(totalPages - 4 + i, Math.max(1, currentPage - 2 + i));
                }
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-9 h-9 rounded-lg text-xs font-semibold font-mono transition-colors ${
                      currentPage === pageNum
                        ? 'bg-accent text-black'
                        : 'bg-surface-card border border-line text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
                aria-label="Next page"
                className="w-9 h-9 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-xs"
              >
                <i className="fa-solid fa-chevron-right"></i>
              </button>
            </div>
          </div>
        )}
      </section>

      <ThemeMatrixModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={(t) => setCurrentTheme(t)}
      />

      <PopOutManagerModal
        isOpen={isPopOutModalOpen}
        onClose={() => setIsPopOutModalOpen(false)}
        symbol={topVolume ? topVolume.symbol : 'BTCUSDT'}
      />
    </div>
  );
};
