import React, { useEffect, useMemo, useState } from 'react';
import {
  CentralBankId,
  CentralBankMeetingNode,
  CrossAssetSensitivityRow,
  MacroDatastreamState,
  StarMineFactorScoreRow,
  WecoEconomicRelease,
} from '@/types';
import { macroDatastreamService } from '@/services/quant/macroDatastreamService';
import { exportService } from '@/services/system/exportService';
import { soundService } from '@/services/system/soundService';
import { DataBlotterTable, DataBlotterColumn } from '@/components/common/StudioPrimitives';

interface MacroDatastreamStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

type StudioSubTab = 'WECO_RATES' | 'STARMINE_FACTORS' | 'REGIME_BETA';

const formatPrintVal = (val: number, unit: string): string => {
  if (unit === 'K') return `${Math.round(val)}K`;
  if (unit === 'idx') return val.toFixed(1);
  return `${val > 0 && unit === '%' && Math.abs(val) < 1.5 ? '+' : ''}${val.toFixed(2)}${unit}`;
};

export const MacroDatastreamStudio: React.FC<MacroDatastreamStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<MacroDatastreamState>(() => macroDatastreamService.getState());
  const [subTab, setSubTab] = useState<StudioSubTab>('WECO_RATES');
  const [regionFilter, setRegionFilter] = useState<'ALL' | WecoEconomicRelease['region']>('ALL');
  const [hoverCurveIdx, setHoverCurveIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    return macroDatastreamService.subscribe((next) => setState(next));
  }, []);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const filteredReleases = useMemo(() => {
    if (regionFilter === 'ALL') return state.wecoReleases;
    return state.wecoReleases.filter((r) => r.region === regionFilter);
  }, [state.wecoReleases, regionFilter]);

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Indicator',
      'Region',
      'Date',
      'Consensus',
      'Actual',
      'Prior',
      'Surprise Z-Score',
      'Bias',
    ];
    const rows = state.wecoReleases.map((r) => [
      r.id,
      r.indicator,
      r.region,
      r.releaseDate,
      r.consensus,
      r.actual,
      r.prior,
      r.surpriseZScore,
      r.bias,
    ]);
    exportService.exportToCsv(`macro-weco-${state.activeCentralBank.toLowerCase()}`, headers, rows);
    soundService.playChime();
    showNotice('Exported WECO macroeconomic release surprises to CSV.');
  };

  const handleExportJson = () => {
    exportService.exportToJson(`macro-datastream-starmine`, state);
    soundService.playChime();
    showNotice('Exported Datastream & StarMine snapshot to JSON.');
  };

  const handleCopyFix = async () => {
    const topOverweights = state.starMineFactors.slice(0, 5).map((row, idx) => ({
      id: `STARMINE-${row.symbol}-${idx}`,
      symbol: row.symbol,
      side: row.signalTilt === 'UNDERWEIGHT' ? 'SELL' : 'BUY',
      qty: row.compositeAlphaRank,
      price: row.valueMomentumScore,
      broker: `STARMINE_${state.macroRegime}`,
    }));
    const ok = await exportService.copyFixLogToClipboard(topOverweights);
    soundService.playChime();
    showNotice(
      ok
        ? 'Copied StarMine overweight basket orders as FIX 4.4 drop-copy.'
        : 'Prepared StarMine FIX order signals.'
    );
  };

  const wecoColumns: DataBlotterColumn<WecoEconomicRelease>[] = [
    {
      key: 'indicator',
      header: 'Economic Release',
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-sans font-medium text-ink-primary">{r.indicator}</span>
          <span className="text-[10px] font-mono text-ink-muted">
            {r.region} · {r.releaseDate}
          </span>
        </div>
      ),
    },
    {
      key: 'consensus',
      header: 'Consensus',
      align: 'right',
      numeric: true,
      render: (r) => <span className="text-ink-secondary">{formatPrintVal(r.consensus, r.unit)}</span>,
    },
    {
      key: 'actual',
      header: 'Actual',
      align: 'right',
      numeric: true,
      render: (r) => <span className="text-ink-primary font-semibold">{formatPrintVal(r.actual, r.unit)}</span>,
    },
    {
      key: 'zscore',
      header: 'Surprise Z',
      align: 'right',
      numeric: true,
      render: (r) => (
        <span
          className={`font-semibold ${
            r.bias === 'HAWKISH'
              ? 'text-rose-400'
              : r.bias === 'DOVISH'
              ? 'text-emerald-400'
              : 'text-ink-secondary'
          }`}
        >
          {r.surpriseZScore > 0 ? '+' : ''}
          {r.surpriseZScore.toFixed(2)}σ · {r.bias}
        </span>
      ),
    },
    {
      key: 'simulate',
      header: 'Shock Print',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1 font-mono">
          <button
            type="button"
            onClick={() => macroDatastreamService.adjustReleasePrint(r.id, -1.0)}
            className="min-h-[36px] sm:min-h-0 px-2 py-0.5 rounded bg-surface-primary border border-line hover:border-emerald-400 text-emerald-400 text-[11px] whitespace-nowrap"
          >
            -1σ
          </button>
          <button
            type="button"
            onClick={() => macroDatastreamService.adjustReleasePrint(r.id, 1.0)}
            className="min-h-[36px] sm:min-h-0 px-2 py-0.5 rounded bg-surface-primary border border-line hover:border-rose-400 text-rose-400 text-[11px] whitespace-nowrap"
          >
            +1σ
          </button>
        </div>
      ),
    },
  ];

  const meetingColumns: DataBlotterColumn<CentralBankMeetingNode>[] = [
    {
      key: 'date',
      header: 'Meeting',
      render: (m) => <span className="font-mono font-semibold text-ink-primary">{m.meetingDate}</span>,
    },
    {
      key: 'implied',
      header: 'Implied Rate',
      align: 'right',
      numeric: true,
      render: (m) => <span className="text-accent font-semibold">{m.impliedRatePct.toFixed(2)}%</span>,
    },
    {
      key: 'cut',
      header: 'Cut Prob',
      align: 'right',
      numeric: true,
      render: (m) => <span className="text-emerald-400">{m.cutProbPct}%</span>,
    },
    {
      key: 'pause',
      header: 'Hold Prob',
      align: 'right',
      numeric: true,
      render: (m) => <span className="text-ink-secondary">{m.pauseProbPct}%</span>,
    },
    {
      key: 'hike',
      header: 'Hike Prob',
      align: 'right',
      numeric: true,
      render: (m) => <span className="text-rose-400">{m.hikeProbPct}%</span>,
    },
    {
      key: 'cum',
      header: 'Cum. Move',
      align: 'right',
      numeric: true,
      render: (m) => (
        <span className={m.cumulativeChangeBps <= 0 ? 'text-emerald-400' : 'text-rose-400'}>
          {m.cumulativeChangeBps > 0 ? '+' : ''}
          {m.cumulativeChangeBps} bps
        </span>
      ),
    },
  ];

  const starMineColumns: DataBlotterColumn<StarMineFactorScoreRow>[] = [
    {
      key: 'asset',
      header: 'Asset',
      render: (row) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-ink-primary">{row.symbol}</span>
            {onNavigateSpot && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateSpot(row.symbol);
                }}
                className="text-[10px] font-sans text-accent hover:underline whitespace-nowrap shrink-0"
              >
                Spot
              </button>
            )}
          </div>
          <span className="text-[10px] font-sans text-ink-muted">
            {row.name} · {row.sector}
          </span>
        </div>
      ),
    },
    {
      key: 'valMom',
      header: 'Value-Momentum',
      align: 'right',
      numeric: true,
      render: (row) => (
        <span className={row.valueMomentumScore >= 80 ? 'text-emerald-400 font-semibold' : 'text-ink-primary'}>
          {row.valueMomentumScore} / 100
        </span>
      ),
    },
    {
      key: 'squeeze',
      header: 'Short Squeeze',
      align: 'right',
      numeric: true,
      render: (row) => (
        <span className={row.shortSqueezeScore >= 70 ? 'text-amber-400 font-semibold' : 'text-ink-secondary'}>
          {row.shortSqueezeScore} · {row.borrowUtilizationPct.toFixed(1)}% util
        </span>
      ),
    },
    {
      key: 'credit',
      header: 'Credit Default Risk',
      align: 'right',
      numeric: true,
      render: (row) => (
        <span className={row.creditRiskScore <= 22 ? 'text-emerald-400' : row.creditRiskScore >= 40 ? 'text-rose-400' : 'text-amber-400'}>
          {row.creditRiskScore} / 100
        </span>
      ),
    },
    {
      key: 'quality',
      header: 'Earnings / Fee Quality',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-sky-400 font-semibold">{row.earningsQualityScore}</span>,
    },
    {
      key: 'composite',
      header: 'Composite Rank',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-ink-primary font-semibold">{row.compositeAlphaRank}</span>,
    },
    {
      key: 'tilt',
      header: 'Factor Signal',
      align: 'right',
      render: (row) => (
        <span
          className={`font-mono text-[11px] font-semibold ${
            row.signalTilt === 'STRONG_OVERWEIGHT'
              ? 'text-emerald-400'
              : row.signalTilt === 'OVERWEIGHT'
              ? 'text-sky-400'
              : row.signalTilt === 'UNDERWEIGHT'
              ? 'text-rose-400'
              : 'text-ink-muted'
          }`}
        >
          {row.signalTilt.replace('_', ' ')}
        </span>
      ),
    },
  ];

  const betaColumns: DataBlotterColumn<CrossAssetSensitivityRow>[] = [
    {
      key: 'asset',
      header: 'Instrument',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold text-ink-primary">{row.symbol}</span>
          <span className="text-[11px] font-sans text-ink-muted">{row.name}</span>
        </div>
      ),
    },
    {
      key: 'spot',
      header: 'Mark Price',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-ink-primary">{row.spotPriceLabel}</span>,
    },
    {
      key: 'b2y',
      header: '2Y Yield β',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-rose-400">{row.beta2yYield.toFixed(2)}</span>,
    },
    {
      key: 'b10y',
      header: '10Y Yield β',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-rose-400">{row.beta10yYield.toFixed(2)}</span>,
    },
    {
      key: 'bfed',
      header: 'Fed Liq. β',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-emerald-400">+{row.betaFedLiquidity.toFixed(2)}</span>,
    },
    {
      key: 'corr',
      header: 'ρ (2Y UST)',
      align: 'right',
      numeric: true,
      render: (row) => <span className="text-ink-secondary">{row.corr2yTreasury.toFixed(2)}</span>,
    },
    {
      key: 'shock',
      header: 'Implied Print Impact',
      align: 'right',
      numeric: true,
      render: (row) => (
        <span className={row.expectedShockMovePct >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
          {row.expectedShockMovePct >= 0 ? '+' : ''}
          {row.expectedShockMovePct.toFixed(2)}%
        </span>
      ),
    },
  ];

  // Forward Swap Rate Curve SVG Geometry
  const rateChartGeo = useMemo(() => {
    const width = 640;
    const height = 210;
    const padL = 46;
    const padR = 22;
    const padT = 18;
    const padB = 30;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const pts = state.forwardSwapCurve;
    const yields = pts.map((p) => p.impliedYieldPct);
    const minY = Math.max(0, Math.min(...yields) - 0.35);
    const maxY = Math.max(...yields) + 0.35;
    const span = Math.max(0.2, maxY - minY);

    const toCoord = (idx: number, yVal: number) => {
      const x = padL + (idx / Math.max(1, pts.length - 1)) * plotW;
      const y = padT + ((maxY - yVal) / span) * plotH;
      return { x, y };
    };

    const polyline = pts
      .map((p, i) => {
        const { x, y } = toCoord(i, p.impliedYieldPct);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return { width, height, padL, padR, padT, padB, plotW, plotH, minY, maxY, toCoord, polyline };
  }, [state.forwardSwapCurve]);

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col select-none overflow-hidden">
      {toast && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated text-emerald-400 font-mono tabular-nums text-xs px-4 py-2.5 rounded-lg shadow-xl border border-emerald-500/40 flex items-center gap-3">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-ink-muted hover:text-ink-primary whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Standalone Header */}
      {!embedded && (
        <header className="shrink-0 border-b border-line-subtle bg-surface-elevated px-4 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-base text-ink-primary tracking-tight text-balance">
              Macroeconomic Datastream, Central Bank Rates & StarMine Alpha Studio
            </h1>
            <p className="text-[11px] text-ink-muted mt-0.5">
              WECO Release Surprises · FOMC / ECB / BOJ Implied Policy Curves · StarMine Factor Scoring Matrix
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-surface-card border border-line text-accent hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                ONE Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
              >
                Markets
              </button>
            )}
          </div>
        </header>
      )}

      {/* Control & Policy Calibration Bar */}
      <div className="shrink-0 bg-surface-elevated/60 border-b border-line-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {/* Central Bank Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-ink-muted whitespace-nowrap">Central Bank</span>
            <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5">
              {(['FOMC', 'ECB', 'BOJ'] as CentralBankId[]).map((bank) => (
                <button
                  key={bank}
                  type="button"
                  onClick={() => macroDatastreamService.setCentralBank(bank)}
                  className={`min-h-[40px] sm:min-h-0 px-3 py-1 text-xs font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    state.activeCentralBank === bank
                      ? 'bg-accent text-black font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {bank}
                </button>
              ))}
            </div>
          </div>

          {/* Macro Release Shock Injector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-ink-muted whitespace-nowrap">Simulate Shock</span>
            <button
              type="button"
              onClick={() => {
                macroDatastreamService.applyMacroShock('HAWKISH_CPI');
                showNotice('Applied +2.5σ Hawkish CPI Surprise across FedWatch & StarMine factors.');
              }}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-card border border-line hover:border-rose-400 text-rose-300 text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              Hawkish CPI (+2.5σ)
            </button>
            <button
              type="button"
              onClick={() => {
                macroDatastreamService.applyMacroShock('DOVISH_NFP');
                showNotice('Applied -2.3σ Dovish Payrolls Shock; rate-cut pricing accelerated.');
              }}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-card border border-line hover:border-emerald-400 text-emerald-300 text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              Dovish NFP (-2.3σ)
            </button>
            <button
              type="button"
              onClick={() => {
                macroDatastreamService.applyMacroShock('STAGFLATION_PMI');
                showNotice('Applied Stagflation Shock (PMI contraction + sticky CPI).');
              }}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-card border border-line hover:border-amber-400 text-amber-300 text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              Stagflation
            </button>
          </div>
        </div>

        {/* Reset & Export Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              macroDatastreamService.resetBaseline();
              showNotice('Restored baseline macroeconomic prints and rate trajectories.');
            }}
            className="min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
          >
            Reset
          </button>
          <div className="flex items-center border border-line rounded-lg overflow-hidden text-[11px] font-mono">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 bg-surface-card hover:bg-surface-subtle border-l border-line text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={handleCopyFix}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 bg-surface-card hover:bg-surface-subtle border-l border-line text-accent whitespace-nowrap shrink-0"
            >
              FIX
            </button>
          </div>
        </div>
      </div>

      {/* Inline KPI Strip + Sub-Tabs */}
      <div className="shrink-0 px-4 py-2.5 border-b border-line-subtle bg-surface-primary flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center divide-x divide-line-subtle overflow-x-auto no-scrollbar font-mono tabular-nums">
          <div className="pr-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">Global Macro Regime</span>
            <span className="text-sm font-semibold text-accent">{state.regimeLabel}</span>
          </div>
          <div className="px-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">
              {state.activeCentralBank} Policy / 1Y Implied
            </span>
            <span className="text-sm font-semibold text-ink-primary">
              {state.currentPolicyRatePct.toFixed(2)}% →{' '}
              <span className="text-sky-400">{state.terminalImpliedRatePct.toFixed(2)}%</span>
            </span>
          </div>
          <div className="px-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">
              Inflation / Growth Impulse
            </span>
            <span className="text-sm font-semibold">
              <span className={state.inflationImpulseScore > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {state.inflationImpulseScore > 0 ? '+' : ''}
                {state.inflationImpulseScore.toFixed(2)}σ
              </span>
              <span className="text-ink-muted mx-1">/</span>
              <span className={state.growthImpulseScore >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {state.growthImpulseScore > 0 ? '+' : ''}
                {state.growthImpulseScore.toFixed(2)}σ
              </span>
            </span>
          </div>
          <div className="pl-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">
              Crypto Fed Liq. Beta
            </span>
            <span className="text-sm font-semibold text-emerald-400">+{state.cryptoLiquidityBeta.toFixed(2)}</span>
          </div>
        </div>

        <nav className="flex items-center gap-1 bg-surface-elevated border border-line-subtle rounded-lg p-0.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'WECO_RATES', label: 'WECO & Central Bank Rates' },
              { id: 'STARMINE_FACTORS', label: 'StarMine Alpha Factors' },
              { id: 'REGIME_BETA', label: 'Macro Regime & Cross-Asset Beta' },
            ] as { id: StudioSubTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setSubTab(tab.id);
              }}
              className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs rounded-md whitespace-nowrap shrink-0 transition-colors ${
                subTab === tab.id
                  ? 'bg-surface-card text-ink-primary font-semibold border border-line'
                  : 'text-ink-muted hover:text-ink-primary font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-4">
        {subTab === 'WECO_RATES' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left: WECO Surprises */}
            <section className="xl:col-span-6 bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    World Economic Calendar (WECO) Surprises
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Z = (Actual - Consensus) / σ · Adjust prints to re-price implied policy paths
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {(['ALL', 'US', 'EUR', 'JPY'] as const).map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setRegionFilter(reg)}
                      className={`px-2 py-1 text-[11px] font-mono rounded border whitespace-nowrap ${
                        regionFilter === reg
                          ? 'bg-accent-soft border-accent text-ink-primary font-semibold'
                          : 'bg-surface-primary border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              </div>
              <DataBlotterTable
                columns={wecoColumns}
                rows={filteredReleases}
                getRowKey={(r) => r.id}
              />
            </section>

            {/* Right: Forward Swap Curve + Meeting Probability Tree */}
            <div className="xl:col-span-6 space-y-4">
              <section className="bg-surface-card border border-line rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <h2 className="text-xs font-semibold text-ink-primary">
                      {state.policyRateLabel} Forward Strip
                    </h2>
                    <p className="text-[11px] text-ink-muted font-mono tabular-nums">
                      Next Meeting: {state.nextMeetingDays} Days · Spot {state.currentPolicyRatePct.toFixed(2)}% → 1Y{' '}
                      {state.terminalImpliedRatePct.toFixed(2)}%
                    </p>
                  </div>
                  {hoverCurveIdx !== null && state.forwardSwapCurve[hoverCurveIdx] && (
                    <span className="text-xs font-mono tabular-nums text-accent font-semibold">
                      {state.forwardSwapCurve[hoverCurveIdx].tenor}:{' '}
                      {state.forwardSwapCurve[hoverCurveIdx].impliedYieldPct.toFixed(2)}% (
                      {state.forwardSwapCurve[hoverCurveIdx].spotSpreadBps > 0 ? '+' : ''}
                      {state.forwardSwapCurve[hoverCurveIdx].spotSpreadBps} bps)
                    </span>
                  )}
                </div>

                <svg
                  viewBox={`0 0 ${rateChartGeo.width} ${rateChartGeo.height}`}
                  className="w-full h-auto overflow-visible"
                  onMouseLeave={() => setHoverCurveIdx(null)}
                >
                  {[0, 0.33, 0.66, 1].map((frac, idx) => {
                    const yVal = rateChartGeo.minY + frac * (rateChartGeo.maxY - rateChartGeo.minY);
                    const y = rateChartGeo.padT + (1 - frac) * rateChartGeo.plotH;
                    return (
                      <g key={idx}>
                        <line
                          x1={rateChartGeo.padL}
                          x2={rateChartGeo.width - rateChartGeo.padR}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          className="text-line-subtle"
                          strokeDasharray="3 3"
                          strokeWidth={1}
                        />
                        <text
                          x={rateChartGeo.padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-current text-ink-muted text-[10px] font-mono tabular-nums"
                        >
                          {yVal.toFixed(2)}%
                        </text>
                      </g>
                    );
                  })}

                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    points={rateChartGeo.polyline}
                  />

                  {state.forwardSwapCurve.map((pt, i) => {
                    const { x, y } = rateChartGeo.toCoord(i, pt.impliedYieldPct);
                    return (
                      <g key={pt.tenor} onMouseEnter={() => setHoverCurveIdx(i)}>
                        <circle
                          cx={x}
                          cy={y}
                          r={hoverCurveIdx === i ? 5.5 : 4}
                          fill={hoverCurveIdx === i ? '#f0b90b' : '#38bdf8'}
                          className="cursor-pointer"
                        />
                        <text
                          x={x}
                          y={rateChartGeo.height - 8}
                          textAnchor="middle"
                          className="fill-current text-ink-muted text-[10px] font-mono"
                        >
                          {pt.tenor}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </section>

              <section className="bg-surface-card border border-line rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-primary">
                    {state.activeCentralBank} Meeting-by-Meeting Implied Probabilities
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                    8-Meeting Forward Horizon
                  </span>
                </div>
                <DataBlotterTable
                  columns={meetingColumns}
                  rows={state.meetingProbabilities}
                  getRowKey={(m) => `${state.activeCentralBank}-${m.meetingIndex}`}
                />
              </section>
            </div>
          </div>
        )}

        {subTab === 'STARMINE_FACTORS' && (
          <section className="bg-surface-card border border-line rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-ink-primary">
                  StarMine Quantitative Factor Scoring Matrix (1–100 Percentile Ranks)
                </h2>
                <p className="text-[11px] text-ink-muted">
                  Multi-factor synthesis across Value-Momentum, Short Squeeze Borrow Demand, Credit Risk & Fee Quality under active {state.regimeLabel} tilt
                </p>
              </div>
              <span className="text-[11px] font-mono text-accent">
                Tilt: {state.allocationTilt}
              </span>
            </div>
            <DataBlotterTable
              columns={starMineColumns}
              rows={state.starMineFactors}
              getRowKey={(row) => row.symbol}
            />
          </section>
        )}

        {subTab === 'REGIME_BETA' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* 2x2 Macro Regime Quadrant Matrix */}
            <section className="xl:col-span-5 bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between">
              <div>
                <h2 className="text-xs font-semibold text-ink-primary">
                  Macro Regime Classifier (Growth vs. Inflation Impulse)
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Active State: <span className="text-accent font-semibold">{state.regimeLabel}</span> · {state.allocationTilt}
                </p>
              </div>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                {(
                  [
                    {
                      id: 'STAGFLATION',
                      title: 'Stagflation',
                      desc: 'Growth < 0 · Inflation ↑',
                      tilt: 'USD Cash, BUIDL, Gold',
                    },
                    {
                      id: 'REFLATION',
                      title: 'Reflation',
                      desc: 'Growth > 0 · Inflation ↑',
                      tilt: 'BTC, Real Assets, Carry',
                    },
                    {
                      id: 'DEFLATIONARY_CONTRACTION',
                      title: 'Deflationary Slowdown',
                      desc: 'Growth < 0 · Inflation ↓',
                      tilt: 'Duration, Rate Hedges',
                    },
                    {
                      id: 'GOLDILOCKS',
                      title: 'Goldilocks',
                      desc: 'Growth > 0 · Inflation ↓',
                      tilt: 'High-Beta Crypto, Equities',
                    },
                  ] as const
                ).map((q) => {
                  const isCurrent = state.macroRegime === q.id;
                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-lg border transition-colors ${
                        isCurrent
                          ? 'bg-accent-soft/50 border-accent text-ink-primary'
                          : 'bg-surface-primary border-line-subtle text-ink-muted'
                      }`}
                    >
                      <div className="font-semibold text-ink-primary flex items-center justify-between">
                        <span>{q.title}</span>
                        {isCurrent && <span className="text-[10px] font-mono text-accent">ACTIVE</span>}
                      </div>
                      <div className="text-[11px] font-mono mt-1">{q.desc}</div>
                      <div className="text-[11px] mt-1.5 text-ink-secondary">{q.tilt}</div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-line-subtle text-[11px] font-mono tabular-nums text-ink-muted flex items-center justify-between gap-2">
                <span className="truncate">{state.shockHistory[0]?.message}</span>
              </div>
            </section>

            {/* Cross-Asset Yield & Fed Liquidity Sensitivity Regressions */}
            <section className="xl:col-span-7 bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    Cross-Asset Macro Sensitivity & Treasury Yield Beta
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Empirical elasticities to 2Y/10Y Treasury yield shocks and Fed Balance Sheet expansion
                  </p>
                </div>
              </div>
              <DataBlotterTable
                columns={betaColumns}
                rows={state.crossAssetSensitivities}
                getRowKey={(row) => row.symbol}
              />
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
