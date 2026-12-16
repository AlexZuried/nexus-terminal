/**
 * Institutional Workspace & Global Command Service
 * Unifies all 38 institutional phases into a cohesive operating system.
 * Manages:
 *  - 6 Master Functional Desks (Execution, OTC Dealer Mesh, Derivatives, Risk & Clearing, Quant Lab, Core Trading)
 *  - Universal Bloomberg Command Line (<CMD> <GO>) parser & executor
 *  - Global Symbol State & Cross-Module Ticker Broadcast
 *  - Cross-Desk Event Bus (EMSX Blotter, RFQ, IB BCards, Risk Alerts)
 */

import { ViewState } from '@/types';
import { soundService } from './soundService';
import { customFeatureService } from './customFeatureService';

export type InstitutionalDeskId = 
  | 'EXECUTION'
  | 'OTC_DEALERS'
  | 'DERIVATIVES'
  | 'RISK_CLEARING'
  | 'QUANT_LAB'
  | 'CORE_MARKETS';

export interface InstitutionalDesk {
  id: InstitutionalDeskId;
  name: string;
  shortLabel: string;
  icon: string;
  color: string;
  badge: string;
  description: string;
  hotkey: string;
  defaultView: ViewState;
  tools: {
    id: ViewState;
    label: string;
    cmd: string;
    icon: string;
    phaseBadge: string;
    description: string;
  }[];
}

