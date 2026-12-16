/**
 * Sovereign Interbank Liquidity Mesh & Cross-Border wCBDC Clearing Service
 * Phase 51 Institutional Architecture
 * Standards: BIS Project Agorá Unified Ledger • BIS mBridge • Canton Network Sub-Transaction Privacy • Atomic PvP/DvP
 */

import {
  CbdcProtocol,
  SovereignCurrency,
  CentralBankNode,
  CrossBorderCorridor,
  ProgrammablePvpInstruction,
  SovereignCbdcState,
} from '../types';

export class SovereignCbdcService {
  private static instance: SovereignCbdcService;
  private state: SovereignCbdcState;

  private constructor() {
    this.state = this.buildInitialState();
  }

  public static getInstance(): SovereignCbdcService {
    if (!SovereignCbdcService.instance) {
      SovereignCbdcService.instance = new SovereignCbdcService();
    }
    return SovereignCbdcService.instance;
  }

  private buildInitialCentralBanks(): CentralBankNode[] {
    return [
      {
        bankId: 'FRB_NEW_YORK',
        name: 'Federal Reserve Bank of New York',
        jurisdiction: 'United States',
        currency: 'wUSD',
        rtgsSystem: 'Fedwire / FedNow RTGS',
        totalMintedWcbdc: 8450000000,
        activeCommercialBanks: 48,
        status: 'ONLINE_SYNCHRONIZED',
      },
      {
        bankId: 'ECB_FRANKFURT',
        name: 'European Central Bank',
        jurisdiction: 'Eurosystem',
        currency: 'wEUR',
        rtgsSystem: 'TARGET2 / TIPS',
        totalMintedWcbdc: 6200000000,
        activeCommercialBanks: 52,
        status: 'ONLINE_SYNCHRONIZED',
      },
      {
        bankId: 'SNB_ZURICH',
        name: 'Swiss National Bank',
        jurisdiction: 'Switzerland',
        currency: 'wCHF',
        rtgsSystem: 'SIC / Project Helvetia',
        totalMintedWcbdc: 3100000000,
        activeCommercialBanks: 24,
        status: 'ONLINE_SYNCHRONIZED',
      },
      {
        bankId: 'BOJ_TOKYO',
        name: 'Bank of Japan',
        jurisdiction: 'Japan',
        currency: 'wJPY',
        rtgsSystem: 'BOJ-NET RTGS',
        totalMintedWcbdc: 980000000000,
        activeCommercialBanks: 38,
        status: 'ONLINE_SYNCHRONIZED',
      },
      {
        bankId: 'BOE_LONDON',
        name: 'Bank of England',
        jurisdiction: 'United Kingdom',
        currency: 'wGBP',
        rtgsSystem: 'CHAPS Real-Time',
        totalMintedWcbdc: 3850000000,
        activeCommercialBanks: 32,
        status: 'ONLINE_SYNCHRONIZED',
      },
      {
        bankId: 'MAS_SINGAPORE',
        name: 'Monetary Authority of Singapore',
        jurisdiction: 'Singapore',
        currency: 'wSGD',
        rtgsSystem: 'MEPS+ / Project Ubin',
        totalMintedWcbdc: 2450000000,
        activeCommercialBanks: 28,
        status: 'ONLINE_SYNCHRONIZED',
      },
    ];
  }

