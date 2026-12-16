import { 
  VolSurfacePoint, 
  VolTermStructurePoint, 
  GammaScalpingSimulation, 
  VrpTradeBasket 
} from '../types';
import { soundService } from './soundService';

export class VolatilitySurfaceService {
  private static instance: VolatilitySurfaceService;
  private currentAsset: 'BTC' | 'ETH' | 'SOL' = 'BTC';
  private surfacePoints: VolSurfacePoint[] = [];
  private termStructure: VolTermStructurePoint[] = [];
  private gammaScalpState: GammaScalpingSimulation;
  private vrpBaskets: VrpTradeBasket[] = [];
  private listeners: Array<() => void> = [];
  private tickTimer: any = null;

  public static getInstance(): VolatilitySurfaceService {
    if (!VolatilitySurfaceService.instance) {
      VolatilitySurfaceService.instance = new VolatilitySurfaceService();
    }
    return VolatilitySurfaceService.instance;
  }

  constructor() {
    this.gammaScalpState = {
      underlyingPrice: 64250,
      initialSpotPrice: 64250,
      netDelta: 0.0,
      netGamma: 0.084, // +84 delta per $1000 move
      netVega: 1250, // $1250 per 1% vol change
      netTheta: -340, // -$340/day decay
      rebalanceThresholdDelta: 0.04,
      accumulatedScalpPnlUsd: 485.50,
      thetaDecayCostUsd: 198.20,
      netGammaHarvestUsd: 287.30,
      rebalanceEventsCount: 6,
      status: 'RUNNING',
      lastRebalanceTime: Date.now() - 45000,
    };

    this.rebuildSurface();
    this.initDefaultVrpBaskets();
    this.startStreamingSimulation();
  }

  private getSpotPrice(asset: 'BTC' | 'ETH' | 'SOL'): number {
    switch (asset) {
      case 'BTC': return 64250;
      case 'ETH': return 2645;
      case 'SOL': return 154.5;
    }
  }

  public setAsset(asset: 'BTC' | 'ETH' | 'SOL') {
    this.currentAsset = asset;
    const spot = this.getSpotPrice(asset);
    this.gammaScalpState.underlyingPrice = spot;
    this.gammaScalpState.initialSpotPrice = spot;
    this.gammaScalpState.netDelta = 0.0;
    this.rebuildSurface();
    soundService.playClick();
    this.notifyListeners();
  }

  public getAsset(): 'BTC' | 'ETH' | 'SOL' {
    return this.currentAsset;
  }

  public getSurfacePoints(): VolSurfacePoint[] {
    return this.surfacePoints;
  }

  public getTermStructure(): VolTermStructurePoint[] {
    return this.termStructure;
  }

  public getGammaScalpState(): GammaScalpingSimulation {
    return this.gammaScalpState;
  }

  public getVrpBaskets(): VrpTradeBasket[] {
    return this.vrpBaskets;
  }

