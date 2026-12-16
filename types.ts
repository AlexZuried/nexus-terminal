
export interface TickerData {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  volume: string;
  quoteVolume: string;
  highPrice?: string;
  lowPrice?: string;
  openPrice?: string;
}

export interface Trade {
  id: number;
  price: number;
  amount: number;
  time: number;
  isBuyerMaker: boolean; // true = sell, false = buy (market taker)
}

export interface OrderBookItem {
  price: number;
  amount: number;
  total: number;
}

export interface CandleData {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export enum ViewState {
  WATCH = 'WATCH',
  SPOT = 'SPOT',
  FUTURES = 'FUTURES',
  OPTIONS = 'OPTIONS',
  ONE_TERMINAL = 'ONE_TERMINAL',
  MULTI_CHART = 'MULTI_CHART',
  ALGO_BOTS = 'ALGO_BOTS',
  LIQUIDITY_AGGREGATOR = 'LIQUIDITY_AGGREGATOR',
  PORTFOLIO_RISK = 'PORTFOLIO_RISK',
  TRADE_ANALYTICS = 'TRADE_ANALYTICS',
  DERIVATIVES_INTEL = 'DERIVATIVES_INTEL',
  WHALE_RADAR = 'WHALE_RADAR',
  STAT_ARB = 'STAT_ARB',
  SOR_ALGO = 'SOR_ALGO',
  VOL_SURFACE = 'VOL_SURFACE',
  PRIME_BROKER = 'PRIME_BROKER',
  MARKET_MAKING = 'MARKET_MAKING',
  BASIS_ARBITRAGE = 'BASIS_ARBITRAGE',
  CORRELATION_PCA = 'CORRELATION_PCA',
  DARK_POOL = 'DARK_POOL',
  MEV_ARBITRAGE = 'MEV_ARBITRAGE',
  STRUCTURED_PRODUCTS = 'STRUCTURED_PRODUCTS',
  CLMM_STUDIO = 'CLMM_STUDIO',
  FIXED_INCOME_IRS = 'FIXED_INCOME_IRS',
  CDS_XVA_STUDIO = 'CDS_XVA_STUDIO',
  RWA_REPO_STUDIO = 'RWA_REPO_STUDIO',
  CLEARING_HOUSE = 'CLEARING_HOUSE',
  ATOMIC_SETTLEMENT = 'ATOMIC_SETTLEMENT',
  MPC_CUSTODY = 'MPC_CUSTODY',
  REAL_TIME_COLLATERAL = 'REAL_TIME_COLLATERAL',
  FIX_ORC_ENGINE = 'FIX_ORC_ENGINE',
  FPGA_ACCELERATION = 'FPGA_ACCELERATION',
  BLOOMBERG_EMSX = 'BLOOMBERG_EMSX',
  BLOOMBERG_PORT = 'BLOOMBERG_PORT',
  BLOOMBERG_ALLQ = 'BLOOMBERG_ALLQ',
  BLOOMBERG_MARS = 'BLOOMBERG_MARS',
  BLOOMBERG_IB = 'BLOOMBERG_IB',
  PORTFOLIO_TRADING = 'PORTFOLIO_TRADING',
  AIEX_ENGINE = 'AIEX_ENGINE',
  MCP_STUDIO = 'MCP_STUDIO',
  RL_EXECUTION = 'RL_EXECUTION',
  GEN_BACKTEST = 'GEN_BACKTEST',
  PQC_CLEARING = 'PQC_CLEARING',
  QUANTUM_ANNEALING = 'QUANTUM_ANNEALING',
  NEUROMORPHIC_SNN = 'NEUROMORPHIC_SNN',
  SOVEREIGN_CBDC = 'SOVEREIGN_CBDC',
  ALADDIN_LIQUIDITY = 'ALADDIN_LIQUIDITY',
  MACRO_DATASTREAM = 'MACRO_DATASTREAM',
  CUSTOM_STUDIO = 'CUSTOM_STUDIO',
  P2P = 'P2P',
  WALLET = 'WALLET',
  PROFILE = 'PROFILE'
}

export interface IndicatorState {
  vol: boolean;
  ma: boolean;
  ema: boolean;
  bb: boolean;
  rsi: boolean;
  macd: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  picture?: string;
}

// --- PHASE 1: INSTITUTIONAL ARCHITECTURE TYPES ---

export type STPMode = 'CANCEL_TAKER' | 'CANCEL_MAKER' | 'CANCEL_BOTH';
export type TimeInForce = 'GTC' | 'IOC' | 'FOK' | 'PO'; // PO = Post-Only (Maker-or-Cancel)
export type OrderAlgoType = 'STANDARD' | 'ICEBERG' | 'TWAP';

export interface SmartOrderRequest {
  userId?: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  type: 'Limit' | 'Market';
  price: number;
  amount: number;
  timeInForce?: TimeInForce;
  algoType?: OrderAlgoType;
  icebergClipSize?: number;
  twapDurationMinutes?: number;
  stpMode?: STPMode;
}

export interface PreTradeRiskProfile {
  userId: string;
  priceBandPercent: number; // e.g. 5.0 (rejects if order deviates >5% from mid/mark)
  maxNotionalPerOrder: number; // e.g. 50000 USD
  maxSlippagePercent: number; // e.g. 1.0%
  stpMode: STPMode;
  fatFingerRejections: number;
  stpInterceptions: number;
  totalRiskChecksPassed: number;
}

export interface ExecutionTelemetry {
  orderId: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  price: number;
  amount: number;
  timeInForce: string;
  riskCheckLatencyUs: number;
  routingLatencyUs: number;
  matchingLatencyUs: number;
  totalEngineLatencyMs: number;
  status: 'FILLED' | 'RESTING' | 'CANCELLED' | 'REJECTED';
  fillPrice?: number;
  reason?: string;
  timestamp: string;
}

export interface DOMPriceLevel {
  price: number;
  bidAmount: number;
  askAmount: number;
  cumulativeBid: number;
  cumulativeAsk: number;
  userOrderCount: number;
  userOrderSide?: 'Buy' | 'Sell';
}

export interface EngineStats {
  status: string;
  latencyUs: number;
  throughputTps: number;
  totalOrdersProcessed: number;
  stpPreventedCount: number;
  fatFingerBlockedCount: number;
  activeAlgoSlices: number;
}

// --- PHASE 1 UI/UX ARCHITECTURE TYPES ---

export type WorkspacePreset = 'CLASSIC' | 'SCALPER' | 'ANALYST' | 'ORDER_FLOW';
export type InterfaceDensity = 'COMPACT' | 'STANDARD';

export interface MicrostructureStats {
  bidDepthNotional: number;
  askDepthNotional: number;
  bidPercentage: number;
  askPercentage: number;
  spreadUsd: number;
  spreadBps: number;
  tradeVelocityTps: number;
}

// --- PHASE 2 UI/UX ARCHITECTURE TYPES ---

export interface OnChartOrder {
  id: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  price: number;
  amount: number;
  total?: number;
  type?: string;
  status?: string;
  date?: string;
}

export interface RiskRewardBracketConfig {
  enabled: boolean;
  side: 'Long' | 'Short';
  entryPrice: number;
  takeProfitPrice: number;
  stopLossPrice: number;
  quantity: number;
  notionalUsd: number;
}

// --- PHASE 3 UI/UX ARCHITECTURE TYPES ---

export interface VolumeProfileBin {
  price: number;
  highPrice: number;
  lowPrice: number;
  buyVolume: number;
  sellVolume: number;
  totalVolume: number;
  isPoc: boolean;
  isValueArea: boolean;
}

export interface VolumeProfileData {
  bins: VolumeProfileBin[];
  pocPrice: number;
  pocVolume: number;
  vahPrice: number;
  valPrice: number;
  totalVolume: number;
  valueAreaVolume: number;
}

export interface FootprintPriceCluster {
  price: number;
  bidVol: number;
  askVol: number;
  totalVol: number;
  delta: number;
  isAskImbalance: boolean; // Ask > 300% Bid (Aggressive Buyers)
  isBidImbalance: boolean; // Bid > 300% Ask (Aggressive Sellers)
}

export interface FootprintBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  totalVolume: number;
  totalDelta: number;
  clusters: FootprintPriceCluster[];
  pocPrice: number;
  cvd: number;
}

export interface LiquidityWall {
  id: string;
  price: number;
  side: 'Bid' | 'Ask';
  amount: number;
  notionalUsd: number;
  distancePercent: number;
  intensity: number; // 0.0 - 1.0 based on depth concentration
}

export interface LiquidityDepthBand {
  rangeLabel: string; // e.g. "±0.5%", "±1.0%", "±2.0%", "±5.0%"
  bidNotional: number;
  askNotional: number;
  netDeltaNotional: number;
  bidPercentage: number;
}

// --- PHASE 4 UI/UX ARCHITECTURE TYPES ---

export type ColorTheme = 'BINANCE_DARK' | 'OLED_BLACK' | 'MIDNIGHT_NAVY' | 'BLOOMBERG_AMBER';

export interface ThemeConfig {
  id: ColorTheme;
  name: string;
  subtitle: string;
  badge: string;
  primaryBg: string;
  cardBg: string;
  accent: string;
  accentClass: string;
  border: string;
  text: string;
  previewGradient: string;
}

export interface SavedWorkspaceLayout {
  id: string;
  name: string;
  preset: WorkspacePreset;
  density: InterfaceDensity;
  theme: ColorTheme;
  symbol: string;
  indicators: {
    vol: boolean;
    ma: boolean;
    ema: boolean;
    bb: boolean;
    rsi: boolean;
    macd: boolean;
  };
  features: {
    volumeProfile: boolean;
    ordersOnChart: boolean;
    brackets: boolean;
    rightPanelMode: 'BOOK' | 'DOM_LADDER' | 'HEATMAP';
  };
  createdAt: number;
  updatedAt: number;
}

export type MarketSector = 'ALL' | 'FAVORITES' | 'LAYER_1' | 'DEFI' | 'AI' | 'LAYER_2' | 'MEME' | 'RWA';

export interface MacroMarketStats {
  totalMarketCapUsd: number;
  total24hVolumeUsd: number;
  btcDominance: number;
  ethGasGwei: number;
  fearGreedIndex: number;
  fearGreedLabel: string;
  liquidations24hUsd: number;
  shortLiqPercent: number;
  volatilityIndex: number;
}

export interface PopOutWindowConfig {
  id: string;
  title: string;
  component: 'CHART' | 'ORDER_BOOK' | 'DOM_LADDER' | 'HEATMAP';
  symbol: string;
  width: number;
  height: number;
}

// --- PHASE 5: INSTITUTIONAL DERIVATIVES & OPTIONS UPGRADE TYPES ---

export type MarginMode = 'CROSS' | 'ISOLATED';
export type PositionSide = 'LONG' | 'SHORT';

export interface FuturesContractInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  markPrice: number;
  indexPrice: number;
  lastPrice: number;
  priceChangePercent: number;
  fundingRate: number; // e.g. 0.0001 = 0.01%
  fundingCountdown: string; // e.g. "03:42:15"
  openInterest: number;
  openInterestUsd: number;
  volume24hUsd: number;
  high24h: number;
  low24h: number;
  basisBps: number;
  maxLeverage: number;
}

export interface FuturesPositionItem {
  id: string;
  symbol: string;
  side: PositionSide;
  leverage: number;
  marginMode: MarginMode;
  entryPrice: number;
  markPrice: number;
  liqPrice: number;
  size: number;
  notionalUsd?: number;
  margin: number;
  marginRatio?: number; // e.g. 15.2%
  maintenanceMargin?: number;
  unrealizedPnl?: number;
  pnl?: number;
  roePercent?: number;
  roe?: number;
  tpPrice?: number;
  slPrice?: number;
  takeProfit?: number;
  stopLoss?: number;
}

export interface OptionGreeks {
  delta: number; // Delta (Δ): Directional sensitivity (-1.0 to 1.0)
  gamma: number; // Gamma (Γ): Rate of change of delta per $1 move
  theta: number; // Theta (Θ): Daily time decay in USD
  vega: number;  // Vega (ν): Sensitivity per 1% move in IV
  rho: number;   // Rho (ρ): Interest rate sensitivity
  iv: number;    // Implied Volatility (e.g. 52.4%)
}

export interface OptionLegData {
  bid: number;
  ask: number;
  last: number;
  volume: number;
  openInterest: number;
  iv: number;
  greeks: OptionGreeks;
}

export interface OptionChainRow {
  strike: number;
  distancePercent: number;
  isAtm: boolean;
  call: OptionLegData;
  put: OptionLegData;
}

export type OptionStrategyType = 
  | 'CUSTOM'
  | 'LONG_CALL' 
  | 'LONG_PUT' 
  | 'BULL_CALL_SPREAD' 
  | 'BEAR_PUT_SPREAD' 
  | 'STRADDLE' 
  | 'STRANGLE'
  | 'COVERED_CALL';

export interface OptionStrategyPayoffPoint {
  price: number;
  pnl: number;
}

export interface OptionStrategyConfig {
  type: OptionStrategyType;
  name: string;
  description: string;
  sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'HIGH_VOLATILITY' | 'LOW_VOLATILITY';
  maxProfit: number | string; // "$1,250" or "Unlimited"
  maxLoss: number | string;
  breakevens: number[];
  riskReward: string;
  netDebitCredit: number; // Positive = Debit, Negative = Credit
  payoffPoints: OptionStrategyPayoffPoint[];
}

// --- PHASE 7: MULTI-CHART MATRIX & ALGORITHMIC STRATEGY ENGINE TYPES ---

export type MultiChartLayoutMode = '1x1' | '1x2' | '2x1' | '2x2' | '1x3' | '3x1' | '1+2';

export interface MultiChartTileConfig {
  id: string;
  symbol: string;
  interval: string;
  marketMode: 'SPOT' | 'FUTURES';
  indicators: IndicatorState;
  isMaximized?: boolean;
}

export type AlgoStrategyType = 'GRID' | 'DCA_MARTINGALE' | 'MACD_TREND' | 'BOLLINGER_REVERSION';

export type BotStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'STOPPED';

export interface GridBotConfig {
  lowerPrice: number;
  upperPrice: number;
  gridCount: number;
  gridMode: 'ARITHMETIC' | 'GEOMETRIC';
  investment: number;
  leverage: number;
  stopLossPrice?: number;
  takeProfitPrice?: number;
}

export interface DcaBotConfig {
  baseOrderSize: number;
  safetyOrderSize: number;
  maxSafetyOrders: number;
  priceDeviationStepPercent: number;
  safetyOrderStepMultiplier: number;
  takeProfitPercent: number;
  stopLossPercent?: number;
}

export interface IndicatorBotConfig {
  fastPeriod?: number;
  slowPeriod?: number;
  signalPeriod?: number;
  rsiThresholdBuy?: number;
  rsiThresholdSell?: number;
  bbPeriod?: number;
  bbStdDev?: number;
  stopLossPercent: number;
  takeProfitPercent: number;
}

export interface BacktestParams {
  strategyType: AlgoStrategyType;
  symbol: string;
  timeframe: string;
  dateRangeDays: number;
  initialCapital: number;
  gridConfig?: GridBotConfig;
  dcaConfig?: DcaBotConfig;
  indicatorConfig?: IndicatorBotConfig;
}

export interface BacktestTrade {
  id: string;
  timestamp: number;
  side: 'BUY' | 'SELL';
  price: number;
  amount: number;
  notional: number;
  fee: number;
  pnl?: number;
  pnlPercent?: number;
  cumulativePnl: number;
  reason: string;
}

export interface EquityCurvePoint {
  time: number;
  equity: number;
  benchmarkEquity: number;
  drawdownPercent: number;
}

export interface BacktestResult {
  params: BacktestParams;
  initialCapital: number;
  finalEquity: number;
  totalReturnPercent: number;
  benchmarkReturnPercent: number;
  alphaPercent: number;
  winRatePercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  profitFactor: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  sortinoRatio: number;
  annualizedVolatilityPercent: number;
  avgTradePnlPercent: number;
  equityCurve: EquityCurvePoint[];
  trades: BacktestTrade[];
}

export interface ActiveAlgoBot {
  id: string;
  name: string;
  strategyType: AlgoStrategyType;
  symbol: string;
  status: BotStatus;
  startedAt: number;
  initialCapital: number;
  allocatedCapital: number;
  currentCapital: number;
  realizedPnl: number;
  unrealizedPnl: number;
  gridProfit: number;
  totalFills: number;
  currentPrice: number;
  params: Record<string, any>;
  activeOrders: Array<{
    id: string;
    side: 'BUY' | 'SELL';
    price: number;
    amount: number;
    filled: number;
    status: 'OPEN' | 'PARTIAL' | 'FILLED';
  }>;
  logs: Array<{
    timestamp: number;
    message: string;
    type: 'INFO' | 'FILL' | 'WARNING' | 'ERROR';
  }>;
}

