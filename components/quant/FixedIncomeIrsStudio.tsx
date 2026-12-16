import React, { useState, useEffect, useMemo } from 'react';
import { fixedIncomeIrsService } from '@/services/quant/fixedIncomeIrsService';
import { soundService } from '@/services/system/soundService';
import { FixedIncomeIrsState } from '@/types';

interface FixedIncomeIrsStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const FixedIncomeIrsStudio: React.FC<FixedIncomeIrsStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<FixedIncomeIrsState>(fixedIncomeIrsService.getState());
  const [activeTab, setActiveTab] = useState<'CURVE' | 'IRS_BLOTTER' | 'PT_YT' | 'STRESS'>('CURVE');
  const [curveViewMode, setCurveViewMode] = useState<'SPOT' | 'FORWARD' | 'BOTH'>('BOTH');

  const [ticketAsset, setTicketAsset] = useState<string>('ETH');
  const [ticketNotionalUsd, setTicketNotionalUsd] = useState<number>(2500000);
  const [ticketDirection, setTicketDirection] = useState<'PAY_FIXED_RECEIVE_FLOATING' | 'RECEIVE_FIXED_PAY_FLOATING'>('RECEIVE_FIXED_PAY_FLOATING');
  const [ticketTenorDays, setTicketTenorDays] = useState<number>(180);
  const [ticketFixedRate, setTicketFixedRate] = useState<number>(3.92);
  const [selectedPtYtId, setSelectedPtYtId] = useState<string>('pt-yt-steth-dec26');

  const selectedAssetObj = useMemo(() => {
    return state.assets.find((a) => a.asset === state.selectedAsset) || state.assets[0];
  }, [state.assets, state.selectedAsset]);

  useEffect(() => {
    const assetObj = state.assets.find((a) => a.asset === ticketAsset);
    if (assetObj) setTicketFixedRate(assetObj.fixedParRatePct);
  }, [ticketAsset, state.assets]);

  useEffect(() => {
    const unsubscribe = fixedIncomeIrsService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const curvePoints = selectedAssetObj.curvePoints;
  const currentParams = state.nelsonSiegelParams[selectedAssetObj.asset];

  const minRate = Math.max(0, Math.min(...curvePoints.map((p) => Math.min(p.spotRatePct, p.forwardRatePct))) * 0.8);
  const maxRate = Math.max(...curvePoints.map((p) => Math.max(p.spotRatePct, p.forwardRatePct))) * 1.25 || 10;
  const rateRange = maxRate - minRate || 1;
  const minDay = 0;
  const maxDay = 1150;
  const dayRange = maxDay - minDay;

  const getSvgX = (days: number) => 60 + ((days - minDay) / dayRange) * 680;
  const getSvgY = (rate: number) => 250 - ((rate - minRate) / rateRange) * 190;

  const continuousPoints = useMemo(() => {
    const pts = [];
    for (let d = 5; d <= 1095; d += 30) {
      const tYears = d / 365;
      const spot = fixedIncomeIrsService.computeNelsonSiegelYield(tYears, currentParams);
      const fwd = fixedIncomeIrsService.computeForwardRate(tYears, currentParams);
      pts.push({ days: d, spot, fwd });
    }
    return pts;
  }, [currentParams]);

  const spotPath = continuousPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.days).toFixed(1)} ${getSvgY(p.spot).toFixed(1)}`)
    .join(' ');
  const fwdPath = continuousPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(p.days).toFixed(1)} ${getSvgY(p.fwd).toFixed(1)}`)
    .join(' ');

  const handleCreateSwap = () => {
    fixedIncomeIrsService.createSwap(
      ticketAsset,
      ticketNotionalUsd,
      ticketDirection,
      ticketTenorDays,
      ticketFixedRate
    );
    setActiveTab('IRS_BLOTTER');
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Standalone Header */}
      {!embedded && (
        <header className="flex items-center justify-between px-4 py-2.5 bg-surface-elevated border-b border-line-subtle shrink-0 gap-3">
          <div>
            <h1 className="font-display text-sm font-semibold text-ink-primary">
              Fixed Income, Staking Yield Curve & IRS
            </h1>
            <p className="text-[11px] text-ink-muted">
              Nelson-Siegel Term Structure · Bilateral Interest Rate Swaps · PT/YT Yield Stripping
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-surface-card border border-line text-ink-secondary hover:text-ink-primary transition-colors"
              >
                Cockpit
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-surface-card border border-line text-ink-muted hover:text-ink-primary transition-colors"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('IRS_BLOTTER')}
              className="px-3 py-1.5 text-xs rounded-lg font-semibold bg-accent text-black hover:brightness-105 transition-all"
            >
              New Swap Ticket
            </button>
          </div>
        </header>
      )}

      {/* Standalone Summary Banner */}
      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 px-4 py-2.5 bg-surface-elevated/50 border-b border-line-subtle shrink-0 text-xs font-mono tabular-nums">
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Notional Swapped</div>
            <div className="text-sm font-semibold text-ink-primary mt-0.5">${(state.totalNotionalSwappedUsd / 1e6).toFixed(2)}M</div>
          </div>
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Accrued Net Interest</div>
            <div className="text-sm font-semibold text-accent mt-0.5">
              ${state.totalAccruedYieldUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Blended Fixed Par</div>
            <div className="text-sm font-semibold text-emerald-400 mt-0.5">{state.blendedFixedApyPct.toFixed(2)}%</div>
          </div>
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Float Duration Δ</div>
            <div className="text-sm font-semibold text-sky-400 mt-0.5">
              {state.netFloatingRateDeltaUsd >= 0 ? '+' : ''}${(state.netFloatingRateDeltaUsd / 1e6).toFixed(2)}M
            </div>
          </div>
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Portfolio DV01</div>
            <div className="text-sm font-semibold text-ink-primary mt-0.5">
              ${state.activeSwaps.reduce((acc, s) => acc + s.dv01Usd, 0).toFixed(0)} / bp
            </div>
          </div>
          <div className="p-2 rounded-lg bg-surface-card border border-line">
            <div className="text-[10px] font-sans text-ink-muted">Staking TVL</div>
            <div className="text-sm font-semibold text-emerald-400 mt-0.5">
              ${(state.assets.reduce((acc, a) => acc + a.tvlLockedUsd, 0) / 1e9).toFixed(1)}B
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-line-subtle bg-surface-elevated/40 shrink-0 gap-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 bg-surface-primary p-0.5 rounded-lg border border-line">
          {[
            { id: 'CURVE' as const, label: 'Nelson-Siegel Yield Curve' },
            { id: 'IRS_BLOTTER' as const, label: `IRS Blotter & Ticket (${state.activeSwaps.length})` },
            { id: 'PT_YT' as const, label: 'Pendle PT / YT Stripping' },
            { id: 'STRESS' as const, label: 'Validator Slashing Stress' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(t.id);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-surface-card text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('IRS_BLOTTER')}
          className="px-3 py-1.5 rounded-lg bg-accent hover:brightness-105 text-black font-semibold text-xs whitespace-nowrap transition-all shrink-0"
        >
          Execute IRS Deal
        </button>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {activeTab === 'CURVE' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-display text-sm font-semibold text-ink-primary">
                        {selectedAssetObj.name} Term Structure
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-accent">
                        · Float {selectedAssetObj.floatingRatePct.toFixed(2)}%
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Parametric Nelson-Siegel curve displaying continuous spot yields, instantaneous forward rates, and discount factors.
                    </p>
                  </div>

                  <div className="flex items-center bg-surface-primary p-0.5 rounded-lg border border-line">
                    {state.assets.map((a) => (
                      <button
                        key={a.asset}
                        type="button"
                        onClick={() => fixedIncomeIrsService.selectAsset(a.asset)}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                          state.selectedAsset === a.asset
                            ? 'bg-accent text-black'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {a.asset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SVG Curve Plot */}
                <div className="w-full bg-surface-primary rounded-lg p-2 border border-line-subtle">
                  <svg viewBox="0 0 800 290" className="w-full h-64">
                    {[0.2, 0.4, 0.6, 0.8].map((pct, idx) => (
                      <line
                        key={idx}
                        x1="60"
                        y1={45 + pct * 205}
                        x2="740"
                        y2={45 + pct * 205}
                        stroke="var(--border-subtle, #1c222b)"
                        strokeDasharray="4 4"
                      />
                    ))}

                    {curvePoints.map((pt, idx) => (
                      <g key={idx}>
                        <line
                          x1={getSvgX(pt.days)}
                          y1="35"
                          x2={getSvgX(pt.days)}
                          y2="250"
                          stroke="var(--border-subtle, #1c222b)"
                          strokeDasharray="2 2"
                        />
                        <text
                          x={getSvgX(pt.days)}
                          y="268"
                          fill="var(--text-muted, #949eae)"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                          textAnchor="middle"
                        >
                          {pt.tenor}
                        </text>
                      </g>
                    ))}

                    {(curveViewMode === 'SPOT' || curveViewMode === 'BOTH') && (
                      <path d={spotPath} fill="none" stroke="var(--accent-color, #fcd535)" strokeWidth="2.4" />
                    )}

                    {(curveViewMode === 'FORWARD' || curveViewMode === 'BOTH') && (
                      <path d={fwdPath} fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="4 4" />
                    )}

                    {curvePoints.map((pt, idx) => (
                      <g key={idx}>
                        <circle
                          cx={getSvgX(pt.days)}
                          cy={getSvgY(pt.spotRatePct)}
                          r="4"
                          fill="var(--accent-color, #fcd535)"
                          stroke="var(--bg-card, #161b22)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={getSvgX(pt.days)}
                          y={getSvgY(pt.spotRatePct) - 8}
                          fill="var(--text-primary, #f0f3f7)"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          textAnchor="middle"
                          fontWeight="600"
                        >
                          {pt.spotRatePct}%
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                {/* Scenario Shifts & View Mode */}
                <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-line-subtle">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-ink-muted mr-1">Shift:</span>
                    {[
                      { id: 'PARALLEL_UP' as const, label: '+50 bps', color: 'text-emerald-400' },
                      { id: 'PARALLEL_DOWN' as const, label: '-50 bps', color: 'text-rose-400' },
                      { id: 'STEEPENER' as const, label: 'Steepener', color: 'text-sky-400' },
                      { id: 'FLATTENER' as const, label: 'Flattener', color: 'text-accent' },
                      { id: 'RESET' as const, label: 'Reset', color: 'text-ink-secondary' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => fixedIncomeIrsService.applyCurveShift(selectedAssetObj.asset, s.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono bg-surface-primary hover:bg-surface-subtle border border-line transition-colors ${s.color}`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 text-xs">
                    {(['BOTH', 'SPOT', 'FORWARD'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCurveViewMode(m)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          curveViewMode === m
                            ? 'bg-accent text-black font-semibold'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {m === 'BOTH' ? 'Spot + Fwd' : m === 'SPOT' ? 'Spot' : 'Forward'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Discrete Tenor Table */}
              <div className="rounded-xl bg-surface-card border border-line overflow-hidden">
                <div className="px-4 py-2.5 bg-surface-elevated/50 border-b border-line-subtle text-xs font-display font-semibold text-ink-primary">
                  Discrete Tenor Par Curve Calibration
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[10px] uppercase">
                        <th className="py-2.5 px-4 font-medium">Tenor</th>
                        <th className="py-2.5 px-3 font-medium">Days</th>
                        <th className="py-2.5 px-3 font-medium">Spot Rate</th>
                        <th className="py-2.5 px-3 font-medium">Inst. Forward</th>
                        <th className="py-2.5 px-3 font-medium">Discount P(0,T)</th>
                        <th className="py-2.5 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {curvePoints.map((p) => (
                        <tr key={p.tenor} className="hover:bg-surface-subtle/50 transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-ink-primary">{p.tenor}</td>
                          <td className="py-2.5 px-3 text-ink-muted">{p.days}d</td>
                          <td className="py-2.5 px-3 text-accent font-semibold">{p.spotRatePct}%</td>
                          <td className="py-2.5 px-3 text-sky-400">{p.forwardRatePct}%</td>
                          <td className="py-2.5 px-3 text-emerald-400">{p.discountFactor}</td>
                          <td className="py-2.5 px-4 text-right font-sans">
                            <button
                              type="button"
                              onClick={() => {
                                setTicketAsset(selectedAssetObj.asset);
                                setTicketTenorDays(p.days);
                                setTicketFixedRate(p.spotRatePct);
                                setActiveTab('IRS_BLOTTER');
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-accent-soft text-accent hover:brightness-110 transition-all"
                            >
                              Lock Rate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right: Nelson-Siegel Factors */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle">
                  <h3 className="font-display text-sm font-semibold text-ink-primary">Nelson-Siegel Factors</h3>
                  <span className="text-[11px] font-mono text-ink-muted">4-Factor Fit</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {[
                    { label: 'Long-Term Level (β₀)', value: `${currentParams.beta0.toFixed(2)}%`, desc: 'Asymptotic yield level at infinite maturity', color: 'text-ink-primary' },
                    { label: 'Short-Term Spread (β₁)', value: `${currentParams.beta1.toFixed(2)}%`, desc: 'Determines spot yield curve slope', color: 'text-sky-400' },
                    { label: 'Curvature / Hump (β₂)', value: `${currentParams.beta2.toFixed(2)}%`, desc: 'Medium-term belly hump magnitude', color: 'text-accent' },
                    { label: 'Decay Scale (τ)', value: `${currentParams.tau.toFixed(2)}`, desc: 'Location of maximum curvature in years', color: 'text-emerald-400' },
                  ].map((item) => (
                    <div key={item.label} className="p-2.5 rounded-lg bg-surface-primary border border-line-subtle">
                      <div className="flex justify-between items-center text-ink-secondary">
                        <span>{item.label}</span>
                        <span className={`font-mono tabular-nums font-semibold ${item.color}`}>{item.value}</span>
                      </div>
                      <div className="text-[11px] text-ink-muted mt-0.5">{item.desc}</div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-line-subtle space-y-2 text-xs">
                  <div className="text-ink-secondary font-semibold">Underlier Liquidity</div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Exit Queue Delay</span>
                    <span className="font-mono tabular-nums text-emerald-400">{selectedAssetObj.validatorQueueDays} days</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Network TVL Locked</span>
                    <span className="font-mono tabular-nums text-ink-primary">${(selectedAssetObj.tvlLockedUsd / 1e9).toFixed(2)}B</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Par Swap Benchmark</span>
                    <span className="font-mono tabular-nums text-accent font-semibold">{selectedAssetObj.fixedParRatePct}% APR</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'IRS_BLOTTER' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-ink-primary">
                  Bilateral Interest Rate Swaps Blotter
                </h3>
                <p className="text-xs text-ink-muted">
                  Live fixed-for-floating staking swap books with continuous mark-to-market and DV01 risk sensitivity.
                </p>
              </div>

              <div className="space-y-3">
                {state.activeSwaps.map((swap) => {
                  const isPayingFixed = swap.swapType === 'PAY_FIXED_RECEIVE_FLOATING';
                  return (
                    <div key={swap.id} className="p-4 rounded-xl bg-surface-card border border-line">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line-subtle">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-accent text-xs">{swap.asset}</span>
                            <span className="font-semibold text-ink-primary text-sm">
                              {isPayingFixed ? 'PAY FIXED / RECEIVE FLOAT' : 'RECEIVE FIXED / PAY FLOAT'}
                            </span>
                            <span className="text-xs text-ink-muted">· {swap.counterparty}</span>
                          </div>
                          <div className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                            Fixed <strong className="text-ink-primary">{swap.fixedRatePct}%</strong> · Float{' '}
                            <strong className="text-emerald-400">{swap.currentFloatingRatePct.toFixed(2)}%</strong> ·{' '}
                            {swap.daysRemaining}d remaining
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => fixedIncomeIrsService.closeSwap(swap.id)}
                          className="px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/15 border border-line rounded-lg transition-colors self-start sm:self-center"
                        >
                          Unwind Swap
                        </button>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted uppercase">Notional</div>
                          <div className="text-sm font-semibold text-ink-primary mt-0.5">
                            ${(swap.notionalUsd / 1e6).toFixed(2)}M
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted uppercase">Accrued Net Interest</div>
                          <div className={`text-sm font-semibold mt-0.5 ${swap.accruedNetInterestUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {swap.accruedNetInterestUsd >= 0 ? '+' : ''}${swap.accruedNetInterestUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted uppercase">Mark-to-Market PnL</div>
                          <div className={`text-sm font-semibold mt-0.5 ${swap.markToMarketPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {swap.markToMarketPnlUsd >= 0 ? '+' : ''}${swap.markToMarketPnlUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted uppercase">DV01 Risk</div>
                          <div className="text-sm font-semibold text-sky-400 mt-0.5">${swap.dv01Usd.toFixed(2)} / bp</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Execution Ticket */}
            <div className="lg:col-span-4">
              <div className="p-4 rounded-xl bg-surface-card border border-line space-y-4">
                <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle">
                  <h3 className="font-display text-sm font-semibold text-ink-primary">New IRS Deal Ticket</h3>
                  <span className="text-[11px] font-mono text-emerald-400">Dealer Streaming</span>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Underlying Staking Asset</label>
                  <select
                    value={ticketAsset}
                    onChange={(e) => setTicketAsset(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-xs font-mono text-ink-primary focus:outline-none focus:border-accent"
                  >
                    {state.assets.map((a) => (
                      <option key={a.asset} value={a.asset}>{a.name} ({a.floatingRatePct}%)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Swap Direction</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTicketDirection('RECEIVE_FIXED_PAY_FLOATING')}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        ticketDirection === 'RECEIVE_FIXED_PAY_FLOATING'
                          ? 'bg-accent-soft border-accent text-ink-primary'
                          : 'bg-surface-primary border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <div className="text-xs font-semibold text-accent">Receive Fixed</div>
                      <div className="text-[10px] text-ink-muted">Pay Float Yield</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTicketDirection('PAY_FIXED_RECEIVE_FLOATING')}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        ticketDirection === 'PAY_FIXED_RECEIVE_FLOATING'
                          ? 'bg-accent-soft border-accent text-ink-primary'
                          : 'bg-surface-primary border-line-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <div className="text-xs font-semibold text-sky-400">Pay Fixed</div>
                      <div className="text-[10px] text-ink-muted">Receive Float Yield</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-ink-muted block mb-1">Notional Principal (USD)</label>
                  <input
                    type="number"
                    step="500000"
                    value={ticketNotionalUsd}
                    onChange={(e) => setTicketNotionalUsd(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  />
                  <div className="grid grid-cols-4 gap-1.5 mt-2">
                    {[1000000, 2500000, 5000000, 10000000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTicketNotionalUsd(amt)}
                        className={`py-1 rounded text-[11px] font-mono tabular-nums border transition-colors ${
                          ticketNotionalUsd === amt
                            ? 'bg-accent-soft border-accent text-accent font-semibold'
                            : 'bg-surface-primary border-line text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        ${amt / 1e6}M
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-ink-muted block mb-1">Fixed Rate (%)</label>
                    <input
                      type="number"
                      step="0.05"
                      value={ticketFixedRate}
                      onChange={(e) => setTicketFixedRate(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-ink-muted block mb-1">Tenor</label>
                    <select
                      value={ticketTenorDays}
                      onChange={(e) => setTicketTenorDays(parseInt(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-surface-primary border border-line text-xs font-mono text-ink-primary focus:outline-none focus:border-accent"
                    >
                      <option value="30">30 Days (1M)</option>
                      <option value="90">90 Days (3M)</option>
                      <option value="180">180 Days (6M)</option>
                      <option value="365">365 Days (1Y)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateSwap}
                  className="w-full py-2.5 rounded-lg font-semibold bg-accent hover:brightness-105 text-black transition-all text-xs"
                >
                  Execute Swap Contract
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'PT_YT' && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-ink-primary">
                Tokenized Yield Stripping Market (PT / YT)
              </h3>
              <p className="text-xs text-ink-muted">
                Split yield-bearing staking assets into zero-coupon fixed Principal Tokens (PT) and floating Yield Tokens (YT).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {state.ptYtPairs.map((pair) => {
                const isSelected = selectedPtYtId === pair.id;
                return (
                  <div
                    key={pair.id}
                    className={`p-4 rounded-xl bg-surface-card border space-y-3 transition-colors ${
                      isSelected ? 'border-accent' : 'border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-line-subtle">
                      <span className="font-display font-semibold text-ink-primary text-sm">{pair.baseAsset}</span>
                      <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                        Mat. {pair.maturityDate}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">PT Price (Discount)</span>
                        <span className="text-emerald-400 font-semibold">{pair.ptPrice} {pair.baseAsset}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">YT Price (Yield Right)</span>
                        <span className="text-accent font-semibold">{pair.ytPrice} {pair.baseAsset}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">Implied Fixed APR</span>
                        <span className="text-ink-primary font-semibold">{pair.impliedFixedApyPct}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">Underlier Float APR</span>
                        <span className="text-ink-secondary">{pair.currentUnderlyingApyPct}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">Mod. Duration</span>
                        <span className="text-sky-400">{pair.durationYears.toFixed(2)} Yrs</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted font-sans">Convexity</span>
                        <span className="text-ink-secondary">{pair.convexity.toFixed(3)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPtYtId(pair.id);
                        soundService.playClick();
                      }}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-accent text-black'
                          : 'bg-surface-primary border border-line text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {isSelected ? 'Selected Strip Market' : 'Mint PT + YT Strip'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'STRESS' && (
          <div className="p-4 rounded-xl bg-surface-card border border-line space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-ink-primary">
                Validator Queue & Liquidity Slashing Stress Simulator
              </h3>
              <p className="text-xs text-ink-muted">
                Scenario analysis of exit churn congestion, correlated slashing drawdowns, and primary dealer collateral solvency.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-2">
                <div className="text-xs font-semibold text-rose-400">Validator Mass Exit Congestion</div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  With 25% of validators entering withdrawal queues simultaneously, exit delay expands to 38 days and LST peg trades at -2.4% below spot parity.
                </p>
                <div className="pt-2 border-t border-line-subtle flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-ink-muted font-sans">Simulated Spread</span>
                  <span className="text-rose-400 font-semibold">-240 bps</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-2">
                <div className="text-xs font-semibold text-accent">Slashing Penalty Horizon</div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Correlated double-signing penalty reduces floating yield to 0.0% for 45 days. Receive-Fixed IRS books capture positive net carry.
                </p>
                <div className="pt-2 border-t border-line-subtle flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-ink-muted font-sans">IRS Hedge Alpha</span>
                  <span className="text-emerald-400 font-semibold">+$124.5k MTM</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-primary border border-line-subtle space-y-2">
                <div className="text-xs font-semibold text-sky-400">Primary Dealer Liquidity Buffer</div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Multi-collateral cross-margin hair-cutting dynamically absorbs interest rate basis divergence across counterparties.
                </p>
                <div className="pt-2 border-t border-line-subtle flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-ink-muted font-sans">Buffer Solvency</span>
                  <span className="text-sky-400 font-semibold">99.8%</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