export const INSTITUTIONAL_DESKS: InstitutionalDesk[] = [
  {
    id: 'EXECUTION',
    name: 'Macro & Execution Hub',
    shortLabel: 'EXECUTION',
    icon: 'fa-terminal',
    color: 'amber',
    badge: 'F1-F2',
    description: 'ONE Cockpit & Unified Execution Command Hub (SOR, AiEX, PTBB Baskets, FIX 4.4/5.0, FPGA Colo)',
    hotkey: 'F1',
    defaultView: ViewState.ONE_TERMINAL,
    tools: [
      { id: ViewState.ONE_TERMINAL, label: 'ONE Terminal Master Cockpit', cmd: 'DESK', icon: 'fa-terminal', phaseBadge: 'COCKPIT', description: 'Institutional multi-asset 4-quadrant command center' },
      { id: ViewState.BLOOMBERG_EMSX, label: 'Bloomberg EMSX Blotter', cmd: 'EMSX', icon: 'fa-table-list', phaseBadge: 'COCKPIT', description: 'Execution Management System & multi-broker slice routing' },
      { id: ViewState.SOR_ALGO, label: 'Institutional Algo & SOR', cmd: 'SOR', icon: 'fa-bolt', phaseBadge: 'HUB 3', description: 'TWAP, VWAP, POV, Implementation Shortfall & Iceberg routing' },
      { id: ViewState.AIEX_ENGINE, label: 'AiEX No-Touch Execution (Auto-X)', cmd: 'AIEX', icon: 'fa-bolt-lightning', phaseBadge: 'HUB 3', description: 'Automated intelligent execution, 100+ rules matrix & adaptive Take/Seek/Provide' },
      { id: ViewState.PORTFOLIO_TRADING, label: 'Portfolio Trading (PTBB) & Baskets', cmd: 'PTBB', icon: 'fa-layer-group', phaseBadge: 'HUB 3', description: 'Multi-asset basket auctions, BVAL composite pricing & TRACE-PT list execution' },
      { id: ViewState.FIX_ORC_ENGINE, label: 'FIX 4.4/5.0 & Drop-Copy', cmd: 'FIX', icon: 'fa-network-wired', phaseBadge: 'HUB 3', description: 'Financial Information eXchange session engine & drop-copy' },
      { id: ViewState.FPGA_ACCELERATION, label: 'FPGA Acceleration & Colo', cmd: 'FPGA', icon: 'fa-microchip', phaseBadge: 'HUB 3', description: 'Sub-microsecond tick-to-trade PCIe NIC & DMA hardware mesh' },
    ]
  },
  {
    id: 'OTC_DEALERS',
    name: 'OTC & Dark Liquidity Hub',
    shortLabel: 'OTC MESH',
    icon: 'fa-comments',
    color: 'emerald',
    badge: 'F4, F6',
    description: 'Unified OTC & Dark Liquidity Hub (Midpoint Crossing, 6-Venue NBBO DOM/RFQ, Prime Credit) + IB/ALLQ Cockpit',
    hotkey: 'F6',
    defaultView: ViewState.BLOOMBERG_IB,
    tools: [
      { id: ViewState.BLOOMBERG_IB, label: 'Instant Bloomberg (IB) Mesh', cmd: 'IB', icon: 'fa-comments', phaseBadge: 'COCKPIT', description: 'Bilateral dealer chat, NLP trade extraction & verified BCards' },
      { id: ViewState.BLOOMBERG_ALLQ, label: 'Bloomberg ALLQ & Axes Hub', cmd: 'ALLQ', icon: 'fa-receipt', phaseBadge: 'COCKPIT', description: 'Multi-dealer quote matrix, composite pricing & dealer axes' },
      { id: ViewState.DARK_POOL, label: 'Dark Pool & Bilateral RFQ', cmd: 'DARK', icon: 'fa-shield-halved', phaseBadge: 'HUB 4', description: 'Zero-slippage crossing network, midpoint fills & anonymous RFQ' },
      { id: ViewState.LIQUIDITY_AGGREGATOR, label: 'Liquidity Aggregator & RFQ', cmd: 'RFQ', icon: 'fa-network-wired', phaseBadge: 'HUB 4', description: 'Cross-venue smart order routing & depth consolidation' },
      { id: ViewState.PRIME_BROKER, label: 'Prime Brokerage Facility', cmd: 'PB', icon: 'fa-building-columns', phaseBadge: 'HUB 4', description: 'Cross-margin financing, repo facilities & clearing broker allocations' },
    ]
  },
  {
    id: 'DERIVATIVES',
    name: 'Derivatives, Vol & Yield Hubs',
    shortLabel: 'DERIVATIVES',
    icon: 'fa-cubes-stacked',
    color: 'purple',
    badge: 'F7',
    description: 'Unified Options & Volatility Studio (OMON, 3D IV Surface, Gamma Scalp, Funding Intel) and Institutional Rates & Yield Hub (IRS, Basis Carry, Structured Notes)',
    hotkey: 'F7',
    defaultView: ViewState.OPTIONS,
    tools: [
      { id: ViewState.OPTIONS, label: 'Options & Vol Studio (OMON)', cmd: 'OMON', icon: 'fa-layer-group', phaseBadge: 'HUB 1', description: 'European BS-76 option chains, strategy payoff, IV smile & Greeks' },
      { id: ViewState.VOL_SURFACE, label: '3D Vol Surface & Gamma Scalp', cmd: 'VOL', icon: 'fa-cubes-stacked', phaseBadge: 'HUB 1', description: 'Interactive SVI volatility topology, VRP harvesting & auto-delta zeroing' },
      { id: ViewState.DERIVATIVES_INTEL, label: 'Funding & OI Intelligence', cmd: 'DERIV', icon: 'fa-fire-flame-curved', phaseBadge: 'HUB 1', description: 'Cross-venue perp funding heatmap, liquidation clusters & OI/CVD flow' },
      { id: ViewState.FIXED_INCOME_IRS, label: 'Rates, IRS & Yield Hub', cmd: 'IRS', icon: 'fa-landmark', phaseBadge: 'HUB 2', description: 'Nelson-Siegel staking yield curves, bilateral IRS swaps & PT/YT stripping' },
      { id: ViewState.BASIS_ARBITRAGE, label: 'Basis & Funding Carry Arb', cmd: 'BASIS', icon: 'fa-coins', phaseBadge: 'HUB 2', description: 'Spot-futures cash & carry contango curve and delta-neutral funding baskets' },
      { id: ViewState.STRUCTURED_PRODUCTS, label: 'Structured Notes & Wheel Vaults', cmd: 'DOV', icon: 'fa-cubes', phaseBadge: 'HUB 2', description: 'Shark Fin barrier payoffs, principal-protected notes & automated option wheels' },
    ]
  },
  {
    id: 'RISK_CLEARING',
    name: 'Risk, Clearing & Custody Hub',
    shortLabel: 'RISK & CLEAR',
    icon: 'fa-building-shield',
    color: 'rose',
    badge: 'F3, F5',
    description: 'Unified Risk, Clearing & Custody Hub (Collateral, VaR, CDS/XVA, CCP Netting, RWA Repo, MPC PoR, Atomic PvP, Sovereign wCBDC) + PORT/MARS Cockpit',
    hotkey: 'F5',
    defaultView: ViewState.BLOOMBERG_MARS,
    tools: [
      { id: ViewState.BLOOMBERG_PORT, label: 'Bloomberg PORT Portfolio', cmd: 'PORT', icon: 'fa-chart-pie', phaseBadge: 'COCKPIT', description: 'Multi-factor risk attribution, benchmark alpha & tracking error' },
      { id: ViewState.BLOOMBERG_MARS, label: 'Bloomberg MARS Multi-Asset Risk', cmd: 'MARS', icon: 'fa-atom', phaseBadge: 'COCKPIT', description: 'ISDA SIMM margin, historical/Monte Carlo VaR & stress testing' },
      { id: ViewState.REAL_TIME_COLLATERAL, label: 'Real-Time Collateral & Margin', cmd: 'COLLATERAL', icon: 'fa-arrows-split-up-and-left', phaseBadge: 'HUB 5', description: 'Universal cross-margin mesh, haircut schedules & auto-rebalance' },
      { id: ViewState.PORTFOLIO_RISK, label: 'Portfolio Risk & VaR Studio', cmd: 'VAR', icon: 'fa-shield-halved', phaseBadge: 'HUB 5', description: 'Parametric & historical Value-at-Risk, drawdown simulations' },
      { id: ViewState.ALADDIN_LIQUIDITY, label: 'Aladdin Liquidity & ADV Risk', cmd: 'ALADDIN', icon: 'fa-water', phaseBadge: 'HUB 5', description: 'ADV liquidation trajectories, Almgren-Chriss curves & 48h collateral waterfall' },
      { id: ViewState.CDS_XVA_STUDIO, label: 'CDS & XVA Counterparty Credit', cmd: 'XVA', icon: 'fa-shield-virus', phaseBadge: 'HUB 5', description: 'Credit Default Swaps, CVA/DVA/FVA exposure & default hazard' },
      { id: ViewState.CLEARING_HOUSE, label: 'Clearing House & Compression', cmd: 'CLEAR', icon: 'fa-building-shield', phaseBadge: 'HUB 5', description: 'Bilateral multilateral netting, compression cycles & default fund' },
      { id: ViewState.RWA_REPO_STUDIO, label: 'RWA & Tri-Party Repo', cmd: 'REPO', icon: 'fa-vault', phaseBadge: 'HUB 5', description: 'Tokenized Treasury collateral, repo rates & margin transfers' },
      { id: ViewState.MPC_CUSTODY, label: 'MPC Custody & Proof of Reserves', cmd: 'CUSTODY', icon: 'fa-key', phaseBadge: 'HUB 5', description: 'Threshold cryptography, quorum policies & Merkle tree PoR' },
      { id: ViewState.ATOMIC_SETTLEMENT, label: 'Atomic Settlement & Intents', cmd: 'SETTLE', icon: 'fa-arrows-spin', phaseBadge: 'HUB 5', description: 'DvP instant settlement, cross-chain intents & hashlocks' },
      { id: ViewState.SOVEREIGN_CBDC, label: 'Sovereign wCBDC & Interbank Mesh', cmd: 'CBDC', icon: 'fa-landmark-flag', phaseBadge: 'HUB 5', description: 'BIS Project Agora, Canton privacy & mBridge atomic PvP FX settlement' },
    ]
  },
  {
    id: 'QUANT_LAB',
    name: 'Quant Foundry & Frontier Compute Hubs',
    shortLabel: 'QUANT LAB',
    icon: 'fa-scale-balanced',
    color: 'sky',
    badge: 'F6-F11',
    description: 'Unified Quant Strategy Foundry Hub (HUB 6: StatArb, Market Making, MEV, PCA, CLMM, Algo Bots, TCA) and Frontier Compute Hub (HUB 7: MCP, RL Execution, GenBacktest, PQC/ZK, QAPO, Neuromorphic SNN)',
    hotkey: 'F8',
    defaultView: ViewState.STAT_ARB,
    tools: [
      { id: ViewState.STAT_ARB, label: 'StatArb Pairs Trading Lab', cmd: 'STAT', icon: 'fa-scale-balanced', phaseBadge: 'HUB 6', description: 'Cointegration Engle-Granger, Ornstein-Uhlenbeck mean-reversion' },
      { id: ViewState.MARKET_MAKING, label: 'HFT Market Making Lab', cmd: 'MM', icon: 'fa-arrows-split-up-and-left', phaseBadge: 'HUB 6', description: 'Avellaneda-Stoikov inventory control, VPIN toxicity & quote skew' },
      { id: ViewState.MEV_ARBITRAGE, label: 'Cross-DEX MEV & Flash Loans', cmd: 'MEV', icon: 'fa-bolt-lightning', phaseBadge: 'HUB 6', description: 'Triangular arbitrage, Bellman-Ford paths & zero-capital flash loans' },
      { id: ViewState.CORRELATION_PCA, label: 'Correlation Matrix & PCA Lab', cmd: 'PCA', icon: 'fa-braille', phaseBadge: 'HUB 6', description: 'Eigenvalue decomposition, spectral clustering & risk drivers' },
      { id: ViewState.CLMM_STUDIO, label: 'CLMM & Delta-Neutral LP', cmd: 'CLMM', icon: 'fa-water-ladder', phaseBadge: 'HUB 6', description: 'Concentrated liquidity market maker, tick ranges & impermanent loss hedging' },
      { id: ViewState.ALGO_BOTS, label: 'Algo Bots & Backtester', cmd: 'BOTS', icon: 'fa-robot', phaseBadge: 'HUB 6', description: 'Custom quantitative algorithmic rule runner & walk-forward backtesting' },
      { id: ViewState.TRADE_ANALYTICS, label: 'Trade Analytics & TCA', cmd: 'TCA', icon: 'fa-chart-pie', phaseBadge: 'HUB 6', description: 'Transaction Cost Analysis, slippage decomposition & market impact' },
      { id: ViewState.MACRO_DATASTREAM, label: 'Macro Datastream & StarMine', cmd: 'WECO', icon: 'fa-globe', phaseBadge: 'HUB 6', description: 'WECO economic surprises, FOMC/ECB/BOJ forward curves & StarMine alpha scores' },
      { id: ViewState.MCP_STUDIO, label: 'Model Context Protocol (MCP) Agent Hub', cmd: 'MCP', icon: 'fa-robot', phaseBadge: 'HUB 7', description: 'Institutional autonomous agent interactibility layer, tool RPC suite & real-time telemetry' },
      { id: ViewState.RL_EXECUTION, label: 'RL Execution & VPIN Arena', cmd: 'RL', icon: 'fa-brain', phaseBadge: 'HUB 7', description: 'Deep RL optimal execution, Almgren-Chriss, VPIN flow toxicity & StockBench multi-agent arena' },
      { id: ViewState.GEN_BACKTEST, label: 'Generative Backtest & Deflated Sharpe', cmd: 'BACKTEST', icon: 'fa-chart-line', phaseBadge: 'HUB 7', description: 'Deflated Sharpe Ratio (DSR), GenLOB synthetic market replay, L3 MBO queue priority & CPCV cross-validation' },
      { id: ViewState.PQC_CLEARING, label: 'Post-Quantum Cryptography & ZK Solvency', cmd: 'PQC', icon: 'fa-shield-halved', phaseBadge: 'HUB 7', description: 'NIST FIPS 203 ML-KEM, FIPS 204 ML-DSA, PLONK ZK-Solvency & verifiable intent settlement' },
      { id: ViewState.QUANTUM_ANNEALING, label: 'Quantum Annealing & QUBO Portfolio', cmd: 'QAPO', icon: 'fa-atom', phaseBadge: 'HUB 7', description: 'D-Wave Pegasus QPU, Coherent Ising Machine, QUBO non-convex cardinality optimization' },
      { id: ViewState.NEUROMORPHIC_SNN, label: 'Neuromorphic Event-Driven HFT & SNN', cmd: 'NEURO', icon: 'fa-bolt-lightning', phaseBadge: 'HUB 7', description: 'Intel Loihi 2 clockless AER spike processing, STDP on-chip plasticity & sub-100ns latency' },
    ]
  },
  {
    id: 'CORE_MARKETS',
    name: 'Core Trading & Microstructure',
    shortLabel: 'CORE MARKETS',
    icon: 'fa-chart-line',
    color: 'binance-yellow',
    badge: 'ALT+1-3',
    description: 'Exchange spot trading, perpetual futures, multi-chart matrix, order flow and whale tracking',
    hotkey: 'Alt+1',
    defaultView: ViewState.SPOT,
    tools: [
      { id: ViewState.SPOT, label: 'Spot Trading Exchange', cmd: 'SPOT', icon: 'fa-arrow-trend-up', phaseBadge: 'CORE', description: 'Central limit order book (CLOB) spot trading with DOM ladder' },
      { id: ViewState.FUTURES, label: 'Perpetual Futures Desk', cmd: 'FUT', icon: 'fa-bolt-lightning', phaseBadge: 'CORE', description: 'Cross/isolated margin futures trading up to 125x leverage' },
      { id: ViewState.MULTI_CHART, label: 'Multi-Chart Matrix', cmd: 'MULTI', icon: 'fa-table-cells', phaseBadge: 'P5', description: 'Synchronized multi-pane TradingView canvas layout' },
      { id: ViewState.CUSTOM_STUDIO, label: 'Custom Feature Studio', cmd: 'CUSTOM', icon: 'fa-cubes', phaseBadge: 'STUDIO', description: 'Build & compose custom multi-widget desks, spread formulas & tickets' },
      { id: ViewState.WATCH, label: 'Markets Radar & Watchlist', cmd: 'WATCH', icon: 'fa-chart-line', phaseBadge: 'CORE', description: 'Real-time crypto asset market quotes and category screeners' },
      { id: ViewState.WHALE_RADAR, label: 'On-Chain Whale Flow', cmd: 'WHALE', icon: 'fa-water', phaseBadge: 'P12', description: 'Institutional wallet tracking, large transaction clusters & exchange reserves' },
      { id: ViewState.P2P, label: 'P2P Institutional Desk', cmd: 'P2P', icon: 'fa-handshake', phaseBadge: 'CORE', description: 'Peer-to-peer escrow settlement with multi-currency fiat gateways' },
    ]
  }
];

