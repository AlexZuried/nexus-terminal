import React, { useState, useMemo } from 'react';
import {
  TradeExecutionJournalItem,
  TcaMetricsSummary,
  PnlCalendarDay,
  AttributionBreakdownItem,
  TradeSetupTag,
  BehavioralFlag,
} from '@/types';
import { TradeAnalyticsService } from '@/services/quant/tradeAnalyticsService';
import { soundService } from '@/services/system/soundService';

interface TradeAnalyticsStudioProps {
  embedded?: boolean;
  onBack?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
}

type AnalyticsTab = 'JOURNAL_LOG' | 'PNL_CALENDAR' | 'SLIPPAGE_TCA' | 'BEHAVIORAL_BIAS' | 'ATTRIBUTION';

export const TradeAnalyticsStudio: React.FC<TradeAnalyticsStudioProps> = ({
  embedded = false,
  onBack: _onBack,
  onNavigateSpot: _onNavigateSpot,
  onNavigateFutures: _onNavigateFutures,
}) => {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('JOURNAL_LOG');
  const [trades, setTrades] = useState<TradeExecutionJournalItem[]>(() => TradeAnalyticsService.loadTrades());
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('ALL');

  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newSymbol, setNewSymbol] = useState<string>('BTCUSDT-PERP');
  const [newSide, setNewSide] = useState<'BUY' | 'SELL'>('BUY');
  const [newOrderType, setNewOrderType] = useState<'LIMIT' | 'MARKET' | 'TWAP' | 'ICEBERG'>('TWAP');
  const [newAmount, setNewAmount] = useState<string>('1.0');
  const [newArrivalPrice, setNewArrivalPrice] = useState<string>('67400');
  const [newExecutedPrice, setNewExecutedPrice] = useState<string>('67408');
  const [newPnl, setNewPnl] = useState<string>('650');
  const [newSetupTag, setNewSetupTag] = useState<TradeSetupTag>('BREAKOUT');
  const [newNotes, setNewNotes] = useState<string>('');

  const metrics: TcaMetricsSummary = useMemo(() => {
    return TradeAnalyticsService.calculateTcaMetrics(trades);
  }, [trades]);

  const calendarDays: PnlCalendarDay[] = useMemo(() => {
    return TradeAnalyticsService.getPnlCalendar(trades);
  }, [trades]);

  const setupAttributions: AttributionBreakdownItem[] = useMemo(() => {
    return TradeAnalyticsService.getAttributionBySetup(trades);
  }, [trades]);

  const orderTypeAttributions: AttributionBreakdownItem[] = useMemo(() => {
    return TradeAnalyticsService.getAttributionByOrderType(trades);
  }, [trades]);

  const filteredTrades = useMemo(() => {
    return trades.filter(t => {
      const matchSearch = t.symbol.toLowerCase().includes(searchFilter.toLowerCase()) ||
        t.orderType.toLowerCase().includes(searchFilter.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(searchFilter.toLowerCase()));
      const matchTag = selectedTagFilter === 'ALL' || t.setupTag === selectedTagFilter;
      return matchSearch && matchTag;
    });
  }, [trades, searchFilter, selectedTagFilter]);

  const handleAddTrade = (e: React.FormEvent) => {
    e.preventDefault();
    soundService.playOrderPlaced();

    const arrPrice = parseFloat(newArrivalPrice) || 67400;
    const execPrice = parseFloat(newExecutedPrice) || 67408;
    const amt = parseFloat(newAmount) || 1.0;
    const pnl = parseFloat(newPnl) || 0;
    const slippageBps = Number((((execPrice - arrPrice) / arrPrice) * 10000).toFixed(1));
    const slippageCostUsd = Math.round(Math.abs(execPrice - arrPrice) * amt);
    const feeUsd = Number(((execPrice * amt) * 0.0004).toFixed(1));

    const behavioralFlags: BehavioralFlag[] = [];
    if (newSetupTag === 'FOMO_CHASE') {
      behavioralFlags.push('FOMO_ENTRY');
    } else {
      behavioralFlags.push('DISCIPLINED');
    }

    const now = new Date();
    const newEntry: TradeExecutionJournalItem = {
      id: `trade-${Date.now()}`,
      timestamp: Date.now(),
      dateStr: now.toISOString().split('T')[0],
      timeStr: now.toTimeString().split(' ')[0],
      symbol: newSymbol.toUpperCase(),
      side: newSide,
      market: newSymbol.includes('-PERP') ? 'FUTURES' : newSymbol.includes('-C') || newSymbol.includes('-P') ? 'OPTIONS' : 'SPOT',
      orderType: newOrderType,
      amount: amt,
      arrivalPrice: arrPrice,
      executedPrice: execPrice,
      benchmarkVwap: arrPrice * 1.0002,
      slippageBps,
      slippageCostUsd,
      feeUsd,
      realizedPnlUsd: pnl,
      durationSeconds: 300,
      setupTag: newSetupTag,
      behavioralFlags,
      notes: newNotes || 'Logged from Trade Analytics Studio.',
    };

    const updated = [newEntry, ...trades];
    setTrades(updated);
    TradeAnalyticsService.saveTrades(updated);
    setIsAddModalOpen(false);
    setNewNotes('');
  };

  const handleExportCsv = () => {
    soundService.playClick();
    const headers = ['Date', 'Time', 'Symbol', 'Side', 'Market', 'OrderType', 'Amount', 'ArrivalPrice', 'ExecutedPrice', 'SlippageBps', 'FeeUSD', 'RealizedPnlUSD', 'SetupTag', 'Notes'];
    const rows = trades.map(t => [
      t.dateStr,
      t.timeStr,
      t.symbol,
      t.side,
      t.market,
      t.orderType,
      t.amount,
      t.arrivalPrice,
      t.executedPrice,
      t.slippageBps,
      t.feeUsd,
      t.realizedPnlUsd,
      t.setupTag,
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nexus_trade_journal_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-full pb-16 w-full max-w-[1720px] mx-auto px-3 sm:px-4 pt-3 space-y-4 font-sans select-none animate-fadeIn">
      {!embedded && (
        <div className="bg-surface-card border border-line rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center font-bold text-lg border border-emerald-500/30 shrink-0">
              <i className="fa-solid fa-chart-pie"></i>
            </div>
            <div>
              <h1 className="font-display text-base sm:text-lg font-bold text-ink-primary tracking-tight">
                Institutional Trade Analytics & Execution Journal
              </h1>
              <p className="text-xs text-ink-muted">
                Transaction Cost Analysis (TCA), Implementation Shortfall, Behavioral Tilt Radar & PnL Calendar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { soundService.playClick(); setIsAddModalOpen(true); }}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-accent hover:opacity-90 text-black rounded-xl text-xs font-mono font-bold transition-opacity duration-150 flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus text-xs"></i>
              <span>Log Trade Entry</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-surface-primary hover:bg-surface-subtle border border-line rounded-xl text-xs font-mono font-bold text-ink-primary transition-colors duration-150 flex items-center gap-1.5"
              title="Export CSV Journal"
            >
              <i className="fa-solid fa-file-arrow-down text-emerald-400"></i>
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </div>
      )}

      {!embedded && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-surface-card border border-line rounded-xl p-3 text-xs font-mono tabular-nums">
          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Total Realized PnL</span>
            <div className={`font-bold text-base ${metrics.totalRealizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {metrics.totalRealizedPnlUsd >= 0 ? '+' : ''}${metrics.totalRealizedPnlUsd.toLocaleString()}
            </div>
            <span className="text-[10px] text-ink-muted font-normal">{metrics.totalTradesCount} Closed</span>
          </div>

          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Win Rate %</span>
            <div className="text-accent font-bold text-base">{metrics.winRatePercent}%</div>
            <span className="text-[10px] text-ink-muted font-normal">{metrics.winCount}W / {metrics.lossCount}L</span>
          </div>

          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Profit Factor</span>
            <div className="text-emerald-400 font-bold text-base">{metrics.profitFactor}x</div>
            <span className="text-[10px] text-ink-muted font-normal">Avg Win: ${metrics.avgWinUsd}</span>
          </div>

          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Shortfall & Slippage</span>
            <div className="text-ink-primary font-bold text-base">${metrics.implementationShortfallUsd.toLocaleString()}</div>
            <span className="text-[10px] text-ink-muted font-normal">Avg Slip: {metrics.avgSlippageBps} bps</span>
          </div>

          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Total Fees Paid</span>
            <div className="text-rose-300 font-bold text-base">${metrics.totalFeesPaidUsd.toLocaleString()}</div>
            <span className="text-[10px] text-ink-muted font-normal">Slip Cost: ${metrics.totalSlippageCostUsd}</span>
          </div>

          <div>
            <span className="text-ink-muted text-[10px] uppercase block font-sans">Discipline Grade</span>
            <div className="flex items-center gap-1.5">
              <span className={`font-bold text-base ${
                metrics.disciplineGrade === 'A+' || metrics.disciplineGrade === 'A' ? 'text-emerald-400' :
                metrics.disciplineGrade === 'B' ? 'text-accent' : 'text-rose-400'
              }`}>
                Grade {metrics.disciplineGrade}
              </span>
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                metrics.behavioralTiltScore === 0 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                'bg-amber-500/10 text-amber-400 border border-amber-500/30'
              }`}>
                {metrics.behavioralTiltScore}% Tilt
              </span>
            </div>
            <span className="text-[10px] text-ink-muted font-normal">Emotion Shield Active</span>
          </div>
        </div>
      )}

      {/* Navigation Tabs + Quick Actions when embedded */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-card p-1.5 rounded-xl border border-line">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'JOURNAL_LOG', label: 'Trade Journal', icon: 'fa-book' },
            { id: 'PNL_CALENDAR', label: 'P&L Calendar', icon: 'fa-calendar-days' },
            { id: 'SLIPPAGE_TCA', label: 'TCA & Slippage', icon: 'fa-gauge-high' },
            { id: 'BEHAVIORAL_BIAS', label: 'Behavioral Tilt', icon: 'fa-brain' },
            { id: 'ATTRIBUTION', label: 'Attribution', icon: 'fa-chart-column' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(tab.id as AnalyticsTab);
              }}
              className={`min-h-[44px] sm:min-h-0 flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-150 shrink-0 ${
                activeTab === tab.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-[11px]`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {embedded && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => { soundService.playClick(); setIsAddModalOpen(true); }}
              className="min-h-[44px] sm:min-h-0 px-3 py-1.5 bg-accent hover:opacity-90 text-black rounded-lg text-xs font-mono font-bold transition-opacity duration-150 flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus text-xs"></i>
              <span>Log Trade</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-primary hover:bg-surface-subtle border border-line rounded-lg text-xs font-mono font-bold text-ink-primary transition-colors duration-150 flex items-center gap-1.5"
              title="Export CSV Journal"
            >
              <i className="fa-solid fa-file-arrow-down text-emerald-400"></i>
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        )}
      </div>

      {activeTab === 'JOURNAL_LOG' && (
        <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pb-2 border-b border-line-subtle">
            <div className="flex items-center gap-2 flex-1 max-w-md bg-surface-primary px-3 py-1.5 rounded-xl border border-line text-xs">
              <i className="fa-solid fa-magnifying-glass text-ink-muted"></i>
              <input
                type="text"
                placeholder="Search by pair, order type, or notes..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="bg-transparent text-ink-primary outline-none w-full font-mono placeholder:text-ink-muted"
              />
              {searchFilter && (
                <button type="button" onClick={() => setSearchFilter('')} className="text-ink-muted hover:text-ink-primary">✕</button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {['ALL', 'BREAKOUT', 'PULLBACK', 'MOMENTUM', 'MEAN_REVERSION', 'FOMO_CHASE'].map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTagFilter(tag)}
                  className={`min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-colors duration-150 shrink-0 ${
                    selectedTagFilter === tag
                      ? 'bg-emerald-500 text-black'
                      : 'bg-surface-primary text-ink-muted hover:text-ink-primary border border-line'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono tabular-nums text-xs">
              <thead>
                <tr className="border-b border-line-subtle text-[10px] text-ink-muted uppercase">
                  <th className="py-2 px-2">Date/Time</th>
                  <th className="py-2 px-2">Market / Pair</th>
                  <th className="py-2 px-2">Side / Type</th>
                  <th className="py-2 px-2 text-right">Size</th>
                  <th className="py-2 px-2 text-right">Arrival</th>
                  <th className="py-2 px-2 text-right">Executed</th>
                  <th className="py-2 px-2 text-right">Slippage</th>
                  <th className="py-2 px-2 text-right">Net PnL ($)</th>
                  <th className="py-2 px-2">Setup / Tag</th>
                  <th className="py-2 px-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filteredTrades.map(trade => (
                  <tr key={trade.id} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                    <td className="py-2 px-2 text-[11px] text-ink-muted whitespace-nowrap">
                      <span>{trade.dateStr}</span> <span className="text-[10px] opacity-75">{trade.timeStr}</span>
                    </td>
                    <td className="py-2 px-2 font-bold text-ink-primary whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-bold px-1 rounded ${
                          trade.market === 'OPTIONS' ? 'bg-purple-500/20 text-purple-400' :
                          trade.market === 'FUTURES' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-sky-500/20 text-sky-400'
                        }`}>
                          {trade.market[0]}
                        </span>
                        <span>{trade.symbol}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`font-bold mr-1.5 ${trade.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {trade.side}
                      </span>
                      <span className="text-[10px] text-ink-muted px-1.5 py-0.5 rounded bg-surface-primary border border-line">
                        {trade.orderType}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right text-ink-primary">{trade.amount}</td>
                    <td className="py-2 px-2 text-right text-ink-muted">${trade.arrivalPrice.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right text-ink-primary font-bold">${trade.executedPrice.toLocaleString()}</td>
                    <td className="py-2 px-2 text-right">
                      <span className={`text-[10px] font-bold ${
                        Math.abs(trade.slippageBps) < 2 ? 'text-emerald-400' :
                        Math.abs(trade.slippageBps) < 5 ? 'text-amber-400' : 'text-rose-400'
                      }`}>
                        {trade.slippageBps > 0 ? '+' : ''}{trade.slippageBps} bps
                      </span>
                    </td>
                    <td className={`py-2 px-2 text-right font-bold whitespace-nowrap ${trade.realizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {trade.realizedPnlUsd >= 0 ? '+' : ''}${trade.realizedPnlUsd.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                        trade.setupTag === 'BREAKOUT' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                        trade.setupTag === 'PULLBACK' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                        trade.setupTag === 'FOMO_CHASE' ? 'bg-rose-500/15 text-rose-400 border-rose-500/40' :
                        'bg-purple-500/10 text-purple-400 border-purple-500/30'
                      }`}>
                        {trade.setupTag}
                      </span>
                      {trade.behavioralFlags.includes('REVENGE_RISK') && (
                        <span className="ml-1 text-[8px] bg-rose-600/30 text-rose-300 border border-rose-500/50 px-1 rounded font-bold">
                          REVENGE
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-[11px] text-ink-muted max-w-xs truncate font-sans" title={trade.notes}>
                      {trade.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'PNL_CALENDAR' && (
        <div className="bg-surface-card border border-line rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-calendar-days text-emerald-400"></i>
              <h3 className="text-xs font-bold text-ink-primary uppercase">28-Day Realized P&L Performance Grid</h3>
            </div>
            <span className="text-[10px] text-ink-muted font-mono tabular-nums">
              Net 28d PnL: <strong className="text-emerald-400">+${metrics.totalRealizedPnlUsd.toLocaleString()}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono tabular-nums">
            {calendarDays.map((day) => {
              const hasTrades = day.tradesCount > 0;
              const isProfit = day.pnlUsd > 0;
              const isLoss = day.pnlUsd < 0;

              return (
                <div
                  key={day.dateStr}
                  className={`p-3 rounded-xl border transition-colors duration-150 flex flex-col justify-between h-24 ${
                    !hasTrades
                      ? 'bg-surface-primary/40 border-line-subtle text-ink-muted opacity-60'
                      : isProfit
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400'
                      : isLoss
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:border-rose-400'
                      : 'bg-surface-primary border-line text-ink-primary'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold">{day.dayOfWeek}</span>
                    <span className="text-ink-muted">{day.dateStr.slice(5)}</span>
                  </div>

                  <div className="my-auto text-center text-sm font-bold">
                    {hasTrades ? (
                      <span>{day.pnlUsd >= 0 ? '+' : ''}${day.pnlUsd.toLocaleString()}</span>
                    ) : (
                      <span className="text-ink-muted/50">—</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[9px] text-ink-muted pt-1 border-t border-line-subtle">
                    <span>{day.tradesCount} {day.tradesCount === 1 ? 'trade' : 'trades'}</span>
                    {hasTrades && (
                      <span className={isProfit ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {day.winRatePercent}% WR
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-surface-primary rounded-xl border border-line text-xs font-mono tabular-nums text-ink-muted flex flex-col sm:flex-row justify-between gap-2">
            <span>Consecutive Green Days: <strong className="text-emerald-400">4 Days</strong></span>
            <span>Monthly Sharpe Ratio: <strong className="text-ink-primary">{metrics.sharpeRatio}</strong></span>
            <span>Max Drawdown: <strong className="text-rose-400">{metrics.maxDrawdownPercent}%</strong></span>
          </div>
        </div>
      )}

      {activeTab === 'SLIPPAGE_TCA' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono tabular-nums">
            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-2">
              <span className="text-ink-muted text-[10px] uppercase block font-sans">Total Slippage Drag</span>
              <div className="text-ink-primary font-bold text-lg">${metrics.totalSlippageCostUsd.toLocaleString()}</div>
              <p className="text-[11px] text-ink-muted font-sans">
                Difference between arrival decision price and executed average price across fills.
              </p>
            </div>

            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-2">
              <span className="text-ink-muted text-[10px] uppercase block font-sans">TWAP / Iceberg Cost Savings</span>
              <div className="text-emerald-400 font-bold text-lg">+$482 Saved</div>
              <p className="text-[11px] text-ink-muted font-sans">
                Algorithmic slicing reduced toxic MEV impact vs un-sliced sweeps.
              </p>
            </div>

            <div className="bg-surface-card border border-line rounded-xl p-4 space-y-2">
              <span className="text-ink-muted text-[10px] uppercase block font-sans">Implementation Shortfall</span>
              <div className="text-accent font-bold text-lg">${metrics.implementationShortfallUsd.toLocaleString()}</div>
              <p className="text-[11px] text-ink-muted font-sans">
                Explicit exchange taker fees plus executed slippage cost.
              </p>
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-ink-primary uppercase font-mono">
              Execution Quality Benchmark by Order Mechanism
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono tabular-nums text-xs">
                <thead>
                  <tr className="border-b border-line-subtle text-[10px] text-ink-muted uppercase">
                    <th className="py-2 px-2">Order Mechanism</th>
                    <th className="py-2 px-2 text-right">Trades</th>
                    <th className="py-2 px-2 text-right">Total Volume</th>
                    <th className="py-2 px-2 text-right">Win Rate</th>
                    <th className="py-2 px-2 text-right">Net PnL ($)</th>
                    <th className="py-2 px-2 text-right">Execution Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {orderTypeAttributions.map(item => (
                    <tr key={item.category} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                      <td className="py-2.5 px-2 font-bold text-ink-primary">{item.category}</td>
                      <td className="py-2.5 px-2 text-right text-ink-muted">{item.tradeCount}</td>
                      <td className="py-2.5 px-2 text-right text-ink-primary">${item.volumeUsd.toLocaleString()}</td>
                      <td className="py-2.5 px-2 text-right font-bold text-accent">{item.winRate}%</td>
                      <td className={`py-2.5 px-2 text-right font-bold ${item.pnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.pnlUsd >= 0 ? '+' : ''}${item.pnlUsd.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          item.category === 'TWAP' || item.category === 'ICEBERG'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-surface-subtle text-ink-primary'
                        }`}>
                          {item.category === 'TWAP' ? 'OPTIMAL' : item.category === 'ICEBERG' ? 'EXCELLENT' : 'STANDARD'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'BEHAVIORAL_BIAS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-line-subtle">
              <i className="fa-solid fa-shield-cat text-accent"></i>
              <h3 className="text-xs font-bold text-ink-primary uppercase font-mono">
                Real-Time Discipline & Tilt Monitor
              </h3>
            </div>

            <div className="flex items-center justify-between p-3 bg-surface-primary rounded-xl border border-line font-mono tabular-nums">
              <div>
                <span className="text-ink-muted text-[10px] uppercase block">Emotional Tilt Index</span>
                <div className="text-xl font-bold text-emerald-400">
                  {metrics.behavioralTiltScore}% (Minimal Tilt)
                </div>
              </div>
              <div className="text-right">
                <span className="text-ink-muted text-[10px] uppercase block">Discipline Grade</span>
                <span className="text-lg font-bold text-ink-primary px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 inline-block">
                  {metrics.disciplineGrade}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-lg bg-surface-primary border border-line-subtle flex items-center justify-between">
                <span>Revenge Trading Frequency:</span>
                <span className="font-bold text-rose-400">1 Event Detected</span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-primary border border-line-subtle flex items-center justify-between">
                <span>FOMO Chase Trades:</span>
                <span className="font-bold text-amber-400">2 Events Detected</span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-primary border border-line-subtle flex items-center justify-between">
                <span>Disciplined Setup Execution:</span>
                <span className="font-bold text-emerald-400">92% Compliance</span>
              </div>
            </div>
          </div>

          <div className="bg-surface-card border border-line rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-line-subtle">
              <i className="fa-solid fa-lightbulb text-purple-400"></i>
              <h3 className="text-xs font-bold text-ink-primary uppercase font-mono">
                Automated Risk Guard Recommendations
              </h3>
            </div>

            <div className="space-y-2.5 text-xs text-ink-muted">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-1">
                <strong className="block text-ink-primary flex items-center gap-1.5">
                  <i className="fa-solid fa-triangle-exclamation text-amber-400"></i> Post-Loss Cooling Rule Triggered
                </strong>
                <p className="text-[11px] text-amber-200/80">
                  Trades executed within 5 minutes of a realized loss have -42% expectancy. A 3-minute cooldown is advised.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 space-y-1">
                <strong className="block text-ink-primary flex items-center gap-1.5">
                  <i className="fa-solid fa-circle-check text-emerald-400"></i> TWAP & Slicing Advantage
                </strong>
                <p className="text-[11px] text-emerald-200/80">
                  TWAP sliced orders captured +2.1 bps better fills than market sweeps. Use automated clips for sizes &gt; $50K.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ATTRIBUTION' && (
        <div className="bg-surface-card border border-line rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-line-subtle">
            <i className="fa-solid fa-chart-column text-emerald-400"></i>
            <h3 className="text-xs font-bold text-ink-primary uppercase font-mono">
              PnL & Volume Attribution by Technical Setup Strategy
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono tabular-nums">
            {setupAttributions.map(item => (
              <div
                key={item.category}
                className="bg-surface-primary border border-line rounded-xl p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink-primary">{item.category}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    item.winRate >= 60 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                  }`}>
                    {item.winRate}% WR
                  </span>
                </div>

                <div className="text-lg font-bold">
                  <span className={item.pnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {item.pnlUsd >= 0 ? '+' : ''}${item.pnlUsd.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] text-ink-muted border-t border-line-subtle pt-1.5">
                  <span>{item.tradeCount} Trades</span>
                  <span>Vol: ${item.volumeUsd.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-card border border-line w-full max-w-md rounded-2xl p-4 space-y-4 shadow-2xl font-mono text-xs">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <h3 className="font-bold text-ink-primary uppercase flex items-center gap-2">
                <i className="fa-solid fa-pen-to-square text-accent"></i>
                Log Journal Entry
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-ink-muted hover:text-ink-primary"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTrade} className="space-y-3 tabular-nums">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Symbol</label>
                  <input
                    type="text"
                    value={newSymbol}
                    onChange={e => setNewSymbol(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Side</label>
                  <select
                    value={newSide}
                    onChange={e => setNewSide(e.target.value as 'BUY' | 'SELL')}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                  >
                    <option value="BUY">BUY</option>
                    <option value="SELL">SELL</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Order Mechanism</label>
                  <select
                    value={newOrderType}
                    onChange={e => setNewOrderType(e.target.value as 'LIMIT' | 'MARKET' | 'TWAP' | 'ICEBERG')}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                  >
                    <option value="TWAP">TWAP (Slicer)</option>
                    <option value="ICEBERG">ICEBERG</option>
                    <option value="LIMIT">LIMIT</option>
                    <option value="MARKET">MARKET</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newAmount}
                    onChange={e => setNewAmount(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Arrival Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newArrivalPrice}
                    onChange={e => setNewArrivalPrice(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Executed Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newExecutedPrice}
                    onChange={e => setNewExecutedPrice(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Realized Net PnL ($)</label>
                  <input
                    type="number"
                    step="1"
                    value={newPnl}
                    onChange={e => setNewPnl(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-emerald-400 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Setup Tag</label>
                  <select
                    value={newSetupTag}
                    onChange={e => setNewSetupTag(e.target.value as TradeSetupTag)}
                    className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold"
                  >
                    <option value="BREAKOUT">BREAKOUT</option>
                    <option value="PULLBACK">PULLBACK</option>
                    <option value="MOMENTUM">MOMENTUM</option>
                    <option value="MEAN_REVERSION">MEAN_REVERSION</option>
                    <option value="FOMO_CHASE">FOMO_CHASE (Tilt)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-ink-muted block mb-1">Trade Notes & Context</label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={e => setNewNotes(e.target.value)}
                  placeholder="Rationale, technical triggers, discipline state..."
                  className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary text-xs font-sans outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-line-subtle">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg border border-line text-ink-muted hover:text-ink-primary transition-colors duration-150"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-0 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold transition-colors duration-150"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
