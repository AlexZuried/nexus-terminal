/**
 * Post-Quantum Cryptography (PQC), ZK Proof-of-Solvency & Verifiable Intent Mesh
 * Phase 48 Institutional Architecture
 * Standards: NIST FIPS 203 (ML-KEM) • NIST FIPS 204 (ML-DSA) • PLONK Proof-of-Solvency • Atomic DvP
 */

import {
  PqcAlgorithm,
  PqcKeySpecification,
  ZkSolvencyAttestation,
  VerifiableIntentItem,
  PqcClearingState,
} from '../types';

export class PqcClearingService {
  private static instance: PqcClearingService;
  private state: PqcClearingState;

  private constructor() {
    this.state = this.buildInitialState();
  }

  public static getInstance(): PqcClearingService {
    if (!PqcClearingService.instance) {
      PqcClearingService.instance = new PqcClearingService();
    }
    return PqcClearingService.instance;
  }

  private buildInitialState(): PqcClearingState {
    const activePqcKeys: PqcKeySpecification[] = [
      {
        algorithm: 'ML-KEM-768',
        nistStandard: 'FIPS 203',
        securityCategory: 3,
        publicKeyLengthBytes: 1184,
        cipherTextOrSignatureLengthBytes: 1088,
        encapsulationLatencyUs: 22.4,
        decapsulationLatencyUs: 28.1,
        status: 'ACTIVE_STANDARDIZED',
      },
      {
        algorithm: 'ML-KEM-1024',
        nistStandard: 'FIPS 203',
        securityCategory: 5,
        publicKeyLengthBytes: 1568,
        cipherTextOrSignatureLengthBytes: 1568,
        encapsulationLatencyUs: 34.6,
        decapsulationLatencyUs: 41.2,
        status: 'ACTIVE_STANDARDIZED',
      },
      {
        algorithm: 'ML-DSA-65',
        nistStandard: 'FIPS 204',
        securityCategory: 3,
        publicKeyLengthBytes: 1952,
        cipherTextOrSignatureLengthBytes: 3309,
        encapsulationLatencyUs: 48.0,
        decapsulationLatencyUs: 32.5,
        status: 'ACTIVE_STANDARDIZED',
      },
      {
        algorithm: 'ML-DSA-87',
        nistStandard: 'FIPS 204',
        securityCategory: 5,
        publicKeyLengthBytes: 2592,
        cipherTextOrSignatureLengthBytes: 4627,
        encapsulationLatencyUs: 62.0,
        decapsulationLatencyUs: 44.8,
        status: 'ACTIVE_STANDARDIZED',
      },
      {
        algorithm: 'HYBRID-ECDSA-ML-DSA',
        nistStandard: 'FIPS 204',
        securityCategory: 5,
        publicKeyLengthBytes: 2656,
        cipherTextOrSignatureLengthBytes: 4691,
        encapsulationLatencyUs: 71.5,
        decapsulationLatencyUs: 52.0,
        status: 'MIGRATING',
      },
    ];

    const latestSolvencyAttestation: ZkSolvencyAttestation = {
      proofId: 'ZK_SOLV_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      timestamp: new Date().toISOString(),
      merkleSumRootHash: '0x8f4d1e29a0c8b35f6e7d9a1b2c4e5f7a9b0c2d3e4f5a6b7c8d9e0f1a2b3c4d5e',
      totalReserveAssetsUsd: 142850000.0,
      totalCustomerLiabilitiesUsd: 135400000.0,
      solvencyRatioPercent: 105.5,
      anonymizedClientCommitmentCount: 4820,
      circuitType: 'PLONK_KZG_16',
      proofVerificationLatencyMs: 14.8,
      attestationStatus: 'VERIFIED_SOLVENT',
      onChainAttestationTx: '0x71a9f0e2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0',
    };

    const activeIntents: VerifiableIntentItem[] = [
      {
        intentId: 'INTENT_9A4F',
        timestamp: new Date(Date.now() - 1000 * 45).toISOString(),
        clientAccountId: 'nexus_prime_fund_01',
        sourceAsset: 'BTC',
        targetAsset: 'USDC',
        sourceAmount: 15.0,
        minTargetAmount: 1263000.0,
        maxSlippageBps: 2.5,
        deadlineEpochMs: Date.now() + 1000 * 300,
        pqcSignatureAlgorithm: 'ML-DSA-87',
        pqcSignatureHash: '0x3f12a9bc8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a',
        assignedSolverId: 'wintermute_pqc_solver',
        settlementLatencyMs: 240,
        dvpStatus: 'SETTLED_DVP',
      },
      {
        intentId: 'INTENT_3B8C',
        timestamp: new Date(Date.now() - 1000 * 18).toISOString(),
        clientAccountId: 'qcp_capital_vault',
        sourceAsset: 'ETH',
        targetAsset: 'USDT',
        sourceAmount: 250.0,
        minTargetAmount: 671250.0,
        maxSlippageBps: 3.0,
        deadlineEpochMs: Date.now() + 1000 * 300,
        pqcSignatureAlgorithm: 'ML-DSA-65',
        pqcSignatureHash: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b',
        assignedSolverId: 'flow_traders_pqc',
        settlementLatencyMs: 195,
        dvpStatus: 'SETTLED_DVP',
      },
      {
        intentId: 'INTENT_7E1D',
        timestamp: new Date(Date.now() - 1000 * 5).toISOString(),
        clientAccountId: 'cumberland_drw_desk',
        sourceAsset: 'SOL',
        targetAsset: 'USDC',
        sourceAmount: 5000.0,
        minTargetAmount: 912500.0,
        maxSlippageBps: 4.0,
        deadlineEpochMs: Date.now() + 1000 * 300,
        pqcSignatureAlgorithm: 'ML-DSA-87',
        pqcSignatureHash: '0x1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c',
        assignedSolverId: 'jump_crypto_solver',
        settlementLatencyMs: 110,
        dvpStatus: 'ATOMIC_SETTLING',
      },
      {
        intentId: 'INTENT_2C9E',
        timestamp: new Date().toISOString(),
        clientAccountId: 'galaxy_digital_trading',
        sourceAsset: 'BTC',
        targetAsset: 'USDT',
        sourceAmount: 8.5,
        minTargetAmount: 715700.0,
        maxSlippageBps: 2.0,
        deadlineEpochMs: Date.now() + 1000 * 300,
        pqcSignatureAlgorithm: 'ML-DSA-87',
        pqcSignatureHash: '0x4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a',
        assignedSolverId: 'Pending Solver Auction',
        settlementLatencyMs: 0,
        dvpStatus: 'PENDING_MATCH',
      },
    ];

    return {
      systemMode: 'HYBRID_TRANSITION',
      quantumResistanceScore: 92.5,
      activePqcKeys,
      latestSolvencyAttestation,
      activeIntents,
      totalSettledVolumeUsd: 489200000.0,
      atomicSettlementSuccessRate: 99.88,
      averageClearingLatencyMs: 182,
    };
  }

