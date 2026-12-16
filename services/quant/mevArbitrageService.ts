import { 
  TriangularArbitragePath, 
  CexDexSpreadOpportunity, 
  FlashLoanSimulationConfig, 
  FlashLoanExecutionResult, 
  MempoolSandwichDetection, 
  MevArbitrageState 
} from '../../types';
import { soundService } from '../system/soundService';

export class MevArbitrageService {
  private state: MevArbitrageState;
  private listeners: Array<(state: MevArbitrageState) => void> = [];
  private cycleScannerTimer: any = null;
  private mempoolRadarTimer: any = null;

  constructor() {
    this.state = {
      triangularPaths: this.getInitialTriangularPaths(),
      cexDexOpportunities: this.getInitialCexDexOpportunities(),
      mempoolThreats: this.getInitialMempoolThreats(),
      executionHistory: this.getInitialExecutionHistory(),
      totalMevCapturedUsd: 412890.50,
      totalGasConsumedUsd: 38450.20,
      averageRoiBps: 24.6,
      activeArbBotsOnline: 18,
      activeFlashProvidersCount: 4,
      activeSimulation: {
        provider: 'AAVE_V3',
        borrowAsset: 'USDC',
        borrowAmountUsd: 1500000, // $1.5M uncollateralized flash loan
        feeRatePct: 0.05,
        gasGwei: 24,
        priorityFeeGwei: 3.5,
        builderBribePct: 85, // 85% Flashbots bundle tip to block builder
        executionRoute: ['Aave v3 FlashBorrow', 'Uniswap v3 Swap', 'Curve TriCrypto Swap', 'Aave v3 Repay']
      }
    };

    this.startRadarScanners();
  }

  // ==========================================
  // BELLMAN-FORD TRIANGULATION & PATHFINDING
  // ==========================================
  public calculateNegativeCycleArbitrage(
    rates: [number, number, number],
    feesPct: [number, number, number]
  ): { grossProfitBps: number; isProfitable: boolean; logSum: number } {
    // Edge weight w(u, v) = -ln(R * (1 - fee))
    const effRates = rates.map((r, i) => r * (1 - feesPct[i] / 100));
    const logWeights = effRates.map(er => -Math.log(er));
    const logSum = logWeights.reduce((a, b) => a + b, 0);

    // Negative log sum indicates profitable circular path: Product(effRates) > 1
    const product = effRates.reduce((a, b) => a * b, 1);
    const grossProfitBps = (product - 1) * 10000;

    return {
      grossProfitBps: Number(grossProfitBps.toFixed(2)),
      isProfitable: grossProfitBps > 0,
      logSum: Number(logSum.toFixed(6))
    };
  }

  // ==========================================
  // ATOMIC FLASH LOAN ARBITRAGE SIMULATOR
  // ==========================================
  public executeFlashArbitrage(
    pathId: string, 
    customBorrowUsd?: number
  ): FlashLoanExecutionResult | null {
    const path = this.state.triangularPaths.find(p => p.id === pathId);
    if (!path) return null;

    path.status = 'EXECUTING';
    this.notifyListeners();

    const borrowAmount = customBorrowUsd || path.optimalInputUsd;
    const providerFeePct = this.state.activeSimulation.provider === 'AAVE_V3' ? 0.05 : 0.0;
    const flashLoanFeeUsd = (borrowAmount * providerFeePct) / 100;

    // Gross revenue from circular spread
    const grossRevenueUsd = (borrowAmount * path.grossProfitBps) / 10000;

    // Gas & Builder Bribe Modeling
    const gasUnits = 285000;
    const gweiPrice = this.state.activeSimulation.gasGwei + this.state.activeSimulation.priorityFeeGwei;
    const ethPriceUsd = 3485;
    const gasCostUsd = ((gasUnits * gweiPrice) / 1e9) * ethPriceUsd;

    const netOperatingProfit = grossRevenueUsd - flashLoanFeeUsd - gasCostUsd;
    const builderTipUsd = netOperatingProfit > 0 
      ? (netOperatingProfit * (this.state.activeSimulation.builderBribePct / 100))
      : 0;
    const netProfitUsd = netOperatingProfit - builderTipUsd;
    const netRoiPct = (netProfitUsd / borrowAmount) * 100;

    const result: FlashLoanExecutionResult = {
      txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
      timestamp: Date.now(),
      strategyType: 'TRIANGULAR_ARBITRAGE',
      chain: path.chain,
      borrowedAmountUsd: borrowAmount,
      grossRevenueUsd: Number(grossRevenueUsd.toFixed(2)),
      flashLoanFeeUsd: Number(flashLoanFeeUsd.toFixed(2)),
      gasCostUsd: Number(gasCostUsd.toFixed(2)),
      builderTipUsd: Number(builderTipUsd.toFixed(2)),
      netProfitUsd: Number(netProfitUsd.toFixed(2)),
      netRoiPct: Number(netRoiPct.toFixed(4)),
      status: netProfitUsd > 0 ? 'CONFIRMED' : 'REVERTED',
      blockNumber: 21085420 + Math.floor(Math.random() * 200),
      gasUsed: gasUnits
    };

    path.status = 'CAPTURED';
    this.state.executionHistory.unshift(result);
    if (this.state.executionHistory.length > 50) this.state.executionHistory.pop();

    if (result.status === 'CONFIRMED') {
      this.state.totalMevCapturedUsd += result.netProfitUsd;
      this.state.totalGasConsumedUsd += result.gasCostUsd;
      soundService.playSuccess();
    } else {
      soundService.playError();
    }

    this.notifyListeners();
    return result;
  }

