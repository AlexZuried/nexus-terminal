import React, { useState, useEffect, useMemo } from 'react';
import { darkPoolService } from '../../services/quant/darkPoolService';
import { soundService } from '../../services/system/soundService';
import { 
  DarkPoolState, 
  AlmgrenChrissParameters, 
  DarkCrossOrder, 
  OtcRfqQuote 
} from '../../types';

interface DarkPoolRfqStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const DarkPoolRfqStudio: React.FC<DarkPoolRfqStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal
}) => {
  const [state, setState] = useState<DarkPoolState>(darkPoolService.getState());
  const [activeTab, setActiveTab] = useState<'ALMGREN' | 'CROSSING' | 'RFQ' | 'BLOTTER'>('ALMGREN');

  // Almgren-Chriss Solver State
  const [almgrenParams, setAlmgrenParams] = useState<AlmgrenChrissParameters>({
    asset: 'BTC/USDT',
    initialShares: 250,
    currentMidPrice: 66250,
    executionHorizonHours: 4,
    intervalsCount: 20,
    riskAversion: 2.5e-6,
    dailyVolatility: 0.042,
    temporaryImpactEta: 3.2e-6,
    permanentImpactGamma: 1.5e-7
  });

  // Dark Order Placement Form State
  const [darkAsset, setDarkAsset] = useState('BTC/USDT');
  const [darkSide, setDarkSide] = useState<'BUY' | 'SELL'>('BUY');
  const [darkSize, setDarkSize] = useState('15');
  const [darkPegType, setDarkPegType] = useState<'MIDPOINT_PEG' | 'VWAP_PEG' | 'DARK_LIMIT'>('MIDPOINT_PEG');
  const [darkMinQty, setDarkMinQty] = useState('2');

  // RFQ Request Form State
  const [rfqAsset, setRfqAsset] = useState('BTC/USDT');
  const [rfqSide, setRfqSide] = useState<'BUY' | 'SELL'>('BUY');
  const [rfqSizeNotional, setRfqSizeNotional] = useState(1000000);
  const [isRequestingRfq, setIsRequestingRfq] = useState(false);

  // Subscribe to service state
  useEffect(() => {
    const unsubscribe = darkPoolService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  // Update Almgren plan on parameter change
  const currentPlan = useMemo(() => {
    return darkPoolService.calculateAlmgrenChrissPlan(almgrenParams);
  }, [almgrenParams]);

  const handleAssetChange = (newAsset: string) => {
    const prices: Record<string, number> = {
      'BTC/USDT': 66250,
      'ETH/USDT': 3485,
      'SOL/USDT': 152.4,
      'AVAX/USDT': 28.5,
      'SUI/USDT': 1.95
    };
    const defaultTokens: Record<string, number> = {
      'BTC/USDT': 250,
      'ETH/USDT': 4000,
      'SOL/USDT': 65000,
      'AVAX/USDT': 300000,
      'SUI/USDT': 4000000
    };

    setAlmgrenParams(prev => ({
      ...prev,
      asset: newAsset,
      currentMidPrice: prices[newAsset] || 66250,
      initialShares: defaultTokens[newAsset] || 100
    }));
  };

  const handlePlaceDarkOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const tokenQty = parseFloat(darkSize);
    if (isNaN(tokenQty) || tokenQty <= 0) return;

    const midPrices: Record<string, number> = {
      'BTC/USDT': 66250,
      'ETH/USDT': 3485,
      'SOL/USDT': 152.4,
      'AVAX/USDT': 28.5,
      'SUI/USDT': 1.95
    };
    const mid = midPrices[darkAsset] || 66250;

    darkPoolService.placeDarkOrder({
      asset: darkAsset,
      side: darkSide,
      sizeTokens: tokenQty,
      notionalUsd: tokenQty * mid,
      pegType: darkPegType,
      minQuantityTokens: parseFloat(darkMinQty) || 1,
      institutionTag: 'YOU (PORTFOLIO_DESK)'
    });
  };

  const handleRequestRfq = () => {
    setIsRequestingRfq(true);
    darkPoolService.requestOtcRfq(rfqAsset, rfqSide, rfqSizeNotional);
    setTimeout(() => setIsRequestingRfq(false), 400);
  };

  const handleExecuteRfq = (rfqId: string) => {
    darkPoolService.executeRfqQuote(rfqId);
  };

  const handleCommitPlanToCrossing = () => {
    soundService.playSuccess();
    darkPoolService.placeDarkOrder({
      asset: currentPlan.asset,
      side: 'SELL',
      sizeTokens: currentPlan.initialShares * 0.25,
      notionalUsd: currentPlan.totalNotionalUsd * 0.25,
      pegType: 'MIDPOINT_PEG',
      minQuantityTokens: currentPlan.initialShares * 0.05,
      institutionTag: 'ALMGREN_EXECUTION_AGENT'
    });
    setActiveTab('CROSSING');
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans overflow-y-auto select-none">
      {/* Top Header & Executive Command Bar (Standalone only) */}
      {!embedded && (
        <>
          <header className="shrink-0 border-b border-line-subtle bg-surface-elevated px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="text-sm sm:text-base font-display font-semibold text-ink-primary tracking-tight">
                  Institutional Dark Pool &amp; Bilateral RFQ Studio
                </h1>
                <span className="text-[11px] font-mono text-emerald-400">
                  Zero Market Impact
                </span>
              </div>
              <p className="text-[11px] text-ink-muted truncate mt-0.5">
                Almgren-Chriss Optimal Execution Trajectory · Midpoint Crossing Network · Multi-Dealer OTC RFQ
              </p>
            </div>

            <div className="flex items-center gap-2">
              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary rounded-lg text-xs transition whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}

              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle border border-line text-ink-muted hover:text-ink-primary rounded-lg text-xs transition whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </header>

          {/* Institutional Microstructure HUD Banner */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 px-4 py-3 bg-surface-elevated/40 border-b border-line-subtle font-mono tabular-nums">
            <div className="bg-surface-card border border-line-subtle p-2.5 rounded-lg">
              <div className="text-[10px] font-sans text-ink-muted uppercase tracking-wider">Total Volume Cleared</div>
              <div className="text-base font-bold text-emerald-400 mt-0.5">
                ${(state.totalVolumeClearedUsd / 1000000).toFixed(2)}M
              </div>
              <div className="text-[10px] font-sans text-ink-muted mt-0.5">
                Atomic Bilateral Settlement
              </div>
            </div>

            <div className="bg-surface-card border border-line-subtle p-2.5 rounded-lg">
              <div className="text-[10px] font-sans text-ink-muted uppercase tracking-wider">Total Slippage Saved</div>
              <div className="text-base font-bold text-sky-400 mt-0.5">
                ${state.totalSlippageSavedUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div className="text-[10px] font-sans text-ink-muted mt-0.5">
                vs. Lit Central Order Book
              </div>
            </div>

            <div className="bg-surface-card border border-line-subtle p-2.5 rounded-lg">
              <div className="text-[10px] font-sans text-ink-muted uppercase tracking-wider">Avg Price Improvement</div>
              <div className="text-base font-bold text-accent mt-0.5">
                +{state.averageImprovementBps.toFixed(1)} bps
              </div>
              <div className="text-[10px] font-sans text-ink-muted mt-0.5">
                50% Lit Spread Capture
              </div>
            </div>

            <div className="bg-surface-card border border-line-subtle p-2.5 rounded-lg">
              <div className="text-[10px] font-sans text-ink-muted uppercase tracking-wider">Midpoint Match Ratio</div>
              <div className="text-base font-bold text-ink-primary mt-0.5">
                86.4%
              </div>
              <div className="text-[10px] font-sans text-ink-muted mt-0.5">
                Zero Adverse Selection
              </div>
            </div>

            <div className="bg-surface-card border border-line-subtle p-2.5 rounded-lg col-span-2 md:col-span-1">
              <div className="text-[10px] font-sans text-ink-muted uppercase tracking-wider">Active Participants</div>
              <div className="text-base font-bold text-ink-primary mt-0.5">
                {state.activeCrossingParticipants} Desks
              </div>
              <div className="text-[10px] font-sans text-emerald-400 mt-0.5">
                Tier-1 MMs &amp; Quant Desks
              </div>
            </div>
          </div>
        </>
      )}

      {/* Main Studio Navigation Tabs */}
      <div className="shrink-0 flex items-center gap-5 px-4 border-b border-line-subtle bg-surface-elevated/40 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => { soundService.playClick(); setActiveTab('ALMGREN'); }}
          className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'ALMGREN'
              ? 'text-ink-primary border-accent font-semibold'
              : 'text-ink-muted border-transparent hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-chart-line text-[11px]"></i>
          <span>Almgren-Chriss Trajectory</span>
        </button>

        <button
          type="button"
          onClick={() => { soundService.playClick(); setActiveTab('CROSSING'); }}
          className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'CROSSING'
              ? 'text-ink-primary border-accent font-semibold'
              : 'text-ink-muted border-transparent hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-arrows-turn-to-dots text-[11px]"></i>
          <span>Dark Crossing Network</span>
          <span className="text-[11px] font-mono tabular-nums text-accent">
            ({state.activeRestingOrders.filter(o => o.status === 'RESTING').length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => { soundService.playClick(); setActiveTab('RFQ'); }}
          className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'RFQ'
              ? 'text-ink-primary border-accent font-semibold'
              : 'text-ink-muted border-transparent hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-handshake text-[11px]"></i>
          <span>Bilateral OTC RFQ</span>
          {state.activeRfqQuotes.length > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-emerald-400">
              ({state.activeRfqQuotes.length})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => { soundService.playClick(); setActiveTab('BLOTTER'); }}
          className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === 'BLOTTER'
              ? 'text-ink-primary border-accent font-semibold'
              : 'text-ink-muted border-transparent hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-list-check text-[11px]"></i>
          <span>Trade Blotter &amp; Clearing</span>
          <span className="text-[11px] font-mono tabular-nums text-ink-muted">
            ({state.tradeBlotter.length})
          </span>
        </button>
      </div>

      {/* Main Tab Content */}
      <div className="p-4 flex-1">
        {/* TAB 1: ALMGREN-CHRISS OPTIMAL TRAJECTORY SIMULATOR */}
        {activeTab === 'ALMGREN' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Parameter Control Dock */}
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
                  <i className="fa-solid fa-sliders text-accent"></i>
                  <span>Trajectory Parameters</span>
                </span>
                <span className="text-[10px] text-ink-muted font-mono">Almgren-Chriss (2000)</span>
              </div>

              <div>
                <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Target Crypto Asset</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'AVAX/USDT', 'SUI/USDT'].map(asset => (
                    <button
                      key={asset}
                      type="button"
                      onClick={() => handleAssetChange(asset)}
                      className={`px-2 py-1.5 text-xs font-mono rounded border transition ${
                        almgrenParams.asset === asset
                          ? 'bg-accent-soft text-accent border-accent/50 font-semibold'
                          : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                      }`}
                    >
                      {asset.split('/')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">
                    Block Size ({almgrenParams.asset.split('/')[0]})
                  </label>
                  <input
                    type="number"
                    value={almgrenParams.initialShares}
                    onChange={e => setAlmgrenParams({ ...almgrenParams, initialShares: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Reference Mid ($)</label>
                  <input
                    type="number"
                    value={almgrenParams.currentMidPrice}
                    onChange={e => setAlmgrenParams({ ...almgrenParams, currentMidPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Horizon T (Hours)</label>
                  <select
                    value={almgrenParams.executionHorizonHours}
                    onChange={e => setAlmgrenParams({ ...almgrenParams, executionHorizonHours: parseFloat(e.target.value) })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  >
                    <option value={1}>1.0 Hour (Aggressive)</option>
                    <option value={2}>2.0 Hours</option>
                    <option value={4}>4.0 Hours (Standard)</option>
                    <option value={8}>8.0 Hours (Passive)</option>
                    <option value={24}>24.0 Hours (All-Day TWAP)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Intervals Count (N)</label>
                  <select
                    value={almgrenParams.intervalsCount}
                    onChange={e => setAlmgrenParams({ ...almgrenParams, intervalsCount: parseInt(e.target.value, 10) })}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                  >
                    <option value={10}>10 Intervals</option>
                    <option value={20}>20 Intervals</option>
                    <option value={40}>40 Intervals</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-ink-muted uppercase">Risk Aversion (λ)</span>
                  <span className="text-sky-400 font-mono tabular-nums font-semibold">{almgrenParams.riskAversion.toExponential(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.0000005"
                  max="0.000015"
                  step="0.0000005"
                  value={almgrenParams.riskAversion}
                  onChange={e => setAlmgrenParams({ ...almgrenParams, riskAversion: parseFloat(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-ink-muted font-mono mt-0.5">
                  <span>Passive / Low Cost</span>
                  <span>Urgent / High Var Penalty</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-ink-muted uppercase">Asset Daily Volatility (σ)</span>
                  <span className="text-accent font-mono tabular-nums font-semibold">{(almgrenParams.dailyVolatility * 100).toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min="0.02"
                  max="0.09"
                  step="0.005"
                  value={almgrenParams.dailyVolatility}
                  onChange={e => setAlmgrenParams({ ...almgrenParams, dailyVolatility: parseFloat(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="bg-surface-elevated border border-line-subtle p-3 rounded-lg mt-auto font-mono tabular-nums">
                <div className="flex justify-between text-xs">
                  <span className="font-sans text-ink-muted">Total Block Notional:</span>
                  <span className="text-ink-primary font-semibold">${currentPlan.totalNotionalUsd.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs mt-1">
                  <span className="font-sans text-ink-muted">Estimated Slippage Saved:</span>
                  <span className="text-emerald-400 font-semibold">
                    +${currentPlan.estimatedSavingsUsd.toLocaleString()} ({currentPlan.estimatedSavingsBps} bps)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCommitPlanToCrossing}
                  className="w-full mt-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-sans font-semibold text-xs rounded-lg transition flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-play text-[10px]"></i>
                  <span>Commit Trajectory to Dark Pool</span>
                </button>
              </div>
            </div>

            {/* Right Visualization & Math Deck */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              <div className="bg-surface-card border border-line-subtle rounded-xl p-3.5">
                <div className="flex flex-wrap items-center justify-between border-b border-line-subtle pb-2 mb-2.5 gap-2">
                  <div className="flex items-center gap-2">
                    <i className="fa-solid fa-square-root-variable text-accent text-xs"></i>
                    <span className="text-xs font-display font-semibold text-ink-primary">
                      Almgren-Chriss Optimal Liquidation Equation
                    </span>
                  </div>
                  <span className="text-[11px] text-ink-muted font-mono tabular-nums">
                    Urgency κ = {currentPlan.urgencyKappa} · Half-Life = {currentPlan.halfLifeHours}h
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono bg-surface-primary p-2.5 rounded-lg border border-line-subtle">
                  <div>
                    <div className="text-ink-muted font-sans text-[10px] uppercase">Optimal Holdings Decay</div>
                    <div className="text-sky-400 font-semibold mt-0.5">
                      x(t) = X₀ · [ sinh(κ(T - t)) / sinh(κT) ]
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-muted font-sans text-[10px] uppercase">Urgency Parameter</div>
                    <div className="text-accent font-semibold mt-0.5">
                      κ ≈ √[ (λ · σ²) / η ]
                    </div>
                  </div>
                </div>
              </div>

              {/* Trajectory Comparison SVG Curve */}
              <div className="bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col">
                <div className="flex flex-wrap items-center justify-between mb-3 gap-2">
                  <span className="text-xs font-display font-semibold text-ink-primary">
                    Holdings Trajectory Over Time (Shares Remaining)
                  </span>
                  <div className="flex items-center gap-4 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-cyan-400"></span>
                      <span className="text-sky-400 font-semibold">Almgren-Chriss Optimal</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-slate-500"></span>
                      <span className="text-ink-muted">Naive Linear TWAP</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-amber-400"></span>
                      <span className="text-accent">Front-Loaded Aggressive</span>
                    </div>
                  </div>
                </div>

                <div className="w-full h-64 bg-surface-primary border border-line-subtle rounded-lg p-2 relative">
                  <svg className="w-full h-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                    {[0, 60, 120, 180, 240].map(y => (
                      <line key={y} x1="40" y1={y} x2="590" y2={y} stroke="rgba(148,163,184,0.16)" strokeWidth="1" strokeDasharray="3,3" />
                    ))}

                    <polyline
                      fill="none"
                      stroke="#64748B"
                      strokeWidth="2"
                      strokeDasharray="5,5"
                      points={currentPlan.trajectory.map(p => {
                        const x = 40 + (p.step / currentPlan.trajectory.length) * 550;
                        const y = 220 - (p.twapHoldingsRemaining / currentPlan.initialShares) * 200;
                        return `${x},${y}`;
                      }).join(' ')}
                    />

                    <polyline
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="1.5"
                      points={currentPlan.trajectory.map(p => {
                        const x = 40 + (p.step / currentPlan.trajectory.length) * 550;
                        const y = 220 - (p.aggressiveHoldingsRemaining / currentPlan.initialShares) * 200;
                        return `${x},${y}`;
                      }).join(' ')}
                    />

                    <polyline
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="3"
                      points={currentPlan.trajectory.map(p => {
                        const x = 40 + (p.step / currentPlan.trajectory.length) * 550;
                        const y = 220 - (p.optimalHoldingsRemaining / currentPlan.initialShares) * 200;
                        return `${x},${y}`;
                      }).join(' ')}
                    />

                    {currentPlan.trajectory.filter((_, idx) => idx % 2 === 0).map(p => {
                      const x = 40 + (p.step / currentPlan.trajectory.length) * 550;
                      const y = 220 - (p.optimalHoldingsRemaining / currentPlan.initialShares) * 200;
                      return (
                        <circle key={p.step} cx={x} cy={y} r="3.5" fill="var(--bg-primary)" stroke="#06B6D4" strokeWidth="2" />
                      );
                    })}
                  </svg>

                  <div className="absolute bottom-1 left-12 right-4 flex justify-between text-[10px] text-ink-muted font-mono tabular-nums">
                    <span>T = 0.0h</span>
                    <span>T = {(currentPlan.trajectory[Math.floor(currentPlan.trajectory.length / 2)]?.timeHours || 2)}h</span>
                    <span>T = {almgrenParams.executionHorizonHours}.0h</span>
                  </div>
                  <div className="absolute top-2 left-2 text-[10px] text-ink-muted font-mono tabular-nums">
                    {currentPlan.initialShares} tokens
                  </div>
                  <div className="absolute bottom-4 left-2 text-[10px] text-ink-muted font-mono tabular-nums">
                    0 tokens
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 font-mono tabular-nums">
                  <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Expected Impact Cost</div>
                    <div className="text-xs font-bold text-ink-primary mt-0.5">
                      ${currentPlan.expectedTotalCostUsd.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">TWAP Cost Benchmark</div>
                    <div className="text-xs font-bold text-ink-secondary mt-0.5">
                      ${currentPlan.twapExpectedCostUsd.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">95% Cost VaR</div>
                    <div className="text-xs font-bold text-accent mt-0.5">
                      ${currentPlan.valueAtRisk95Usd.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                    <div className="text-[10px] font-sans text-ink-muted uppercase">Slippage Saved</div>
                    <div className="text-xs font-bold text-emerald-400 mt-0.5">
                      +${currentPlan.estimatedSavingsUsd.toLocaleString()} ({currentPlan.estimatedSavingsBps} bps)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DARK CROSSING NETWORK (INTERNAL POOL) */}
        {activeTab === 'CROSSING' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Dark Order Entry Ticket */}
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                <span className="text-xs font-display font-semibold text-emerald-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-file-invoice-dollar"></i>
                  <span>Dark Crossing Order Ticket</span>
                </span>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded font-mono font-semibold">
                  ANONYMOUS
                </span>
              </div>

              <form onSubmit={handlePlaceDarkOrder} className="flex flex-col gap-3">
                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Asset</label>
                  <select
                    value={darkAsset}
                    onChange={e => setDarkAsset(e.target.value)}
                    className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono text-ink-primary focus:outline-none focus:border-accent"
                  >
                    <option value="BTC/USDT">BTC/USDT ($66,250)</option>
                    <option value="ETH/USDT">ETH/USDT ($3,485)</option>
                    <option value="SOL/USDT">SOL/USDT ($152.40)</option>
                    <option value="AVAX/USDT">AVAX/USDT ($28.50)</option>
                    <option value="SUI/USDT">SUI/USDT ($1.95)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDarkSide('BUY')}
                    className={`py-2 text-xs font-semibold rounded border transition ${
                      darkSide === 'BUY'
                        ? 'bg-emerald-500 text-black border-emerald-500'
                        : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                    }`}
                  >
                    BUY (CROSS)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDarkSide('SELL')}
                    className={`py-2 text-xs font-semibold rounded border transition ${
                      darkSide === 'SELL'
                        ? 'bg-rose-500 text-black border-rose-500'
                        : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                    }`}
                  >
                    SELL (CROSS)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">
                      Quantity ({darkAsset.split('/')[0]})
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={darkSize}
                      onChange={e => setDarkSize(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Min Fill Qty</label>
                    <input
                      type="number"
                      step="any"
                      value={darkMinQty}
                      onChange={e => setDarkMinQty(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Crossing Peg Mechanism</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'MIDPOINT_PEG', label: 'Midpoint Peg' },
                      { id: 'VWAP_PEG', label: 'VWAP Peg' },
                      { id: 'DARK_LIMIT', label: 'Dark Limit' }
                    ].map(peg => (
                      <button
                        key={peg.id}
                        type="button"
                        onClick={() => setDarkPegType(peg.id as typeof darkPegType)}
                        className={`px-2 py-1 text-[11px] rounded border transition ${
                          darkPegType === peg.id
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/50 font-semibold'
                            : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                        }`}
                      >
                        {peg.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-surface-elevated p-2.5 rounded text-[11px] text-ink-muted border border-line-subtle flex items-start gap-2">
                  <i className="fa-solid fa-lock text-emerald-400 mt-0.5"></i>
                  <span>Zero pre-trade display. Resting order is invisible to public order book and DOM ladder.</span>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs rounded-lg transition flex items-center justify-center gap-2 mt-1"
                >
                  <i className="fa-solid fa-paper-plane text-[11px]"></i>
                  <span>Submit to Dark Crossing Network</span>
                </button>
              </form>
            </div>

            {/* Active Dark Pool Depth & User Orders */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
                <div className="flex items-center justify-between border-b border-line-subtle pb-2 mb-3">
                  <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
                    <i className="fa-solid fa-user-shield text-sky-400"></i>
                    <span>Your Active Resting Orders ({state.userOrders.length})</span>
                  </span>
                  <span className="text-[11px] text-ink-muted">Continuous Crossing Engine Active</span>
                </div>

                {state.userOrders.length === 0 ? (
                  <div className="text-center py-6 text-ink-muted text-xs">
                    No active user orders in the dark crossing pool. Use the ticket to place an anonymous block cross.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono tabular-nums">
                      <thead>
                        <tr className="text-ink-muted font-sans text-[10px] uppercase border-b border-line-subtle text-left">
                          <th className="pb-2">Order ID</th>
                          <th className="pb-2">Asset</th>
                          <th className="pb-2">Side</th>
                          <th className="pb-2">Size</th>
                          <th className="pb-2">Filled</th>
                          <th className="pb-2">Peg Type</th>
                          <th className="pb-2">Status</th>
                          <th className="pb-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle">
                        {state.userOrders.map((order: DarkCrossOrder) => (
                          <tr key={order.id} className="hover:bg-surface-subtle/50">
                            <td className="py-2.5 text-ink-secondary font-semibold">{order.id}</td>
                            <td className="py-2.5 text-ink-primary">{order.asset}</td>
                            <td className={`py-2.5 font-semibold ${order.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {order.side}
                            </td>
                            <td className="py-2.5 text-ink-secondary">{order.sizeTokens} tokens</td>
                            <td className="py-2.5 text-sky-400">
                              {order.filledSizeTokens} ({((order.filledSizeTokens / order.sizeTokens) * 100).toFixed(0)}%)
                            </td>
                            <td className="py-2.5 text-ink-muted">{order.pegType}</td>
                            <td className="py-2.5">
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                                order.status === 'FILLED' ? 'bg-emerald-500/15 text-emerald-400' :
                                order.status === 'PARTIALLY_FILLED' ? 'bg-sky-500/15 text-sky-400' :
                                order.status === 'CANCELLED' ? 'bg-surface-subtle text-ink-muted' :
                                'bg-accent-soft text-accent'
                              }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              {order.status === 'RESTING' && (
                                <button
                                  type="button"
                                  onClick={() => darkPoolService.cancelDarkOrder(order.id)}
                                  className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 bg-rose-500/10 rounded border border-rose-500/20 transition"
                                >
                                  Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
                <div className="flex items-center justify-between border-b border-line-subtle pb-2 mb-3">
                  <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
                    <i className="fa-solid fa-landmark text-accent"></i>
                    <span>Resting Institutional Liquidity Book ({state.activeRestingOrders.length} Desks)</span>
                  </span>
                  <span className="text-[11px] text-emerald-400 font-mono">
                    Live Crossing Active
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="text-ink-muted font-sans text-[10px] uppercase border-b border-line-subtle text-left">
                        <th className="pb-2">Desk Identifier</th>
                        <th className="pb-2">Asset</th>
                        <th className="pb-2">Interest</th>
                        <th className="pb-2">Available Size</th>
                        <th className="pb-2">Notional ($)</th>
                        <th className="pb-2">Peg Rule</th>
                        <th className="pb-2">Min Fill</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {state.activeRestingOrders.map((order: DarkCrossOrder) => (
                        <tr key={order.id} className="hover:bg-surface-subtle/50">
                          <td className="py-2 text-sky-400 font-semibold">{order.institutionTag}</td>
                          <td className="py-2 text-ink-primary">{order.asset}</td>
                          <td className={`py-2 font-semibold ${order.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {order.side}
                          </td>
                          <td className="py-2 text-ink-secondary">{order.sizeTokens - order.filledSizeTokens} tokens</td>
                          <td className="py-2 text-ink-primary">${(order.notionalUsd / 1000).toFixed(0)}k</td>
                          <td className="py-2 text-accent">{order.pegType}</td>
                          <td className="py-2 text-ink-muted">{order.minQuantityTokens}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BILATERAL OTC RFQ MULTIPLEXER */}
        {activeTab === 'RFQ' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                <span className="text-xs font-display font-semibold text-accent flex items-center gap-1.5">
                  <i className="fa-solid fa-satellite-dish"></i>
                  <span>Multi-Dealer RFQ Multiplexer</span>
                </span>
                <span className="text-[11px] text-ink-muted">5 Dealers Streaming</span>
              </div>

              <div>
                <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Target Asset</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'AVAX/USDT', 'SUI/USDT'].map(asset => (
                    <button
                      key={asset}
                      type="button"
                      onClick={() => setRfqAsset(asset)}
                      className={`px-2 py-1.5 text-xs font-mono rounded border transition ${
                        rfqAsset === asset
                          ? 'bg-accent-soft text-accent border-accent/50 font-semibold'
                          : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                      }`}
                    >
                      {asset.split('/')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRfqSide('BUY')}
                  className={`py-2 text-xs font-semibold rounded border transition ${
                    rfqSide === 'BUY'
                      ? 'bg-emerald-500 text-black border-emerald-500'
                      : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                  }`}
                >
                  BUY BLOCK
                </button>
                <button
                  type="button"
                  onClick={() => setRfqSide('SELL')}
                  className={`py-2 text-xs font-semibold rounded border transition ${
                    rfqSide === 'SELL'
                      ? 'bg-rose-500 text-black border-rose-500'
                      : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                  }`}
                >
                  SELL BLOCK
                </button>
              </div>

              <div>
                <label className="text-[10px] text-ink-muted uppercase tracking-wider block mb-1">Block Notional Sizing</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: '$250K', val: 250000 },
                    { label: '$500K', val: 500000 },
                    { label: '$1.0M', val: 1000000 },
                    { label: '$2.5M', val: 2500000 },
                    { label: '$5.0M', val: 5000000 },
                    { label: '$10.0M', val: 10000000 }
                  ].map(chip => (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => setRfqSizeNotional(chip.val)}
                      className={`px-2 py-1.5 text-xs font-mono tabular-nums rounded border transition ${
                        rfqSizeNotional === chip.val
                          ? 'bg-accent-soft text-accent border-accent/50 font-semibold'
                          : 'bg-surface-elevated text-ink-muted border-line-subtle hover:text-ink-primary'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleRequestRfq}
                disabled={isRequestingRfq}
                className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-semibold text-xs rounded-lg transition flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
              >
                <i className="fa-solid fa-bolt" aria-hidden="true"></i>
                <span>{isRequestingRfq ? 'Streaming Live Quotes...' : 'Request Live Competitive Quotes'}</span>
              </button>
            </div>

            <div className="lg:col-span-8 bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between border-b border-line-subtle pb-2 gap-2">
                <span className="text-xs font-display font-semibold text-ink-primary">
                  Competitive Dealer Quotes ({rfqAsset} · ${rfqSizeNotional.toLocaleString()} {rfqSide})
                </span>
                {state.activeRfqQuotes.length > 0 && (
                  <span className="text-[11px] text-accent font-mono tabular-nums">
                    Firm executable for {state.activeRfqQuotes[0].expiresInSeconds}s
                  </span>
                )}
              </div>

              {state.activeRfqQuotes.length === 0 ? (
                <div className="text-center py-16 text-ink-muted text-xs flex flex-col items-center gap-2">
                  <i className="fa-solid fa-satellite-dish text-2xl text-ink-muted/60"></i>
                  <span>No active RFQ requested. Click "Request Live Competitive Quotes" to stream firm prices.</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {state.activeRfqQuotes.map((quote: OtcRfqQuote, idx: number) => {
                    const isBest = idx === 0;
                    const execPrice = quote.side === 'BUY' ? quote.askPrice : quote.bidPrice;

                    return (
                      <div
                        key={quote.rfqId}
                        className={`p-3 rounded-lg border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isBest
                            ? 'bg-accent-soft border-accent/50'
                            : 'bg-surface-elevated border-line-subtle'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-7 h-7 rounded flex items-center justify-center text-xs font-bold font-mono tabular-nums ${
                            isBest ? 'bg-accent text-black' : 'bg-surface-card text-ink-secondary'
                          }`}>
                            #{idx + 1}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-ink-primary">{quote.dealerName}</span>
                              {isBest && (
                                <span className="text-[10px] bg-accent/20 text-accent px-1.5 py-0.5 rounded font-mono font-semibold">
                                  BEST QUOTE
                                </span>
                              )}
                              <span className="text-[10px] bg-surface-primary text-ink-muted px-1.5 py-0.5 rounded font-mono">
                                {quote.dealerTier}
                              </span>
                            </div>
                            <div className="text-[11px] text-ink-muted font-mono tabular-nums mt-0.5">
                              Spread: {quote.spreadBps} bps · Price Improvement: <span className="text-emerald-400 font-semibold">+{quote.improvementVsLitBps} bps</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right font-mono tabular-nums">
                            <div className="text-sm font-bold text-ink-primary">${execPrice.toLocaleString()}</div>
                            <div className="text-[10px] text-ink-muted">
                              {(quote.sizeNotionalUsd / execPrice).toFixed(3)} tokens
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleExecuteRfq(quote.rfqId)}
                            disabled={quote.expiresInSeconds <= 0}
                            className={`px-3.5 py-2 rounded-lg text-xs font-mono tabular-nums font-semibold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                              quote.expiresInSeconds > 0
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                                : 'bg-surface-subtle text-ink-muted cursor-not-allowed'
                            }`}
                          >
                            <i className="fa-solid fa-bolt"></i>
                            <span>Execute ({quote.expiresInSeconds}s)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: TRADE BLOTTER & CLEARING LOG */}
        {activeTab === 'BLOTTER' && (
          <div className="bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-display font-semibold text-ink-primary flex items-center gap-1.5">
                <i className="fa-solid fa-list-check text-accent"></i>
                <span>Dark Cross &amp; OTC Settlement Blotter</span>
              </span>
              <span className="text-[11px] text-ink-muted">
                Real-Time Institutional Clearing Stream
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="text-ink-muted font-sans text-[10px] uppercase border-b border-line-subtle text-left">
                    <th className="pb-2">Execution ID</th>
                    <th className="pb-2">Timestamp</th>
                    <th className="pb-2">Asset</th>
                    <th className="pb-2">Side</th>
                    <th className="pb-2">Size</th>
                    <th className="pb-2">Executed Price</th>
                    <th className="pb-2">Price Improvement</th>
                    <th className="pb-2">Mechanism</th>
                    <th className="pb-2">Counterparties</th>
                    <th className="pb-2 text-right">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {state.tradeBlotter.map(trade => (
                    <tr key={trade.id} className="hover:bg-surface-subtle/50">
                      <td className="py-2.5 text-sky-400 font-semibold">{trade.id}</td>
                      <td className="py-2.5 text-ink-muted">{new Date(trade.timestamp).toLocaleTimeString()}</td>
                      <td className="py-2.5 text-ink-primary font-semibold">{trade.asset}</td>
                      <td className={`py-2.5 font-semibold ${trade.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {trade.side}
                      </td>
                      <td className="py-2.5 text-ink-secondary">{trade.sizeTokens} (${(trade.notionalUsd / 1000).toFixed(0)}k)</td>
                      <td className="py-2.5 text-ink-primary font-semibold">${trade.executionPrice.toLocaleString()}</td>
                      <td className="py-2.5 text-emerald-400 font-semibold">
                        +{trade.priceImprovementBps} bps (+${trade.slippageSavedUsd.toLocaleString()})
                      </td>
                      <td className="py-2.5">
                        <span className="text-[10px] bg-surface-elevated text-ink-secondary px-1.5 py-0.5 rounded">
                          {trade.matchMechanism}
                        </span>
                      </td>
                      <td className="py-2.5 text-ink-secondary text-[11px]">
                        {trade.counterpartyA} ⇄ {trade.counterpartyB}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded font-semibold">
                          {trade.settlementType}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