// --- PHASE 8: INSTITUTIONAL LIQUIDITY AGGREGATOR & RFQ BLOCK DESK TYPES ---

export type VenueId = 'BINANCE' | 'BYBIT' | 'COINBASE' | 'OKX' | 'KRAKEN' | 'HYPERLIQUID';

export interface VenueInfo {
  id: VenueId;
  name: string;
  shortCode: string;
  color: string;
  bgBadge: string;
  borderBadge: string;
  makerFeeBps: number;
  takerFeeBps: number;
  apiLatencyMs: number;
  status: 'CONNECTED' | 'DEGRADED' | 'DISCONNECTED';
}

export interface ConsolidatedDepthLevel {
  price: number;
  totalAmount: number;
  totalNotionalUsd: number;
  cumulativeNotionalUsd: number;
  venueAllocations: Array<{
    venue: VenueId;
    amount: number;
  }>;
}

export interface ConsolidatedOrderBook {
  symbol: string;
  timestamp: number;
  nbbo: {
    bestBid: number;
    bestBidVenue: VenueId;
    bestAsk: number;
    bestAskVenue: VenueId;
    spreadUsd: number;
    spreadBps: number;
    midPrice: number;
  };
  bids: ConsolidatedDepthLevel[];
  asks: ConsolidatedDepthLevel[];
  venueLiquidityShare: Record<VenueId, number>; // percentages summing to 100
}

export type RfqQuoteStatus = 'ACTIVE' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface RfqMarketMakerQuote {
  id: string;
  provider: 'Wintermute' | 'Cumberland DRW' | 'Galaxy Digital' | 'QCP Capital' | 'Flowdesk';
  symbol: string;
  side: 'BUY' | 'SELL';
  requestedAmount: number;
  quotedPrice: number;
  publicMidPrice: number;
  priceImprovementBps: number;
  totalSettlementUsd: number;
  expiresAt: number;
  durationSec: number;
  status: RfqQuoteStatus;
  settlementType: 'ATOMIC_ONCHAIN' | 'CROSS_MARGIN';
  liquidityTier: 'TIER_1_DEEP' | 'STANDARD_BLOCK';
}

export type SlicerStrategyType = 'TWAP' | 'VWAP' | 'POV' | 'ICEBERG';

export interface SlicerExecutionTask {
  id: string;
  strategy: SlicerStrategyType;
  symbol: string;
  side: 'BUY' | 'SELL';
  targetAmount: number;
  filledAmount: number;
  totalClips: number;
  completedClips: number;
  currentClipAmount: number;
  intervalSec: number;
  arrivalPrice: number;
  realizedVwapPrice: number;
  slippageBps: number;
  status: 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  startedAt: number;
  lastClipTime: number;
  estimatedCompletionTime: number;
  venuesUsed: Record<VenueId, number>;
  executionLog: Array<{
    timestamp: number;
    clipIndex: number;
    amount: number;
    price: number;
    venue: VenueId;
  }>;
}

export interface CrossVenueArbitrageRadarItem {
  id: string;
  symbol: string;
  buyVenue: VenueId;
  buyPrice: number;
  sellVenue: VenueId;
  sellPrice: number;
  grossSpreadBps: number;
  netSpreadBps: number;
  estimatedProfitUsd: number;
  maxLiquidityUsd: number;
  timestamp: number;
}

// --- PHASE 9: INSTITUTIONAL PORTFOLIO MARGIN & MULTI-ASSET RISK STUDIO TYPES ---

export interface PortfolioMarginAssetCollateral {
  asset: string;
  name: string;
  balance: number;
  priceUsd: number;
  haircutPercent: number; // e.g. 10% haircut = 90% collateral factor
  effectiveCollateralFactor: number; // 0.90
  effectiveCollateralUsd: number;
}

export interface PortfolioMarginPosition {
  id: string;
  market: 'SPOT' | 'FUTURES' | 'OPTIONS';
  symbol: string;
  side: 'LONG' | 'SHORT';
  size: number;
  entryPrice: number;
  markPrice: number;
  unrealizedPnl: number;
  notionalUsd: number;
  initialMarginReqUsd: number;
  maintMarginReqUsd: number;
  deltaUsd: number;
  gammaUsd: number;
  vegaUsd: number;
  thetaUsd: number;
}

export interface PortfolioRiskMetrics {
  totalBalanceUsd: number;
  totalEffectiveCollateralUsd: number;
  initialMarginUsedUsd: number;
  maintMarginUsedUsd: number;
  freeMarginUsd: number;
  marginUtilizationPercent: number;
  marginHealthStatus: 'SAFE' | 'WARNING' | 'CRITICAL';
  liquidationDistancePercent: number;
  portfolioDeltaUsd: number;
  portfolioGammaUsd: number;
  portfolioVegaUsd: number;
  portfolioThetaUsd: number;
  var95_1d_usd: number;
  var99_1d_usd: number;
  cvar95_1d_usd: number; // Expected Shortfall
  sharpeRatio: number;
  portfolioBetaBtc: number;
  diversificationRatio: number;
}

export type StressScenarioPreset = 'FTX_COLLAPSE' | 'FLASH_CRASH' | 'FED_HAWKISH_SHOCK' | 'PARABOLIC_MELT_UP' | 'CUSTOM';

export interface StressScenarioResult {
  preset: StressScenarioPreset;
  name: string;
  description: string;
  priceShockPercent: number;
  volShockPercent: number;
  projectedPnlUsd: number;
  projectedPnlPercent: number;
  postShockEquityUsd: number;
  postShockMarginUtilization: number;
  isLiquidated: boolean;
  marginDeficitUsd: number;
}

export interface MonteCarloTrajectoryPoint {
  day: number;
  p5: number;
  p50: number;
  p95: number;
}

export interface MonteCarloSimulationResult {
  horizonDays: number;
  numSimulations: number;
  currentEquityUsd: number;
  medianFinalEquityUsd: number;
  percentile5thEquityUsd: number;
  percentile95thEquityUsd: number;
  ruinProbabilityPercent: number;
  trajectories: MonteCarloTrajectoryPoint[];
}

export interface CorrelationMatrixItem {
  assetA: string;
  assetB: string;
  correlation: number; // -1.0 to +1.0
}

export interface AutoHedgingRecommendation {
  instrument: string;
  action: 'BUY' | 'SELL';
  size: number;
  estCostUsd: number;
  deltaReductionUsd: number;
  postHedgeDeltaUsd: number;
  description: string;
}

// --- PHASE 10: INSTITUTIONAL TRADE PERFORMANCE ANALYTICS, TCA & BEHAVIORAL JOURNAL TYPES ---

export type TradeSetupTag = 'BREAKOUT' | 'PULLBACK' | 'MOMENTUM' | 'MEAN_REVERSION' | 'HEDGE' | 'FOMO_CHASE';

export type BehavioralFlag = 'REVENGE_RISK' | 'FOMO_ENTRY' | 'OVERSIZED' | 'DISCIPLINED' | 'EARLY_EXIT';

export interface TradeExecutionJournalItem {
  id: string;
  timestamp: number;
  dateStr: string;
  timeStr: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  market: 'SPOT' | 'FUTURES' | 'OPTIONS';
  orderType: 'LIMIT' | 'MARKET' | 'TWAP' | 'ICEBERG' | 'STOP_LOSS';
  amount: number;
  arrivalPrice: number;
  executedPrice: number;
  benchmarkVwap: number;
  slippageBps: number;
  slippageCostUsd: number;
  feeUsd: number;
  realizedPnlUsd: number;
  durationSeconds: number;
  setupTag: TradeSetupTag;
  behavioralFlags: BehavioralFlag[];
  notes?: string;
}

export interface TcaMetricsSummary {
  totalTradesCount: number;
  winCount: number;
  lossCount: number;
  winRatePercent: number;
  totalRealizedPnlUsd: number;
  profitFactor: number;
  avgWinUsd: number;
  avgLossUsd: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  avgSlippageBps: number;
  totalFeesPaidUsd: number;
  totalSlippageCostUsd: number;
  implementationShortfallUsd: number;
  behavioralTiltScore: number; // 0 to 100%
  disciplineGrade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
}

export interface PnlCalendarDay {
  dateStr: string; // YYYY-MM-DD
  dayOfWeek: string;
  pnlUsd: number;
  tradesCount: number;
  winRatePercent: number;
}

export interface AttributionBreakdownItem {
  category: string;
  pnlUsd: number;
  volumeUsd: number;
  tradeCount: number;
  winRate: number;
}

// --- PHASE 11: GLOBAL DERIVATIVES INTELLIGENCE & CROSS-VENUE FUNDING HEATMAP ---

export interface VenueFundingRate {
  venue: 'Binance' | 'Bybit' | 'OKX' | 'Hyperliquid' | 'dYdX' | 'Deribit';
  symbol: string;
  rate8h: number; // e.g. 0.0001 = 0.01%
  rateAnnualized: number; // e.g. 0.1095 = 10.95%
  nextFundingCountdown: string; // e.g. "03h 14m"
  predictedRate8h: number;
  openInterestUsd: number;
  markPrice: number;
  indexPrice: number;
  basisBps: number;
}

export interface BasisArbOpportunity {
  id: string;
  symbol: string;
  spotVenue: string;
  perpVenue: string;
  spotPrice: number;
  perpPrice: number;
  basisSpreadBps: number;
  annualizedCarryYield: number; // percentage
  strategy: 'CASH_AND_CARRY' | 'REVERSE_CASH_AND_CARRY';
  estMonthlyIncomePer100k: number;
  riskRating: 'LOW' | 'MEDIUM' | 'ELEVATED';
  capitalRequiredUsd: number;
}

export interface LiquidationCluster {
  price: number;
  notionalUsd: number;
  side: 'LONG_LIQ' | 'SHORT_LIQ';
  intensityPct: number; // 0 to 100
  distancePct: number;
  dominantLeverage: '100x' | '50x' | '25x' | '20x' | '10x' | '5x';
}

export interface OIDivergenceItem {
  symbol: string;
  lastPrice: number;
  priceChange24hPct: number;
  openInterestUsd: number;
  oiChange24hPct: number;
  cvdDelta24h: number;
  regime: 'AGGRESSIVE_ACCUMULATION' | 'SHORT_SQUEEZE' | 'ABSORPTION_TRAP' | 'LONG_UNWINDING';
  signalConfidence: number; // 0 to 100
  institutionalBias: 'BULLISH' | 'BEARISH' | 'NEUTRAL_ABSORBED';
  description: string;
}

// ==========================================
// PHASE 12: ON-CHAIN WHALE FLOW & SMART MONEY
// ==========================================

export interface WhaleTransferEvent {
  id: string;
  timestamp: number;
  blockchain: 'BTC' | 'ETH' | 'SOL' | 'BNB' | 'AVAX' | 'SUI';
  symbol: string;
  amount: number;
  amountUsd: number;
  fromLabel: string;
  fromType: 'CEX_HOT' | 'CEX_COLD' | 'WHALE_WALLET' | 'MARKET_MAKER' | 'TREASURY';
  toLabel: string;
  toType: 'CEX_HOT' | 'CEX_COLD' | 'WHALE_WALLET' | 'MARKET_MAKER' | 'TREASURY';
  direction: 'INFLOW_TO_CEX' | 'OUTFLOW_FROM_CEX' | 'INTERNAL_SWEEP' | 'OTC_TRANSFER';
  txHash: string;
  alertLevel: 'INFO' | 'NOTABLE' | 'MEGA_WHALE';
}

export interface CexReserveFlow {
  asset: 'BTC' | 'ETH' | 'SOL';
  exchange: 'Binance' | 'Coinbase' | 'Kraken' | 'OKX' | 'Bybit';
  netInflow24hUsd: number; // Positive = Deposit to exchange (potential selling); Negative = Outflow to cold wallet (accumulation)
  netInflow24hCoins: number;
  totalReserveCoins: number;
  totalReserveUsd: number;
  trend7d: 'ACCUMULATION' | 'DEPLETION' | 'NEUTRAL';
}

export interface SmartMoneyPositioningIndex {
  score: number; // 0 to 100
  regime: 'AGGRESSIVE_SMART_MONEY_ACCUMULATION' | 'MODERATE_ACCUMULATION' | 'NEUTRAL_CHOP' | 'INSTITUTIONAL_DISTRIBUTION' | 'CAPITULATION_ABSORPTION';
  retailVsWhaleRatio: number;
  topWhalesHoldingPct: number;
  weeklyDivergenceBps: number;
  summary: string;
}

export interface WhaleClusterPriceBand {
  symbol: string;
  currentPrice: number;
  realizedWhalePrice: number;
  heavyAccumulationFloor: number;
  heavyDistributionCeiling: number;
  currentDistanceToFloorPct: number;
  distanceToCeilingPct: number;
  notionalAtFloorUsd: number;
  whaleConvictionRating: 'HIGH_SUPPORT' | 'NEUTRAL' | 'SUPPLY_OVERHANG';
}

// ==========================================
// PHASE 13: Statistical Arbitrage & Cointegration Pairs Trading Engine
// ==========================================

export interface SpreadDataPoint {
  time: number;
  spread: number;
  zScore: number;
  mean: number;
  upperBand: number; // +2.0 sigma
  lowerBand: number; // -2.0 sigma
  upperStop: number; // +3.5 sigma
  lowerStop: number; // -3.5 sigma
}

export type StatArbSignal = 'LONG_A_SHORT_B' | 'SHORT_A_LONG_B' | 'MEAN_EQUILIBRIUM' | 'STOP_DIVERGENCE';

export interface StatArbPair {
  id: string;
  sector: 'LAYER_1' | 'LAYER_2' | 'DEFI' | 'AI' | 'RWA' | 'MEME';
  pairA: string;
  pairB: string;
  assetA: string;
  assetB: string;
  priceA: number;
  priceB: number;
  priceRatio: number;
  hedgeRatioBeta: number;
  correlation30d: number;
  cointegrationPValue: number;
  isCointegrated: boolean;
  halfLifeHours: number;
  currentSpread: number;
  spreadMean: number;
  spreadStdDev: number;
  currentZScore: number;
  signal: StatArbSignal;
  historicalSpread: SpreadDataPoint[];
  annualizedAlphaYield: number;
  recommendation: string;
}

export interface ActivePairsBasket {
  id: string;
  pairId: string;
  pairLabel: string;
  entryTime: number;
  entryZScore: number;
  targetZScore: number;
  stopLossZScore: number;
  allocatedCapitalUsd: number;
  longLeg: {
    symbol: string;
    side: 'BUY';
    qty: number;
    entryPrice: number;
    currentPrice: number;
  };
  shortLeg: {
    symbol: string;
    side: 'SELL';
    qty: number;
    entryPrice: number;
    currentPrice: number;
  };
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  status: 'OPEN' | 'REVERTED_CLOSED' | 'STOPPED_OUT';
}

// ==========================================
// PHASE 14: Institutional Smart Order Router (SOR) & Algorithmic Execution Suite
// ==========================================

export type ExecutionAlgoType = 'TWAP' | 'VWAP' | 'POV' | 'IMPLEMENTATION_SHORTFALL' | 'SNIPER';
export type UrgencyLevel = 'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE' | 'HYPER';
export type RoutingVenue = 'BINANCE' | 'COINBASE' | 'BYBIT' | 'OKX' | 'HYPERLIQUID' | 'KRAKEN' | 'UNISWAP_V3';

export interface VenueToxicityProfile {
  venue: RoutingVenue;
  name: string;
  toxicityScore: number; // 0-100 (higher = worse adverse selection)
  adverseSelection100msBps: number;
  adverseSelection1sBps: number;
  fillRatePct: number;
  makerFeeBps: number;
  takerFeeBps: number;
  status: 'ACTIVE' | 'THROTTLED' | 'BLOCKED';
  marketSharePct: number;
  avgLatencyMs: number;
}

export interface ChildOrderSlice {
  id: string;
  parentId: string;
  sliceNumber: number;
  venue: RoutingVenue;
  side: 'BUY' | 'SELL';
  qty: number;
  limitPrice: number;
  executedPrice: number;
  executedQty: number;
  feeRebateUsd: number;
  slippageBps: number;
  timestamp: number;
  status: 'QUEUED' | 'IN_FLIGHT' | 'FILLED' | 'RESTING' | 'CANCELLED';
  orderType: 'MAKER_POST_ONLY' | 'TAKER_SWEEP' | 'IOC';
}

