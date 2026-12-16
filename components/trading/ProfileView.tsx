import React, { useState } from 'react';
import { UserProfile } from '../../types';
import { soundService } from '../../services/system/soundService';

interface ProfileViewProps {
  user?: UserProfile | null;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onNavigateFutures?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
  onLogout?: () => void;
}

interface ApiKeyItem {
  id: string;
  label: string;
  apiKey: string;
  createdAt: string;
  permissions: string[];
  ipWhitelist: string[];
  lastUsed: string;
  status: 'ACTIVE' | 'REVOKED';
}

interface SessionItem {
  id: string;
  device: string;
  ip: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

interface AuditLogItem {
  id: string;
  action: string;
  category: 'SECURITY' | 'API' | 'TRADING' | 'AUTH';
  ip: string;
  location: string;
  timestamp: string;
  status: 'SUCCESS' | 'WARNING';
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onBackToTrade,
  onNavigateSpot,
  onNavigateFutures,
  onOpenOneTerminal,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SECURITY' | 'API_KEYS' | 'PREFERENCES' | 'AUDIT'>('OVERVIEW');

  // Security States
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [whitelistEnabled, setWhitelistEnabled] = useState(true);
  const [antiPhishingCode, setAntiPhishingCode] = useState('NEXUS-ALPHA-2026');
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [tempCode, setTempCode] = useState('NEXUS-ALPHA-2026');

  // Preferences States
  const [soundEnabled, setSoundEnabled] = useState(!soundService.getIsMuted());
  const [defaultLeverage, setDefaultLeverage] = useState(10);
  const [defaultSlippage, setDefaultSlippage] = useState('0.5%');
  const [orderConfirmations, setOrderConfirmations] = useState(true);
  const [marginAlerts, setMarginAlerts] = useState(true);
  const [darkThemeMode, setDarkThemeMode] = useState('TERMINAL_OBSIDIAN');

