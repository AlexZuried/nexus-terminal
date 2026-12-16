import React, { useState, useEffect, useMemo } from 'react';
import {
  PortfolioMarginAssetCollateral,
  PortfolioMarginPosition,
  PortfolioRiskMetrics,
  StressScenarioResult,
  MonteCarloSimulationResult,
  CorrelationMatrixItem,
  AutoHedgingRecommendation,
} from '@/types';
import { PortfolioRiskService } from '@/services/quant/portfolioRiskService';
import { soundService } from '@/services/system/soundService';

interface PortfolioRiskStudioProps {
  embedded?: boolean;
  onBack?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
}

type StudioTab =
  | 'PORTFOLIO_MARGIN'
  | 'STRESS_TESTING'
  | 'MONTE_CARLO'
  | 'CORRELATION_MATRIX'
  | 'AUTO_HEDGE';

export const PortfolioRiskStudio: React.FC<PortfolioRiskStudioProps> = ({
  embedded = false,
  onBack,
  onNavigateSpot,
  onNavigateFutures,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('PORTFOLIO_MARGIN');

  const [btcPrice, setBtcPrice] = useState<number>(67450.0);
  const [ethPrice, setEthPrice] = useState<number>(2640.0);
  const [solPrice, setSolPrice] = useState<number>(154.5);

  const [collateral, setCollateral] = useState<PortfolioMarginAssetCollateral[]>(() =>
    PortfolioRiskService.getDefaultCollateral(btcPrice, ethPrice, solPrice)
  );

  const [positions, setPositions] = useState<PortfolioMarginPosition[]>(() =>
    PortfolioRiskService.getDefaultPositions(btcPrice, ethPrice, solPrice)
  );

  const [customPriceShock, setCustomPriceShock] = useState<number>(-25);
  const [customVolShock, setCustomVolShock] = useState<number>(60);

  const [mcHorizonDays, setMcHorizonDays] = useState<number>(30);
  const [mcVolInput] = useState<number>(55);

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setBtcPrice((prev) => Number((prev + (Math.random() - 0.49) * 12).toFixed(2)));
      setEthPrice((prev) => Number((prev + (Math.random() - 0.49) * 1.5).toFixed(2)));
      setSolPrice((prev) => Number((prev + (Math.random() - 0.49) * 0.25).toFixed(2)));
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setCollateral((prev) =>
      prev.map((c) => {
        let p = c.priceUsd;
        if (c.asset === 'BTC') p = btcPrice;
        if (c.asset === 'ETH') p = ethPrice;
        if (c.asset === 'SOL') p = solPrice;
        return {
          ...c,
          priceUsd: p,
          effectiveCollateralUsd: Math.round(c.balance * p * c.effectiveCollateralFactor),
        };
      })
    );

    setPositions((prev) =>
      prev.map((pos) => {
        let mark = pos.markPrice;
        if (pos.symbol.includes('BTC')) mark = btcPrice;
        if (pos.symbol.includes('ETH')) mark = ethPrice;
        if (pos.symbol.includes('SOL')) mark = solPrice;
        const unpnl =
          pos.side === 'LONG'
            ? Math.round(pos.size * (mark - pos.entryPrice))
            : Math.round(pos.size * (pos.entryPrice - mark));
        return {
          ...pos,
          markPrice: mark,
          unrealizedPnl: unpnl,
        };
      })
    );
  }, [btcPrice, ethPrice, solPrice]);

  const riskMetrics = useMemo<PortfolioRiskMetrics>(() => {
    return PortfolioRiskService.calculateRiskMetrics(collateral, positions);
  }, [collateral, positions]);

  const stressResults = useMemo<StressScenarioResult[]>(() => {
    return PortfolioRiskService.runStressScenarios(riskMetrics, customPriceShock, customVolShock);
  }, [riskMetrics, customPriceShock, customVolShock]);

  const monteCarloData = useMemo<MonteCarloSimulationResult>(() => {
    return PortfolioRiskService.runMonteCarloSimulation(
      riskMetrics.totalEffectiveCollateralUsd,
      mcHorizonDays,
      0.28,
      mcVolInput / 100
    );
  }, [riskMetrics.totalEffectiveCollateralUsd, mcHorizonDays, mcVolInput]);

  const correlationItems = useMemo<CorrelationMatrixItem[]>(() => {
    return PortfolioRiskService.getCorrelationMatrix();
  }, []);

  const hedgingRecommendations = useMemo<AutoHedgingRecommendation[]>(() => {
    return PortfolioRiskService.getAutoHedgingRecommendations(riskMetrics, btcPrice);
  }, [riskMetrics, btcPrice]);

  const handleExecuteHedge = (rec: AutoHedgingRecommendation) => {
    soundService.playOrderFilled();
    const newPosId = `hedge-${Date.now()}`;
    const newPosition: PortfolioMarginPosition = {
      id: newPosId,
      market: 'FUTURES',
      symbol: rec.instrument,
      side: rec.action === 'BUY' ? 'LONG' : 'SHORT',
      size: rec.size,
      entryPrice: btcPrice,
      markPrice: btcPrice,
      unrealizedPnl: 0,
      notionalUsd: Math.round(rec.size * btcPrice),
      initialMarginReqUsd: rec.estCostUsd,
      maintMarginReqUsd: Math.round(rec.estCostUsd * 0.5),
      deltaUsd:
        rec.action === 'BUY' ? Math.round(rec.size * btcPrice) : -Math.round(rec.size * btcPrice),
      gammaUsd: 0,
      vegaUsd: 0,
      thetaUsd: 0,
    };

    setPositions((prev) => [newPosition, ...prev]);
    setFeedbackMessage(
      `Executed Auto-Hedge: ${rec.action} ${rec.size} ${rec.instrument}. Portfolio Delta reduced by $${rec.deltaReductionUsd.toLocaleString()}.`
    );
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const handleDepositMockCollateral = () => {
    soundService.playClick();
    setCollateral((prev) =>
      prev.map((c) =>
        c.asset === 'USDT'
          ? {
              ...c,
              balance: c.balance + 50000,
              effectiveCollateralUsd: c.effectiveCollateralUsd + 50000,
            }
          : c
      )
    );
    setFeedbackMessage('Injected +$50,000 USDT to Institutional Cross-Collateral pool.');
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  return (
    <div className="h-full overflow-y-auto bg-surface-primary text-ink-primary font-sans select-none">
      <div className="w-full max-w-[1720px] mx-auto p-3 sm:p-4 space-y-3">
        {/* 1. Standalone Header */}
        {!embedded && (
          <div className="bg-surface-elevated border border-line rounded-xl p-3 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-ink-primary tracking-tight">
                Institutional Portfolio Margin & Risk Studio
              </h1>
              <p className="text-xs text-ink-muted mt-0.5">
                Unified Cross-Collateral Haircuts, Parametric/Historical VaR, Stress Testing & Monte Carlo Engine
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleDepositMockCollateral}
                className="px-3 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line rounded-lg text-xs font-mono font-semibold text-accent transition-colors whitespace-nowrap shrink-0"
              >
                + Deposit $50K USDT
              </button>
              {onNavigateSpot && (
                <button
                  type="button"
                  onClick={() => onNavigateSpot('BTCUSDT')}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line rounded-lg text-xs text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0"
                >
                  Spot Market
                </button>
              )}
              {onNavigateFutures && (
                <button
                  type="button"
                  onClick={() => onNavigateFutures('BTCUSDT')}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line rounded-lg text-xs text-ink-secondary hover:text-ink-primary whitespace-nowrap shrink-0"
                >
                  Perps
                </button>
              )}
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line rounded-lg text-xs text-ink-muted hover:text-ink-primary whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. Standalone Metric Telemetry Strip */}
        {!embedded && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-surface-card border border-line-subtle rounded-xl p-3 text-xs font-mono tabular-nums">
            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">Total Net Equity</span>
              <div className="text-ink-primary font-semibold text-base">
                ${riskMetrics.totalBalanceUsd.toLocaleString()}
              </div>
              <span className="text-[10px] text-emerald-400">Collateral Netting</span>
            </div>

            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">Effective Collateral</span>
              <div className="text-accent font-semibold text-base">
                ${riskMetrics.totalEffectiveCollateralUsd.toLocaleString()}
              </div>
              <span className="text-[10px] text-ink-muted">Post-Haircuts (94.7%)</span>
            </div>

            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">Margin Utilization</span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-semibold text-base ${
                    riskMetrics.marginHealthStatus === 'SAFE'
                      ? 'text-emerald-400'
                      : riskMetrics.marginHealthStatus === 'WARNING'
                      ? 'text-accent'
                      : 'text-rose-400'
                  }`}
                >
                  {riskMetrics.marginUtilizationPercent}%
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary font-semibold">
                  {riskMetrics.marginHealthStatus}
                </span>
              </div>
              <span className="text-[10px] text-ink-muted">Liq Buffer: +{riskMetrics.liquidationDistancePercent}%</span>
            </div>

            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">1-Day VaR (95%)</span>
              <div className="text-rose-400 font-semibold text-base">
                ${riskMetrics.var95_1d_usd.toLocaleString()}
              </div>
              <span className="text-[10px] text-ink-muted">99% VaR: ${riskMetrics.var99_1d_usd.toLocaleString()}</span>
            </div>

            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">Expected Shortfall</span>
              <div className="text-rose-300 font-semibold text-base">
                ${riskMetrics.cvar95_1d_usd.toLocaleString()}
              </div>
              <span className="text-[10px] text-ink-muted">CVaR (Tail Risk)</span>
            </div>

            <div>
              <span className="text-ink-muted font-sans text-[10px] uppercase block">Net Portfolio Delta</span>
              <div
                className={`font-semibold text-base ${
                  riskMetrics.portfolioDeltaUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                ${riskMetrics.portfolioDeltaUsd.toLocaleString()}
              </div>
              <span className="text-[10px] text-ink-muted">Beta (BTC): {riskMetrics.portfolioBetaBtc}x</span>
            </div>
          </div>
        )}

        {/* 3. Studio Navigation Tabs + Compact Controls */}
        <div className="flex items-center justify-between gap-4 border-b border-line-subtle bg-surface-elevated/60 px-3 rounded-t-xl overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5">
            {[
              { id: 'PORTFOLIO_MARGIN', label: 'Cross-Collateral & Positions' },
              { id: 'STRESS_TESTING', label: 'Macro Stress Testing' },
              { id: 'MONTE_CARLO', label: 'Monte Carlo 1,000-Path' },
              { id: 'CORRELATION_MATRIX', label: 'Correlation Heatmap' },
              { id: 'AUTO_HEDGE', label: 'Delta-Neutral Auto-Hedge' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setActiveTab(tab.id as StudioTab);
                  }}
                  className={`py-2.5 text-xs whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-accent text-ink-primary font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink-primary font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {embedded && (
            <div className="flex items-center gap-2 shrink-0 py-1.5">
              <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                1D VaR95: <strong className="text-rose-400">${riskMetrics.var95_1d_usd.toLocaleString()}</strong>
              </span>
              <button
                type="button"
                onClick={handleDepositMockCollateral}
                className="px-2.5 py-1 bg-surface-card hover:bg-surface-subtle border border-line rounded text-[11px] font-mono font-semibold text-accent whitespace-nowrap shrink-0 transition-colors"
              >
                + Deposit $50K
              </button>
            </div>
          )}
        </div>

        {/* Notification Banner */}
        {feedbackMessage && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-2 rounded-lg text-xs font-mono flex items-center justify-between">
            <span>{feedbackMessage}</span>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="text-emerald-400 hover:text-ink-primary ml-3 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: UNIFIED CROSS-COLLATERAL & MULTI-MARKET POSITIONS */}
        {activeTab === 'PORTFOLIO_MARGIN' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Collateral Basket & Haircuts
                </h3>
                <span className="text-[10px] text-ink-muted font-mono">5 Assets Active</span>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left font-mono tabular-nums text-xs">
                  <thead>
                    <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase">
                      <th className="py-2 px-2">Asset</th>
                      <th className="py-2 px-2 text-right">Balance</th>
                      <th className="py-2 px-2 text-right">Haircut</th>
                      <th className="py-2 px-2 text-right">Effective ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {collateral.map((c) => (
                      <tr key={c.asset} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="py-2.5 px-2 font-semibold text-ink-primary">{c.asset}</td>
                        <td className="py-2.5 px-2 text-right text-ink-primary">{c.balance.toLocaleString()}</td>
                        <td className="py-2.5 px-2 text-right">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              c.haircutPercent === 0
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-accent-soft text-accent'
                            }`}
                          >
                            {c.haircutPercent}%
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold text-accent">
                          ${c.effectiveCollateralUsd.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3 bg-surface-elevated rounded-lg border border-line-subtle text-[11px] text-ink-muted">
                <strong className="text-ink-primary">Universal Collateral Factor:</strong> Tier-1 stablecoins count at
                100%, BTC at 90%, ETH at 85%, and high-beta altcoins at 75% to buffer against flash liquidation spirals.
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Consolidated Positions (Spot, Perp & Options)
                </h3>
                <span className="text-[10px] text-emerald-400 font-mono">Cross-Margined</span>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left font-mono tabular-nums text-xs">
                  <thead>
                    <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase">
                      <th className="py-2 px-2">Market</th>
                      <th className="py-2 px-2">Instrument</th>
                      <th className="py-2 px-2 text-right">Size</th>
                      <th className="py-2 px-2 text-right">Mark</th>
                      <th className="py-2 px-2 text-right">uPnL</th>
                      <th className="py-2 px-2 text-right">IM Req ($)</th>
                      <th className="py-2 px-2 text-right">Delta ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {positions.map((p) => (
                      <tr key={p.id} className="hover:bg-surface-subtle/50 transition-colors">
                        <td className="py-2.5 px-2">
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-surface-elevated border border-line-subtle text-ink-secondary">
                            {p.market}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-ink-primary">{p.symbol}</td>
                        <td className="py-2.5 px-2 text-right font-semibold">
                          <span className={p.side === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}>
                            {p.side === 'LONG' ? '+' : '-'}
                            {p.size}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right text-ink-muted">${p.markPrice.toLocaleString()}</td>
                        <td
                          className={`py-2.5 px-2 text-right font-semibold ${
                            p.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {p.unrealizedPnl >= 0 ? '+' : ''}${p.unrealizedPnl.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 text-right text-ink-muted">
                          ${p.initialMarginReqUsd.toLocaleString()}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-semibold ${
                            p.deltaUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          ${p.deltaUsd.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-2 border-t border-line-subtle grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono tabular-nums">
                <div className="bg-surface-elevated p-2 rounded-lg border border-line-subtle">
                  <span className="text-[10px] font-sans text-ink-muted uppercase block">Portfolio Gamma</span>
                  <span className="text-ink-primary font-semibold">
                    +{riskMetrics.portfolioGammaUsd.toLocaleString()}
                  </span>
                </div>
                <div className="bg-surface-elevated p-2 rounded-lg border border-line-subtle">
                  <span className="text-[10px] font-sans text-ink-muted uppercase block">Portfolio Vega</span>
                  <span className="text-ink-primary font-semibold">+{riskMetrics.portfolioVegaUsd.toLocaleString()}</span>
                </div>
                <div className="bg-surface-elevated p-2 rounded-lg border border-line-subtle">
                  <span className="text-[10px] font-sans text-ink-muted uppercase block">Portfolio Theta</span>
                  <span className="text-rose-400 font-semibold">${riskMetrics.portfolioThetaUsd.toLocaleString()}/day</span>
                </div>
                <div className="bg-surface-elevated p-2 rounded-lg border border-line-subtle">
                  <span className="text-[10px] font-sans text-ink-muted uppercase block">Free Margin</span>
                  <span className="text-emerald-400 font-semibold">${riskMetrics.freeMarginUsd.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MACRO STRESS TESTING */}
        {activeTab === 'STRESS_TESTING' && (
          <div className="space-y-3">
            <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Custom Stress Shock Engine
                </h3>
                <span className="text-[10px] text-ink-muted font-mono">Non-linear Taylor Series Model</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="text-ink-muted font-sans">Underlying Price Shock</span>
                    <span className={`font-semibold ${customPriceShock >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {customPriceShock > 0 ? '+' : ''}
                      {customPriceShock}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-60"
                    max="60"
                    step="1"
                    value={customPriceShock}
                    onChange={(e) => setCustomPriceShock(parseInt(e.target.value, 10))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="text-ink-muted font-sans">Implied Volatility Shift</span>
                    <span className="text-sky-400 font-semibold">+{customVolShock}% Vol</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="150"
                    step="5"
                    value={customVolShock}
                    onChange={(e) => setCustomVolShock(parseInt(e.target.value, 10))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {stressResults.map((s) => (
                <div
                  key={s.preset}
                  className={`bg-surface-card border rounded-xl p-4 space-y-3 transition-colors ${
                    s.isLiquidated ? 'border-rose-500/60 bg-rose-500/5' : 'border-line-subtle hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold text-ink-primary">{s.name}</h4>
                      <span className="text-[10px] text-ink-muted font-mono tabular-nums">
                        Shock: {s.priceShockPercent > 0 ? '+' : ''}
                        {s.priceShockPercent}% Price | +{s.volShockPercent}% Vol
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded font-mono whitespace-nowrap shrink-0 ${
                        s.isLiquidated
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {s.isLiquidated ? 'LIQUIDATED' : 'SOLVENT'}
                    </span>
                  </div>

                  <p className="text-[11px] text-ink-muted leading-relaxed">{s.description}</p>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line-subtle font-mono tabular-nums text-xs">
                    <div>
                      <span className="text-[10px] font-sans text-ink-muted block">Projected PnL</span>
                      <span className={`font-semibold ${s.projectedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {s.projectedPnlUsd >= 0 ? '+' : ''}${s.projectedPnlUsd.toLocaleString()} ({s.projectedPnlPercent}%)
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-sans text-ink-muted block">Post-Shock Margin Util</span>
                      <span className={`font-semibold ${s.postShockMarginUtilization > 80 ? 'text-rose-400' : 'text-ink-primary'}`}>
                        {s.postShockMarginUtilization}%
                      </span>
                    </div>
                  </div>

                  {s.isLiquidated && (
                    <div className="bg-rose-500/10 border border-rose-500/30 p-2 rounded-lg text-[10px] font-mono tabular-nums text-rose-300">
                      Margin Deficit: <strong>${s.marginDeficitUsd.toLocaleString()}</strong> (ADL trigger zone)
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: MONTE CARLO 1,000-PATH SIMULATION */}
        {activeTab === 'MONTE_CARLO' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-line-subtle">
              <div>
                <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                  Monte Carlo 1,000-Path Equity Simulator (GBM + Jump Diffusion)
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Forward probabilistic trajectories derived from current portfolio volatility and correlation structure.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {[15, 30, 60].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setMcHorizonDays(days)}
                    className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      mcHorizonDays === days
                        ? 'bg-accent text-black'
                        : 'bg-surface-elevated text-ink-muted hover:text-ink-primary border border-line-subtle'
                    }`}
                  >
                    {days}D
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full h-64 bg-surface-elevated border border-line-subtle rounded-xl p-3 relative flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-muted z-10">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-cyan-400"></span>
                  95th Pctl: <strong className="text-ink-primary">${monteCarloData.percentile95thEquityUsd.toLocaleString()}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-amber-400"></span>
                  Median (P50): <strong className="text-ink-primary">${monteCarloData.medianFinalEquityUsd.toLocaleString()}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-rose-400"></span>
                  5th Pctl: <strong className="text-ink-primary">${monteCarloData.percentile5thEquityUsd.toLocaleString()}</strong>
                </span>
              </div>

              <svg className="w-full h-44 overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                <line x1="0" y1="25" x2="100" y2="25" stroke="currentColor" className="text-line-subtle" strokeDasharray="2 2" strokeWidth="0.5" />
                <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" className="text-line-subtle" strokeDasharray="2 2" strokeWidth="0.5" />
                <line x1="0" y1="75" x2="100" y2="75" stroke="currentColor" className="text-line-subtle" strokeDasharray="2 2" strokeWidth="0.5" />

                {monteCarloData.trajectories.length > 0 && (
                  <polygon
                    points={`
                      ${monteCarloData.trajectories
                        .map((t, idx) => {
                          const x = (idx / (monteCarloData.trajectories.length - 1)) * 100;
                          const maxVal = monteCarloData.percentile95thEquityUsd * 1.05;
                          const minVal = Math.max(1000, monteCarloData.percentile5thEquityUsd * 0.95);
                          const y = 100 - ((t.p95 - minVal) / (maxVal - minVal)) * 100;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                      ${monteCarloData.trajectories
                        .slice()
                        .reverse()
                        .map((t, idx) => {
                          const realIdx = monteCarloData.trajectories.length - 1 - idx;
                          const x = (realIdx / (monteCarloData.trajectories.length - 1)) * 100;
                          const maxVal = monteCarloData.percentile95thEquityUsd * 1.05;
                          const minVal = Math.max(1000, monteCarloData.percentile5thEquityUsd * 0.95);
                          const y = 100 - ((t.p5 - minVal) / (maxVal - minVal)) * 100;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    `}
                    fill="rgba(6, 182, 212, 0.08)"
                  />
                )}

                <polyline
                  fill="none"
                  stroke="#06B6D4"
                  strokeWidth="1.8"
                  points={monteCarloData.trajectories
                    .map((t, idx) => {
                      const x = (idx / (monteCarloData.trajectories.length - 1)) * 100;
                      const maxVal = monteCarloData.percentile95thEquityUsd * 1.05;
                      const minVal = Math.max(1000, monteCarloData.percentile5thEquityUsd * 0.95);
                      const y = 100 - ((t.p95 - minVal) / (maxVal - minVal)) * 100;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />

                <polyline
                  fill="none"
                  stroke="#FCD535"
                  strokeWidth="2.2"
                  points={monteCarloData.trajectories
                    .map((t, idx) => {
                      const x = (idx / (monteCarloData.trajectories.length - 1)) * 100;
                      const maxVal = monteCarloData.percentile95thEquityUsd * 1.05;
                      const minVal = Math.max(1000, monteCarloData.percentile5thEquityUsd * 0.95);
                      const y = 100 - ((t.p50 - minVal) / (maxVal - minVal)) * 100;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />

                <polyline
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="1.8"
                  points={monteCarloData.trajectories
                    .map((t, idx) => {
                      const x = (idx / (monteCarloData.trajectories.length - 1)) * 100;
                      const maxVal = monteCarloData.percentile95thEquityUsd * 1.05;
                      const minVal = Math.max(1000, monteCarloData.percentile5thEquityUsd * 0.95);
                      const y = 100 - ((t.p5 - minVal) / (maxVal - minVal)) * 100;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              </svg>

              <div className="flex justify-between text-[10px] font-mono tabular-nums text-ink-muted border-t border-line-subtle pt-1">
                <span>Day 0 (${monteCarloData.currentEquityUsd.toLocaleString()})</span>
                <span>Day {Math.round(mcHorizonDays / 2)}</span>
                <span>Day {mcHorizonDays}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums text-xs">
              <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle">
                <span className="text-ink-muted font-sans text-[10px] uppercase block">
                  Probability of Ruin (&lt;40% Eq)
                </span>
                <span className="text-emerald-400 font-semibold text-base">
                  {monteCarloData.ruinProbabilityPercent}%
                </span>
                <span className="text-[10px] font-sans text-ink-muted block">Well-Collateralized Buffer</span>
              </div>

              <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle">
                <span className="text-ink-muted font-sans text-[10px] uppercase block">
                  Expected Median Return
                </span>
                <span className="text-accent font-semibold text-base">
                  +
                  {(
                    ((monteCarloData.medianFinalEquityUsd - monteCarloData.currentEquityUsd) /
                      monteCarloData.currentEquityUsd) *
                    100
                  ).toFixed(1)}
                  %
                </span>
                <span className="text-[10px] text-ink-muted block">
                  +${(monteCarloData.medianFinalEquityUsd - monteCarloData.currentEquityUsd).toLocaleString()} Net
                </span>
              </div>

              <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle">
                <span className="text-ink-muted font-sans text-[10px] uppercase block">
                  Max Simulated Downside (P5)
                </span>
                <span className="text-rose-400 font-semibold text-base">
                  -${(monteCarloData.currentEquityUsd - monteCarloData.percentile5thEquityUsd).toLocaleString()}
                </span>
                <span className="text-[10px] font-sans text-ink-muted block">5th percentile tail drawdown</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CORRELATION HEATMAP */}
        {activeTab === 'CORRELATION_MATRIX' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
              <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                Cross-Asset Pearson Correlation Matrix & Portfolio Beta
              </h3>
              <span className="text-[10px] text-ink-muted font-mono tabular-nums">
                Diversification Ratio: {riskMetrics.diversificationRatio}x
              </span>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-center font-mono tabular-nums text-xs border-collapse">
                <thead>
                  <tr className="text-[10px] font-sans text-ink-muted uppercase">
                    <th className="p-2 text-left">Asset</th>
                    {['BTC', 'ETH', 'SOL', 'BNB', 'SUI', 'GOLD', 'SPY'].map((a) => (
                      <th key={a} className="p-2">
                        {a}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['BTC', 'ETH', 'SOL', 'BNB', 'SUI', 'GOLD', 'SPY'].map((a) => (
                    <tr key={a} className="border-t border-line-subtle">
                      <td className="p-2 text-left font-semibold text-ink-primary">{a}</td>
                      {['BTC', 'ETH', 'SOL', 'BNB', 'SUI', 'GOLD', 'SPY'].map((b) => {
                        const item = correlationItems.find((c) => c.assetA === a && c.assetB === b);
                        const corr = item ? item.correlation : 0;
                        const bg =
                          corr >= 0.8
                            ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                            : corr >= 0.5
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : corr >= 0.2
                            ? 'bg-surface-elevated text-ink-primary'
                            : 'bg-rose-500/15 text-rose-300 font-semibold';

                        return (
                          <td key={b} className={`p-2 ${bg}`}>
                            {corr.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-surface-elevated rounded-lg border border-line-subtle text-xs font-mono tabular-nums text-ink-muted flex flex-col sm:flex-row justify-between gap-2">
              <span>
                Portfolio Beta vs BTC: <strong className="text-ink-primary">{riskMetrics.portfolioBetaBtc}x</strong>
              </span>
              <span>
                Annualized Sharpe Ratio: <strong className="text-emerald-400">{riskMetrics.sharpeRatio}</strong>
              </span>
              <span>
                Effective Independent Bets: <strong className="text-accent">3.8 Assets</strong>
              </span>
            </div>
          </div>
        )}

        {/* TAB 5: DELTA-NEUTRAL AUTO-HEDGE */}
        {activeTab === 'AUTO_HEDGE' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
              <h3 className="text-xs font-semibold text-ink-primary uppercase tracking-wider">
                1-Click Delta-Neutral Rebalancer
              </h3>
              <span className="text-[10px] text-ink-muted font-mono tabular-nums">
                Unhedged Delta: ${riskMetrics.portfolioDeltaUsd.toLocaleString()}
              </span>
            </div>

            <p className="text-xs text-ink-muted">
              Models counter-positions across Perpetual Futures and Options to neutralize directional exposure while preserving carry and basis yield.
            </p>

            <div className="space-y-2.5">
              {hedgingRecommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-surface-elevated border border-line-subtle hover:border-accent/40 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 font-mono tabular-nums text-xs transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          rec.action === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {rec.action} {rec.size} {rec.instrument}
                      </span>
                      <span className="text-ink-muted text-[11px] font-sans">
                        Target Delta Reduction:{' '}
                        <strong className="text-ink-primary font-mono">${rec.deltaReductionUsd.toLocaleString()}</strong>
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted font-sans max-w-xl">{rec.description}</p>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right">
                      <span className="text-[10px] font-sans text-ink-muted block">Est. Margin Outlay</span>
                      <span className="font-semibold text-ink-primary">${rec.estCostUsd.toLocaleString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExecuteHedge(rec)}
                      className="px-3.5 py-2 bg-accent hover:opacity-90 text-black rounded-lg font-semibold transition-opacity whitespace-nowrap shrink-0"
                    >
                      Execute Hedge
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
