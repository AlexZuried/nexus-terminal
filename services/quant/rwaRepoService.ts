import { 
  RwaRepoState, 
  RwaAsset, 
  RepoFacilityContract, 
  SovereignYieldCurvePoint 
} from '../../types';
import { soundService } from '../system/soundService';

export class RwaRepoService {
  private state: RwaRepoState;
  private listeners: Array<(state: RwaRepoState) => void> = [];

  constructor() {
    this.state = this.getInitialState();
    this.startLiveSimulation();
  }

  private getInitialState(): RwaRepoState {
    const rwaAssets: RwaAsset[] = [
      {
        id: 'buidl',
        symbol: 'BUIDL',
        name: 'BlackRock USD Institutional Digital Liquidity Fund',
        issuer: 'BlackRock Financial Management / Securitize',
        assetClass: 'US_TREASURY',
        navPriceUsd: 1.0000,
        apyPct: 4.88,
        durationYears: 0.12,
        totalAumUsd: 585000000,
        proofOfReserveStatus: 'VERIFIED_ON_CHAIN',
        custodian: 'BNY Mellon',
        underlyingCollateralUsd: 585250000,
        minTicketUsd: 100000,
        settlementType: 'INSTANT_ATOMIC',
        dailyVolumeUsd: 48500000,
        distributionFrequency: 'DAILY_COMPOUND'
      },
      {
        id: 'ousg',
        symbol: 'OUSG',
        name: 'Ondo Short-Term US Government Bond Fund',
        issuer: 'Ondo Finance / US Treasury Desk',
        assetClass: 'US_TREASURY',
        navPriceUsd: 108.42,
        apyPct: 4.95,
        durationYears: 0.25,
        totalAumUsd: 320000000,
        proofOfReserveStatus: 'VERIFIED_ON_CHAIN',
        custodian: 'Morgan Stanley / StoneX',
        underlyingCollateralUsd: 321500000,
        minTicketUsd: 100000,
        settlementType: 'INSTANT_ATOMIC',
        dailyVolumeUsd: 28400000,
        distributionFrequency: 'DAILY_COMPOUND'
      },
      {
        id: 'usdy',
        symbol: 'USDY',
        name: 'Ondo US Dollar Yield Token (Senior Secured)',
        issuer: 'Ondo Finance DAC',
        assetClass: 'US_TREASURY',
        navPriceUsd: 1.0540,
        apyPct: 5.10,
        durationYears: 0.18,
        totalAumUsd: 410000000,
        proofOfReserveStatus: 'VERIFIED_ON_CHAIN',
        custodian: 'First Citizens Bank & Trust',
        underlyingCollateralUsd: 412000000,
        minTicketUsd: 500,
        settlementType: 'INSTANT_ATOMIC',
        dailyVolumeUsd: 19500000,
        distributionFrequency: 'DAILY_COMPOUND'
      },
      {
        id: 'tbill',
        symbol: 'TBILL',
        name: 'OpenEden US Treasury T-Bill Vault',
        issuer: 'OpenEden Digital Securities',
        assetClass: 'US_TREASURY',
        navPriceUsd: 1.0620,
        apyPct: 4.92,
        durationYears: 0.08,
        totalAumUsd: 145000000,
        proofOfReserveStatus: 'VERIFIED_ON_CHAIN',
        custodian: 'State Street Global Markets',
        underlyingCollateralUsd: 146100000,
        minTicketUsd: 10000,
        settlementType: 'T_PLUS_1_FEDWIRE',
        dailyVolumeUsd: 12200000,
        distributionFrequency: 'DAILY_COMPOUND'
      },
      {
        id: 'cf_credit',
        symbol: 'CF-CREDIT',
        name: 'Centrifuge Prime Trade Finance & Senior Secured Debt',
        issuer: 'Centrifuge Prime Protocol',
        assetClass: 'PRIVATE_CREDIT',
        navPriceUsd: 1.1420,
        apyPct: 8.75,
        durationYears: 0.85,
        totalAumUsd: 95000000,
        proofOfReserveStatus: 'ATTESTED',
        custodian: 'Wilmington Trust',
        underlyingCollateralUsd: 98400000,
        minTicketUsd: 50000,
        settlementType: 'T_PLUS_1_FEDWIRE',
        dailyVolumeUsd: 4800000,
        distributionFrequency: 'MONTHLY_PAYOUT'
      }
    ];

    const activeRepoFacilities: RepoFacilityContract[] = [
      {
        id: 'REPO-2026-081',
        counterparty: 'Galaxy Digital Prime Services',
        direction: 'BORROW_CASH_REPO',
        collateralAsset: 'BUIDL',
        collateralQuantity: 25000000,
        collateralNotionalUsd: 25000000,
        cashPrincipalUsd: 24250000,
        haircutPct: 3.0,
        repoRatePct: 5.05,
        sofrSpreadBps: 25,
        tenorDays: 7,
        daysRemaining: 4,
        accruedInterestUsd: 13615.50,
        marginHealthPct: 102.8,
        triPartyAgent: 'BNY Mellon Tri-Party Desk',
        status: 'ACTIVE',
        startDate: '2026-09-28',
        maturityDate: '2026-10-05'
      },
      {
        id: 'REPO-2026-094',
        counterparty: 'FalconX Institutional Liquidity',
        direction: 'LEND_CASH_REVERSE_REPO',
        collateralAsset: 'OUSG',
        collateralQuantity: 147574.2,
        collateralNotionalUsd: 16000000,
        cashPrincipalUsd: 15360000,
        haircutPct: 4.0,
        repoRatePct: 5.12,
        sofrSpreadBps: 32,
        tenorDays: 30,
        daysRemaining: 18,
        accruedInterestUsd: 26214.40,
        marginHealthPct: 104.1,
        triPartyAgent: 'J.P. Morgan Tri-Party Repo Gateway',
        status: 'ACTIVE',
        startDate: '2026-09-20',
        maturityDate: '2026-10-20'
      },
      {
        id: 'REPO-2026-102',
        counterparty: 'Wintermute Trading Ltd',
        direction: 'BORROW_CASH_REPO',
        collateralAsset: 'BTC (Institutional Wrapped)',
        collateralQuantity: 200.0,
        collateralNotionalUsd: 18284000,
        cashPrincipalUsd: 14627200,
        haircutPct: 20.0,
        repoRatePct: 6.25,
        sofrSpreadBps: 145,
        tenorDays: 14,
        daysRemaining: 9,
        accruedInterestUsd: 12697.22,
        marginHealthPct: 124.8,
        triPartyAgent: 'Copper ClearLoop Custody',
        status: 'ACTIVE',
        startDate: '2026-09-27',
        maturityDate: '2026-10-11'
      }
    ];

    const yieldCurve: SovereignYieldCurvePoint[] = [
      { tenor: 'ON', days: 1, sofrBenchmarkRatePct: 4.80, tokenizedTreasuryYieldPct: 4.85, spreadBps: 5 },
      { tenor: '1M', days: 30, sofrBenchmarkRatePct: 4.82, tokenizedTreasuryYieldPct: 4.90, spreadBps: 8 },
      { tenor: '3M', days: 90, sofrBenchmarkRatePct: 4.85, tokenizedTreasuryYieldPct: 4.95, spreadBps: 10 },
      { tenor: '6M', days: 180, sofrBenchmarkRatePct: 4.78, tokenizedTreasuryYieldPct: 4.92, spreadBps: 14 },
      { tenor: '1Y', days: 365, sofrBenchmarkRatePct: 4.65, tokenizedTreasuryYieldPct: 4.88, spreadBps: 23 },
      { tenor: '2Y', days: 730, sofrBenchmarkRatePct: 4.45, tokenizedTreasuryYieldPct: 4.75, spreadBps: 30 }
    ];

    return {
      rwaAssets,
      activeRepoFacilities,
      yieldCurve,
      selectedAssetId: 'buidl',
      selectedRepoId: 'REPO-2026-081',
      totalRwaHoldingsUsd: 41000000,
      totalRepoLentUsd: 15360000,
      totalRepoBorrowedUsd: 38877200,
      dailyYieldAccruedUsd: 5540.25,
      blendedRwaApyPct: 4.98,
      overnightSofrRatePct: 4.80
    };
  }

