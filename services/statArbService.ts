import { StatArbPair, ActivePairsBasket, SpreadDataPoint, StatArbSignal } from '../types';
import { soundService } from './soundService';

export class StatArbService {
  private static instance: StatArbService;
  private pairs: StatArbPair[] = [];
  private activeBaskets: ActivePairsBasket[] = [];
  private listeners: Array<(pairs: StatArbPair[], activeBaskets: ActivePairsBasket[]) => void> = [];
  private timer: any = null;

  public static getInstance(): StatArbService {
    if (!StatArbService.instance) {
      StatArbService.instance = new StatArbService();
    }
    return StatArbService.instance;
  }

  constructor() {
    this.initPairs();
    this.startStreamingSimulation();
  }

  private initPairs() {
    const rawPairs = [
      {
        id: 'ETH-BTC',
        sector: 'LAYER_1' as const,
        pairA: 'ETHUSDT',
        pairB: 'BTCUSDT',
        assetA: 'ETH',
        assetB: 'BTC',
        priceA: 2640.5,
        priceB: 64120.0,
        hedgeRatioBeta: 0.0412,
        correlation30d: 0.88,
        cointegrationPValue: 0.014, // Stationary p < 0.05
        isCointegrated: true,
        halfLifeHours: 18.4,
        annualizedAlphaYield: 24.6,
        baseMean: -3.8,
        baseStd: 14.2,
        initialZ: -2.35, // Deep negative excursion -> Strong Long ETH / Short BTC signal
        recommendation: 'Spread stretched -2.35σ below historical cointegration vector. Long ETH / Short BTC for statistical convergence.',
      },
      {
        id: 'SOL-AVAX',
        sector: 'LAYER_1' as const,
        pairA: 'SOLUSDT',
        pairB: 'AVAXUSDT',
        assetA: 'SOL',
        assetB: 'AVAX',
        priceA: 154.8,
        priceB: 28.4,
        hedgeRatioBeta: 5.42,
        correlation30d: 0.82,
        cointegrationPValue: 0.022,
        isCointegrated: true,
        halfLifeHours: 12.6,
        annualizedAlphaYield: 31.8,
        baseMean: 1.2,
        baseStd: 3.4,
        initialZ: 2.18, // Overbought SOL vs AVAX -> Short SOL / Long AVAX
        recommendation: 'SOL/AVAX ratio elevated at +2.18σ. High probability mean reversion towards 5.42 equilibrium beta hedge ratio.',
      },
      {
        id: 'SUI-APT',
        sector: 'LAYER_1' as const,
        pairA: 'SUIUSDT',
        pairB: 'APTUSDT',
        assetA: 'SUI',
        assetB: 'APT',
        priceA: 3.42,
        priceB: 8.65,
        hedgeRatioBeta: 0.395,
        correlation30d: 0.79,
        cointegrationPValue: 0.038,
        isCointegrated: true,
        halfLifeHours: 8.5,
        annualizedAlphaYield: 42.5,
        baseMean: 0.04,
        baseStd: 0.16,
        initialZ: 1.85,
        recommendation: 'Move language ecosystem pair hovering near +1.85σ threshold. Rapid 8.5h half-life enables short-term mean reversion.',
      },
      {
        id: 'NEAR-TAO',
        sector: 'AI' as const,
        pairA: 'NEARUSDT',
        pairB: 'TAOUSDT',
        assetA: 'NEAR',
        assetB: 'TAO',
        priceA: 4.88,
        priceB: 540.2,
        hedgeRatioBeta: 0.00904,
        correlation30d: 0.75,
        cointegrationPValue: 0.041,
        isCointegrated: true,
        halfLifeHours: 22.0,
        annualizedAlphaYield: 29.4,
        baseMean: -0.12,
        baseStd: 0.44,
        initialZ: -2.10,
        recommendation: 'Decentralized compute pair at -2.10σ oversold divergence. Institutional absorption detected on NEAR.',
      },
      {
        id: 'ARB-OP',
        sector: 'LAYER_2' as const,
        pairA: 'ARBUSDT',
        pairB: 'OPUSDT',
        assetA: 'ARB',
        assetB: 'OP',
        priceA: 0.54,
        priceB: 1.58,
        hedgeRatioBeta: 0.342,
        correlation30d: 0.91,
        cointegrationPValue: 0.008,
        isCointegrated: true,
        halfLifeHours: 9.8,
        annualizedAlphaYield: 36.2,
        baseMean: 0.01,
        baseStd: 0.035,
        initialZ: -0.28,
        recommendation: 'Tight L2 rollup cointegration currently in equilibrium corridor (|Z| < 0.5σ). Standing by for 2.0σ divergence trigger.',
      },
      {
        id: 'LINK-ONDO',
        sector: 'RWA' as const,
        pairA: 'LINKUSDT',
        pairB: 'ONDOUSDT',
        assetA: 'LINK',
        assetB: 'ONDO',
        priceA: 11.85,
        priceB: 0.74,
        hedgeRatioBeta: 16.01,
        correlation30d: 0.71,
        cointegrationPValue: 0.034,
        isCointegrated: true,
        halfLifeHours: 16.5,
        annualizedAlphaYield: 27.5,
        baseMean: 0.25,
        baseStd: 0.95,
        initialZ: -2.45,
        recommendation: 'RWA institutional infrastructure pair at -2.45σ oversold spread. Optimal risk/reward for long LINK / short ONDO carry.',
      },
      {
        id: 'DOGE-SHIB',
        sector: 'MEME' as const,
        pairA: 'DOGEUSDT',
        pairB: 'SHIBUSDT',
        assetA: 'DOGE',
        assetB: 'SHIB',
        priceA: 0.128,
        priceB: 0.0000184,
        hedgeRatioBeta: 6956.5,
        correlation30d: 0.85,
        cointegrationPValue: 0.029,
        isCointegrated: true,
        halfLifeHours: 11.2,
        annualizedAlphaYield: 48.0,
        baseMean: 0.002,
        baseStd: 0.008,
        initialZ: 2.32,
        recommendation: 'Meme liquidity flow extreme at +2.32σ. Statistical dispersion favors short DOGE / long SHIB mean reversion.',
      },
    ];

    const now = Date.now();

    this.pairs = rawPairs.map((p) => {
      // Synthesize a realistic 60-point historical spread series
      const historicalSpread: SpreadDataPoint[] = [];
      const mean = p.baseMean;
      const std = p.baseStd;

      for (let i = 59; i >= 0; i--) {
        const t = now - i * 3600 * 1000; // Hourly steps
        // Progress toward current initialZ at the end
        const progress = (60 - i) / 60;
        const noise = (Math.sin(i * 0.4) + Math.cos(i * 0.7)) * 0.35;
        const z = p.initialZ * progress + noise * (1 - progress);
        const spread = mean + z * std;

        historicalSpread.push({
          time: t,
          spread,
          zScore: parseFloat(z.toFixed(2)),
          mean,
          upperBand: parseFloat((mean + 2.0 * std).toFixed(4)),
          lowerBand: parseFloat((mean - 2.0 * std).toFixed(4)),
          upperStop: parseFloat((mean + 3.5 * std).toFixed(4)),
          lowerStop: parseFloat((mean - 3.5 * std).toFixed(4)),
        });
      }

      const currentZScore = p.initialZ;
      let signal: StatArbSignal = 'MEAN_EQUILIBRIUM';
      if (currentZScore <= -2.0) signal = 'LONG_A_SHORT_B';
      else if (currentZScore >= 2.0) signal = 'SHORT_A_LONG_B';
      else if (Math.abs(currentZScore) >= 3.5) signal = 'STOP_DIVERGENCE';

      return {
        id: p.id,
        sector: p.sector,
        pairA: p.pairA,
        pairB: p.pairB,
        assetA: p.assetA,
        assetB: p.assetB,
        priceA: p.priceA,
        priceB: p.priceB,
        priceRatio: parseFloat((p.priceA / p.priceB).toFixed(6)),
        hedgeRatioBeta: p.hedgeRatioBeta,
        correlation30d: p.correlation30d,
        cointegrationPValue: p.cointegrationPValue,
        isCointegrated: p.isCointegrated,
        halfLifeHours: p.halfLifeHours,
        currentSpread: parseFloat((p.baseMean + currentZScore * p.baseStd).toFixed(4)),
        spreadMean: p.baseMean,
        spreadStdDev: p.baseStd,
        currentZScore,
        signal,
        historicalSpread,
        annualizedAlphaYield: p.annualizedAlphaYield,
        recommendation: p.recommendation,
      };
    });

    // Seed one active portfolio basket for immediate feedback
    const defaultPair = this.pairs[0];
    this.activeBaskets = [
      {
        id: 'BASKET-101',
        pairId: defaultPair.id,
        pairLabel: `${defaultPair.assetA} / ${defaultPair.assetB}`,
        entryTime: now - 3600 * 1000 * 4,
        entryZScore: -2.62,
        targetZScore: 0.0,
        stopLossZScore: -3.6,
        allocatedCapitalUsd: 50000,
        longLeg: {
          symbol: defaultPair.pairA,
          side: 'BUY',
          qty: 9.47,
          entryPrice: 2638.2,
          currentPrice: defaultPair.priceA,
        },
        shortLeg: {
          symbol: defaultPair.pairB,
          side: 'SELL',
          qty: 0.39,
          entryPrice: 64280.0,
          currentPrice: defaultPair.priceB,
        },
        unrealizedPnlUsd: 468.5,
        unrealizedPnlPct: 0.94,
        status: 'OPEN',
      },
    ];
  }

