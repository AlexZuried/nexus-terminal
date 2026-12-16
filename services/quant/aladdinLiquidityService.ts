import {
  AladdinAssetHolding,
  AladdinLiquidityState,
  AladdinStressRegime,
  AlmgrenChrissCurvePoint,
  AlmgrenChrissMode,
  AlmgrenChrissProfile,
  AlmMaturityBucket,
  LiquidityHorizonBucketSummary,
  LiquidityHorizonTier,
  WaterfallLiquidationStep,
} from '@/types';
import { getLastLivePrice } from '@/services/market/binanceService';
import { soundService } from '@/services/system/soundService';

interface RawHoldingSeed {
  id: string;
  symbol: string;
  name: string;
  assetClass: AladdinAssetHolding['assetClass'];
  baseNotionalUsd: number;
  adv30dUsd: number;
  baseSpreadBps: number;
  volatilityAnnualPct: number;
  impactCoeffEta: number;
  peckingOrderRank: number;
  structuralLockDays?: number;
  anchorLivePair?: string;
  anchorBaseUnits?: number;
}

const BASE_HOLDINGS: RawHoldingSeed[] = [
  {
    id: 'AL-USD',
    symbol: 'USD',
    name: 'Prime Custody USD Cash',
    assetClass: 'CASH_EQUIV',
    baseNotionalUsd: 16_500_000,
    adv30dUsd: 2_500_000_000,
    baseSpreadBps: 0.0,
    volatilityAnnualPct: 0.2,
    impactCoeffEta: 0.0001,
    peckingOrderRank: 1,
  },
  {
    id: 'AL-BUIDL',
    symbol: 'BUIDL',
    name: 'BlackRock USD Institutional Digital Liquidity',
    assetClass: 'RWA_TREASURY',
    baseNotionalUsd: 18_250_000,
    adv30dUsd: 650_000_000,
    baseSpreadBps: 0.4,
    volatilityAnnualPct: 0.8,
    impactCoeffEta: 0.0004,
    peckingOrderRank: 2,
  },
  {
    id: 'AL-OUSG',
    symbol: 'OUSG',
    name: 'Ondo Short-Term US Government Treasuries',
    assetClass: 'RWA_TREASURY',
    baseNotionalUsd: 9_000_000,
    adv30dUsd: 280_000_000,
    baseSpreadBps: 1.2,
    volatilityAnnualPct: 1.1,
    impactCoeffEta: 0.0009,
    peckingOrderRank: 3,
  },
  {
    id: 'AL-BTC',
    symbol: 'BTCUSDT',
    name: 'Bitcoin Spot & CME Basis Core',
    assetClass: 'MAJOR_CRYPTO',
    baseNotionalUsd: 21_500_000,
    adv30dUsd: 1_850_000_000,
    baseSpreadBps: 1.8,
    volatilityAnnualPct: 52.0,
    impactCoeffEta: 0.0032,
    peckingOrderRank: 4,
    anchorLivePair: 'BTCUSDT',
    anchorBaseUnits: 354.785,
  },
  {
    id: 'AL-ETH',
    symbol: 'ETHUSDT',
    name: 'Ethereum Spot & Institutional Perp',
    assetClass: 'MAJOR_CRYPTO',
    baseNotionalUsd: 16_800_000,
    adv30dUsd: 920_000_000,
    baseSpreadBps: 2.5,
    volatilityAnnualPct: 61.0,
    impactCoeffEta: 0.0048,
    peckingOrderRank: 5,
    anchorLivePair: 'ETHUSDT',
    anchorBaseUnits: 6287.42,
  },
  {
    id: 'AL-SOL',
    symbol: 'SOLUSDT',
    name: 'Solana Spot Execution Sleeve',
    assetClass: 'MAJOR_CRYPTO',
    baseNotionalUsd: 11_450_000,
    adv30dUsd: 390_000_000,
    baseSpreadBps: 4.2,
    volatilityAnnualPct: 78.0,
    impactCoeffEta: 0.0078,
    peckingOrderRank: 6,
    anchorLivePair: 'SOLUSDT',
    anchorBaseUnits: 74934.5,
  },
  {
    id: 'AL-DEFI',
    symbol: 'AAVE/UNI',
    name: 'Liquid Blue-Chip DeFi Basket',
    assetClass: 'DEFI_MIDCAP',
    baseNotionalUsd: 7_250_000,
    adv30dUsd: 42_000_000,
    baseSpreadBps: 8.5,
    volatilityAnnualPct: 84.0,
    impactCoeffEta: 0.0155,
    peckingOrderRank: 7,
  },
  {
    id: 'AL-MID',
    symbol: 'L1-MID',
    name: 'Mid-Cap L1/L2 Index (SUI · AVAX · ARB)',
    assetClass: 'DEFI_MIDCAP',
    baseNotionalUsd: 9_800_000,
    adv30dUsd: 6_200_000,
    baseSpreadBps: 14.0,
    volatilityAnnualPct: 92.0,
    impactCoeffEta: 0.024,
    peckingOrderRank: 8,
  },
  {
    id: 'AL-CREDIT',
    symbol: 'RWA-CRED',
    name: 'Tokenized Senior Private Credit Tranche',
    assetClass: 'PRIVATE_ILLIQUID',
    baseNotionalUsd: 6_700_000,
    adv30dUsd: 1_900_000,
    baseSpreadBps: 28.0,
    volatilityAnnualPct: 14.5,
    impactCoeffEta: 0.042,
    peckingOrderRank: 9,
    structuralLockDays: 18,
  },
  {
    id: 'AL-STAKED',
    symbol: 'ST-VALID',
    name: 'Locked Institutional Staked Validators',
    assetClass: 'PRIVATE_ILLIQUID',
    baseNotionalUsd: 4_850_000,
    adv30dUsd: 780_000,
    baseSpreadBps: 42.0,
    volatilityAnnualPct: 68.0,
    impactCoeffEta: 0.068,
    peckingOrderRank: 10,
    structuralLockDays: 34,
  },
  {
    id: 'AL-LP',
    symbol: 'CLMM-VENT',
    name: 'Concentrated LP & Restricted Venture Sleeves',
    assetClass: 'PRIVATE_ILLIQUID',
    baseNotionalUsd: 2_900_000,
    adv30dUsd: 410_000,
    baseSpreadBps: 65.0,
    volatilityAnnualPct: 96.0,
    impactCoeffEta: 0.095,
    peckingOrderRank: 11,
    structuralLockDays: 45,
  },
];

