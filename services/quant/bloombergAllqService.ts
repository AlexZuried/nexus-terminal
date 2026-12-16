import {
  BloombergAllqState,
  AllqSecurity,
  AllqDealerQuote,
  AllqDealerAxe,
  AllqBvalEvaluation,
  AllqRfqRequest,
  AllqRfqDealerResponse,
  AllqRunSheetItem,
  AllqSector,
  AllqDealerCode,
} from '../../types';
import { soundService } from '../system/soundService';

const INITIAL_SECURITIES: AllqSecurity[] = [
  {
    id: 'sec-ust-10y',
    ticker: 'US10Y',
    name: 'US Treasury 4.25% 15/08/2034',
    sector: 'GOVT',
    coupon: 4.25,
    maturity: '2034-08-15',
    benchmarkSecurity: 'CT10 GOVT',
    bvalPrice: 99.453,
    bvalPqi: 9,
    bvalYield: 4.318,
    cbbtPrice: 99.46,
    cbbtSpreadBps: 1.4,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 99.455,
    lastTradeTime: '11:42:04',
    netChangePct: 0.12,
  },
  {
    id: 'sec-ust-2y',
    ticker: 'US02Y',
    name: 'US Treasury 4.625% 30/06/2026',
    sector: 'GOVT',
    coupon: 4.625,
    maturity: '2026-06-30',
    benchmarkSecurity: 'CT02 GOVT',
    bvalPrice: 100.125,
    bvalPqi: 10,
    bvalYield: 4.56,
    cbbtPrice: 100.13,
    cbbtSpreadBps: 0.8,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 100.128,
    lastTradeTime: '11:41:55',
    netChangePct: -0.04,
  },
  {
    id: 'sec-ust-30y',
    ticker: 'US30Y',
    name: 'US Treasury 4.375% 15/05/2054',
    sector: 'GOVT',
    coupon: 4.375,
    maturity: '2054-05-15',
    benchmarkSecurity: 'CT30 GOVT',
    bvalPrice: 97.82,
    bvalPqi: 9,
    bvalYield: 4.512,
    cbbtPrice: 97.83,
    cbbtSpreadBps: 2.2,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 97.815,
    lastTradeTime: '11:40:12',
    netChangePct: 0.28,
  },
  {
    id: 'sec-corp-aapl',
    ticker: 'AAPL 3.85 33',
    name: 'Apple Inc 3.85% 04/08/2033 Senior Unsecured',
    sector: 'CORP',
    coupon: 3.85,
    maturity: '2033-08-04',
    benchmarkSecurity: 'US10Y + 85bps',
    bvalPrice: 95.78,
    bvalPqi: 8,
    bvalYield: 4.48,
    cbbtPrice: 95.8,
    cbbtSpreadBps: 3.8,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 95.77,
    lastTradeTime: '11:38:22',
    netChangePct: -0.15,
  },
  {
    id: 'sec-corp-msft',
    ticker: 'MSFT 3.30 27',
    name: 'Microsoft Corp 3.30% 06/02/2027 Notes',
    sector: 'CORP',
    coupon: 3.3,
    maturity: '2027-02-06',
    benchmarkSecurity: 'US02Y + 45bps',
    bvalPrice: 98.42,
    bvalPqi: 8,
    bvalYield: 4.12,
    cbbtPrice: 98.45,
    cbbtSpreadBps: 2.6,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 98.44,
    lastTradeTime: '11:35:48',
    netChangePct: 0.05,
  },
  {
    id: 'sec-corp-gs',
    ticker: 'GS 4.45 30',
    name: 'Goldman Sachs Group 4.45% 24/01/2030',
    sector: 'CORP',
    coupon: 4.45,
    maturity: '2030-01-24',
    benchmarkSecurity: 'US05Y + 115bps',
    bvalPrice: 99.15,
    bvalPqi: 7,
    bvalYield: 4.62,
    cbbtPrice: 99.18,
    cbbtSpreadBps: 4.5,
    currency: 'USD',
    liquidityTier: 'MEDIUM',
    lastTradePrice: 99.14,
    lastTradeTime: '11:29:10',
    netChangePct: -0.32,
  },
  {
    id: 'sec-fx-eurusd',
    ticker: 'EURUSD',
    name: 'Euro / US Dollar Spot Benchmark',
    sector: 'CURNCY',
    benchmarkSecurity: 'ECB EUR/USD Fix',
    bvalPrice: 1.0842,
    bvalPqi: 10,
    cbbtPrice: 1.08425,
    cbbtSpreadBps: 0.5,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 1.08422,
    lastTradeTime: '11:42:10',
    netChangePct: -0.18,
  },
  {
    id: 'sec-fx-usdjpy',
    ticker: 'USDJPY',
    name: 'US Dollar / Japanese Yen Spot',
    sector: 'CURNCY',
    benchmarkSecurity: 'BOJ Tokyo Fix',
    bvalPrice: 153.84,
    bvalPqi: 10,
    cbbtPrice: 153.85,
    cbbtSpreadBps: 0.6,
    currency: 'JPY',
    liquidityTier: 'HIGH',
    lastTradePrice: 153.83,
    lastTradeTime: '11:42:08',
    netChangePct: 0.44,
  },
  {
    id: 'sec-crypto-btc',
    ticker: 'BTC/USD',
    name: 'Institutional Bitcoin Reference Benchmark (BRR)',
    sector: 'CRYPTO',
    benchmarkSecurity: 'CME CF BTC Reference',
    bvalPrice: 65420.5,
    bvalPqi: 9,
    cbbtPrice: 65425.0,
    cbbtSpreadBps: 1.2,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 65430.0,
    lastTradeTime: '11:42:15',
    netChangePct: 2.15,
  },
  {
    id: 'sec-crypto-eth',
    ticker: 'ETH/USD',
    name: 'Institutional Ether Reference Benchmark (ETHUSD_RR)',
    sector: 'CRYPTO',
    benchmarkSecurity: 'CME CF ETH Reference',
    bvalPrice: 3485.2,
    bvalPqi: 9,
    cbbtPrice: 3485.5,
    cbbtSpreadBps: 1.8,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 3484.8,
    lastTradeTime: '11:42:11',
    netChangePct: 1.62,
  },
  {
    id: 'sec-cmdty-wti',
    ticker: 'CL1 COMB',
    name: 'WTI Crude Oil Active Front-Month Futures',
    sector: 'CMDTY',
    benchmarkSecurity: 'NYMEX Light Sweet',
    bvalPrice: 78.45,
    bvalPqi: 8,
    cbbtPrice: 78.48,
    cbbtSpreadBps: 2.5,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 78.46,
    lastTradeTime: '11:39:55',
    netChangePct: -1.05,
  },
  {
    id: 'sec-cmdty-gold',
    ticker: 'XAU COMB',
    name: 'Gold Spot London Bullion Physical',
    sector: 'CMDTY',
    benchmarkSecurity: 'LBMA PM Gold Fix',
    bvalPrice: 2412.8,
    bvalPqi: 9,
    cbbtPrice: 2413.0,
    cbbtSpreadBps: 1.1,
    currency: 'USD',
    liquidityTier: 'HIGH',
    lastTradePrice: 2412.9,
    lastTradeTime: '11:41:40',
    netChangePct: 0.68,
  },
];