export interface WorkspaceTelemetry {
  symbol: string;
  price: number;
  priceChangePercent: number;
  high24h: number;
  low24h: number;
  volume24hUsd: number;
  spreadBps: number;
  fundingRate: number;
  fixStatus: 'CONNECTED' | 'RECONNECTING' | 'OFFLINE';
  fpgaLatencyUs: number;
  wormVaultStatus: 'ACTIVE' | 'SYNCING';
  preTradeRiskStatus: 'PASSED' | 'ALERT';
}

export type WorkspaceListener = () => void;

const PINNED_STORAGE_KEY = 'nexus_pinned_views';
const RECENT_STORAGE_KEY = 'nexus_recent_views';
const DEFAULT_PINNED_VIEWS: ViewState[] = [
  ViewState.SPOT,
  ViewState.FUTURES,
  ViewState.OPTIONS,
  ViewState.MULTI_CHART,
  ViewState.ONE_TERMINAL,
];

class InstitutionalWorkspaceService {
  private activeSymbol: string = 'BTCUSDT';
  private activeDesk: InstitutionalDeskId = 'EXECUTION';
  private activeView: ViewState = ViewState.WATCH;
  private cockpitTab: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB' = 'DESK';
  private commandHistory: string[] = [];
  private pinnedViews: ViewState[] = DEFAULT_PINNED_VIEWS;
  private recentViews: ViewState[] = [ViewState.SPOT, ViewState.FUTURES, ViewState.OPTIONS];
  private listeners: Set<WorkspaceListener> = new Set();

