import { 
  FixedIncomeIrsState, 
  StakingAssetYield, 
  PtYtTokenPair, 
  InterestRateSwapContract, 
  NelsonSiegelParams, 
  YieldCurvePoint 
} from '../../types';
import { soundService } from '../system/soundService';

export class FixedIncomeIrsService {
  private state: FixedIncomeIrsState;
  private listeners: Array<(state: FixedIncomeIrsState) => void> = [];

  constructor() {
    this.state = this.getInitialState();
    this.startAccrualEngine();
  }

  private getInitialState(): FixedIncomeIrsState {
    const nelsonSiegelParams: Record<string, NelsonSiegelParams> = {
      ETH: { beta0: 4.8, beta1: -1.6, beta2: 2.1, tau: 0.8 },
      SOL: { beta0: 8.2, beta1: -1.4, beta2: 3.5, tau: 0.6 },
      USDE: { beta0: 16.5, beta1: -4.2, beta2: 5.8, tau: 0.5 },
      SDAI: { beta0: 5.5, beta1: -0.8, beta2: 1.2, tau: 1.0 }
    };

    const assets: StakingAssetYield[] = [
      {
        asset: 'ETH',
        name: 'Ethereum PoS / stETH Liquid Staking',
        currentApyPct: 3.45,
        floatingRatePct: 3.45,
        fixedParRatePct: 3.92,
        tvlLockedUsd: 28500000000,
        validatorQueueDays: 4.2,
        curvePoints: this.computeNelsonSiegelCurve(nelsonSiegelParams.ETH)
      },
      {
        asset: 'SOL',
        name: 'Solana PoS / JitoSOL MEV Boosted',
        currentApyPct: 7.20,
        floatingRatePct: 7.20,
        fixedParRatePct: 7.85,
        tvlLockedUsd: 4200000000,
        validatorQueueDays: 2.0,
        curvePoints: this.computeNelsonSiegelCurve(nelsonSiegelParams.SOL)
      },
      {
        asset: 'USDE',
        name: 'Ethena Synthetic Dollar / sUSDe Carry',
        currentApyPct: 14.80,
        floatingRatePct: 14.80,
        fixedParRatePct: 15.60,
        tvlLockedUsd: 3100000000,
        validatorQueueDays: 7.0,
        curvePoints: this.computeNelsonSiegelCurve(nelsonSiegelParams.USDE)
      },
      {
        asset: 'SDAI',
        name: 'Maker / Sky DSR US Treasury Vault',
        currentApyPct: 5.00,
        floatingRatePct: 5.00,
        fixedParRatePct: 5.25,
        tvlLockedUsd: 1450000000,
        validatorQueueDays: 0.5,
        curvePoints: this.computeNelsonSiegelCurve(nelsonSiegelParams.SDAI)
      }
    ];

    const ptYtPairs: PtYtTokenPair[] = [
      {
        id: 'pt-yt-steth-dec26',
        baseAsset: 'stETH',
        maturityDate: '2026-12-31',
        daysToMaturity: 91,
        ptPrice: 0.9905, // 0.9905 ETH
        ytPrice: 0.0095, // 0.0095 ETH
        impliedFixedApyPct: 3.88,
        currentUnderlyingApyPct: 3.45,
        ptDiscountPct: 0.95,
        durationYears: 0.24,
        convexity: 0.06,
        poolLiquidityUsd: 142000000
      },
      {
        id: 'pt-yt-susde-dec26',
        baseAsset: 'sUSDe',
        maturityDate: '2026-12-31',
        daysToMaturity: 91,
        ptPrice: 0.9642, // $0.9642 per sUSDe
        ytPrice: 0.0358,
        impliedFixedApyPct: 15.42,
        currentUnderlyingApyPct: 14.80,
        ptDiscountPct: 3.58,
        durationYears: 0.22,
        convexity: 0.05,
        poolLiquidityUsd: 88500000
      },
      {
        id: 'pt-yt-jitosol-mar27',
        baseAsset: 'JitoSOL',
        maturityDate: '2027-03-31',
        daysToMaturity: 181,
        ptPrice: 0.9630, // 0.9630 SOL
        ytPrice: 0.0370,
        impliedFixedApyPct: 7.74,
        currentUnderlyingApyPct: 7.20,
        ptDiscountPct: 3.70,
        durationYears: 0.46,
        convexity: 0.22,
        poolLiquidityUsd: 39400000
      }
    ];

    const activeSwaps: InterestRateSwapContract[] = [
      {
        id: 'irs-steth-macro-1',
        notionalUsd: 5000000,
        asset: 'ETH',
        swapType: 'PAY_FIXED_RECEIVE_FLOATING',
        fixedRatePct: 3.30,
        currentFloatingRatePct: 3.45,
        tenorDays: 180,
        daysRemaining: 134,
        accruedNetInterestUsd: 18240.50,
        markToMarketPnlUsd: 24500.00,
        dv01Usd: 215.00,
        counterparty: 'Wintermute Capital',
        status: 'ACTIVE',
        createdAt: Date.now() - 46 * 86400000
      },
      {
        id: 'irs-susde-hedge-2',
        notionalUsd: 10000000,
        asset: 'USDE',
        swapType: 'RECEIVE_FIXED_PAY_FLOATING',
        fixedRatePct: 15.80,
        currentFloatingRatePct: 14.80,
        tenorDays: 90,
        daysRemaining: 48,
        accruedNetInterestUsd: 115200.00,
        markToMarketPnlUsd: 84300.00,
        dv01Usd: 380.00,
        counterparty: 'Galaxy Digital Prime',
        status: 'ACTIVE',
        createdAt: Date.now() - 42 * 86400000
      },
      {
        id: 'irs-sol-lock-3',
        notionalUsd: 2500000,
        asset: 'SOL',
        swapType: 'RECEIVE_FIXED_PAY_FLOATING',
        fixedRatePct: 8.10,
        currentFloatingRatePct: 7.20,
        tenorDays: 120,
        daysRemaining: 92,
        accruedNetInterestUsd: 22150.00,
        markToMarketPnlUsd: 16800.00,
        dv01Usd: 110.00,
        counterparty: 'Jump Trading Liquidity',
        status: 'ACTIVE',
        createdAt: Date.now() - 28 * 86400000
      }
    ];

    const totalNotionalSwappedUsd = activeSwaps.reduce((acc, s) => acc + s.notionalUsd, 0);
    const totalAccruedYieldUsd = activeSwaps.reduce((acc, s) => acc + s.accruedNetInterestUsd, 0);
    const netFloatingRateDeltaUsd = activeSwaps.reduce((acc, s) => {
      return s.swapType === 'PAY_FIXED_RECEIVE_FLOATING' ? acc + s.notionalUsd : acc - s.notionalUsd;
    }, 0);
    const blendedFixedApyPct = 7.42;

    return {
      selectedAsset: 'ETH',
      assets,
      ptYtPairs,
      activeSwaps,
      nelsonSiegelParams,
      totalNotionalSwappedUsd,
      netFloatingRateDeltaUsd,
      totalAccruedYieldUsd,
      blendedFixedApyPct
    };
  }

