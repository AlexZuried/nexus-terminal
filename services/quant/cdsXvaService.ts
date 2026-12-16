import { 
  CdsXvaState, 
  CounterpartyCreditEntity, 
  CreditDefaultSwapContract, 
  XvaValuationSummary, 
  ExposureProfilePoint 
} from '../../types';
import { soundService } from '../system/soundService';

export class CdsXvaService {
  private state: CdsXvaState;
  private listeners: Array<(state: CdsXvaState) => void> = [];

  constructor() {
    this.state = this.getInitialState();
    this.startLiveSpreadSimulation();
  }

  private getInitialState(): CdsXvaState {
    const counterparties: CounterpartyCreditEntity[] = [
      {
        id: 'wintermute',
        name: 'Wintermute Trading Ltd',
        ticker: 'WNT-LON',
        creditRating: 'A',
        oneYearDefaultProbPct: 0.95,
        recoveryRatePct: 45,
        cdsSpreadBps: 165,
        hazardRatePct: 3.00,
        totalExposureUsd: 14500000,
        creditLimitUsd: 25000000,
        collateralHeldUsd: 8200000,
        isNettingActive: true
      },
      {
        id: 'galaxy',
        name: 'Galaxy Digital Prime',
        ticker: 'GLXY-TOR',
        creditRating: 'AA+',
        oneYearDefaultProbPct: 0.45,
        recoveryRatePct: 50,
        cdsSpreadBps: 88,
        hazardRatePct: 1.76,
        totalExposureUsd: 22800000,
        creditLimitUsd: 40000000,
        collateralHeldUsd: 16400000,
        isNettingActive: true
      },
      {
        id: 'binance_prime',
        name: 'Binance Institutional Custody',
        ticker: 'BNB-CUST',
        creditRating: 'BBB',
        oneYearDefaultProbPct: 1.80,
        recoveryRatePct: 40,
        cdsSpreadBps: 295,
        hazardRatePct: 4.92,
        totalExposureUsd: 38200000,
        creditLimitUsd: 50000000,
        collateralHeldUsd: 21500000,
        isNettingActive: true
      },
      {
        id: 'coinbase_custody',
        name: 'Coinbase Custody Trust Co',
        ticker: 'COIN-DEL',
        creditRating: 'AAA',
        oneYearDefaultProbPct: 0.22,
        recoveryRatePct: 60,
        cdsSpreadBps: 52,
        hazardRatePct: 1.30,
        totalExposureUsd: 31000000,
        creditLimitUsd: 60000000,
        collateralHeldUsd: 24000000,
        isNettingActive: true
      },
      {
        id: 'tether_reserve',
        name: 'Tether Holdings / Cantor Reserve',
        ticker: 'USDT-RES',
        creditRating: 'BB+',
        oneYearDefaultProbPct: 3.40,
        recoveryRatePct: 35,
        cdsSpreadBps: 480,
        hazardRatePct: 7.38,
        totalExposureUsd: 19400000,
        creditLimitUsd: 25000000,
        collateralHeldUsd: 9800000,
        isNettingActive: false
      }
    ];

    const activeCdsContracts: CreditDefaultSwapContract[] = [
      {
        id: 'cds-bnb-hedge-1',
        counterpartyId: 'binance_prime',
        counterpartyName: 'Binance Institutional Custody',
        notionalUsd: 15000000,
        side: 'BUY_PROTECTION',
        standardCouponBps: 100,
        runningSpreadBps: 295,
        upfrontFeeUsd: 248000,
        tenorYears: 2,
        maturityDate: '2028-09-30',
        markToMarketUsd: 315400,
        status: 'ACTIVE',
        createdAt: Date.now() - 60 * 86400000
      },
      {
        id: 'cds-usdt-cover-2',
        counterpartyId: 'tether_reserve',
        counterpartyName: 'Tether Holdings / Cantor Reserve',
        notionalUsd: 10000000,
        side: 'BUY_PROTECTION',
        standardCouponBps: 500,
        runningSpreadBps: 480,
        upfrontFeeUsd: -18500,
        tenorYears: 1,
        maturityDate: '2027-09-30',
        markToMarketUsd: 42100,
        status: 'ACTIVE',
        createdAt: Date.now() - 35 * 86400000
      },
      {
        id: 'cds-coinbase-sell-3',
        counterpartyId: 'coinbase_custody',
        counterpartyName: 'Coinbase Custody Trust Co',
        notionalUsd: 20000000,
        side: 'SELL_PROTECTION',
        standardCouponBps: 100,
        runningSpreadBps: 52,
        upfrontFeeUsd: 84000,
        tenorYears: 3,
        maturityDate: '2029-09-30',
        markToMarketUsd: 112500,
        status: 'ACTIVE',
        createdAt: Date.now() - 90 * 86400000
      }
    ];

    const exposureProfile = this.generateExposureProfile(125900000);

    const xvaSummary: XvaValuationSummary = {
      portfolioNotionalUsd: 125900000,
      cvaUsd: -412800,
      dvaUsd: 198400,
      fvaUsd: -145200,
      mvaUsd: -88600,
      kvaUsd: -64100,
      netBilateralXvaUsd: -512300
    };

    const totalProtectionBoughtUsd = activeCdsContracts
      .filter(c => c.side === 'BUY_PROTECTION')
      .reduce((a, b) => a + b.notionalUsd, 0);

    const totalProtectionSoldUsd = activeCdsContracts
      .filter(c => c.side === 'SELL_PROTECTION')
      .reduce((a, b) => a + b.notionalUsd, 0);

    const totalNetExposure = counterparties.reduce((a, b) => a + (b.totalExposureUsd - b.collateralHeldUsd), 0);
    const netCreditRiskCoveragePct = totalNetExposure > 0 
      ? Number(((totalProtectionBoughtUsd / totalNetExposure) * 100).toFixed(1)) 
      : 55.4;

    return {
      counterparties,
      activeCdsContracts,
      xvaSummary,
      exposureProfile,
      selectedCounterpartyId: 'wintermute',
      totalProtectionBoughtUsd,
      totalProtectionSoldUsd,
      netCreditRiskCoveragePct
    };
  }

