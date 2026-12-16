import React, { useState } from 'react';
import { UserProfile } from '../../types';
import { soundService } from '../../services/system/soundService';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
  onOpenSettings?: () => void;
  onLogout?: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onOpenSettings,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SECURITY' | 'PREFERENCES' | 'API'>('OVERVIEW');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [whitelistEnabled, setWhitelistEnabled] = useState(true);
  const [antiPhishingCode, setAntiPhishingCode] = useState('NEXUS-2026');
  const [soundEnabled, setSoundEnabled] = useState(!soundService.getIsMuted());
  const [defaultLeverage, setDefaultLeverage] = useState(10);
  const [defaultSlippage, setDefaultSlippage] = useState('0.5%');
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen) return null;

  const accountId = 'NEX-8849-0129';

  const handleCopyId = () => {
    navigator.clipboard?.writeText(accountId);
    setCopiedId(true);
    soundService.playClick();
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleToggleSound = () => {
    const isMuted = soundService.toggleMute();
    setSoundEnabled(!isMuted);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fadeIn">
      <div 
        className="w-full max-w-2xl bg-[#0f1422] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div className="relative p-6 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-b border-slate-800">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition"
          >
            <i className="fa-solid fa-xmark text-base"></i>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative">
              {user?.picture ? (
                <img src={user.picture} alt="Avatar" className="w-16 h-16 rounded-full border-2 border-indigo-500 shadow-xl object-cover" />
              ) : (
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-xl shadow-indigo-500/20 border-2 border-indigo-400/40">
                  {(user?.name || 'Nexus Trader').slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#0f1422] shadow"></span>
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-tight">{user?.name || 'Nexus Institutional Trader'}</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  VIP Tier 4
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  KYC Verified
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{user?.email || 'trader@institutional-desk.com'}</p>

              <div className="flex items-center gap-3 text-xs text-slate-400 mt-2 font-mono">
                <span>UID: <strong className="text-white">{accountId}</strong></span>
                <button 
                  onClick={handleCopyId}
                  className="text-indigo-400 hover:text-indigo-300 text-[11px] transition flex items-center gap-1"
                >
                  <i className={`fa-solid ${copiedId ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
                  <span>{copiedId ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-6 border-b border-slate-800 bg-[#0c101c] shrink-0">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'OVERVIEW' 
                ? 'border-indigo-500 text-white' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-chart-pie text-indigo-400"></i>
            <span>Overview & Tiers</span>
          </button>

          <button
            onClick={() => setActiveTab('SECURITY')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'SECURITY' 
                ? 'border-indigo-500 text-white' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-shield-halved text-emerald-400"></i>
            <span>Security & 2FA</span>
          </button>

          <button
            onClick={() => setActiveTab('PREFERENCES')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'PREFERENCES' 
                ? 'border-indigo-500 text-white' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-sliders text-amber-400"></i>
            <span>Preferences</span>
          </button>

          <button
            onClick={() => setActiveTab('API')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'API' 
                ? 'border-indigo-500 text-white' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <i className="fa-solid fa-key text-cyan-400"></i>
            <span>API & Sub-Accounts</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-4">
              {/* Executive Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div className="text-[11px] text-slate-400">30-Day Volume</div>
                  <div className="text-base font-bold font-mono text-white mt-1">$14,850,200</div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">Top 1% Desk Volume</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Maker Fee Tier</div>
                  <div className="text-base font-bold font-mono text-emerald-400 mt-1">0.012%</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Taker: 0.028%</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Total Net Worth</div>
                  <div className="text-base font-bold font-mono text-white mt-1">$1,250,480</div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">+4.2% Past 7D</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Margin Borrow Limit</div>
                  <div className="text-base font-bold font-mono text-purple-400 mt-1">$5,000,000</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Prime Cross-Collateral</div>
                </div>
              </div>

              {/* Sub-Account Balances */}
              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-3">
                <div className="font-bold text-white text-xs uppercase tracking-wider font-mono">
                  Sub-Account Allocation Breakdown
                </div>
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Spot & Treasury Portfolio</span>
                      <span className="font-mono text-white font-bold">$420,480 (33.6%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full" style={{ width: '33.6%' }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Futures & Perpetual Collateral</span>
                      <span className="font-mono text-white font-bold">$580,000 (46.4%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: '46.4%' }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">Fixed Income & Staking Yield Vaults</span>
                      <span className="font-mono text-white font-bold">$250,000 (20.0%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: '20.0%' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'SECURITY' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <i className="fa-solid fa-mobile-screen text-emerald-400"></i>
                    <span>Two-Factor Authentication (TOTP / Google Authenticator)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Required for large withdrawals, API secret generation, and password resets.</p>
                </div>
                <button
                  onClick={() => {
                    setTwoFactorEnabled(!twoFactorEnabled);
                    soundService.playClick();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold font-mono transition ${
                    twoFactorEnabled 
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {twoFactorEnabled ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <i className="fa-solid fa-list-check text-cyan-400"></i>
                    <span>Withdrawal Address Whitelist</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Restricts transfers strictly to pre-approved corporate cold storage addresses.</p>
                </div>
                <button
                  onClick={() => {
                    setWhitelistEnabled(!whitelistEnabled);
                    soundService.playClick();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold font-mono transition ${
                    whitelistEnabled 
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {whitelistEnabled ? 'ACTIVE' : 'OFF'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-2">
                <div className="font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-envelope-shield text-amber-400"></i>
                  <span>Anti-Phishing Verification Code</span>
                </div>
                <p className="text-[11px] text-slate-400">This secret code will appear in all official trade confirmation emails sent by Nexus.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={antiPhishingCode}
                    onChange={(e) => setAntiPhishingCode(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <button 
                    onClick={() => soundService.playClick()}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition"
                  >
                    Save Code
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'PREFERENCES' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <i className="fa-solid fa-volume-high text-indigo-400"></i>
                    <span>Low-Latency Acoustic Audio Feedback</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Synthesizer chimes on order execution, fill confirmations, and risk warnings.</p>
                </div>
                <button
                  onClick={handleToggleSound}
                  className={`px-3 py-1.5 rounded-lg font-bold font-mono transition ${
                    soundEnabled 
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' 
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {soundEnabled ? 'ON' : 'MUTED'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">Default Futures Leverage</span>
                  <span className="font-mono text-amber-400 font-bold">{defaultLeverage}x</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={defaultLeverage}
                  onChange={(e) => setDefaultLeverage(parseInt(e.target.value))}
                  className="w-full accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>1x (Spot equivalent)</span>
                  <span>10x (Standard)</span>
                  <span>50x (Max Institutional)</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">Default Slippage Tolerance</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Maximum allowed price divergence on market orders.</p>
                </div>
                <div className="flex gap-1.5">
                  {['0.1%', '0.5%', '1.0%', '2.0%'].map(slip => (
                    <button
                      key={slip}
                      onClick={() => { setDefaultSlippage(slip); soundService.playClick(); }}
                      className={`px-2.5 py-1 rounded text-xs font-mono transition border ${
                        defaultSlippage === slip 
                          ? 'bg-indigo-600 border-indigo-500 text-white font-bold' 
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      {slip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'API' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <i className="fa-solid fa-server text-cyan-400"></i>
                    <span>Exchange API Connectivity</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">Configure live HMAC API keys and secrets with institutional proxy routing.</p>
                </div>
                {onOpenSettings && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 font-semibold transition"
                  >
                    API Settings
                  </button>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-2">
                <div className="font-bold text-white">Active Sub-Accounts</div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center p-2 rounded bg-slate-950/60 border border-slate-800">
                    <div>
                      <span className="font-bold text-white">Sub-Account 01 (HFT Algo)</span>
                      <span className="text-[10px] text-emerald-400 ml-2 font-mono">ONLINE</span>
                    </div>
                    <span className="font-mono text-slate-400">$840,000 Equity</span>
                  </div>
                  <div className="flex justify-between items-center p-2 rounded bg-slate-950/60 border border-slate-800">
                    <div>
                      <span className="font-bold text-white">Sub-Account 02 (Delta Neutral)</span>
                      <span className="text-[10px] text-cyan-400 ml-2 font-mono">ONLINE</span>
                    </div>
                    <span className="font-mono text-slate-400">$410,480 Equity</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between shrink-0">
          {onLogout ? (
            <button
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1.5 transition"
            >
              <i className="fa-solid fa-arrow-right-from-bracket"></i>
              <span>Sign Out of Desk</span>
            </button>
          ) : <div></div>}

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition"
          >
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
};