export interface ParentAlgoOrder {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  algoType: ExecutionAlgoType;
  totalQty: number;
  filledQty: number;
  remainingQty: number;
  arrivalPrice: number;
  averageExecutionPrice: number;
  benchmarkPrice: number;
  durationMinutes: number;
  elapsedSeconds: number;
  urgency: UrgencyLevel;
  participationRatePct?: number; // for POV (e.g. 15%)
  maxSlippageBps: number;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ABORTED';
  slices: ChildOrderSlice[];
  totalFeesUsd: number;
  slippageVsArrivalBps: number;
  startTime: number;
  estimatedEndTime: number;
  darkPoolAllocationPct: number;
}

export interface AlgoExecutionConfig {
  symbol: string;
  side: 'BUY' | 'SELL';
  algoType: ExecutionAlgoType;
  totalNotionalUsd: number;
  durationMinutes: number;
  urgency: UrgencyLevel;
  participationRatePct?: number;
  maxSlippageBps: number;
  enableDarkPools: boolean;
  antiGamingJitter: boolean;
}

// ==========================================
// PHASE 15: Institutional 3D Volatility Surface, Options Greeks & VRP Harvester
// ==========================================

export interface VolSurfacePoint {
  strike: number;
  dte: number;
  expiryLabel: string;
  moneyness: number; // Strike / Spot (e.g. 0.85 to 1.15)
  ivPct: number; // Implied Volatility in % (e.g. 58.4)
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  bidIv: number;
  askIv: number;
  callPrice: number;
  putPrice: number;
}

export interface VolTermStructurePoint {
  dte: number;
  expiry: string;
  atmIv: number;
  realizedVol: number;
  vrpSpread: number; // ATM IV - RV (positive = VRP premium)
  rr25: number; // 25-Delta Risk Reversal (skew bias)
  bf25: number; // 25-Delta Butterfly (fat tails / kurtosis)
  regime: 'CONTANGO' | 'BACKWARDATION';
}

export interface GammaScalpingSimulation {
  underlyingPrice: number;
  initialSpotPrice: number;
  netDelta: number;
  netGamma: number;
  netVega: number;
  netTheta: number;
  rebalanceThresholdDelta: number; // e.g. 0.05 BTC
  accumulatedScalpPnlUsd: number;
  thetaDecayCostUsd: number;
  netGammaHarvestUsd: number; // Scalp PnL - Theta Decay
  rebalanceEventsCount: number;
  status: 'RUNNING' | 'PAUSED';
  lastRebalanceTime: number;
}

export interface VrpTradeBasket {
  id: string;
  asset: string;
  strategy: 'SHORT_STRADDLE' | 'IRON_CONDOR' | 'VOL_CARRY';
  notionalUsd: number;
  entryIv: number;
  entryRv: number;
  vrpSpread: number;
  unrealizedPnlUsd: number;
  targetHarvestPnlUsd: number;
  status: 'ACTIVE' | 'CLOSED';
  timestamp: number;
}

// ==========================================
// PHASE 16: Institutional Prime Brokerage & Collateral Haircut Optimizer
// ==========================================

export interface VenueMarginAccount {
  venueId: string;
  name: string;
  totalEquityUsd: number;
  usedMarginUsd: number;
  availableMarginUsd: number;
  marginUtilizationPct: number;
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  creditLineAllocatedUsd: number;
  latencyMs: number;
}

export interface CollateralAsset {
  asset: string;
  balance: number;
  marketPriceUsd: number;
  grossValueUsd: number;
  haircutPct: number; // e.g. 10%
  borrowPowerUsd: number;
  tier: 'TIER_1_SOVEREIGN' | 'TIER_2_MAJOR' | 'TIER_3_LIQUID' | 'TIER_4_ALT';
}

export interface SubAccountDesk {
  id: string;
  name: string;
  strategy: string;
  allocatedCreditUsd: number;
  currentExposureUsd: number;
  marginHealthPct: number;
  varCap1dUsd: number;
  currentVar1dUsd: number;
  status: 'ACTIVE' | 'THROTTLED' | 'LOCKED';
}

export interface MarginTransferSweep {
  id: string;
  sourceVenue: string;
  targetVenue: string;
  amountUsd: number;
  timestamp: number;
  status: 'SETTLED' | 'IN_FLIGHT';
  txHash: string;
}

export interface BilateralSettlementNetting {
  id: string;
  counterparty: string;
  grossVolumeUsd: number;
  netSettlementUsd: number;
  compressionRatioPct: number; // e.g. 74.2% reduction
  settlementCycle: 'T+0_ATOMIC' | 'T+1_DAILY';
  status: 'VERIFIED_ON_CHAIN' | 'PENDING';
}

// ==========================================
// PHASE 17: High-Frequency Market Making & Avellaneda-Stoikov Microstructure Engine
// ==========================================

export interface AvellanedaStoikovParams {
  gammaRiskAversion: number; // gamma (e.g. 0.1)
  volatilitySigma: number; // sigma (e.g. 0.025)
  orderBookDensityKappa: number; // kappa (e.g. 1.8)
  timeHorizonT: number; // T-t (e.g. 1.0)
  maxInventoryLimit: number; // q_max (e.g. 10.0)
  orderSizePerLevel: number; // e.g. 0.4 BTC
  numQuoteLevels: number; // e.g. 3 levels
}

export interface QuoteLevel {
  level: number;
  bidPrice: number;
  askPrice: number;
  bidSize: number;
  askSize: number;
  halfSpreadBps: number;
  fillProbabilityPct: number;
}

export interface MarketMakingState {
  symbol: string;
  midPrice: number;
  inventoryQ: number; // current base inventory (e.g. +2.4 BTC or -1.8 BTC)
  inventoryNotionalUsd: number;
  reservationPrice: number; // R(s, q, t) = s - q * gamma * sigma^2 * (T - t)
  spreadBps: number;
  vpinToxicity: number; // 0.0 to 1.0
  toxicityRegime: 'BENIGN' | 'ELEVATED' | 'TOXIC_SPIKE';
  quoteLevels: QuoteLevel[];
  realizedSpreadPnlUsd: number;
  inventoryMarkToMarketPnlUsd: number;
  makerRebatesEarnedUsd: number;
  netMakerPnlUsd: number;
  totalFilledTradesCount: number;
  status: 'QUOTING' | 'THROTTLED' | 'HALTED';
}

export interface MarketMakingFillEvent {
  id: string;
  timestamp: number;
  side: 'BUY' | 'SELL';
  price: number;
  size: number;
  level: number;
  makerRebateUsd: number;
  spreadCapturedBps: number;
  postInventoryQ: number;
}

// ==========================================
// PHASE 18: Quantitative Cross-Venue Basis Arbitrage & Cash-and-Carry Engine
// ==========================================

export interface BasisOpportunity {
  id: string;
  asset: string;
  spotVenue: string;
  futuresVenue: string;
  futuresExpiry: string;
  dte: number;
  spotPrice: number;
  futuresPrice: number;
  basisUsd: number;
  basisPct: number;
  annualizedAprPct: number;
  netAprPct: number;
  regime: 'CONTANGO' | 'BACKWARDATION';
  estBorrowCostPct: number;
  depthCapacityUsd: number;
}

export interface FundingCarryOpportunity {
  id: string;
  asset: string;
  spotVenue: string;
  perpVenue: string;
  spotPrice: number;
  perpPrice: number;
  current8hFundingRatePct: number;
  predicted8hFundingRatePct: number;
  annualizedFundingAprPct: number;
  netCarryAprPct: number;
  countdownSeconds: number;
  historical7dAvgAprPct: number;
  oiUsd: number;
}

export interface TermStructureCurvePoint {
  expiry: string;
  dte: number;
  futuresPrice: number;
  spotPrice: number;
  basisApr: number;
  annualizedVol: number;
}

export interface BasisBasketPosition {
  id: string;
  name: string;
  strategyType: 'CALENDAR_BASIS' | 'PERP_FUNDING_CARRY';
  asset: string;
  entryTimestamp: number;
  notionalUsd: number;
  longLeg: {
    venue: string;
    instrument: string;
    entryPrice: number;
    currentPrice: number;
    size: number;
  };
  shortLeg: {
    venue: string;
    instrument: string;
    entryPrice: number;
    currentPrice: number;
    size: number;
  };
  netDelta: number;
  entryBasisApr: number;
  currentBasisApr: number;
  accumulatedYieldUsd: number;
  markToMarketPnlUsd: number;
  totalPnlUsd: number;
  status: 'ACTIVE' | 'CLOSED' | 'UNWINDING';
}

export interface BasisArbitrageState {
  activeBaskets: BasisBasketPosition[];
  opportunities: BasisOpportunity[];
  carryOpportunities: FundingCarryOpportunity[];
  termStructure: Record<string, TermStructureCurvePoint[]>;
  totalNotionalAllocatedUsd: number;
  totalAccumulatedFundingYieldUsd: number;
  blendedAnnualizedYieldPct: number;
  aggregateNetDelta: number;
}

// ==========================================
// PHASE 19: Cross-Asset Correlation Matrix & PCA Eigen-Portfolio Lab
// ==========================================

export interface CorrelationMatrixData {
  assets: string[];
  timeframe: '7D' | '30D' | '90D' | '180D';
  matrix: Record<string, Record<string, number>>;
  avgCrossCorrelation: number;
  regime: 'HIGH_SYSTEMIC_RISK' | 'DECOUPLED_ALT_ALPHA' | 'TRANSITIONAL';
}

export interface PcaEigenFactor {
  id: string; // e.g. 'PC1', 'PC2', 'PC3', 'PC4'
  name: string;
  eigenvalue: number;
  varianceExplainedPct: number;
  cumulativeVariancePct: number;
  assetWeights: Record<string, number>;
}

export interface AssetFactorAttribution {
  asset: string;
  totalReturn30d: number;
  marketBeta: number;
  systemicFactorReturn: number;
  idiosyncraticAlpha: number;
  rSquared: number;
}

export interface EigenBasketLeg {
  asset: string;
  weight: number;
  notionalUsd: number;
  side: 'LONG' | 'SHORT';
  currentPrice: number;
}

export interface EigenBasketPosition {
  id: string;
  name: string;
  factorTarget: 'PC1_NEUTRAL_ALPHA' | 'PC2_SECTOR_SPREAD' | 'CUSTOM_EIGEN';
  notionalUsd: number;
  legs: EigenBasketLeg[];
  unrealizedPnlUsd: number;
  factorNeutralityScore: number;
  status: 'ACTIVE' | 'CLOSED';
  timestamp: number;
}

export interface CorrelationPcaState {
  matrixData: CorrelationMatrixData;
  eigenFactors: PcaEigenFactor[];
  attributions: AssetFactorAttribution[];
  activeBaskets: EigenBasketPosition[];
  totalEigenNotionalUsd: number;
  totalUnrealizedPnlUsd: number;
}

// ==========================================
// PHASE 20: Institutional Dark Pool, Crossing Network & Bilateral RFQ Studio
// ==========================================

export interface AlmgrenChrissParameters {
  asset: string;
  initialShares: number;
  currentMidPrice: number;
  executionHorizonHours: number; // T
  intervalsCount: number; // N
  riskAversion: number; // lambda
  dailyVolatility: number; // sigma
  temporaryImpactEta: number; // eta
  permanentImpactGamma: number; // gamma
}

export interface TrajectoryPoint {
  step: number;
  timeHours: number;
  optimalHoldingsRemaining: number;
  optimalTradeSize: number;
  twapHoldingsRemaining: number;
  twapTradeSize: number;
  aggressiveHoldingsRemaining: number;
  temporaryImpactCostUsd: number;
  permanentImpactCostUsd: number;
  instantaneousPrice: number;
}

export interface AlmgrenChrissExecutionPlan {
  asset: string;
  initialShares: number;
  totalNotionalUsd: number;
  trajectory: TrajectoryPoint[];
  expectedTotalCostUsd: number;
  varianceOfCostUsd: number;
  valueAtRisk95Usd: number;
  twapExpectedCostUsd: number;
  estimatedSavingsUsd: number;
  estimatedSavingsBps: number;
  halfLifeHours: number;
  urgencyKappa: number;
}

export interface DarkCrossOrder {
  id: string;
  asset: string;
  side: 'BUY' | 'SELL';
  sizeTokens: number;
  notionalUsd: number;
  pegType: 'MIDPOINT_PEG' | 'VWAP_PEG' | 'DARK_LIMIT';
  limitPrice?: number;
  minQuantityTokens: number;
  institutionTag: string; // e.g. 'QUANT-ALPHA-9', 'SIG-VOL-DESK', 'WINTERMUTE-CROSS', 'YOU'
  status: 'RESTING' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED';
  filledSizeTokens: number;
  avgFillPrice: number;
  timestamp: number;
  isUserOrder: boolean;
}

export interface OtcRfqQuote {
  rfqId: string;
  dealerId: string;
  dealerName: string;
  dealerTier: 'TIER_1_DEALER' | 'PRIME_DESK' | 'HFT_LIQUIDITY';
  asset: string;
  side: 'BUY' | 'SELL';
  sizeNotionalUsd: number;
  bidPrice: number;
  askPrice: number;
  spreadBps: number;
  improvementVsLitBps: number;
  expiresInSeconds: number;
  validUntilTimestamp: number;
}

export interface DarkPoolTradeBlotterEvent {
  id: string;
  timestamp: number;
  asset: string;
  side: 'BUY' | 'SELL';
  sizeTokens: number;
  notionalUsd: number;
  executionPrice: number;
  litMidPrice: number;
  priceImprovementBps: number;
  slippageSavedUsd: number;
  matchMechanism: 'MIDPOINT_CROSS' | 'VWAP_CROSS' | 'BILATERAL_RFQ';
  counterpartyA: string;
  counterpartyB: string;
  settlementType: 'ATOMIC_NETTED' | 'PRIME_ESCROW';
}

export interface DarkPoolState {
  activeRestingOrders: DarkCrossOrder[];
  userOrders: DarkCrossOrder[];
  activeRfqQuotes: OtcRfqQuote[];
  tradeBlotter: DarkPoolTradeBlotterEvent[];
  totalVolumeClearedUsd: number;
  totalSlippageSavedUsd: number;
  averageImprovementBps: number;
  activeCrossingParticipants: number;
  almgrenPlan: AlmgrenChrissExecutionPlan | null;
}

// ==========================================
// PHASE 21: Cross-DEX Triangulation, Flash Loan & MEV Arbitrage Radar
// ==========================================

export interface TriangularArbitragePath {
  id: string;
  chain: 'ETHEREUM' | 'SOLANA' | 'ARBITRUM' | 'BASE';
  pairs: [string, string, string];
  venues: [string, string, string];
  rates: [number, number, number];
  logWeightSum: number;
  grossProfitBps: number;
  netProfitUsd: number;
  optimalInputUsd: number;
  recommendedFlashLoanVenue: string;
  estimatedGasUsd: number;
  status: 'DETECTED' | 'EXECUTING' | 'CAPTURED' | 'EXPIRED';
  timestamp: number;
}

export interface CexDexSpreadOpportunity {
  id: string;
  asset: string;
  chain: string;
  cexVenue: string;
  dexVenue: string;
  cexPrice: number;
  dexPrice: number;
  spreadBps: number;
  direction: 'BUY_CEX_SELL_DEX' | 'BUY_DEX_SELL_CEX';
  availableCapacityUsd: number;
  netProfitAfterGasUsd: number;
  liquidityPoolAddress: string;
  poolFeeTier: string;
  updatedAt: number;
}

export interface FlashLoanSimulationConfig {
  provider: 'AAVE_V3' | 'MAKER_DSS_FLASH' | 'UNISWAP_V3' | 'BALANCER_V2';
  borrowAsset: string;
  borrowAmountUsd: number;
  feeRatePct: number;
  gasGwei: number;
  priorityFeeGwei: number;
  builderBribePct: number;
  executionRoute: string[];
}

export interface FlashLoanExecutionResult {
  txHash: string;
  timestamp: number;
  strategyType: 'TRIANGULAR_ARBITRAGE' | 'CEX_DEX_SPREAD' | 'LIQUIDATION_BACKRUN';
  chain: string;
  borrowedAmountUsd: number;
  grossRevenueUsd: number;
  flashLoanFeeUsd: number;
  gasCostUsd: number;
  builderTipUsd: number;
  netProfitUsd: number;
  netRoiPct: number;
  status: 'CONFIRMED' | 'REVERTED' | 'FRONT_RUN';
  blockNumber: number;
  gasUsed: number;
}