  // --- Analytical Calculations ---

  /**
   * Hazard rate calculation from CDS spread: lambda = spread / (1 - R)
   */
  public computeHazardRate(spreadBps: number, recoveryRatePct: number): number {
    const r = recoveryRatePct / 100;
    if (r >= 0.99) return 0;
    return (spreadBps / 10000) / (1 - r);
  }

  /**
   * Cumulative Default Probability: PD(t) = 1 - exp(-lambda * t)
   */
  public computeDefaultProb(hazardRate: number, tYears: number): number {
    return 1 - Math.exp(-hazardRate * tYears);
  }

  /**
   * Upfront fee % on standard coupon:
   * Upfront = (Spread - Coupon) * RPV01
   */
  public computeUpfrontFee(
    notionalUsd: number,
    runningSpreadBps: number,
    couponBps: number,
    hazardRate: number,
    tenorYears: number
  ): number {
    // Risky PV01 approximation: sum e^(-(r + lambda) * t) * dt
    const r = 0.045; // Risk-free rate
    let rpv01 = 0;
    const dt = 0.25; // Quarterly payments
    const steps = tenorYears / dt;
    for (let i = 1; i <= steps; i++) {
      const t = i * dt;
      rpv01 += Math.exp(-(r + hazardRate) * t) * dt;
    }

    const spreadDiffBps = runningSpreadBps - couponBps;
    return notionalUsd * (spreadDiffBps / 10000) * rpv01;
  }

