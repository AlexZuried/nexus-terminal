import React from 'react';
import { WatchList } from '@/components/trading/WatchList';
import { SpotTrading } from '@/components/trading/SpotTrading';
import { WalletView } from '@/components/trading/WalletView';
import { ProfileView } from '@/components/trading/ProfileView';
import { P2PView } from '@/components/trading/P2PView';
import { FuturesView } from '@/components/trading/FuturesView';
import { OptionsVolatilityHub } from '@/components/trading/OptionsVolatilityHub';
import { RatesYieldHub } from '@/components/quant/RatesYieldHub';
import { ExecutionCommandHub } from '@/components/quant/ExecutionCommandHub';
import { OtcLiquidityHub } from '@/components/quant/OtcLiquidityHub';
import { RiskClearingHub } from '@/components/quant/RiskClearingHub';
import { QuantStrategyFoundryHub } from '@/components/quant/QuantStrategyFoundryHub';
import { FrontierComputeHub } from '@/components/quant/FrontierComputeHub';
import { BloombergOneTerminal } from '@/components/trading/BloombergOneTerminal';
import { MultiChartMatrix } from '@/components/trading/MultiChartMatrix';
import { WhaleIntelligenceView } from '@/components/quant/WhaleIntelligenceView';
import { BloombergEmsxStudio } from '@/components/quant/BloombergEmsxStudio';
import { BloombergPortStudio } from '@/components/quant/BloombergPortStudio';
import { BloombergAllqStudio } from '@/components/quant/BloombergAllqStudio';
import { BloombergMarsStudio } from '@/components/quant/BloombergMarsStudio';
import { BloombergIbStudio } from '@/components/quant/BloombergIbStudio';
import { CustomFeatureStudio } from '@/components/quant/CustomFeatureStudio';
import { ViewState } from '@/types';

export interface ViewConfig {
  id: ViewState;
  label: string;
  component: React.FC<any>;
  inNav: boolean;
  icon?: string;
}

