import React, { useState, useEffect, useMemo } from 'react';
import {
  AladdinAssetHolding,
  AladdinLiquidityState,
  AladdinStressRegime,
  AlmgrenChrissMode,
  AlmMaturityBucket,
  WaterfallLiquidationStep,
} from '@/types';
import { aladdinLiquidityService } from '@/services/quant/aladdinLiquidityService';
import { exportService } from '@/services/system/exportService';
import { soundService } from '@/services/system/soundService';
import { DataBlotterTable, DataBlotterColumn } from '@/components/common/StudioPrimitives';

interface AladdinLiquidityStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

type StudioSubTab = 'BUCKETS' | 'TRAJECTORY' | 'ALM_STRESS';

const formatUsdCompact = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};

const TIER_LABEL: Record<AladdinAssetHolding['tier'], string> = {
  TIER_1: 'T1 · <= 1D',
  TIER_2: 'T2 · 2-5D',
  TIER_3: 'T3 · 6-30D',
  TIER_4: 'T4 · > 30D',
};

const TIER_TEXT_COLOR: Record<AladdinAssetHolding['tier'], string> = {
  TIER_1: 'text-emerald-400',
  TIER_2: 'text-sky-400',
  TIER_3: 'text-amber-400',
  TIER_4: 'text-rose-400',
};