  public getState(): RwaRepoState {
    return this.state;
  }

  public subscribe(listener: (state: RwaRepoState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach(l => l(this.state));
  }

  public selectAsset(id: string): void {
    this.state.selectedAssetId = id;
    this.notify();
  }

  public selectRepo(id: string): void {
    this.state.selectedRepoId = id;
    this.notify();
  }

  // --- Analytical Calculations ---

  /**
   * Calculates cash available to borrow under a given haircut
   */
  public computeRepoCashPrincipal(collateralNotionalUsd: number, haircutPct: number): number {
    return collateralNotionalUsd * (1 - haircutPct / 100);
  }

  /**
   * Calculates total financing interest over tenor
   */
  public computeRepoInterest(principalUsd: number, repoRatePct: number, tenorDays: number): number {
    return principalUsd * (repoRatePct / 100) * (tenorDays / 360);
  }

  /**
   * Executes a primary subscription (Mint) or redemption of RWA tokenized Treasuries
   */
  public executeSubscription(assetId: string, action: 'MINT' | 'REDEEM', amountUsd: number): boolean {
    const asset = this.state.rwaAssets.find(a => a.id === assetId);
    if (!asset || amountUsd < asset.minTicketUsd) return false;

    if (action === 'MINT') {
      this.state.totalRwaHoldingsUsd += amountUsd;
      asset.totalAumUsd += amountUsd;
      asset.underlyingCollateralUsd += amountUsd;
      soundService.playOrderPlaced();
    } else {
      if (amountUsd > this.state.totalRwaHoldingsUsd) return false;
      this.state.totalRwaHoldingsUsd -= amountUsd;
      asset.totalAumUsd -= amountUsd;
      asset.underlyingCollateralUsd -= amountUsd;
      soundService.playCancel();
    }

    this.recomputePortfolioTotals();
    this.notify();
    return true;
  }

  /**
   * Enters a new Bilateral Tri-Party Repo Agreement
   */
  public executeRepoContract(params: {
    counterparty: string;
    direction: 'BORROW_CASH_REPO' | 'LEND_CASH_REVERSE_REPO';
    collateralAsset: string;
    collateralNotionalUsd: number;
    haircutPct: number;
    tenorDays: number;
    sofrSpreadBps: number;
    triPartyAgent: string;
  }): RepoFacilityContract {
    const repoRatePct = Number((this.state.overnightSofrRatePct + params.sofrSpreadBps / 100).toFixed(2));
    const cashPrincipalUsd = Number(this.computeRepoCashPrincipal(params.collateralNotionalUsd, params.haircutPct).toFixed(2));
    
    const newRepo: RepoFacilityContract = {
      id: `REPO-${Date.now().toString(36).toUpperCase()}`,
      counterparty: params.counterparty,
      direction: params.direction,
      collateralAsset: params.collateralAsset,
      collateralQuantity: params.collateralNotionalUsd / 1.0,
      collateralNotionalUsd: params.collateralNotionalUsd,
      cashPrincipalUsd,
      haircutPct: params.haircutPct,
      repoRatePct,
      sofrSpreadBps: params.sofrSpreadBps,
      tenorDays: params.tenorDays,
      daysRemaining: params.tenorDays,
      accruedInterestUsd: 0,
      marginHealthPct: Number(((params.collateralNotionalUsd * (1 - params.haircutPct / 100)) / cashPrincipalUsd * 100).toFixed(1)),
      triPartyAgent: params.triPartyAgent,
      status: 'ACTIVE',
      startDate: new Date().toISOString().split('T')[0],
      maturityDate: new Date(Date.now() + params.tenorDays * 86400000).toISOString().split('T')[0]
    };

    this.state.activeRepoFacilities.unshift(newRepo);
    if (params.direction === 'BORROW_CASH_REPO') {
      this.state.totalRepoBorrowedUsd += cashPrincipalUsd;
    } else {
      this.state.totalRepoLentUsd += cashPrincipalUsd;
    }

    this.recomputePortfolioTotals();
    soundService.playOrderPlaced();
    this.notify();
    return newRepo;
  }

  /**
   * Settles or rolls over an existing Repo facility
   */
  public settleRepoContract(id: string): void {
    const contract = this.state.activeRepoFacilities.find(c => c.id === id);
    if (!contract || contract.status !== 'ACTIVE') return;

    contract.status = 'SETTLED';
    if (contract.direction === 'BORROW_CASH_REPO') {
      this.state.totalRepoBorrowedUsd = Math.max(0, this.state.totalRepoBorrowedUsd - contract.cashPrincipalUsd);
    } else {
      this.state.totalRepoLentUsd = Math.max(0, this.state.totalRepoLentUsd - contract.cashPrincipalUsd);
    }

    this.recomputePortfolioTotals();
    soundService.playCancel();
    this.notify();
  }

  public rollRepoContract(id: string, additionalDays: number = 7): void {
    const contract = this.state.activeRepoFacilities.find(c => c.id === id);
    if (!contract || contract.status !== 'ACTIVE') return;

    contract.tenorDays += additionalDays;
    contract.daysRemaining += additionalDays;
    contract.status = 'ROLLED';
    soundService.playOrderPlaced();
    this.notify();
  }

  private recomputePortfolioTotals(): void {
    const activeYield = this.state.rwaAssets.reduce((sum, a) => sum + a.apyPct, 0) / this.state.rwaAssets.length;
    this.state.blendedRwaApyPct = Number(activeYield.toFixed(2));
    this.state.dailyYieldAccruedUsd = Number(((this.state.totalRwaHoldingsUsd * (this.state.blendedRwaApyPct / 100)) / 365).toFixed(2));
  }

  // --- Real-time Yield & Micro-Tick Simulation ---
  private startLiveSimulation(): void {
    setInterval(() => {
      if (this.listeners.length === 0) return;
      let changed = false;

      // Stochastic SOFR benchmark micro-jitter
      const sofrDrift = (Math.random() - 0.495) * 0.01;
      this.state.overnightSofrRatePct = Number(Math.max(4.20, Math.min(5.50, this.state.overnightSofrRatePct + sofrDrift)).toFixed(2));

      // Yield curve updates
      this.state.yieldCurve.forEach(p => {
        const drift = (Math.random() - 0.5) * 0.01;
        p.tokenizedTreasuryYieldPct = Number((p.tokenizedTreasuryYieldPct + drift).toFixed(2));
        p.sofrBenchmarkRatePct = Number((this.state.overnightSofrRatePct + (p.days / 365) * 0.1).toFixed(2));
        p.spreadBps = Math.round((p.tokenizedTreasuryYieldPct - p.sofrBenchmarkRatePct) * 100);
        changed = true;
      });

      // Accrue micro interest on active repo facilities
      this.state.activeRepoFacilities.forEach(r => {
        if (r.status === 'ACTIVE') {
          const dailyInterest = (r.cashPrincipalUsd * (r.repoRatePct / 100)) / 360;
          r.accruedInterestUsd = Number((r.accruedInterestUsd + dailyInterest / 100).toFixed(2));
          changed = true;
        }
      });

      if (changed) {
        this.notify();
      }
    }, 3500);
  }
}

export const rwaRepoService = new RwaRepoService();