  // API Keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([
    {
      id: 'key-01',
      label: 'HFT Colocated Desks (Equinix LD4)',
      apiKey: 'nex_prod_8f912a...77b10',
      createdAt: '2026-08-15',
      permissions: ['READ', 'SPOT_TRADE', 'FUTURES_TRADE'],
      ipWhitelist: ['185.190.22.40/29', '194.67.210.12'],
      lastUsed: '2 mins ago',
      status: 'ACTIVE'
    },
    {
      id: 'key-02',
      label: 'Quantitative Portfolio Risk Engine',
      apiKey: 'nex_risk_c9401d...23a99',
      createdAt: '2026-09-02',
      permissions: ['READ'],
      ipWhitelist: ['212.58.244.70'],
      lastUsed: 'Just now',
      status: 'ACTIVE'
    }
  ]);

  // Modal for new API key
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeyPerms, setNewKeyPerms] = useState<string[]>(['READ', 'SPOT_TRADE']);
  const [newKeyIps, setNewKeyIps] = useState('');
  const [generatedKeyResult, setGeneratedKeyResult] = useState<{ key: string; secret: string } | null>(null);

  // Whitelisted addresses
  const [whitelistedAddresses, setWhitelistedAddresses] = useState([
    { label: 'Corporate Cold Storage (Fireblocks)', network: 'ETH / ERC20', address: '0x38bF...92e1', addedOn: '2026-07-10' },
    { label: 'Institutional Prime Treasury', network: 'BTC Native', address: 'bc1q9d...74fa0', addedOn: '2026-08-01' },
    { label: 'Solana Staking Vault', network: 'SOL', address: '7GjT...Fz49', addedOn: '2026-09-12' }
  ]);
  const [newAddressLabel, setNewAddressLabel] = useState('');
  const [newAddressNetwork, setNewAddressNetwork] = useState('ETH / ERC20');
  const [newAddressVal, setNewAddressVal] = useState('');
  const [isAddingAddress, setIsAddingAddress] = useState(false);

  // Sessions
  const [sessions, setSessions] = useState<SessionItem[]>([
    { id: 'sess-01', device: 'Chrome on macOS (Arm64)', ip: '194.195.214.88', location: 'London, United Kingdom', lastActive: 'Current Session', isCurrent: true },
    { id: 'sess-02', device: 'Nexus Trader Terminal v3.2', ip: '185.220.101.5', location: 'Frankfurt, Germany', lastActive: '45 mins ago', isCurrent: false },
    { id: 'sess-03', device: 'Safari on iOS 18 (iPhone 16 Pro)', ip: '82.165.197.1', location: 'Zurich, Switzerland', lastActive: '2 days ago', isCurrent: false }
  ]);

  // Audit Log
  const [auditLogs] = useState<AuditLogItem[]>([
    { id: 'log-01', action: 'API Key Created: Quantitative Portfolio Risk Engine', category: 'API', ip: '194.195.214.88', location: 'London, UK', timestamp: '2026-10-01 14:22:10 UTC', status: 'SUCCESS' },
    { id: 'log-02', action: 'Institutional 2FA Authentication Passed', category: 'AUTH', ip: '194.195.214.88', location: 'London, UK', timestamp: '2026-10-01 14:15:02 UTC', status: 'SUCCESS' },
    { id: 'log-03', action: 'Withdrawal Whitelist Address Added (Solana Staking Vault)', category: 'SECURITY', ip: '185.220.101.5', location: 'Frankfurt, DE', timestamp: '2026-09-28 09:41:19 UTC', status: 'SUCCESS' },
    { id: 'log-04', action: 'Cross-Margin Leverage Limit Adjusted to 10x', category: 'TRADING', ip: '194.195.214.88', location: 'London, UK', timestamp: '2026-09-25 18:03:45 UTC', status: 'SUCCESS' }
  ]);

  const accountId = 'NEX-8849-0129';
  const [copiedId, setCopiedId] = useState(false);

  const handleCopy = (text: string, cb?: () => void) => {
    navigator.clipboard?.writeText(text);
    soundService.playClick();
    if (cb) cb();
  };

  const handleToggleSound = () => {
    const isMuted = soundService.toggleMute();
    setSoundEnabled(!isMuted);
  };

  const handleCreateApiKey = () => {
    if (!newKeyLabel.trim()) return;
    const randomKey = `nex_key_${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;
    const randomSecret = `nex_sec_${Math.random().toString(36).substring(2, 14)}${Math.random().toString(36).substring(2, 14)}`;
    
    const newKey: ApiKeyItem = {
      id: `key-${Date.now().toString(36)}`,
      label: newKeyLabel,
      apiKey: `${randomKey.substring(0, 14)}...${randomKey.substring(randomKey.length - 4)}`,
      createdAt: new Date().toISOString().split('T')[0],
      permissions: newKeyPerms,
      ipWhitelist: newKeyIps ? newKeyIps.split(',').map(s => s.trim()) : ['* (All IPs)'],
      lastUsed: 'Never',
      status: 'ACTIVE'
    };

    setApiKeys([newKey, ...apiKeys]);
    setGeneratedKeyResult({ key: randomKey, secret: randomSecret });
    soundService.playOrderPlaced();
  };

  const handleRevokeKey = (id: string) => {
    setApiKeys(apiKeys.map(k => k.id === id ? { ...k, status: 'REVOKED' } : k));
    soundService.playCancel();
  };

  const handleAddWhitelistAddress = () => {
    if (!newAddressLabel.trim() || !newAddressVal.trim()) return;
    setWhitelistedAddresses([
      ...whitelistedAddresses,
      {
        label: newAddressLabel,
        network: newAddressNetwork,
        address: `${newAddressVal.substring(0, 6)}...${newAddressVal.substring(newAddressVal.length - 4)}`,
        addedOn: new Date().toISOString().split('T')[0]
      }
    ]);
    setNewAddressLabel('');
    setNewAddressVal('');
    setIsAddingAddress(false);
    soundService.playOrderPlaced();
  };

  const handleRevokeSession = (id: string) => {
    setSessions(sessions.filter(s => s.id !== id));
    soundService.playCancel();
  };

  return (
    <div className="flex-1 p-4 lg:p-6 max-w-7xl mx-auto w-full space-y-6 text-slate-200">
      {/* Top Breadcrumb & Navigation Actions */}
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
          <span className="text-ink-muted/50">/</span>
          <span className="text-accent font-semibold uppercase tracking-wider">Profile & API Security</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onNavigateSpot && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigateSpot('BTCUSDT');
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-ink-secondary hover:text-ink-primary text-xs transition-colors"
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
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-ink-secondary hover:text-ink-primary text-xs transition-colors"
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
              className="px-2.5 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-accent text-accent text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <i className="fa-solid fa-terminal text-[11px]" aria-hidden="true"></i>
              <span>Cockpit</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Executive Profile Card */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-[#0f1422] via-[#11182c] to-[#0d121f] border border-slate-800/80 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-indigo-500/10 via-purple-500/5 to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative">
              {user?.picture ? (
                <img 
                  src={user.picture} 
                  alt="Avatar" 
                  className="w-20 h-20 rounded-2xl border-2 border-indigo-500/80 shadow-2xl shadow-indigo-500/20 object-cover" 
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-700 flex items-center justify-center text-white font-extrabold text-2xl shadow-2xl shadow-indigo-500/30 border-2 border-indigo-400/40">
                  {(user?.name || 'Nexus Trader').slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[#0f1422] shadow flex items-center justify-center text-[10px] text-black font-black">
                <i className="fa-solid fa-check"></i>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {user?.name || 'Nexus Institutional Desk'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 shadow-sm">
                  <i className="fa-solid fa-crown text-[10px]"></i>
                  VIP Tier 4
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <i className="fa-solid fa-shield-halved text-[10px]"></i>
                  KYC Level 3 (Corporate Verified)
                </span>
              </div>

              <p className="text-xs text-slate-400 font-mono">
                {user?.email || 'institutional-trader@nexus-prime.com'}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-500">UID:</span>
                  <strong className="text-white bg-slate-900 px-2 py-0.5 rounded border border-slate-800">{accountId}</strong>
                  <button 
                    onClick={() => handleCopy(accountId, () => { setCopiedId(true); setTimeout(() => setCopiedId(false), 2000); })}
                    className="text-indigo-400 hover:text-indigo-300 transition"
                    title="Copy UID"
                  >
                    <i className={`fa-solid ${copiedId ? 'fa-check text-emerald-400' : 'fa-copy'}`}></i>
                  </button>
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="text-slate-500">Routing Node:</span>
                  <span className="text-cyan-400 font-bold">LD4-LON-02</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="text-slate-500">Security Score:</span>
                  <span className="text-emerald-400 font-bold">96/100 (A+)</span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Header Stat Counters */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-3">
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80 text-right min-w-[140px]">
              <div className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">30D Volume</div>
              <div className="text-base font-black font-mono text-white mt-0.5">$18,450,200</div>
              <div className="text-[10px] text-emerald-400 font-mono mt-0.5">+14.2% MoM</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80 text-right min-w-[130px]">
              <div className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">Maker / Taker</div>
              <div className="text-base font-black font-mono text-emerald-400 mt-0.5">0.012% / 0.028%</div>
              <div className="text-[10px] text-indigo-400 font-mono mt-0.5">VIP Tier 4 Rate</div>
            </div>

            {onLogout && (
              <button
                onClick={() => {
                  soundService.playCancel();
                  onLogout();
                }}
                className="p-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition flex items-center gap-2"
                title="Sign out of desk"
              >
                <i className="fa-solid fa-arrow-right-from-bracket"></i>
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
          </div>
        </div>

        {/* VIP Progression Bar */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono mb-2">
            <div className="flex items-center gap-2">
              <span className="text-white font-bold">Progress to VIP Tier 5 ($25,000,000 Volume Target):</span>
              <span className="text-amber-400 font-extrabold">$18.45M / $25.00M (73.8%)</span>
            </div>
            <span className="text-slate-400 text-[11px]">Next tier unlocked at $6.55M additional 30D volume</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400 rounded-full transition-all duration-500"
              style={{ width: '73.8%' }}
            ></div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0c101c] border border-slate-800/80 overflow-x-auto">
        <button
          onClick={() => { setActiveTab('OVERVIEW'); soundService.playClick(); }}
          className={`px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'OVERVIEW' 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <i className="fa-solid fa-chart-pie text-[13px]"></i>
          <span>Overview & Tiers</span>
        </button>

        <button
          onClick={() => { setActiveTab('SECURITY'); soundService.playClick(); }}
          className={`px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'SECURITY' 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <i className="fa-solid fa-shield-halved text-[13px] text-emerald-400"></i>
          <span>Security & 2FA</span>
        </button>

        <button
          onClick={() => { setActiveTab('API_KEYS'); soundService.playClick(); }}
          className={`px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'API_KEYS' 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <i className="fa-solid fa-key text-[13px] text-cyan-400"></i>
          <span>Institutional API Keys</span>
          <span className="px-1.5 py-0.2 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-mono">{apiKeys.length}</span>
        </button>

        <button
          onClick={() => { setActiveTab('PREFERENCES'); soundService.playClick(); }}
          className={`px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'PREFERENCES' 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <i className="fa-solid fa-sliders text-[13px] text-amber-400"></i>
          <span>Trading Preferences</span>
        </button>

        <button
          onClick={() => { setActiveTab('AUDIT'); soundService.playClick(); }}
          className={`px-4 py-2.5 rounded-lg text-xs font-bold font-mono transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'AUDIT' 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <i className="fa-solid fa-clock-rotate-left text-[13px] text-purple-400"></i>
          <span>Audit Log & Compliance</span>
        </button>
      </div>

      {/* Tab 1: OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Executive Sub-Account Capital Allocation */}
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-building-columns text-indigo-400"></i>
                  <span>Sub-Account Treasury & Margin Partitioning</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Segregated sub-account equity structures with isolated risk parameters.</p>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-500/20">
                Total Equity: $1,250,480.00
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 font-bold">Spot & OTC Treasury</span>
                  <span className="font-mono text-indigo-400 font-bold">33.6%</span>
                </div>
                <div className="text-xl font-black font-mono text-white">$420,480.00</div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: '33.6%' }}></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                  <span>Available: $380,480</span>
                  <span>In Orders: $40,000</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 font-bold">Futures Cross-Margin Equity</span>
                  <span className="font-mono text-emerald-400 font-bold">46.4%</span>
                </div>
                <div className="text-xl font-black font-mono text-emerald-400">$580,000.00</div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: '46.4%' }}></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                  <span>Maintenance Margin: 12.4%</span>
                  <span>Leverage: 10x</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 font-bold">Fixed Income & Staking Vaults</span>
                  <span className="font-mono text-amber-400 font-bold">20.0%</span>
                </div>
                <div className="text-xl font-black font-mono text-amber-300">$250,000.00</div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: '20.0%' }}></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono pt-1">
                  <span>Blended Yield: 6.84% APR</span>
                  <span>Lockup: Liquid</span>
                </div>
              </div>
            </div>
          </div>

          {/* Institutional VIP Fee Schedule Table */}
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                <i className="fa-solid fa-layer-group text-amber-400"></i>
                <span>Institutional VIP Fee Matrix & Rate Limit Schedule</span>
              </h3>
              <span className="text-xs text-slate-400 font-mono">Calculated daily at 00:00 UTC based on rolling 30D volume</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px] bg-slate-900/40">
                    <th className="py-3 px-4">VIP Level</th>
                    <th className="py-3 px-4">30D Volume (USD)</th>
                    <th className="py-3 px-4">Maker Fee</th>
                    <th className="py-3 px-4">Taker Fee</th>
                    <th className="py-3 px-4">API Rate Limit</th>
                    <th className="py-3 px-4">OTC & Cross-Margin Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {[
                    { tier: 'VIP 1', vol: '≥ $1,000,000', maker: '0.025%', taker: '0.045%', rate: '1,200 req/min', limit: '$1,000,000', active: false },
                    { tier: 'VIP 2', vol: '≥ $5,000,000', maker: '0.020%', taker: '0.040%', rate: '2,400 req/min', limit: '$2,500,000', active: false },
                    { tier: 'VIP 3', vol: '≥ $10,000,000', maker: '0.016%', taker: '0.034%', rate: '5,000 req/min', limit: '$3,500,000', active: false },
                    { tier: 'VIP 4', vol: '≥ $15,000,000', maker: '0.012%', taker: '0.028%', rate: '10,000 req/min', limit: '$5,000,000', active: true },
                    { tier: 'VIP 5', vol: '≥ $25,000,000', maker: '0.008%', taker: '0.022%', rate: '20,000 req/min', limit: '$10,000,000', active: false },
                    { tier: 'VIP 6 (Prime)', vol: '≥ $50,000,000', maker: '-0.002% (Rebate)', taker: '0.018%', rate: 'Unlimited FIX/WS', limit: 'Custom Prime Limit', active: false }
                  ].map((item, idx) => (
                    <tr 
                      key={idx}
                      className={item.active ? 'bg-indigo-950/40 border-l-4 border-indigo-500 font-bold text-white' : 'hover:bg-slate-800/30 text-slate-300'}
                    >
                      <td className="py-3 px-4 flex items-center gap-2">
                        <span>{item.tier}</span>
                        {item.active && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                            Current
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">{item.vol}</td>
                      <td className={`py-3 px-4 ${item.maker.includes('Rebate') ? 'text-emerald-400 font-black' : ''}`}>{item.maker}</td>
                      <td className="py-3 px-4">{item.taker}</td>
                      <td className="py-3 px-4 text-cyan-400">{item.rate}</td>
                      <td className="py-3 px-4 text-slate-400">{item.limit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: SECURITY */}
      {activeTab === 'SECURITY' && (
        <div className="space-y-6">
          {/* Security Controls Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 2FA Card */}
            <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-lg">
                    <i className="fa-solid fa-mobile-screen-button"></i>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Two-Factor Authentication (TOTP)</h4>
                    <p className="text-xs text-slate-400">Google Authenticator or YubiKey FIDO2</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setTwoFactorEnabled(!twoFactorEnabled);
                    soundService.playClick();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition border ${
                    twoFactorEnabled 
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  }`}
                >
                  {twoFactorEnabled ? 'PROTECTED' : 'DISABLED'}
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Mandatory for withdrawal execution, new API key generation, password updates, and high-frequency trade limit adjustments.
              </p>
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono text-slate-400 flex items-center justify-between">
                <span>Hardware Key: YubiKey 5 NFC</span>
                <span className="text-emerald-400 font-bold">LINKED</span>
              </div>
            </div>

            {/* Anti-Phishing Card */}
            <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 text-lg">
                    <i className="fa-solid fa-shield-virus"></i>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Anti-Phishing Verification Code</h4>
                    <p className="text-xs text-slate-400">Embedded in all official cryptographic emails</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  ACTIVE
                </span>
              </div>

              {isEditingCode ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tempCode}
                    onChange={(e) => setTempCode(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
                    placeholder="Enter anti-phishing code..."
                  />
                  <button
                    onClick={() => {
                      setAntiPhishingCode(tempCode);
                      setIsEditingCode(false);
                      soundService.playOrderPlaced();
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => { setIsEditingCode(false); setTempCode(antiPhishingCode); }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                  <span className="font-mono text-xs text-white tracking-widest">{antiPhishingCode}</span>
                  <button
                    onClick={() => { setIsEditingCode(true); soundService.playClick(); }}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-bold transition"
                  >
                    Edit Code
                  </button>
                </div>
              )}

              <div className="text-[11px] text-slate-400">
                Any notification or confirmation email without this code is an impersonation attempt.
              </div>
            </div>
          </div>

          {/* Withdrawal Whitelist Manager */}
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                    Institutional Withdrawal Address Whitelist
                  </h3>
                  <button
                    onClick={() => {
                      setWhitelistEnabled(!whitelistEnabled);
                      soundService.playClick();
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition border ${
                      whitelistEnabled 
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' 
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {whitelistEnabled ? 'ENFORCED' : 'BYPASS'}
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  When enforced, capital can ONLY be withdrawn to these pre-approved corporate cold vaults.
                </p>
              </div>

              <button
                onClick={() => { setIsAddingAddress(true); soundService.playClick(); }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-mono font-bold shadow-lg shadow-indigo-600/20 transition flex items-center gap-1.5"
              >
                <i className="fa-solid fa-plus text-xs"></i>
                <span>Add Whitelist Address</span>
              </button>
            </div>

            {/* Add Address Form Modal / Inline */}
            {isAddingAddress && (
              <div className="p-4 rounded-xl bg-slate-900 border border-indigo-500/40 space-y-3 animate-fadeIn">
                <div className="text-xs font-bold text-white font-mono uppercase">Add Corporate Destination Address</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Label (e.g. Copper ClearLoop Vault)"
                    value={newAddressLabel}
                    onChange={(e) => setNewAddressLabel(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={newAddressNetwork}
                    onChange={(e) => setNewAddressNetwork(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="ETH / ERC20">Ethereum (ERC20 / Arbitrum)</option>
                    <option value="BTC Native">Bitcoin (Native SegWit / Taproot)</option>
                    <option value="SOL">Solana (SPL)</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Destination Address (0x... / bc1...)"
                    value={newAddressVal}
                    onChange={(e) => setNewAddressVal(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setIsAddingAddress(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddWhitelistAddress}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
                  >
                    Confirm & Sign
                  </button>
                </div>
              </div>
            )}

            {/* Whitelisted Addresses Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px] bg-slate-900/40">
                    <th className="py-2.5 px-4">Vault Label</th>
                    <th className="py-2.5 px-4">Network</th>
                    <th className="py-2.5 px-4">Address</th>
                    <th className="py-2.5 px-4">Approved Date</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {whitelistedAddresses.map((addr, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-bold text-white">{addr.label}</td>
                      <td className="py-3 px-4 text-cyan-400">{addr.network}</td>
                      <td className="py-3 px-4 text-slate-300">{addr.address}</td>
                      <td className="py-3 px-4 text-slate-400">{addr.addedOn}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setWhitelistedAddresses(whitelistedAddresses.filter((_, i) => i !== idx));
                            soundService.playCancel();
                          }}
                          className="text-rose-400 hover:text-rose-300 text-[11px] transition"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Sessions & Geo-IP Audit */}
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-desktop text-indigo-400"></i>
              <span>Active Desktop & Mobile Sessions</span>
            </h3>

            <div className="space-y-2 font-mono text-xs">
              {sessions.map(sess => (
                <div 
                  key={sess.id}
                  className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{sess.device}</span>
                      {sess.isCurrent && (
                        <span className="px-2 py-0.2 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          CURRENT
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-3">
                      <span>IP: <strong className="text-slate-300">{sess.ip}</strong></span>
                      <span>Location: <strong className="text-slate-300">{sess.location}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-400 text-[11px]">{sess.lastActive}</span>
                    {!sess.isCurrent && (
                      <button
                        onClick={() => handleRevokeSession(sess.id)}
                        className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] transition"
                      >
                        Terminate
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: API KEYS */}
      {activeTab === 'API_KEYS' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-server text-cyan-400"></i>
                  <span>Institutional REST & WebSocket API Credentials</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">High-frequency low-latency programmatic access keys with granular permission scopes.</p>
              </div>

              <button
                onClick={() => { setIsCreatingKey(true); soundService.playClick(); }}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold shadow-lg shadow-cyan-600/20 transition flex items-center gap-2"
              >
                <i className="fa-solid fa-plus text-xs"></i>
                <span>Generate New API Key</span>
              </button>
            </div>

            {/* Generated Key Modal / Display */}
            {generatedKeyResult && (
              <div className="p-5 rounded-xl bg-slate-900 border-2 border-emerald-500/50 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between text-emerald-400 font-mono font-bold text-xs">
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-circle-check text-sm"></i>
                    API Key Created Successfully (Save Secret Immediately - Will Not Be Shown Again!)
                  </span>
                  <button 
                    onClick={() => setGeneratedKeyResult(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                </div>

                <div className="space-y-2 font-mono text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">API Key</span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <input 
                        readOnly 
                        value={generatedKeyResult.key} 
                        className="flex-1 p-2 rounded bg-slate-950 border border-slate-800 text-white text-xs" 
                      />
                      <button 
                        onClick={() => handleCopy(generatedKeyResult.key)}
                        className="px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs"
                      >
                        Copy Key
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Secret Key (HMAC SHA-256)</span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <input 
                        readOnly 
                        value={generatedKeyResult.secret} 
                        className="flex-1 p-2 rounded bg-slate-950 border border-slate-800 text-emerald-400 text-xs font-bold" 
                      />
                      <button 
                        onClick={() => handleCopy(generatedKeyResult.secret)}
                        className="px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Copy Secret
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Create API Key Form */}
            {isCreatingKey && (
              <div className="p-5 rounded-xl bg-slate-900 border border-cyan-500/40 space-y-4 animate-fadeIn">
                <div className="text-xs font-bold text-white font-mono uppercase">Configure New Desk API Key</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-mono">Key Description / Desk Tag</label>
                    <input
                      type="text"
                      placeholder="e.g. Statistical Arbitrage Pair Bot #3"
                      value={newKeyLabel}
                      onChange={(e) => setNewKeyLabel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-mono">IP Access Restriction (Recommended)</label>
                    <input
                      type="text"
                      placeholder="Comma-separated IPs (e.g. 194.28.10.1, 185.0.0.1/24)"
                      value={newKeyIps}
                      onChange={(e) => setNewKeyIps(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] text-slate-400 font-mono">Permission Scopes</label>
                  <div className="flex flex-wrap gap-2">
                    {['READ', 'SPOT_TRADE', 'FUTURES_TRADE', 'MARGIN_BORROW', 'INTERNAL_TRANSFER'].map(perm => (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => {
                          if (newKeyPerms.includes(perm)) {
                            setNewKeyPerms(newKeyPerms.filter(p => p !== perm));
                          } else {
                            setNewKeyPerms([...newKeyPerms, perm]);
                          }
                          soundService.playClick();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition border ${
                          newKeyPerms.includes(perm)
                            ? 'bg-cyan-600/30 text-cyan-300 border-cyan-500/50'
                            : 'bg-slate-950 text-slate-500 border-slate-800'
                        }`}
                      >
                        {perm}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => setIsCreatingKey(false)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      handleCreateApiKey();
                      setIsCreatingKey(false);
                    }}
                    className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition"
                  >
                    Generate Credentials
                  </button>
                </div>
              </div>
            )}

            {/* Existing Keys Table */}
            <div className="space-y-3">
              {apiKeys.map(k => (
                <div 
                  key={k.id}
                  className={`p-4 rounded-xl border transition ${
                    k.status === 'ACTIVE' 
                      ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700' 
                      : 'bg-slate-950/40 border-slate-900 opacity-60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-white text-sm">{k.label}</span>
                        <span className={`px-2 py-0.2 rounded text-[10px] font-mono font-bold ${
                          k.status === 'ACTIVE' 
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}>
                          {k.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono text-slate-400 mt-1">
                        <span>Key: <strong className="text-slate-200">{k.apiKey}</strong></span>
                        <span>Created: {k.createdAt}</span>
                        <span>Last Used: {k.lastUsed}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {k.status === 'ACTIVE' && (
                        <button
                          onClick={() => handleRevokeKey(k.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono font-bold transition"
                        >
                          Revoke Key
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Scopes:</span>
                      {k.permissions.map(p => (
                        <span key={p} className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 text-[10px]">
                          {p}
                        </span>
                      ))}
                    </div>

                    <div className="text-slate-400 text-[11px]">
                      IP Whitelist: <span className="text-slate-300">{k.ipWhitelist.join(', ')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: PREFERENCES */}
      {activeTab === 'PREFERENCES' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
              <i className="fa-solid fa-sliders text-amber-400"></i>
              <span>Trading Desk Execution Preferences</span>
            </h3>

            {/* Audio Toggle & Test */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="font-bold text-white flex items-center gap-2">
                  <i className="fa-solid fa-volume-high text-indigo-400"></i>
                  <span>Low-Latency Acoustic Audio Feedback</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">Synthesized frequency chirps for order placement, fills, cancellations, and risk events.</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => soundService.playOrderPlaced()}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition"
                >
                  <i className="fa-solid fa-play text-[10px] mr-1"></i>
                  Sample Audio
                </button>
                <button
                  onClick={handleToggleSound}
                  className={`px-3 py-1.5 rounded-lg font-bold font-mono text-xs transition border ${
                    soundEnabled 
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' 
                      : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  {soundEnabled ? 'ENABLED' : 'MUTED'}
                </button>
              </div>
            </div>

            {/* Default Leverage Slider */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <span className="font-bold text-white text-xs">Default Futures & Perps Leverage</span>
                  <p className="text-[11px] text-slate-400">Applied automatically when initializing new perpetual positions.</p>
                </div>
                <span className="text-base font-black font-mono text-amber-400 bg-amber-500/10 px-3 py-1 rounded border border-amber-500/20">
                  {defaultLeverage}x
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="50"
                value={defaultLeverage}
                onChange={(e) => setDefaultLeverage(parseInt(e.target.value))}
                className="w-full accent-amber-500"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>1x (Spot)</span>
                <span>10x (Standard Prime)</span>
                <span>25x (Aggressive)</span>
                <span>50x (Max Limit)</span>
              </div>
            </div>

            {/* Slippage Presets */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="font-bold text-white text-xs">Default Execution Slippage Tolerance</span>
                <p className="text-[11px] text-slate-400 mt-0.5">Maximum tolerable deviation before smart order router cancels IOC market legs.</p>
              </div>
              <div className="flex gap-1.5 font-mono">
                {['0.1%', '0.25%', '0.5%', '1.0%', '2.0%'].map(slip => (
                  <button
                    key={slip}
                    onClick={() => { setDefaultSlippage(slip); soundService.playClick(); }}
                    className={`px-3 py-1.5 rounded-lg text-xs transition border ${
                      defaultSlippage === slip 
                        ? 'bg-indigo-600 border-indigo-500 text-white font-bold' 
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {slip}
                  </button>
                ))}
              </div>
            </div>

            {/* Order Confirmation Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="font-bold text-white text-xs">Pre-Trade Risk Warnings</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Require modal approval for orders &gt; $100,000 notional.</p>
                </div>
                <button
                  onClick={() => { setOrderConfirmations(!orderConfirmations); soundService.playClick(); }}
                  className={`px-3 py-1 rounded text-xs font-mono font-bold transition border ${
                    orderConfirmations ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  {orderConfirmations ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="font-bold text-white text-xs">Margin Call SMS & Webhook Alerts</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Instant alerts when margin utilization exceeds 85%.</p>
                </div>
                <button
                  onClick={() => { setMarginAlerts(!marginAlerts); soundService.playClick(); }}
                  className={`px-3 py-1 rounded text-xs font-mono font-bold transition border ${
                    marginAlerts ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  {marginAlerts ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: AUDIT LOG */}
      {activeTab === 'AUDIT' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#0f1422] border border-slate-800/80 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                  <i className="fa-solid fa-clock-rotate-left text-purple-400"></i>
                  <span>Institutional Compliance & Security Audit Log</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Cryptographically signed audit trail of all desk operations, auth events, and parameter updates.</p>
              </div>

              <button
                onClick={() => {
                  soundService.playOrderPlaced();
                  alert('Audit log downloaded as encrypted CSV package (SHA-256 verified).');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition flex items-center gap-1.5"
              >
                <i className="fa-solid fa-download text-xs"></i>
                <span>Export Audit CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px] bg-slate-900/40">
                    <th className="py-3 px-4">Event ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Action Details</th>
                    <th className="py-3 px-4">IP Address</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Timestamp (UTC)</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {auditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 text-slate-500">{log.id}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.category === 'SECURITY' ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20' :
                          log.category === 'API' ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20' :
                          log.category === 'AUTH' ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20' :
                          'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                        }`}>
                          {log.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-white">{log.action}</td>
                      <td className="py-3 px-4 text-slate-300">{log.ip}</td>
                      <td className="py-3 px-4 text-slate-400">{log.location}</td>
                      <td className="py-3 px-4 text-slate-400">{log.timestamp}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="text-emerald-400 font-bold">{log.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
