import React, { useState, useEffect } from 'react';
import { soundService } from '../services/system/soundService';

type OrderType = 'BUY' | 'SELL';

const CRYPTOS = ['USDT', 'BTC', 'ETH', 'BNB', 'BUSD', 'DAI'];
const FIAT_CURRENCIES = [
  'USD', 'EUR', 'CNY', 'GBP', 'JPY', 'INR', 'RUB', 'BRL', 'TRY',
  'VND', 'IDR', 'NGN', 'ARS', 'PHP', 'THB', 'ZAR', 'MXN', 'CAD',
  'AUD', 'HKD', 'SGD', 'AED', 'KES', 'PKR', 'EGP', 'PLN'
];

const PAYMENT_METHODS = [
  'All Payments', 'BANK', 'Revolut', 'Wise', 'PayPal', 'Skrill', 'AliPay', 'WeChat', 'Western Union', 'Cash App'
];

interface P2PMerchant {
  id: string;
  name: string;
  orders: number;
  completion: number;
  price: number;
  limitMin: number;
  limitMax: number;
  available: number;
  paymentMethods: string[];
  currency: string;
}

interface P2PViewProps {
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const P2PView: React.FC<P2PViewProps> = ({
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
}) => {
  const [orderType, setOrderType] = useState<OrderType>('BUY');
  const [crypto, setCrypto] = useState<string>('USDT');
  const [fiat, setFiat] = useState<string>('USD');
  const [amount, setAmount] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('All Payments');
  const [exchange, setExchange] = useState<'BINANCE' | 'BYBIT'>('BINANCE');

  const [merchants, setMerchants] = useState<P2PMerchant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isFiatOpen, setIsFiatOpen] = useState(false);
  const [fiatSearch, setFiatSearch] = useState('');

  useEffect(() => {
    const fetchP2PData = async () => {
      setLoading(true);
      setError(null);
      setMerchants([]);

      try {
        const endpoint = exchange === 'BINANCE' ? '/api/p2p/binance' : '/api/p2p/bybit';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            asset: crypto,
            fiat: fiat,
            tradeType: orderType,
            payTypes: paymentFilter === 'All Payments' ? [] : paymentFilter
          })
        });

        const result = await response.json();