  private rebuildSurface() {
    const spot = this.getSpotPrice(this.currentAsset);
    const expiries = [
      { label: '0DTE', dte: 1, baseAtmIv: 52.4, rv: 44.2 },
      { label: '7D', dte: 7, baseAtmIv: 54.8, rv: 45.1 },
      { label: '14D', dte: 14, baseAtmIv: 56.2, rv: 46.5 },
      { label: '30D', dte: 30, baseAtmIv: 58.5, rv: 48.0 },
      { label: '60D', dte: 60, baseAtmIv: 60.1, rv: 49.8 },
      { label: '90D', dte: 90, baseAtmIv: 62.4, rv: 51.2 },
      { label: '180D', dte: 180, baseAtmIv: 64.8, rv: 53.0 },
    ];

    const moneynessRatios = [0.80, 0.85, 0.90, 0.95, 1.00, 1.05, 1.10, 1.15, 1.20];
    const points: VolSurfacePoint[] = [];
    const termPoints: VolTermStructurePoint[] = [];

    expiries.forEach((exp) => {
      const termSpread = exp.baseAtmIv - exp.rv;
      const rr25 = parseFloat(((Math.random() * 1.5) - 0.4).toFixed(2)); // slight call skew in crypto
      const bf25 = parseFloat((2.8 + Math.random() * 0.8).toFixed(2)); // fat tails smile

      termPoints.push({
        dte: exp.dte,
        expiry: exp.label,
        atmIv: exp.baseAtmIv,
        realizedVol: exp.rv,
        vrpSpread: parseFloat(termSpread.toFixed(1)),
        rr25,
        bf25,
        regime: exp.baseAtmIv >= exp.rv ? 'CONTANGO' : 'BACKWARDATION',
      });

      moneynessRatios.forEach((m) => {
        const strike = Math.round((spot * m) / 50) * 50;
        // SABR/SVI Smile formulation: IV = ATM + Skew*(m - 1) + Convexity*(m - 1)^2
        const skewTerm = -18 * (m - 1.0); // OTM Puts trade higher than OTM Calls (crypto downside protection)
        const convexityTerm = 95 * Math.pow(m - 1.0, 2); // Wings smile upwards
        const iv = Math.max(30, exp.baseAtmIv + skewTerm + convexityTerm + (Math.random() - 0.5) * 0.8);
        const ivFrac = iv / 100;
        const tYear = Math.max(0.002, exp.dte / 365);

        // Approximate Black-Scholes Greeks
        const d1 = (Math.log(spot / strike) + (0.04 + 0.5 * ivFrac * ivFrac) * tYear) / (ivFrac * Math.sqrt(tYear));
        const delta = Math.max(0.01, Math.min(0.99, 0.5 + 0.5 * Math.tanh(d1 * 0.7)));
        const gamma = (Math.exp(-0.5 * d1 * d1) / Math.sqrt(2 * Math.PI)) / (spot * ivFrac * Math.sqrt(tYear));
        const vega = spot * Math.sqrt(tYear) * (Math.exp(-0.5 * d1 * d1) / Math.sqrt(2 * Math.PI)) * 0.01;
        const theta = -(spot * (Math.exp(-0.5 * d1 * d1) / Math.sqrt(2 * Math.PI)) * ivFrac) / (2 * Math.sqrt(tYear) * 365);

        const callPrice = Math.max(0, spot * delta - strike * Math.exp(-0.04 * tYear) * (delta - 0.05));
        const putPrice = Math.max(0, callPrice - spot + strike * Math.exp(-0.04 * tYear));

        points.push({
          strike,
          dte: exp.dte,
          expiryLabel: exp.label,
          moneyness: parseFloat(m.toFixed(2)),
          ivPct: parseFloat(iv.toFixed(1)),
          delta: parseFloat(delta.toFixed(3)),
          gamma: parseFloat((gamma * 1000).toFixed(4)),
          vega: parseFloat(vega.toFixed(2)),
          theta: parseFloat(theta.toFixed(2)),
          bidIv: parseFloat((iv - 0.8).toFixed(1)),
          askIv: parseFloat((iv + 0.8).toFixed(1)),
          callPrice: parseFloat(callPrice.toFixed(2)),
          putPrice: parseFloat(putPrice.toFixed(2)),
        });
      });
    });

    this.surfacePoints = points;
    this.termStructure = termPoints;
  }

  private initDefaultVrpBaskets() {
    this.vrpBaskets = [
      {
        id: 'vrp-short-straddle-01',
        asset: 'BTC',
        strategy: 'SHORT_STRADDLE',
        notionalUsd: 150000,
        entryIv: 58.5,
        entryRv: 48.0,
        vrpSpread: 10.5,
        unrealizedPnlUsd: 3420.0,
        targetHarvestPnlUsd: 6500.0,
        status: 'ACTIVE',
        timestamp: Date.now() - 86400000 * 2,
      },
      {
        id: 'vrp-iron-condor-02',
        asset: 'ETH',
        strategy: 'IRON_CONDOR',
        notionalUsd: 85000,
        entryIv: 62.4,
        entryRv: 51.2,
        vrpSpread: 11.2,
        unrealizedPnlUsd: 1850.0,
        targetHarvestPnlUsd: 3200.0,
        status: 'ACTIVE',
        timestamp: Date.now() - 86400000 * 4,
      }
    ];
  }

