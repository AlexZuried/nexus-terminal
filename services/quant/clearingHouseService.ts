import {
  ClearingHouseState,
  ClearingMember,
  BilateralContract,
  CompressionCycle,
  DefaultWaterfallLayer,
  ClearingStressScenario,
} from '../../types';
import { soundService } from '../system/soundService';

class ClearingHouseService {
  private state: ClearingHouseState;
  private listeners: Array<(state: ClearingHouseState) => void> = [];

  constructor() {
    this.state = this.getInitialState();
  }

  private getInitialState(): ClearingHouseState {
    const members: ClearingMember[] = [
      {
        id: 'cm-01',
        name: 'Wintermute Prime Clearing',
        code: 'WNTM',
        tier: 'TIER_1_DEALER',
        grossNotionalUsd: 1420000000,
        netNotionalUsd: 215000000,
        initialMarginPostedUsd: 110000000,
        requiredMarginUsd: 94000000,
        variationMarginMtmUsd: 8400000,
        defaultFundContributionUsd: 65000000,
        marginHealthPct: 117.0,
        contractsCount: 428,
        status: 'HEALTHY',
        rating: 'AA',
      },
      {
        id: 'cm-02',
        name: 'Galaxy Institutional Derivatives',
        code: 'GLXY',
        tier: 'TIER_1_DEALER',
        grossNotionalUsd: 1180000000,
        netNotionalUsd: -140000000,
        initialMarginPostedUsd: 95000000,
        requiredMarginUsd: 82000000,
        variationMarginMtmUsd: -4200000,
        defaultFundContributionUsd: 55000000,
        marginHealthPct: 115.8,
        contractsCount: 362,
        status: 'HEALTHY',
        rating: 'AA',
      },
      {
        id: 'cm-03',
        name: 'Jane Street Quantitative Clearing',
        code: 'JSQC',
        tier: 'HFT_MARKET_MAKER',
        grossNotionalUsd: 2100000000,
        netNotionalUsd: 48000000,
        initialMarginPostedUsd: 185000000,
        requiredMarginUsd: 140000000,
        variationMarginMtmUsd: 19500000,
        defaultFundContributionUsd: 90000000,
        marginHealthPct: 132.1,
        contractsCount: 890,
        status: 'HEALTHY',
        rating: 'AAA',
      },
      {
        id: 'cm-04',
        name: 'Jump Trading Digital CCP',
        code: 'JUMP',
        tier: 'HFT_MARKET_MAKER',
        grossNotionalUsd: 1750000000,
        netNotionalUsd: -32000000,
        initialMarginPostedUsd: 160000000,
        requiredMarginUsd: 125000000,
        variationMarginMtmUsd: -6800000,
        defaultFundContributionUsd: 80000000,
        marginHealthPct: 128.0,
        contractsCount: 714,
        status: 'HEALTHY',
        rating: 'AAA',
      },
      {
        id: 'cm-05',
        name: 'FalconX Institutional Prime',
        code: 'FLCX',
        tier: 'CRYPTO_PRIME',
        grossNotionalUsd: 890000000,
        netNotionalUsd: 180000000,
        initialMarginPostedUsd: 78000000,
        requiredMarginUsd: 76000000,
        variationMarginMtmUsd: -12400000,
        defaultFundContributionUsd: 45000000,
        marginHealthPct: 102.6,
        contractsCount: 295,
        status: 'MARGIN_CALLED',
        rating: 'A',
      },
      {
        id: 'cm-06',
        name: 'Cumberland DRW Global',
        code: 'CMBL',
        tier: 'CRYPTO_PRIME',
        grossNotionalUsd: 1040000000,
        netNotionalUsd: -85000000,
        initialMarginPostedUsd: 92000000,
        requiredMarginUsd: 75000000,
        variationMarginMtmUsd: 3100000,
        defaultFundContributionUsd: 50000000,
        marginHealthPct: 122.6,
        contractsCount: 380,
        status: 'HEALTHY',
        rating: 'A',
      },
      {
        id: 'cm-07',
        name: 'Citadel Crypto Market Liquidity',
        code: 'CITL',
        tier: 'HFT_MARKET_MAKER',
        grossNotionalUsd: 1620000000,
        netNotionalUsd: -55000000,
        initialMarginPostedUsd: 145000000,
        requiredMarginUsd: 115000000,
        variationMarginMtmUsd: 14200000,
        defaultFundContributionUsd: 75000000,
        marginHealthPct: 126.0,
        contractsCount: 640,
        status: 'HEALTHY',
        rating: 'AAA',
      },
      {
        id: 'cm-08',
        name: 'Brevan Howard Alpha Asset Custody',
        code: 'BHAC',
        tier: 'ASSET_MANAGER',
        grossNotionalUsd: 620000000,
        netNotionalUsd: -131000000,
        initialMarginPostedUsd: 55000000,
        requiredMarginUsd: 49000000,
        variationMarginMtmUsd: -2800000,
        defaultFundContributionUsd: 30000000,
        marginHealthPct: 112.2,
        contractsCount: 182,
        status: 'HEALTHY',
        rating: 'AA',
      },
    ];

    const contracts: BilateralContract[] = [
      {
        id: 'CTR-9011',
        partyA: 'WNTM',
        partyB: 'GLXY',
        instrument: 'BTC-PERP-SWAP',
        grossNotionalUsd: 250000000,
        mtmValueUsd: 3400000,
        direction: 'LONG',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2026-12-31',
      },
      {
        id: 'CTR-9012',
        partyA: 'GLXY',
        partyB: 'JSQC',
        instrument: 'BTC-PERP-SWAP',
        grossNotionalUsd: 240000000,
        mtmValueUsd: -3100000,
        direction: 'SHORT',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2026-12-31',
      },
      {
        id: 'CTR-9013',
        partyA: 'JSQC',
        partyB: 'WNTM',
        instrument: 'BTC-PERP-SWAP',
        grossNotionalUsd: 220000000,
        mtmValueUsd: 2800000,
        direction: 'LONG',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2026-12-31',
      },
      {
        id: 'CTR-9014',
        partyA: 'JUMP',
        partyB: 'FLCX',
        instrument: 'ETH-SOFR-IRS-3Y',
        grossNotionalUsd: 180000000,
        mtmValueUsd: -1450000,
        direction: 'PAY_FIXED',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2028-06-30',
      },
      {
        id: 'CTR-9015',
        partyA: 'FLCX',
        partyB: 'CITL',
        instrument: 'ETH-SOFR-IRS-3Y',
        grossNotionalUsd: 175000000,
        mtmValueUsd: 1400000,
        direction: 'RECEIVE_FIXED',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2028-06-30',
      },
      {
        id: 'CTR-9016',
        partyA: 'CITL',
        partyB: 'JUMP',
        instrument: 'ETH-SOFR-IRS-3Y',
        grossNotionalUsd: 165000000,
        mtmValueUsd: -1250000,
        direction: 'PAY_FIXED',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2028-06-30',
      },
      {
        id: 'CTR-9017',
        partyA: 'CMBL',
        partyB: 'BHAC',
        instrument: 'SOL-CDS-1Y',
        grossNotionalUsd: 120000000,
        mtmValueUsd: 850000,
        direction: 'LONG',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2027-03-31',
      },
      {
        id: 'CTR-9018',
        partyA: 'BHAC',
        partyB: 'WNTM',
        instrument: 'SOL-CDS-1Y',
        grossNotionalUsd: 110000000,
        mtmValueUsd: -780000,
        direction: 'SHORT',
        isCompressible: true,
        novationStatus: 'NOVATED_TO_CCP',
        maturity: '2027-03-31',
      },
    ];

    const compressionCycles: CompressionCycle[] = [
      {
        id: 'cycle-88',
        cycleNumber: 88,
        name: 'Global Cross-Asset Compression Cycle #88',
        participatingMembers: 8,
        preCompressionGrossNotionalUsd: 10620000000,
        postCompressionNetNotionalUsd: 1780000000,
        eliminatedNotionalUsd: 8840000000,
        reductionRatioPct: 83.2,
        riskShiftToleranceBps: 0.02,
        status: 'COMPLETED',
        executedAt: '2026-09-28 17:00 UTC',
      },
      {
        id: 'cycle-87',
        cycleNumber: 87,
        name: 'Perp Futures & IRS Tri-Party Cycle #87',
        participatingMembers: 7,
        preCompressionGrossNotionalUsd: 9400000000,
        postCompressionNetNotionalUsd: 1620000000,
        eliminatedNotionalUsd: 7780000000,
        reductionRatioPct: 82.8,
        riskShiftToleranceBps: 0.04,
        status: 'COMPLETED',
        executedAt: '2026-09-14 17:00 UTC',
      },
      {
        id: 'cycle-89',
        cycleNumber: 89,
        name: 'Weekly Multilateral Risk Neutralization Cycle #89',
        participatingMembers: 8,
        preCompressionGrossNotionalUsd: 10620000000,
        postCompressionNetNotionalUsd: 1810000000,
        eliminatedNotionalUsd: 8810000000,
        reductionRatioPct: 82.9,
        riskShiftToleranceBps: 0.01,
        status: 'SCHEDULED',
        executedAt: '2026-10-05 17:00 UTC',
      },
    ];

    const waterfallLayers: DefaultWaterfallLayer[] = [
      {
        layer: 1,
        name: "Defaulter's Initial Margin & Variation Margin",
        totalCapacityUsd: 263000000,
        absorbedLossUsd: 0,
        remainingCapacityUsd: 263000000,
        status: 'INTACT',
        description: 'First line of defense: Defaulter margin pledged directly to the clearinghouse.',
      },
      {
        layer: 2,
        name: "Defaulter's Contribution to Mutualized Default Fund",
        totalCapacityUsd: 125000000,
        absorbedLossUsd: 0,
        remainingCapacityUsd: 125000000,
        status: 'INTACT',
        description: 'Defaulter paid-in share of the mutualized clearing fund is liquidated.',
      },
      {
        layer: 3,
        name: 'CCP "Skin-in-the-Game" (SITG) First-Loss Capital',
        totalCapacityUsd: 250000000,
        absorbedLossUsd: 0,
        remainingCapacityUsd: 250000000,
        status: 'INTACT',
        description: 'Dedicated clearinghouse capital tranche absorbed before non-defaulting members.',
      },
      {
        layer: 4,
        name: "Non-Defaulting Members' Mutualized Default Fund",
        totalCapacityUsd: 490000000,
        absorbedLossUsd: 0,
        remainingCapacityUsd: 490000000,
        status: 'INTACT',
        description: 'Mutualized risk pool contributed pro-rata by non-defaulting clearing brokers.',
      },
      {
        layer: 5,
        name: 'CCP Equity & Mandatory Rights of Assessment',
        totalCapacityUsd: 1500000000,
        absorbedLossUsd: 0,
        remainingCapacityUsd: 1500000000,
        status: 'INTACT',
        description: 'Ultimate backstop: Emergency cash calls up to 200% of initial DF contribution.',
      },
    ];

    const stressScenarios: ClearingStressScenario[] = [
      {
        id: 'cover-2-standard',
        title: 'CPMI-IOSCO "Cover 2" Extreme Shock',
        description: 'Simultaneous failure of Top 2 clearing members (JSQC + JUMP) during -38% market crash.',
        marketPlungePct: -38,
        defaultingMembersCount: 2,
        defaulterCodes: ['JSQC', 'JUMP'],
        projectedTotalLossUsd: 485000000,
        waterfallDepletionLayer: 3,
        mutualizedLossUsd: 0,
      },
      {
        id: 'systemic-black-swan',
        title: 'Systemic Crypto Black Swan (-55%)',
        description: 'Catastrophic flash-crash with 3 tier-1 dealers defaulting under high volatility.',
        marketPlungePct: -55,
        defaultingMembersCount: 3,
        defaulterCodes: ['WNTM', 'FLCX', 'CMBL'],
        projectedTotalLossUsd: 820000000,
        waterfallDepletionLayer: 4,
        mutualizedLossUsd: 182000000,
      },
      {
        id: 'depeg-liquidity-freeze',
        title: 'Stablecoin Depeg & Liquidity Freeze (-25%)',
        description: 'Extreme funding spread dislocation leading to prime broker liquidity failure.',
        marketPlungePct: -25,
        defaultingMembersCount: 1,
        defaulterCodes: ['FLCX'],
        projectedTotalLossUsd: 195000000,
        waterfallDepletionLayer: 1,
        mutualizedLossUsd: 0,
      },
    ];

    const totalGross = members.reduce((sum, m) => sum + m.grossNotionalUsd, 0);
    const totalNet = members.reduce((sum, m) => sum + Math.abs(m.netNotionalUsd), 0);
    const totalIM = members.reduce((sum, m) => sum + m.initialMarginPostedUsd, 0);
    const totalDF = members.reduce((sum, m) => sum + m.defaultFundContributionUsd, 0);

    return {
      members,
      contracts,
      compressionCycles,
      waterfallLayers,
      stressScenarios,
      activeScenarioId: 'cover-2-standard',
      selectedMemberId: 'cm-01',
      totalGrossNotionalUsd: totalGross,
      totalNetNotionalUsd: totalNet,
      totalInitialMarginUsd: totalIM,
      totalDefaultFundUsd: totalDF,
      ccpSkinInTheGameUsd: 250000000,
      compressionEfficiencyPct: 83.2,
      isSimulatingShock: false,
    };
  }

