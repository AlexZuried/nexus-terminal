import { 
  CorrelationMatrixData, 
  PcaEigenFactor, 
  AssetFactorAttribution, 
  EigenBasketPosition, 
  CorrelationPcaState 
} from '@/types';
import { soundService } from '@/services/system/soundService';

export class CorrelationPcaService {
  private static instance: CorrelationPcaService;

  private state: CorrelationPcaState;
  private listeners: Array<() => void> = [];
  private tickInterval: any = null;

  public static getInstance(): CorrelationPcaService {
    if (!CorrelationPcaService.instance) {
      CorrelationPcaService.instance = new CorrelationPcaService();
    }
    return CorrelationPcaService.instance;
  }

  constructor() {
    const assets = ['BTC', 'ETH', 'SOL', 'AVAX', 'SUI', 'BNB', 'DOGE', 'LINK', 'NEAR', 'PAXG'];
    
    this.state = {
      matrixData: this.computeCorrelationMatrix(assets, '30D'),
      eigenFactors: this.computeEigenFactors(assets),
      attributions: this.computeAttributions(assets),
      activeBaskets: [
        {
          id: 'BASKET-PC1-NEUTRAL-01',
          name: 'PC1-Neutral Residual Alpha Basket',
          factorTarget: 'PC1_NEUTRAL_ALPHA',
          notionalUsd: 250000,
          legs: [
            { asset: 'SOL', weight: 0.35, notionalUsd: 87500, side: 'LONG', currentPrice: 154.20 },
            { asset: 'SUI', weight: 0.25, notionalUsd: 62500, side: 'LONG', currentPrice: 1.84 },
            { asset: 'BTC', weight: -0.35, notionalUsd: 87500, side: 'SHORT', currentPrice: 64280 },
            { asset: 'ETH', weight: -0.25, notionalUsd: 62500, side: 'SHORT', currentPrice: 3465 },
          ],
          unrealizedPnlUsd: 4820.50,
          factorNeutralityScore: 98.4, // 98.4% market-beta neutral
          status: 'ACTIVE',
          timestamp: Date.now() - 5 * 86400000,
        },
        {
          id: 'BASKET-PC2-SECTOR-02',
          name: 'PC2 Smart-Contract L1 Spread',
          factorTarget: 'PC2_SECTOR_SPREAD',
          notionalUsd: 150000,
          legs: [
            { asset: 'AVAX', weight: 0.50, notionalUsd: 75000, side: 'LONG', currentPrice: 28.40 },
            { asset: 'NEAR', weight: 0.50, notionalUsd: 75000, side: 'LONG', currentPrice: 5.12 },
            { asset: 'BNB', weight: -0.50, notionalUsd: 75000, side: 'SHORT', currentPrice: 588.00 },
            { asset: 'DOGE', weight: -0.50, notionalUsd: 75000, side: 'SHORT', currentPrice: 0.125 },
          ],
          unrealizedPnlUsd: 1940.00,
          factorNeutralityScore: 94.2,
          status: 'ACTIVE',
          timestamp: Date.now() - 3 * 86400000,
        },
      ],
      totalEigenNotionalUsd: 400000,
      totalUnrealizedPnlUsd: 6760.50,
    };

    this.recomputeTotals();
    this.startLiveSimulation();
  }

