import React, { useState, useEffect, useMemo } from 'react';
import { soundService } from '../services/system/soundService';

interface WalletAsset {
  symbol: string;
  name: string;
  total: number;
  available: number;
  inOrder: number;
  priceUsd: number;
  change24hPct: number;
  sparkline: number[];
  category: 'MAJORS' | 'STABLES' | 'L1_L2' | 'DEFI';
  iconBg: string;
}

interface WalletTransaction {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAW' | 'TRANSFER';
  asset: string;
  amount: number;
  amountUsd: number;
  network: string;
  txHash: string;
  timestamp: number;
  status: 'COMPLETED' | 'CONFIRMING' | 'PENDING';
}

interface WalletViewProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const WalletView: React.FC<WalletViewProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal
}) => {
  const [hideBalance, setHideBalance] = useState(false);
  const [currency, setCurrency] = useState<'USD' | 'BTC' | 'ETH' | 'EUR'>('USD');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideSmall, setHideSmall] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'ALL' | 'MAJORS' | 'STABLES' | 'L1_L2' | 'DEFI'>('ALL');
  const [viewMode, setViewMode] = useState<'TABLE' | 'CARDS'>('TABLE');
  const [txFilter, setTxFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW' | 'TRANSFER'>('ALL');

  // Modals
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Form states for modals
  const [selectedAssetSymbol, setSelectedAssetSymbol] = useState('BTC');
  const [selectedNetwork, setSelectedNetwork] = useState('Ethereum (ERC-20)');
  const [withdrawAddress, setWithdrawAddress] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawSpeed, setWithdrawSpeed] = useState<'STANDARD' | 'FAST' | 'INSTANT'>('FAST');
  const [transferFrom, setTransferFrom] = useState('Spot & Treasury');
  const [transferTo, setTransferTo] = useState('Futures Cross-Margin');
  const [transferAmount, setTransferAmount] = useState('');
  const [copiedAddress, setCopiedAddress] = useState(false);

  // Default rich institutional portfolio
  const defaultAssets: WalletAsset[] = [
    {
      symbol: 'BTC',
      name: 'Bitcoin',
      total: 6.845,
      available: 5.245,
      inOrder: 1.600,
      priceUsd: 91420.0,
      change24hPct: 2.84,
      sparkline: [88900, 89200, 89600, 90100, 90800, 91420],
      category: 'MAJORS',
      iconBg: 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    },
    {
      symbol: 'ETH',
      name: 'Ethereum',
      total: 48.50,
      available: 42.10,
      inOrder: 6.40,
      priceUsd: 3420.5,
      change24hPct: 3.45,
      sparkline: [3280, 3310, 3360, 3390, 3410, 3420.5],
      category: 'MAJORS',
      iconBg: 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
    },
    {
      symbol: 'USDT',
      name: 'Tether USD',
      total: 450000.0,
      available: 380000.0,
      inOrder: 70000.0,
      priceUsd: 1.0,
      change24hPct: 0.01,
      sparkline: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
      category: 'STABLES',
      iconBg: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    },
    {
      symbol: 'SOL',
      name: 'Solana',
      total: 320.0,
      available: 290.0,
      inOrder: 30.0,
      priceUsd: 198.8,
      change24hPct: 5.12,
      sparkline: [184, 188, 192, 195, 197, 198.8],
      category: 'L1_L2',
      iconBg: 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
    },
    {
      symbol: 'USDC',
      name: 'USD Coin (Circle)',
      total: 125000.0,
      available: 125000.0,
      inOrder: 0.0,
      priceUsd: 1.0,
      change24hPct: 0.0,
      sparkline: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
      category: 'STABLES',
      iconBg: 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
    },
    {
      symbol: 'BNB',
      name: 'BNB Chain',
      total: 85.0,
      available: 85.0,
      inOrder: 0.0,
      priceUsd: 615.0,
      change24hPct: -0.45,
      sparkline: [622, 620, 618, 616, 614, 615],
      category: 'L1_L2',
      iconBg: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
    },
    {
      symbol: 'ARB',
      name: 'Arbitrum One',
      total: 24500.0,
      available: 24500.0,
      inOrder: 0.0,
      priceUsd: 1.08,
      change24hPct: 1.95,
      sparkline: [1.02, 1.04, 1.05, 1.06, 1.07, 1.08],
      category: 'L1_L2',
      iconBg: 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
    },
    {
      symbol: 'LINK',
      name: 'Chainlink',
      total: 1800.0,
      available: 1800.0,
      inOrder: 0.0,
      priceUsd: 19.40,
      change24hPct: 4.10,
      sparkline: [18.2, 18.5, 18.9, 19.1, 19.2, 19.4],
      category: 'DEFI',
      iconBg: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
    }
  ];

  const [assets, setAssets] = useState<WalletAsset[]>(defaultAssets);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([
    { id: 'tx-001', type: 'DEPOSIT', asset: 'USDT', amount: 150000, amountUsd: 150000, network: 'Ethereum (ERC-20)', txHash: '0x8f2a...4b19', timestamp: Date.now() - 4200000, status: 'COMPLETED' },
    { id: 'tx-002', type: 'TRANSFER', asset: 'USDT', amount: 50000, amountUsd: 50000, network: 'Spot -> Futures Cross-Margin', txHash: 'INTERNAL-SETTLEMENT-9921', timestamp: Date.now() - 14400000, status: 'COMPLETED' },
    { id: 'tx-003', type: 'DEPOSIT', asset: 'BTC', amount: 2.5, amountUsd: 228550, network: 'Bitcoin Native SegWit', txHash: '3a1f...98c2', timestamp: Date.now() - 86400000, status: 'COMPLETED' },
    { id: 'tx-004', type: 'WITHDRAW', asset: 'ETH', amount: 5.0, amountUsd: 17102, network: 'Arbitrum One', txHash: '0x12d...7e81', timestamp: Date.now() - 172800000, status: 'COMPLETED' },
    { id: 'tx-005', type: 'TRANSFER', asset: 'ETH', amount: 12.0, amountUsd: 41046, network: 'Spot -> Staking Vault', txHash: 'INTERNAL-SETTLEMENT-8812', timestamp: Date.now() - 259200000, status: 'COMPLETED' }
  ]);

  // Balance fetch from proxy
  useEffect(() => {
    let isMounted = true;
    const fetchBalance = async () => {
      try {
        const response = await fetch('/api/balance?userId=guest@nexus.com');
        const data = await response.json();
        if (isMounted && data.success && data.balances && data.balances.length > 0) {
          const merged = defaultAssets.map(da => {
            const matched = data.balances.find((b: any) => b.symbol === da.symbol);
            if (!matched) return da;
            return {
              ...da,
              total: matched.total || da.total,
              available: matched.available || da.available,
              inOrder: matched.inOrder || da.inOrder
            };
          });
          setAssets(merged);
        }
      } catch {
        // Fallback default portfolio is preloaded
      }
    };
    fetchBalance();
    return () => { isMounted = false; };
  }, []);

  // Total valuation calculation
  const totalValueUsd = useMemo(() => {
    return assets.reduce((sum, a) => sum + (a.total * a.priceUsd), 0);
  }, [assets]);

  const btcPrice = useMemo(() => {
    return assets.find(a => a.symbol === 'BTC')?.priceUsd || 91420;
  }, [assets]);

  const ethPrice = useMemo(() => {
    return assets.find(a => a.symbol === 'ETH')?.priceUsd || 3420.5;
  }, [assets]);

  const formattedTotal = useMemo(() => {
    if (hideBalance) return '••••••••';
    if (currency === 'BTC') return `₿ ${(totalValueUsd / btcPrice).toFixed(4)} BTC`;
    if (currency === 'ETH') return `Ξ ${(totalValueUsd / ethPrice).toFixed(3)} ETH`;
    if (currency === 'EUR') return `€ ${(totalValueUsd * 0.92).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return `$${totalValueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }, [totalValueUsd, currency, hideBalance, btcPrice, ethPrice]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter(a => {
      const matchesSearch = a.symbol.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            a.name.toLowerCase().includes(searchQuery.toLowerCase());
      const valueUsd = a.total * a.priceUsd;
      const matchesSmall = hideSmall ? valueUsd >= 10 : true;
      const matchesCategory = activeCategory === 'ALL' || a.category === activeCategory;
      return matchesSearch && matchesSmall && matchesCategory;
    });
  }, [assets, searchQuery, hideSmall, activeCategory]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    if (txFilter === 'ALL') return transactions;
    return transactions.filter(t => t.type === txFilter);
  }, [transactions, txFilter]);

  // Dynamic deposit address per asset
  const depositAddress = useMemo(() => {
    if (selectedAssetSymbol === 'SOL') return '7GjTqE5uPzL28pMFz49X8pM12999kLt';
    if (selectedAssetSymbol === 'BTC') return 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';
    return '0x71C8F8912A34A6482B490E5281F081198A293E10';
  }, [selectedAssetSymbol]);

  const handleCopyDepositAddress = () => {
    navigator.clipboard?.writeText(depositAddress);
    setCopiedAddress(true);
    soundService.playClick();
    setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleConfirmWithdraw = () => {
    const amt = parseFloat(withdrawAmount);
    if (!amt || !withdrawAddress.trim()) return;

    const matched = assets.find(a => a.symbol === selectedAssetSymbol);
    const px = matched ? matched.priceUsd : 1;

    const newTx: WalletTransaction = {
      id: `tx-${Date.now().toString(36)}`,
      type: 'WITHDRAW',
      asset: selectedAssetSymbol,
      amount: amt,
      amountUsd: amt * px,
      network: selectedNetwork,
      txHash: `0x${Math.random().toString(16).slice(2, 8)}...${Math.random().toString(16).slice(2, 6)}`,
      timestamp: Date.now(),
      status: 'CONFIRMING'
    };

    setTransactions([newTx, ...transactions]);
    setIsWithdrawModalOpen(false);
    setWithdrawAmount('');
    setWithdrawAddress('');
    soundService.playOrderPlaced();
  };

  const handleConfirmTransfer = () => {
    const amt = parseFloat(transferAmount);
    if (!amt) return;

    const matched = assets.find(a => a.symbol === selectedAssetSymbol);
    const px = matched ? matched.priceUsd : 1;

    const newTx: WalletTransaction = {
      id: `tx-${Date.now().toString(36)}`,
      type: 'TRANSFER',
      asset: selectedAssetSymbol,
      amount: amt,
      amountUsd: amt * px,
      network: `${transferFrom} -> ${transferTo}`,
      txHash: 'INTERNAL-SETTLEMENT',
      timestamp: Date.now(),
      status: 'COMPLETED'
    };

    setTransactions([newTx, ...transactions]);
    setIsTransferModalOpen(false);
    setTransferAmount('');
    soundService.playOrderPlaced();
  };

  const handleExportCsv = () => {
    soundService.playOrderPlaced();
    setExportNotice('Exporting institutional tax & treasury ledger (.csv)...');
    setTimeout(() => {
      setExportNotice('Tax ledger exported successfully (2026-YTD-Settlement.csv)');
      setTimeout(() => setExportNotice(null), 3000);
    }, 1200);
  };

  return (
    <div className="flex-1 p-4 lg:p-6 max-w-7xl mx-auto w-full space-y-6 text-slate-200">
      {/* Top Header & Wayfinding Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line-subtle">
        <div className="flex items-center gap-2 text-xs font-mono">
          {onBackToTrade && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onBackToTrade();
              }}
              className="text-ink-muted hover:text-ink-primary transition-colors flex items-center gap-1.5 min-h-[36px] px-1.5 rounded hover:bg-surface-card"
            >
              <i className="fa-solid fa-arrow-left text-[11px]" aria-hidden="true"></i>
              <span>Markets</span>
            </button>
          )}
          <span className="text-ink-muted/50">/</span>
          <span className="text-accent font-semibold uppercase tracking-wider">Institutional Treasury & Vaults</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exportNotice && (
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-mono font-medium">
              {exportNotice}
            </span>
          )}

          {onNavigateSpot && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigateSpot('BTCUSDT');
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card hover:border-accent text-ink-secondary hover:text-ink-primary border border-line text-xs transition-colors"
            >
              Spot
            </button>
          )}

          {onNavigateFutures && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigateFutures('BTCUSDT');
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card hover:border-accent text-ink-secondary hover:text-ink-primary border border-line text-xs transition-colors"
            >
              Perps
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-2.5 min-h-[34px] rounded-lg bg-surface-card hover:border-line text-ink-secondary hover:text-ink-primary border border-line-subtle text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <i className="fa-solid fa-file-arrow-down text-accent text-[11px]" aria-hidden="true"></i>
            <span>Export CSV</span>
          </button>

          {onOpenOneTerminal && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onOpenOneTerminal();
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card hover:border-accent text-accent border border-line text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <i className="fa-solid fa-terminal text-[11px]" aria-hidden="true"></i>
              <span>Cockpit</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Treasury Portfolio Banner */}
      <div className="p-6 rounded-2xl bg-surface-card border border-line shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-ink-muted text-xs font-semibold uppercase tracking-wider">
              <span>Primary Treasury & Trading Collateral Vault</span>
              <button
                type="button"
                onClick={() => {
                  setHideBalance(!hideBalance);
                  soundService.playClick();
                }}
                className="text-ink-muted hover:text-ink-primary p-1 transition-colors"
                title={hideBalance ? 'Show Balances' : 'Hide Balances'}
              >
                <i className={`fa-solid ${hideBalance ? 'fa-eye-slash text-accent' : 'fa-eye'}`}></i>
              </button>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 mt-2">
              <span className="text-3xl lg:text-5xl font-bold font-mono tabular-nums tracking-tight text-ink-primary">
                {formattedTotal}
              </span>
              <span className="text-xs font-mono tabular-nums font-semibold text-emerald-400">
                ▲ +$14,290.40 (+2.85%) 24h
              </span>
            </div>

            {/* Currency Unit Switcher */}
            <div className="flex items-center gap-1 mt-3">
              {(['USD', 'BTC', 'ETH', 'EUR'] as const).map(curr => (
                <button
                  key={curr}
                  onClick={() => {
                    setCurrency(curr);
                    soundService.playClick();
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-mono font-bold transition border ${
                    currency === curr 
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/30' 
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Capital Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setIsDepositModalOpen(true);
                soundService.playClick();
              }}
              className="px-5 py-3 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white text-xs shadow-lg shadow-emerald-600/30 transition flex items-center gap-2"
            >
              <i className="fa-solid fa-arrow-down text-sm"></i>
              <span>Deposit Capital</span>
            </button>

            <button
              onClick={() => {
                setIsWithdrawModalOpen(true);
                soundService.playClick();
              }}
              className="px-5 py-3 rounded-xl font-bold bg-slate-800 hover:bg-slate-700 text-white text-xs border border-slate-700 transition flex items-center gap-2"
            >
              <i className="fa-solid fa-arrow-up text-sm"></i>
              <span>Withdraw</span>
            </button>

            <button
              onClick={() => {
                setIsTransferModalOpen(true);
                soundService.playClick();
              }}
              className="px-5 py-3 rounded-xl font-bold bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs border border-indigo-500/40 transition flex items-center gap-2"
            >
              <i className="fa-solid fa-arrows-rotate text-sm"></i>
              <span>Internal Sub-Transfer</span>
            </button>
          </div>
        </div>

        {/* Sub-Vault Allocation Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-400 font-mono">Spot & OTC Treasury</div>
            <div className="text-base font-bold font-mono text-white">
              {hideBalance ? '••••••' : `$${(totalValueUsd * 0.42).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            </div>
            <div className="text-[10px] text-indigo-400 font-mono">42.0% Treasury Weight</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-400 font-mono">Futures Cross-Margin</div>
            <div className="text-base font-bold font-mono text-emerald-400">
              {hideBalance ? '••••••' : `$${(totalValueUsd * 0.38).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            </div>
            <div className="text-[10px] text-emerald-400 font-mono">38.0% Active Margin Equity</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-400 font-mono">Fixed Income & Staking</div>
            <div className="text-base font-bold font-mono text-amber-300">
              {hideBalance ? '••••••' : `$${(totalValueUsd * 0.15).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            </div>
            <div className="text-[10px] text-amber-400 font-mono">15.0% Yield Accrual (6.8% APR)</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-400 font-mono">P2P Escrow & Prime Buffer</div>
            <div className="text-base font-bold font-mono text-cyan-300">
              {hideBalance ? '••••••' : `$${(totalValueUsd * 0.05).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            </div>
            <div className="text-[10px] text-cyan-400 font-mono">5.0% Settlement Buffer</div>
          </div>
        </div>
      </div>

      {/* Asset Balances Section */}
      <div className="p-5 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
        {/* Table Controls & Filter Chips */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono mr-2">
              Portfolio Assets
            </h3>
            
            {(['ALL', 'MAJORS', 'STABLES', 'L1_L2', 'DEFI'] as const).map(cat => (
              <button
                key={cat}
                onClick={() => { setActiveCategory(cat); soundService.playClick(); }}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition border ${
                  activeCategory === cat 
                    ? 'bg-indigo-600 border-indigo-500 text-white' 
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-xs text-slate-500"></i>
              <input
                type="text"
                placeholder="Search symbol or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500 w-52 font-mono"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none font-mono">
              <input
                type="checkbox"
                checked={hideSmall}
                onChange={(e) => setHideSmall(e.target.checked)}
                className="rounded bg-slate-800 text-indigo-600 focus:ring-0"
              />
              <span>Hide &lt;$10</span>
            </label>

            {/* View Mode Toggle */}
            <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              <button
                onClick={() => setViewMode('TABLE')}
                className={`px-2.5 py-1 rounded text-xs transition ${viewMode === 'TABLE' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
                title="Table View"
              >
                <i className="fa-solid fa-list"></i>
              </button>
              <button
                onClick={() => setViewMode('CARDS')}
                className={`px-2.5 py-1 rounded text-xs transition ${viewMode === 'CARDS' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
                title="Card Grid View"
              >
                <i className="fa-solid fa-grip"></i>
              </button>
            </div>
          </div>
        </div>

        {/* View Mode 1: Modern Table */}
        {viewMode === 'TABLE' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] bg-slate-900/40">
                  <th className="py-3 px-4">Asset</th>
                  <th className="py-3 px-4">Market Price</th>
                  <th className="py-3 px-4">24h Change</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">In Orders / Margin</th>
                  <th className="py-3 px-4 text-right">Total Holdings</th>
                  <th className="py-3 px-4 text-right">Total Value (USD)</th>
                  <th className="py-3 px-4 text-right">Quick Desk Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {filteredAssets.map(asset => {
                  const totalValue = asset.total * asset.priceUsd;

                  return (
                    <tr key={asset.symbol} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs ${asset.iconBg}`}>
                          {asset.symbol.slice(0, 3)}
                        </div>
                        <div>
                          <div className="font-bold text-white text-sm font-sans">{asset.symbol}</div>
                          <div className="text-[11px] text-slate-400 font-sans">{asset.name}</div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-white font-bold">
                        ${asset.priceUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          asset.change24hPct >= 0 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          {asset.change24hPct >= 0 ? '+' : ''}{asset.change24hPct}%
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right text-slate-300">
                        {hideBalance ? '••••' : asset.available.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>

                      <td className="py-3.5 px-4 text-right text-slate-400">
                        {hideBalance ? '••••' : asset.inOrder.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>

                      <td className="py-3.5 px-4 text-right text-white font-bold">
                        {hideBalance ? '••••' : asset.total.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                        {hideBalance ? '••••' : `$${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        {onNavigateSpot && asset.symbol !== 'USDT' && asset.symbol !== 'USDC' && (
                          <button
                            onClick={() => {
                              onNavigateSpot(`${asset.symbol}USDT`);
                              soundService.playClick();
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 transition font-bold"
                          >
                            Trade
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSelectedAssetSymbol(asset.symbol);
                            setIsDepositModalOpen(true);
                            soundService.playClick();
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                        >
                          Deposit
                        </button>
                        <button
                          onClick={() => {
                            setSelectedAssetSymbol(asset.symbol);
                            setIsWithdrawModalOpen(true);
                            soundService.playClick();
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                        >
                          Withdraw
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* View Mode 2: Modern Cards Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredAssets.map(asset => {
              const totalValue = asset.total * asset.priceUsd;
              return (
                <div 
                  key={asset.symbol}
                  className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 transition space-y-3 shadow-lg"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs ${asset.iconBg}`}>
                        {asset.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <div className="font-bold text-white text-sm">{asset.symbol}</div>
                        <div className="text-[11px] text-slate-400">{asset.name}</div>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                      asset.change24hPct >= 0 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {asset.change24hPct >= 0 ? '+' : ''}{asset.change24hPct}%
                    </span>
                  </div>

                  <div className="space-y-1 font-mono pt-1">
                    <div className="text-xs text-slate-400">Total Holdings</div>
                    <div className="text-lg font-black text-white">
                      {hideBalance ? '••••••' : `${asset.total.toLocaleString()} ${asset.symbol}`}
                    </div>
                    <div className="text-xs text-emerald-400 font-bold">
                      {hideBalance ? '••••••' : `$${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] font-mono">
                    <span className="text-slate-400">Avail: {hideBalance ? '•••' : asset.available.toLocaleString()}</span>
                    <span className="text-slate-500">Price: ${asset.priceUsd.toLocaleString()}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                    <button
                      onClick={() => {
                        setSelectedAssetSymbol(asset.symbol);
                        setIsDepositModalOpen(true);
                        soundService.playClick();
                      }}
                      className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-center transition"
                    >
                      Deposit
                    </button>
                    <button
                      onClick={() => {
                        setSelectedAssetSymbol(asset.symbol);
                        setIsWithdrawModalOpen(true);
                        soundService.playClick();
                      }}
                      className="py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-center transition"
                    >
                      Withdraw
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Activity Blotter */}
      <div className="p-5 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
              <i className="fa-solid fa-clock-rotate-left text-indigo-400"></i>
              <span>Recent Treasury Transactions & Settlements</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Real-time MPC threshold-signed custodial ledger</p>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs">
            {(['ALL', 'DEPOSIT', 'WITHDRAW', 'TRANSFER'] as const).map(t => (
              <button
                key={t}
                onClick={() => { setTxFilter(t); soundService.playClick(); }}
                className={`px-2.5 py-1 rounded-lg transition border ${
                  txFilter === t 
                    ? 'bg-indigo-600 border-indigo-500 text-white font-bold' 
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px] bg-slate-900/40">
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Asset</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4 text-right">Notional Value</th>
                <th className="py-2.5 px-4">Network / Route</th>
                <th className="py-2.5 px-4">TxHash / Reference</th>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredTransactions.map(tx => (
                <tr key={tx.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      tx.type === 'DEPOSIT' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      tx.type === 'WITHDRAW' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                      'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                    }`}>
                      {tx.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-white">{tx.asset}</td>
                  <td className="py-3 px-4 text-right font-bold text-white">{tx.amount.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right text-emerald-400">${tx.amountUsd.toLocaleString()}</td>
                  <td className="py-3 px-4 text-slate-400">{tx.network}</td>
                  <td className="py-3 px-4 text-cyan-400 hover:underline cursor-pointer">{tx.txHash}</td>
                  <td className="py-3 px-4 text-slate-400">{new Date(tx.timestamp).toLocaleTimeString()}</td>
                  <td className="py-3 px-4 text-right">
                    <span className="text-emerald-400 font-bold">{tx.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- DEPOSIT MODAL WITH CLEAN SVG QR CODE --- */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fadeIn">
          <div 
            className="w-full max-w-lg bg-[#0f1422] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-5 text-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <i className="fa-solid fa-arrow-down text-sm"></i>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Deposit {selectedAssetSymbol}</h3>
                  <p className="text-xs text-slate-400">Instant custody settlement</p>
                </div>
              </div>
              <button 
                onClick={() => setIsDepositModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* Asset & Network Pickers */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="space-y-1">
                <label className="text-slate-400">Select Asset</label>
                <select
                  value={selectedAssetSymbol}
                  onChange={(e) => setSelectedAssetSymbol(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold focus:outline-none focus:border-indigo-500"
                >
                  {assets.map(a => (
                    <option key={a.symbol} value={a.symbol}>{a.symbol} - {a.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Deposit Network</label>
                <select
                  value={selectedNetwork}
                  onChange={(e) => setSelectedNetwork(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold focus:outline-none focus:border-indigo-500"
                >
                  <option value="Ethereum (ERC-20)">Ethereum (ERC-20)</option>
                  <option value="Arbitrum One">Arbitrum One (L2)</option>
                  <option value="Solana">Solana (SPL)</option>
                  <option value="Bitcoin Native">Bitcoin Native SegWit</option>
                </select>
              </div>
            </div>

            {/* QR Code Matrix & Address Display */}
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col items-center justify-center space-y-3">
              {/* Clean SVG QR Code Representation */}
              <div className="p-3 bg-white rounded-xl shadow-lg">
                <svg className="w-36 h-36" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="100" height="100" fill="white"/>
                  {/* Position detection patterns */}
                  <rect x="5" y="5" width="25" height="25" fill="black"/>
                  <rect x="8" y="8" width="19" height="19" fill="white"/>
                  <rect x="12" y="12" width="11" height="11" fill="black"/>
                  
                  <rect x="70" y="5" width="25" height="25" fill="black"/>
                  <rect x="73" y="8" width="19" height="19" fill="white"/>
                  <rect x="77" y="12" width="11" height="11" fill="black"/>
                  
                  <rect x="5" y="70" width="25" height="25" fill="black"/>
                  <rect x="8" y="73" width="19" height="19" fill="white"/>
                  <rect x="12" y="77" width="11" height="11" fill="black"/>

                  {/* Simulated matrix cells */}
                  <rect x="36" y="8" width="6" height="6" fill="black"/>
                  <rect x="46" y="8" width="6" height="6" fill="black"/>
                  <rect x="56" y="8" width="6" height="6" fill="black"/>
                  <rect x="36" y="20" width="6" height="6" fill="black"/>
                  <rect x="50" y="20" width="6" height="6" fill="black"/>
                  
                  <rect x="10" y="36" width="6" height="6" fill="black"/>
                  <rect x="22" y="36" width="6" height="6" fill="black"/>
                  <rect x="36" y="36" width="6" height="6" fill="black"/>
                  <rect x="48" y="36" width="6" height="6" fill="black"/>
                  <rect x="62" y="36" width="6" height="6" fill="black"/>
                  <rect x="76" y="36" width="6" height="6" fill="black"/>
                  <rect x="88" y="36" width="6" height="6" fill="black"/>

                  <rect x="36" y="50" width="6" height="6" fill="black"/>
                  <rect x="50" y="50" width="6" height="6" fill="black"/>
                  <rect x="64" y="50" width="6" height="6" fill="black"/>
                  <rect x="78" y="50" width="6" height="6" fill="black"/>

                  <rect x="36" y="64" width="6" height="6" fill="black"/>
                  <rect x="48" y="64" width="6" height="6" fill="black"/>
                  <rect x="62" y="64" width="6" height="6" fill="black"/>
                  <rect x="76" y="64" width="6" height="6" fill="black"/>
                  <rect x="88" y="64" width="6" height="6" fill="black"/>

                  <rect x="36" y="78" width="6" height="6" fill="black"/>
                  <rect x="52" y="78" width="6" height="6" fill="black"/>
                  <rect x="68" y="78" width="6" height="6" fill="black"/>
                  <rect x="84" y="78" width="6" height="6" fill="black"/>
                </svg>
              </div>

              <div className="w-full text-center space-y-1">
                <span className="text-[11px] text-slate-400 font-mono">Your Segregated Deposit Address</span>
                <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-700">
                  <span className="font-mono text-xs text-white truncate flex-1 px-1">{depositAddress}</span>
                  <button
                    onClick={handleCopyDepositAddress}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-bold transition flex items-center gap-1 shrink-0"
                  >
                    <i className={`fa-solid ${copiedAddress ? 'fa-check text-emerald-300' : 'fa-copy'}`}></i>
                    <span>{copiedAddress ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
              <i className="fa-solid fa-triangle-exclamation mt-0.5"></i>
              <span>Send ONLY {selectedAssetSymbol} via {selectedNetwork}. Deposits will be credited after 12 block confirmations.</span>
            </div>
          </div>
        </div>
      )}

      {/* --- WITHDRAW MODAL --- */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fadeIn">
          <div 
            className="w-full max-w-lg bg-[#0f1422] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4 text-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                  <i className="fa-solid fa-arrow-up text-sm"></i>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Withdraw Capital</h3>
                  <p className="text-xs text-slate-400">Institutional MPC transfer</p>
                </div>
              </div>
              <button 
                onClick={() => setIsWithdrawModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="space-y-1">
                <label className="text-slate-400">Select Asset to Withdraw</label>
                <select
                  value={selectedAssetSymbol}
                  onChange={(e) => setSelectedAssetSymbol(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold focus:outline-none focus:border-indigo-500"
                >
                  {assets.map(a => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} (Avail: {a.available.toLocaleString()} | ${a.priceUsd.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Destination Address (Whitelisted)</label>
                <input
                  type="text"
                  placeholder="Paste external cold storage address..."
                  value={withdrawAddress}
                  onChange={(e) => setWithdrawAddress(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-slate-400">Withdrawal Amount</label>
                  <span className="text-indigo-400 cursor-pointer" onClick={() => {
                    const match = assets.find(a => a.symbol === selectedAssetSymbol);
                    if (match) setWithdrawAmount(match.available.toString());
                  }}>
                    Max: {assets.find(a => a.symbol === selectedAssetSymbol)?.available.toLocaleString()} {selectedAssetSymbol}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="0.00"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="flex-1 p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-base font-bold focus:outline-none focus:border-indigo-500"
                  />
                  <span className="font-bold text-white px-2">{selectedAssetSymbol}</span>
                </div>
              </div>

              {/* Network Priority Speed */}
              <div className="space-y-1 pt-1">
                <label className="text-slate-400">Confirmation Priority Speed</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['STANDARD', 'FAST', 'INSTANT'] as const).map(speed => (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => setWithdrawSpeed(speed)}
                      className={`p-2 rounded-xl text-center border transition ${
                        withdrawSpeed === speed 
                          ? 'bg-indigo-600/30 border-indigo-500 text-indigo-300 font-bold' 
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div>{speed}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {speed === 'STANDARD' ? '12 blocks' : speed === 'FAST' ? '2 blocks' : 'Priority flash'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Estimated Network Gas Fee:</span>
                <span className="text-white font-bold">~0.00045 ETH ($1.54)</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Net Transfer Amount:</span>
                <span className="text-emerald-400 font-bold">{withdrawAmount || '0.00'} {selectedAssetSymbol}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setIsWithdrawModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmWithdraw}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold font-mono text-xs shadow-lg shadow-indigo-600/30 transition"
              >
                Sign & Authorize
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- INTERNAL TRANSFER MODAL --- */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fadeIn">
          <div 
            className="w-full max-w-lg bg-[#0f1422] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4 text-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                  <i className="fa-solid fa-arrows-rotate text-sm"></i>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Sub-Account Internal Transfer</h3>
                  <p className="text-xs text-slate-400">Zero fee • Instant atomic balance shift</p>
                </div>
              </div>
              <button 
                onClick={() => setIsTransferModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400">Transfer From</label>
                  <select
                    value={transferFrom}
                    onChange={(e) => setTransferFrom(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="Spot & Treasury">Spot & Treasury</option>
                    <option value="Futures Cross-Margin">Futures Cross-Margin</option>
                    <option value="Fixed Income & Staking">Fixed Income & Staking</option>
                    <option value="P2P Escrow & Prime Buffer">P2P Escrow & Prime Buffer</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">Transfer To</label>
                  <select
                    value={transferTo}
                    onChange={(e) => setTransferTo(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  >
                    <option value="Futures Cross-Margin">Futures Cross-Margin</option>
                    <option value="Spot & Treasury">Spot & Treasury</option>
                    <option value="Fixed Income & Staking">Fixed Income & Staking</option>
                    <option value="P2P Escrow & Prime Buffer">P2P Escrow & Prime Buffer</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Select Asset</label>
                <select
                  value={selectedAssetSymbol}
                  onChange={(e) => setSelectedAssetSymbol(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                >
                  {assets.map(a => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} (Avail: {a.available.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Amount</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="0.00"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    className="flex-1 p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold text-base focus:outline-none focus:border-indigo-500"
                  />
                  <div className="flex gap-1">
                    {[25, 50, 75, 100].map(pct => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          const match = assets.find(a => a.symbol === selectedAssetSymbol);
                          if (match) setTransferAmount(((match.available * pct) / 100).toFixed(4));
                        }}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmTransfer}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold font-mono text-xs shadow-lg shadow-indigo-600/30 transition"
              >
                Execute Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