export interface MempoolSandwichDetection {
  txHash: string;
  victimAddress: string;
  tokenIn: string;
  tokenOut: string;
  victimAmountInUsd: number;
  slippageTolerancePct: number;
  threatLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  detectedAttacker: string;
  frontrunGasPriceGwei: number;
  potentialLossUsd: number;
  mevShieldStatus: 'PROTECTED_BY_PRIVATE_RPC' | 'EXPOSED';
  timestamp: number;
}

export interface MevArbitrageState {
  triangularPaths: TriangularArbitragePath[];
  cexDexOpportunities: CexDexSpreadOpportunity[];
  mempoolThreats: MempoolSandwichDetection[];
  executionHistory: FlashLoanExecutionResult[];
  totalMevCapturedUsd: number;
  totalGasConsumedUsd: number;
  averageRoiBps: number;
  activeArbBotsOnline: number;
  activeFlashProvidersCount: number;
  activeSimulation: FlashLoanSimulationConfig;
}

// ==========================================
// PHASE 22: Structured Products, Exotic Barrier Derivatives & Option Wheel Lab
// ==========================================

export type StructuredProductType = 
  | 'SHARK_FIN' 
  | 'PRINCIPAL_PROTECTED_NOTE' 
  | 'TWIN_WIN' 
  | 'OPTION_WHEEL' 
  | 'SNOWBALL_AUTOCALL';

export interface PayoffPoint {
  spotPrice: number;
  payoffUsd: number;
  returnPct: number;
  annualizedAprPct: number;
  probabilityDensity: number;
}

export interface StructuredProductVault {
  id: string;
  name: string;
  type: StructuredProductType;
  underlyingAsset: string;
  tenorDays: number;
  expiryDate: string;
  spotEntryPrice: number;
  currentSpotPrice: number;
  lowerStrike: number;
  upperBarrier: number;
  guaranteedFloorApr: number;
  maxCappedApr: number;
  knockOutRebateApr: number;
  participationRatePct: number;
  principalGuaranteedPct: number;
  notionalInvestedUsd: number;
  currentMtmValueUsd: number;
  currentMtmPnlUsd: number;
  currentMtmReturnPct: number;
  projectedApr: number;
  status: 'ACTIVE' | 'KNOCKED_OUT' | 'EXPIRED' | 'UNWOUND';
  distanceToBarrierPct: number;
  daysRemaining: number;
}

export interface OptionWheelState {
  vaultId: string;
  name: string;
  currentPhase: 'CASH_SECURED_PUT' | 'COVERED_CALL';
  underlyingAsset: string;
  cashBalanceUsd: number;
  tokensHeld: number;
  strikePrice: number;
  expiryDte: number;
  premiumCollectedUsd: number;
  totalCyclesCompleted: number;
  winRatePct: number;
  cumulativePnlUsd: number;
  annualizedReturnPct: number;
}

export interface StructuredProductsState {
  activeVaults: StructuredProductVault[];
  optionWheels: OptionWheelState[];
  selectedVaultId: string;
  totalNotionalLockedUsd: number;
  totalYieldHarvestedUsd: number;
  blendedPortfolioApr: number;
}

// ==========================================
// PHASE 23: CONCENTRATED LIQUIDITY (CLMM) & HEDGING
// ==========================================

export interface ClmmPool {
  id: string;
  pair: string;
  token0: string;
  token1: string;
  feeTierBps: number; // e.g. 5 for 0.05%, 30 for 0.30%, 100 for 1.00%
  currentPrice: number;
  currentTick: number;
  tvlUsd: number;
  volume24hUsd: number;
  fee24hUsd: number;
  feeApyPct: number;
  impliedVolPct: number;
  tickSpacing: number;
}

export interface ClmmPosition {
  id: string;
  poolId: string;
  pair: string;
  lowerPrice: number;
  upperPrice: number;
  lowerTick: number;
  upperTick: number;
  capitalInvestedUsd: number;
  token0Amount: number;
  token1Amount: number;
  liquidityL: number;
  inRange: boolean;
  capitalMultiplier: number;
  uncollectedFeesUsd: number;
  totalCollectedFeesUsd: number;
  impermanentLossUsd: number;
  impermanentLossPct: number;
  netPnlUsd: number;
  netAprPct: number;
  isDeltaHedged: boolean;
  hedgeShortAmount: number; // Notional short in token0
  hedgePnlUsd: number;
  netDeltaExposure: number; // Remaining unhedged delta
  createdAt: number;
}

export interface ClmmTickBucket {
  tick: number;
  price: number;
  liquidityDepthUsd: number;
  isCurrent: boolean;
  inUserRange: boolean;
}

export interface ClmmPayoffPoint {
  price: number;
  priceRatio: number;
  lpValueUsd: number;
  hodlValueUsd: number;
  feeEarnedUsd: number;
  impermanentLossUsd: number;
  impermanentLossPct: number;
  netHedgedValueUsd: number;
  delta: number;
}

export interface ClmmSimulationConfig {
  pair: string;
  currentPrice: number;
  lowerPrice: number;
  upperPrice: number;
  feeTierBps: number;
  depositUsd: number;
  horizonDays: number;
  simulatedPriceTarget: number;
  volatilityPct: number;
  dailyPoolVolumeUsd: number;
  poolTvlUsd: number;
  enableDeltaHedge: boolean;
  fundingRateAprPct: number;
}

export interface ClmmState {
  pools: ClmmPool[];
  positions: ClmmPosition[];
  selectedPoolId: string;
  totalTvlLockedUsd: number;
  totalFeesHarvestedUsd: number;
  blendedNetApyPct: number;
  totalHedgePnlUsd: number;
  netDeltaExposureUsd: number;
}

// ============================================================
// PHASE 24: FIXED INCOME, STAKING YIELD CURVE & IRS STUDIO
// ============================================================

export interface YieldCurvePoint {
  tenor: string;
  days: number;
  spotRatePct: number;
  forwardRatePct: number;
  discountFactor: number;
}

export interface StakingAssetYield {
  asset: string; // e.g. 'ETH', 'SOL', 'USDE', 'SDAI'
  name: string;
  currentApyPct: number;
  floatingRatePct: number;
  fixedParRatePct: number;
  tvlLockedUsd: number;
  validatorQueueDays: number;
  curvePoints: YieldCurvePoint[];
}

export interface PtYtTokenPair {
  id: string;
  baseAsset: string; // 'stETH', 'sUSDe', 'JitoSOL'
  maturityDate: string;
  daysToMaturity: number;
  ptPrice: number; // e.g. 0.962 ETH
  ytPrice: number; // e.g. 0.038 ETH
  impliedFixedApyPct: number; // e.g. 4.15%
  currentUnderlyingApyPct: number; // e.g. 3.25%
  ptDiscountPct: number;
  durationYears: number;
  convexity: number;
  poolLiquidityUsd: number;
}

export interface InterestRateSwapContract {
  id: string;
  notionalUsd: number;
  asset: string;
  swapType: 'PAY_FIXED_RECEIVE_FLOATING' | 'RECEIVE_FIXED_PAY_FLOATING';
  fixedRatePct: number;
  currentFloatingRatePct: number;
  tenorDays: number;
  daysRemaining: number;
  accruedNetInterestUsd: number;
  markToMarketPnlUsd: number;
  dv01Usd: number; // Dollar Value of 1 Basis Point
  counterparty: string;
  status: 'ACTIVE' | 'SETTLED';
  createdAt: number;
}

export interface NelsonSiegelParams {
  beta0: number; // Long-term asymptotic yield
  beta1: number; // Short-term level factor
  beta2: number; // Medium-term hump / curvature factor
  tau: number;   // Scale parameter
}

export interface FixedIncomeIrsState {
  selectedAsset: string;
  assets: StakingAssetYield[];
  ptYtPairs: PtYtTokenPair[];
  activeSwaps: InterestRateSwapContract[];
  nelsonSiegelParams: Record<string, NelsonSiegelParams>;
  totalNotionalSwappedUsd: number;
  netFloatingRateDeltaUsd: number;
  totalAccruedYieldUsd: number;
  blendedFixedApyPct: number;
}

// ============================================================
// PHASE 25: CREDIT DEFAULT SWAPS (CDS) & XVA VALUATION STUDIO
// ============================================================

export interface CounterpartyCreditEntity {
  id: string;
  name: string;
  ticker: string;
  creditRating: 'AAA' | 'AA+' | 'A' | 'BBB' | 'BB+' | 'B' | 'CCC';
  oneYearDefaultProbPct: number;
  recoveryRatePct: number; // e.g. 40%
  cdsSpreadBps: number;    // e.g. 185 bps
  hazardRatePct: number;   // e.g. 3.08%
  totalExposureUsd: number;
  creditLimitUsd: number;
  collateralHeldUsd: number;
  isNettingActive: boolean;
}

export interface CreditDefaultSwapContract {
  id: string;
  counterpartyId: string;
  counterpartyName: string;
  notionalUsd: number;
  side: 'BUY_PROTECTION' | 'SELL_PROTECTION';
  standardCouponBps: 100 | 500;
  runningSpreadBps: number;
  upfrontFeeUsd: number;
  tenorYears: number;
  maturityDate: string;
  markToMarketUsd: number;
  status: 'ACTIVE' | 'TERMINATED';
  createdAt: number;
}

export interface XvaValuationSummary {
  portfolioNotionalUsd: number;
  cvaUsd: number; // Credit Valuation Adjustment
  dvaUsd: number; // Debit Valuation Adjustment
  fvaUsd: number; // Funding Valuation Adjustment
  mvaUsd: number; // Margin Valuation Adjustment
  kvaUsd: number; // Capital Valuation Adjustment
  netBilateralXvaUsd: number;
}

export interface ExposureProfilePoint {
  timeYears: number;
  monthLabel: string;
  expectedExposureUsd: number; // EE
  potentialFutureExposure95Usd: number; // PFE 95%
  potentialFutureExposure99Usd: number; // PFE 99%
  expectedPositiveExposureUsd: number; // EPE
  defaultProbabilityCumulativePct: number;
}

export interface CdsXvaState {
  counterparties: CounterpartyCreditEntity[];
  activeCdsContracts: CreditDefaultSwapContract[];
  xvaSummary: XvaValuationSummary;
  exposureProfile: ExposureProfilePoint[];
  selectedCounterpartyId: string;
  totalProtectionBoughtUsd: number;
  totalProtectionSoldUsd: number;
  netCreditRiskCoveragePct: number;
}

// ==========================================
// PHASE 26: RWA, TOKENIZED TREASURIES & INSTITUTIONAL REPO
// ==========================================

export interface RwaAsset {
  id: string;
  symbol: string;
  name: string;
  issuer: string;
  assetClass: 'US_TREASURY' | 'PRIVATE_CREDIT' | 'COMMODITY' | 'REAL_ESTATE';
  navPriceUsd: number;
  apyPct: number;
  durationYears: number;
  totalAumUsd: number;
  proofOfReserveStatus: 'VERIFIED_ON_CHAIN' | 'AUDIT_PENDING' | 'ATTESTED';
  custodian: string;
  underlyingCollateralUsd: number;
  minTicketUsd: number;
  settlementType: 'INSTANT_ATOMIC' | 'T_PLUS_1_FEDWIRE';
  dailyVolumeUsd: number;
  distributionFrequency: 'DAILY_COMPOUND' | 'MONTHLY_PAYOUT';
}

export interface RepoFacilityContract {
  id: string;
  counterparty: string;
  direction: 'BORROW_CASH_REPO' | 'LEND_CASH_REVERSE_REPO';
  collateralAsset: string;
  collateralQuantity: number;
  collateralNotionalUsd: number;
  cashPrincipalUsd: number;
  haircutPct: number;
  repoRatePct: number;
  sofrSpreadBps: number;
  tenorDays: number;
  daysRemaining: number;
  accruedInterestUsd: number;
  marginHealthPct: number;
  triPartyAgent: string;
  status: 'ACTIVE' | 'ROLLED' | 'SETTLED' | 'MARGIN_CALLED';
  startDate: string;
  maturityDate: string;
}

export interface SovereignYieldCurvePoint {
  tenor: string;
  days: number;
  sofrBenchmarkRatePct: number;
  tokenizedTreasuryYieldPct: number;
  spreadBps: number;
}

export interface RwaRepoState {
  rwaAssets: RwaAsset[];
  activeRepoFacilities: RepoFacilityContract[];
  yieldCurve: SovereignYieldCurvePoint[];
  selectedAssetId: string;
  selectedRepoId: string;
  totalRwaHoldingsUsd: number;
  totalRepoLentUsd: number;
  totalRepoBorrowedUsd: number;
  dailyYieldAccruedUsd: number;
  blendedRwaApyPct: number;
  overnightSofrRatePct: number;
}

// --- PHASE 27: CLEARING HOUSE, CCP NETTING & MULTILATERAL COMPRESSION TYPES ---

export type ClearingMemberTier = 'TIER_1_DEALER' | 'CRYPTO_PRIME' | 'HFT_MARKET_MAKER' | 'ASSET_MANAGER';

export interface ClearingMember {
  id: string;
  name: string;
  code: string;
  tier: ClearingMemberTier;
  grossNotionalUsd: number;
  netNotionalUsd: number;
  initialMarginPostedUsd: number;
  requiredMarginUsd: number;
  variationMarginMtmUsd: number;
  defaultFundContributionUsd: number;
  marginHealthPct: number; // e.g. 142.5%
  contractsCount: number;
  status: 'HEALTHY' | 'MARGIN_CALLED' | 'UNDER_STRESS' | 'DEFAULTED';
  rating: 'AAA' | 'AA' | 'A' | 'BBB';
}

export interface BilateralContract {
  id: string;
  partyA: string;
  partyB: string;
  instrument: string; // e.g. 'BTC-PERP', 'ETH-IRS-5Y', 'SOL-CDS-1Y'
  grossNotionalUsd: number;
  mtmValueUsd: number;
  direction: 'PAY_FIXED' | 'RECEIVE_FIXED' | 'LONG' | 'SHORT';
  isCompressible: boolean;
  novationStatus: 'NOVATED_TO_CCP' | 'BILATERAL_PENDING';
  maturity: string;
}

export interface CompressionCycle {
  id: string;
  cycleNumber: number;
  name: string;
  participatingMembers: number;
  preCompressionGrossNotionalUsd: number;
  postCompressionNetNotionalUsd: number;
  eliminatedNotionalUsd: number;
  reductionRatioPct: number; // e.g. 84.2%
  riskShiftToleranceBps: number; // e.g. 0.05 bps
  status: 'COMPLETED' | 'EXECUTING' | 'SCHEDULED';
  executedAt: string;
}

export interface DefaultWaterfallLayer {
  layer: number;
  name: string;
  totalCapacityUsd: number;
  absorbedLossUsd: number;
  remainingCapacityUsd: number;
  status: 'INTACT' | 'ABSORBING' | 'EXHAUSTED';
  description: string;
}

export interface ClearingStressScenario {
  id: string;
  title: string;
  description: string;
  marketPlungePct: number;
  defaultingMembersCount: number;
  defaulterCodes: string[];
  projectedTotalLossUsd: number;
  waterfallDepletionLayer: number;
  mutualizedLossUsd: number;
}

export interface ClearingHouseState {
  members: ClearingMember[];
  contracts: BilateralContract[];
  compressionCycles: CompressionCycle[];
  waterfallLayers: DefaultWaterfallLayer[];
  stressScenarios: ClearingStressScenario[];
  activeScenarioId: string;
  selectedMemberId: string;
  totalGrossNotionalUsd: number;
  totalNetNotionalUsd: number;
  totalInitialMarginUsd: number;
  totalDefaultFundUsd: number;
  ccpSkinInTheGameUsd: number;
  compressionEfficiencyPct: number;
  isSimulatingShock: boolean;
}

// --- PHASE 28: CROSS-CHAIN ATOMIC SETTLEMENT & INTENT SOLVERS TYPES ---

export interface SettlementChain {
  id: string;
  name: string;
  symbol: string;
  icon: string;
  finalityLatencySec: number;
  gasCostUsd: number;
  tps: number;
  verifierContract: string;
  status: 'ACTIVE' | 'CONGESTED' | 'MAINTENANCE';
}

export interface SettlementIntent {
  id: string;
  clientEntity: string;
  sourceChain: string;
  destinationChain: string;
  offerAsset: string;
  offerAmount: number;
  requestedAsset: string;
  requestedAmount: number;
  effectivePrice: number;
  notionalUsd: number;
  settlementType: 'DVP' | 'PVP'; // Delivery-versus-Payment or Payment-versus-Payment
  solverAssigned: string;
  fillerBondUsd: number;
  status: 'ESCROW_COMMITTED' | 'SOLVER_BIDDING' | 'ZK_FINALIZED' | 'SETTLED' | 'CHALLENGE_WINDOW';
  zkProofHash: string;
  initiatedAt: string;
  settlementDurationMs: number;
}