export const AladdinLiquidityStudio: React.FC<AladdinLiquidityStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<AladdinLiquidityState>(() => aladdinLiquidityService.getState());
  const [subTab, setSubTab] = useState<StudioSubTab>('BUCKETS');
  const [tierFilter, setTierFilter] = useState<'ALL' | AladdinAssetHolding['tier']>('ALL');
  const [hoverPointIdx, setHoverPointIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    return aladdinLiquidityService.subscribe((next) => setState(next));
  }, []);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const filteredHoldings = useMemo(() => {
    if (tierFilter === 'ALL') return state.holdings;
    return state.holdings.filter((h) => h.tier === tierFilter);
  }, [state.holdings, tierFilter]);

  const activeProfile = useMemo(
    () =>
      state.trajectoryProfiles.find((p) => p.mode === state.selectedTrajectoryMode) ||
      state.trajectoryProfiles[1],
    [state.trajectoryProfiles, state.selectedTrajectoryMode]
  );

  const handleRunWaterfall = () => {
    const res = aladdinLiquidityService.executePeckingOrderWaterfall();
    showNotice(
      `Executed 48h waterfall: raised ${formatUsdCompact(res.raisedUsd)} at ${res.avgImpactBps.toFixed(1)} bps weighted impact.`
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'Asset ID',
      'Symbol',
      'Tier',
      'Notional USD',
      'Effective ADV USD',
      'Days to Liquidate',
      'Spread (bps)',
      'Est Impact (bps)',
      'Est Impact ($)',
    ];
    const rows = state.holdings.map((h) => [
      h.id,
      h.symbol,
      h.tier,
      h.notionalUsd,
      Math.round(h.effectiveAdvUsd),
      h.daysToLiquidate,
      h.bidAskSpreadBps,
      h.expectedImpactBps,
      h.expectedImpactUsd,
    ]);
    exportService.exportToCsv(`aladdin-liquidity-${state.advCapPct}adv`, headers, rows);
    soundService.playChime();
    showNotice('Exported ADV liquidity horizon report to CSV.');
  };

  const handleExportJson = () => {
    exportService.exportToJson(`aladdin-liquidity-snapshot`, state);
    soundService.playChime();
    showNotice('Exported structured Aladdin liquidity snapshot to JSON.');
  };

  const handleCopyFix = async () => {
    const records = state.waterfallPlan.map((step) => ({
      id: `AL-${step.assetId}-${step.rank}`,
      symbol: step.symbol.includes('USDT') ? step.symbol : `${step.symbol}USDT`,
      side: 'SELL',
      qty: Number((step.drawnUsd / 100).toFixed(2)),
      price: 100,
      broker: 'ALADDIN_WATERFALL',
    }));
    const ok = await exportService.copyFixLogToClipboard(records);
    soundService.playChime();
    showNotice(
      ok
        ? 'Copied FIX 4.4 liquidation waterfall drop-copy to clipboard.'
        : 'FIX drop-copy formatting prepared.'
    );
  };

  const holdingColumns: DataBlotterColumn<AladdinAssetHolding>[] = [
    {
      key: 'symbol',
      header: 'Asset',
      render: (h) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-ink-primary">{h.symbol}</span>
            {onNavigateSpot && h.symbol.endsWith('USDT') && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateSpot(h.symbol);
                }}
                className="text-[10px] font-sans text-accent hover:underline whitespace-nowrap shrink-0"
              >
                Spot
              </button>
            )}
          </div>
          <span className="text-[11px] font-sans text-ink-muted truncate max-w-[210px]">
            {h.name}
          </span>
        </div>
      ),
    },
    {
      key: 'tier',
      header: 'Horizon Tier',
      render: (h) => (
        <span className={`font-mono tabular-nums text-[11px] font-semibold ${TIER_TEXT_COLOR[h.tier]}`}>
          {TIER_LABEL[h.tier]}
        </span>
      ),
    },
    {
      key: 'notional',
      header: 'Notional ($)',
      align: 'right',
      numeric: true,
      render: (h) => <span className="text-ink-primary font-semibold">{formatUsdCompact(h.notionalUsd)}</span>,
    },
    {
      key: 'adv',
      header: 'Eff. 30D ADV',
      align: 'right',
      numeric: true,
      render: (h) => <span className="text-ink-secondary">{formatUsdCompact(h.effectiveAdvUsd)}</span>,
    },
    {
      key: 'ttl',
      header: `TTL (${state.advCapPct}% ADV)`,
      align: 'right',
      numeric: true,
      render: (h) => (
        <span
          className={
            h.daysToLiquidate > 30
              ? 'text-rose-400 font-semibold'
              : h.daysToLiquidate > 5
              ? 'text-amber-400 font-semibold'
              : 'text-emerald-400 font-semibold'
          }
        >
          {h.daysToLiquidate.toFixed(2)} d
        </span>
      ),
    },
    {
      key: 'spread',
      header: 'Spread',
      align: 'right',
      numeric: true,
      render: (h) => <span>{h.bidAskSpreadBps.toFixed(1)} bps</span>,
    },
    {
      key: 'impact',
      header: 'Est Impact',
      align: 'right',
      numeric: true,
      render: (h) => (
        <span className={h.expectedImpactBps >= 30 ? 'text-rose-400' : 'text-ink-primary'}>
          {h.expectedImpactBps.toFixed(1)} bps · {formatUsdCompact(h.expectedImpactUsd)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Slice Execution',
      align: 'right',
      render: (h) =>
        h.assetClass === 'CASH_EQUIV' || h.notionalUsd < 10_000 ? (
          <span className="text-[11px] font-sans text-ink-muted">Reserve Anchor</span>
        ) : (
          <button
            type="button"
            onClick={() => {
              const ok = aladdinLiquidityService.executeLiquidationSlice(h.id, 0.25);
              if (ok) {
                showNotice(`Liquidated 25% of ${h.symbol} into Tier-1 USD liquidity.`);
              }
            }}
            className="min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-card border border-line hover:border-accent text-ink-primary text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            Liquidate 25%
          </button>
        ),
    },
  ];

  const almColumns: DataBlotterColumn<AlmMaturityBucket>[] = [
    {
      key: 'bucket',
      header: 'Maturity Horizon',
      render: (b) => <span className="font-mono font-semibold text-ink-primary">{b.bucketLabel}</span>,
    },
    {
      key: 'inflow',
      header: 'Period Asset Capacity',
      align: 'right',
      numeric: true,
      render: (b) => <span className="text-emerald-400">{formatUsdCompact(b.assetInflowUsd)}</span>,
    },
    {
      key: 'outflow',
      header: 'Period Liability Call',
      align: 'right',
      numeric: true,
      render: (b) => <span className="text-rose-400">{formatUsdCompact(b.liabilityOutflowUsd)}</span>,
    },
    {
      key: 'cumAsset',
      header: 'Cum. Liquidatable',
      align: 'right',
      numeric: true,
      render: (b) => <span className="text-ink-primary">{formatUsdCompact(b.cumulativeAssetUsd)}</span>,
    },
    {
      key: 'cumLiab',
      header: 'Cum. Liabilities',
      align: 'right',
      numeric: true,
      render: (b) => <span className="text-ink-secondary">{formatUsdCompact(b.cumulativeLiabilityUsd)}</span>,
    },
    {
      key: 'gap',
      header: 'Net Liquidity Gap',
      align: 'right',
      numeric: true,
      render: (b) => (
        <span className={b.netLiquidityGapUsd >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
          {b.netLiquidityGapUsd >= 0 ? '+' : ''}
          {formatUsdCompact(b.netLiquidityGapUsd)}
        </span>
      ),
    },
    {
      key: 'lcr',
      header: 'Coverage Ratio',
      align: 'right',
      numeric: true,
      render: (b) => (
        <span className={b.coverageRatioPct >= 100 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
          {b.coverageRatioPct.toFixed(1)}%
        </span>
      ),
    },
  ];

  const waterfallColumns: DataBlotterColumn<WaterfallLiquidationStep>[] = [
    {
      key: 'rank',
      header: 'Order',
      numeric: true,
      render: (w) => <span className="text-ink-muted">#{w.rank}</span>,
    },
    {
      key: 'symbol',
      header: 'Instrument',
      render: (w) => (
        <span className="font-mono font-semibold text-ink-primary">
          {w.symbol} <span className={`text-[10px] ml-1 ${TIER_TEXT_COLOR[w.tier]}`}>{TIER_LABEL[w.tier]}</span>
        </span>
      ),
    },
    {
      key: 'drawn',
      header: 'Waterfall Draw',
      align: 'right',
      numeric: true,
      render: (w) => <span className="text-accent font-semibold">{formatUsdCompact(w.drawnUsd)}</span>,
    },
    {
      key: 'remaining',
      header: 'Remaining Holding',
      align: 'right',
      numeric: true,
      render: (w) => <span>{formatUsdCompact(w.remainingHoldingUsd)}</span>,
    },
    {
      key: 'impact',
      header: 'Slippage Cost',
      align: 'right',
      numeric: true,
      render: (w) => (
        <span className="text-ink-secondary">
          {w.estImpactBps.toFixed(1)} bps · {formatUsdCompact(w.estImpactCostUsd)}
        </span>
      ),
    },
  ];

  // Build SVG polylines for Almgren-Chriss trajectory comparison
  const svgGeometry = useMemo(() => {
    const width = 760;
    const height = 250;
    const padL = 48;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const pts = state.trajectoryCurve;
    const n = Math.max(1, pts.length - 1);

    const toCoord = (idx: number, pct: number) => {
      const x = padL + (idx / n) * plotW;
      const y = padT + ((100 - pct) / 100) * plotH;
      return { x, y };
    };

    const makeLine = (getter: (p: (typeof pts)[number]) => number) =>
      pts
        .map((p, idx) => {
          const { x, y } = toCoord(idx, getter(p));
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      urgentPoints: makeLine((p) => p.urgentRemainingPct),
      optimalPoints: makeLine((p) => p.optimalRemainingPct),
      twapPoints: makeLine((p) => p.twapRemainingPct),
      toCoord,
    };
  }, [state.trajectoryCurve]);

  const hoveredCurvePoint =
    hoverPointIdx !== null && state.trajectoryCurve[hoverPointIdx]
      ? state.trajectoryCurve[hoverPointIdx]
      : null;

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

      {/* Standalone Header (hidden when embedded in RiskClearingHub) */}
      {!embedded && (
        <header className="shrink-0 border-b border-line-subtle bg-surface-elevated px-4 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-base text-ink-primary tracking-tight text-balance">
              Aladdin Enterprise Liquidity Risk & ADV Liquidation Studio
            </h1>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Multi-Horizon ADV Participation · Almgren-Chriss Optimal Liquidation · Run-on-Collateral ALM Waterfall
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-surface-card border border-line text-accent hover:bg-surface-subtle text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                MARS Risk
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

      {/* Calibration & Scenario Bar */}
      <div className="shrink-0 bg-surface-elevated/60 border-b border-line-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {/* ADV Participation Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-ink-muted whitespace-nowrap">ADV Cap</span>
            <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5">
              {[10, 15, 20, 30].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => aladdinLiquidityService.setAdvCapPct(cap)}
                  className={`min-h-[40px] sm:min-h-0 px-2.5 py-1 text-xs font-mono tabular-nums rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    state.advCapPct === cap
                      ? 'bg-accent text-black font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {cap}%
                </button>
              ))}
            </div>
          </div>

          {/* Stress Regime Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-ink-muted whitespace-nowrap">Regime</span>
            <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5">
              {(
                [
                  { id: 'NORMAL', label: 'Normal' },
                  { id: 'DEPTH_EVAPORATION', label: 'Depth -80% / Spread 10x' },
                  { id: 'RUN_ON_COLLATERAL', label: '35% Collateral Run' },
                ] as { id: AladdinStressRegime; label: string }[]
              ).map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => aladdinLiquidityService.setStressRegime(reg.id)}
                  className={`min-h-[40px] sm:min-h-0 px-2.5 py-1 text-xs rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    state.stressRegime === reg.id
                      ? reg.id === 'NORMAL'
                        ? 'bg-surface-subtle text-ink-primary font-semibold'
                        : 'bg-rose-500/20 text-rose-300 font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {reg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Risk Aversion Lambda Slider */}
          <label className="flex items-center gap-2 text-xs text-ink-secondary whitespace-nowrap">
            <span>Urgency λ</span>
            <input
              type="range"
              min={0.2}
              max={5.0}
              step={0.2}
              value={state.riskAversionLambda}
              onChange={(e) => aladdinLiquidityService.setRiskAversionLambda(parseFloat(e.target.value))}
              className="w-24 accent-amber-400 cursor-pointer"
            />
            <span className="font-mono tabular-nums text-ink-primary font-semibold w-8">
              {state.riskAversionLambda.toFixed(1)}
            </span>
          </label>
        </div>

        {/* Action & Export Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleRunWaterfall}
            className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-accent hover:opacity-90 text-black text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
          >
            Execute 48h Waterfall
          </button>
          <button
            type="button"
            onClick={() => {
              aladdinLiquidityService.resetBaseline();
              showNotice('Aladdin liquidity portfolio reset to baseline.');
            }}
            className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary text-xs whitespace-nowrap shrink-0 transition-colors"
          >
            Reset
          </button>
          <div className="flex items-center border border-line rounded-lg overflow-hidden text-[11px] font-mono">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0 transition-colors"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border-l border-line text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0 transition-colors"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={handleCopyFix}
              className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border-l border-line text-accent whitespace-nowrap shrink-0 transition-colors"
            >
              FIX
            </button>
          </div>
        </div>
      </div>

      {/* Inline KPI Strip + Sub-Navigation */}
      <div className="shrink-0 px-4 py-2.5 border-b border-line-subtle bg-surface-primary flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center divide-x divide-line-subtle overflow-x-auto no-scrollbar font-mono tabular-nums">
          <div className="pr-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">Portfolio AUM</span>
            <span className="text-sm font-semibold text-ink-primary">{formatUsdCompact(state.portfolioAumUsd)}</span>
          </div>
          <div className="px-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">Weighted TTL</span>
            <span
              className={`text-sm font-semibold ${
                state.weightedTimeToLiquidateDays > 7
                  ? 'text-rose-400'
                  : state.weightedTimeToLiquidateDays > 4
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {state.weightedTimeToLiquidateDays.toFixed(2)} Days
            </span>
          </div>
          <div className="px-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">
              {activeProfile.label} Impact
            </span>
            <span className="text-sm font-semibold text-accent">
              {formatUsdCompact(activeProfile.expectedImpactUsd)}{' '}
              <span className="text-[11px] text-ink-muted">({activeProfile.expectedImpactBps.toFixed(1)} bps)</span>
            </span>
          </div>
          <div className="pl-4 whitespace-nowrap shrink-0">
            <span className="block font-sans text-[10px] uppercase tracking-wider text-ink-muted">48h LCR Coverage</span>
            <span
              className={`text-sm font-semibold ${
                state.lcr48hPct >= 115
                  ? 'text-emerald-400'
                  : state.lcr48hPct >= 100
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {state.lcr48hPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-1 bg-surface-elevated border border-line-subtle rounded-lg p-0.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'BUCKETS', label: 'Horizon Buckets & Assets' },
              { id: 'TRAJECTORY', label: 'Almgren-Chriss Trajectories' },
              { id: 'ALM_STRESS', label: 'ALM Ladder & Waterfall' },
            ] as { id: StudioSubTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setSubTab(t.id);
              }}
              className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs rounded-md whitespace-nowrap shrink-0 transition-colors ${
                subTab === t.id
                  ? 'bg-surface-card text-ink-primary font-semibold border border-line'
                  : 'text-ink-muted hover:text-ink-primary font-medium'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-5">
        {subTab === 'BUCKETS' && (
          <>
            {/* 4 Basel / Aladdin Liquidity Horizon Buckets */}
            <section className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2 bg-surface-elevated/40">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    Liquidity Horizon Buckets ({state.advCapPct}% ADV Participation Constraint)
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Basel III / Aladdin liquidity classification across instant RWA, liquid spot, mid-cap, and locked holdings
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['ALL', 'TIER_1', 'TIER_2', 'TIER_3', 'TIER_4'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierFilter(tier)}
                      className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono rounded border whitespace-nowrap shrink-0 transition-colors ${
                        tierFilter === tier
                          ? 'bg-accent-soft border-accent text-ink-primary font-semibold'
                          : 'bg-surface-primary border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {tier === 'ALL' ? 'All Tiers' : TIER_LABEL[tier]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-line-subtle">
                {state.horizonBuckets.map((bucket) => (
                  <div key={bucket.tier} className="p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${TIER_TEXT_COLOR[bucket.tier]}`}>
                          {bucket.label}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                          {bucket.horizonWindow}
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                        <span className="text-lg font-semibold text-ink-primary">
                          {formatUsdCompact(bucket.notionalUsd)}
                        </span>
                        <span className="text-xs text-ink-secondary">{bucket.aumPct.toFixed(1)}% AUM</span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-surface-subtle rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-opacity duration-150 ${
                            bucket.tier === 'TIER_1'
                              ? 'bg-emerald-500'
                              : bucket.tier === 'TIER_2'
                              ? 'bg-sky-500'
                              : bucket.tier === 'TIER_3'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${Math.min(100, bucket.aumPct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-line-subtle text-[11px] flex items-center justify-between gap-2">
                      <span className="text-ink-muted truncate">{bucket.primaryConstituents}</span>
                      <span className="font-mono tabular-nums text-ink-secondary whitespace-nowrap shrink-0">
                        {bucket.weightedImpactBps.toFixed(1)} bps
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Full Asset-Level ADV Blotter */}
            <section className="bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Enterprise Asset-Level Time-to-Liquidate Blotter ({filteredHoldings.length} Holdings)
                </span>
                <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                  Weighted Impact: {state.weightedImpactBps.toFixed(2)} bps · Regime: {state.stressRegime}
                </span>
              </div>
              <DataBlotterTable
                columns={holdingColumns}
                rows={filteredHoldings}
                getRowKey={(h) => h.id}
                emptyMessage="No portfolio holdings match this liquidity tier."
              />
            </section>
          </>
        )}

        {subTab === 'TRAJECTORY' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Almgren-Chriss Interactive SVG Chart */}
            <section className="xl:col-span-7 bg-surface-card border border-line rounded-xl p-4 flex flex-col justify-between">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    Almgren-Chriss Optimal Liquidation Trajectory
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5 font-mono tabular-nums">
                    x(t) = X · sinh(κ(T - t)) / sinh(κT) · κ = {activeProfile.kappaUrgency.toFixed(2)} · λ ={' '}
                    {state.riskAversionLambda.toFixed(1)}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11px] font-mono">
                  <span className="text-rose-400">Urgent Firesale</span>
                  <span className="text-accent font-semibold">Optimal Frontier</span>
                  <span className="text-sky-400">Patient TWAP</span>
                </div>
              </div>

              <div className="relative w-full">
                <svg
                  viewBox={`0 0 ${svgGeometry.width} ${svgGeometry.height}`}
                  className="w-full h-auto overflow-visible select-none"
                  onMouseLeave={() => setHoverPointIdx(null)}
                >
                  {/* Horizontal Grid Lines */}
                  {[0, 25, 50, 75, 100].map((pct) => {
                    const y = svgGeometry.padT + ((100 - pct) / 100) * svgGeometry.plotH;
                    return (
                      <g key={pct}>
                        <line
                          x1={svgGeometry.padL}
                          x2={svgGeometry.width - svgGeometry.padR}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          className="text-line-subtle"
                          strokeDasharray="3 3"
                          strokeWidth={1}
                        />
                        <text
                          x={svgGeometry.padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-current text-ink-muted text-[10px] font-mono tabular-nums"
                        >
                          {pct}%
                        </text>
                      </g>
                    );
                  })}

                  {/* Patient TWAP Curve */}
                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={state.selectedTrajectoryMode === 'PATIENT' ? 3 : 1.75}
                    strokeDasharray="5 4"
                    points={svgGeometry.twapPoints}
                  />

                  {/* Urgent Firesale Curve */}
                  <polyline
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth={state.selectedTrajectoryMode === 'URGENT' ? 3 : 1.75}
                    points={svgGeometry.urgentPoints}
                  />

                  {/* Optimal Frontier Curve */}
                  <polyline
                    fill="none"
                    stroke="#f0b90b"
                    strokeWidth={state.selectedTrajectoryMode === 'OPTIMAL' ? 3 : 2}
                    points={svgGeometry.optimalPoints}
                  />

                  {/* Interactive Hover Targets */}
                  {state.trajectoryCurve.map((pt, idx) => {
                    const { x } = svgGeometry.toCoord(idx, pt.optimalRemainingPct);
                    const bandW = svgGeometry.plotW / Math.max(1, state.trajectoryCurve.length);
                    return (
                      <rect
                        key={pt.step}
                        x={x - bandW / 2}
                        y={svgGeometry.padT}
                        width={bandW}
                        height={svgGeometry.plotH}
                        fill="transparent"
                        onMouseEnter={() => setHoverPointIdx(idx)}
                      />
                    );
                  })}

                  {/* Hover Guide Line & Nodes */}
                  {hoveredCurvePoint && hoverPointIdx !== null && (
                    <g pointerEvents="none">
                      <line
                        x1={svgGeometry.toCoord(hoverPointIdx, 0).x}
                        x2={svgGeometry.toCoord(hoverPointIdx, 0).x}
                        y1={svgGeometry.padT}
                        y2={svgGeometry.padT + svgGeometry.plotH}
                        stroke="#94a3b8"
                        strokeDasharray="2 2"
                        strokeWidth={1}
                      />
                      <circle
                        cx={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.optimalRemainingPct).x}
                        cy={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.optimalRemainingPct).y}
                        r={4.5}
                        fill="#f0b90b"
                      />
                      <circle
                        cx={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.urgentRemainingPct).x}
                        cy={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.urgentRemainingPct).y}
                        r={3.5}
                        fill="#fb7185"
                      />
                      <circle
                        cx={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.twapRemainingPct).x}
                        cy={svgGeometry.toCoord(hoverPointIdx, hoveredCurvePoint.twapRemainingPct).y}
                        r={3.5}
                        fill="#38bdf8"
                      />
                    </g>
                  )}

                  {/* X-Axis Labels */}
                  {state.trajectoryCurve
                    .filter((_, i) => i % 4 === 0)
                    .map((pt) => {
                      const { x } = svgGeometry.toCoord(pt.step, 0);
                      return (
                        <text
                          key={pt.step}
                          x={x}
                          y={svgGeometry.height - 8}
                          textAnchor="middle"
                          className="fill-current text-ink-muted text-[10px] font-mono tabular-nums"
                        >
                          T+{pt.day.toFixed(1)}d
                        </text>
                      );
                    })}
                </svg>
              </div>

              <div className="mt-3 pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                {hoveredCurvePoint ? (
                  <>
                    <span className="text-ink-secondary">Day T+{hoveredCurvePoint.day.toFixed(2)}</span>
                    <span className="text-rose-400">
                      Urgent Rem: {hoveredCurvePoint.urgentRemainingPct.toFixed(1)}%
                    </span>
                    <span className="text-accent font-semibold">
                      Optimal Rem: {hoveredCurvePoint.optimalRemainingPct.toFixed(1)}%
                    </span>
                    <span className="text-sky-400">
                      TWAP Rem: {hoveredCurvePoint.twapRemainingPct.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <span className="text-ink-muted font-sans text-[11px]">
                    Hover chart coordinates to inspect inventory decay across liquidation trajectories
                  </span>
                )}
              </div>
            </section>

            {/* Strategy Comparison Table */}
            <section className="xl:col-span-5 bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-line-subtle bg-surface-elevated/40">
                <h2 className="text-xs font-semibold text-ink-primary">
                  Market Impact vs. Timing Risk Frontier
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Select an execution horizon to recalibrate implementation shortfall
                </p>
              </div>

              <div className="divide-y divide-line-subtle flex-1">
                {state.trajectoryProfiles.map((prof) => {
                  const isActive = state.selectedTrajectoryMode === prof.mode;
                  return (
                    <div
                      key={prof.mode}
                      className={`p-4 flex flex-col gap-2.5 transition-colors ${
                        isActive ? 'bg-accent-soft/40' : 'hover:bg-surface-subtle/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-ink-primary">{prof.label}</div>
                          <div className="text-[11px] font-mono tabular-nums text-ink-muted mt-0.5">
                            Horizon: {prof.liquidationDays.toFixed(1)} Days · κ = {prof.kappaUrgency.toFixed(2)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => aladdinLiquidityService.setTrajectoryMode(prof.mode)}
                          className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                            isActive
                              ? 'bg-accent text-black font-semibold'
                              : 'bg-surface-elevated border border-line text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {isActive ? 'Active' : 'Select'}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-3 pt-1 font-mono tabular-nums text-xs">
                        <div>
                          <span className="block font-sans text-[10px] text-ink-muted">Market Impact</span>
                          <span className="text-ink-primary font-semibold">
                            {formatUsdCompact(prof.expectedImpactUsd)}
                          </span>
                          <span className="block text-[10px] text-ink-muted">
                            {prof.expectedImpactBps.toFixed(1)} bps
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-ink-muted">Timing VaR Drag</span>
                          <span className="text-ink-primary font-semibold">
                            {formatUsdCompact(prof.timingRiskVarUsd)}
                          </span>
                          <span className="block text-[10px] text-ink-muted">{prof.timingRiskLabel}</span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-ink-muted">Total Shortfall</span>
                          <span className="text-accent font-semibold">
                            {formatUsdCompact(prof.totalShortfallUsd)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {subTab === 'ALM_STRESS' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Asset-Liability Time-Horizon Matching Ladder */}
            <section className="xl:col-span-7 bg-surface-card border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    Asset-Liability Time-Horizon Matching (ALM Ladder)
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Cumulative ADV-constrained liquidation capacity vs. stress margin & redemption demands
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-ink-secondary">
                  Shock Target: {formatUsdCompact(state.collateralShockTargetUsd)}
                </span>
              </div>
              <DataBlotterTable
                columns={almColumns}
                rows={state.almLadder}
                getRowKey={(b) => b.bucketLabel}
              />
            </section>

            {/* Pecking-Order Collateral Waterfall */}
            <section className="xl:col-span-5 bg-surface-card border border-line rounded-xl overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-elevated/40 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-ink-primary">
                    48h Run-on-Collateral Pecking-Order Waterfall
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Protects Tier-4 illiquid assets by exhausting Tier-1 cash, RWA T-Bills & majors first
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunWaterfall}
                  className="min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded bg-accent text-black text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Run Draw
                </button>
              </div>
              <div className="flex-1">
                <DataBlotterTable
                  columns={waterfallColumns}
                  rows={state.waterfallPlan}
                  getRowKey={(w) => `${w.assetId}-${w.rank}`}
                />
              </div>
              <div className="px-4 py-2.5 border-t border-line-subtle bg-surface-elevated/30 text-[11px] font-mono tabular-nums text-ink-muted flex items-center justify-between">
                <span>Recent Audit: {state.auditLog[0]?.action || 'Initialized'}</span>
                <span>{state.auditLog[0] ? formatUsdCompact(state.auditLog[0].notionalUsd) : ''}</span>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
