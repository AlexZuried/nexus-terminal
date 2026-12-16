import { 
  StructuredProductVault, 
  OptionWheelState, 
  StructuredProductsState, 
  PayoffPoint 
} from '../../types';
import { soundService } from '../system/soundService';

export class StructuredProductsService {
  private state: StructuredProductsState;
  private listeners: Array<(state: StructuredProductsState) => void> = [];
  private mtmTimer: any = null;

  constructor() {
    this.state = {
      activeVaults: this.getInitialVaults(),
      optionWheels: this.getInitialOptionWheels(),
      selectedVaultId: 'VAULT-SHARK-BTC-01',
      totalNotionalLockedUsd: 14850000,
      totalYieldHarvestedUsd: 618420,
      blendedPortfolioApr: 24.8
    };

    this.startMtmUpdateEngine();
  }

  // ==========================================
  // MATHEMATICAL ANALYTICAL PAYOFF GENERATOR
  // ==========================================
  public generatePayoffCurve(vault: StructuredProductVault, pointsCount = 60): PayoffPoint[] {
    const S0 = vault.spotEntryPrice;
    const St = vault.currentSpotPrice;
    const K1 = vault.lowerStrike;
    const B = vault.upperBarrier;
    const T = vault.tenorDays / 365;
    const floorApr = vault.guaranteedFloorApr;
    const rebateApr = vault.knockOutRebateApr;
    const partRate = vault.participationRatePct / 100;
    const notional = vault.notionalInvestedUsd;
    const sigma = 0.52; // 52% annualized crypto volatility
    const r = 0.045; // 4.5% risk-free rate

    const minPrice = S0 * 0.70;
    const maxPrice = S0 * 1.40;
    const step = (maxPrice - minPrice) / (pointsCount - 1);

    const points: PayoffPoint[] = [];

    for (let i = 0; i < pointsCount; i++) {
      const price = minPrice + i * step;

      let annualizedApr = floorApr;

      if (vault.type === 'SHARK_FIN') {
        if (price <= K1) {
          annualizedApr = floorApr;
        } else if (price < B) {
          const upsideYield = ((price - K1) / K1) * partRate;
          const annualizedUpside = (upsideYield / T) * 100;
          annualizedApr = Math.min(vault.maxCappedApr, floorApr + annualizedUpside);
        } else {
          // Knocked out
          annualizedApr = rebateApr;
        }
      } else if (vault.type === 'PRINCIPAL_PROTECTED_NOTE') {
        if (price <= S0) {
          annualizedApr = floorApr; // 100% Principal Protected (e.g. 3-4% staking yield)
        } else {
          const upsideYield = ((price - S0) / S0) * partRate;
          annualizedApr = floorApr + (upsideYield / T) * 100;
        }
      } else if (vault.type === 'TWIN_WIN') {
        if (price > K1 && price < B) {
          const rangeMove = Math.abs((price - S0) / S0) * partRate;
          annualizedApr = floorApr + (rangeMove / T) * 100;
        } else {
          annualizedApr = floorApr;
        }
      } else if (vault.type === 'OPTION_WHEEL') {
        // Covered Call or Cash-Secured Put standard payoff
        if (price <= K1) {
          annualizedApr = -(((S0 - price) / S0) / T) * 100 + floorApr;
        } else {
          annualizedApr = vault.maxCappedApr;
        }
      }

      const returnPct = (annualizedApr / 100) * T;
      const payoffUsd = notional * (1 + returnPct);

      // Lognormal Probability Density Function (Black-Scholes asset price distribution)
      const d1 = (Math.log(price / St) - (r - 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
      const pdf = (1 / (price * sigma * Math.sqrt(2 * Math.PI * T))) * Math.exp(-0.5 * d1 * d1);

      points.push({
        spotPrice: Number(price.toFixed(2)),
        payoffUsd: Number(payoffUsd.toFixed(2)),
        returnPct: Number((returnPct * 100).toFixed(2)),
        annualizedAprPct: Number(annualizedApr.toFixed(2)),
        probabilityDensity: Number(pdf.toFixed(8))
      });
    }

    return points;
  }

  // ==========================================
  // VAULT LIFECYCLE & EXECUTION ACTIONS
  // ==========================================
  public deployCustomVault(vault: Omit<StructuredProductVault, 'id' | 'currentMtmValueUsd' | 'currentMtmPnlUsd' | 'currentMtmReturnPct' | 'status' | 'distanceToBarrierPct' | 'daysRemaining'>): StructuredProductVault {
    const daysRemaining = vault.tenorDays;
    const distanceToBarrierPct = ((vault.upperBarrier - vault.currentSpotPrice) / vault.currentSpotPrice) * 100;

    const newVault: StructuredProductVault = {
      ...vault,
      id: `VAULT-${vault.type.slice(0, 5)}-${Date.now().toString().slice(-4)}`,
      currentMtmValueUsd: vault.notionalInvestedUsd,
      currentMtmPnlUsd: 0,
      currentMtmReturnPct: 0,
      status: 'ACTIVE',
      distanceToBarrierPct: Number(distanceToBarrierPct.toFixed(1)),
      daysRemaining
    };

    this.state.activeVaults.unshift(newVault);
    this.state.totalNotionalLockedUsd += newVault.notionalInvestedUsd;
    this.state.selectedVaultId = newVault.id;
    soundService.playSuccess();
    this.notifyListeners();
    return newVault;
  }

  public unwindVault(vaultId: string): void {
    const vault = this.state.activeVaults.find(v => v.id === vaultId);
    if (!vault || vault.status === 'UNWOUND') return;

    vault.status = 'UNWOUND';
    this.state.totalYieldHarvestedUsd += Math.max(0, vault.currentMtmPnlUsd);
    soundService.playSuccess();
    this.notifyListeners();
  }

  public rollWheelCycle(vaultId: string): void {
    const wheel = this.state.optionWheels.find(w => w.vaultId === vaultId);
    if (!wheel) return;

    if (wheel.currentPhase === 'CASH_SECURED_PUT') {
      // Transition to Covered Call (Tokens Assigned)
      wheel.currentPhase = 'COVERED_CALL';
      wheel.tokensHeld = wheel.cashBalanceUsd / wheel.strikePrice;
      wheel.strikePrice = Number((wheel.strikePrice * 1.08).toFixed(2)); // Roll call 8% OTM
      wheel.premiumCollectedUsd += wheel.cashBalanceUsd * 0.024;
    } else {
      // Transition back to Cash-Secured Put (Tokens Called Away)
      wheel.currentPhase = 'CASH_SECURED_PUT';
      wheel.cashBalanceUsd = wheel.tokensHeld * wheel.strikePrice;
      wheel.tokensHeld = 0;
      wheel.strikePrice = Number((wheel.strikePrice * 0.94).toFixed(2)); // Roll put 6% OTM
      wheel.premiumCollectedUsd += wheel.cashBalanceUsd * 0.022;
    }

    wheel.totalCyclesCompleted += 1;
    wheel.cumulativePnlUsd += 12450;
    this.state.totalYieldHarvestedUsd += 12450;
    soundService.playSuccess();
    this.notifyListeners();
  }

  public selectVault(vaultId: string): void {
    this.state.selectedVaultId = vaultId;
    this.notifyListeners();
  }

  // ==========================================
  // REAL-TIME MARK-TO-MARKET TICK ENGINE
  // ==========================================
  private startMtmUpdateEngine(): void {
    if (this.mtmTimer) clearInterval(this.mtmTimer);

    this.mtmTimer = setInterval(() => {
      if (this.listeners.length === 0) return;
      const assetPrices: Record<string, number> = {
        'BTC': 66250 + (Math.random() - 0.49) * 45,
        'ETH': 3485 + (Math.random() - 0.49) * 5,
        'SOL': 152.4 + (Math.random() - 0.49) * 0.5,
        'AVAX': 28.5 + (Math.random() - 0.49) * 0.1
      };

      this.state.activeVaults.forEach(vault => {
        if (vault.status === 'ACTIVE') {
          const currentPrice = assetPrices[vault.underlyingAsset] || vault.currentSpotPrice;
          vault.currentSpotPrice = Number(currentPrice.toFixed(2));

          const dist = ((vault.upperBarrier - currentPrice) / currentPrice) * 100;
          vault.distanceToBarrierPct = Number(dist.toFixed(1));

          // Check Knock-Out condition
          if (dist <= 0 && vault.type === 'SHARK_FIN') {
            vault.status = 'KNOCKED_OUT';
            vault.projectedApr = vault.knockOutRebateApr;
          }

          // Mark to Market valuation progression
          const daysElapsed = vault.tenorDays - vault.daysRemaining;
          const thetaAccrual = (vault.notionalInvestedUsd * (vault.projectedApr / 100) * (daysElapsed / 365));
          vault.currentMtmPnlUsd = Number(thetaAccrual.toFixed(2));
          vault.currentMtmValueUsd = Number((vault.notionalInvestedUsd + thetaAccrual).toFixed(2));
          vault.currentMtmReturnPct = Number(((thetaAccrual / vault.notionalInvestedUsd) * 100).toFixed(2));
        }
      });

      this.notifyListeners();
    }, 4000);
  }

  // ==========================================
  // INITIAL SEED DATA
  // ==========================================
  private getInitialVaults(): StructuredProductVault[] {
    return [
      {
        id: 'VAULT-SHARK-BTC-01',
        name: 'BTC 30D Bullish Shark Fin Note',
        type: 'SHARK_FIN',
        underlyingAsset: 'BTC',
        tenorDays: 30,
        expiryDate: '2026-10-30',
        spotEntryPrice: 65000,
        currentSpotPrice: 66250,
        lowerStrike: 65000,
        upperBarrier: 74000,
        guaranteedFloorApr: 5.0,
        maxCappedApr: 34.5,
        knockOutRebateApr: 8.5,
        participationRatePct: 150,
        principalGuaranteedPct: 100,
        notionalInvestedUsd: 5000000,
        currentMtmValueUsd: 5042500,
        currentMtmPnlUsd: 42500,
        currentMtmReturnPct: 0.85,
        projectedApr: 24.8,
        status: 'ACTIVE',
        distanceToBarrierPct: 11.7,
        daysRemaining: 18
      },
      {
        id: 'VAULT-PPN-ETH-02',
        name: 'ETH 90D Capital Protected Note',
        type: 'PRINCIPAL_PROTECTED_NOTE',
        underlyingAsset: 'ETH',
        tenorDays: 90,
        expiryDate: '2026-12-28',
        spotEntryPrice: 3400,
        currentSpotPrice: 3485,
        lowerStrike: 3400,
        upperBarrier: 5000,
        guaranteedFloorApr: 3.8,
        maxCappedApr: 48.0,
        knockOutRebateApr: 3.8,
        participationRatePct: 120,
        principalGuaranteedPct: 100,
        notionalInvestedUsd: 4200000,
        currentMtmValueUsd: 4236000,
        currentMtmPnlUsd: 36000,
        currentMtmReturnPct: 0.86,
        projectedApr: 18.2,
        status: 'ACTIVE',
        distanceToBarrierPct: 43.5,
        daysRemaining: 68
      },
      {
        id: 'VAULT-TWIN-SOL-03',
        name: 'SOL 14D Twin-Win Range Accrual',
        type: 'TWIN_WIN',
        underlyingAsset: 'SOL',
        tenorDays: 14,
        expiryDate: '2026-10-14',
        spotEntryPrice: 150.0,
        currentSpotPrice: 152.4,
        lowerStrike: 132.0,
        upperBarrier: 175.0,
        guaranteedFloorApr: 6.0,
        maxCappedApr: 38.0,
        knockOutRebateApr: 6.0,
        participationRatePct: 100,
        principalGuaranteedPct: 100,
        notionalInvestedUsd: 2150000,
        currentMtmValueUsd: 2168500,
        currentMtmPnlUsd: 18500,
        currentMtmReturnPct: 0.86,
        projectedApr: 29.5,
        status: 'ACTIVE',
        distanceToBarrierPct: 14.8,
        daysRemaining: 9
      },
      {
        id: 'VAULT-AUTOCALL-BTC-04',
        name: 'BTC Snowball Autocallable Barrier',
        type: 'SNOWBALL_AUTOCALL',
        underlyingAsset: 'BTC',
        tenorDays: 60,
        expiryDate: '2026-11-29',
        spotEntryPrice: 64500,
        currentSpotPrice: 66250,
        lowerStrike: 56000,
        upperBarrier: 71000,
        guaranteedFloorApr: 0.0,
        maxCappedApr: 31.0,
        knockOutRebateApr: 26.5,
        participationRatePct: 100,
        principalGuaranteedPct: 90,
        notionalInvestedUsd: 3500000,
        currentMtmValueUsd: 3548000,
        currentMtmPnlUsd: 48000,
        currentMtmReturnPct: 1.37,
        projectedApr: 26.5,
        status: 'ACTIVE',
        distanceToBarrierPct: 7.2,
        daysRemaining: 42
      }
    ];
  }

  private getInitialOptionWheels(): OptionWheelState[] {
    return [
      {
        vaultId: 'WHEEL-BTC-ALPHA',
        name: 'Institutional Systematic BTC Wheel',
        currentPhase: 'CASH_SECURED_PUT',
        underlyingAsset: 'BTC',
        cashBalanceUsd: 4500000,
        tokensHeld: 0,
        strikePrice: 62000,
        expiryDte: 14,
        premiumCollectedUsd: 384500,
        totalCyclesCompleted: 14,
        winRatePct: 92.8,
        cumulativePnlUsd: 492000,
        annualizedReturnPct: 29.4
      },
      {
        vaultId: 'WHEEL-ETH-YIELD',
        name: 'Prime ETH Delta-0.25 Covered Wheel',
        currentPhase: 'COVERED_CALL',
        underlyingAsset: 'ETH',
        cashBalanceUsd: 0,
        tokensHeld: 850,
        strikePrice: 3800,
        expiryDte: 21,
        premiumCollectedUsd: 215000,
        totalCyclesCompleted: 9,
        winRatePct: 88.9,
        cumulativePnlUsd: 285400,
        annualizedReturnPct: 26.2
      }
    ];
  }

  // ==========================================
  // SUBSCRIPTIONS
  // ==========================================
  public getState(): StructuredProductsState {
    return this.state;
  }

  public subscribe(listener: (state: StructuredProductsState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach(l => l(this.state));
  }
}

export const structuredProductsService = new StructuredProductsService();