const INITIAL_QUOTES: AllqDealerQuote[] = [
  // US10Y
  {
    id: 'q-ust10y-gsco',
    securityId: 'sec-ust-10y',
    dealerCode: 'GSCO',
    dealerName: 'Goldman Sachs & Co',
    bidPrice: 99.45,
    askPrice: 99.47,
    bidYield: 4.318,
    askYield: 4.315,
    bidSizeMm: 50,
    askSizeMm: 50,
    spreadBps: 2.0,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:42:01',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-ust10y-jpms',
    securityId: 'sec-ust-10y',
    dealerCode: 'JPMS',
    dealerName: 'JPMorgan Securities LLC',
    bidPrice: 99.452,
    askPrice: 99.468,
    bidYield: 4.317,
    askYield: 4.315,
    bidSizeMm: 100,
    askSizeMm: 75,
    spreadBps: 1.6,
    isFirm: true,
    hasAxe: false,
    quoteTime: '11:42:04',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-ust10y-msco',
    securityId: 'sec-ust-10y',
    dealerCode: 'MSCO',
    dealerName: 'Morgan Stanley & Co',
    bidPrice: 99.448,
    askPrice: 99.472,
    bidYield: 4.319,
    askYield: 4.314,
    bidSizeMm: 35,
    askSizeMm: 40,
    spreadBps: 2.4,
    isFirm: false,
    hasAxe: false,
    quoteTime: '11:41:50',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-ust10y-cita',
    securityId: 'sec-ust-10y',
    dealerCode: 'CITA',
    dealerName: 'Citadel Securities',
    bidPrice: 99.455,
    askPrice: 99.465,
    bidYield: 4.316,
    askYield: 4.315,
    bidSizeMm: 150,
    askSizeMm: 150,
    spreadBps: 1.0,
    isFirm: true,
    hasAxe: false,
    quoteTime: '11:42:05',
    tier: 'ELECTRONIC_MM',
    status: 'ACTIVE',
  },
  {
    id: 'q-ust10y-jnst',
    securityId: 'sec-ust-10y',
    dealerCode: 'JNST',
    dealerName: 'Jane Street Capital',
    bidPrice: 99.454,
    askPrice: 99.466,
    bidYield: 4.316,
    askYield: 4.315,
    bidSizeMm: 80,
    askSizeMm: 80,
    spreadBps: 1.2,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:42:02',
    tier: 'ELECTRONIC_MM',
    status: 'ACTIVE',
  },
  {
    id: 'q-ust10y-bara',
    securityId: 'sec-ust-10y',
    dealerCode: 'BARA',
    dealerName: 'Barclays Capital',
    bidPrice: 99.445,
    askPrice: 99.475,
    bidYield: 4.32,
    askYield: 4.313,
    bidSizeMm: 25,
    askSizeMm: 30,
    spreadBps: 3.0,
    isFirm: false,
    hasAxe: false,
    quoteTime: '11:41:30',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  // AAPL 3.85 33
  {
    id: 'q-aapl-gsco',
    securityId: 'sec-corp-aapl',
    dealerCode: 'GSCO',
    dealerName: 'Goldman Sachs & Co',
    bidPrice: 95.76,
    askPrice: 95.82,
    bidYield: 4.485,
    askYield: 4.475,
    bidSizeMm: 10,
    askSizeMm: 15,
    spreadBps: 6.0,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:39:12',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-aapl-jpms',
    securityId: 'sec-corp-aapl',
    dealerCode: 'JPMS',
    dealerName: 'JPMorgan Securities LLC',
    bidPrice: 95.77,
    askPrice: 95.83,
    bidYield: 4.483,
    askYield: 4.473,
    bidSizeMm: 20,
    askSizeMm: 10,
    spreadBps: 6.0,
    isFirm: true,
    hasAxe: false,
    quoteTime: '11:38:50',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-aapl-msco',
    securityId: 'sec-corp-aapl',
    dealerCode: 'MSCO',
    dealerName: 'Morgan Stanley & Co',
    bidPrice: 95.75,
    askPrice: 95.85,
    bidYield: 4.487,
    askYield: 4.47,
    bidSizeMm: 8,
    askSizeMm: 12,
    spreadBps: 10.0,
    isFirm: false,
    hasAxe: false,
    quoteTime: '11:37:10',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  // BTC/USD
  {
    id: 'q-btc-cita',
    securityId: 'sec-crypto-btc',
    dealerCode: 'CITA',
    dealerName: 'Citadel Securities',
    bidPrice: 65422.0,
    askPrice: 65427.0,
    bidSizeMm: 25,
    askSizeMm: 25,
    spreadBps: 0.8,
    isFirm: true,
    hasAxe: false,
    quoteTime: '11:42:14',
    tier: 'ELECTRONIC_MM',
    status: 'ACTIVE',
  },
  {
    id: 'q-btc-jnst',
    securityId: 'sec-crypto-btc',
    dealerCode: 'JNST',
    dealerName: 'Jane Street Capital',
    bidPrice: 65423.5,
    askPrice: 65426.5,
    bidSizeMm: 40,
    askSizeMm: 40,
    spreadBps: 0.5,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:42:15',
    tier: 'ELECTRONIC_MM',
    status: 'ACTIVE',
  },
  {
    id: 'q-btc-wint',
    securityId: 'sec-crypto-btc',
    dealerCode: 'WINT',
    dealerName: 'Wintermute Institutional',
    bidPrice: 65421.0,
    askPrice: 65428.0,
    bidSizeMm: 50,
    askSizeMm: 60,
    spreadBps: 1.1,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:42:12',
    tier: 'ELECTRONIC_MM',
    status: 'ACTIVE',
  },
  // EURUSD
  {
    id: 'q-eur-db',
    securityId: 'sec-fx-eurusd',
    dealerCode: 'DB',
    dealerName: 'Deutsche Bank AG',
    bidPrice: 1.08418,
    askPrice: 1.08424,
    bidSizeMm: 100,
    askSizeMm: 100,
    spreadBps: 0.6,
    isFirm: true,
    hasAxe: false,
    quoteTime: '11:42:10',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-eur-bnpp',
    securityId: 'sec-fx-eurusd',
    dealerCode: 'BNPP',
    dealerName: 'BNP Paribas',
    bidPrice: 1.08419,
    askPrice: 1.08425,
    bidSizeMm: 80,
    askSizeMm: 80,
    spreadBps: 0.6,
    isFirm: true,
    hasAxe: true,
    quoteTime: '11:42:08',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
  {
    id: 'q-eur-ubs',
    securityId: 'sec-fx-eurusd',
    dealerCode: 'UBS',
    dealerName: 'UBS Investment Bank',
    bidPrice: 1.08417,
    askPrice: 1.08426,
    bidSizeMm: 60,
    askSizeMm: 60,
    spreadBps: 0.8,
    isFirm: false,
    hasAxe: false,
    quoteTime: '11:41:59',
    tier: 'TIER_1_PRIMARY',
    status: 'ACTIVE',
  },
];

const INITIAL_AXES: AllqDealerAxe[] = [
  {
    id: 'axe-1',
    dealerCode: 'GSCO',
    dealerName: 'Goldman Sachs & Co',
    securityId: 'sec-ust-10y',
    ticker: 'US10Y',
    direction: 'BUY_AXE',
    axeSizeMm: 75,
    targetPrice: 99.455,
    concessionBps: -0.5,
    urgency: 'HIGH',
    ioiType: 'NATURAL',
    validUntil: '12:00:00 (18m)',
    notes: 'Real-money pension fund client seller; dealer seeks buying paper to warehouse.',
  },
  {
    id: 'axe-2',
    dealerCode: 'JNST',
    dealerName: 'Jane Street Capital',
    securityId: 'sec-ust-10y',
    ticker: 'US10Y',
    direction: 'SELL_AXE',
    axeSizeMm: 50,
    targetPrice: 99.462,
    concessionBps: -0.8,
    urgency: 'MEDIUM',
    ioiType: 'PRINCIPAL',
    validUntil: '13:30:00 (1h 48m)',
    notes: 'Basis trade unwind vs CME Ultra 10Y futures contract; clean block offered.',
  },
  {
    id: 'axe-3',
    dealerCode: 'GSCO',
    dealerName: 'Goldman Sachs & Co',
    securityId: 'sec-corp-aapl',
    ticker: 'AAPL 3.85 33',
    direction: 'SELL_AXE',
    axeSizeMm: 25,
    targetPrice: 95.79,
    concessionBps: -2.0,
    urgency: 'HIGH',
    ioiType: 'PRINCIPAL',
    validUntil: '12:30:00 (48m)',
    notes: 'Syndicate secondary stabilization desk inventory; preferential allocation.',
  },
  {
    id: 'axe-4',
    dealerCode: 'WINT',
    dealerName: 'Wintermute Institutional',
    securityId: 'sec-crypto-btc',
    ticker: 'BTC/USD',
    direction: 'BUY_AXE',
    axeSizeMm: 45,
    targetPrice: 65425.0,
    concessionBps: -1.2,
    urgency: 'HIGH',
    ioiType: 'NATURAL',
    validUntil: '11:55:00 (13m)',
    notes: 'OTC spot desk rebalancing hedge for institutional covered call structured note.',
  },
  {
    id: 'axe-5',
    dealerCode: 'BNPP',
    dealerName: 'BNP Paribas',
    securityId: 'sec-fx-eurusd',
    ticker: 'EURUSD',
    direction: 'SELL_AXE',
    axeSizeMm: 120,
    targetPrice: 1.08422,
    concessionBps: -0.3,
    urgency: 'LOW',
    ioiType: 'AGENCY',
    validUntil: '15:00:00 (3h 18m)',
    notes: 'Corporate client export hedging commercial flow; large bilateral capacity.',
  },
  {
    id: 'axe-6',
    dealerCode: 'JPMS',
    dealerName: 'JPMorgan Securities LLC',
    securityId: 'sec-corp-gs',
    ticker: 'GS 4.45 30',
    direction: 'BUY_AXE',
    axeSizeMm: 30,
    targetPrice: 99.16,
    concessionBps: -1.5,
    urgency: 'MEDIUM',
    ioiType: 'NATURAL',
    validUntil: '14:00:00 (2h 18m)',
    notes: 'Short squeeze cover on investment grade financials desk book.',
  },
];

const INITIAL_BVAL: Record<string, AllqBvalEvaluation> = {
  'sec-ust-10y': {
    securityId: 'sec-ust-10y',
    ticker: 'US10Y',
    evaluatedMidPrice: 99.453,
    evaluatedYield: 4.318,
    priceQualityIndicator: 9,
    confidenceIntervalBps: 0.4,
    observableTradesCount: 428,
    comparablesCount: 14,
    curveFitMethod: 'NELSON_SIEGEL',
    regulatoryAuditId: 'BVAL-US10Y-20241011-0941',
    evaluatedTimestamp: '11:42:00 EST',
  },
  'sec-ust-02y': {
    securityId: 'sec-ust-2y',
    ticker: 'US02Y',
    evaluatedMidPrice: 100.125,
    evaluatedYield: 4.56,
    priceQualityIndicator: 10,
    confidenceIntervalBps: 0.2,
    observableTradesCount: 890,
    comparablesCount: 8,
    curveFitMethod: 'NELSON_SIEGEL',
    regulatoryAuditId: 'BVAL-US02Y-20241011-0942',
    evaluatedTimestamp: '11:42:00 EST',
  },
  'sec-corp-aapl': {
    securityId: 'sec-corp-aapl',
    ticker: 'AAPL 3.85 33',
    evaluatedMidPrice: 95.78,
    evaluatedYield: 4.48,
    priceQualityIndicator: 8,
    confidenceIntervalBps: 1.8,
    observableTradesCount: 34,
    comparablesCount: 22,
    curveFitMethod: 'LIQUIDITY_WEIGHTED_CUBIC',
    regulatoryAuditId: 'BVAL-AAPL33-20241011-0938',
    evaluatedTimestamp: '11:40:00 EST',
  },
  'sec-crypto-btc': {
    securityId: 'sec-crypto-btc',
    ticker: 'BTC/USD',
    evaluatedMidPrice: 65420.5,
    priceQualityIndicator: 9,
    confidenceIntervalBps: 0.6,
    observableTradesCount: 14200,
    comparablesCount: 6,
    curveFitMethod: 'ML_NEAREST_NEIGHBOR',
    regulatoryAuditId: 'BVAL-BTC-20241011-0942',
    evaluatedTimestamp: '11:42:15 EST',
  },
};

const INITIAL_RUN_SHEETS: AllqRunSheetItem[] = [
  {
    id: 'run-1',
    dealerCode: 'GSCO',
    dealerName: 'Goldman Sachs & Co',
    rawText: 'GS RATES RUN: US10Y 99.45/47 (50x50) | US02Y 100.12/13 (100x100) | US30Y 97.81/84 (25x25) - FIRM',
    parsedTicker: 'US10Y',
    parsedBid: 99.45,
    parsedAsk: 99.47,
    parsedSizeMm: 50,
    confidenceScorePct: 98.5,
    parsedTimestamp: '11:41:20',
  },
  {
    id: 'run-2',
    dealerCode: 'JNST',
    dealerName: 'Jane Street Capital',
    rawText: 'JANE RUN: BTC/USD 65423.5 / 65426.5 40x40 AXE TO SELL 50MM @ 65425',
    parsedTicker: 'BTC/USD',
    parsedBid: 65423.5,
    parsedAsk: 65426.5,
    parsedSizeMm: 40,
    confidenceScorePct: 99.2,
    parsedTimestamp: '11:41:05',
  },
  {
    id: 'run-3',
    dealerCode: 'JPMS',
    dealerName: 'JPMorgan Securities LLC',
    rawText: 'JPM CREDIT: AAPL 3.85 33 95.77/83 (20x10) | MSFT 3.30 27 98.42/47 (15x15)',
    parsedTicker: 'AAPL 3.85 33',
    parsedBid: 95.77,
    parsedAsk: 95.83,
    parsedSizeMm: 20,
    confidenceScorePct: 96.8,
    parsedTimestamp: '11:39:44',
  },
];

class BloombergAllqService {
  private state: BloombergAllqState;
  private subscribers: Array<(state: BloombergAllqState) => void> = [];
  private streamTimer: NodeJS.Timeout | null = null;
  private rfqCountdownTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = {
      securities: INITIAL_SECURITIES,
      quotes: INITIAL_QUOTES,
      axes: INITIAL_AXES,
      bvalEvaluations: INITIAL_BVAL,
      activeRfqs: [],
      completedTickets: [
        {
          id: 'rfq-hist-1',
          rfqNumber: 'RFQ-2024-8841',
          securityId: 'sec-ust-10y',
          ticker: 'US10Y',
          side: 'BUY',
          quantityMm: 25,
          notionalUsd: 24863750,
          selectedDealers: ['GSCO', 'JPMS', 'CITA', 'JNST'],
          status: 'EXECUTED',
          timeRemainingSeconds: 0,
          createdAt: '11:15:32',
          executionPrice: 99.458,
          executionTimestamp: '11:15:48',
          responses: [
            { id: 'resp-1', dealerCode: 'CITA', dealerName: 'Citadel Securities', askPrice: 99.458, spreadBps: 1.0, responseTimeMs: 240, status: 'EXECUTED' },
            { id: 'resp-2', dealerCode: 'GSCO', dealerName: 'Goldman Sachs & Co', askPrice: 99.462, spreadBps: 1.4, responseTimeMs: 380, status: 'STREAMING' },
            { id: 'resp-3', dealerCode: 'JPMS', dealerName: 'JPMorgan Securities LLC', askPrice: 99.465, spreadBps: 1.7, responseTimeMs: 510, status: 'STREAMING' },
            { id: 'resp-4', dealerCode: 'JNST', dealerName: 'Jane Street Capital', askPrice: 99.46, spreadBps: 1.2, responseTimeMs: 290, status: 'STREAMING' },
          ],
        },
      ],
      runSheetItems: INITIAL_RUN_SHEETS,
      selectedSecurityId: 'sec-ust-10y',
      activeTab: 'ALL_QUOTES',
      isAutoStreaming: true,
      filterSector: 'ALL',
      filterDealer: 'ALL',
    };

    this.startStreaming();
  }

  public getState(): BloombergAllqState {
    return this.state;
  }

  public subscribe(cb: (state: BloombergAllqState) => void): () => void {
    this.subscribers.push(cb);
    cb(this.state);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== cb);
    };
  }

  private notify() {
    this.subscribers.forEach((cb) => cb({ ...this.state }));
  }

  public setSelectedSecurity(secId: string) {
    this.state.selectedSecurityId = secId;
    soundService.playSelect();
    this.notify();
  }

  public setActiveTab(tab: BloombergAllqState['activeTab']) {
    this.state.activeTab = tab;
    soundService.playClick();
    this.notify();
  }

  public setSectorFilter(sector: BloombergAllqState['filterSector']) {
    this.state.filterSector = sector;
    soundService.playClick();
    this.notify();
  }

  public setDealerFilter(dealer: BloombergAllqState['filterDealer']) {
    this.state.filterDealer = dealer;
    soundService.playClick();
    this.notify();
  }

  public toggleAutoStreaming() {
    this.state.isAutoStreaming = !this.state.isAutoStreaming;
    if (this.state.isAutoStreaming) {
      this.startStreaming();
      soundService.playSuccess();
    } else {
      if (this.streamTimer) {
        clearInterval(this.streamTimer);
        this.streamTimer = null;
      }
      soundService.playWarning();
    }
    this.notify();
  }

  private startStreaming() {
    if (this.streamTimer) clearInterval(this.streamTimer);
    this.streamTimer = setInterval(() => {
      if (!this.state.isAutoStreaming) return;
      this.tickQuotes();
    }, 2800);
  }

  private tickQuotes() {
    const quoteIdx = Math.floor(Math.random() * this.state.quotes.length);
    const q = this.state.quotes[quoteIdx];
    if (!q) return;

    const delta = (Math.random() - 0.49) * 0.004 * (q.bidPrice > 1000 ? 5 : 1);
    const newBid = Number((q.bidPrice + delta).toFixed(q.bidPrice > 1000 ? 1 : 4));
    const newAsk = Number((newBid + (q.spreadBps * 0.0001 * (q.bidPrice > 1000 ? 10 : 1))).toFixed(q.bidPrice > 1000 ? 1 : 4));

    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];

    const updatedQuotes = [...this.state.quotes];
    updatedQuotes[quoteIdx] = {
      ...q,
      bidPrice: newBid,
      askPrice: newAsk,
      quoteTime: timeStr,
      status: 'ACTIVE',
    };

    // Update security CBBT if it matches selected security
    const sec = this.state.securities.find((s) => s.id === q.securityId);
    let updatedSecs = this.state.securities;
    if (sec) {
      const mid = Number(((newBid + newAsk) / 2).toFixed(newBid > 1000 ? 1 : 4));
      updatedSecs = this.state.securities.map((s) =>
        s.id === sec.id
          ? {
              ...s,
              cbbtPrice: mid,
              lastTradePrice: mid,
              lastTradeTime: timeStr,
            }
          : s
      );
    }

    this.state = {
      ...this.state,
      quotes: updatedQuotes,
      securities: updatedSecs,
    };
    this.notify();
  }

  public launchRfq(params: {
    securityId: string;
    side: 'BUY' | 'SELL' | 'TWO_WAY';
    quantityMm: number;
    selectedDealers: AllqDealerCode[];
  }): string {
    const sec = this.state.securities.find((s) => s.id === params.securityId);
    if (!sec) return '';

    const rfqId = `rfq-${Date.now()}`;
    const rfqNum = `RFQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const notional = params.quantityMm * 1000000 * (sec.bvalPrice > 1000 ? 1 : sec.bvalPrice / 100);

    const newRfq: AllqRfqRequest = {
      id: rfqId,
      rfqNumber: rfqNum,
      securityId: sec.id,
      ticker: sec.ticker,
      side: params.side,
      quantityMm: params.quantityMm,
      notionalUsd: Math.round(notional),
      selectedDealers: params.selectedDealers,
      status: 'PENDING',
      timeRemainingSeconds: 60,
      createdAt: new Date().toTimeString().split(' ')[0],
      responses: [],
    };

    this.state.activeRfqs.unshift(newRfq);
    this.state.activeTab = 'RFQ_BLOTTER';
    soundService.playOrderPlaced();
    this.notify();

    // Trigger streaming dealer quotes
    this.simulateDealerResponses(rfqId, sec, params);

    // Start countdown
    this.startRfqCountdown(rfqId);

    return rfqId;
  }

  private simulateDealerResponses(
    rfqId: string,
    sec: AllqSecurity,
    params: {
      side: 'BUY' | 'SELL' | 'TWO_WAY';
      quantityMm: number;
      selectedDealers: AllqDealerCode[];
    }
  ) {
    const dealerNames: Record<AllqDealerCode, string> = {
      GSCO: 'Goldman Sachs & Co',
      MSCO: 'Morgan Stanley & Co',
      JPMS: 'JPMorgan Securities LLC',
      CITA: 'Citadel Securities',
      JNST: 'Jane Street Capital',
      BARA: 'Barclays Capital',
      DB: 'Deutsche Bank AG',
      BNPP: 'BNP Paribas',
      UBS: 'UBS Investment Bank',
      WINT: 'Wintermute Institutional',
    };

    params.selectedDealers.forEach((dealer, idx) => {
      const delayMs = 350 + idx * 450 + Math.random() * 300;
      setTimeout(() => {
        const rfq = this.state.activeRfqs.find((r) => r.id === rfqId);
        if (!rfq || rfq.status === 'EXECUTED' || rfq.status === 'EXPIRED') return;

        // 10% chance a dealer passes
        const isPass = Math.random() < 0.1;
        const spread = Number((0.8 + Math.random() * 2.5).toFixed(1));
        const baseMid = sec.cbbtPrice;
        const halfSpread = (spread * 0.0001 * (baseMid > 1000 ? 10 : 1)) / 2;

        const bid = Number((baseMid - halfSpread + (Math.random() - 0.5) * 0.002).toFixed(baseMid > 1000 ? 1 : 4));
        const ask = Number((baseMid + halfSpread + (Math.random() - 0.5) * 0.002).toFixed(baseMid > 1000 ? 1 : 4));

        const response: AllqRfqDealerResponse = {
          id: `resp-${dealer}-${Date.now()}`,
          dealerCode: dealer,
          dealerName: dealerNames[dealer] || dealer,
          bidPrice: isPass ? undefined : bid,
          askPrice: isPass ? undefined : ask,
          spreadBps: isPass ? 999 : spread,
          responseTimeMs: Math.round(delayMs),
          status: isPass ? 'PASSED' : 'STREAMING',
        };

        const existingResp = rfq.responses.filter((r) => r.dealerCode !== dealer);
        existingResp.push(response);

        // Identify best quote
        if (params.side === 'BUY') {
          // Lowest ask
          let bestAsk = 999999999;
          existingResp.forEach((r) => {
            if (r.askPrice && r.askPrice < bestAsk) {
              bestAsk = r.askPrice;
            }
          });
          existingResp.forEach((r) => {
            if (r.askPrice === bestAsk) r.status = 'BEST_QUOTE';
            else if (r.status !== 'PASSED') r.status = 'STREAMING';
          });
        } else if (params.side === 'SELL') {
          // Highest bid
          let bestBid = -999999999;
          existingResp.forEach((r) => {
            if (r.bidPrice && r.bidPrice > bestBid) {
              bestBid = r.bidPrice;
            }
          });
          existingResp.forEach((r) => {
            if (r.bidPrice === bestBid) r.status = 'BEST_QUOTE';
            else if (r.status !== 'PASSED') r.status = 'STREAMING';
          });
        }

        rfq.responses = existingResp;
        rfq.status = 'STREAMING';
        soundService.playChime();
        this.notify();
      }, delayMs);
    });
  }

  private startRfqCountdown(rfqId: string) {
    const timer = setInterval(() => {
      const rfq = this.state.activeRfqs.find((r) => r.id === rfqId);
      if (!rfq || rfq.status === 'EXECUTED') {
        clearInterval(timer);
        return;
      }

      if (rfq.timeRemainingSeconds <= 1) {
        rfq.timeRemainingSeconds = 0;
        rfq.status = 'EXPIRED';
        clearInterval(timer);
        soundService.playWarning();
        this.notify();
        return;
      }

      rfq.timeRemainingSeconds -= 1;
      this.notify();
    }, 1000);
  }

  public executeRfq(rfqId: string, dealerCode?: AllqDealerCode) {
    const rfq = this.state.activeRfqs.find((r) => r.id === rfqId);
    if (!rfq || rfq.status === 'EXECUTED' || rfq.status === 'EXPIRED') return;

    let targetQuote = dealerCode
      ? rfq.responses.find((r) => r.dealerCode === dealerCode)
      : rfq.responses.find((r) => r.status === 'BEST_QUOTE');

    if (!targetQuote && rfq.responses.length > 0) {
      targetQuote = rfq.responses[0];
    }

    if (!targetQuote) return;

    const execPrice = rfq.side === 'BUY' ? targetQuote.askPrice : targetQuote.bidPrice;
    targetQuote.status = 'EXECUTED';

    rfq.status = 'EXECUTED';
    rfq.executedQuote = targetQuote;
    rfq.executionPrice = execPrice;
    rfq.executionTimestamp = new Date().toTimeString().split(' ')[0];

    // Remove from active, add to completed
    this.state.activeRfqs = this.state.activeRfqs.filter((r) => r.id !== rfqId);
    this.state.completedTickets.unshift(rfq);

    soundService.playSuccess();
    this.notify();
  }

  public cancelRfq(rfqId: string) {
    const rfq = this.state.activeRfqs.find((r) => r.id === rfqId);
    if (rfq) {
      rfq.status = 'REJECTED';
      this.state.activeRfqs = this.state.activeRfqs.filter((r) => r.id !== rfqId);
      soundService.playCancel();
      this.notify();
    }
  }

  public parseAndAddRunSheet(rawText: string, dealerCode: AllqDealerCode): AllqRunSheetItem {
    const dealerNames: Record<AllqDealerCode, string> = {
      GSCO: 'Goldman Sachs & Co',
      MSCO: 'Morgan Stanley & Co',
      JPMS: 'JPMorgan Securities LLC',
      CITA: 'Citadel Securities',
      JNST: 'Jane Street Capital',
      BARA: 'Barclays Capital',
      DB: 'Deutsche Bank AG',
      BNPP: 'BNP Paribas',
      UBS: 'UBS Investment Bank',
      WINT: 'Wintermute Institutional',
    };

    // Regex extraction
    const tickerMatch = rawText.match(/\b(US10Y|US02Y|US30Y|AAPL|MSFT|GS|BTC\/USD|ETH\/USD|EURUSD|USDJPY|CL1|XAU)\b/i);
    const ticker = tickerMatch ? tickerMatch[0].toUpperCase() : 'US10Y';

    const numbers = rawText.match(/(\d+\.?\d*)/g) || ['99.45', '99.47', '25'];
    const bid = Number(numbers[0]) || 99.45;
    const ask = Number(numbers[1]) || bid + 0.02;
    const size = Number(numbers[2]) || 25;

    const newItem: AllqRunSheetItem = {
      id: `run-${Date.now()}`,
      dealerCode,
      dealerName: dealerNames[dealerCode] || dealerCode,
      rawText,
      parsedTicker: ticker,
      parsedBid: bid,
      parsedAsk: ask,
      parsedSizeMm: size,
      confidenceScorePct: 97.4,
      parsedTimestamp: new Date().toTimeString().split(' ')[0],
    };

    this.state.runSheetItems.unshift(newItem);
    soundService.playSuccess();
    this.notify();
    return newItem;
  }
}

export const bloombergAllqService = new BloombergAllqService();