  public executeCexDexArbitrage(oppId: string, customBorrowUsd?: number): FlashLoanExecutionResult | null {
    const opp = this.state.cexDexOpportunities.find(o => o.id === oppId);
    if (!opp) return null;

    const borrowAmount = customBorrowUsd || Math.min(opp.availableCapacityUsd, 1000000);
    const providerFeePct = this.state.activeSimulation.provider === 'AAVE_V3' ? 0.05 : 0.0;
    const flashLoanFeeUsd = (borrowAmount * providerFeePct) / 100;

    const grossRevenueUsd = (borrowAmount * opp.spreadBps) / 10000;
    const gasCostUsd = 45.50;
    const netOperatingProfit = grossRevenueUsd - flashLoanFeeUsd - gasCostUsd;
    const builderTipUsd = netOperatingProfit > 0 
      ? (netOperatingProfit * (this.state.activeSimulation.builderBribePct / 100))
      : 0;
    const netProfitUsd = netOperatingProfit - builderTipUsd;
    const netRoiPct = (netProfitUsd / borrowAmount) * 100;

    const result: FlashLoanExecutionResult = {
      txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
      timestamp: Date.now(),
      strategyType: 'CEX_DEX_SPREAD',
      chain: opp.chain,
      borrowedAmountUsd: borrowAmount,
      grossRevenueUsd: Number(grossRevenueUsd.toFixed(2)),
      flashLoanFeeUsd: Number(flashLoanFeeUsd.toFixed(2)),
      gasCostUsd: Number(gasCostUsd.toFixed(2)),
      builderTipUsd: Number(builderTipUsd.toFixed(2)),
      netProfitUsd: Number(netProfitUsd.toFixed(2)),
      netRoiPct: Number(netRoiPct.toFixed(4)),
      status: 'CONFIRMED',
      blockNumber: 21085450 + Math.floor(Math.random() * 200),
      gasUsed: 195000
    };

    this.state.executionHistory.unshift(result);
    this.state.totalMevCapturedUsd += result.netProfitUsd;
    this.state.totalGasConsumedUsd += result.gasCostUsd;
    soundService.playSuccess();
    this.notifyListeners();
    return result;
  }

  public updateSimulationConfig(newConfig: Partial<FlashLoanSimulationConfig>): void {
    this.state.activeSimulation = {
      ...this.state.activeSimulation,
      ...newConfig
    };
    this.notifyListeners();
  }