  private telemetry: WorkspaceTelemetry = {
    symbol: 'BTCUSDT',
    price: 60600.00,
    priceChangePercent: 0.0,
    high24h: 61400.00,
    low24h: 59800.00,
    volume24hUsd: 1121100000,
    spreadBps: 0.12,
    fundingRate: 0.0085,
    fixStatus: 'CONNECTED',
    fpgaLatencyUs: 0.82,
    wormVaultStatus: 'ACTIVE',
    preTradeRiskStatus: 'PASSED'
  };

  constructor() {
    try {
      const savedSymbol = localStorage.getItem('nexus_active_symbol');
      if (savedSymbol) this.activeSymbol = savedSymbol;

      const savedPinned = localStorage.getItem(PINNED_STORAGE_KEY);
      if (savedPinned) {
        const parsed = JSON.parse(savedPinned);
        if (Array.isArray(parsed)) this.pinnedViews = parsed;
      }

      const savedRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (savedRecent) {
        const parsed = JSON.parse(savedRecent);
        if (Array.isArray(parsed)) this.recentViews = parsed;
      }
    } catch {
      // ignore storage access issues
    }
  }

  public subscribe(listener: WorkspaceListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  public getToolMeta(view: ViewState) {
    for (const desk of INSTITUTIONAL_DESKS) {
      const tool = desk.tools.find(t => t.id === view);
      if (tool) return { desk, tool };
    }
    return null;
  }

  public getPinnedViews(): ViewState[] {
    return this.pinnedViews;
  }

  public isPinned(view: ViewState): boolean {
    return this.pinnedViews.includes(view);
  }

  public togglePin(view: ViewState): ViewState[] {
    const exists = this.pinnedViews.includes(view);
    this.pinnedViews = exists
      ? this.pinnedViews.filter(v => v !== view)
      : [view, ...this.pinnedViews].slice(0, 12);
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(this.pinnedViews));
    } catch {
      // ignore
    }
    this.notify();
    return this.pinnedViews;
  }

  public getRecentViews(): ViewState[] {
    return this.recentViews;
  }

  public recordViewVisit(view: ViewState) {
    if (!this.getToolMeta(view)) return;
    this.recentViews = [view, ...this.recentViews.filter(v => v !== view)].slice(0, 6);
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(this.recentViews));
    } catch {
      // ignore
    }
  }

  public getActiveSymbol(): string {
    return this.activeSymbol;
  }

  public setActiveSymbol(symbol: string, notify: boolean = true) {
    const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const formatted = clean.endsWith('USDT') ? clean : `${clean}USDT`;
    this.activeSymbol = formatted;
    this.telemetry.symbol = formatted;
    try {
      localStorage.setItem('nexus_active_symbol', formatted);
    } catch {
      // ignore
    }
    if (notify) this.notify();
  }

  public getActiveDesk(): InstitutionalDeskId {
    return this.activeDesk;
  }

  public setActiveDesk(desk: InstitutionalDeskId) {
    this.activeDesk = desk;
    this.notify();
  }

  public getActiveView(): ViewState {
    return this.activeView;
  }

  public setActiveView(view: ViewState, deskHint?: InstitutionalDeskId) {
    this.activeView = view;
    if (deskHint) {
      this.activeDesk = deskHint;
    } else {
      for (const d of INSTITUTIONAL_DESKS) {
        if (d.tools.some(t => t.id === view)) {
          this.activeDesk = d.id;
          break;
        }
      }
    }
    this.recordViewVisit(view);
    this.notify();
  }

  public getCockpitTab(): 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB' {
    return this.cockpitTab;
  }

  public setCockpitTab(tab: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') {
    this.cockpitTab = tab;
    this.activeView = ViewState.ONE_TERMINAL;
    if (tab === 'EMSX') this.activeDesk = 'EXECUTION';
    else if (tab === 'PORT') this.activeDesk = 'RISK_CLEARING';
    else if (tab === 'ALLQ') this.activeDesk = 'OTC_DEALERS';
    else if (tab === 'MARS') this.activeDesk = 'RISK_CLEARING';
    else if (tab === 'IB') this.activeDesk = 'OTC_DEALERS';
    else this.activeDesk = 'EXECUTION';

    const visitedView =
      tab === 'EMSX'
        ? ViewState.BLOOMBERG_EMSX
        : tab === 'PORT'
        ? ViewState.BLOOMBERG_PORT
        : tab === 'ALLQ'
        ? ViewState.BLOOMBERG_ALLQ
        : tab === 'MARS'
        ? ViewState.BLOOMBERG_MARS
        : tab === 'IB'
        ? ViewState.BLOOMBERG_IB
        : ViewState.ONE_TERMINAL;
    this.recordViewVisit(visitedView);
    this.notify();
  }

  public getTelemetry(): WorkspaceTelemetry {
    return this.telemetry;
  }

  public updateTelemetry(partial: Partial<WorkspaceTelemetry>) {
    this.telemetry = { ...this.telemetry, ...partial };
    this.notify();
  }

  public getCommandHistory(): string[] {
    return this.commandHistory;
  }

  /**
   * Universal Bloomberg Command Parser (<CMD> <GO>)
   * Returns a status message and executes the requested transition.
   */
  public executeCommand(rawInput: string) {
    return this.executeBloombergCommand(rawInput);
  }

  public executeBloombergCommand(rawInput: string): { success: boolean; message: string; targetView?: ViewState; targetCockpitTab?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB' } {
    let raw = rawInput.trim();
    if (!raw) return { success: false, message: 'Please enter a Bloomberg command (e.g. IB <GO>, EMSX <GO>, BTC <GO>)' };

    // Strip out <GO>, <go>, <Go>, GO
    raw = raw.replace(/<GO>/gi, '').trim();
    const parts = raw.split(/\s+/);
    const upper = raw.toUpperCase();

    // Record command history
    this.commandHistory.unshift(rawInput);
    if (this.commandHistory.length > 30) this.commandHistory.pop();

    soundService.playClick();

    // 1. Direct Ticker only (e.g. "BTC", "ETH", "SOL", "SOLUSDT")
    const KNOWN_TICKERS = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'AVAX', 'SUI', 'LINK', 'ADA', 'NEAR', 'PEPE', 'SHIB', 'RENDER', 'APT', 'ARB', 'OP'];
    if (parts.length === 1 && KNOWN_TICKERS.includes(upper.replace('USDT', ''))) {
      this.setActiveSymbol(upper);
      return {
        success: true,
        message: `Switched active ticker to ${this.activeSymbol}`,
        targetView: this.activeView
      };
    }

    // 2. Combination: Ticker + Function (e.g. "BTC EMSX", "ETH VOL", "SOL ALLQ", "BTC DESK", "SOL SPOT")
    if (parts.length >= 2) {
      const maybeTicker = parts[0].toUpperCase();
      const maybeCmd = parts.slice(1).join(' ').toUpperCase();

      if (KNOWN_TICKERS.includes(maybeTicker.replace('USDT', ''))) {
        this.setActiveSymbol(maybeTicker, false);
        // Continue to evaluate maybeCmd
        const subResult = this.executeBloombergCommand(maybeCmd);
        return {
          success: subResult.success,
          message: `${this.activeSymbol}: ${subResult.message}`,
          targetView: subResult.targetView,
          targetCockpitTab: subResult.targetCockpitTab
        };
      }
    }

    // 3. Execution & EMSX Desk Commands
    if (['DESK', 'TERMINAL', 'ONE', 'COCKPIT', 'F1'].includes(upper)) {
      this.setCockpitTab('DESK');
      return { success: true, message: 'Switched to ONE Terminal Master Cockpit', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'DESK' };
    }
    if (['EMSX', 'BLOTTER', 'ORDERS', 'EXEC', 'F2'].includes(upper)) {
      this.setCockpitTab('EMSX');
      return { success: true, message: 'Opening Bloomberg EMSX Execution Blotter', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'EMSX' };
    }
    if (['SOR', 'ALGO', 'TWAP', 'VWAP', 'POV', 'ROUTER'].includes(upper)) {
      this.setActiveView(ViewState.SOR_ALGO, 'EXECUTION');
      return { success: true, message: 'Opening Institutional Algo & Smart Order Routing', targetView: ViewState.SOR_ALGO };
    }
    if (['FIX', 'ORC', 'DROPCOPY', 'GATEWAY', 'DROP'].includes(upper)) {
      this.setActiveView(ViewState.FIX_ORC_ENGINE, 'EXECUTION');
      return { success: true, message: 'Opening FIX 4.4/5.0 & Drop-Copy Gateway', targetView: ViewState.FIX_ORC_ENGINE };
    }
    if (['FPGA', 'COLO', 'PCIE', 'HARDWARE', 'LATENCY'].includes(upper)) {
      this.setActiveView(ViewState.FPGA_ACCELERATION, 'EXECUTION');
      return { success: true, message: 'Opening FPGA Low-Latency & Colo Mesh', targetView: ViewState.FPGA_ACCELERATION };
    }
    if (['PTBB', 'BASKET', 'BASKETS', 'PT', 'LIST', 'AUCTION'].includes(upper)) {
      this.setActiveView(ViewState.PORTFOLIO_TRADING, 'EXECUTION');
      return { success: true, message: 'Opening Institutional Portfolio Trading (PTBB) & Basket Auction Studio', targetView: ViewState.PORTFOLIO_TRADING };
    }
    if (['AIEX', 'AUTOX', 'AUTO-X', 'NOTOUCH', 'NO-TOUCH', 'TAKE', 'SEEK', 'PROVIDE', 'F8'].includes(upper)) {
      this.setActiveView(ViewState.AIEX_ENGINE, 'EXECUTION');
      return { success: true, message: 'Opening AiEX Automated Intelligent Execution Engine (Tradeweb / Auto-X)', targetView: ViewState.AIEX_ENGINE };
    }

    // 4. OTC & Dealer Mesh Commands
    if (['IB', 'CHAT', 'DEALER', 'BCARD', 'MESSENGER', 'F6'].includes(upper)) {
      this.setCockpitTab('IB');
      return { success: true, message: 'Opening Instant Bloomberg (IB) Dealer Mesh', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'IB' };
    }
    if (['ALLQ', 'AXES', 'AXIS', 'QUOTES', 'RUNS', 'F4'].includes(upper)) {
      this.setCockpitTab('ALLQ');
      return { success: true, message: 'Opening Bloomberg ALLQ Multi-Dealer Matrix', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'ALLQ' };
    }
    if (['DARK', 'DARKPOOL', 'DARK_POOL', 'CROSS', 'BLOCK', 'RFQ'].includes(upper)) {
      this.setActiveView(ViewState.DARK_POOL, 'OTC_DEALERS');
      return { success: true, message: 'Opening Dark Pool & Bilateral Block RFQ', targetView: ViewState.DARK_POOL };
    }
    if (['LIQ', 'AGG', 'AGGREGATOR'].includes(upper)) {
      this.setActiveView(ViewState.LIQUIDITY_AGGREGATOR, 'OTC_DEALERS');
      return { success: true, message: 'Opening Liquidity Aggregator & RFQ Hub', targetView: ViewState.LIQUIDITY_AGGREGATOR };
    }
    if (['PB', 'PRIME', 'BROKER', 'BROKERAGE'].includes(upper)) {
      this.setActiveView(ViewState.PRIME_BROKER, 'OTC_DEALERS');
      return { success: true, message: 'Opening Institutional Prime Brokerage & Collateral Facility', targetView: ViewState.PRIME_BROKER };
    }

    // 5. Derivatives & Volatility Lab Commands
    if (['VOL', 'SURFACE', 'SKEW', 'SMILE', 'GREEKS', 'VRP'].includes(upper)) {
      this.setActiveView(ViewState.VOL_SURFACE, 'DERIVATIVES');
      return { success: true, message: 'Opening 3D Volatility Surface & Greeks Lab', targetView: ViewState.VOL_SURFACE };
    }
    if (['OMON', 'OPTIONS', 'OPTION', 'CHAIN', 'PUT', 'CALL'].includes(upper)) {
      this.setActiveView(ViewState.OPTIONS, 'DERIVATIVES');
      return { success: true, message: 'Opening Options Desk & Volatility Chains (OMON)', targetView: ViewState.OPTIONS };
    }
    if (['DOV', 'STRUCTURED', 'VAULT', 'VAULTS', 'SHARKFIN'].includes(upper)) {
      this.setActiveView(ViewState.STRUCTURED_PRODUCTS, 'DERIVATIVES');
      return { success: true, message: 'Opening Structured Products & Exotic Vaults', targetView: ViewState.STRUCTURED_PRODUCTS };
    }
    if (['IRS', 'FIXED', 'INCOME', 'YIELD', 'SWAPS', 'NELSON'].includes(upper)) {
      this.setActiveView(ViewState.FIXED_INCOME_IRS, 'DERIVATIVES');
      return { success: true, message: 'Opening Fixed Income & Staking IRS Swaps', targetView: ViewState.FIXED_INCOME_IRS };
    }
    if (['DERIV', 'FUNDING', 'OPENINTEREST', 'OI', 'TERM'].includes(upper)) {
      this.setActiveView(ViewState.DERIVATIVES_INTEL, 'DERIVATIVES');
      return { success: true, message: 'Opening Derivatives & Funding Intelligence', targetView: ViewState.DERIVATIVES_INTEL };
    }

    // 6. Risk, Portfolio & Settlement Commands
    if (['PORT', 'ATTRIBUTION', 'ALPHA', 'F3'].includes(upper)) {
      this.setCockpitTab('PORT');
      return { success: true, message: 'Opening Bloomberg PORT Portfolio Analytics', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'PORT' };
    }
    if (['MARS', 'SIMM', 'STRESS', 'ISDA', 'F5'].includes(upper)) {
      this.setCockpitTab('MARS');
      return { success: true, message: 'Opening Bloomberg MARS Multi-Asset Risk & SIMM', targetView: ViewState.ONE_TERMINAL, targetCockpitTab: 'MARS' };
    }
    if (['COLLATERAL', 'CROSSMARGIN', 'HAIRCUT', 'MARGIN'].includes(upper)) {
      this.setActiveView(ViewState.REAL_TIME_COLLATERAL, 'RISK_CLEARING');
      return { success: true, message: 'Opening Real-Time Collateral & Cross-Margin Mesh', targetView: ViewState.REAL_TIME_COLLATERAL };
    }
    if (['XVA', 'CDS', 'CVA', 'DVA', 'FVA', 'CREDIT'].includes(upper)) {
      this.setActiveView(ViewState.CDS_XVA_STUDIO, 'RISK_CLEARING');
      return { success: true, message: 'Opening CDS & XVA Counterparty Credit Risk', targetView: ViewState.CDS_XVA_STUDIO };
    }
    if (['CLEAR', 'CLEARING', 'NETTING', 'COMPRESSION'].includes(upper)) {
      this.setActiveView(ViewState.CLEARING_HOUSE, 'RISK_CLEARING');
      return { success: true, message: 'Opening Clearing House, Netting & Compression', targetView: ViewState.CLEARING_HOUSE };
    }
    if (['REPO', 'RWA', 'TREASURY', 'TRIPARTY'].includes(upper)) {
      this.setActiveView(ViewState.RWA_REPO_STUDIO, 'RISK_CLEARING');
      return { success: true, message: 'Opening RWA & Tri-Party Repo Studio', targetView: ViewState.RWA_REPO_STUDIO };
    }
    if (['CUSTODY', 'MPC', 'POR', 'RESERVES'].includes(upper)) {
      this.setActiveView(ViewState.MPC_CUSTODY, 'RISK_CLEARING');
      return { success: true, message: 'Opening MPC Custody & Proof of Reserves', targetView: ViewState.MPC_CUSTODY };
    }
    if (['SETTLE', 'ATOMIC', 'INTENT', 'DVP'].includes(upper)) {
      this.setActiveView(ViewState.ATOMIC_SETTLEMENT, 'RISK_CLEARING');
      return { success: true, message: 'Opening Atomic Settlement & Cross-Chain Intents', targetView: ViewState.ATOMIC_SETTLEMENT };
    }
    if (['VAR', 'RISK', 'DRAWDOWN', 'MONTECARLO'].includes(upper)) {
      this.setActiveView(ViewState.PORTFOLIO_RISK, 'RISK_CLEARING');
      return { success: true, message: 'Opening Portfolio Risk & VaR Studio', targetView: ViewState.PORTFOLIO_RISK };
    }
    if (['ALADDIN', 'LIQUIDITY', 'TTL', 'ADV', 'LCR', 'WATERFALL'].includes(upper)) {
      this.setActiveView(ViewState.ALADDIN_LIQUIDITY, 'RISK_CLEARING');
      return { success: true, message: 'Opening Aladdin Enterprise Liquidity Risk & ADV Trajectories Studio', targetView: ViewState.ALADDIN_LIQUIDITY };
    }
    if (['CBDC', 'WCBDC', 'AGORA', 'MBRIDGE', 'PVP', 'F12'].includes(upper)) {
      this.setActiveView(ViewState.SOVEREIGN_CBDC, 'RISK_CLEARING');
      return { success: true, message: 'Opening Sovereign wCBDC & Interbank PvP Mesh', targetView: ViewState.SOVEREIGN_CBDC };
    }

    // 7. Quantitative Strategies Lab Commands
    if (['STAT', 'STATARB', 'PAIRS', 'COINT', 'SPREAD'].includes(upper)) {
      this.setActiveView(ViewState.STAT_ARB, 'QUANT_LAB');
      return { success: true, message: 'Opening StatArb Pairs Trading Lab', targetView: ViewState.STAT_ARB };
    }
    if (['MM', 'MARKETMAKING', 'AVELLANEDA', 'VPIN'].includes(upper)) {
      this.setActiveView(ViewState.MARKET_MAKING, 'QUANT_LAB');
      return { success: true, message: 'Opening HFT Market Making Lab', targetView: ViewState.MARKET_MAKING };
    }
    if (['MEV', 'FLASH', 'FLASHLOAN', 'TRIANGLE'].includes(upper)) {
      this.setActiveView(ViewState.MEV_ARBITRAGE, 'QUANT_LAB');
      return { success: true, message: 'Opening Cross-DEX MEV & Flash Loan Arbitrage', targetView: ViewState.MEV_ARBITRAGE };
    }
    if (['BASIS', 'CARRY', 'CONTANGO', 'CASHCARRY'].includes(upper)) {
      this.setActiveView(ViewState.BASIS_ARBITRAGE, 'QUANT_LAB');
      return { success: true, message: 'Opening Basis & Funding Carry Arbitrage', targetView: ViewState.BASIS_ARBITRAGE };
    }
    if (['PCA', 'CORR', 'CORRELATION', 'EIGEN'].includes(upper)) {
      this.setActiveView(ViewState.CORRELATION_PCA, 'QUANT_LAB');
      return { success: true, message: 'Opening Correlation Matrix & PCA Studio', targetView: ViewState.CORRELATION_PCA };
    }
    if (['BOTS', 'ALGO_BOTS', 'BACKTEST'].includes(upper)) {
      this.setActiveView(ViewState.ALGO_BOTS, 'QUANT_LAB');
      return { success: true, message: 'Opening Algo Bots & Walk-Forward Backtester', targetView: ViewState.ALGO_BOTS };
    }
    if (['TCA', 'ANALYTICS', 'IMPACT', 'SLIPPAGE'].includes(upper)) {
      this.setActiveView(ViewState.TRADE_ANALYTICS, 'QUANT_LAB');
      return { success: true, message: 'Opening Trade Analytics & TCA Studio', targetView: ViewState.TRADE_ANALYTICS };
    }
    if (['WECO', 'MACRO', 'DATASTREAM', 'FOMC', 'FEDWATCH', 'STARMINE', 'SOFR', 'CPI', 'NFP'].includes(upper)) {
      this.setActiveView(ViewState.MACRO_DATASTREAM, 'QUANT_LAB');
      return { success: true, message: 'Opening Macroeconomic Datastream, Central Bank Rates & StarMine Alpha Studio', targetView: ViewState.MACRO_DATASTREAM };
    }
    if (['CLMM', 'UNISWAP', 'LP', 'CONCENTRATED'].includes(upper)) {
      this.setActiveView(ViewState.CLMM_STUDIO, 'QUANT_LAB');
      return { success: true, message: 'Opening CLMM & Delta-Neutral LP Studio', targetView: ViewState.CLMM_STUDIO };
    }
    if (['MCP', 'AGENT', 'M2M', 'CLAUDE', 'CURSOR', 'AGENTS'].includes(upper)) {
      this.setActiveView(ViewState.MCP_STUDIO, 'QUANT_LAB');
      return { success: true, message: 'Opening Model Context Protocol (MCP) Autonomous Agent Hub', targetView: ViewState.MCP_STUDIO };
    }
    if (['RL', 'RLFM', 'ARENA', 'ALMGREN', 'TOXICITY', 'VPIN_ARENA'].includes(upper)) {
      this.setActiveView(ViewState.RL_EXECUTION, 'QUANT_LAB');
      return { success: true, message: 'Opening RL Execution & VPIN Microstructure Arena', targetView: ViewState.RL_EXECUTION };
    }
    if (['BACKTEST', 'DSR', 'GENLOB', 'CPCV', 'MBO', 'OVERFITTING', 'SHARPE'].includes(upper)) {
      this.setActiveView(ViewState.GEN_BACKTEST, 'QUANT_LAB');
      return { success: true, message: 'Opening Generative Backtesting & Deflated Sharpe Studio', targetView: ViewState.GEN_BACKTEST };
    }
    if (['PQC', 'QUANTUM', 'MLKEM', 'MLDSA', 'ZKSOLVENCY', 'INTENTS', 'SOLVENCY', 'POSTQUANTUM'].includes(upper)) {
      this.setActiveView(ViewState.PQC_CLEARING, 'QUANT_LAB');
      return { success: true, message: 'Opening Post-Quantum Cryptography & ZK Proof-of-Solvency Studio', targetView: ViewState.PQC_CLEARING };
    }
    if (['QAPO', 'ANNEAL', 'QUBO', 'ISING', 'DWAVE', 'PEGASUS', 'CIM', 'QUANTUM_PORTFOLIO'].includes(upper)) {
      this.setActiveView(ViewState.QUANTUM_ANNEALING, 'QUANT_LAB');
      return { success: true, message: 'Opening Quantum Annealing Portfolio Optimization & QUBO Studio', targetView: ViewState.QUANTUM_ANNEALING };
    }
    if (['NEURO', 'SNN', 'LOIHI', 'SPIKE', 'AER', 'STDP', 'NEUROMORPHIC'].includes(upper)) {
      this.setActiveView(ViewState.NEUROMORPHIC_SNN, 'QUANT_LAB');
      return { success: true, message: 'Opening Neuromorphic Event-Driven HFT & SNN Studio', targetView: ViewState.NEUROMORPHIC_SNN };
    }

    // 8. Core Trading Commands
    if (['SPOT', 'EXCHANGE', 'TRADE'].includes(upper)) {
      this.setActiveView(ViewState.SPOT, 'CORE_MARKETS');
      return { success: true, message: 'Opening Spot Trading Exchange', targetView: ViewState.SPOT };
    }
    if (['FUT', 'FUTURES', 'PERP', 'PERPETUAL'].includes(upper)) {
      this.setActiveView(ViewState.FUTURES, 'CORE_MARKETS');
      return { success: true, message: 'Opening Perpetual Futures Trading Desk', targetView: ViewState.FUTURES };
    }
    if (['MULTI', 'CHARTS', 'MULTICHART'].includes(upper)) {
      this.setActiveView(ViewState.MULTI_CHART, 'CORE_MARKETS');
      return { success: true, message: 'Opening Synchronized Multi-Chart Matrix', targetView: ViewState.MULTI_CHART };
    }
    if (['WATCH', 'MARKETS', 'RADAR'].includes(upper)) {
      this.setActiveView(ViewState.WATCH, 'CORE_MARKETS');
      return { success: true, message: 'Opening Markets Radar & Watchlist', targetView: ViewState.WATCH };
    }
    if (['WHALE', 'FLOW', 'ONCHAIN'].includes(upper)) {
      this.setActiveView(ViewState.WHALE_RADAR, 'CORE_MARKETS');
      return { success: true, message: 'Opening On-Chain Whale Intelligence', targetView: ViewState.WHALE_RADAR };
    }
    if (['P2P', 'ESCROW'].includes(upper)) {
      this.setActiveView(ViewState.P2P, 'CORE_MARKETS');
      return { success: true, message: 'Opening P2P Institutional Desk', targetView: ViewState.P2P };
    }
    if (['WALLET', 'BALANCES'].includes(upper)) {
      this.setActiveView(ViewState.WALLET);
      return { success: true, message: 'Opening Portfolio Wallet & Balances', targetView: ViewState.WALLET };
    }
    if (['PROFILE', 'SECURITY', 'SETTINGS'].includes(upper)) {
      this.setActiveView(ViewState.PROFILE);
      return { success: true, message: 'Opening Profile, Security & API Keys', targetView: ViewState.PROFILE };
    }

    if (['CUSTOM', 'BUILDER', 'STUDIO', 'CUSTOM_STUDIO'].includes(upper)) {
      this.setActiveView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
      return { success: true, message: 'Opening Custom Feature & Workspace Studio', targetView: ViewState.CUSTOM_STUDIO };
    }

    const customFeature = customFeatureService.resolveCommand(upper);
    if (customFeature) {
      customFeatureService.setActiveFeatureId(customFeature.id);
      this.setActiveView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
      return {
        success: true,
        message: `Opening custom workspace "${customFeature.name}"`,
        targetView: ViewState.CUSTOM_STUDIO,
      };
    }

    // 9. Help & Hotkeys
    if (['HELP', '?', 'HOTKEYS', 'HUD'].includes(upper)) {
      return { success: true, message: 'Opening Hotkeys Cheat Sheet & Bloomberg Syntax HUD' };
    }

    return {
      success: false,
      message: `Unknown command "${raw}". Try: DESK, EMSX, IB, ALLQ, PORT, MARS, VOL, SOR, CUSTOM, or a ticker like "BTC <GO>".`
    };
  }
}

export const institutionalWorkspaceService = new InstitutionalWorkspaceService();