  public getState(): CorrelationPcaState {
    return this.state;
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  private notify(): void {
    this.listeners.forEach(cb => cb());
  }

  public setTimeframe(tf: '7D' | '30D' | '90D' | '180D'): void {
    const assets = this.state.matrixData.assets;
    this.state.matrixData = this.computeCorrelationMatrix(assets, tf);
    this.state.eigenFactors = this.computeEigenFactors(assets);
    soundService.playClick();
    this.notify();
  }

  private computeCorrelationMatrix(assets: string[], tf: '7D' | '30D' | '90D' | '180D'): CorrelationMatrixData {
    // Base cross-asset empirical correlations with slight regime shifts per timeframe
    const basePairs: Record<string, number> = {
      'BTC-ETH': 0.88,
      'BTC-SOL': 0.74,
      'BTC-AVAX': 0.69,
      'BTC-SUI': 0.58,
      'BTC-BNB': 0.71,
      'BTC-DOGE': 0.62,
      'BTC-LINK': 0.76,
      'BTC-NEAR': 0.67,
      'BTC-PAXG': 0.12, // Gold decoupling
      'ETH-SOL': 0.82,
      'ETH-AVAX': 0.79,
      'ETH-SUI': 0.64,
      'ETH-BNB': 0.75,
      'ETH-DOGE': 0.66,
      'ETH-LINK': 0.84,
      'ETH-NEAR': 0.77,
      'ETH-PAXG': 0.10,
      'SOL-AVAX': 0.86,
      'SOL-SUI': 0.78,
      'SOL-BNB': 0.68,
      'SOL-DOGE': 0.72,
      'SOL-LINK': 0.75,
      'SOL-NEAR': 0.81,
      'SOL-PAXG': 0.08,
      'AVAX-SUI': 0.75,
      'AVAX-BNB': 0.65,
      'AVAX-DOGE': 0.69,
      'AVAX-LINK': 0.74,
      'AVAX-NEAR': 0.83,
      'AVAX-PAXG': 0.06,
      'SUI-BNB': 0.54,
      'SUI-DOGE': 0.61,
      'SUI-LINK': 0.62,
      'SUI-NEAR': 0.74,
      'SUI-PAXG': 0.04,
      'BNB-DOGE': 0.58,
      'BNB-LINK': 0.70,
      'BNB-NEAR': 0.64,
      'BNB-PAXG': 0.15,
      'DOGE-LINK': 0.63,
      'DOGE-NEAR': 0.70,
      'DOGE-PAXG': 0.02,
      'LINK-NEAR': 0.78,
      'LINK-PAXG': 0.09,
      'NEAR-PAXG': 0.07,
    };

    // Timeframe multipliers (longer timeframes converge higher macro correlation)
    const tfMult = tf === '7D' ? 0.92 : tf === '30D' ? 1.0 : tf === '90D' ? 1.05 : 1.08;

    const matrix: Record<string, Record<string, number>> = {};
    let sum = 0;
    let count = 0;

    assets.forEach(a1 => {
      matrix[a1] = {};
      assets.forEach(a2 => {
        if (a1 === a2) {
          matrix[a1][a2] = 1.0;
        } else {
          const key1 = `${a1}-${a2}`;
          const key2 = `${a2}-${a1}`;
          let val = basePairs[key1] || basePairs[key2] || 0.65;
          val = Math.min(0.98, Math.max(-0.2, val * tfMult));
          matrix[a1][a2] = parseFloat(val.toFixed(2));
          sum += val;
          count++;
        }
      });
    });

    const avg = parseFloat((sum / count).toFixed(2));
    const regime = avg > 0.70 ? 'HIGH_SYSTEMIC_RISK' : avg < 0.50 ? 'DECOUPLED_ALT_ALPHA' : 'TRANSITIONAL';

    return {
      assets,
      timeframe: tf,
      matrix,
      avgCrossCorrelation: avg,
      regime,
    };
  }

  private computeEigenFactors(assets: string[]): PcaEigenFactor[] {
    return [
      {
        id: 'PC1',
        name: 'Market Beta / Systemic Macro',
        eigenvalue: 6.84,
        varianceExplainedPct: 68.4,
        cumulativeVariancePct: 68.4,
        assetWeights: {
          BTC: 0.38,
          ETH: 0.37,
          SOL: 0.34,
          AVAX: 0.33,
          LINK: 0.34,
          NEAR: 0.33,
          BNB: 0.30,
          DOGE: 0.28,
          SUI: 0.27,
          PAXG: 0.06,
        },
      },
      {
        id: 'PC2',
        name: 'Smart Contract L1 vs. Store-of-Value',
        eigenvalue: 1.48,
        varianceExplainedPct: 14.8,
        cumulativeVariancePct: 83.2,
        assetWeights: {
          SOL: 0.44,
          SUI: 0.42,
          AVAX: 0.38,
          NEAR: 0.36,
          ETH: 0.12,
          LINK: 0.08,
          DOGE: -0.15,
          BNB: -0.22,
          BTC: -0.38,
          PAXG: -0.52,
        },
      },
      {
        id: 'PC3',
        name: 'Speculation / Retail Meme Factor',
        eigenvalue: 0.79,
        varianceExplainedPct: 7.9,
        cumulativeVariancePct: 91.1,
        assetWeights: {
          DOGE: 0.68,
          SUI: 0.28,
          SOL: 0.18,
          AVAX: 0.12,
          NEAR: 0.05,
          ETH: -0.12,
          LINK: -0.18,
          BNB: -0.24,
          BTC: -0.32,
          PAXG: -0.48,
        },
      },
      {
        id: 'PC4',
        name: 'Safe-Haven / Real-World Asset (RWA)',
        eigenvalue: 0.45,
        varianceExplainedPct: 4.5,
        cumulativeVariancePct: 95.6,
        assetWeights: {
          PAXG: 0.82,
          BNB: 0.24,
          LINK: 0.16,
          BTC: 0.08,
          ETH: -0.14,
          NEAR: -0.21,
          AVAX: -0.24,
          SOL: -0.28,
          SUI: -0.32,
          DOGE: -0.42,
        },
      },
    ];
  }

  private computeAttributions(assets: string[]): AssetFactorAttribution[] {
    const data: Record<string, { ret: number; beta: number; alpha: number; r2: number }> = {
      BTC: { ret: 8.4, beta: 1.00, alpha: 0.0, r2: 0.94 },
      ETH: { ret: 12.8, beta: 1.15, alpha: 3.1, r2: 0.88 },
      SOL: { ret: 26.4, beta: 1.42, alpha: 14.5, r2: 0.81 },
      SUI: { ret: 42.1, beta: 1.38, alpha: 30.5, r2: 0.69 },
      AVAX: { ret: 18.2, beta: 1.28, alpha: 7.4, r2: 0.76 },
      NEAR: { ret: 15.6, beta: 1.22, alpha: 5.3, r2: 0.74 },
      LINK: { ret: 9.2, beta: 1.08, alpha: 0.1, r2: 0.82 },
      BNB: { ret: 6.5, beta: 0.82, alpha: -0.4, r2: 0.79 },
      DOGE: { ret: 19.5, beta: 1.35, alpha: 8.2, r2: 0.62 },
      PAXG: { ret: 2.1, beta: 0.08, alpha: 1.4, r2: 0.12 },
    };

    return assets.map(sym => {
      const item = data[sym] || { ret: 10.0, beta: 1.0, alpha: 2.0, r2: 0.75 };
      const systemic = parseFloat((item.beta * 8.4).toFixed(1)); // market benchmark = 8.4%
      return {
        asset: sym,
        totalReturn30d: item.ret,
        marketBeta: item.beta,
        systemicFactorReturn: systemic,
        idiosyncraticAlpha: item.alpha,
        rSquared: item.r2,
      };
    });
  }

  private recomputeTotals(): void {
    const active = this.state.activeBaskets.filter(b => b.status === 'ACTIVE');
    this.state.totalEigenNotionalUsd = active.reduce((acc, b) => acc + b.notionalUsd, 0);
    this.state.totalUnrealizedPnlUsd = active.reduce((acc, b) => acc + b.unrealizedPnlUsd, 0);
  }

  public deployEigenBasket(factorTarget: 'PC1_NEUTRAL_ALPHA' | 'PC2_SECTOR_SPREAD', notionalUsd: number = 100000): EigenBasketPosition {
    const isPC1 = factorTarget === 'PC1_NEUTRAL_ALPHA';
    const newBasket: EigenBasketPosition = {
      id: `BASKET-${isPC1 ? 'PC1' : 'PC2'}-${Date.now().toString().slice(-4)}`,
      name: isPC1 ? 'PC1-Neutral Residual Alpha' : 'PC2 Sector Long/Short Momentum',
      factorTarget,
      notionalUsd,
      legs: isPC1
        ? [
            { asset: 'SOL', weight: 0.35, notionalUsd: notionalUsd * 0.35, side: 'LONG', currentPrice: 154.20 },
            { asset: 'SUI', weight: 0.25, notionalUsd: notionalUsd * 0.25, side: 'LONG', currentPrice: 1.84 },
            { asset: 'BTC', weight: -0.35, notionalUsd: notionalUsd * 0.35, side: 'SHORT', currentPrice: 64280 },
            { asset: 'ETH', weight: -0.25, notionalUsd: notionalUsd * 0.25, side: 'SHORT', currentPrice: 3465 },
          ]
        : [
            { asset: 'AVAX', weight: 0.50, notionalUsd: notionalUsd * 0.50, side: 'LONG', currentPrice: 28.40 },
            { asset: 'NEAR', weight: 0.50, notionalUsd: notionalUsd * 0.50, side: 'LONG', currentPrice: 5.12 },
            { asset: 'BNB', weight: -0.50, notionalUsd: notionalUsd * 0.50, side: 'SHORT', currentPrice: 588.00 },
            { asset: 'DOGE', weight: -0.50, notionalUsd: notionalUsd * 0.50, side: 'SHORT', currentPrice: 0.125 },
          ],
      unrealizedPnlUsd: 0.00,
      factorNeutralityScore: isPC1 ? 99.1 : 95.8,
      status: 'ACTIVE',
      timestamp: Date.now(),
    };

    this.state.activeBaskets.unshift(newBasket);
    this.recomputeTotals();
    soundService.playOrderFilled();
    this.notify();
    return newBasket;
  }

  public closeEigenBasket(basketId: string): void {
    const basket = this.state.activeBaskets.find(b => b.id === basketId);
    if (!basket) return;

    basket.status = 'CLOSED';
    this.recomputeTotals();
    soundService.playPanicFlatten();
    this.notify();
  }

  private startLiveSimulation(): void {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      if (this.listeners.length === 0) return;
      this.state.activeBaskets.forEach(b => {
        if (b.status === 'ACTIVE') {
          // slight stochastic drift
          const pnlDelta = (Math.random() - 0.46) * 12;
          b.unrealizedPnlUsd = parseFloat((b.unrealizedPnlUsd + pnlDelta).toFixed(2));
        }
      });
      this.recomputeTotals();
      this.notify();
    }, 2500);
  }
}

export const correlationPcaService = CorrelationPcaService.getInstance();