export interface IntentSolver {
  id: string;
  name: string;
  code: string;
  bondedStakeUsd: number;
  fillSuccessRatePct: number;
  avgSettlementSpeedSec: number;
  totalVolumeSettledUsd: number;
  activeInventoryUsd: number;
  status: 'ONLINE' | 'SETTLING' | 'REBALANCING';
}

export interface SettlementBatch {
  id: string;
  batchNumber: number;
  intentCount: number;
  totalNotionalUsd: number;
  netCashFlowEliminatedPct: number;
  zkBatchProof: string;
  stateRootHash: string;
  timestamp: string;
}

export interface AtomicSettlementState {
  supportedChains: SettlementChain[];
  activeIntents: SettlementIntent[];
  solvers: IntentSolver[];
  settlementBatches: SettlementBatch[];
  selectedIntentId: string;
  totalVolumeSettled24hUsd: number;
  avgFinalityTimeSec: number;
  totalSolverBondedStakeUsd: number;
  activeDvPNotionalUsd: number;
  netSettlementEfficiencyPct: number;
  isAutoSolving: boolean;
}

// ============================================================================
// PHASE 29: MPC THRESHOLD CUSTODY, POLICY CO-SIGNING & MERKLE POR ENGINE
// ============================================================================

export interface MpcKeyShareHolder {
  id: string;
  name: string;
  role: 'CLIENT_PRIMARY' | 'INSTITUTIONAL_GUARDIAN' | 'HARDWARE_ENCLAVE_HSM' | 'COMPLIANCE_ORACLE' | 'DISASTER_RECOVERY_TRUSTEE';
  enclaveType: 'AWS_NITRO_ENCLAVE' | 'INTEL_SGX' | 'LEDGER_DONJON_HSM' | 'YUBIHSM2';
  geographicJurisdiction: string;
  publicVerificationKey: string;
  status: 'ONLINE' | 'STANDBY' | 'QUORUM_READY';
  latencyMs: number;
  lastHeartbeat: string;
}

export interface CustodyPolicyRule {
  id: string;
  name: string;
  description: string;
  maxSingleTxUsd: number;
  dailyVelocityLimitUsd: number;
  whitelistedDestinationsOnly: boolean;
  timeLockDelayHours: number;
  geoFencingAllowedCountries: string[];
  requiresDualOfficerApproval: boolean;
  status: 'ACTIVE' | 'ENFORCING' | 'OVERRIDDEN';
}

export interface CustodialVault {
  id: string;
  name: string;
  asset: string;
  totalBalance: number;
  balanceUsd: number;
  coldStorageSharePct: number; // e.g. 94% cold, 6% warm
  warmStorageBalance: number;
  coldStorageBalance: number;
  thresholdScheme: '3_OF_5' | '4_OF_7' | '2_OF_3';
  quorumThreshold: number;
  totalSigners: number;
  policyRuleId: string;
  lastAuditTimestamp: string;
  merkleLeafHash: string;
  onChainAddress: string;
}

export interface MpcSigningSession {
  id: string;
  vaultId: string;
  asset: string;
  amount: number;
  destinationAddress: string;
  destinationLabel: string;
  notionalUsd: number;
  requestedBy: string;
  initiatedAt: string;
  timeLockRemainingSec: number;
  requiredApprovals: number;
  collectedApprovals: string[]; // List of signer IDs
  signaturesShares: {
    signerId: string;
    shareHash: string;
    timestamp: string;
  }[];
  policyCompliancePassed: boolean;
  status: 'PENDING_APPROVALS' | 'TIMELOCKED' | 'QUORUM_REACHED' | 'BROADCASTED' | 'REJECTED';
  broadcastTxHash?: string;
}

export interface MerklePorProofNode {
  liabilityAccountId: string;
  accountCategory: string;
  claimedBalanceUsd: number;
  merklePath: string[];
  leafHash: string;
  isVerified: boolean;
}

export interface ProofOfReservesAudit {
  auditId: string;
  auditorFirm: string;
  rootHash: string;
  blockHeightSnapshot: number;
  timestamp: string;
  totalReserveAssetsUsd: number;
  totalUserLiabilitiesUsd: number;
  collateralizationRatioPct: number; // e.g. 104.85%
  isSolvent: boolean;
  zkSnarkProofHash: string;
}

export interface MpcCustodyState {
  vaults: CustodialVault[];
  keyShareHolders: MpcKeyShareHolder[];
  activeSigningSessions: MpcSigningSession[];
  policyRules: CustodyPolicyRule[];
  porAudits: ProofOfReservesAudit[];
  merkleUserLeaves: MerklePorProofNode[];
  selectedVaultId: string;
  totalAumSecuredUsd: number;
  coldStorageWeightedPct: number;
  activeTimelockPendingUsd: number;
  porCoverageRatioPct: number;
}

// ============================================================================
// PHASE 30: REAL-TIME CROSS-MARGIN OPTIMIZER & COLLATERAL MOBILITY MESH
// ============================================================================

export type CollateralAssetType = 'CASH_USD' | 'TREASURY_BILL' | 'TOKENIZED_GOLD' | 'STAKED_ETH' | 'BITCOIN_CORE' | 'TOKENIZED_CREDIT';

export interface CollateralAssetTier {
  symbol: string;
  name: string;
  type: CollateralAssetType;
  marketPriceUsd: number;
  baseHaircutPct: number; // e.g. 1.0% for T-Bills, 15% for BTC
  concentrationLimitUsd: number;
  yieldApyPct: number;
  rehypothecationCapPct: number;
  totalPledgedUsd: number;
  availableUnencumberedUsd: number;
  liquidityTier: 'TIER_1_SUPER_LIQUID' | 'TIER_2_HIGH_QUALITY' | 'TIER_3_CREDIT_RISK';
}

export interface VenueMarginObligation {
  venueId: string;
  venueName: string;
  venueType: 'INTERNAL_CCP' | 'BINANCE_PORTFOLIO' | 'DERIBIT_OPTIONS' | 'CME_CRYPTO_FUTURES' | 'OTC_BILATERAL_ISDA';
  initialMarginRequiredUsd: number;
  variationMarginPnlUsd: number; // Positive = credit, negative = owed
  maintenanceMarginUsd: number;
  collateralPledgedUsd: number;
  marginHealthRatioPct: number; // Pledged / Required * 100
  status: 'SAFE' | 'WARNING' | 'MARGIN_CALLED';
  liquidationBufferUsd: number;
  rebalanceTransferPending: boolean;
}

export interface CollateralAllocationRoute {
  id: string;
  sourceAsset: string;
  targetVenue: string;
  amountAllocated: number;
  notionalUsd: number;
  haircutAppliedPct: number;
  effectiveCollateralValueUsd: number;
  yieldDragReductionBps: number;
  status: 'OPTIMAL' | 'REALLOCATING' | 'REHYPOTHECATED';
}

export interface MarginOptimizationScenario {
  id: string;
  name: string;
  description: string;
  marketShockBtcPct: number;
  marketShockEthPct: number;
  volatilitySpikePct: number;
  postShockImRequirementUsd: number;
  postShockBufferUsd: number;
  optimizedRebalanceTransfers: number;
}

export interface RealTimeCollateralState {
  assetTiers: CollateralAssetTier[];
  venueObligations: VenueMarginObligation[];
  activeRoutes: CollateralAllocationRoute[];
  optimizationScenarios: MarginOptimizationScenario[];
  totalCollateralPledgedUsd: number;
  totalInitialMarginRequiredUsd: number;
  netExcessLiquidityUsd: number;
  systemicMarginHealthPct: number;
  blendedHaircutWeightedPct: number;
  annualizedYieldEarnedOnMarginUsd: number;
  activeCapitalEfficiencyGainPct: number;
  isAutoRebalancingEnabled: boolean;
  selectedVenueId: string;
}

// ============================================================================
// PHASE 31: FIX 4.4 / 5.0SP2 PROTOCOL GATEWAY, DROP-COPY & ITCH/OUCH ENGINE
// ============================================================================

export type FixSessionStatus = 'CONNECTED' | 'LOGGED_IN' | 'LOGGED_OUT' | 'RECONNECTING' | 'HEARTBEAT_TIMEOUT';
export type FixSessionType = 'ORDER_ROUTING_NEW_ORDER' | 'DROP_COPY_CLEARING' | 'MARKET_DATA_ITCH' | 'QUOTE_STREAMING_OUCH';

export interface FixSession {
  sessionId: string;
  sessionName: string;
  senderCompId: string;
  targetCompId: string;
  fixVersion: 'FIX.4.2' | 'FIX.4.4' | 'FIX.5.0SP2' | 'ITCH_OUCH_BINARY';
  sessionType: FixSessionType;
  port: number;
  status: FixSessionStatus;
  inMsgSeqNum: number;
  outMsgSeqNum: number;
  heartBtIntSec: number;
  latencyMicrosec: number; // Low-latency institutional metrics
  lastHeartbeat: string;
  encryption: 'TLS_1_3_MUTUAL_AUTH' | 'STUNNEL_AES256';
  messagesProcessed24h: number;
}

export interface RawFixMessage {
  id: string;
  timestamp: string;
  direction: 'INBOUND' | 'OUTBOUND';
  msgType: string; // e.g. 'D' (NewOrderSingle), '8' (ExecutionReport), '0' (Heartbeat)
  msgTypeName: string;
  seqNum: number;
  rawFixString: string; // "8=FIX.4.4|9=142|35=D|49=CITADEL_HFT|56=OMNI_EXCH|34=10492|52=...|55=BTC-USDT|54=1|38=5.0|40=2|44=68500|10=182|"
  tagsParsed: { [key: string]: string };
}

export interface DropCopyClearingEvent {
  execId: string;
  clOrdId: string;
  senderCompId: string;
  clearingFirm: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  orderQty: number;
  price: number;
  notionalUsd: number;
  execType: 'NEW' | 'PARTIAL_FILL' | 'FILL' | 'CANCELLED' | 'REJECTED';
  liquidityRole: 'MAKER' | 'TAKER';
  matchedCounterparty: string;
  timestamp: string;
}

export interface BinaryItchFeedPacket {
  packetSequence: number;
  timestampNanosec: string;
  messageType: 'A' | 'E' | 'C' | 'X' | 'D' | 'P'; // ITCH: Add Order, Executed, Cancel, Delete, Trade
  symbol: string;
  orderReferenceNumber: string;
  shares: number;
  priceScaled: number;
  side: 'B' | 'S';
}

export interface FixOrcEngineState {
  sessions: FixSession[];
  liveMessages: RawFixMessage[];
  dropCopyEvents: DropCopyClearingEvent[];
  itchPackets: BinaryItchFeedPacket[];
  selectedSessionId: string;
  totalThroughputMsgsSec: number;
  averageLatencyMicrosec: number;
  dropCopyComplianceStatus: 'NOMINAL_MONITORED' | 'GAP_DETECTED' | 'RESYNCING';
  isRawTagDisplayMode: boolean;
  activeOrderFilterSymbol: string;
}

// ==========================================
// Phase 32: FPGA Hardware Acceleration & Colocation Mesh Types
// ==========================================

export type KernelBypassDriver = 'KERNEL_SOCKETS' | 'DPDK_USERSPACE' | 'SOLARFLARE_EF_VI' | 'FPGA_HARDWARE_DIRECT';

export interface FpgaPipelineStage {
  id: string;
  name: string;
  description: string;
  latencyNs: number;
  hardwareClockCycles: number;
  status: 'ACTIVE_ARMED' | 'BYPASS' | 'CALIBRATING';
  throughputMpps: number;
  fifoBufferPct: number;
}

export interface FpgaDeviceTelemetry {
  deviceId: string;
  model: string;
  chipset: string;
  pcieGen: string;
  clockFreqMhz: number;
  dieTemperatureC: number;
  powerDrawWatts: number;
  logicCellUtilizationPct: number;
  bramUtilizationPct: number;
  dspSlicesUsed: number;
  totalDspSlices: number;
  rxPacketsProcessed: number;
  txOrdersDispatched: number;
  droppedPackets: number;
  status: 'ONLINE_OPTIMAL' | 'THROTTLED' | 'DIAGNOSTIC';
}

export interface ColocationVenue {
  id: string;
  venueName: string;
  facility: string;
  location: string;
  latitude: number;
  longitude: number;
  crossConnectType: 'FIBER_SINGLE_MODE' | 'MICROWAVE_DIRECT' | 'MM_COAX';
  microwaveRttMs: number;
  fiberRttMs: number;
  packetJitterNs: number;
  activeRoute: 'MICROWAVE_PRIMARY' | 'FIBER_FAILOVER';
  linkHealthPct: number;
  exchangesDirectFed: string[];
}

export interface PtpClockSyncState {
  grandmasterId: string;
  sourceType: 'GPS_RUBIDIUM_GPSDO' | 'CESIUM_ATOMIC' | 'IEEE_1588_BOUNDARY';
  offsetFromUtcNs: number;
  phaseJitterNs: number;
  frequencyDriftPpb: number;
  syncState: 'LOCKED_SUB_NANOSECOND' | 'HOLDOVER' | 'ACQUIRING';
  lastSyncTimestampNs: number;
  allanDeviation: number;
  correctionServos: string[];
}

export interface TickToTradeRecord {
  id: string;
  symbol: string;
  timestamp: string;
  ingressTimeNs: number;
  bookParseNs: number;
  riskGateNs: number;
  strategyLogicNs: number;
  egressEncodeNs: number;
  totalTickToTradeNs: number;
  action: 'IOC_LIMIT_BUY' | 'IOC_LIMIT_SELL' | 'BOOK_CANCEL' | 'RISK_REJECT' | 'PASSIVE_POST';
  price: number;
  qty: number;
  matchedVenue: string;
  verdict: 'EXECUTED_MAKER' | 'EXECUTED_TAKER' | 'COLLAR_REJECT' | 'NO_OP';
}

export interface FpgaFirmwareProfile {
  id: string;
  name: string;
  codeName: string;
  description: string;
  targetLatencyNs: number;
  maxSymbols: number;
  riskCheckStrictness: 'STRICT_COLOCATED' | 'HIGH_THROUGHPUT' | 'ARBITRAGE_FAST';
  hardwareEngineBitstream: string;
  active: boolean;
}

export interface FpgaAccelerationState {
  activeDriver: KernelBypassDriver;
  device: FpgaDeviceTelemetry;
  pipelineStages: FpgaPipelineStage[];
  colocationVenues: ColocationVenue[];
  clockSync: PtpClockSyncState;
  firmwareProfiles: FpgaFirmwareProfile[];
  activeProfileId: string;
  recentTicks: TickToTradeRecord[];
  isStreaming: boolean;
  benchmarkBurstActive: boolean;
  simulatedBurstRateKpps: number;
  latencyPercentiles: {
    p50Ns: number;
    p90Ns: number;
    p99Ns: number;
    p99_99Ns: number;
    minNs: number;
    maxNs: number;
  };
  totalDispatchedVolumeUsd: number;
}

// ==========================================
// Phase 33: Bloomberg EMSX (Execution Management System) Types
// ==========================================

export type EmsxAlgoStrategy =
  | 'VWAP'
  | 'TWAP'
  | 'IMPLEMENTATION_SHORTFALL'
  | 'DARK_SEEK'
  | 'ICEBERG'
  | 'PERCENT_OF_VOLUME';

export type EmsxOrderSide = 'BUY' | 'SELL';

export type EmsxOrderStatus = 'STAGED' | 'ACTIVE_SLICING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export type EmsxSliceStatus = 'PENDING' | 'WORKING' | 'FILLED' | 'CANCELLED' | 'REJECTED';

export type EmsxBenchmarkType = 'ARRIVAL_PRICE' | 'INTERVAL_VWAP' | 'MARKET_CLOSE';

export interface EmsxBrokerRoute {
  id: string;
  code: string;
  name: string;
  desk: string;
  directFixSession: string;
  avgLatencyMs: number;
  feeBps: number;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  supportedAlgos: EmsxAlgoStrategy[];
}

export interface EmsxChildSlice {
  id: string;
  parentOrderId: string;
  sliceIndex: number;
  totalSlices: number;
  qty: number;
  filledQty: number;
  limitPrice: number;
  avgFillPrice: number;
  brokerId: string;
  routeStatus: EmsxSliceStatus;
  fillProgressPct: number;
  slippageBps: number;
  dispatchedAt: string;
  completedAt?: string;
}