  // ==========================================
  // REAL-TIME RADAR BACKGROUND ENGINE
  // ==========================================
  private startRadarScanners(): void {
    if (this.cycleScannerTimer) clearInterval(this.cycleScannerTimer);
    if (this.mempoolRadarTimer) clearInterval(this.mempoolRadarTimer);

    // Dynamic price drift for cyclic arbitrage paths
    this.cycleScannerTimer = setInterval(() => {
      if (this.listeners.length === 0) return;
      this.state.triangularPaths.forEach(path => {
        if (path.status !== 'EXECUTING') {
          const delta = (Math.random() - 0.48) * 2.5;
          path.grossProfitBps = Math.max(4.0, Number((path.grossProfitBps + delta).toFixed(1)));
          path.netProfitUsd = Number(((path.optimalInputUsd * path.grossProfitBps) / 10000 - path.estimatedGasUsd).toFixed(2));
        }
      });

      this.state.cexDexOpportunities.forEach(opp => {
        const delta = (Math.random() - 0.48) * 2.0;
        opp.spreadBps = Math.max(3.5, Number((opp.spreadBps + delta).toFixed(1)));
        opp.netProfitAfterGasUsd = Number(((opp.availableCapacityUsd * opp.spreadBps) / 10000 - 45).toFixed(2));
      });

      this.notifyListeners();
    }, 3800);

    // Mempool pending sandwich attacker detector stream
    this.mempoolRadarTimer = setInterval(() => {
      if (this.listeners.length === 0) return;
      if (Math.random() < 0.4) {
        const tokens = ['ETH', 'SOL', 'UNI', 'PEPE', 'LINK', 'AAVE', 'MKR'];
        const chosenToken = tokens[Math.floor(Math.random() * tokens.length)];
        const amount = Math.floor(15000 + Math.random() * 450000);
        const slippage = Number((0.5 + Math.random() * 2.5).toFixed(1));
        const attackerBots = ['jaredfromsubway.eth', 'arbis-mev-0x7a...', 'bot:0x882b...', 'builder-titan-0x12...'];
        const bot = attackerBots[Math.floor(Math.random() * attackerBots.length)];

        const newThreat: MempoolSandwichDetection = {
          txHash: `0x${Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}...`,
          victimAddress: `0x${Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}...`,
          tokenIn: 'USDC',
          tokenOut: chosenToken,
          victimAmountInUsd: amount,
          slippageTolerancePct: slippage,
          threatLevel: slippage > 1.5 ? 'CRITICAL' : slippage > 0.8 ? 'HIGH' : 'MODERATE',
          detectedAttacker: bot,
          frontrunGasPriceGwei: Number((28 + Math.random() * 40).toFixed(1)),
          potentialLossUsd: Number(((amount * slippage) / 100).toFixed(2)),
          mevShieldStatus: Math.random() > 0.35 ? 'PROTECTED_BY_PRIVATE_RPC' : 'EXPOSED',
          timestamp: Date.now()
        };

        this.state.mempoolThreats.unshift(newThreat);
        if (this.state.mempoolThreats.length > 25) this.state.mempoolThreats.pop();
        this.notifyListeners();
      }
    }, 4500);
  }

  // ==========================================
  // INITIAL SEED DATA
  // ==========================================
  private getInitialTriangularPaths(): TriangularArbitragePath[] {
    return [
      {
        id: 'TRI-ETH-01',
        chain: 'ETHEREUM',
        pairs: ['WBTC/USDC', 'WETH/WBTC', 'WETH/USDC'],
        venues: ['Uniswap v3 (0.05%)', 'Binance CeFi OrderBook', 'Curve TriCrypto'],
        rates: [66250.0, 0.0526, 3485.0],
        logWeightSum: -0.00284,
        grossProfitBps: 28.4,
        netProfitUsd: 4125.00,
        optimalInputUsd: 1500000,
        recommendedFlashLoanVenue: 'Aave v3 (0.05% fee)',
        estimatedGasUsd: 135.00,
        status: 'DETECTED',
        timestamp: Date.now() - 12000
      },
      {
        id: 'TRI-ARB-02',
        chain: 'ARBITRUM',
        pairs: ['ARB/USDC', 'WETH/ARB', 'WETH/USDC'],
        venues: ['Camelot DEX', 'Uniswap v3 (0.30%)', 'Binance Spot'],
        rates: [0.582, 5988.0, 3485.0],
        logWeightSum: -0.00345,
        grossProfitBps: 34.5,
        netProfitUsd: 2680.00,
        optimalInputUsd: 800000,
        recommendedFlashLoanVenue: 'Balancer v2 (0.00% fee)',
        estimatedGasUsd: 4.80,
        status: 'DETECTED',
        timestamp: Date.now() - 24000
      },
      {
        id: 'TRI-SOL-03',
        chain: 'SOLANA',
        pairs: ['SOL/USDC', 'JUP/SOL', 'JUP/USDC'],
        venues: ['Raydium CLMM', 'Orca Whirlpools', 'Meteora DLMM'],
        rates: [152.4, 0.0068, 1.04],
        logWeightSum: -0.00215,
        grossProfitBps: 21.5,
        netProfitUsd: 1980.00,
        optimalInputUsd: 950000,
        recommendedFlashLoanVenue: 'Solend / MarginFi Flash',
        estimatedGasUsd: 0.12,
        status: 'DETECTED',
        timestamp: Date.now() - 36000
      },
      {
        id: 'TRI-BASE-04',
        chain: 'BASE',
        pairs: ['AERO/USDC', 'WETH/AERO', 'WETH/USDC'],
        venues: ['Aerodrome Slipstream', 'Uniswap v3', 'Coinbase Institutional'],
        rates: [1.25, 2788.0, 3485.0],
        logWeightSum: -0.00195,
        grossProfitBps: 19.5,
        netProfitUsd: 1120.00,
        optimalInputUsd: 600000,
        recommendedFlashLoanVenue: 'Aave v3 Base',
        estimatedGasUsd: 1.20,
        status: 'DETECTED',
        timestamp: Date.now() - 48000
      }
    ];
  }