  // --- Nelson-Siegel Parametric Curve Engine ---

  /**
   * y(t) = beta0 + beta1 * ((1 - e^(-t/tau)) / (t/tau)) + beta2 * ((1 - e^(-t/tau)) / (t/tau) - e^(-t/tau))
   */
  public computeNelsonSiegelYield(tYears: number, params: NelsonSiegelParams): number {
    if (tYears <= 0.0001) return params.beta0 + params.beta1;
    const factor = tYears / params.tau;
    const expTerm = Math.exp(-factor);
    const term1 = (1 - expTerm) / factor;
    const term2 = term1 - expTerm;
    return params.beta0 + (params.beta1 * term1) + (params.beta2 * term2);
  }

  /**
   * Instantaneous Forward Rate f(t) = beta0 + beta1 * exp(-t/tau) + beta2 * (t/tau) * exp(-t/tau)
   */
  public computeForwardRate(tYears: number, params: NelsonSiegelParams): number {
    const factor = tYears / params.tau;
    const expTerm = Math.exp(-factor);
    return params.beta0 + (params.beta1 * expTerm) + (params.beta2 * factor * expTerm);
  }

  /**
   * Discount Factor P(0, t) = exp(-y(t) * t)
   */
  public computeDiscountFactor(tYears: number, yieldPct: number): number {
    return Math.exp(-(yieldPct / 100) * tYears);
  }