export interface EmsxTrajectoryPoint {
  timeOffsetMin: number;
  scheduledTargetPct: number;
  actualFilledPct: number;
  benchmarkPrice: number;
  actualAvgPrice: number;
}

export interface EmsxParentOrder {
  id: string;
  seqNum: number;
  symbol: string;
  side: EmsxOrderSide;
  totalQty: number;
  filledQty: number;
  remainingQty: number;
  limitPrice: number;
  arrivalPrice: number;
  benchmarkType: EmsxBenchmarkType;
  urgency: 'PASSIVE' | 'NEUTRAL' | 'AGGRESSIVE';
  strategy: EmsxAlgoStrategy;
  brokerId: string;
  status: EmsxOrderStatus;
  childSlices: EmsxChildSlice[];
  avgExecutedPrice: number;
  totalSlippageBps: number;
  participationRatePct: number;
  startedAt: string;
  durationMinutes: number;
  notes: string;
  trajectory: EmsxTrajectoryPoint[];
}

export interface BloombergEmsxState {
  parentOrders: EmsxParentOrder[];
  brokers: EmsxBrokerRoute[];
  selectedParentOrderId: string;
  activeBlotterFilter: {
    symbol?: string;
    side?: 'ALL' | 'BUY' | 'SELL';
    status?: 'ALL' | 'ACTIVE' | 'COMPLETED' | 'STAGED';
    broker?: string;
  };
  totalExecutedNotionalUsd: number;
  avgDeskSlippageBps: number;
  activeWorkingSlicesCount: number;
  isAutoSlicing: boolean;
}

// Phase 34: Bloomberg PORT (Portfolio & Risk Analytics) & Multi-Factor Factor Attribution Studio
export type PortAssetClass = 'EQUITY' | 'FIXED_INCOME' | 'CRYPTO' | 'COMMODITY' | 'CASH';

export interface PortHolding {
  id: string;
  symbol: string;
  name: string;
  assetClass: PortAssetClass;
  sector: string;
  quantity: number;
  currentPrice: number;
  marketValueUsd: number;
  portfolioWeight: number; // 0.0 - 1.0
  benchmarkWeight: number; // 0.0 - 1.0
  activeWeight: number;    // portfolioWeight - benchmarkWeight
  costBasis: number;
  unrealizedPnlUsd: number;
  unrealizedReturnPct: number;
  dailyReturnPct: number;
  beta: number;
  duration?: number;
  volatilityAnnualizedPct: number;
}

export interface BrinsonAttributionSector {
  sector: string;
  portfolioWeight: number;
  benchmarkWeight: number;
  portfolioReturnPct: number;
  benchmarkReturnPct: number;
  allocationEffectPct: number;
  selectionEffectPct: number;
  interactionEffectPct: number;
  totalActiveContributionPct: number;
}

export interface FactorExposureItem {
  factor: string;
  category: 'STYLE' | 'MACRO' | 'INDUSTRY';
  exposureZScore: number;
  benchmarkExposureZScore: number;
  activeExposure: number;
  factorReturnPct: number;
  factorContributionBps: number;
  riskContributionPct: number;
}

export interface PortRiskMetrics {
  totalPortfolioValueUsd: number;
  portfolioReturnYtdPct: number;
  benchmarkReturnYtdPct: number;
  activeReturnYtdPct: number;
  trackingErrorAnnualizedPct: number;
  informationRatio: number;
  sharpeRatio: number;
  sortinoRatio: number;
  betaToBenchmark: number;
  alphaAnnualizedPct: number;
  rSquared: number;
  
  // VaR metrics
  oneDayParametricVaR95Usd: number;
  oneDayParametricVaR99Usd: number;
  oneDayHistoricalVaR95Usd: number;
  oneDayHistoricalVaR99Usd: number;
  oneDayMonteCarloVaR95Usd: number;
  oneDayMonteCarloVaR99Usd: number;
  expectedShortfall99Usd: number;
  
  // Risk decomposition
  totalRiskAnnualizedPct: number;
  benchmarkRiskAnnualizedPct: number;
  factorRiskPct: number;
  specificRiskPct: number;
}

export interface PortStressScenarioResult {
  id: string;
  name: string;
  period: string;
  description: string;
  benchmarkShockPct: number;
  portfolioImpactPct: number;
  portfolioImpactUsd: number;
  worstHitHolding: string;
  cushioningHolding: string;
  factorContributors: string[];
}

export interface RebalanceRecommendation {
  symbol: string;
  name: string;
  currentWeightPct: number;
  targetWeightPct: number;
  deltaWeightPct: number;
  deltaNotionalUsd: number;
  recommendedAction: 'BUY' | 'SELL' | 'HOLD';
  targetModel: 'MIN_VARIANCE' | 'RISK_PARITY' | 'MAX_SHARPE' | 'BENCHMARK_TRACKING';
  estimatedImpactBps: number;
}

export type PortBenchmarkId = 'SPX' | 'LEGATR' | 'BGCI' | 'BALANCED_60_40' | 'CASH_HURDLE';

export interface BloombergPortState {
  activeBenchmark: PortBenchmarkId;
  riskHorizonDays: number;
  confidenceLevel: 95 | 99;
  holdings: PortHolding[];
  sectorAttributions: BrinsonAttributionSector[];
  factorExposures: FactorExposureItem[];
  riskMetrics: PortRiskMetrics;
  stressScenarios: PortStressScenarioResult[];
  rebalanceRecommendations: RebalanceRecommendation[];
  selectedHoldingId: string | null;
  activeTab: 'OVERVIEW' | 'ATTRIBUTION' | 'FACTORS' | 'VAR_RISK' | 'STRESS_TEST' | 'OPTIMIZER';
  isAutoSimulating: boolean;
  activeModelType: 'MIN_VARIANCE' | 'RISK_PARITY' | 'MAX_SHARPE' | 'BENCHMARK_TRACKING';
}

// Phase 35: Bloomberg ALLQ (All Quotes Multi-Dealer Pricing Hub, Dealer Axes & IOI Matrix, BVAL Pricing & RFQ Studio)
export type AllqSector = 'GOVT' | 'CORP' | 'CURNCY' | 'CRYPTO' | 'CMDTY';

export interface AllqSecurity {
  id: string;
  ticker: string;
  name: string;
  sector: AllqSector;
  coupon?: number;
  maturity?: string;
  benchmarkSecurity: string;
  bvalPrice: number;
  bvalPqi: number; // 1 to 10 Price Quality Indicator
  bvalYield?: number;
  cbbtPrice: number;
  cbbtSpreadBps: number;
  currency: string;
  liquidityTier: 'HIGH' | 'MEDIUM' | 'SPECIALIST';
  lastTradePrice?: number;
  lastTradeTime: string;
  netChangePct: number;
}

export type AllqDealerCode = 
  | 'GSCO' 
  | 'MSCO' 
  | 'JPMS' 
  | 'CITA' 
  | 'JNST' 
  | 'BARA' 
  | 'DB' 
  | 'BNPP' 
  | 'UBS' 
  | 'WINT';

export interface AllqDealerQuote {
  id: string;
  securityId: string;
  dealerCode: AllqDealerCode;
  dealerName: string;
  bidPrice: number;
  askPrice: number;
  bidYield?: number;
  askYield?: number;
  bidSizeMm: number;
  askSizeMm: number;
  spreadBps: number;
  isFirm: boolean;
  hasAxe: boolean;
  quoteTime: string;
  tier: 'TIER_1_PRIMARY' | 'TIER_2_REGIONAL' | 'ELECTRONIC_MM';
  status: 'ACTIVE' | 'UPDATING' | 'EXPIRED';
}

export interface AllqDealerAxe {
  id: string;
  dealerCode: AllqDealerCode;
  dealerName: string;
  securityId: string;
  ticker: string;
  direction: 'BUY_AXE' | 'SELL_AXE';
  axeSizeMm: number;
  targetPrice: number;
  concessionBps: number;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  ioiType: 'NATURAL' | 'PRINCIPAL' | 'AGENCY';
  validUntil: string;
  notes: string;
}

export interface AllqBvalEvaluation {
  securityId: string;
  ticker: string;
  evaluatedMidPrice: number;
  evaluatedYield?: number;
  priceQualityIndicator: number; // 1-10
  confidenceIntervalBps: number;
  observableTradesCount: number;
  comparablesCount: number;
  curveFitMethod: 'NELSON_SIEGEL' | 'LIQUIDITY_WEIGHTED_CUBIC' | 'ML_NEAREST_NEIGHBOR';
  regulatoryAuditId: string;
  evaluatedTimestamp: string;
}

export interface AllqRfqDealerResponse {
  id: string;
  dealerCode: AllqDealerCode;
  dealerName: string;
  bidPrice?: number;
  askPrice?: number;
  bidYield?: number;
  askYield?: number;
  spreadBps: number;
  responseTimeMs: number;
  status: 'STREAMING' | 'PASSED' | 'BEST_QUOTE' | 'EXECUTED';
}

export interface AllqRfqRequest {
  id: string;
  rfqNumber: string;
  securityId: string;
  ticker: string;
  side: 'BUY' | 'SELL' | 'TWO_WAY';
  quantityMm: number;
  notionalUsd: number;
  selectedDealers: AllqDealerCode[];
  status: 'PENDING' | 'STREAMING' | 'EXECUTED' | 'EXPIRED' | 'REJECTED';
  timeRemainingSeconds: number;
  createdAt: string;
  responses: AllqRfqDealerResponse[];
  executedQuote?: AllqRfqDealerResponse;
  executionPrice?: number;
  executionTimestamp?: string;
}

export interface AllqRunSheetItem {
  id: string;
  dealerCode: AllqDealerCode;
  dealerName: string;
  rawText: string;
  parsedTicker: string;
  parsedBid: number;
  parsedAsk: number;
  parsedSizeMm: number;
  confidenceScorePct: number;
  parsedTimestamp: string;
}

export interface BloombergAllqState {
  securities: AllqSecurity[];
  quotes: AllqDealerQuote[];
  axes: AllqDealerAxe[];
  bvalEvaluations: Record<string, AllqBvalEvaluation>;
  activeRfqs: AllqRfqRequest[];
  completedTickets: AllqRfqRequest[];
  runSheetItems: AllqRunSheetItem[];
  selectedSecurityId: string;
  activeTab: 'ALL_QUOTES' | 'AXES_IOI' | 'BVAL_EVAL' | 'RFQ_BLOTTER' | 'RUN_PARSER';
  isAutoStreaming: boolean;
  filterSector: 'ALL' | AllqSector;
  filterDealer: 'ALL' | AllqDealerCode;
}

// Phase 37: Bloomberg MARS (Multi-Asset Risk System, ISDA SIMM 2.6 Engine, Cross-Asset Greeks Surface, XVA Engine & What-If Stress Studio)
export type MarsAssetClass = 'RATES' | 'CREDIT' | 'EQUITY' | 'COMMODITY' | 'FX' | 'CRYPTO';
export type MarsInstrumentType = 'IRS_SWAP' | 'SWAPTION' | 'VANILLA_OPTION' | 'BARRIER_OPTION' | 'CDS' | 'PERP_FUTURE' | 'STRUCTURED_NOTE';
export type MarsCounterparty = 'GOLDMAN_SACHS' | 'JPMORGAN' | 'CITADEL_SECURITIES' | 'MORGAN_STANLEY' | 'BINANCE_INSTITUTIONAL' | 'WINTERMUTE';

export interface MarsGreeks {
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  vanna: number;
  volga: number;
  charm: number;
  dv01: number;
  cs01: number;
}

export interface MarsPosition {
  id: string;
  ticker: string;
  underlier: string;
  assetClass: MarsAssetClass;
  instrumentType: MarsInstrumentType;
  counterparty: MarsCounterparty;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  maturity: string;
  strike?: number;
  basePrice: number;
  marketPrice: number;
  unrealizedPnl: number;
  pvCleanUsd: number;
  pvDirtyUsd: number;
  greeks: MarsGreeks;
  simmRiskWeight: number;
  imContributionUsd: number;
}

export interface MarsSimmRiskClassBreakdown {
  riskClass: MarsAssetClass;
  grossDeltaSensUsd: number;
  netDeltaMarginUsd: number;
  grossVegaSensUsd: number;
  netVegaMarginUsd: number;
  curvatureMarginUsd: number;
  totalClassMarginUsd: number;
  diversificationBenefitUsd: number;
}

export interface MarsCounterpartySimm {
  counterparty: MarsCounterparty;
  counterpartyName: string;
  rating: string;
  totalPositionsCount: number;
  totalGrossNotionalUsd: number;
  grossImUsd: number;
  nettedImUsd: number;
  nettingEfficiencyPct: number;
  collateralPostedUsd: number;
  collateralThresholdUsd: number;
  marginCallBufferUsd: number;
}

export interface MarsXvaItem {
  type: 'CVA' | 'DVA' | 'FVA' | 'MVA' | 'KVA';
  label: string;
  description: string;
  amountUsd: number;
  percentageOfNotionalBps: number;
  direction: 'CHARGE' | 'BENEFIT';
  riskSensitivityDriver: string;
}

export interface MarsStressScenario {
  id: string;
  name: string;
  description: string;
  historicalPeriod: string;
  shocks: {
    spotShockPct: number;
    volShockPts: number;
    ratesShockBps: number;
    creditShockBps: number;
    fxShockPct: number;
  };
  portfolioPnlUsd: number;
  portfolioPnlPct: number;
  worstAssetClass: MarsAssetClass;
  worstCounterparty: MarsCounterparty;
  marginCallTriggered: boolean;
  capitalShortfallUsd: number;
}

export interface MarsWhatIfTrade {
  underlier: string;
  assetClass: MarsAssetClass;
  instrumentType: MarsInstrumentType;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  strike: number;
  maturityMonths: number;
  counterparty: MarsCounterparty;
}

export interface MarsWhatIfResult {
  currentTotalImUsd: number;
  newTotalImUsd: number;
  deltaImUsd: number;
  isMarginHedging: boolean;
  currentXvaUsd: number;
  newXvaUsd: number;
  deltaXvaUsd: number;
  deltaGreeks: {
    delta: number;
    gamma: number;
    vega: number;
    theta: number;
    dv01: number;
  };
}

export interface BloombergMarsState {
  positions: MarsPosition[];
  selectedPositionId: string;
  activeSubTab: 'ENTERPRISE_GREEKS' | 'ISDA_SIMM' | 'XVA_ENGINE' | 'STRESS_TESTING' | 'WHAT_IF_SIMULATOR';
  filterAssetClass: 'ALL' | MarsAssetClass;
  filterCounterparty: 'ALL' | MarsCounterparty;
  totalPortfolioNotionalUsd: number;
  totalPortfolioPvUsd: number;
  totalPortfolioUnrealizedPnlUsd: number;
  totalSimmInitialMarginUsd: number;
  totalSimmGrossPreNettingUsd: number;
  portfolioNettingSavingsPct: number;
  totalXvaNetUsd: number;
  xvaBreakdown: MarsXvaItem[];
  simmByClass: MarsSimmRiskClassBreakdown[];
  simmByCounterparty: MarsCounterpartySimm[];
  portfolioGreeks: MarsGreeks;
  stressScenarios: MarsStressScenario[];
  activeScenarioId: string;
  customSpotShockPct: number;
  customVolShockPts: number;
  customRatesShockBps: number;
  customCreditShockBps: number;
  whatIfTrade: MarsWhatIfTrade;
  whatIfResult: MarsWhatIfResult;
  isStreaming: boolean;
}

// ============================================================================
// PHASE 38: INSTANT BLOOMBERG (IB) DEALER MESH & FINANCIAL NLP TRADE EXTRACTION
// ============================================================================

export type IbCounterparty = 
  | 'GOLDMAN_SACHS' 
  | 'CITADEL_SECURITIES' 
  | 'JANE_STREET' 
  | 'WINTERMUTE' 
  | 'JUMP_TRADING' 
  | 'CUMBERLAND' 
  | 'NEXUS_DESK';

export type IbChannelType = 'BILATERAL' | 'MULTI_DEALER_IOI' | 'RUNS_BROADCAST';

export interface IbDealerChannel {
  id: string;
  name: string;
  topic: string;
  counterparty: IbCounterparty;
  type: IbChannelType;
  dealerBadge: string;
  dealerAvatar: string;
  firmCode: string;
  status: 'ONLINE' | 'IN_RFQ' | 'FAST_MARKET' | 'AWAY';
  unreadCount: number;
  isEncrypted: boolean;
  counterpartyPubKey: string;
  supportedProducts: string[];
  creditLineUsd: number;
  creditUtilizedUsd: number;
  deskTraderName: string;
}

