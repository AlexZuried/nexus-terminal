import {
  CentralBankId,
  CentralBankMeetingNode,
  CrossAssetSensitivityRow,
  ForwardSwapPoint,
  MacroDatastreamState,
  MacroRegimeQuadrant,
  StarMineFactorScoreRow,
  SurpriseBias,
  WecoEconomicRelease,
} from '@/types';
import { formatSymbolPrice, getLastLivePrice } from '@/services/market/binanceService';
import { soundService } from '@/services/system/soundService';

interface ReleaseSeed {
  id: string;
  indicator: string;
  region: WecoEconomicRelease['region'];
  releaseDate: string;
  unit: string;
  consensus: number;
  actual: number;
  prior: number;
  historicalStdDev: number;
  directionHawkishWhenHigh: boolean;
  inflationWeight: number;
  growthWeight: number;
}

const BASE_WECO_SEEDS: ReleaseSeed[] = [
  {
    id: 'WECO-US-CPI',
    indicator: 'US Headline CPI (MoM)',
    region: 'US',
    releaseDate: '2026-11-12',
    unit: '%',
    consensus: 0.2,
    actual: 0.34,
    prior: 0.2,
    historicalStdDev: 0.08,
    directionHawkishWhenHigh: true,
    inflationWeight: 1.0,
    growthWeight: 0.1,
  },
  {
    id: 'WECO-US-CORECPI',
    indicator: 'US Core CPI (YoY)',
    region: 'US',
    releaseDate: '2026-11-12',
    unit: '%',
    consensus: 2.9,
    actual: 3.05,
    prior: 3.0,
    historicalStdDev: 0.12,
    directionHawkishWhenHigh: true,
    inflationWeight: 1.1,
    growthWeight: 0.0,
  },
  {
    id: 'WECO-US-NFP',
    indicator: 'US Non-Farm Payrolls',
    region: 'US',
    releaseDate: '2026-11-06',
    unit: 'K',
    consensus: 170,
    actual: 224,
    prior: 185,
    historicalStdDev: 26,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.35,
    growthWeight: 1.0,
  },
  {
    id: 'WECO-US-PPI',
    indicator: 'US Core PPI (MoM)',
    region: 'US',
    releaseDate: '2026-11-13',
    unit: '%',
    consensus: 0.2,
    actual: 0.24,
    prior: 0.2,
    historicalStdDev: 0.09,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.7,
    growthWeight: 0.15,
  },
  {
    id: 'WECO-US-ISMM',
    indicator: 'US ISM Manufacturing PMI',
    region: 'US',
    releaseDate: '2026-11-02',
    unit: 'idx',
    consensus: 49.4,
    actual: 47.6,
    prior: 48.8,
    historicalStdDev: 1.05,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.1,
    growthWeight: 0.95,
  },
  {
    id: 'WECO-US-ISMS',
    indicator: 'US ISM Services PMI',
    region: 'US',
    releaseDate: '2026-11-04',
    unit: 'idx',
    consensus: 52.1,
    actual: 53.3,
    prior: 51.8,
    historicalStdDev: 0.9,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.25,
    growthWeight: 0.85,
  },
  {
    id: 'WECO-US-RETAIL',
    indicator: 'US Retail Sales Control Group',
    region: 'US',
    releaseDate: '2026-11-17',
    unit: '%',
    consensus: 0.3,
    actual: 0.42,
    prior: 0.25,
    historicalStdDev: 0.18,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.2,
    growthWeight: 0.75,
  },
  {
    id: 'WECO-EUR-HICP',
    indicator: 'Eurozone HICP Flash (YoY)',
    region: 'EUR',
    releaseDate: '2026-11-19',
    unit: '%',
    consensus: 2.1,
    actual: 1.98,
    prior: 2.2,
    historicalStdDev: 0.14,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.6,
    growthWeight: -0.1,
  },
  {
    id: 'WECO-JPY-CPI',
    indicator: 'Tokyo Core CPI (YoY)',
    region: 'JPY',
    releaseDate: '2026-11-24',
    unit: '%',
    consensus: 2.2,
    actual: 2.48,
    prior: 2.1,
    historicalStdDev: 0.16,
    directionHawkishWhenHigh: true,
    inflationWeight: 0.55,
    growthWeight: 0.15,
  },
];