  private buildInitialCorridors(): CrossBorderCorridor[] {
    return [
      {
        corridorId: 'USD_EUR_AGORA',
        baseCurrency: 'wUSD',
        quoteCurrency: 'wEUR',
        fxRate: 1.0852,
        dailySettledVolumeUsd: 540000000,
        averagePvpLatencyMs: 92,
        nostroFloatSavedUsd: 142000000,
        status: 'ACTIVE_PV_P',
      },
      {
        corridorId: 'USD_CHF_HELVETIA',
        baseCurrency: 'wUSD',
        quoteCurrency: 'wCHF',
        fxRate: 0.8845,
        dailySettledVolumeUsd: 320000000,
        averagePvpLatencyMs: 84,
        nostroFloatSavedUsd: 88000000,
        status: 'ACTIVE_PV_P',
      },
      {
        corridorId: 'USD_JPY_BRIDGE',
        baseCurrency: 'wUSD',
        quoteCurrency: 'wJPY',
        fxRate: 152.4,
        dailySettledVolumeUsd: 410000000,
        averagePvpLatencyMs: 110,
        nostroFloatSavedUsd: 112000000,
        status: 'ACTIVE_PV_P',
      },
      {
        corridorId: 'EUR_CHF_CANTON',
        baseCurrency: 'wEUR',
        quoteCurrency: 'wCHF',
        fxRate: 0.9598,
        dailySettledVolumeUsd: 180000000,
        averagePvpLatencyMs: 76,
        nostroFloatSavedUsd: 48000000,
        status: 'ACTIVE_PV_P',
      },
      {
        corridorId: 'GBP_USD_CHAPS',
        baseCurrency: 'wGBP',
        quoteCurrency: 'wUSD',
        fxRate: 1.298,
        dailySettledVolumeUsd: 290000000,
        averagePvpLatencyMs: 95,
        nostroFloatSavedUsd: 75000000,
        status: 'ACTIVE_PV_P',
      },
    ];
  }

  private buildInitialInstructions(): ProgrammablePvpInstruction[] {
    return [
      {
        instructionId: 'PVP_AGORA_882A',
        sendingBank: 'J.P. Morgan (US)',
        receivingBank: 'BNP Paribas (FR)',
        sourceCurrency: 'wUSD',
        targetCurrency: 'wEUR',
        sourceAmount: 25000000,
        targetAmount: 23037228,
        settlementType: 'PVP_ATOMIC_SWAP',
        status: 'ATOMIC_SWAP_COMPLETE',
        privacyProofHash: '0x8f4d1e29...subtx_canton_91',
        executionLatencyMs: 88,
        timestamp: new Date(Date.now() - 1000 * 25).toISOString(),
      },
      {
        instructionId: 'PVP_AGORA_410C',
        sendingBank: 'UBS Group (CH)',
        receivingBank: 'Citigroup (US)',
        sourceCurrency: 'wCHF',
        targetCurrency: 'wUSD',
        sourceAmount: 18000000,
        targetAmount: 20350480,
        settlementType: 'PVP_ATOMIC_SWAP',
        status: 'ATOMIC_SWAP_COMPLETE',
        privacyProofHash: '0x3b12a9ef...subtx_canton_44',
        executionLatencyMs: 82,
        timestamp: new Date(Date.now() - 1000 * 60).toISOString(),
      },
      {
        instructionId: 'PVP_AGORA_991F',
        sendingBank: 'Deutsche Bank (DE)',
        receivingBank: 'Barclays (UK)',
        sourceCurrency: 'wEUR',
        targetCurrency: 'wGBP',
        sourceAmount: 12000000,
        targetAmount: 10185000,
        settlementType: 'COLLATERAL_ESCROW',
        status: 'RESERVES_COMMITTED',
        privacyProofHash: '0x7e1d5a8b...subtx_canton_18',
        executionLatencyMs: 96,
        timestamp: new Date(Date.now() - 1000 * 10).toISOString(),
      },
      {
        instructionId: 'PVP_AGORA_238D',
        sendingBank: 'Bank of America (US)',
        receivingBank: 'Nomura Securities (JP)',
        sourceCurrency: 'wUSD',
        targetCurrency: 'wJPY',
        sourceAmount: 15000000,
        targetAmount: 2286000000,
        settlementType: 'PVP_ATOMIC_SWAP',
        status: 'PENDING_RESERVE_LOCK',
        privacyProofHash: '0x9a8b7c6d...subtx_canton_62',
        executionLatencyMs: 0,
        timestamp: new Date().toISOString(),
      },
    ];
  }