  public getState(): ClearingHouseState {
    return this.state;
  }

  public subscribe(listener: (state: ClearingHouseState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.state));
  }

  public setSelectedMember(memberId: string) {
    this.state.selectedMemberId = memberId;
    this.notify();
  }

  public setSelectedScenario(scenarioId: string) {
    this.state.activeScenarioId = scenarioId;
    this.notify();
  }

  /**
   * Run Multilateral Portfolio Compression (Cycle Elimination)
   * Quant graph cycle reduction algorithm
   */
  public executeCompressionCycle(): CompressionCycle {
    soundService.playOrderFilled();
    const cycleNumber = this.state.compressionCycles.length + 86;
    const grossPre = this.state.totalGrossNotionalUsd;
    
    // Algorithm eliminates ~83.5% of redundant gross bilateral loops
    const reductionPct = 82.5 + Math.random() * 2.5;
    const grossPost = Math.round(grossPre * (1 - reductionPct / 100));
    const eliminated = grossPre - grossPost;

    const newCycle: CompressionCycle = {
      id: `cycle-${cycleNumber}`,
      cycleNumber,
      name: `Live Multilateral Cycle #${cycleNumber}`,
      participatingMembers: this.state.members.length,
      preCompressionGrossNotionalUsd: grossPre,
      postCompressionNetNotionalUsd: grossPost,
      eliminatedNotionalUsd: eliminated,
      reductionRatioPct: parseFloat(reductionPct.toFixed(1)),
      riskShiftToleranceBps: 0.015,
      status: 'COMPLETED',
      executedAt: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
    };

    // Update members contracts and gross notional
    const updatedMembers = this.state.members.map((m) => {
      const compRatio = 1 - (reductionPct / 100) * 0.95;
      return {
        ...m,
        grossNotionalUsd: Math.round(m.grossNotionalUsd * compRatio),
        contractsCount: Math.max(12, Math.round(m.contractsCount * 0.4)),
      };
    });

    const newTotalGross = updatedMembers.reduce((sum, m) => sum + m.grossNotionalUsd, 0);

    this.state = {
      ...this.state,
      members: updatedMembers,
      compressionCycles: [newCycle, ...this.state.compressionCycles],
      totalGrossNotionalUsd: newTotalGross,
      compressionEfficiencyPct: parseFloat(reductionPct.toFixed(1)),
    };

    this.notify();
    return newCycle;
  }

  /**
   * Run CPMI-IOSCO Default Waterfall Stress Simulation
   */
  public simulateWaterfallShock(scenarioId: string) {
    soundService.playAlert();
    const scenario = this.state.stressScenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;

    this.state.isSimulatingShock = true;
    this.state.activeScenarioId = scenarioId;

    let remainingLoss = scenario.projectedTotalLossUsd;

    const newWaterfall: DefaultWaterfallLayer[] = this.state.waterfallLayers.map((layer) => {
      if (remainingLoss <= 0) {
        return {
          ...layer,
          absorbedLossUsd: 0,
          remainingCapacityUsd: layer.totalCapacityUsd,
          status: 'INTACT',
        };
      }

      if (remainingLoss >= layer.totalCapacityUsd) {
        remainingLoss -= layer.totalCapacityUsd;
        return {
          ...layer,
          absorbedLossUsd: layer.totalCapacityUsd,
          remainingCapacityUsd: 0,
          status: 'EXHAUSTED',
        };
      } else {
        const absorbed = remainingLoss;
        remainingLoss = 0;
        return {
          ...layer,
          absorbedLossUsd: absorbed,
          remainingCapacityUsd: layer.totalCapacityUsd - absorbed,
          status: 'ABSORBING',
        };
      }
    });

    // Mark defaulter members in simulation
    const updatedMembers = this.state.members.map((m) => {
      if (scenario.defaulterCodes.includes(m.code)) {
        return {
          ...m,
          status: 'DEFAULTED' as const,
          marginHealthPct: 42.0,
        };
      }
      return m;
    });

    this.state = {
      ...this.state,
      waterfallLayers: newWaterfall,
      members: updatedMembers,
      isSimulatingShock: true,
    };

    this.notify();
  }

  /**
   * Reset Waterfall to Baseline
   */
  public resetWaterfallSimulation() {
    soundService.playClick();
    const baseline = this.getInitialState();
    this.state = {
      ...this.state,
      waterfallLayers: baseline.waterfallLayers,
      members: baseline.members,
      isSimulatingShock: false,
    };
    this.notify();
  }

  /**
   * Issue Variation Margin (VM) Call to Member
   */
  public issueMarginCall(memberId: string) {
    soundService.playClick();
    this.state.members = this.state.members.map((m) => {
      if (m.id === memberId) {
        return {
          ...m,
          initialMarginPostedUsd: m.initialMarginPostedUsd + 20000000,
          marginHealthPct: Math.round(((m.initialMarginPostedUsd + 20000000) / m.requiredMarginUsd) * 1000) / 10,
          status: 'HEALTHY' as const,
        };
      }
      return m;
    });

    this.state.totalInitialMarginUsd = this.state.members.reduce((s, m) => s + m.initialMarginPostedUsd, 0);
    this.notify();
  }

  /**
   * Novate a bilateral contract into CCP central clearing
   */
  public novateContract(contractId: string) {
    soundService.playOrderPlaced();
    this.state.contracts = this.state.contracts.map((c) => {
      if (c.id === contractId) {
        return {
          ...c,
          novationStatus: 'NOVATED_TO_CCP' as const,
        };
      }
      return c;
    });
    this.notify();
  }
}

export const clearingHouseService = new ClearingHouseService();