export type IbMessageRole = 
  | 'LIQUIDITY_PROVIDER' 
  | 'BUYSIDE_TRADER' 
  | 'SYSTEM_RFQ' 
  | 'COMPLIANCE_BOT';

export type IbBCardStatus = 
  | 'PENDING' 
  | 'ACTIVE' 
  | 'HIT' 
  | 'LIFTED' 
  | 'STOWED_EMSX' 
  | 'COUNTERED' 
  | 'EXPIRED' 
  | 'REJECTED';

export type IbQuoteType = 
  | 'TWO_WAY' 
  | 'BID_ONLY' 
  | 'OFFER_ONLY' 
  | 'OPTION_STRUCTURE' 
  | 'REPO_RWA';

export interface IbBCard {
  id: string;
  rawText: string;
  dealerName: string;
  dealerFirm: string;
  firmCode: string;
  counterparty: IbCounterparty;
  symbol: string;
  assetType: 'SPOT' | 'PERPETUAL' | 'OPTION' | 'REPO_RWA';
  quoteType: IbQuoteType;
  bidPrice?: number;
  offerPrice?: number;
  spreadBps?: number;
  sizeNotionalUsd: number;
  assetQty: number;
  tif: 'GTC' | 'IOC' | 'FOK';
  status: IbBCardStatus;
  executedPrice?: number;
  executedSide?: 'BUY' | 'SELL';
  executedAt?: string;
  stowedParentOrderId?: string;
  optionDetails?: {
    type: 'CALL' | 'PUT' | 'STRADDLE' | 'SPREAD';
    strike: number;
    expiry: string;
    premiumPct?: number;
  };
  repoDetails?: {
    termDays: number;
    collateralAsset: string;
    rateBps: number;
  };
  complianceAuditId: string;
  ed25519Signature: string;
  signatureVerified: boolean;
  createdAt: string;
  expiresAt: string;
  counterPrice?: number;
}

export interface IbDealerMessage {
  id: string;
  channelId: string;
  senderName: string;
  senderFirm: string;
  senderRole: IbMessageRole;
  timestamp: string;
  text: string;
  ed25519Signature: string;
  verified: boolean;
  extractedBCard?: IbBCard;
  complianceHash: string;
  isQuickPrompt?: boolean;
}

export interface IbComplianceRecord {
  id: string;
  timestamp: string;
  channelId: string;
  dealerFirm: string;
  action: 
    | 'MESSAGE_LOGGED' 
    | 'QUOTE_EXTRACTED' 
    | 'HIT_EXECUTED' 
    | 'LIFT_EXECUTED' 
    | 'STOWED_EMSX' 
    | 'RISK_REJECTED' 
    | 'COUNTER_PROPOSED';
  bcardId?: string;
  symbol?: string;
  sizeUsd?: number;
  price?: number;
  sha256Hash: string;
  status: 'AUDIT_SEALED' | 'WARNING';
  finraTag: string;
  notes: string;
}

export interface IbPreTradeRiskCheck {
  allowed: boolean;
  reason?: string;
  availableCreditUsd: number;
  maxTicketUsd: number;
  fatFingerToleranceUsd: number;
  riskScore: number;
}

export interface BloombergIbState {
  channels: IbDealerChannel[];
  activeChannelId: string;
  messages: Record<string, IbDealerMessage[]>;
  bcards: IbBCard[];
  complianceAuditLog: IbComplianceRecord[];
  simulatedDealersActive: boolean;
  filterTerm: string;
  selectedBCardId: string | null;
  totalNegotiatedVolumeUsd: number;
  totalBcardsExecuted: number;
  activeRfqsCount: number;
}

// ============================================================================
// PHASE 39: INSTITUTIONAL PORTFOLIO TRADING (PTBB) & MULTI-ASSET BASKET AUCTIONS
// ============================================================================

export type BasketWeightingModel = 'MARKET_CAP' | 'EQUAL' | 'RISK_PARITY' | 'INVERSE_VOL' | 'CUSTOM';

export type BasketAuctionMode = 'ALL_OR_NONE' | 'LINE_ITEM_SPLIT';

export interface BasketLineItem {
  id: string;
  symbol: string;
  name: string;
  side: 'BUY' | 'SELL';
  weightPercent: number;
  quantity: number;
  bvalMidPrice: number;
  bvalBidPrice: number;
  bvalAskPrice: number;
  notionalUsd: number;
  limitPrice?: number;
  status: 'ACTIVE' | 'EXCLUDED';
  sector: 'CORE_L1' | 'DEFI' | 'RWA' | 'AI_COMPUTE' | 'INFRA';
  advPercent: number;
  beta: number;
  tcaBps: number;
}