  private buildInitialState(): SovereignCbdcState {
    const centralBankNodes = this.buildInitialCentralBanks();
    const corridors = this.buildInitialCorridors();
    const activeInstructions = this.buildInitialInstructions();
    const aggregateNostroFloatSavedUsd = corridors.reduce((acc, c) => acc + c.nostroFloatSavedUsd, 0);

    return {
      activeProtocol: 'BIS_AGORA_UNIFIED_LEDGER',
      centralBankNodes,
      corridors,
      activeInstructions,
      totalSettledVolumeUsd: 1740000000,
      aggregateNostroFloatSavedUsd,
      pvpSuccessRate: 99.98,
      averageSettlementLatencyMs: 89,
      isLiveSyncing: true,
      lastSyncTimestamp: new Date().toISOString(),
    };
  }

  public getState(): SovereignCbdcState {
    return this.state;
  }

  public setProtocol(protocol: CbdcProtocol): SovereignCbdcState {
    this.state.activeProtocol = protocol;
    if (protocol === 'BIS_AGORA_UNIFIED_LEDGER') {
      this.state.pvpSuccessRate = 99.98;
      this.state.averageSettlementLatencyMs = 89;
      this.state.aggregateNostroFloatSavedUsd = 465000000;
    } else if (protocol === 'MBRIDGE_MULTI_CBDC') {
      this.state.pvpSuccessRate = 99.85;
      this.state.averageSettlementLatencyMs = 135;
      this.state.aggregateNostroFloatSavedUsd = 380000000;
    } else if (protocol === 'CANTON_NETWORK_SUBTX') {
      this.state.pvpSuccessRate = 99.95;
      this.state.averageSettlementLatencyMs = 104;
      this.state.aggregateNostroFloatSavedUsd = 425000000;
    } else {
      // Legacy SWIFT Correspondent
      this.state.pvpSuccessRate = 96.2;
      this.state.averageSettlementLatencyMs = 172800000; // 2 days in ms
      this.state.aggregateNostroFloatSavedUsd = 0;
    }
    this.state.lastSyncTimestamp = new Date().toISOString();
    return this.state;
  }

  public createInstruction(
    sendingBank: string,
    receivingBank: string,
    sourceCurrency: SovereignCurrency,
    targetCurrency: SovereignCurrency,
    sourceAmount: number,
    targetAmount: number,
    settlementType: ProgrammablePvpInstruction['settlementType'] = 'PVP_ATOMIC_SWAP'
  ): ProgrammablePvpInstruction {
    const newInstruction: ProgrammablePvpInstruction = {
      instructionId: `PVP_AGORA_${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      sendingBank: sendingBank || 'J.P. Morgan (US)',
      receivingBank: receivingBank || 'UBS Group (CH)',
      sourceCurrency,
      targetCurrency,
      sourceAmount,
      targetAmount,
      settlementType,
      status: 'ATOMIC_SWAP_COMPLETE',
      privacyProofHash: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      executionLatencyMs: Math.floor(75 + Math.random() * 35),
      timestamp: new Date().toISOString(),
    };

    this.state.activeInstructions.unshift(newInstruction);
    if (this.state.activeInstructions.length > 25) {
      this.state.activeInstructions.pop();
    }

    this.state.totalSettledVolumeUsd += sourceAmount;
    this.state.lastSyncTimestamp = new Date().toISOString();
    return newInstruction;
  }

  public stepLifecycle(): SovereignCbdcState {
    this.state.activeInstructions.forEach((inst) => {
      if (inst.status === 'PENDING_RESERVE_LOCK') {
        inst.status = 'RESERVES_COMMITTED';
      } else if (inst.status === 'RESERVES_COMMITTED') {
        inst.status = 'ATOMIC_SWAP_COMPLETE';
        inst.executionLatencyMs = Math.floor(78 + Math.random() * 25);
      }
    });

    this.state.lastSyncTimestamp = new Date().toISOString();
    return this.state;
  }
}

export const sovereignCbdcService = SovereignCbdcService.getInstance();
