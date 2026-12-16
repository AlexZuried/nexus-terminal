import React, { useState, useMemo } from 'react';
import { soundService } from '@/services/system/soundService';
import { institutionalWorkspaceService } from '@/services/system/institutionalWorkspaceService';

interface HotkeyCheatSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateCockpit?: (cockpit: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
}

interface HotkeyItem {
  key: string;
  keyBadgeClass?: string;
  name: string;
  description: string;
  actionCode?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB';
  category: 'COCKPITS' | 'COMMANDS' | 'SECTORS' | 'CLI_MNEMONICS' | 'EXPORTS';
}

const ALL_HOTKEYS: HotkeyItem[] = [
  // 1. Workspace Cockpits & Desks (F1 - F6)
  {
    key: 'F1',
    keyBadgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    name: 'DESK',
    description: 'Master Multi-Asset Trading Cockpit (Spot, Perps, Depth & Tape)',
    actionCode: 'DESK',
    category: 'COCKPITS',
  },
  {
    key: 'F2',
    keyBadgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
    name: 'EMSX',
    description: 'Execution Management System: Staged Orders, Child Slices & TCA',
    actionCode: 'EMSX',
    category: 'COCKPITS',
  },
  {
    key: 'F3',
    keyBadgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50',
    name: 'PORT',
    description: 'Portfolio & Risk Analytics: Brinson Attribution & Barra Factors',
    actionCode: 'PORT',
    category: 'COCKPITS',
  },
  {
    key: 'F4',
    keyBadgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
    name: 'ALLQ',
    description: 'All Quotes & Axes: Multi-Dealer Run Matrix & BVAL Evaluated Pricing',
    actionCode: 'ALLQ',
    category: 'COCKPITS',
  },
  {
    key: 'F5',
    keyBadgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
    name: 'MARS',
    description: 'Multi-Asset Risk System: ISDA SIMM 2.6, xVA & Greeks Sensitivities',
    actionCode: 'MARS',
    category: 'COCKPITS',
  },
  {
    key: 'F6',
    keyBadgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
    name: 'IB CHAT',
    description: 'Instant Bloomberg Dealer Mesh: Financial NLP Trade Extraction & Bilateral RFQ',
    actionCode: 'IB',
    category: 'COCKPITS',
  },

  // 2. Command Prompts & Execution Controls
  {
    key: '<GO> / Enter',
    keyBadgeClass: 'bg-emerald-600 text-white font-extrabold border-emerald-400',
    name: 'EXECUTE COMMAND',
    description: 'Execute command-line prompt, run terminal function, or submit staged ticket',
    category: 'COMMANDS',
  },
  {
    key: '<ESC>',
    keyBadgeClass: 'bg-rose-600/80 text-white font-bold border-rose-400',
    name: 'CANCEL / BLUR',
    description: 'Dismiss HUD modal, blur active input, or clear price crosshairs',
    category: 'COMMANDS',
  },
  {
    key: 'Cmd / Ctrl + K',
    keyBadgeClass: 'bg-indigo-600/30 text-indigo-300 border-indigo-500/60',
    name: 'COMMAND PALETTE',
    description: 'Open Bloomberg Global Omnibar, quick desk switcher, and asset search',
    category: 'COMMANDS',
  },
  {
    key: 'B / S',
    keyBadgeClass: 'bg-slate-700 text-amber-300 border-slate-500',
    name: 'SIDE TOGGLE',
    description: 'Instant buy (B) or sell (S) direction on staged order entry ticket',
    category: 'COMMANDS',
  },
  {
    key: 'Shift + F',
    keyBadgeClass: 'bg-rose-900/60 text-rose-300 border-rose-600',
    name: 'PANIC FLATTEN',
    description: 'Emergency institutional market-out: cancels open orders and flattens positions',
    category: 'COMMANDS',
  },
  {
    key: '1  2  3  4  5',
    keyBadgeClass: 'bg-slate-800 text-slate-300 border-slate-600',
    name: 'NOTIONAL PRESETS',
    description: 'Quick institutional size toggles: $100, $500, $1,000, $5,000, $10,000',
    category: 'COMMANDS',
  },

  // 3. Bloomberg Yellow Sector Keys
  {
    key: '<CRYPTO>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'DIGITAL ASSETS',
    description: 'BTC, ETH, SOL spot, perpetual swaps, and options volatility surfaces',
    category: 'SECTORS',
  },
  {
    key: '<EQUITY>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'EQUITY & ETFS',
    description: 'Global equity index futures, single stocks, and sector ETF baskets',
    category: 'SECTORS',
  },
  {
    key: '<CORP>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'CORPORATE DEBT',
    description: 'Investment grade (IG), high yield (HY) CDS spreads and corporate bonds',
    category: 'SECTORS',
  },
  {
    key: '<GOVT>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'SOVEREIGN DEBT',
    description: 'US Treasuries, Bunds, JGBs, and OIS swap term structure benchmarks',
    category: 'SECTORS',
  },
  {
    key: '<CURNCY>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'FOREIGN EXCHANGE',
    description: 'G10 and EM FX spot, forwards, non-deliverable forwards (NDF), and options',
    category: 'SECTORS',
  },
  {
    key: '<CMDTY>',
    keyBadgeClass: 'bg-amber-500 text-black font-extrabold border-amber-300',
    name: 'COMMODITIES',
    description: 'Brent, WTI crude, gold, silver, and base metals futures contracts',
    category: 'SECTORS',
  },

  // 4. Fast CLI Mnemonics
  {
    key: 'EMSX <GO>',
    keyBadgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-600 font-mono',
    name: 'EXECUTION BLOTTER',
    description: 'Staged parent orders, algorithmic slicing, fill allocations & slippage',
    actionCode: 'EMSX',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'PORT <GO>',
    keyBadgeClass: 'bg-cyan-950 text-cyan-300 border-cyan-600 font-mono',
    name: 'PORTFOLIO ANALYTICS',
    description: 'Brinson-Fachler attribution, active risk decomposition, and tracking error',
    actionCode: 'PORT',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'ALLQ <GO>',
    keyBadgeClass: 'bg-sky-950 text-sky-300 border-sky-600 font-mono',
    name: 'ALL QUOTES & AXES',
    description: 'Consolidated dealer quote montage, two-way dealer axes, and BVAL pricing',
    actionCode: 'ALLQ',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'MARS <GO>',
    keyBadgeClass: 'bg-rose-950 text-rose-300 border-rose-600 font-mono',
    name: 'MULTI-ASSET RISK',
    description: 'ISDA SIMM 2.6 margin engine, delta/vega Greek sensitivities & xVA ladder',
    actionCode: 'MARS',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'IB <GO>',
    keyBadgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-600 font-mono',
    name: 'INSTANT BLOOMBERG',
    description: 'Instant bilateral dealer chat mesh, financial NLP trade extraction & BCard execution',
    actionCode: 'IB',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'PTBB <GO>',
    keyBadgeClass: 'bg-amber-950 text-amber-300 border-amber-600 font-mono',
    name: 'PORTFOLIO TRADING BASKETS',
    description: 'Multi-asset basket builder, BVAL composite pricing, All-or-None auctions & TRACE-PT list execution',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'AIEX <GO>',
    keyBadgeClass: 'bg-amber-950 text-amber-300 border-amber-600 font-mono',
    name: 'AUTOMATED INTELLIGENT EXECUTION',
    description: 'Tradeweb AiEX / Auto-X no-touch execution rules matrix, Take/Seek/Provide protocols & kill-switch',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'MCP <GO>',
    keyBadgeClass: 'bg-cyan-950 text-cyan-300 border-cyan-600 font-mono',
    name: 'MODEL CONTEXT PROTOCOL (MCP)',
    description: 'Autonomous AI agent bridge, JSON-RPC 2.0 / SSE tools execution hub & audit telemetry',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'RFQ <GO>',
    keyBadgeClass: 'bg-amber-950 text-amber-300 border-amber-600 font-mono',
    name: 'REQUEST FOR QUOTE',
    description: 'Launch multi-dealer RFQ negotiation ticket with competitive auction timers',
    actionCode: 'ALLQ',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'DESK <GO>',
    keyBadgeClass: 'bg-blue-950 text-blue-300 border-blue-600 font-mono',
    name: 'PRIMARY DESK',
    description: 'Return to core execution terminal cockpit with live Level 2 book and tape',
    actionCode: 'DESK',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'OMON <GO>',
    keyBadgeClass: 'bg-purple-950 text-purple-300 border-purple-600 font-mono',
    name: 'OPTIONS MONITOR',
    description: 'Real-time option strike matrix, implied volatility smile, and delta ladder',
    category: 'CLI_MNEMONICS',
  },
  {
    key: 'TCA <GO>',
    keyBadgeClass: 'bg-teal-950 text-teal-300 border-teal-600 font-mono',
    name: 'TRANS COST ANALYTICS',
    description: 'Implementation shortfall, market impact models, and broker scorecards',
    actionCode: 'EMSX',
    category: 'CLI_MNEMONICS',
  },

  // 5. Institutional Exports
  {
    key: 'EXPORT CSV',
    keyBadgeClass: 'bg-emerald-900/60 text-emerald-200 border-emerald-500 font-mono',
    name: 'SPREADSHEET EXPORT',
    description: 'Download ISO-compliant CSV spreadsheet for Excel, LibreOffice, or quant pipelines',
    category: 'EXPORTS',
  },
  {
    key: 'EXPORT JSON',
    keyBadgeClass: 'bg-sky-900/60 text-sky-200 border-sky-500 font-mono',
    name: 'STRUCTURED JSON',
    description: 'Export clean structured JSON object for automated backtesting & REST APIs',
    category: 'EXPORTS',
  },
  {
    key: 'COPY FIX 4.4',
    keyBadgeClass: 'bg-amber-900/60 text-amber-200 border-amber-500 font-mono',
    name: 'DROP-COPY AUDIT LOG',
    description: 'Copy standard FIX 4.4/5.0 tag strings (8=FIX.4.4|35=D|...) to system clipboard',
    category: 'EXPORTS',
  },
];