  public computeNelsonSiegelCurve(params: NelsonSiegelParams): YieldCurvePoint[] {
    const tenors = [
      { label: '1M', days: 30, t: 30 / 365 },
      { label: '3M', days: 90, t: 90 / 365 },
      { label: '6M', days: 180, t: 180 / 365 },
      { label: '1Y', days: 365, t: 1.0 },
      { label: '2Y', days: 730, t: 2.0 },
      { label: '3Y', days: 1095, t: 3.0 }
    ];

    return tenors.map(tenor => {
      const spotRatePct = Number(this.computeNelsonSiegelYield(tenor.t, params).toFixed(3));
      const forwardRatePct = Number(this.computeForwardRate(tenor.t, params).toFixed(3));
      const discountFactor = Number(this.computeDiscountFactor(tenor.t, spotRatePct).toFixed(4));

      return {
        tenor: tenor.label,
        days: tenor.days,
        spotRatePct,
        forwardRatePct,
        discountFactor
      };
    });
  }

  // --- Mark-to-Market & DV01 Calculation ---

  public computeSwapMtM(
    notionalUsd: number, 
    swapType: 'PAY_FIXED_RECEIVE_FLOATING' | 'RECEIVE_FIXED_PAY_FLOATING', 
    fixedRatePct: number, 
    floatingRatePct: number, 
    remainingDays: number
  ): { mtmUsd: number; dv01Usd: number } {
    const tYears = remainingDays / 365;
    const rateDiff = swapType === 'PAY_FIXED_RECEIVE_FLOATING'
      ? (floatingRatePct - fixedRatePct)
      : (fixedRatePct - floatingRatePct);

    const df = Math.exp(-(floatingRatePct / 100) * (tYears / 2)); // Approximate mid-period discount
    const mtmUsd = notionalUsd * (rateDiff / 100) * tYears * df;
    const dv01Usd = notionalUsd * 0.0001 * tYears * df;

    return {
      mtmUsd: Number(mtmUsd.toFixed(2)),
      dv01Usd: Number(dv01Usd.toFixed(2))
    };
  }

  // --- Actions & Mutations ---

  public createSwap(
    asset: string,
    notionalUsd: number,
    swapType: 'PAY_FIXED_RECEIVE_FLOATING' | 'RECEIVE_FIXED_PAY_FLOATING',
    tenorDays: number,
    fixedRatePct: number
  ): InterestRateSwapContract {
    const assetObj = this.state.assets.find(a => a.asset === asset) || this.state.assets[0];
    const { mtmUsd, dv01Usd } = this.computeSwapMtM(
      notionalUsd, 
      swapType, 
      fixedRatePct, 
      assetObj.floatingRatePct, 
      tenorDays
    );

    const newSwap: InterestRateSwapContract = {
      id: `irs-${asset.toLowerCase()}-${Date.now().toString(36)}`,
      notionalUsd,
      asset,
      swapType,
      fixedRatePct,
      currentFloatingRatePct: assetObj.floatingRatePct,
      tenorDays,
      daysRemaining: tenorDays,
      accruedNetInterestUsd: 0,
      markToMarketPnlUsd: mtmUsd,
      dv01Usd,
      counterparty: 'Nexus Primary Dealer Pool',
      status: 'ACTIVE',
      createdAt: Date.now()
    };

    this.state.activeSwaps.unshift(newSwap);
    this.recalculateTotals();
    soundService.playOrderPlaced();
    this.notify();
    return newSwap;
  }

  public closeSwap(swapId: string): void {
    const idx = this.state.activeSwaps.findIndex(s => s.id === swapId);
    if (idx === -1) return;

    this.state.activeSwaps.splice(idx, 1);
    soundService.playCancel();
    this.recalculateTotals();
    this.notify();
  }

  public selectAsset(asset: string): void {
    this.state.selectedAsset = asset;
    this.notify();
  }