export const viewsRegistry: ViewConfig[] = [
  { id: ViewState.ONE_TERMINAL, label: 'ONE Terminal', component: BloombergOneTerminal, inNav: true, icon: 'fa-terminal' },
  { id: ViewState.WATCH, label: 'Markets', component: WatchList, inNav: true },
  { id: ViewState.SPOT, label: 'Spot', component: SpotTrading, inNav: true },
  { id: ViewState.FUTURES, label: 'Futures', component: FuturesView, inNav: true },
  { id: ViewState.OPTIONS, label: 'Options & Vol Studio', component: OptionsVolatilityHub, inNav: true, icon: 'fa-layer-group' },
  { id: ViewState.STAT_ARB, label: 'StatArb Pairs Lab', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-scale-balanced' },
  { id: ViewState.SOR_ALGO, label: 'Institutional Algo & SOR', component: ExecutionCommandHub, inNav: true, icon: 'fa-bolt' },
  { id: ViewState.VOL_SURFACE, label: '3D Vol Surface & Greeks', component: OptionsVolatilityHub, inNav: true, icon: 'fa-cubes-stacked' },
  { id: ViewState.PRIME_BROKER, label: 'Prime Broker & Collateral', component: OtcLiquidityHub, inNav: true, icon: 'fa-building-columns' },
  { id: ViewState.MARKET_MAKING, label: 'HFT Market Making Lab', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-arrows-split-up-and-left' },
  { id: ViewState.BASIS_ARBITRAGE, label: 'Basis & Funding Carry', component: RatesYieldHub, inNav: true, icon: 'fa-coins' },
  { id: ViewState.CORRELATION_PCA, label: 'Correlation & PCA Lab', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-braille' },
  { id: ViewState.DARK_POOL, label: 'Dark Pool & OTC RFQ', component: OtcLiquidityHub, inNav: true, icon: 'fa-shield-halved' },
  { id: ViewState.MEV_ARBITRAGE, label: 'Cross-DEX MEV & Flash Loans', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-bolt-lightning' },
  { id: ViewState.STRUCTURED_PRODUCTS, label: 'Structured Notes & Vaults', component: RatesYieldHub, inNav: true, icon: 'fa-cubes' },
  { id: ViewState.CLMM_STUDIO, label: 'CLMM & Delta-Neutral LP', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-water-ladder' },
  { id: ViewState.FIXED_INCOME_IRS, label: 'Rates, IRS & Yield Hub', component: RatesYieldHub, inNav: true, icon: 'fa-landmark' },
  { id: ViewState.CDS_XVA_STUDIO, label: 'CDS & XVA Counterparty Risk', component: RiskClearingHub, inNav: true, icon: 'fa-shield-virus' },
  { id: ViewState.RWA_REPO_STUDIO, label: 'RWA & Tri-Party Repo', component: RiskClearingHub, inNav: true, icon: 'fa-vault' },
  { id: ViewState.CLEARING_HOUSE, label: 'Clearing House & Compression', component: RiskClearingHub, inNav: true, icon: 'fa-building-shield' },
  { id: ViewState.ATOMIC_SETTLEMENT, label: 'Atomic Settlement & Intents', component: RiskClearingHub, inNav: true, icon: 'fa-arrows-spin' },
  { id: ViewState.MPC_CUSTODY, label: 'MPC Custody & Proof of Reserves', component: RiskClearingHub, inNav: true, icon: 'fa-key' },
  { id: ViewState.REAL_TIME_COLLATERAL, label: 'Cross-Margin & Collateral Mesh', component: RiskClearingHub, inNav: true, icon: 'fa-arrows-split-up-and-left' },
  { id: ViewState.FIX_ORC_ENGINE, label: 'FIX 4.4/5.0 & Drop-Copy Gateway', component: ExecutionCommandHub, inNav: true, icon: 'fa-network-wired' },
  { id: ViewState.FPGA_ACCELERATION, label: 'FPGA Acceleration & Colo Mesh', component: ExecutionCommandHub, inNav: true, icon: 'fa-microchip' },
  { id: ViewState.BLOOMBERG_EMSX, label: 'Bloomberg EMSX Execution Blotter', component: BloombergEmsxStudio, inNav: true, icon: 'fa-table-list' },
  { id: ViewState.BLOOMBERG_PORT, label: 'Bloomberg PORT Portfolio & Risk', component: BloombergPortStudio, inNav: true, icon: 'fa-chart-pie' },
  { id: ViewState.BLOOMBERG_ALLQ, label: 'Bloomberg ALLQ Multi-Dealer Matrix', component: BloombergAllqStudio, inNav: true, icon: 'fa-receipt' },
  { id: ViewState.BLOOMBERG_MARS, label: 'Bloomberg MARS Multi-Asset Risk & SIMM', component: BloombergMarsStudio, inNav: true, icon: 'fa-atom' },
  { id: ViewState.BLOOMBERG_IB, label: 'Instant Bloomberg (IB) Dealer Mesh', component: BloombergIbStudio, inNav: true, icon: 'fa-comments' },
  { id: ViewState.PORTFOLIO_TRADING, label: 'Portfolio Trading (PTBB) & Basket Auctions', component: ExecutionCommandHub, inNav: true, icon: 'fa-layer-group' },
  { id: ViewState.AIEX_ENGINE, label: 'AiEX Automated No-Touch Execution (Auto-X)', component: ExecutionCommandHub, inNav: true, icon: 'fa-bolt-lightning' },
  { id: ViewState.MCP_STUDIO, label: 'Model Context Protocol (MCP) Agent Hub', component: FrontierComputeHub, inNav: true, icon: 'fa-robot' },
  { id: ViewState.RL_EXECUTION, label: 'RL Execution & VPIN Microstructure Arena', component: FrontierComputeHub, inNav: true, icon: 'fa-brain' },
  { id: ViewState.GEN_BACKTEST, label: 'Generative Backtest & Deflated Sharpe', component: FrontierComputeHub, inNav: true, icon: 'fa-chart-line' },
  { id: ViewState.PQC_CLEARING, label: 'Post-Quantum Cryptography & ZK Solvency', component: FrontierComputeHub, inNav: true, icon: 'fa-shield-halved' },
  { id: ViewState.QUANTUM_ANNEALING, label: 'Quantum Annealing & QUBO Matrix', component: FrontierComputeHub, inNav: true, icon: 'fa-atom' },
  { id: ViewState.NEUROMORPHIC_SNN, label: 'Neuromorphic Event-Driven HFT & SNN', component: FrontierComputeHub, inNav: true, icon: 'fa-bolt-lightning' },
  { id: ViewState.SOVEREIGN_CBDC, label: 'Sovereign wCBDC & Interbank Mesh', component: RiskClearingHub, inNav: true, icon: 'fa-landmark-flag' },
  { id: ViewState.ALADDIN_LIQUIDITY, label: 'Aladdin Liquidity Horizons', component: RiskClearingHub, inNav: true, icon: 'fa-water' },
  { id: ViewState.MULTI_CHART, label: 'Multi-Chart', component: MultiChartMatrix, inNav: true, icon: 'fa-table-cells' },
  { id: ViewState.CUSTOM_STUDIO, label: 'Custom Feature Studio', component: CustomFeatureStudio, inNav: true, icon: 'fa-cubes' },
  { id: ViewState.ALGO_BOTS, label: 'Algo Bots & Backtester', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-robot' },
  { id: ViewState.LIQUIDITY_AGGREGATOR, label: 'Liquidity & RFQ', component: OtcLiquidityHub, inNav: true, icon: 'fa-network-wired' },
  { id: ViewState.PORTFOLIO_RISK, label: 'Portfolio Risk & VaR', component: RiskClearingHub, inNav: true, icon: 'fa-shield-halved' },
  { id: ViewState.TRADE_ANALYTICS, label: 'Analytics & TCA', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-chart-pie' },
  { id: ViewState.MACRO_DATASTREAM, label: 'Macro Datastream & StarMine', component: QuantStrategyFoundryHub, inNav: true, icon: 'fa-globe' },
  { id: ViewState.DERIVATIVES_INTEL, label: 'Derivatives & Funding Intel', component: OptionsVolatilityHub, inNav: true, icon: 'fa-fire-flame-curved' },
  { id: ViewState.WHALE_RADAR, label: 'On-Chain Whale Flow', component: WhaleIntelligenceView, inNav: true, icon: 'fa-water' },
  { id: ViewState.P2P, label: 'P2P', component: P2PView, inNav: true },
  { id: ViewState.WALLET, label: 'Wallet', component: WalletView, inNav: false, icon: 'fa-wallet' },
  { id: ViewState.PROFILE, label: 'Profile & Security', component: ProfileView, inNav: false, icon: 'fa-user-shield' },
];