function resolveInitialNotional(seed: RawHoldingSeed): number {
  if (seed.anchorLivePair && seed.anchorBaseUnits) {
    const live = getLastLivePrice(seed.anchorLivePair);
    if (live && live > 0) {
      return Math.round(live * seed.anchorBaseUnits);
    }
  }
  return seed.baseNotionalUsd;
}

class AladdinLiquidityService {
  private advCapPct = 15;
  private riskAversionLambda = 1.6;
  private stressRegime: AladdinStressRegime = 'NORMAL';
  private selectedTrajectoryMode: AlmgrenChrissMode = 'OPTIMAL';
  private notionals = new Map<string, number>();
  private liquidatedToday = new Map<string, number>();
  private auditLog: AladdinLiquidityState['auditLog'] = [
    {
      id: 'AL-INIT-01',
      timestamp: new Date(Date.now() - 420_000).toISOString(),
      action: 'Aladdin baseline portfolio snapshot loaded (15% ADV cap)',
      notionalUsd: 125_000_000,
      impactBps: 14.2,
    },
  ];
  private listeners = new Set<(state: AladdinLiquidityState) => void>();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    this.notionals.clear();
    this.liquidatedToday.clear();
    for (const seed of BASE_HOLDINGS) {
      this.notionals.set(seed.id, resolveInitialNotional(seed));
      this.liquidatedToday.set(seed.id, 0);
    }
  }

  public subscribe(listener: (state: AladdinLiquidityState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setAdvCapPct(pct: number) {
    this.advCapPct = Math.max(5, Math.min(40, pct));
    soundService.playClick();
    this.notify();
  }

  public setRiskAversionLambda(lambda: number) {
    this.riskAversionLambda = Math.max(0.2, Math.min(5.0, Number(lambda.toFixed(2))));
    this.notify();
  }

  public setStressRegime(regime: AladdinStressRegime) {
    this.stressRegime = regime;
    soundService.playClick();
    this.notify();
  }

  public setTrajectoryMode(mode: AlmgrenChrissMode) {
    this.selectedTrajectoryMode = mode;
    soundService.playClick();
    this.notify();
  }

  public resetBaseline() {
    this.advCapPct = 15;
    this.riskAversionLambda = 1.6;
    this.stressRegime = 'NORMAL';
    this.selectedTrajectoryMode = 'OPTIMAL';
    this.seedDefaults();
    this.auditLog.unshift({
      id: `AL-RST-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      action: 'Portfolio holdings and ADV liquidity parameters reset to baseline',
      notionalUsd: this.getPortfolioAum(),
      impactBps: 0,
    });
    soundService.playClick();
    this.notify();
  }

  public executeLiquidationSlice(assetId: string, fraction: number = 0.25): boolean {
    if (assetId === 'AL-USD') return false;
    const current = this.notionals.get(assetId) || 0;
    if (current < 10_000) return false;

    const slice = Math.round(current * Math.max(0.05, Math.min(1, fraction)));
    const state = this.getState();
    const holding = state.holdings.find((h) => h.id === assetId);
    const impactBps = holding ? holding.expectedImpactBps : 5.0;
    const netProceeds = Math.round(slice * (1 - impactBps / 10_000));

    this.notionals.set(assetId, Math.max(0, current - slice));
    this.notionals.set('AL-USD', (this.notionals.get('AL-USD') || 0) + netProceeds);
    this.liquidatedToday.set(assetId, (this.liquidatedToday.get(assetId) || 0) + slice);

    this.auditLog.unshift({
      id: `AL-SLICE-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      action: `Pecking-Order Slice: Liquidated ${(fraction * 100).toFixed(0)}% of ${holding?.symbol || assetId} into Cash`,
      notionalUsd: slice,
      impactBps: Number(impactBps.toFixed(2)),
    });
    if (this.auditLog.length > 20) this.auditLog.pop();

    soundService.playOrderFilled();
    this.notify();
    return true;
  }

  public executePeckingOrderWaterfall(): { raisedUsd: number; avgImpactBps: number } {
    const snap = this.getState();
    const targetUsd = snap.collateralShockTargetUsd;
    let raisedUsd = 0;
    let weightedImpact = 0;

    for (const step of snap.waterfallPlan) {
      if (step.assetId === 'AL-USD') {
        raisedUsd += step.drawnUsd;
        continue;
      }
      const cur = this.notionals.get(step.assetId) || 0;
      const draw = Math.min(cur, step.drawnUsd);
      if (draw <= 0) continue;

      const netCash = Math.round(draw * (1 - step.estImpactBps / 10_000));
      this.notionals.set(step.assetId, Math.max(0, cur - draw));
      this.notionals.set('AL-USD', (this.notionals.get('AL-USD') || 0) + netCash);
      this.liquidatedToday.set(step.assetId, (this.liquidatedToday.get(step.assetId) || 0) + draw);

      raisedUsd += draw;
      weightedImpact += draw * step.estImpactBps;
    }

    const avgImpactBps = raisedUsd > 0 ? weightedImpact / raisedUsd : 0;
    this.auditLog.unshift({
      id: `AL-WF-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      action: `Executed 48h Run-on-Collateral Pecking-Order Waterfall (Target $${(targetUsd / 1e6).toFixed(1)}M)`,
      notionalUsd: raisedUsd,
      impactBps: Number(avgImpactBps.toFixed(2)),
    });
    if (this.auditLog.length > 20) this.auditLog.pop();

    soundService.playOrderFilled();
    this.notify();
    return { raisedUsd, avgImpactBps };
  }

  private getPortfolioAum(): number {
    let total = 0;
    this.notionals.forEach((v) => {
      total += v;
    });
    return total;
  }

  private classifyTier(daysToLiquidate: number, assetClass: AladdinAssetHolding['assetClass']): LiquidityHorizonTier {
    if (assetClass === 'CASH_EQUIV' || daysToLiquidate <= 1.0) return 'TIER_1';
    if (daysToLiquidate <= 5.0) return 'TIER_2';
    if (daysToLiquidate <= 30.0) return 'TIER_3';
    return 'TIER_4';
  }

  public getState(): AladdinLiquidityState {
    const isDepthShock = this.stressRegime === 'DEPTH_EVAPORATION';
    const isCollateralRun = this.stressRegime === 'RUN_ON_COLLATERAL';

    const advDepthMultiplier = isDepthShock ? 0.2 : isCollateralRun ? 0.65 : 1.0;
    const spreadMultiplier = isDepthShock ? 10.0 : isCollateralRun ? 2.8 : 1.0;
    const volMultiplier = isDepthShock ? 1.85 : isCollateralRun ? 1.45 : 1.0;
    const capFraction = this.advCapPct / 100;

    const holdings: AladdinAssetHolding[] = BASE_HOLDINGS.map((seed) => {
      const notionalUsd = this.notionals.get(seed.id) ?? seed.baseNotionalUsd;
      const effectiveAdvUsd = Math.max(10_000, seed.adv30dUsd * advDepthMultiplier);
      const dailyCapacityUsd = Math.max(1_000, effectiveAdvUsd * capFraction);

      const rawAdvDays = seed.assetClass === 'CASH_EQUIV' ? 0.05 : notionalUsd / dailyCapacityUsd;
      const lockDays = seed.structuralLockDays ? seed.structuralLockDays * (isDepthShock ? 1.35 : 1.0) : 0;
      const daysToLiquidate =
        notionalUsd <= 0
          ? 0
          : Number(Math.max(rawAdvDays, lockDays).toFixed(2));

      const bidAskSpreadBps = Number((seed.baseSpreadBps * spreadMultiplier).toFixed(2));
      const volatilityAnnualPct = Number((seed.volatilityAnnualPct * volMultiplier).toFixed(1));

      // Square-root + linear temporary Almgren-Chriss impact model in bps
      const participationRatio = Math.min(2.5, notionalUsd / Math.max(dailyCapacityUsd, 1));
      const halfSpreadBps = bidAskSpreadBps * 0.5;
      const tempImpactBps =
        seed.assetClass === 'CASH_EQUIV'
          ? 0
          : halfSpreadBps + seed.impactCoeffEta * 180 * Math.sqrt(participationRatio) * (isDepthShock ? 2.4 : 1);

      const expectedImpactBps = Number(tempImpactBps.toFixed(2));
      const expectedImpactUsd = Math.round((notionalUsd * expectedImpactBps) / 10_000);

      return {
        id: seed.id,
        symbol: seed.symbol,
        name: seed.name,
        assetClass: seed.assetClass,
        tier: this.classifyTier(daysToLiquidate, seed.assetClass),
        notionalUsd,
        adv30dUsd: seed.adv30dUsd,
        effectiveAdvUsd,
        bidAskSpreadBps,
        volatilityAnnualPct,
        impactCoeffEta: seed.impactCoeffEta,
        daysToLiquidate,
        expectedImpactBps,
        expectedImpactUsd,
        peckingOrderRank: seed.peckingOrderRank,
        liquidatedUsdToday: this.liquidatedToday.get(seed.id) || 0,
      };
    });

    const portfolioAumUsd = holdings.reduce((acc, h) => acc + h.notionalUsd, 0);
    const weightedTimeToLiquidateDays =
      portfolioAumUsd > 0
        ? Number(
            (
              holdings.reduce((acc, h) => acc + h.notionalUsd * h.daysToLiquidate, 0) /
              portfolioAumUsd
            ).toFixed(2)
          )
        : 0;

    const weightedImpactBps =
      portfolioAumUsd > 0
        ? Number(
            (
              holdings.reduce((acc, h) => acc + h.notionalUsd * h.expectedImpactBps, 0) /
              portfolioAumUsd
            ).toFixed(2)
          )
        : 0;

    const tierMeta: Record<LiquidityHorizonTier, { label: string; window: string }> = {
      TIER_1: { label: 'Tier 1 (1-Day Liquid)', window: '< 24 Hours' },
      TIER_2: { label: 'Tier 2 (2-5 Days Depth)', window: '2 - 5 Days' },
      TIER_3: { label: 'Tier 3 (6-30 Days Moderate)', window: '6 - 30 Days' },
      TIER_4: { label: 'Tier 4 (>30 Days Illiquid)', window: '> 30 Days' },
    };

    const horizonBuckets: LiquidityHorizonBucketSummary[] = (['TIER_1', 'TIER_2', 'TIER_3', 'TIER_4'] as LiquidityHorizonTier[]).map(
      (tier) => {
        const items = holdings.filter((h) => h.tier === tier);
        const notionalUsd = items.reduce((s, h) => s + h.notionalUsd, 0);
        const aumPct = portfolioAumUsd > 0 ? Number(((notionalUsd / portfolioAumUsd) * 100).toFixed(1)) : 0;
        const bucketImpactBps =
          notionalUsd > 0
            ? Number((items.reduce((s, h) => s + h.notionalUsd * h.expectedImpactBps, 0) / notionalUsd).toFixed(2))
            : 0;
        const primaryConstituents =
          items.length > 0
            ? items
                .filter((h) => h.notionalUsd > 0)
                .map((h) => h.symbol)
                .slice(0, 4)
                .join(', ') || 'None'
            : 'None';
        return {
          tier,
          label: tierMeta[tier].label,
          horizonWindow: tierMeta[tier].window,
          notionalUsd,
          aumPct,
          weightedImpactBps: bucketImpactBps,
          primaryConstituents,
        };
      }
    );

    // Almgren-Chriss Optimal Liquidation Trajectory Comparison
    const nonCashAum = holdings
      .filter((h) => h.assetClass !== 'CASH_EQUIV')
      .reduce((s, h) => s + h.notionalUsd, 0);

    const avgDailyVol = 0.032 * volMultiplier; // ~3.2% daily blended portfolio sigma
    const avgEta = 0.0085 * (isDepthShock ? 3.2 : 1.0);
    const kappaBase = Math.sqrt((this.riskAversionLambda * avgDailyVol * avgDailyVol) / Math.max(avgEta, 1e-6));

    const optimalDays = Math.max(1.2, Number(Math.max(weightedTimeToLiquidateDays, 2.2).toFixed(1)));
    const urgentDays = 1.0;
    const patientDays = Number((optimalDays * 2.8).toFixed(1));

    const makeProfile = (
      mode: AlmgrenChrissMode,
      label: string,
      days: number,
      impactFactor: number,
      riskFactor: number,
      timingLabel: string
    ): AlmgrenChrissProfile => {
      const impactUsd = Math.round(
        nonCashAum * ((weightedImpactBps / 10_000) * impactFactor) * (15 / this.advCapPct)
      );
      const impactBps = portfolioAumUsd > 0 ? Number(((impactUsd / portfolioAumUsd) * 10_000).toFixed(1)) : 0;
      const timingRiskVarUsd = Math.round(
        nonCashAum * avgDailyVol * Math.sqrt(days) * 0.19 * riskFactor
      );
      return {
        mode,
        label,
        liquidationDays: days,
        kappaUrgency: Number((kappaBase * (mode === 'URGENT' ? 2.4 : mode === 'OPTIMAL' ? 1.0 : 0.25)).toFixed(2)),
        expectedImpactUsd: impactUsd,
        expectedImpactBps: impactBps,
        timingRiskVarUsd,
        timingRiskLabel: timingLabel,
        totalShortfallUsd: impactUsd + timingRiskVarUsd,
      };
    };

    const trajectoryProfiles: AlmgrenChrissProfile[] = [
      makeProfile('URGENT', 'Urgent Firesale', urgentDays, 3.65, 0.45, 'Very Low'),
      makeProfile('OPTIMAL', 'Optimal Frontier (sinh)', optimalDays, 1.0, 1.0, 'Balanced'),
      makeProfile('PATIENT', 'Patient TWAP', patientDays, 0.34, 2.65, 'High Risk'),
    ];

    // Generate 21-point normalized curve from t = 0..patientDays (normalized over each mode's horizon)
    const steps = 20;
    const kappaOpt = Math.max(0.45, kappaBase * 8.5);
    const kappaUrg = kappaOpt * 3.1;
    const trajectoryCurve: AlmgrenChrissCurvePoint[] = [];

    for (let i = 0; i <= steps; i++) {
      const s = i / steps; // 0 -> 1 normalized execution progress over active horizon
      const T = optimalDays;
      const t = s * T;

      const sinhUrg = Math.sinh(kappaUrg * (T - t)) / Math.sinh(kappaUrg * T);
      const sinhOpt = Math.sinh(kappaOpt * (T - t)) / Math.sinh(kappaOpt * T);
      const twapLine = 1 - s;

      trajectoryCurve.push({
        step: i,
        day: Number(t.toFixed(2)),
        urgentRemainingPct: Number((Math.max(0, Math.pow(sinhUrg, 1.4)) * 100).toFixed(1)),
        optimalRemainingPct: Number((Math.max(0, sinhOpt) * 100).toFixed(1)),
        twapRemainingPct: Number((Math.max(0, twapLine) * 100).toFixed(1)),
      });
    }

    // Asset-Liability Time-Horizon Matching (ALM Ladder)
    const shockRate = isCollateralRun ? 0.35 : isDepthShock ? 0.28 : 0.2;
    const collateralShockTargetUsd = Math.round(portfolioAumUsd * shockRate);

    const horizonCheckpoints = [
      { label: 'T+1 Day', days: 1, liabilityShare: isCollateralRun ? 0.52 : 0.25 },
      { label: 'T+3 Days', days: 3, liabilityShare: isCollateralRun ? 0.85 : 0.48 },
      { label: 'T+5 Days', days: 5, liabilityShare: 1.0 },
      { label: 'T+10 Days', days: 10, liabilityShare: 1.15 },
      { label: 'T+30 Days', days: 30, liabilityShare: 1.32 },
      { label: '>30 Days', days: 60, liabilityShare: 1.45 },
    ];

    let prevCumAsset = 0;
    let prevCumLiab = 0;
    const almLadder: AlmMaturityBucket[] = horizonCheckpoints.map((cp) => {
      const cumAsset = holdings.reduce((sum, h) => {
        if (h.daysToLiquidate <= 0) return sum + h.notionalUsd;
        const fractionCleared = Math.min(1, cp.days / Math.max(h.daysToLiquidate, 0.05));
        return sum + h.notionalUsd * fractionCleared;
      }, 0);
      const cumLiab = Math.round(collateralShockTargetUsd * cp.liabilityShare);
      const inflow = Math.max(0, Math.round(cumAsset - prevCumAsset));
      const outflow = Math.max(0, Math.round(cumLiab - prevCumLiab));
      prevCumAsset = cumAsset;
      prevCumLiab = cumLiab;

      return {
        bucketLabel: cp.label,
        horizonDays: cp.days,
        assetInflowUsd: inflow,
        liabilityOutflowUsd: outflow,
        cumulativeAssetUsd: Math.round(cumAsset),
        cumulativeLiabilityUsd: cumLiab,
        netLiquidityGapUsd: Math.round(cumAsset - cumLiab),
        coverageRatioPct: cumLiab > 0 ? Number(((cumAsset / cumLiab) * 100).toFixed(1)) : 999,
      };
    });

    const t2dAssets = holdings.reduce((sum, h) => {
      const frac = h.daysToLiquidate <= 0 ? 1 : Math.min(1, 2.0 / Math.max(h.daysToLiquidate, 0.05));
      return sum + h.notionalUsd * frac;
    }, 0);
    const lcr48hPct =
      collateralShockTargetUsd > 0
        ? Number(((t2dAssets / collateralShockTargetUsd) * 100).toFixed(1))
        : 100;

    // Pecking-Order Waterfall for 48h Run-on-Collateral demand (35% of AUM or active shock target)
    let remainingNeed = collateralShockTargetUsd;
    const waterfallPlan: WaterfallLiquidationStep[] = [];
    const sortedForWaterfall = [...holdings].sort((a, b) => a.peckingOrderRank - b.peckingOrderRank);

    for (const h of sortedForWaterfall) {
      if (remainingNeed <= 0 || h.notionalUsd <= 0) continue;
      // Within 48h, max extractable without fire-selling beyond 2 days ADV cap (except cash/T-bills)
      const max48hExtractable =
        h.assetClass === 'CASH_EQUIV'
          ? h.notionalUsd
          : Math.min(h.notionalUsd, h.effectiveAdvUsd * capFraction * 2);

      if (max48hExtractable <= 0) continue;
      const drawn = Math.min(remainingNeed, Math.round(max48hExtractable));
      if (drawn <= 0) continue;

      waterfallPlan.push({
        rank: waterfallPlan.length + 1,
        assetId: h.id,
        symbol: h.symbol,
        tier: h.tier,
        drawnUsd: drawn,
        remainingHoldingUsd: Math.max(0, h.notionalUsd - drawn),
        estImpactBps: h.expectedImpactBps,
        estImpactCostUsd: Math.round((drawn * h.expectedImpactBps) / 10_000),
      });
      remainingNeed -= drawn;
    }

    return {
      portfolioAumUsd,
      advCapPct: this.advCapPct,
      riskAversionLambda: this.riskAversionLambda,
      stressRegime: this.stressRegime,
      selectedTrajectoryMode: this.selectedTrajectoryMode,
      weightedTimeToLiquidateDays,
      weightedImpactBps,
      lcr48hPct,
      collateralShockTargetUsd,
      holdings,
      horizonBuckets,
      trajectoryProfiles,
      trajectoryCurve,
      almLadder,
      waterfallPlan,
      auditLog: [...this.auditLog],
      lastUpdated: new Date().toISOString(),
    };
  }
}

export const aladdinLiquidityService = new AladdinLiquidityService();