  public applyCurveShift(asset: string, shiftType: 'PARALLEL_UP' | 'PARALLEL_DOWN' | 'STEEPENER' | 'FLATTENER' | 'RESET'): void {
    const params = this.state.nelsonSiegelParams[asset];
    if (!params) return;

    if (shiftType === 'PARALLEL_UP') {
      params.beta0 += 0.50; // +50 bps
    } else if (shiftType === 'PARALLEL_DOWN') {
      params.beta0 = Math.max(0.5, params.beta0 - 0.50); // -50 bps
    } else if (shiftType === 'STEEPENER') {
      params.beta1 -= 0.60; // Lower short rate
      params.beta0 += 0.40; // Higher long rate
    } else if (shiftType === 'FLATTENER') {
      params.beta1 += 0.60; // Higher short rate
      params.beta0 = Math.max(1.0, params.beta0 - 0.40); // Lower long rate
    } else if (shiftType === 'RESET') {
      if (asset === 'ETH') {
        params.beta0 = 4.8; params.beta1 = -1.6; params.beta2 = 2.1; params.tau = 0.8;
      } else if (asset === 'SOL') {
        params.beta0 = 8.2; params.beta1 = -1.4; params.beta2 = 3.5; params.tau = 0.6;
      } else if (asset === 'USDE') {
        params.beta0 = 16.5; params.beta1 = -4.2; params.beta2 = 5.8; params.tau = 0.5;
      } else {
        params.beta0 = 5.5; params.beta1 = -0.8; params.beta2 = 1.2; params.tau = 1.0;
      }
    }

    const assetObj = this.state.assets.find(a => a.asset === asset);
    if (assetObj) {
      assetObj.curvePoints = this.computeNelsonSiegelCurve(params);
      assetObj.fixedParRatePct = Number(this.computeNelsonSiegelYield(0.5, params).toFixed(2));
    }

    soundService.playClick();
    this.recalculateTotals();
    this.notify();
  }

  private recalculateTotals(): void {
    this.state.totalNotionalSwappedUsd = this.state.activeSwaps.reduce((acc, s) => acc + s.notionalUsd, 0);
    this.state.totalAccruedYieldUsd = this.state.activeSwaps.reduce((acc, s) => acc + s.accruedNetInterestUsd, 0);
    this.state.netFloatingRateDeltaUsd = this.state.activeSwaps.reduce((acc, s) => {
      return s.swapType === 'PAY_FIXED_RECEIVE_FLOATING' ? acc + s.notionalUsd : acc - s.notionalUsd;
    }, 0);

    if (this.state.activeSwaps.length > 0) {
      const sumRates = this.state.activeSwaps.reduce((acc, s) => acc + (s.fixedRatePct * s.notionalUsd), 0);
      this.state.blendedFixedApyPct = Number((sumRates / this.state.totalNotionalSwappedUsd).toFixed(2));
    }
  }

  // --- Real-time Staking Yield Accrual Tick Loop ---
  private startAccrualEngine(): void {
    setInterval(() => {
      if (this.listeners.length === 0) return;
      let changed = false;

      // Real-time micro-fluctuations in floating staking APY
      this.state.assets.forEach(asset => {
        const drift = (Math.random() - 0.49) * 0.02; // Small natural yield jitter
        asset.floatingRatePct = Number(Math.max(1.0, asset.floatingRatePct + drift).toFixed(2));
        asset.currentApyPct = asset.floatingRatePct;
        changed = true;
      });

      // Update swap accruals and MtM
      this.state.activeSwaps.forEach(swap => {
        const assetObj = this.state.assets.find(a => a.asset === swap.asset);
        if (!assetObj) return;

        swap.currentFloatingRatePct = assetObj.floatingRatePct;
        const rateDiff = swap.swapType === 'PAY_FIXED_RECEIVE_FLOATING'
          ? (swap.currentFloatingRatePct - swap.fixedRatePct)
          : (swap.fixedRatePct - swap.currentFloatingRatePct);

        // Daily accrual slice
        const secondYield = (swap.notionalUsd * (rateDiff / 100)) / (365 * 86400) * 3;
        swap.accruedNetInterestUsd = Number((swap.accruedNetInterestUsd + secondYield).toFixed(2));

        const { mtmUsd } = this.computeSwapMtM(
          swap.notionalUsd,
          swap.swapType,
          swap.fixedRatePct,
          swap.currentFloatingRatePct,
          swap.daysRemaining
        );
        swap.markToMarketPnlUsd = mtmUsd;
      });

      if (changed) {
        this.recalculateTotals();
        this.notify();
      }
    }, 3000);
  }

  public getState(): FixedIncomeIrsState {
    return this.state;
  }

  public subscribe(listener: (state: FixedIncomeIrsState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach(l => l(this.state));
  }
}

export const fixedIncomeIrsService = new FixedIncomeIrsService();