  /**
   * Generates Monte Carlo simulated portfolio exposure profile
   */
  public generateExposureProfile(portfolioNotionalUsd: number): ExposureProfilePoint[] {
    const points: ExposureProfilePoint[] = [];
    const tenors = [
      { t: 0.08, label: '1M' },
      { t: 0.25, label: '3M' },
      { t: 0.50, label: '6M' },
      { t: 0.75, label: '9M' },
      { t: 1.00, label: '1Y' },
      { t: 1.50, label: '1.5Y' },
      { t: 2.00, label: '2Y' },
      { t: 3.00, label: '3Y' },
      { t: 4.00, label: '4Y' },
      { t: 5.00, label: '5Y' }
    ];

    const vol = 0.38;
    const baseEE = portfolioNotionalUsd * 0.12;

    tenors.forEach(tenor => {
      // Diffusion expansion peaking at 1.5Y then contracting due to trade amortizations
      const diffusion = Math.sqrt(tenor.t) * Math.exp(-tenor.t * 0.25);
      const ee = baseEE * (1 + diffusion * 1.2);
      const pfe95 = ee * (1 + 1.645 * vol * Math.sqrt(tenor.t));
      const pfe99 = ee * (1 + 2.326 * vol * Math.sqrt(tenor.t));
      const epe = ee * 1.08;
      const pd = (1 - Math.exp(-0.028 * tenor.t)) * 100;

      points.push({
        timeYears: tenor.t,
        monthLabel: tenor.label,
        expectedExposureUsd: Math.round(ee),
        potentialFutureExposure95Usd: Math.round(pfe95),
        potentialFutureExposure99Usd: Math.round(pfe99),
        expectedPositiveExposureUsd: Math.round(epe),
        defaultProbabilityCumulativePct: Number(pd.toFixed(2))
      });
    });

    return points;
  }

  // --- Actions & Mutations ---

  public createCdsContract(
    counterpartyId: string,
    notionalUsd: number,
    side: 'BUY_PROTECTION' | 'SELL_PROTECTION',
    couponBps: 100 | 500,
    tenorYears: number
  ): CreditDefaultSwapContract {
    const cp = this.state.counterparties.find(c => c.id === counterpartyId) || this.state.counterparties[0];
    const hazardRate = this.computeHazardRate(cp.cdsSpreadBps, cp.recoveryRatePct);
    const upfrontFeeUsd = this.computeUpfrontFee(notionalUsd, cp.cdsSpreadBps, couponBps, hazardRate, tenorYears);

    const maturityDate = new Date(Date.now() + tenorYears * 365 * 86400000).toISOString().split('T')[0];

    const newContract: CreditDefaultSwapContract = {
      id: `cds-${cp.id}-${Date.now().toString(36)}`,
      counterpartyId: cp.id,
      counterpartyName: cp.name,
      notionalUsd,
      side,
      standardCouponBps: couponBps,
      runningSpreadBps: cp.cdsSpreadBps,
      upfrontFeeUsd: Math.round(upfrontFeeUsd),
      tenorYears,
      maturityDate,
      markToMarketUsd: Math.round(upfrontFeeUsd * 0.95),
      status: 'ACTIVE',
      createdAt: Date.now()
    };

    this.state.activeCdsContracts.unshift(newContract);
    this.recalculateTotals();
    soundService.playOrderPlaced();
    this.notify();
    return newContract;
  }

  public terminateCdsContract(contractId: string): void {
    const idx = this.state.activeCdsContracts.findIndex(c => c.id === contractId);
    if (idx === -1) return;

    this.state.activeCdsContracts.splice(idx, 1);
    soundService.playCancel();
    this.recalculateTotals();
    this.notify();
  }

  public stressTestCreditShock(counterpartyId: string, spreadShockBps: number): void {
    const cp = this.state.counterparties.find(c => c.id === counterpartyId);
    if (!cp) return;

    cp.cdsSpreadBps = Math.max(20, cp.cdsSpreadBps + spreadShockBps);
    cp.hazardRatePct = Number((this.computeHazardRate(cp.cdsSpreadBps, cp.recoveryRatePct) * 100).toFixed(2));
    cp.oneYearDefaultProbPct = Number((this.computeDefaultProb(cp.hazardRatePct / 100, 1) * 100).toFixed(2));

    // Update ratings based on spread
    if (cp.cdsSpreadBps < 70) cp.creditRating = 'AAA';
    else if (cp.cdsSpreadBps < 120) cp.creditRating = 'AA+';
    else if (cp.cdsSpreadBps < 200) cp.creditRating = 'A';
    else if (cp.cdsSpreadBps < 320) cp.creditRating = 'BBB';
    else if (cp.cdsSpreadBps < 450) cp.creditRating = 'BB+';
    else if (cp.cdsSpreadBps < 600) cp.creditRating = 'B';
    else cp.creditRating = 'CCC';

    soundService.playClick();
    this.recalculateTotals();
    this.notify();
  }