  private startStreamingSimulation() {
    if (this.tickInterval) clearInterval(this.tickInterval);

    this.tickInterval = setInterval(() => {
      if (this.listeners.length === 0) return;
      // Simulate underlying spot price micro-fluctuations
      const spot = this.gammaScalpState.underlyingPrice;
      const spotMove = (Math.random() - 0.5) * (spot * 0.0018);
      const newSpot = parseFloat((spot + spotMove).toFixed(2));
      this.gammaScalpState.underlyingPrice = newSpot;

      // Update Net Delta: dDelta = Gamma * dS
      const dS = newSpot - this.gammaScalpState.initialSpotPrice;
      const newNetDelta = parseFloat((this.gammaScalpState.netGamma * (dS / (spot * 0.01))).toFixed(3));
      this.gammaScalpState.netDelta = newNetDelta;

      // Accrue daily theta decay cost
      const thetaAccrual = Math.abs(this.gammaScalpState.netTheta) / (86400 / 2);
      this.gammaScalpState.thetaDecayCostUsd = parseFloat((this.gammaScalpState.thetaDecayCostUsd + thetaAccrual).toFixed(2));

      // Check if rebalance threshold is triggered: |netDelta| >= threshold
      if (Math.abs(newNetDelta) >= this.gammaScalpState.rebalanceThresholdDelta) {
        // Dynamic gamma scalp trigger! Rebalance delta back to zero by selling/buying perp
        const scalpProfit = 0.5 * this.gammaScalpState.netGamma * Math.pow(Math.abs(dS), 1.2) * 0.08;
        this.gammaScalpState.accumulatedScalpPnlUsd = parseFloat((this.gammaScalpState.accumulatedScalpPnlUsd + scalpProfit).toFixed(2));
        this.gammaScalpState.netGammaHarvestUsd = parseFloat((this.gammaScalpState.accumulatedScalpPnlUsd - this.gammaScalpState.thetaDecayCostUsd).toFixed(2));
        this.gammaScalpState.rebalanceEventsCount += 1;
        this.gammaScalpState.initialSpotPrice = newSpot;
        this.gammaScalpState.netDelta = 0.0;
        this.gammaScalpState.lastRebalanceTime = Date.now();
        soundService.playOrderFilled();
      } else {
        this.gammaScalpState.netGammaHarvestUsd = parseFloat((this.gammaScalpState.accumulatedScalpPnlUsd - this.gammaScalpState.thetaDecayCostUsd).toFixed(2));
      }

      // Slightly perturb VRP baskets PnL
      this.vrpBaskets = this.vrpBaskets.map(b => {
        if (b.status !== 'ACTIVE') return b;
        const pnlDelta = (Math.random() - 0.45) * 45;
        return {
          ...b,
          unrealizedPnlUsd: parseFloat((b.unrealizedPnlUsd + pnlDelta).toFixed(2)),
        };
      });

      this.notifyListeners();
    }, 2000);
  }

  private tickInterval: any = null;

  public executeVrpBasket(asset: string, strategy: 'SHORT_STRADDLE' | 'IRON_CONDOR' | 'VOL_CARRY', notionalUsd: number): VrpTradeBasket {
    const term = this.termStructure.find(t => t.dte === 30) || this.termStructure[3];
    const newBasket: VrpTradeBasket = {
      id: `vrp-${strategy.toLowerCase()}-${Date.now().toString().slice(-6)}`,
      asset,
      strategy,
      notionalUsd,
      entryIv: term.atmIv,
      entryRv: term.realizedVol,
      vrpSpread: term.vrpSpread,
      unrealizedPnlUsd: 0.0,
      targetHarvestPnlUsd: parseFloat((notionalUsd * (term.vrpSpread / 100) * 0.4).toFixed(2)),
      status: 'ACTIVE',
      timestamp: Date.now(),
    };

    this.vrpBaskets.unshift(newBasket);
    soundService.playOrderPlaced();
    this.notifyListeners();
    return newBasket;
  }

  public closeVrpBasket(id: string): void {
    this.vrpBaskets = this.vrpBaskets.map(b => b.id === id ? { ...b, status: 'CLOSED' as const } : b);
    soundService.playPanicFlatten();
    this.notifyListeners();
  }

  public triggerManualDeltaZeroing(): void {
    // Manually force delta rebalancing back to zero
    this.gammaScalpState.initialSpotPrice = this.gammaScalpState.underlyingPrice;
    this.gammaScalpState.netDelta = 0.0;
    this.gammaScalpState.rebalanceEventsCount += 1;
    this.gammaScalpState.lastRebalanceTime = Date.now();
    soundService.playOrderFilled();
    this.notifyListeners();
  }

  public resetScalpingSimulation(): void {
    const spot = this.getSpotPrice(this.currentAsset);
    this.gammaScalpState = {
      underlyingPrice: spot,
      initialSpotPrice: spot,
      netDelta: 0.0,
      netGamma: 0.084,
      netVega: 1250,
      netTheta: -340,
      rebalanceThresholdDelta: 0.04,
      accumulatedScalpPnlUsd: 0.0,
      thetaDecayCostUsd: 0.0,
      netGammaHarvestUsd: 0.0,
      rebalanceEventsCount: 0,
      status: 'RUNNING',
      lastRebalanceTime: Date.now(),
    };
    soundService.playClick();
    this.notifyListeners();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(l => l());
  }
}

export const volatilitySurfaceService = VolatilitySurfaceService.getInstance();
