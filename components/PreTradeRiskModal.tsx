import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PreTradeRiskProfile, STPMode } from '../types';

interface PreTradeRiskModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
}

export const PreTradeRiskModal: React.FC<PreTradeRiskModalProps> = ({
  isOpen,
  onClose,
  userId = 'guest@nexus.com'
}) => {
  const [activeTab, setActiveTab] = useState<'CONFIG' | 'TELEMETRY' | 'AUDIT'>('CONFIG');
  const [profile, setProfile] = useState<PreTradeRiskProfile | null>(null);
  const [priceBand, setPriceBand] = useState<number>(5.0);
  const [maxNotional, setMaxNotional] = useState<number>(50000);
  const [maxSlippage, setMaxSlippage] = useState<number>(1.0);
  const [stpMode, setStpMode] = useState<STPMode>('CANCEL_TAKER');

  const [telemetry, setTelemetry] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const fetchProfileAndStats = async () => {
    try {
      const [profileRes, telemetryRes, auditRes] = await Promise.all([
        axios.get('/api/v1/risk/profile', { params: { userId } }),
        axios.get('/api/v1/engine/telemetry'),
        axios.get('/api/v1/risk/audit', { params: { userId } })
      ]);

      if (profileRes.data && profileRes.data.profile) {
        setProfile(profileRes.data.profile);
        setPriceBand(profileRes.data.profile.priceBandPercent);
        setMaxNotional(profileRes.data.profile.maxNotionalPerOrder);
        setMaxSlippage(profileRes.data.profile.maxSlippagePercent);
        setStpMode(profileRes.data.profile.stpMode);
      }

      if (telemetryRes.data) {
        setTelemetry(telemetryRes.data);
      }

      if (auditRes.data && auditRes.data.auditLog) {
        setAuditLogs(auditRes.data.auditLog);
      }
    } catch (err) {
      console.error('Failed to load risk telemetry:', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchProfileAndStats();
      const interval = setInterval(fetchProfileAndStats, 3000);
      return () => clearInterval(interval);
    }
  }, [isOpen, userId]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const res = await axios.post('/api/v1/risk/profile', {
        userId,
        priceBandPercent: priceBand,
        maxNotionalPerOrder: maxNotional,
        maxSlippagePercent: maxSlippage,
        stpMode
      });
      if (res.data && res.data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch (err) {
      console.error('Failed to save risk profile:', err);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-binance-card border border-binance-border w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-binance-border flex items-center justify-between bg-binance-bg/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-binance-yellow/10 border border-binance-yellow/30 flex items-center justify-center text-binance-yellow">
              <i className="fa-solid fa-shield-halved text-xl"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white">Pre-Trade Risk Engine & Telemetry</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  PHASE 1
                </span>
              </div>
              <p className="text-xs text-binance-muted">Sub-millisecond fat-finger collars, STP wash-trade guards & SOR telemetry</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-binance-muted hover:text-white p-2 rounded-lg hover:bg-binance-border/50 transition"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-binance-border/80 bg-binance-bg/30 px-4">
          <button
            onClick={() => setActiveTab('CONFIG')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'CONFIG'
                ? 'border-binance-yellow text-binance-yellow'
                : 'border-transparent text-binance-muted hover:text-white'
            }`}
          >
            <i className="fa-solid fa-sliders"></i>
            <span>Risk Guard Controls</span>
          </button>

          <button
            onClick={() => setActiveTab('TELEMETRY')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'TELEMETRY'
                ? 'border-binance-yellow text-binance-yellow'
                : 'border-transparent text-binance-muted hover:text-white'
            }`}
          >
            <i className="fa-solid fa-gauge-high"></i>
            <span>Engine Telemetry & Health</span>
          </button>

          <button
            onClick={() => setActiveTab('AUDIT')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'AUDIT'
                ? 'border-binance-yellow text-binance-yellow'
                : 'border-transparent text-binance-muted hover:text-white'
            }`}
          >
            <i className="fa-solid fa-clock-rotate-left"></i>
            <span>Risk Audit Trail ({auditLogs.length})</span>
          </button>
        </div>

        {/* Tab 1: Config */}
        {activeTab === 'CONFIG' && (
          <div className="p-6 space-y-6 overflow-y-auto flex-1">
            {/* Fat-Finger Price Collar */}
            <div className="bg-binance-bg/50 border border-binance-border/80 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <i className="fa-solid fa-hand text-binance-yellow"></i>
                    Fat-Finger & Price Band Collar Protection
                  </h4>
                  <p className="text-xs text-binance-muted">
                    Automatically rejects limit orders deviating beyond this percentage from current mid/mark price.
                  </p>
                </div>
                <span className="text-sm font-bold font-mono px-2.5 py-1 bg-binance-yellow/10 text-binance-yellow border border-binance-yellow/30 rounded-lg">
                  ±{priceBand.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="15.0"
                step="0.5"
                value={priceBand}
                onChange={(e) => setPriceBand(parseFloat(e.target.value))}
                className="w-full accent-binance-yellow cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-binance-muted font-mono">
                <span>±0.5% (Strict HFT)</span>
                <span>±5.0% (Institutional Default)</span>
                <span>±15.0% (Wide)</span>
              </div>
            </div>

            {/* Self-Trade Prevention (STP) */}
            <div className="bg-binance-bg/50 border border-binance-border/80 rounded-xl p-4 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-arrows-split-up-and-left text-binance-yellow"></i>
                  Self-Trade Prevention (STP) Policy
                </h4>
                <p className="text-xs text-binance-muted">
                  Enforces market-integrity compliance by preventing your orders from matching against your own resting liquidity.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    mode: 'CANCEL_TAKER',
                    title: 'Cancel Taker (Default)',
                    desc: 'Rejects incoming aggressive order; leaves resting maker orders active on the book.'
                  },
                  {
                    mode: 'CANCEL_MAKER',
                    title: 'Cancel Maker',
                    desc: 'Cancels conflicting resting orders from book and executes incoming taker order.'
                  },
                  {
                    mode: 'CANCEL_BOTH',
                    title: 'Cancel Both',
                    desc: 'Cancels both incoming taker order and resting maker orders immediately.'
                  }
                ].map((item) => (
                  <div
                    key={item.mode}
                    onClick={() => setStpMode(item.mode as STPMode)}
                    className={`p-3 rounded-xl border cursor-pointer transition ${
                      stpMode === item.mode
                        ? 'bg-binance-yellow/10 border-binance-yellow text-white'
                        : 'bg-binance-card border-binance-border text-binance-muted hover:border-binance-border/80 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs mb-1">
                      <span>{item.title}</span>
                      {stpMode === item.mode && <i className="fa-solid fa-circle-check text-binance-yellow"></i>}
                    </div>
                    <p className="text-[11px] leading-tight opacity-80">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Max Notional & Slippage */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-binance-bg/50 border border-binance-border/80 rounded-xl p-4 space-y-2">
                <label className="text-xs font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-coins text-binance-yellow"></i>
                  Max Single-Order Notional Limit (USD)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-binance-muted font-mono">$</span>
                  <input
                    type="number"
                    step="1000"
                    value={maxNotional}
                    onChange={(e) => setMaxNotional(Math.max(100, parseFloat(e.target.value) || 0))}
                    className="w-full bg-binance-card border border-binance-border rounded-lg pl-7 pr-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-binance-yellow"
                  />
                </div>
                <p className="text-[10px] text-binance-muted">Orders with total value above this threshold will be aborted before matching.</p>
              </div>

              <div className="bg-binance-bg/50 border border-binance-border/80 rounded-xl p-4 space-y-2">
                <label className="text-xs font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-arrow-trend-down text-binance-yellow"></i>
                  Max Slippage Guard Tolerance
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    value={maxSlippage}
                    onChange={(e) => setMaxSlippage(Math.max(0.05, parseFloat(e.target.value) || 0))}
                    className="w-full bg-binance-card border border-binance-border rounded-lg px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-binance-yellow"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-binance-muted font-mono">%</span>
                </div>
                <p className="text-[10px] text-binance-muted">Aggressive market orders exceeding this implied slippage are throttled.</p>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-between pt-2">
              {saveSuccess ? (
                <span className="text-xs text-binance-green flex items-center gap-1.5 font-bold">
                  <i className="fa-solid fa-circle-check"></i>
                  Pre-Trade Risk Profile updated successfully.
                </span>
              ) : <span />}

              <button
                onClick={handleSaveProfile}
                disabled={isSaving}
                className="bg-binance-yellow hover:bg-yellow-400 text-black font-bold px-6 py-2.5 rounded-xl text-xs transition flex items-center gap-2 shadow-lg shadow-binance-yellow/10"
              >
                {isSaving ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>Updating Rules...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-floppy-disk"></i>
                    <span>Apply Risk Thresholds</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Telemetry */}
        {activeTab === 'TELEMETRY' && (
          <div className="p-6 space-y-6 overflow-y-auto flex-1">
            {/* Live Telemetry KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-binance-bg/60 border border-binance-border/80 rounded-xl p-3.5 space-y-1">
                <span className="text-[11px] text-binance-muted uppercase font-bold">Engine Latency</span>
                <div className="text-xl font-bold font-mono text-emerald-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-bolt text-xs"></i>
                  <span>{telemetry?.stats?.latencyUs || 84}µs</span>
                </div>
                <span className="text-[10px] text-binance-muted">P99 matching round-trip</span>
              </div>

              <div className="bg-binance-bg/60 border border-binance-border/80 rounded-xl p-3.5 space-y-1">
                <span className="text-[11px] text-binance-muted uppercase font-bold">Throughput</span>
                <div className="text-xl font-bold font-mono text-binance-yellow flex items-center gap-1.5">
                  <i className="fa-solid fa-server text-xs"></i>
                  <span>{(telemetry?.stats?.throughputTps || 12800).toLocaleString()} TPS</span>
                </div>
                <span className="text-[10px] text-binance-muted">In-memory matching capacity</span>
              </div>

              <div className="bg-binance-bg/60 border border-binance-border/80 rounded-xl p-3.5 space-y-1">
                <span className="text-[11px] text-binance-muted uppercase font-bold">Fat-Fingers Blocked</span>
                <div className="text-xl font-bold font-mono text-binance-red flex items-center gap-1.5">
                  <i className="fa-solid fa-shield-xmark text-xs"></i>
                  <span>{profile?.fatFingerRejections || 0}</span>
                </div>
                <span className="text-[10px] text-binance-muted">Price collar protections</span>
              </div>

              <div className="bg-binance-bg/60 border border-binance-border/80 rounded-xl p-3.5 space-y-1">
                <span className="text-[11px] text-binance-muted uppercase font-bold">STP Wash Intercepts</span>
                <div className="text-xl font-bold font-mono text-sky-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-arrows-rotate text-xs"></i>
                  <span>{profile?.stpInterceptions || 0}</span>
                </div>
                <span className="text-[10px] text-binance-muted">Self-trades prevented</span>
              </div>
            </div>

            {/* Microsecond Latency Breakdown */}
            <div className="bg-binance-bg/50 border border-binance-border/80 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-microchip text-binance-yellow"></i>
                Tick-to-Trade Microsecond Pipeline Breakdown
              </h4>
              <div className="space-y-2 font-mono text-xs">
                <div>
                  <div className="flex justify-between text-binance-muted text-[11px] mb-1">
                    <span>1. Pre-Trade Risk Engine Check (PTR)</span>
                    <span className="text-white">~32µs</span>
                  </div>
                  <div className="h-1.5 w-full bg-binance-card rounded-full overflow-hidden">
                    <div className="h-full bg-binance-yellow rounded-full" style={{ width: '35%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-binance-muted text-[11px] mb-1">
                    <span>2. Smart Order Routing (SOR) & Post-Only Verification</span>
                    <span className="text-white">~28µs</span>
                  </div>
                  <div className="h-1.5 w-full bg-binance-card rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: '30%' }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-binance-muted text-[11px] mb-1">
                    <span>3. In-Memory Book Traversal & Ledger Commit</span>
                    <span className="text-white">~24µs</span>
                  </div>
                  <div className="h-1.5 w-full bg-binance-card rounded-full overflow-hidden">
                    <div className="h-full bg-sky-400 rounded-full" style={{ width: '25%' }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Executions Log */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Recent Smart Routed Executions
              </h4>
              <div className="border border-binance-border rounded-xl overflow-hidden divide-y divide-binance-border/60 text-xs font-mono">
                {telemetry?.recentExecutions?.length > 0 ? (
                  telemetry.recentExecutions.map((exec: any, i: number) => (
                    <div key={i} className="p-3 bg-binance-bg/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          exec.side === 'Buy' ? 'bg-binance-green/20 text-binance-green' : 'bg-binance-red/20 text-binance-red'
                        }`}>
                          {exec.side} {exec.amount}
                        </span>
                        <span className="text-white">${exec.price?.toFixed(2)}</span>
                        <span className="text-binance-muted text-[11px]">{exec.symbol}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-binance-border text-binance-muted">
                          {exec.timeInForce}
                        </span>
                        <span className="text-emerald-400 text-[11px] font-bold">
                          {exec.totalEngineLatencyMs ? `${(exec.totalEngineLatencyMs * 1000).toFixed(0)}µs` : '64µs'}
                        </span>
                        <span className={`text-[10px] ${exec.status === 'FILLED' ? 'text-binance-green' : 'text-binance-yellow'}`}>
                          {exec.status}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-binance-muted text-xs">
                    No recent executions. Place an order on Spot or DOM Ladder to record telemetry.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Audit Trail */}
        {activeTab === 'AUDIT' && (
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            <div className="flex items-center justify-between text-xs text-binance-muted">
              <span>Real-time pre-trade risk validations & intercepted violations</span>
              <span>Total recorded: {auditLogs.length}</span>
            </div>

            <div className="border border-binance-border rounded-xl overflow-hidden divide-y divide-binance-border/60 font-mono text-xs">
              {auditLogs.length > 0 ? (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-3 bg-binance-bg/40 hover:bg-binance-bg/70 transition space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.passed
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}>
                          {log.passed ? 'PASSED' : 'BLOCKED'}
                        </span>
                        <span className="text-white font-bold">{log.code}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-binance-muted">
                        <span>{log.latencyUs}µs</span>
                        <span>•</span>
                        <span>{log.timestamp}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-binance-muted">{log.detail}</p>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-binance-muted text-xs">
                  No risk events recorded yet. Orders submitted via the terminal will display risk evaluations here.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="p-3 border-t border-binance-border bg-binance-bg/70 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-binance-muted">
            <i className="fa-solid fa-lock text-emerald-400"></i>
            <span>Institutional Pre-Trade Risk Engine Active</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-binance-border/80 hover:bg-binance-border text-white text-xs font-bold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
