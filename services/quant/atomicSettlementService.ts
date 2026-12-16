import {
  AtomicSettlementState,
  SettlementChain,
  SettlementIntent,
  IntentSolver,
  SettlementBatch,
} from '../../types';
import { soundService } from '../system/soundService';

class AtomicSettlementService {
  private state: AtomicSettlementState;
  private listeners: Array<(state: AtomicSettlementState) => void> = [];
  private autoSolverTimer: number | null = null;

  constructor() {
    this.state = this.getInitialState();
  }

  private getInitialState(): AtomicSettlementState {
    const supportedChains: SettlementChain[] = [
      {
        id: 'ETH',
        name: 'Ethereum L1 Mainnet',
        symbol: 'ETH',
        icon: 'fa-ethereum',
        finalityLatencySec: 12.0,
        gasCostUsd: 1.45,
        tps: 18,
        verifierContract: '0x71c...99a4',
        status: 'ACTIVE',
      },
      {
        id: 'ARB',
        name: 'Arbitrum One Rollup',
        symbol: 'ARB',
        icon: 'fa-network-wired',
        finalityLatencySec: 1.2,
        gasCostUsd: 0.04,
        tps: 145,
        verifierContract: '0x32b...ff01',
        status: 'ACTIVE',
      },
      {
        id: 'SOL',
        name: 'Solana High-Performance SVM',
        symbol: 'SOL',
        icon: 'fa-sun',
        finalityLatencySec: 0.4,
        gasCostUsd: 0.002,
        tps: 2450,
        verifierContract: 'ZkSettle11111111111111111111111111111',
        status: 'ACTIVE',
      },
      {
        id: 'BASE',
        name: 'Coinbase Base L2',
        symbol: 'BASE',
        icon: 'fa-cube',
        finalityLatencySec: 1.5,
        gasCostUsd: 0.02,
        tps: 92,
        verifierContract: '0x88c...423e',
        status: 'ACTIVE',
      },
      {
        id: 'OP',
        name: 'Optimism Mainnet',
        symbol: 'OP',
        icon: 'fa-bolt',
        finalityLatencySec: 1.8,
        gasCostUsd: 0.03,
        tps: 76,
        verifierContract: '0x991...a78c',
        status: 'ACTIVE',
      },
      {
        id: 'AVAX',
        name: 'Avalanche C-Chain',
        symbol: 'AVAX',
        icon: 'fa-mountain',
        finalityLatencySec: 1.0,
        gasCostUsd: 0.08,
        tps: 88,
        verifierContract: '0x55a...e319',
        status: 'ACTIVE',
      },
    ];

    const solvers: IntentSolver[] = [
      {
        id: 'solv-01',
        name: 'Wintermute JIT Solver',
        code: 'WNTM-JIT',
        bondedStakeUsd: 85000000,
        fillSuccessRatePct: 99.9,
        avgSettlementSpeedSec: 1.4,
        totalVolumeSettledUsd: 1420000000,
        activeInventoryUsd: 45000000,
        status: 'ONLINE',
      },
      {
        id: 'solv-02',
        name: 'Jump Crypto Cross-Mesh Filler',
        code: 'JUMP-FILL',
        bondedStakeUsd: 72000000,
        fillSuccessRatePct: 99.7,
        avgSettlementSpeedSec: 1.2,
        totalVolumeSettledUsd: 1190000000,
        activeInventoryUsd: 38000000,
        status: 'ONLINE',
      },
      {
        id: 'solv-03',
        name: 'Jane Street Intent Relay',
        code: 'JS-RELAY',
        bondedStakeUsd: 110000000,
        fillSuccessRatePct: 99.95,
        avgSettlementSpeedSec: 0.9,
        totalVolumeSettledUsd: 2150000000,
        activeInventoryUsd: 62000000,
        status: 'ONLINE',
      },
      {
        id: 'solv-04',
        name: 'Flashbots SUAVE Execution Node',
        code: 'SUAVE-MEV',
        bondedStakeUsd: 55000000,
        fillSuccessRatePct: 99.8,
        avgSettlementSpeedSec: 1.6,
        totalVolumeSettledUsd: 840000000,
        activeInventoryUsd: 28000000,
        status: 'ONLINE',
      },
      {
        id: 'solv-05',
        name: 'Barter Dutch Auction Solver',
        code: 'BARTER-NL',
        bondedStakeUsd: 40000000,
        fillSuccessRatePct: 99.5,
        avgSettlementSpeedSec: 2.1,
        totalVolumeSettledUsd: 620000000,
        activeInventoryUsd: 22000000,
        status: 'ONLINE',
      },
    ];

    const activeIntents: SettlementIntent[] = [
      {
        id: 'INT-8801',
        clientEntity: 'Galaxy Digital OTC',
        sourceChain: 'ETH',
        destinationChain: 'SOL',
        offerAsset: 'USDC',
        offerAmount: 5000000,
        requestedAsset: 'SOL',
        requestedAmount: 33738.2,
        effectivePrice: 148.2,
        notionalUsd: 5000000,
        settlementType: 'DVP',
        solverAssigned: 'WNTM-JIT',
        fillerBondUsd: 6000000,
        status: 'SETTLED',
        zkProofHash: '0x9fa...421c',
        initiatedAt: '2 min ago',
        settlementDurationMs: 1240,
      },
      {
        id: 'INT-8802',
        clientEntity: 'FalconX Prime Desk',
        sourceChain: 'ARB',
        destinationChain: 'BASE',
        offerAsset: 'WBTC',
        offerAmount: 45.0,
        requestedAsset: 'USDC',
        requestedAmount: 3083400,
        effectivePrice: 68520,
        notionalUsd: 3083400,
        settlementType: 'PVP',
        solverAssigned: 'JS-RELAY',
        fillerBondUsd: 3700000,
        status: 'SETTLED',
        zkProofHash: '0x3dc...b109',
        initiatedAt: '5 min ago',
        settlementDurationMs: 980,
      },
      {
        id: 'INT-8803',
        clientEntity: 'Brevan Howard Alpha',
        sourceChain: 'ETH',
        destinationChain: 'ARB',
        offerAsset: 'stETH',
        offerAmount: 850.0,
        requestedAsset: 'USDC',
        requestedAmount: 2983500,
        effectivePrice: 3510,
        notionalUsd: 2983500,
        settlementType: 'DVP',
        solverAssigned: 'JUMP-FILL',
        fillerBondUsd: 3500000,
        status: 'ZK_FINALIZED',
        zkProofHash: '0x71e...8802',
        initiatedAt: '12 sec ago',
        settlementDurationMs: 1420,
      },
      {
        id: 'INT-8804',
        clientEntity: 'Cumberland DRW',
        sourceChain: 'SOL',
        destinationChain: 'ETH',
        offerAsset: 'SOL',
        offerAmount: 25000,
        requestedAsset: 'USDC',
        requestedAmount: 3705000,
        effectivePrice: 148.2,
        notionalUsd: 3705000,
        settlementType: 'DVP',
        solverAssigned: 'WNTM-JIT',
        fillerBondUsd: 4400000,
        status: 'SOLVER_BIDDING',
        zkProofHash: '0x000...pending',
        initiatedAt: 'Just now',
        settlementDurationMs: 0,
      },
      {
        id: 'INT-8805',
        clientEntity: 'Citadel Crypto Liquidity',
        sourceChain: 'BASE',
        destinationChain: 'SOL',
        offerAsset: 'USDC',
        offerAmount: 2200000,
        requestedAsset: 'SOL',
        requestedAmount: 14844.8,
        effectivePrice: 148.2,
        notionalUsd: 2200000,
        settlementType: 'PVP',
        solverAssigned: 'SUAVE-MEV',
        fillerBondUsd: 2600000,
        status: 'ESCROW_COMMITTED',
        zkProofHash: '0x000...pending',
        initiatedAt: 'Just now',
        settlementDurationMs: 0,
      },
    ];

    const settlementBatches: SettlementBatch[] = [
      {
        id: 'batch-4091',
        batchNumber: 4091,
        intentCount: 42,
        totalNotionalUsd: 84500000,
        netCashFlowEliminatedPct: 76.4,
        zkBatchProof: '0x99a...f881',
        stateRootHash: '0x321...e042',
        timestamp: '10 min ago',
      },
      {
        id: 'batch-4090',
        batchNumber: 4090,
        intentCount: 38,
        totalNotionalUsd: 71200000,
        netCashFlowEliminatedPct: 74.8,
        zkBatchProof: '0x88c...b220',
        stateRootHash: '0x642...a901',
        timestamp: '35 min ago',
      },
      {
        id: 'batch-4089',
        batchNumber: 4089,
        intentCount: 51,
        totalNotionalUsd: 96800000,
        netCashFlowEliminatedPct: 79.1,
        zkBatchProof: '0x44d...c112',
        stateRootHash: '0x129...dd44',
        timestamp: '1 hour ago',
      },
    ];

    return {
      supportedChains,
      activeIntents,
      solvers,
      settlementBatches,
      selectedIntentId: 'INT-8801',
      totalVolumeSettled24hUsd: 486200000,
      avgFinalityTimeSec: 1.15,
      totalSolverBondedStakeUsd: 362000000,
      activeDvPNotionalUsd: 16971900,
      netSettlementEfficiencyPct: 78.4,
      isAutoSolving: true,
    };
  }