interface CentralBankConfig {
  label: string;
  currentRatePct: number;
  targetBand: string;
  nextMeetingDays: number;
  baseSlopeBpsPerMeeting: number;
  meetingDates: string[];
}

const CENTRAL_BANK_CONFIGS: Record<CentralBankId, CentralBankConfig> = {
  FOMC: {
    label: 'Federal Reserve (SOFR / Fed Funds)',
    currentRatePct: 4.375,
    targetBand: '4.25% - 4.50%',
    nextMeetingDays: 19,
    baseSlopeBpsPerMeeting: -14.5,
    meetingDates: ['Dec 16', 'Jan 27', 'Mar 17', 'Apr 28', 'Jun 16', 'Jul 28', 'Sep 15', 'Nov 03'],
  },
  ECB: {
    label: 'European Central Bank (€STR / Deposit)',
    currentRatePct: 2.75,
    targetBand: '2.75% Deposit',
    nextMeetingDays: 14,
    baseSlopeBpsPerMeeting: -16.0,
    meetingDates: ['Dec 10', 'Jan 21', 'Mar 04', 'Apr 15', 'Jun 03', 'Jul 15', 'Sep 09', 'Oct 28'],
  },
  BOJ: {
    label: 'Bank of Japan (TONAR / Policy)',
    currentRatePct: 0.5,
    targetBand: '0.50% Uncoll.',
    nextMeetingDays: 22,
    baseSlopeBpsPerMeeting: 9.0,
    meetingDates: ['Dec 18', 'Jan 22', 'Mar 12', 'Apr 23', 'Jun 18', 'Jul 30', 'Sep 17', 'Oct 29'],
  },
};

const STARMINE_UNIVERSE: Array<{
  symbol: string;
  name: string;
  sector: string;
  valMomBase: number;
  squeezeBase: number;
  creditRiskBase: number;
  qualityBase: number;
  borrowUtil: number;
}> = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', sector: 'Monetary Sovereign', valMomBase: 86, squeezeBase: 54, creditRiskBase: 14, qualityBase: 91, borrowUtil: 42.5 },
  { symbol: 'ETHUSDT', name: 'Ethereum', sector: 'Smart Contract L1', valMomBase: 72, squeezeBase: 48, creditRiskBase: 18, qualityBase: 85, borrowUtil: 38.2 },
  { symbol: 'SOLUSDT', name: 'Solana', sector: 'High-Throughput L1', valMomBase: 89, squeezeBase: 71, creditRiskBase: 26, qualityBase: 78, borrowUtil: 67.4 },
  { symbol: 'ONDOUSDT', name: 'Ondo Finance', sector: 'Tokenized Treasuries', valMomBase: 84, squeezeBase: 62, creditRiskBase: 21, qualityBase: 82, borrowUtil: 58.1 },
  { symbol: 'AAVEUSDT', name: 'Aave Protocol', sector: 'DeFi Money Markets', valMomBase: 81, squeezeBase: 44, creditRiskBase: 19, qualityBase: 88, borrowUtil: 49.0 },
  { symbol: 'LINKUSDT', name: 'Chainlink', sector: 'Oracle Infrastructure', valMomBase: 76, squeezeBase: 51, creditRiskBase: 22, qualityBase: 79, borrowUtil: 44.6 },
  { symbol: 'SUIUSDT', name: 'Sui Network', sector: 'Move Execution L1', valMomBase: 79, squeezeBase: 78, creditRiskBase: 31, qualityBase: 69, borrowUtil: 76.2 },
  { symbol: 'AVAXUSDT', name: 'Avalanche', sector: 'Institutional Subnets', valMomBase: 64, squeezeBase: 46, creditRiskBase: 29, qualityBase: 71, borrowUtil: 41.8 },
  { symbol: 'BNBUSDT', name: 'BNB Chain', sector: 'Exchange Ecosystem', valMomBase: 74, squeezeBase: 39, creditRiskBase: 24, qualityBase: 83, borrowUtil: 34.0 },
  { symbol: 'DOGEUSDT', name: 'Dogecoin', sector: 'Liquidity Beta', valMomBase: 58, squeezeBase: 83, creditRiskBase: 48, qualityBase: 41, borrowUtil: 84.5 },
];