  public getState(): PqcClearingState {
    return this.state;
  }

  public triggerSolvencyAttestation(): ZkSolvencyAttestation {
    const assets = 142850000.0 + (Math.random() * 2000000 - 1000000);
    const liabilities = 135400000.0 + (Math.random() * 1000000 - 500000);
    const ratio = Math.round((assets / liabilities) * 10000) / 100;

    const newAttestation: ZkSolvencyAttestation = {
      proofId: 'ZK_SOLV_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      timestamp: new Date().toISOString(),
      merkleSumRootHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      totalReserveAssetsUsd: Math.round(assets),
      totalCustomerLiabilitiesUsd: Math.round(liabilities),
      solvencyRatioPercent: ratio,
      anonymizedClientCommitmentCount: 4820 + Math.floor(Math.random() * 10),
      circuitType: 'PLONK_KZG_16',
      proofVerificationLatencyMs: Math.round((12.5 + Math.random() * 4.0) * 10) / 10,
      attestationStatus: ratio >= 100.0 ? 'VERIFIED_SOLVENT' : 'DEFICIT_WARNING',
      onChainAttestationTx: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
    };

    this.state.latestSolvencyAttestation = newAttestation;
    return newAttestation;
  }

  public createVerifiableIntent(
    clientAccountId: string,
    sourceAsset: string,
    targetAsset: string,
    sourceAmount: number,
    minTargetAmount: number,
    algorithm: PqcAlgorithm = 'ML-DSA-87'
  ): VerifiableIntentItem {
    const newIntent: VerifiableIntentItem = {
      intentId: 'INTENT_' + Math.random().toString(36).substring(2, 6).toUpperCase(),
      timestamp: new Date().toISOString(),
      clientAccountId: clientAccountId || 'institutional_trader_desk',
      sourceAsset,
      targetAsset,
      sourceAmount,
      minTargetAmount,
      maxSlippageBps: 2.0,
      deadlineEpochMs: Date.now() + 1000 * 300,
      pqcSignatureAlgorithm: algorithm,
      pqcSignatureHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      assignedSolverId: 'wintermute_pqc_solver',
      settlementLatencyMs: Math.floor(Math.random() * 80 + 140),
      dvpStatus: 'SETTLED_DVP',
    };

    this.state.activeIntents.unshift(newIntent);
    if (this.state.activeIntents.length > 25) {
      this.state.activeIntents.pop();
    }

    this.state.totalSettledVolumeUsd += minTargetAmount;
    return newIntent;
  }

  public setSystemMode(mode: PqcClearingState['systemMode']): PqcClearingState {
    this.state.systemMode = mode;
    this.state.quantumResistanceScore = mode === 'PURE_PQC_ENFORCED' ? 100.0 : 92.5;
    return this.state;
  }

  public stepIntentLifecycle(): PqcClearingState {
    this.state.activeIntents.forEach((item) => {
      if (item.dvpStatus === 'PENDING_MATCH') {
        item.dvpStatus = 'PQC_VERIFYING';
        item.assignedSolverId = 'flow_traders_pqc';
      } else if (item.dvpStatus === 'PQC_VERIFYING') {
        item.dvpStatus = 'ATOMIC_SETTLING';
      } else if (item.dvpStatus === 'ATOMIC_SETTLING') {
        item.dvpStatus = 'SETTLED_DVP';
        item.settlementLatencyMs = Math.floor(Math.random() * 60 + 130);
      }
    });

    return this.state;
  }
}

export const pqcClearingService = PqcClearingService.getInstance();