  private getInitialCexDexOpportunities(): CexDexSpreadOpportunity[] {
    return [
      {
        id: 'CEXDEX-BTC-01',
        asset: 'BTC',
        chain: 'Ethereum Mainnet',
        cexVenue: 'Binance Spot',
        dexVenue: 'Uniswap v3 (0.05%)',
        cexPrice: 66250.0,
        dexPrice: 66425.0,
        spreadBps: 26.4,
        direction: 'BUY_CEX_SELL_DEX',
        availableCapacityUsd: 2450000,
        netProfitAfterGasUsd: 6420.00,
        liquidityPoolAddress: '0xCBCdBF4B4b2CE5156dd058E8Ab4097e3',
        poolFeeTier: '0.05%',
        updatedAt: Date.now() - 5000
      },
      {
        id: 'CEXDEX-ETH-02',
        asset: 'ETH',
        chain: 'Ethereum Mainnet',
        cexVenue: 'Coinbase Pro',
        dexVenue: 'Curve Finance (stETH/ETH)',
        cexPrice: 3485.0,
        dexPrice: 3494.5,
        spreadBps: 27.2,
        direction: 'BUY_CEX_SELL_DEX',
        availableCapacityUsd: 3800000,
        netProfitAfterGasUsd: 10280.00,
        liquidityPoolAddress: '0xDC24316b9AE028F1497c275EB9192a3E',
        poolFeeTier: '0.04%',
        updatedAt: Date.now() - 8000
      },
      {
        id: 'CEXDEX-SOL-03',
        asset: 'SOL',
        chain: 'Solana',
        cexVenue: 'Bybit Spot',
        dexVenue: 'Raydium Concentrated Pool',
        cexPrice: 152.4,
        dexPrice: 152.95,
        spreadBps: 36.1,
        direction: 'BUY_CEX_SELL_DEX',
        availableCapacityUsd: 1200000,
        netProfitAfterGasUsd: 4320.00,
        liquidityPoolAddress: '2QdheG3yXvX4tqBqG...',
        poolFeeTier: '0.05%',
        updatedAt: Date.now() - 11000
      }
    ];
  }

  private getInitialMempoolThreats(): MempoolSandwichDetection[] {
    return [
      {
        txHash: '0x9b1a82f3...e412',
        victimAddress: '0x4f88...a92b',
        tokenIn: 'USDC',
        tokenOut: 'PEPE',
        victimAmountInUsd: 285000,
        slippageTolerancePct: 2.5,
        threatLevel: 'CRITICAL',
        detectedAttacker: 'jaredfromsubway.eth',
        frontrunGasPriceGwei: 48.5,
        potentialLossUsd: 7125.00,
        mevShieldStatus: 'EXPOSED',
        timestamp: Date.now() - 3000
      },
      {
        txHash: '0x5c7210e8...d914',
        victimAddress: '0x712a...f401',
        tokenIn: 'USDC',
        tokenOut: 'WETH',
        victimAmountInUsd: 650000,
        slippageTolerancePct: 0.8,
        threatLevel: 'HIGH',
        detectedAttacker: 'arbis-mev-0x7a...',
        frontrunGasPriceGwei: 32.0,
        potentialLossUsd: 5200.00,
        mevShieldStatus: 'PROTECTED_BY_PRIVATE_RPC',
        timestamp: Date.now() - 7500
      }
    ];
  }

  private getInitialExecutionHistory(): FlashLoanExecutionResult[] {
    return [
      {
        txHash: '0x7a28e9f1a0b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9',
        timestamp: Date.now() - 140000,
        strategyType: 'TRIANGULAR_ARBITRAGE',
        chain: 'ETHEREUM',
        borrowedAmountUsd: 1500000,
        grossRevenueUsd: 4260.00,
        flashLoanFeeUsd: 750.00,
        gasCostUsd: 142.50,
        builderTipUsd: 2862.38, // 85% of net profit
        netProfitUsd: 505.12,
        netRoiPct: 0.0337,
        status: 'CONFIRMED',
        blockNumber: 21085390,
        gasUsed: 284100
      },
      {
        txHash: '0x1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c',
        timestamp: Date.now() - 320000,
        strategyType: 'CEX_DEX_SPREAD',
        chain: 'ARBITRUM',
        borrowedAmountUsd: 850000,
        grossRevenueUsd: 3120.00,
        flashLoanFeeUsd: 0.00, // Balancer 0% fee
        gasCostUsd: 5.20,
        builderTipUsd: 2647.58,
        netProfitUsd: 467.22,
        netRoiPct: 0.0550,
        status: 'CONFIRMED',
        blockNumber: 21085180,
        gasUsed: 198000
      }
    ];
  }

  // ==========================================
  // SUBSCRIPTIONS
  // ==========================================
  public getState(): MevArbitrageState {
    return this.state;
  }

  public subscribe(listener: (state: MevArbitrageState) => void): () => void {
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

export const mevArbitrageService = new MevArbitrageService();