class MacroDatastreamService {
  private activeCentralBank: CentralBankId = 'FOMC';
  private releases: ReleaseSeed[] = BASE_WECO_SEEDS.map((r) => ({ ...r }));
  private policyRateDeltaBps = 0; // accumulated shock adjustment from simulated prints
  private shockHistory: MacroDatastreamState['shockHistory'] = [
    {
      id: 'MAC-INIT',
      timestamp: new Date(Date.now() - 300_000).toISOString(),
      message: 'Datastream & SOFR forward curve synchronized with StarMine factor matrix',
    },
  ];
  private listeners = new Set<(state: MacroDatastreamState) => void>();

  public subscribe(listener: (state: MacroDatastreamState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setCentralBank(bank: CentralBankId) {
    this.activeCentralBank = bank;
    soundService.playClick();
    this.notify();
  }

  public applyMacroShock(preset: 'HAWKISH_CPI' | 'DOVISH_NFP' | 'STAGFLATION_PMI') {
    if (preset === 'HAWKISH_CPI') {
      this.releases = this.releases.map((r) =>
        r.id === 'WECO-US-CPI'
          ? { ...r, actual: Number((r.consensus + r.historicalStdDev * 2.5).toFixed(2)) }
          : r.id === 'WECO-US-CORECPI'
          ? { ...r, actual: Number((r.consensus + r.historicalStdDev * 2.1).toFixed(2)) }
          : r
      );
      this.policyRateDeltaBps = 28;
      this.pushHistory('Injected +2.5σ Hawkish US CPI Surprise -> Forward FOMC cuts priced out (+28 bps)');
    } else if (preset === 'DOVISH_NFP') {
      this.releases = this.releases.map((r) =>
        r.id === 'WECO-US-NFP'
          ? { ...r, actual: Math.round(r.consensus - r.historicalStdDev * 2.3) }
          : r.id === 'WECO-US-CPI'
          ? { ...r, actual: Number((r.consensus - r.historicalStdDev * 1.4).toFixed(2)) }
          : r
      );
      this.policyRateDeltaBps = -32;
      this.pushHistory('Injected -2.3σ Dovish Payrolls & Disinflation Shock -> Rate cut odds surged (-32 bps)');
    } else {
      this.releases = this.releases.map((r) =>
        r.id === 'WECO-US-ISMM'
          ? { ...r, actual: Number((r.consensus - r.historicalStdDev * 2.4).toFixed(1)) }
          : r.id === 'WECO-US-CPI'
          ? { ...r, actual: Number((r.consensus + r.historicalStdDev * 2.0).toFixed(2)) }
          : r
      );
      this.policyRateDeltaBps = 14;
      this.pushHistory('Injected Stagflation Regime Shock (Weak PMI -2.4σ + Sticky CPI +2.0σ)');
    }
    soundService.playAlert();
    this.notify();
  }

  public adjustReleasePrint(releaseId: string, zDelta: number) {
    this.releases = this.releases.map((r) => {
      if (r.id !== releaseId) return r;
      const nextActual = Number((r.actual + zDelta * r.historicalStdDev).toFixed(2));
      return { ...r, actual: nextActual };
    });
    this.policyRateDeltaBps = Math.max(-60, Math.min(60, this.policyRateDeltaBps + Math.round(zDelta * 8)));
    this.pushHistory(`Updated ${releaseId} release print by ${zDelta > 0 ? '+' : ''}${zDelta.toFixed(1)}σ`);
    soundService.playClick();
    this.notify();
  }

  public resetBaseline() {
    this.releases = BASE_WECO_SEEDS.map((r) => ({ ...r }));
    this.policyRateDeltaBps = 0;
    this.pushHistory('Macro Datastream & FedWatch probabilities restored to baseline');
    soundService.playClick();
    this.notify();
  }

  private pushHistory(message: string) {
    this.shockHistory.unshift({
      id: `MAC-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      message,
    });
    if (this.shockHistory.length > 15) this.shockHistory.pop();
  }

  private classifyRegime(
    growthImpulse: number,
    inflationImpulse: number
  ): { quadrant: MacroRegimeQuadrant; label: string; tilt: string } {
    if (growthImpulse >= 0 && inflationImpulse < 0.35) {
      return {
        quadrant: 'GOLDILOCKS',
        label: 'Goldilocks Expansion',
        tilt: 'Overweight High-Beta Crypto, Growth Equities & Duration',
      };
    }
    if (growthImpulse >= 0 && inflationImpulse >= 0.35) {
      return {
        quadrant: 'REFLATION',
        label: 'Reflation with Firm Policy',
        tilt: 'Overweight BTC, Real Assets, Commodities & Short-End Carry',
      };
    }
    if (growthImpulse < 0 && inflationImpulse >= 0.35) {
      return {
        quadrant: 'STAGFLATION',
        label: 'Stagflationary Disinflation',
        tilt: 'Defensive USD / BUIDL T-Bills, Gold & Quality DeFi Fees',
      };
    }
    return {
      quadrant: 'DEFLATIONARY_CONTRACTION',
      label: 'Deflationary Slowdown',
      tilt: 'Long Duration Treasuries, Rate-Cut Hedges & Low-Leverage Majors',
    };
  }

  public getState(): MacroDatastreamState {
    const wecoReleases: WecoEconomicRelease[] = this.releases.map((seed) => {
      const zRaw = (seed.actual - seed.consensus) / Math.max(seed.historicalStdDev, 1e-6);
      const zSigned = seed.directionHawkishWhenHigh ? zRaw : -zRaw;
      const surpriseZScore = Number(zSigned.toFixed(2));
      const bias: SurpriseBias =
        surpriseZScore >= 0.75 ? 'HAWKISH' : surpriseZScore <= -0.75 ? 'DOVISH' : 'NEUTRAL';

      return {
        id: seed.id,
        indicator: seed.indicator,
        region: seed.region,
        releaseDate: seed.releaseDate,
        unit: seed.unit,
        consensus: seed.consensus,
        actual: seed.actual,
        prior: seed.prior,
        historicalStdDev: seed.historicalStdDev,
        surpriseZScore,
        bias,
        inflationWeight: seed.inflationWeight,
        growthWeight: seed.growthWeight,
      };
    });

    const inflationImpulseScore = Number(
      (
        wecoReleases.reduce((s, r) => s + r.surpriseZScore * r.inflationWeight, 0) /
        Math.max(1, wecoReleases.reduce((s, r) => s + Math.abs(r.inflationWeight), 0))
      ).toFixed(2)
    );

    const growthImpulseScore = Number(
      (
        wecoReleases.reduce((s, r) => s + r.surpriseZScore * r.growthWeight, 0) /
        Math.max(1, wecoReleases.reduce((s, r) => s + Math.abs(r.growthWeight), 0))
      ).toFixed(2)
    );

    const regimeInfo = this.classifyRegime(growthImpulseScore, inflationImpulseScore);

    // Central Bank Implied Rate Trajectory (FedWatch / SOFR Strip)
    const bankCfg = CENTRAL_BANK_CONFIGS[this.activeCentralBank];
    const macroTiltBps =
      this.activeCentralBank === 'BOJ'
        ? inflationImpulseScore * 6 + this.policyRateDeltaBps * 0.35
        : inflationImpulseScore * 9 + this.policyRateDeltaBps;

    const effectiveSlopeBps = bankCfg.baseSlopeBpsPerMeeting + macroTiltBps * 0.45;
    let runningRatePct = bankCfg.currentRatePct;
    let cumBps = 0;

    const meetingProbabilities: CentralBankMeetingNode[] = bankCfg.meetingDates.map((date, idx) => {
      const stepBps = idx === 0 ? effectiveSlopeBps * 0.55 : effectiveSlopeBps * Math.pow(0.92, idx);
      cumBps += stepBps;
      runningRatePct = Math.max(0.1, Number((bankCfg.currentRatePct + cumBps / 100).toFixed(3)));

      let cutProbPct = 0;
      let hikeProbPct = 0;
      let pauseProbPct = 0;

      if (stepBps < -2) {
        cutProbPct = Math.min(94, Math.max(6, Math.round(Math.abs(stepBps) * 3.1)));
        pauseProbPct = Math.max(4, 100 - cutProbPct);
        hikeProbPct = 100 - cutProbPct - pauseProbPct;
      } else if (stepBps > 2) {
        hikeProbPct = Math.min(90, Math.max(6, Math.round(stepBps * 3.1)));
        pauseProbPct = Math.max(6, 100 - hikeProbPct);
        cutProbPct = 100 - hikeProbPct - pauseProbPct;
      } else {
        pauseProbPct = 86;
        cutProbPct = 8;
        hikeProbPct = 6;
      }

      const dominantAction: CentralBankMeetingNode['dominantAction'] =
        cutProbPct >= 55 ? (cumBps < -55 && idx > 2 ? 'CUT_50' : 'CUT_25') : hikeProbPct >= 50 ? 'HIKE_25' : 'PAUSE';

      return {
        meetingIndex: idx + 1,
        meetingDate: date,
        currentTargetBand: bankCfg.targetBand,
        impliedRatePct: runningRatePct,
        pauseProbPct,
        cutProbPct,
        hikeProbPct,
        cumulativeChangeBps: Math.round(cumBps),
        dominantAction,
      };
    });

    const terminalImpliedRatePct =
      meetingProbabilities[meetingProbabilities.length - 1]?.impliedRatePct ?? bankCfg.currentRatePct;

    const forwardSwapCurve: ForwardSwapPoint[] = [
      { tenor: 'Spot', months: 0, impliedYieldPct: bankCfg.currentRatePct, spotSpreadBps: 0 },
      { tenor: '1M', months: 1, impliedYieldPct: meetingProbabilities[0]?.impliedRatePct ?? bankCfg.currentRatePct, spotSpreadBps: meetingProbabilities[0]?.cumulativeChangeBps ?? 0 },
      { tenor: '3M', months: 3, impliedYieldPct: meetingProbabilities[1]?.impliedRatePct ?? bankCfg.currentRatePct, spotSpreadBps: meetingProbabilities[1]?.cumulativeChangeBps ?? 0 },
      { tenor: '6M', months: 6, impliedYieldPct: meetingProbabilities[3]?.impliedRatePct ?? bankCfg.currentRatePct, spotSpreadBps: meetingProbabilities[3]?.cumulativeChangeBps ?? 0 },
      { tenor: '9M', months: 9, impliedYieldPct: meetingProbabilities[5]?.impliedRatePct ?? bankCfg.currentRatePct, spotSpreadBps: meetingProbabilities[5]?.cumulativeChangeBps ?? 0 },
      { tenor: '1Y', months: 12, impliedYieldPct: terminalImpliedRatePct, spotSpreadBps: meetingProbabilities[7]?.cumulativeChangeBps ?? 0 },
    ].map((pt) => ({
      ...pt,
      spotSpreadBps: Math.round((pt.impliedYieldPct - bankCfg.currentRatePct) * 100),
    }));

    // Live Cross-Asset Sensitivity Regressions
    const btcPx = getLastLivePrice('BTCUSDT') || 60600;
    const ethPx = getLastLivePrice('ETHUSDT') || 2672;
    const solPx = getLastLivePrice('SOLUSDT') || 152.8;
    const shockPctFactor = -this.policyRateDeltaBps / 100; // +25bps hawkish cut repricing weighs on duration assets

    const crossAssetSensitivities: CrossAssetSensitivityRow[] = [
      {
        symbol: 'BTCUSDT',
        name: 'Bitcoin Spot',
        spotPriceLabel: `$${formatSymbolPrice(btcPx)}`,
        beta2yYield: -2.45,
        beta10yYield: -1.82,
        betaFedLiquidity: 1.48,
        corr2yTreasury: -0.64,
        expectedShockMovePct: Number((shockPctFactor * 4.9).toFixed(2)),
      },
      {
        symbol: 'ETHUSDT',
        name: 'Ethereum Spot',
        spotPriceLabel: `$${formatSymbolPrice(ethPx)}`,
        beta2yYield: -2.92,
        beta10yYield: -2.14,
        betaFedLiquidity: 1.72,
        corr2yTreasury: -0.68,
        expectedShockMovePct: Number((shockPctFactor * 5.8).toFixed(2)),
      },
      {
        symbol: 'SOLUSDT',
        name: 'Solana Spot',
        spotPriceLabel: `$${formatSymbolPrice(solPx)}`,
        beta2yYield: -3.65,
        beta10yYield: -2.7,
        betaFedLiquidity: 2.15,
        corr2yTreasury: -0.71,
        expectedShockMovePct: Number((shockPctFactor * 7.3).toFixed(2)),
      },
      {
        symbol: 'SPX',
        name: 'S&P 500 E-Mini',
        spotPriceLabel: '5,942.50',
        beta2yYield: -1.18,
        beta10yYield: -1.42,
        betaFedLiquidity: 0.78,
        corr2yTreasury: -0.57,
        expectedShockMovePct: Number((shockPctFactor * 2.35).toFixed(2)),
      },
      {
        symbol: 'XAUUSD',
        name: 'Spot Gold (Troy Oz)',
        spotPriceLabel: '$2,688.40',
        beta2yYield: -1.64,
        beta10yYield: -1.95,
        betaFedLiquidity: 0.92,
        corr2yTreasury: -0.74,
        expectedShockMovePct: Number((shockPctFactor * 3.1).toFixed(2)),
      },
    ];

    // StarMine Factor Matrix reacts subtly to Macro Regime
    const regimeQualityBoost = regimeInfo.quadrant === 'STAGFLATION' || regimeInfo.quadrant === 'DEFLATIONARY_CONTRACTION' ? 5 : -2;
    const regimeBetaBoost = regimeInfo.quadrant === 'GOLDILOCKS' || regimeInfo.quadrant === 'REFLATION' ? 6 : -5;

    const starMineFactors: StarMineFactorScoreRow[] = STARMINE_UNIVERSE.map((u) => {
      const clamp = (n: number) => Math.max(1, Math.min(99, Math.round(n)));
      const valMom = clamp(u.valMomBase + (u.sector.includes('Treasuries') ? regimeQualityBoost : regimeBetaBoost * 0.5));
      const squeeze = clamp(u.squeezeBase + (this.policyRateDeltaBps < 0 ? 4 : -2));
      const creditRisk = clamp(u.creditRiskBase + (inflationImpulseScore > 1 ? 3 : 0));
      const quality = clamp(u.qualityBase + regimeQualityBoost * 0.6);
      const composite = clamp(valMom * 0.36 + quality * 0.34 + squeeze * 0.15 + (100 - creditRisk) * 0.15);

      const signalTilt: StarMineFactorScoreRow['signalTilt'] =
        composite >= 82
          ? 'STRONG_OVERWEIGHT'
          : composite >= 70
          ? 'OVERWEIGHT'
          : composite >= 55
          ? 'NEUTRAL'
          : 'UNDERWEIGHT';

      return {
        symbol: u.symbol,
        name: u.name,
        sector: u.sector,
        valueMomentumScore: valMom,
        shortSqueezeScore: squeeze,
        creditRiskScore: creditRisk,
        earningsQualityScore: quality,
        compositeAlphaRank: composite,
        signalTilt,
        borrowUtilizationPct: u.borrowUtil,
      };
    }).sort((a, b) => b.compositeAlphaRank - a.compositeAlphaRank);

    return {
      activeCentralBank: this.activeCentralBank,
      policyRateLabel: bankCfg.label,
      currentPolicyRatePct: bankCfg.currentRatePct,
      nextMeetingDays: bankCfg.nextMeetingDays,
      terminalImpliedRatePct,
      growthImpulseScore,
      inflationImpulseScore,
      macroRegime: regimeInfo.quadrant,
      regimeLabel: regimeInfo.label,
      allocationTilt: regimeInfo.tilt,
      cryptoLiquidityBeta: Number((1.48 - inflationImpulseScore * 0.08).toFixed(2)),
      wecoReleases,
      meetingProbabilities,
      forwardSwapCurve,
      crossAssetSensitivities,
      starMineFactors,
      shockHistory: [...this.shockHistory],
      lastUpdated: new Date().toISOString(),
    };
  }
}

export const macroDatastreamService = new MacroDatastreamService();