        if (result.success && Array.isArray(result.data)) {
          let mappedData: P2PMerchant[] = [];
          if (exchange === 'BINANCE') {
            mappedData = result.data.map((item: any) => ({
              id: item.adv.advNo,
              name: item.advertiser.nickName,
              orders: item.advertiser.monthOrderCount,
              completion: parseFloat((item.advertiser.monthFinishRate * 100).toFixed(2)),
              price: parseFloat(item.adv.price),
              limitMin: parseFloat(item.adv.minSingleTransAmount),
              limitMax: parseFloat(item.adv.dynamicMaxSingleTransAmount),
              available: parseFloat(item.adv.surplusAmount),
              paymentMethods: item.adv.tradeMethods.map((m: any) => m.tradeMethodName),
              currency: item.adv.fiatUnit
            }));
          } else if (exchange === 'BYBIT') {
            mappedData = result.data.map((item: any) => ({
              id: item.id,
              name: item.nickName,
              orders: parseInt(item.recentOrderNum) || 0,
              completion: parseFloat(item.recentExecuteRate) || 0,
              price: parseFloat(item.price),
              limitMin: parseFloat(item.minAmount),
              limitMax: parseFloat(item.maxAmount),
              available: parseFloat(item.lastQuantity),
              paymentMethods: item.payments || [],
              currency: item.currencyId
            }));
          }
          setMerchants(mappedData);
        } else {
          setError(`No offers returned from ${exchange}.`);
        }
      } catch (err) {
        console.error(err);
        setError('Failed to fetch P2P quotes. Check network connection.');
      } finally {
        setLoading(false);
      }
    };

    const timeoutId = setTimeout(() => {
      fetchP2PData();
    }, 350);

    return () => clearTimeout(timeoutId);
  }, [crypto, fiat, orderType, paymentFilter, exchange]);

  const filteredFiats = FIAT_CURRENCIES.filter((f) => f.includes(fiatSearch.toUpperCase()));

  const formatMoney = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);

  const visibleMerchants = merchants.filter((m) => {
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) return true;
    return parsedAmount >= m.limitMin && parsedAmount <= m.limitMax;
  });

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto w-full font-sans space-y-5 text-ink-primary">
      {/* Top Wayfinding Breadcrumb & Quick Desk Exits */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line-subtle">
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
          {onBackToTrade && <span className="text-ink-muted/50">/</span>}
          <span className="text-accent font-semibold uppercase tracking-wider">P2P Institutional Desk</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {onNavigateSpot && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigateSpot('BTCUSDT');
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-ink-secondary hover:text-ink-primary transition-colors"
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
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Perps
            </button>
          )}
          {onOpenOneTerminal && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onOpenOneTerminal();
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-accent font-medium transition-colors"
            >
              Cockpit
            </button>
          )}
        </div>
      </div>

      {/* Desk Header & Buy/Sell Mode Switch */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            Peer-to-Peer Fiat Gateway
          </h1>
          <p className="text-ink-muted text-sm mt-1">
            Aggregated real-time escrow order books across Binance & Bybit liquidity venues.
          </p>
        </div>

        <div className="flex bg-surface-card p-1 rounded-lg border border-line-subtle">
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setOrderType('BUY');
            }}
            className={`px-7 min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
              orderType === 'BUY'
                ? 'bg-emerald-600 text-white'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            Buy {crypto}
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setOrderType('SELL');
            }}
            className={`px-7 min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
              orderType === 'SELL'
                ? 'bg-rose-600 text-white'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            Sell {crypto}
          </button>
        </div>
      </div>

      {/* Filters Control Bar */}
      <div className="bg-surface-card p-4 rounded-xl border border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
        <div className="relative">
          <label className="text-[10px] uppercase text-ink-muted absolute left-3 top-1.5 z-10 font-mono">
            Venue
          </label>
          <select
            value={exchange}
            onChange={(e) => setExchange(e.target.value as 'BINANCE' | 'BYBIT')}
            className="w-full bg-surface-primary border border-line rounded-lg h-12 pt-4 px-3 text-sm text-ink-primary font-semibold focus:border-accent outline-none appearance-none cursor-pointer"
          >
            <option value="BINANCE">Binance P2P</option>
            <option value="BYBIT">Bybit P2P</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 mt-1 -translate-y-1/2 text-xs text-ink-muted pointer-events-none" aria-hidden="true"></i>
        </div>

        <div className="relative">
          <label className="text-[10px] uppercase text-ink-muted absolute left-3 top-1.5 z-10 font-mono">
            Asset
          </label>
          <select
            value={crypto}
            onChange={(e) => setCrypto(e.target.value)}
            className="w-full bg-surface-primary border border-line rounded-lg h-12 pt-4 px-3 text-sm text-ink-primary font-semibold focus:border-accent outline-none appearance-none cursor-pointer"
          >
            {CRYPTOS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 mt-1 -translate-y-1/2 text-xs text-ink-muted pointer-events-none" aria-hidden="true"></i>
        </div>

        <div className="relative z-20">
          <label className="text-[10px] uppercase text-ink-muted absolute left-3 top-1.5 z-10 font-mono">
            Fiat Currency
          </label>
          <button
            type="button"
            onClick={() => setIsFiatOpen(!isFiatOpen)}
            className="w-full flex items-center justify-between px-3 pt-4 pb-1.5 h-12 bg-surface-primary border border-line rounded-lg cursor-pointer hover:border-ink-muted text-left"
          >
            <span className="font-semibold text-ink-primary text-sm font-mono">{fiat}</span>
            <i className="fa-solid fa-chevron-down text-xs text-ink-muted" aria-hidden="true"></i>
          </button>

          {isFiatOpen && (
            <div className="absolute top-full left-0 w-full bg-surface-card border border-line rounded-lg shadow-2xl mt-1 max-h-60 overflow-hidden flex flex-col z-30">
              <input
                type="text"
                autoFocus
                className="bg-surface-primary text-ink-primary text-xs p-2.5 border-b border-line-subtle outline-none placeholder-ink-muted"
                placeholder="Search fiat..."
                value={fiatSearch}
                onChange={(e) => setFiatSearch(e.target.value)}
              />
              <div className="overflow-y-auto custom-scrollbar max-h-48">
                {filteredFiats.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="w-full text-left px-3.5 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors font-mono"
                    onClick={() => {
                      setFiat(f);
                      setIsFiatOpen(false);
                      setFiatSearch('');
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <label className="text-[10px] uppercase text-ink-muted absolute left-3 top-1.5 font-mono">
            Amount ({fiat})
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full h-12 bg-surface-primary border border-line rounded-lg px-3 pt-4 pb-1 text-sm font-mono tabular-nums text-ink-primary placeholder-ink-muted focus:border-accent outline-none transition-colors"
            placeholder="Any"
          />
        </div>

        <div className="relative">
          <label className="text-[10px] uppercase text-ink-muted absolute left-3 top-1.5 z-10 font-mono">
            Rail
          </label>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="w-full bg-surface-primary border border-line rounded-lg h-12 pt-4 px-3 text-sm text-ink-primary focus:border-accent outline-none appearance-none cursor-pointer"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3 top-1/2 mt-1 -translate-y-1/2 text-xs text-ink-muted pointer-events-none" aria-hidden="true"></i>
        </div>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            setAmount('');
            setPaymentFilter('All Payments');
          }}
          className="h-12 px-4 text-ink-secondary hover:text-ink-primary text-xs font-medium bg-surface-primary border border-line rounded-lg hover:border-ink-muted transition-colors flex items-center justify-center gap-2"
        >
          <i className="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
          <span>Reset Filters</span>
        </button>
      </div>

      {/* Main Offer Book */}
      <div className="bg-surface-card rounded-xl border border-line overflow-hidden min-h-[380px] relative">
        {loading && (
          <div className="divide-y divide-line-subtle">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-16 px-4 flex items-center justify-between gap-4">
                <div className="h-4 w-40 rounded bg-surface-subtle skeleton-shimmer" />
                <div className="h-5 w-24 rounded bg-surface-subtle skeleton-shimmer" />
                <div className="hidden md:block h-4 w-44 rounded bg-surface-subtle skeleton-shimmer" />
                <div className="h-9 w-28 rounded-lg bg-surface-subtle skeleton-shimmer" />
              </div>
            ))}
          </div>
        )}

        {!loading && (
          <>
            <div className="hidden lg:grid grid-cols-12 bg-surface-elevated px-4 py-3 text-[11px] font-medium text-ink-muted border-b border-line-subtle uppercase tracking-wider">
              <div className="col-span-3 pl-1">Maker Desk</div>
              <div className="col-span-2">Quote Price</div>
              <div className="col-span-3">Available & Limits</div>
              <div className="col-span-2">Payment Rails</div>
              <div className="col-span-2 text-right pr-1">Execute</div>
            </div>

            <div className="divide-y divide-line-subtle">
              {error ? (
                <div className="p-12 text-center space-y-1.5">
                  <p className="text-rose-400 font-semibold text-sm">Venue Feed Unavailable</p>
                  <p className="text-ink-muted text-xs">{error}</p>
                </div>
              ) : visibleMerchants.length > 0 ? (
                visibleMerchants.map((m) => (
                  <div
                    key={m.id}
                    className="grid grid-cols-1 lg:grid-cols-12 px-4 py-4 hover:bg-surface-elevated/70 transition-colors items-center gap-4 lg:gap-0"
                  >
                    <div className="col-span-3 flex items-center gap-3 pl-1 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-line flex items-center justify-center text-xs font-bold text-ink-primary shrink-0">
                        {m.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-ink-primary text-sm truncate">{m.name}</span>
                          {m.completion > 90 && (
                            <i className="fa-solid fa-circle-check text-[11px] text-accent shrink-0" title="Verified maker"></i>
                          )}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-ink-muted mt-0.5">
                          {m.orders} orders · {m.completion}% fill
                        </div>
                      </div>
                    </div>

                    <div className="col-span-2 flex flex-row lg:flex-col justify-between lg:justify-center items-center lg:items-start">
                      <span className="lg:hidden text-xs text-ink-muted">Price</span>
                      <div className="text-lg font-bold font-mono tabular-nums text-ink-primary tracking-tight">
                        {formatMoney(m.price)}{' '}
                        <span className="text-xs font-normal text-ink-muted">{fiat}</span>
                      </div>
                    </div>

                    <div className="col-span-3 flex flex-col gap-1 text-xs font-mono tabular-nums">
                      <div className="flex justify-between max-w-[250px]">
                        <span className="text-ink-muted font-sans">Available</span>
                        <span className="font-semibold text-ink-primary">
                          {formatMoney(m.available)} {crypto}
                        </span>
                      </div>
                      <div className="flex justify-between max-w-[250px]">
                        <span className="text-ink-muted font-sans">Limits</span>
                        <span className="text-ink-secondary">
                          {formatMoney(m.limitMin)} – {formatMoney(m.limitMax)} {fiat}
                        </span>
                      </div>
                    </div>

                    <div className="col-span-2 flex flex-wrap gap-1.5 text-[11px] text-ink-secondary">
                      {(m.paymentMethods || []).slice(0, 3).map((pm, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded bg-surface-elevated border border-line-subtle"
                        >
                          {pm}
                        </span>
                      ))}
                      {m.paymentMethods.length > 3 && (
                        <span className="text-ink-muted">+{m.paymentMethods.length - 3}</span>
                      )}
                    </div>

                    <div className="col-span-2 text-right pr-1">
                      <button
                        type="button"
                        onClick={() => soundService.playClick()}
                        className={`w-full lg:w-auto font-semibold min-h-[40px] px-6 rounded-lg text-xs transition-colors ${
                          orderType === 'BUY'
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        {orderType === 'BUY' ? 'Buy' : 'Sell'} {crypto}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-12 text-center text-ink-muted text-sm">
                  No P2P offers match your active filters.
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};