  public toggleNetting(counterpartyId: string): void {
    const cp = this.state.counterparties.find(c => c.id === counterpartyId);
    if (!cp) return;

    cp.isNettingActive = !cp.isNettingActive;
    soundService.playClick();
    this.recalculateTotals();
    this.notify();
  }

  public selectCounterparty(counterpartyId: string): void {
    this.state.selectedCounterpartyId = counterpartyId;
    this.notify();
  }

  private recalculateTotals(): void {
    this.state.totalProtectionBoughtUsd = this.state.activeCdsContracts
      .filter(c => c.side === 'BUY_PROTECTION')
      .reduce((a, b) => a + b.notionalUsd, 0);

    this.state.totalProtectionSoldUsd = this.state.activeCdsContracts
      .filter(c => c.side === 'SELL_PROTECTION')
      .reduce((a, b) => a + b.notionalUsd, 0);

    // Recompute CVA dynamically based on weighted counterparty spreads
    const uncollateralizedTotal = this.state.counterparties.reduce((a, b) => a + Math.max(0, b.totalExposureUsd - b.collateralHeldUsd), 0);
    const weightedSpread = this.state.counterparties.reduce((a, b) => a + (b.cdsSpreadBps * b.totalExposureUsd), 0) / (uncollateralizedTotal || 1);

    this.state.xvaSummary.cvaUsd = -Math.round(uncollateralizedTotal * (weightedSpread / 10000) * 0.85);
    this.state.xvaSummary.dvaUsd = Math.round(uncollateralizedTotal * 0.0042);
    this.state.xvaSummary.netBilateralXvaUsd = Math.round(
      this.state.xvaSummary.cvaUsd +
      this.state.xvaSummary.dvaUsd +
      this.state.xvaSummary.fvaUsd +
      this.state.xvaSummary.mvaUsd +
      this.state.xvaSummary.kvaUsd
    );

    this.state.netCreditRiskCoveragePct = uncollateralizedTotal > 0
      ? Number(((this.state.totalProtectionBoughtUsd / uncollateralizedTotal) * 100).toFixed(1))
      : 60.0;
  }

  // --- Real-time Credit Jitter Simulation ---
  private startLiveSpreadSimulation(): void {
    setInterval(() => {
      if (this.listeners.length === 0) return;
      let changed = false;

      this.state.counterparties.forEach(cp => {
        const drift = (Math.random() - 0.49) * 2.5; // Natural spread jitter
        cp.cdsSpreadBps = Math.max(25, Math.round(cp.cdsSpreadBps + drift));
        cp.hazardRatePct = Number((this.computeHazardRate(cp.cdsSpreadBps, cp.recoveryRatePct) * 100).toFixed(2));
        cp.oneYearDefaultProbPct = Number((this.computeDefaultProb(cp.hazardRatePct / 100, 1) * 100).toFixed(2));
        changed = true;
      });

      // Update active CDS mark-to-market
      this.state.activeCdsContracts.forEach(contract => {
        const cp = this.state.counterparties.find(c => c.id === contract.counterpartyId);
        if (!cp) return;

        const currentUpfront = this.computeUpfrontFee(
          contract.notionalUsd,
          cp.cdsSpreadBps,
          contract.standardCouponBps,
          cp.hazardRatePct / 100,
          contract.tenorYears
        );

        contract.runningSpreadBps = cp.cdsSpreadBps;
        contract.markToMarketUsd = contract.side === 'BUY_PROTECTION'
          ? Math.round(currentUpfront)
          : -Math.round(currentUpfront);
      });

      if (changed) {
        this.recalculateTotals();
        this.notify();
      }
    }, 3000);
  }

  public getState(): CdsXvaState {
    return this.state;
  }

  public subscribe(listener: (state: CdsXvaState) => void): () => void {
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

export const cdsXvaService = new CdsXvaService();