  private startStreamingSimulation() {
    if (this.timer) clearInterval(this.timer);

    this.timer = setInterval(() => {
      if (this.listeners.length === 0) return;
      // Micro-tick price updates on pairs
      this.pairs = this.pairs.map((p) => {
        const deltaA = (Math.random() - 0.49) * 0.0015;
        const deltaB = (Math.random() - 0.5) * 0.0015;
        const newPriceA = parseFloat((p.priceA * (1 + deltaA)).toFixed(4));
        const newPriceB = parseFloat((p.priceB * (1 + deltaB)).toFixed(4));
        const newRatio = parseFloat((newPriceA / newPriceB).toFixed(6));

        // Random walk micro-adjustment on zScore
        const zShift = (Math.random() - 0.5) * 0.03;
        const newZScore = parseFloat((p.currentZScore + zShift).toFixed(2));
        const newSpread = parseFloat((p.spreadMean + newZScore * p.spreadStdDev).toFixed(4));

        let signal: StatArbSignal = 'MEAN_EQUILIBRIUM';
        if (newZScore <= -2.0) signal = 'LONG_A_SHORT_B';
        else if (newZScore >= 2.0) signal = 'SHORT_A_LONG_B';
        else if (Math.abs(newZScore) >= 3.5) signal = 'STOP_DIVERGENCE';

        // Update latest historical point
        const history = [...p.historicalSpread];
        const last = history[history.length - 1];
        if (last) {
          last.spread = newSpread;
          last.zScore = newZScore;
        }

        return {
          ...p,
          priceA: newPriceA,
          priceB: newPriceB,
          priceRatio: newRatio,
          currentSpread: newSpread,
          currentZScore: newZScore,
          signal,
          historicalSpread: history,
        };
      });

      // Update active baskets PnL
      this.activeBaskets = this.activeBaskets.map((basket) => {
        if (basket.status !== 'OPEN') return basket;

        const matchedPair = this.pairs.find((p) => p.id === basket.pairId);
        if (!matchedPair) return basket;

        const currentPriceLong = matchedPair.priceA;
        const currentPriceShort = matchedPair.priceB;

        const pnlLong = (currentPriceLong - basket.longLeg.entryPrice) * basket.longLeg.qty;
        const pnlShort = (basket.shortLeg.entryPrice - currentPriceShort) * basket.shortLeg.qty;
        const totalPnl = pnlLong + pnlShort;
        const pnlPct = (totalPnl / basket.allocatedCapitalUsd) * 100;

        return {
          ...basket,
          longLeg: {
            ...basket.longLeg,
            currentPrice: currentPriceLong,
          },
          shortLeg: {
            ...basket.shortLeg,
            currentPrice: currentPriceShort,
          },
          unrealizedPnlUsd: parseFloat(totalPnl.toFixed(2)),
          unrealizedPnlPct: parseFloat(pnlPct.toFixed(2)),
        };
      });

      this.notifyListeners();
    }, 2500);
  }