export const HotkeyCheatSheetModal: React.FC<HotkeyCheatSheetModalProps> = ({
  isOpen,
  onClose,
  onNavigateCockpit,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const filteredHotkeys = useMemo(() => {
    return ALL_HOTKEYS.filter((item) => {
      const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.key.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  if (!isOpen) return null;

  const handleAction = (item: HotkeyItem) => {
    soundService.playClick();
    if (item.actionCode && onNavigateCockpit) {
      onNavigateCockpit(item.actionCode);
      onClose();
      return;
    }
    if (item.key.includes('<GO>')) {
      const cleanCmd = item.key.replace(/\s*<GO>/i, '').trim();
      const res = institutionalWorkspaceService.executeCommand(cleanCmd);
      if (res.success) {
        onClose();
        return;
      }
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-[#0b0e14] border border-[#222d3d] rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl ring-1 ring-amber-500/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Terminal Header */}
        <div className="px-5 py-4 bg-[#080b10] border-b border-[#1b2433] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-mono font-bold text-sm shadow-sm">
              <i className="fa-solid fa-keyboard"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-white font-mono font-bold text-base tracking-tight">
                  BLOOMBERG TERMINAL KEYBOARD & HOTKEYS HUD
                </span>
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 px-1.5 py-0.5 rounded">
                  F1–F5 • CLI • FIX 4.4
                </span>
              </div>
              <p className="text-slate-400 text-xs font-mono">
                Standard institutional keyboard controls, yellow market sector keys &amp; instant desk hotkeys
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
              Press <kbd className="px-1.5 py-0.5 rounded bg-[#171f2c] border border-slate-700 text-slate-300 font-bold">ESC</kbd> to exit
            </span>
            <button
              onClick={() => {
                soundService.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-lg bg-[#141b26] hover:bg-[#1d2738] border border-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-5 py-3 bg-[#0d121a] border-b border-[#1b2433] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shortcut, function key, CLI code (e.g. F2, EMSX, Flatten, CSV)..."
              className="w-full bg-[#121824] border border-[#253247] rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-mono"
              autoFocus
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
              >
                <i className="fa-solid fa-circle-xmark"></i>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-mono">
            {[
              { id: 'ALL', label: 'All Keys' },
              { id: 'COCKPITS', label: 'F1–F5 Cockpits' },
              { id: 'COMMANDS', label: 'Trading & Exec' },
              { id: 'SECTORS', label: 'Yellow Sectors' },
              { id: 'CLI_MNEMONICS', label: 'CLI Codes' },
              { id: 'EXPORTS', label: 'Data Exports' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  soundService.playClick();
                  setSelectedCategory(cat.id);
                }}
                className={`px-2.5 py-1 rounded-md transition font-medium border ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-bold'
                    : 'bg-[#121824] text-slate-400 border-[#202b3d] hover:text-white hover:bg-[#182130]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hotkeys Grid */}
        <div className="p-5 overflow-y-auto flex-1 custom-scrollbar space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredHotkeys.map((item, idx) => (
              <div
                key={idx}
                onClick={() => handleAction(item)}
                className={`p-3 rounded-xl bg-[#0f141f] border border-[#1b2535] hover:border-amber-500/50 hover:bg-[#141b29] transition flex flex-col justify-between group ${
                  (item.actionCode || item.key.includes('<GO>')) ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <kbd
                      className={`px-2 py-1 rounded-md text-xs font-mono font-bold border shadow-sm ${
                        item.keyBadgeClass || 'bg-[#192231] text-amber-300 border-[#2b3a52]'
                      }`}
                    >
                      {item.key}
                    </kbd>
                  </div>
                  {(item.actionCode || item.key.includes('<GO>')) && (
                    <span className="text-[10px] font-mono text-cyan-400 group-hover:text-amber-300 flex items-center gap-1 opacity-80 group-hover:opacity-100">
                      <span>OPEN</span>
                      <i className="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-white font-mono font-bold text-xs group-hover:text-amber-300 transition flex items-center justify-between">
                    <span>{item.name}</span>
                  </div>
                  <p className="text-slate-400 font-mono text-[11px] leading-relaxed mt-1">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {filteredHotkeys.length === 0 && (
            <div className="p-12 text-center text-slate-500 font-mono text-xs">
              <i className="fa-solid fa-magnifying-glass text-2xl mb-3 text-slate-600 block"></i>
              No shortcuts found matching "{searchQuery}". Try searching for F1, EMSX, CSV, or Buy.
            </div>
          )}
        </div>

        {/* Footer with Bloomberg Terminal Legend */}
        <div className="px-5 py-3 bg-[#080b10] border-t border-[#1b2433] flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400 shrink-0">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span className="text-slate-300">Live Execution</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              <span className="text-slate-300">Bloomberg Ergonomics</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              <span className="text-slate-300">FIX 4.4 Engine</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-500">
              Nexus Terminal v4.8 • Bloomberg Protocol Standards
            </span>
            <button
              onClick={() => {
                soundService.playClick();
                onClose();
              }}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg transition text-xs font-mono"
            >
              GOT IT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