  public getState(): AtomicSettlementState {
    return this.state;
  }

  public subscribe(listener: (state: AtomicSettlementState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.state));
  }

  public setSelectedIntent(intentId: string) {
    this.state.selectedIntentId = intentId;
    this.notify();
  }

  /**
   * Submit a new institutional cross-chain intent
   */
  public submitIntent(
    clientEntity: string,
    sourceChain: string,
    destChain: string,
    offerAsset: string,
    offerAmount: number,
    requestedAsset: string,
    requestedAmount: number,
    settlementType: 'DVP' | 'PVP'
  ): SettlementIntent {
    soundService.playOrderPlaced();
    const intentNum = Math.floor(8800 + Math.random() * 900);
    const notional = offerAsset.includes('USD') ? offerAmount : offerAmount * 68500;
    const price = notional / (requestedAsset.includes('USD') ? offerAmount : requestedAmount);

    const solver = this.state.solvers[Math.floor(Math.random() * this.state.solvers.length)];

    const newIntent: SettlementIntent = {
      id: `INT-${intentNum}`,
      clientEntity,
      sourceChain,
      destinationChain: destChain,
      offerAsset,
      offerAmount,
      requestedAsset,
      requestedAmount,
      effectivePrice: parseFloat(price.toFixed(2)),
      notionalUsd: Math.round(notional),
      settlementType,
      solverAssigned: solver.code,
      fillerBondUsd: Math.round(notional * 1.2),
      status: 'SOLVER_BIDDING',
      zkProofHash: '0x000...verifying',
      initiatedAt: 'Just now',
      settlementDurationMs: 0,
    };

    this.state = {
      ...this.state,
      activeIntents: [newIntent, ...this.state.activeIntents],
      activeDvPNotionalUsd: this.state.activeDvPNotionalUsd + notional,
    };

    this.notify();

    // Auto-progress to ZK_FINALIZED and SETTLED
    setTimeout(() => {
      this.finalizeIntent(newIntent.id);
    }, 1800);

    return newIntent;
  }

  /**
   * Finalize intent with cryptographic zk-proof
   */
  public finalizeIntent(intentId: string) {
    soundService.playOrderFilled();
    const randZk = '0x' + Array.from({ length: 6 }, () => Math.floor(Math.random() * 16).toString(16)).join('') + '...zk';
    
    this.state.activeIntents = this.state.activeIntents.map((intent) => {
      if (intent.id === intentId) {
        return {
          ...intent,
          status: 'SETTLED' as const,
          zkProofHash: randZk,
          settlementDurationMs: Math.floor(950 + Math.random() * 600),
        };
      }
      return intent;
    });

    this.state.totalVolumeSettled24hUsd += 2500000;
    this.notify();
  }

  /**
   * Execute Multilateral Batch ZK Rollup Finality
   */
  public executeBatchRollup(): SettlementBatch {
    soundService.playAlert();
    const batchNumber = this.state.settlementBatches.length + 4092;
    const count = this.state.activeIntents.length;
    const notional = this.state.activeIntents.reduce((s, i) => s + i.notionalUsd, 0);

    const newBatch: SettlementBatch = {
      id: `batch-${batchNumber}`,
      batchNumber,
      intentCount: count,
      totalNotionalUsd: notional,
      netCashFlowEliminatedPct: 78.2,
      zkBatchProof: '0x' + Math.random().toString(16).substring(2, 8) + '...batch',
      stateRootHash: '0x' + Math.random().toString(16).substring(2, 8) + '...root',
      timestamp: 'Just now',
    };

    // Mark all intents settled
    this.state.activeIntents = this.state.activeIntents.map((i) => ({
      ...i,
      status: 'SETTLED' as const,
      zkProofHash: newBatch.zkBatchProof,
    }));

    this.state.settlementBatches = [newBatch, ...this.state.settlementBatches];
    this.notify();
    return newBatch;
  }
}

export const atomicSettlementService = new AtomicSettlementService();