  public getPairs(): StatArbPair[] {
    return this.pairs;
  }

  public getPairById(id: string): StatArbPair | undefined {
    return this.pairs.find((p) => p.id === id);
  }

  public getActiveBaskets(): ActivePairsBasket[] {
    return this.activeBaskets;
  }

  public executePairsBasket(pairId: string, capitalUsd: number = 25000): ActivePairsBasket | null {
    const pair = this.pairs.find((p) => p.id === pairId);
    if (!pair) return null;

    const halfCap = capitalUsd / 2;
    const isLongA = pair.currentZScore <= 0;

    const longSymbol = isLongA ? pair.pairA : pair.pairB;
    const longPrice = isLongA ? pair.priceA : pair.priceB;
    const longQty = parseFloat((halfCap / longPrice).toFixed(4));

    const shortSymbol = isLongA ? pair.pairB : pair.pairA;
    const shortPrice = isLongA ? pair.priceB : pair.priceA;
    const shortQty = parseFloat((halfCap / shortPrice).toFixed(4));

    const newBasket: ActivePairsBasket = {
      id: `BASKET-${Math.floor(100 + Math.random() * 900)}`,
      pairId: pair.id,
      pairLabel: `${pair.assetA} / ${pair.assetB}`,
      entryTime: Date.now(),
      entryZScore: pair.currentZScore,
      targetZScore: 0.0,
      stopLossZScore: pair.currentZScore < 0 ? -3.5 : 3.5,
      allocatedCapitalUsd: capitalUsd,
      longLeg: {
        symbol: longSymbol,
        side: 'BUY',
        qty: longQty,
        entryPrice: longPrice,
        currentPrice: longPrice,
      },
      shortLeg: {
        symbol: shortSymbol,
        side: 'SELL',
        qty: shortQty,
        entryPrice: shortPrice,
        currentPrice: shortPrice,
      },
      unrealizedPnlUsd: 0,
      unrealizedPnlPct: 0,
      status: 'OPEN',
    };

    soundService.playOrderPlaced();
    this.activeBaskets = [newBasket, ...this.activeBaskets];
    this.notifyListeners();
    return newBasket;
  }

  public closePairsBasket(basketId: string): void {
    soundService.playOrderFilled();
    this.activeBaskets = this.activeBaskets.map((b) => {
      if (b.id === basketId) {
        return { ...b, status: 'REVERTED_CLOSED' as const };
      }
      return b;
    });
    this.notifyListeners();
  }

  public subscribe(listener: (pairs: StatArbPair[], activeBaskets: ActivePairsBasket[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener(this.pairs, this.activeBaskets);
      } catch (err) {
        // ignore subscriber exceptions
      }
    });
  }
}

export const statArbService = StatArbService.getInstance();