export interface PortfolioBasket {
  id: string;
  name: string;
  description: string;
  category: string;
  items: BasketLineItem[];
  weightingModel: BasketWeightingModel;
  totalNotionalUsd: number;
  grossNotionalUsd: number;
  netDeltaUsd: number;
  netDeltaPercent: number;
  trackingErrorPercent: number;
  benchmarkName: string;
  aggregateSpreadBps: number;
  estimatedTcaSavingsBps: number;
  status: 'DRAFT' | 'READY' | 'AUCTION_ACTIVE' | 'EXECUTED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

export interface BasketDealerQuote {
  dealerId: string;
  dealerName: string;
  dealerFirm: string;
  avatarColor: string;
  tier: 'TIER_1' | 'TIER_2';
  bidSpreadBps: number;
  askSpreadBps: number;
  allOrNoneSupported: boolean;
  responseTimeMs: number;
  quoteStatus: 'STREAMING' | 'ACCEPTED' | 'PASSED' | 'BEST_QUOTE' | 'TIED';
  timestamp: string;
}

export interface BasketAuctionState {
  auctionId: string;
  basketId: string;
  status: 'IDLE' | 'COUNTDOWN' | 'COMPLETED' | 'EXPIRED';
  mode: BasketAuctionMode;
  timeRemainingSec: number;
  totalDurationSec: number;
  dealerQuotes: BasketDealerQuote[];
  winningDealerId: string | null;
  winningDealerName: string | null;
  winningSpreadBps: number | null;
  executedAt: string | null;
}

export interface BasketExecutionRecord {
  id: string;
  basketId: string;
  basketName: string;
  executionMode: BasketAuctionMode;
  winningDealer: string;
  totalNotionalUsd: number;
  lineItemCount: number;
  effectiveSpreadBps: number;
  tracePtFlag: boolean;
  fixClOrdId: string;
  timestamp: string;
  stowedToEmsx: boolean;
  wormAuditHash: string;
}

export interface PortfolioTradingStats {
  totalBasketsExecuted: number;
  totalVolumeExecutedUsd: number;
  averageSpreadSavingsBps: number;
  allOrNoneFillsPercent: number;
  activeAuctionsCount: number;
}

export interface PortfolioTradingState {
  baskets: PortfolioBasket[];
  activeBasketId: string;
  auction: BasketAuctionState;
  executionHistory: BasketExecutionRecord[];
  selectedLineItemId: string | null;
  filterTerm: string;
  selectedSector: string;
  stats: PortfolioTradingStats;
}

// --- PHASE 40: AUTOMATED INTELLIGENT EXECUTION (AiEX) & ADAPTIVE RULES ENGINE ---

export type AiExProtocol = 'TAKE' | 'SEEK' | 'PROVIDE';
export type AiExVerdict = 'AUTO_EXECUTED' | 'ROUTED_TO_EMSX' | 'REJECTED_RISK';

export interface AiExRuleConfig {
  maxNotionalUsd: number;
  minCompetitiveQuotes: number;
  maxSpreadToBvalBps: number;
  counterpartyTiers: ('TIER_1' | 'TIER_2' | 'TIER_3')[];
  maxVolatilitySigma: number;
  maxArrivalPriceDriftBps: number;
  maxAdvParticipationPercent: number;
  protocolsEnabled: {
    take: boolean;
    seek: boolean;
    provide: boolean;
  };
  isEngineActive: boolean;
  isKillSwitchEngaged: boolean;
}

export interface AiExRuleChecks {
  notionalPass: boolean;
  quoteCountPass: boolean;
  bvalSpreadPass: boolean;
  creditTierPass: boolean;
  volatilityPass: boolean;
  driftPass: boolean;
  advParticipationPass: boolean;
}

export interface AiExOrderEvaluation {
  id: string;
  clOrdId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  notionalUsd: number;
  quantity: number;
  arrivalPrice: number;
  bestDealerQuote: number;
  bvalCompositeMid: number;
  spreadBps: number;
  dealerCount: number;
  winningDealer: string;
  creditTier: string;
  volatilitySigma: number;
  arrivalDriftBps: number;
  protocol: AiExProtocol;
  verdict: AiExVerdict;
  priceImprovementBps: number;
  ruleChecks: AiExRuleChecks;
  exceptionReason?: string;
  timestamp: number;
  fixDropCopy: string;
  traceFlag: string;
}

export interface AiExStats {
  ordersAutoExecuted: number;
  totalVolumeAutomatedUsd: number;
  hitRatePercent: number;
  totalSavingsBps: number;
  exceptionsRoutedToEmsx: number;
  activeDealerQuotesCount: number;
  averageExecutionLatencyMs: number;
  protocolBreakdown: {
    takeCount: number;
    seekCount: number;
    provideCount: number;
  };
}

// --- PHASE 46: REINFORCEMENT LEARNING EXECUTION (RLFM) & VPIN MICROSTRUCTURE ARENA ---

export interface VpinBucket {
  bucketIndex: number;
  timestamp: string;
  buyVolume: number;
  sellVolume: number;
  totalVolume: number;
  absoluteDelta: number;
  vpinValue: number;
  toxicityRegime: 'BENIGN' | 'MODERATE' | 'ELEVATED' | 'TOXIC_CRITICAL';
}

export interface ExecutionTrajectoryPoint {
  timeStep: number;
  timeLabel: string;
  naiveTwapTarget: number;
  almgrenChrissTarget: number;
  deepRlAdaptiveTarget: number;
  actualCumulativeFilled: number;
  vpinSnapshot: number;
  instantaneousSlippageBps: number;
}

export interface VenueAllocation {
  venueId: 'BINANCE_LIT' | 'BYBIT_LIT' | 'COINBASE_LIT' | 'NEXUS_DARK_CROSS' | 'UNISWAP_V3_CLMM';
  name: string;
  type: 'LIT_CEX' | 'DARK_POOL' | 'DEX_CLMM';
  allocatedAmount: number;
  filledAmount: number;
  averageFillPrice: number;
  expectedSlippageBps: number;
  realizedMarketImpactUsd: number;
  feeTierBps: number;
}

export interface ArenaCompeteAgent {
  id: string;
  name: string;
  archetype: 'DEEP_RL_SOR' | 'AVELLANEDA_STOIKOV_MM' | 'PREDATORY_HFT' | 'NOISE_TRADER_SWARM';
  strategyDescription: string;
  inventory: number;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  sharpeRatio: number;
  fillCount: number;
  activeOrdersCount: number;
  status: 'ACTIVE' | 'THROTTLED' | 'FLATTENED';
}

export interface RlExecutionState {
  orderId: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  totalTargetQuantity: number;
  totalFilledQuantity: number;
  arrivalMidPrice: number;
  currentMidPrice: number;
  benchmarkVwapPrice: number;
  effectiveExecutionPrice: number;
  implementationShortfallBps: number;
  alphaCaptureBps: number;
  currentVpin: number;
  vpinRegime: 'BENIGN' | 'MODERATE' | 'ELEVATED' | 'TOXIC_CRITICAL';
  currentRiskAversionLambda: number;
  venues: VenueAllocation[];
  trajectories: ExecutionTrajectoryPoint[];
  competingAgents: ArenaCompeteAgent[];
  simulationSpeed: '1X' | '2X' | '5X' | '10X' | 'PAUSED';
  activeShock: string | null;
}

// --- PHASE 47: GENERATIVE AGENTIC BACKTESTING (GenLOB), L3 MBO QUEUE & DEFLATED SHARPE SUITE ---

export interface DeflatedSharpeMetrics {
  observedSharpeRatio: number;
  probabilisticSharpeRatio: number; // PSR (0.00 to 1.00)
  deflatedSharpeRatio: number;      // DSR (0.00 to 1.00) taking trials into account
  numTrialsTested: number;          // e.g. 1500 hyperparameter configurations
  expectedMaxSharpe: number;        // E[max SR] based on extreme value theory
  varianceOfTrials: number;
  skewness: number;
  kurtosis: number;
  haircutAlphaBps: number;          // Overfitting penalty in bps
  isStatisticallySignificant: boolean;
}

export interface CpcvFoldMetrics {
  foldIndex: number;
  trainStartDate: string;
  trainEndDate: string;
  testStartDate: string;
  testEndDate: string;
  purgedBarsCount: number;
  embargoBarsCount: number;
  inSampleSharpe: number;
  outOfSampleSharpe: number;
  pnlDegradationPct: number;
}

export interface L3QueuePositionState {
  orderId: string;
  tickPrice: number;
  side: 'Bid' | 'Ask';
  queuePosition: number;          // e.g. #7 in queue at this tick
  totalOrdersAhead: number;
  volumeAheadBase: number;        // e.g. 14.5 BTC ahead
  estimatedTimeToFillSec: number;
  fillProbabilityPercent: number; // 0 - 100%
  adverseSelectionRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'QUEUED' | 'FRONT_RUN' | 'MATCHING' | 'FILLED' | 'CANCELLED';
}

export interface SyntheticMacroRegime {
  id: string;
  name: string;
  description: string;
  volatilityAnnualized: number;
  driftTrendAnnualized: number;
  jumpIntensityLambda: number;
  informedTradingRatio: number;
  averageBidAskSpreadBps: number;
}

export interface GenBacktestState {
  strategyName: string;
  symbol: string;
  timeframe: string;
  sampleYears: number;
  macroRegime: SyntheticMacroRegime;
  deflatedMetrics: DeflatedSharpeMetrics;
  cpcvFolds: CpcvFoldMetrics[];
  l3Queue: L3QueuePositionState[];
  cumulativeReturns: {
    barIndex: number;
    date: string;
    naiveCumulativePnl: number;
    genLobRealisticPnl: number;
    benchmarkBtcPnl: number;
    drawdownPct: number;
  }[];
  activeTrialsDistribution: {
    sharpeBucket: number;
    frequency: number;
    isOverfitted: boolean;
  }[];
  isSimulating: boolean;
  lastSimulatedTimestamp: string;
}

// --- PHASE 48: POST-QUANTUM CRYPTOGRAPHY (PQC), ZK PROOF-OF-SOLVENCY & VERIFIABLE INTENTS ---

export type PqcAlgorithm = 'ML-KEM-768' | 'ML-KEM-1024' | 'ML-DSA-65' | 'ML-DSA-87' | 'HYBRID-ECDSA-ML-DSA';

export interface PqcKeySpecification {
  algorithm: PqcAlgorithm;
  nistStandard: 'FIPS 203' | 'FIPS 204' | 'FIPS 205';
  securityCategory: 3 | 5; // Level 3 (AES-192 equivalent) or Level 5 (AES-256 equivalent)
  publicKeyLengthBytes: number;
  cipherTextOrSignatureLengthBytes: number;
  encapsulationLatencyUs: number;
  decapsulationLatencyUs: number;
  status: 'ACTIVE_STANDARDIZED' | 'MIGRATING' | 'DEPRECATED';
}

export interface ZkSolvencyAttestation {
  proofId: string;
  timestamp: string;
  merkleSumRootHash: string;
  totalReserveAssetsUsd: number;
  totalCustomerLiabilitiesUsd: number;
  solvencyRatioPercent: number; // e.g. 104.85%
  anonymizedClientCommitmentCount: number;
  circuitType: 'PLONK_KZG_16' | 'GROTH16_BN254' | 'STARK_FRI';
  proofVerificationLatencyMs: number;
  attestationStatus: 'VERIFIED_SOLVENT' | 'DEFICIT_WARNING' | 'PENDING_ATTESTATION';
  onChainAttestationTx: string;
}

export interface VerifiableIntentItem {
  intentId: string;
  timestamp: string;
  clientAccountId: string;
  sourceAsset: string;
  targetAsset: string;
  sourceAmount: number;
  minTargetAmount: number;
  maxSlippageBps: number;
  deadlineEpochMs: number;
  pqcSignatureAlgorithm: PqcAlgorithm;
  pqcSignatureHash: string;
  assignedSolverId: string;
  settlementLatencyMs: number;
  dvpStatus: 'PENDING_MATCH' | 'PQC_VERIFYING' | 'ATOMIC_SETTLING' | 'SETTLED_DVP' | 'EXPIRED';
}

export interface PqcClearingState {
  systemMode: 'HYBRID_TRANSITION' | 'PURE_PQC_ENFORCED';
  quantumResistanceScore: number; // 0 - 100%
  activePqcKeys: PqcKeySpecification[];
  latestSolvencyAttestation: ZkSolvencyAttestation;
  activeIntents: VerifiableIntentItem[];
  totalSettledVolumeUsd: number;
  atomicSettlementSuccessRate: number;
  averageClearingLatencyMs: number;
}

// --- PHASE 49: QUANTUM ANNEALING PORTFOLIO OPTIMIZATION (QAPO) & QUBO ISING MATRIX ---

export type QAPOSolverType = 'QUANTUM_ANNEALING_PEGASUS' | 'COHERENT_ISING_CIM' | 'SIMULATED_ANNEALING_CLASSICAL';

export interface QAPOAsset {
  symbol: string;
  name: string;
  sector: 'CRYPTO_L1' | 'DEFI' | 'RWA' | 'INFRA' | 'AI_DATA' | 'STABLE_YIELD';
  expectedReturnAnnual: number; // e.g. 0.42 = 42%
  volatilityAnnual: number;     // e.g. 0.65 = 65%
  weight: number;               // 0.0 to 1.0 (optimized allocation)
  selected: boolean;            // binary decision variable x_i \in {0, 1}
  currentHoldingWeight: number; // existing portfolio weight for turnover constraint
  turnoverPenalty: number;      // penalty cost in bps
  sharpeRatio: number;
}

export interface QuboMatrixCell {
  rowAsset: string;
  colAsset: string;
  couplingValue: number;        // Q_{ij} coupling Hamiltonian value
  isDiagonal: boolean;          // true if linear term c_i
}

export interface AnnealingSchedulePoint {
  s: number;                    // normalized annealing parameter s = t / t_a \in [0, 1]
  transverseFieldA: number;     // A(s) driver Hamiltonian in GHz
  problemHamiltonianB: number;  // B(s) target problem Hamiltonian in GHz
  instantaneousEnergy: number;  // ground state energy path in Joules / units
}

export interface QAPOState {
  solverType: QAPOSolverType;
  assets: QAPOAsset[];
  quboMatrix: QuboMatrixCell[][];
  targetCardinalityK: number;     // non-convex exact cardinality constraint K
  riskAversionLambda: number;     // \lambda risk penalty factor
  turnoverPenaltyGamma: number;   // \gamma turnover friction penalty
  groundStateEnergy: number;      // \mathcal{H}_{min} quantum ground state energy
  classicalEnergy: number;        // classical simulated annealing energy
  energyImprovementPct: number;   // percentage energy improvement (e.g. +14.2%)
  quantumSpeedupFactor: number;   // speedup ratio vs classical branch-and-bound (e.g. 185x)
  annealingTimeMicroseconds: number; // QPU hardware time (e.g. 20.0 \mu s)
  chainBreakRatio: number;        // minor embedding chain break fraction (e.g. 0.08%)
  activeQubitsCount: number;      // physical superconducting qubits embedded (e.g. 432 qubits)
  schedule: AnnealingSchedulePoint[];
  isAnnealing: boolean;
  lastOptimizedTimestamp: string;
}

// --- PHASE 50: NEUROMORPHIC EVENT-DRIVEN HFT & SPIKING NEURAL NETWORK (SNN) COPROCESSOR ---

export type NeuromorphicNeuronLayer = 'SENSORY_AER' | 'RECURRENT_INTERMEDIATE' | 'MOTOR_EXECUTION';

export type NeuromorphicSpikeChannel =
  | 'BID_DEPTH_SPIKE'
  | 'ASK_DEPTH_SPIKE'
  | 'SWEEP_PRESSURE'
  | 'CANCEL_BURST'
  | 'MOTOR_PULL_QUOTE'
  | 'MOTOR_AGGRESSIVE_TAKE'
  | 'MOTOR_POST_INSIDE';

export interface SpikeEvent {
  id: string;
  timestampNs: number;            // nanosecond timestamp offset
  neuronIndex: number;            // 0 - 255 neuron index
  layer: NeuromorphicNeuronLayer;
  channel: NeuromorphicSpikeChannel;
  potentialMv: number;            // membrane potential at firing in mV (e.g. 24.5 mV)
}

export interface NeuromorphicCoreSpec {
  coreId: string;
  architecture: 'INTEL_LOIHI_2' | 'SYNSENSE_DYNAP_SE2' | 'SPIKER_ACCELERATOR';
  activeNeuronCount: number;      // e.g. 1024 neurons / core
  synapseCount: number;           // e.g. 1,048,576 synapses
  leakTimeConstantTauMs: number;  // \tau_m membrane decay constant in ms
  thresholdVoltageMv: number;     // V_{th} firing threshold in mV
  stdpLearningRate: number;       // \eta on-chip plastic learning rate
  meanFiringRateHz: number;       // e.g. 420 Hz
  subMicrosecondLatencyNs: number; // e.g. 84 ns
  powerDissipationMilliwatts: number; // e.g. 38 mW vs 150W GPU
}

export interface L3NeuromorphicSignal {
  signalId: string;
  symbol: string;
  action: 'CANCEL_AND_REQUOTE' | 'AGGRESSIVE_CROSS' | 'DEFENSIVE_WIDEN' | 'LEAP_FRONT_QUEUE';
  confidencePct: number;
  reactionLatencyNs: number;      // hardware response time in nanoseconds
  adverseSelectionPreventedBps: number;
  firingNeuronCount: number;
  timestamp: string;
}

export interface NeuromorphicState {
  systemMode: 'ASYNCHRONOUS_SPIKING' | 'SYNCHRONOUS_EMULATION' | 'OFFLINE_BENCHMARK';
  cores: NeuromorphicCoreSpec[];
  activeSpikes: SpikeEvent[];
  liveSignals: L3NeuromorphicSignal[];
  totalProcessedEvents: number;
  averageReactionLatencyNs: number; // e.g. 88 ns
  powerEfficiencyFactor: number;     // e.g. 142x lower energy per inference
  stdpSynapticWeightDrift: number;
  isStreaming: boolean;
  lastUpdated: string;
}

// --- PHASE 51: SOVEREIGN INTERBANK LIQUIDITY MESH & CROSS-BORDER wCBDC CLEARING ---

export type CbdcProtocol =
  | 'BIS_AGORA_UNIFIED_LEDGER'
  | 'MBRIDGE_MULTI_CBDC'
  | 'CANTON_NETWORK_SUBTX'
  | 'LEGACY_SWIFT_CORRESPONDENT';

export type SovereignCurrency = 'wUSD' | 'wEUR' | 'wCHF' | 'wJPY' | 'wGBP' | 'wSGD';

export interface CentralBankNode {
  bankId: string;
  name: string;
  jurisdiction: string;
  currency: SovereignCurrency;
  rtgsSystem: string;
  totalMintedWcbdc: number;
  activeCommercialBanks: number;
  status: 'ONLINE_SYNCHRONIZED' | 'SETTLEMENT_WINDOW' | 'MAINTENANCE';
}

export interface CrossBorderCorridor {
  corridorId: string;
  baseCurrency: SovereignCurrency;
  quoteCurrency: SovereignCurrency;
  fxRate: number;
  dailySettledVolumeUsd: number;
  averagePvpLatencyMs: number;
  nostroFloatSavedUsd: number;
  status: 'ACTIVE_PV_P' | 'RESERVE_REBALANCING';
}

export interface ProgrammablePvpInstruction {
  instructionId: string;
  sendingBank: string;
  receivingBank: string;
  sourceCurrency: SovereignCurrency;
  targetCurrency: SovereignCurrency;
  sourceAmount: number;
  targetAmount: number;
  settlementType: 'PVP_ATOMIC_SWAP' | 'DVP_SECURITIES_SETTLEMENT' | 'COLLATERAL_ESCROW';
  status: 'PENDING_RESERVE_LOCK' | 'RESERVES_COMMITTED' | 'ATOMIC_SWAP_COMPLETE' | 'FAILED';
  privacyProofHash: string;
  executionLatencyMs: number;
  timestamp: string;
}

export interface SovereignCbdcState {
  activeProtocol: CbdcProtocol;
  centralBankNodes: CentralBankNode[];
  corridors: CrossBorderCorridor[];
  activeInstructions: ProgrammablePvpInstruction[];
  totalSettledVolumeUsd: number;
  aggregateNostroFloatSavedUsd: number;
  pvpSuccessRate: number;
  averageSettlementLatencyMs: number;
  isLiveSyncing: boolean;
  lastSyncTimestamp: string;
}

// --- PHASE 41: BLACKROCK ALADDIN ENTERPRISE LIQUIDITY RISK TYPES ---

export type LiquidityHorizonTier = 'TIER_1' | 'TIER_2' | 'TIER_3' | 'TIER_4';
export type AladdinStressRegime = 'NORMAL' | 'DEPTH_EVAPORATION' | 'RUN_ON_COLLATERAL';
export type AlmgrenChrissMode = 'URGENT' | 'OPTIMAL' | 'PATIENT';

export interface AladdinAssetHolding {
  id: string;
  symbol: string;
  name: string;
  assetClass: 'CASH_EQUIV' | 'RWA_TREASURY' | 'MAJOR_CRYPTO' | 'DEFI_MIDCAP' | 'PRIVATE_ILLIQUID';
  tier: LiquidityHorizonTier;
  notionalUsd: number;
  adv30dUsd: number;
  effectiveAdvUsd: number;
  bidAskSpreadBps: number;
  volatilityAnnualPct: number;
  impactCoeffEta: number;
  daysToLiquidate: number;
  expectedImpactBps: number;
  expectedImpactUsd: number;
  peckingOrderRank: number;
  liquidatedUsdToday: number;
}

export interface LiquidityHorizonBucketSummary {
  tier: LiquidityHorizonTier;
  label: string;
  horizonWindow: string;
  notionalUsd: number;
  aumPct: number;
  weightedImpactBps: number;
  primaryConstituents: string;
}

export interface AlmgrenChrissProfile {
  mode: AlmgrenChrissMode;
  label: string;
  liquidationDays: number;
  kappaUrgency: number;
  expectedImpactUsd: number;
  expectedImpactBps: number;
  timingRiskVarUsd: number;
  timingRiskLabel: string;
  totalShortfallUsd: number;
}

export interface AlmgrenChrissCurvePoint {
  step: number;
  day: number;
  urgentRemainingPct: number;
  optimalRemainingPct: number;
  twapRemainingPct: number;
}

export interface AlmMaturityBucket {
  bucketLabel: string;
  horizonDays: number;
  assetInflowUsd: number;
  liabilityOutflowUsd: number;
  cumulativeAssetUsd: number;
  cumulativeLiabilityUsd: number;
  netLiquidityGapUsd: number;
  coverageRatioPct: number;
}

export interface WaterfallLiquidationStep {
  rank: number;
  assetId: string;
  symbol: string;
  tier: LiquidityHorizonTier;
  drawnUsd: number;
  remainingHoldingUsd: number;
  estImpactBps: number;
  estImpactCostUsd: number;
}

export interface AladdinLiquidityState {
  portfolioAumUsd: number;
  advCapPct: number;
  riskAversionLambda: number;
  stressRegime: AladdinStressRegime;
  selectedTrajectoryMode: AlmgrenChrissMode;
  weightedTimeToLiquidateDays: number;
  weightedImpactBps: number;
  lcr48hPct: number;
  collateralShockTargetUsd: number;
  holdings: AladdinAssetHolding[];
  horizonBuckets: LiquidityHorizonBucketSummary[];
  trajectoryProfiles: AlmgrenChrissProfile[];
  trajectoryCurve: AlmgrenChrissCurvePoint[];
  almLadder: AlmMaturityBucket[];
  waterfallPlan: WaterfallLiquidationStep[];
  auditLog: { id: string; timestamp: string; action: string; notionalUsd: number; impactBps: number }[];
  lastUpdated: string;
}

// --- PHASE 42: MACROECONOMIC DATASTREAM & STARMINE QUANTITATIVE FACTOR TYPES ---

export type CentralBankId = 'FOMC' | 'ECB' | 'BOJ';
export type MacroRegimeQuadrant =
  | 'GOLDILOCKS'
  | 'REFLATION'
  | 'STAGFLATION'
  | 'DEFLATIONARY_CONTRACTION';
export type SurpriseBias = 'HAWKISH' | 'DOVISH' | 'NEUTRAL';

export interface WecoEconomicRelease {
  id: string;
  indicator: string;
  region: 'US' | 'EUR' | 'JPY' | 'CNY';
  releaseDate: string;
  unit: string;
  consensus: number;
  actual: number;
  prior: number;
  historicalStdDev: number;
  surpriseZScore: number;
  bias: SurpriseBias;
  inflationWeight: number;
  growthWeight: number;
}

export interface CentralBankMeetingNode {
  meetingIndex: number;
  meetingDate: string;
  currentTargetBand: string;
  impliedRatePct: number;
  pauseProbPct: number;
  cutProbPct: number;
  hikeProbPct: number;
  cumulativeChangeBps: number;
  dominantAction: 'PAUSE' | 'CUT_25' | 'CUT_50' | 'HIKE_25';
}

export interface ForwardSwapPoint {
  tenor: string;
  months: number;
  impliedYieldPct: number;
  spotSpreadBps: number;
}

export interface CrossAssetSensitivityRow {
  symbol: string;
  name: string;
  spotPriceLabel: string;
  beta2yYield: number;
  beta10yYield: number;
  betaFedLiquidity: number;
  corr2yTreasury: number;
  expectedShockMovePct: number;
}

export interface StarMineFactorScoreRow {
  symbol: string;
  name: string;
  sector: string;
  valueMomentumScore: number;
  shortSqueezeScore: number;
  creditRiskScore: number;
  earningsQualityScore: number;
  compositeAlphaRank: number;
  signalTilt: 'STRONG_OVERWEIGHT' | 'OVERWEIGHT' | 'NEUTRAL' | 'UNDERWEIGHT';
  borrowUtilizationPct: number;
}

export interface MacroDatastreamState {
  activeCentralBank: CentralBankId;
  policyRateLabel: string;
  currentPolicyRatePct: number;
  nextMeetingDays: number;
  terminalImpliedRatePct: number;
  growthImpulseScore: number;
  inflationImpulseScore: number;
  macroRegime: MacroRegimeQuadrant;
  regimeLabel: string;
  allocationTilt: string;
  cryptoLiquidityBeta: number;
  wecoReleases: WecoEconomicRelease[];
  meetingProbabilities: CentralBankMeetingNode[];
  forwardSwapCurve: ForwardSwapPoint[];
  crossAssetSensitivities: CrossAssetSensitivityRow[];
  starMineFactors: StarMineFactorScoreRow[];
  shockHistory: { id: string; timestamp: string; message: string }[];
  lastUpdated: string;
}

// ============================================================================
// UI/UX PHASE 8: USER-EXTENSIBLE CUSTOM FEATURE STUDIO TYPES
// ============================================================================

export type CustomWidgetType =
  | 'LIVE_CHART'
  | 'SPREAD_FORMULA'
  | 'TICKER_BASKET'
  | 'QUANT_KPI_FEED'
  | 'EXECUTION_TICKET'
  | 'RUNBOOK_NOTES';

export type CustomFeatureColumns = 1 | 2 | 3;

export type QuantKpiFeedSource =
  | 'MACRO_REGIME'
  | 'ALADDIN_RISK'
  | 'VPIN_TOXICITY'
  | 'BASIS_CARRY'
  | 'OPTIONS_IV';

export interface CustomWidgetRunbookItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CustomFeatureWidgetConfig {
  symbol?: string;
  interval?: '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
  formula?: string;
  unitLabel?: string;
  alertCondition?: 'NONE' | 'ABOVE' | 'BELOW';
  alertThreshold?: number;
  symbols?: string[];
  feedSources?: QuantKpiFeedSource[];
  defaultSide?: 'Buy' | 'Sell';
  defaultOrderType?: 'Market' | 'Limit';
  defaultAmount?: string;
  notes?: string;
  checklist?: CustomWidgetRunbookItem[];
}

export interface CustomFeatureWidget {
  id: string;
  type: CustomWidgetType;
  title: string;
  colSpan?: 1 | 2;
  config: CustomFeatureWidgetConfig;
}

export interface CustomFeatureDefinition {
  id: string;
  name: string;
  subtitle: string;
  cmd: string;
  columns: CustomFeatureColumns;
  pinnedToRail: boolean;
  widgets: CustomFeatureWidget[];
  createdAt: string;
  updatedAt: string;
}




























