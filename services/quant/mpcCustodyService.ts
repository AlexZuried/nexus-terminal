import {
  MpcCustodyState,
  CustodialVault,
  MpcKeyShareHolder,
  CustodyPolicyRule,
  MpcSigningSession,
  ProofOfReservesAudit,
  MerklePorProofNode,
} from '../../types';
import { soundService } from '../system/soundService';

class MpcCustodyService {
  private state: MpcCustodyState;
  private listeners: Array<(state: MpcCustodyState) => void> = [];
  private timer: any = null;

  constructor() {
    this.state = this.getInitialState();
    this.startHeartbeatSimulation();
  }

  private getInitialState(): MpcCustodyState {
    const keyShareHolders: MpcKeyShareHolder[] = [
      {
        id: 'SIGNER-1',
        name: 'Prime Client Root Enclave',
        role: 'CLIENT_PRIMARY',
        enclaveType: 'AWS_NITRO_ENCLAVE',
        geographicJurisdiction: 'Zurich, Switzerland (CH)',
        publicVerificationKey: '0x02a1b945c7e12f0a8c449191e4a2d89b1c7820a4b6791e201f89c02d18b4e721',
        status: 'QUORUM_READY',
        latencyMs: 14,
        lastHeartbeat: 'JUST NOW',
      },
      {
        id: 'SIGNER-2',
        name: 'Institutional Trustee Guardian',
        role: 'INSTITUTIONAL_GUARDIAN',
        enclaveType: 'INTEL_SGX',
        geographicJurisdiction: 'Frankfurt, Germany (DE)',
        publicVerificationKey: '0x03c882195f190bbcd8292fa174094ba452c679237612c6a014902c529a67428f',
        status: 'QUORUM_READY',
        latencyMs: 19,
        lastHeartbeat: 'JUST NOW',
      },
      {
        id: 'SIGNER-3',
        name: 'Tier-4 Cold Hardware HSM',
        role: 'HARDWARE_ENCLAVE_HSM',
        enclaveType: 'LEDGER_DONJON_HSM',
        geographicJurisdiction: 'Reykjavik, Iceland (IS)',
        publicVerificationKey: '0x02891f7481ba089ec2374b62f79020941829e248b919cae908129038289410ea',
        status: 'ONLINE',
        latencyMs: 38,
        lastHeartbeat: '1s ago',
      },
      {
        id: 'SIGNER-4',
        name: 'Real-Time Compliance & Travel Rule Oracle',
        role: 'COMPLIANCE_ORACLE',
        enclaveType: 'AWS_NITRO_ENCLAVE',
        geographicJurisdiction: 'New York, USA (US)',
        publicVerificationKey: '0x03fe78129ca0819712534a628198ea019284ba018241ca91823901ba9012ca09',
        status: 'QUORUM_READY',
        latencyMs: 42,
        lastHeartbeat: 'JUST NOW',
      },
      {
        id: 'SIGNER-5',
        name: 'Disaster Recovery Cold Trustee',
        role: 'DISASTER_RECOVERY_TRUSTEE',
        enclaveType: 'YUBIHSM2',
        geographicJurisdiction: 'Singapore (SG)',
        publicVerificationKey: '0x02198038ab91ca9182049182ca91820938491820394810293840192840192834',
        status: 'STANDBY',
        latencyMs: 76,
        lastHeartbeat: '4s ago',
      },
    ];

    const policyRules: CustodyPolicyRule[] = [
      {
        id: 'POL-TIER1-TREASURY',
        name: 'Tier-1 Sovereign Treasury Policy',
        description: 'Enforces 3-of-5 threshold signing, maximum $25M single withdrawal, and mandatory 60-second hardware delay.',
        maxSingleTxUsd: 25000000,
        dailyVelocityLimitUsd: 100000000,
        whitelistedDestinationsOnly: true,
        timeLockDelayHours: 0.05, // 3 minutes simulated
        geoFencingAllowedCountries: ['CH', 'DE', 'US', 'IS', 'SG', 'GB'],
        requiresDualOfficerApproval: true,
        status: 'ENFORCING',
      },
      {
        id: 'POL-HOT-REBALANCE',
        name: 'Automated Warm Buffer Rebalancing',
        description: 'Allows up to $5M intraday flow between segregated cold vault and execution clearing balances.',
        maxSingleTxUsd: 5000000,
        dailyVelocityLimitUsd: 25000000,
        whitelistedDestinationsOnly: true,
        timeLockDelayHours: 0,
        geoFencingAllowedCountries: ['CH', 'DE', 'US'],
        requiresDualOfficerApproval: false,
        status: 'ACTIVE',
      },
    ];

    const vaults: CustodialVault[] = [
      {
        id: 'VAULT-BTC-COLD-01',
        name: 'Institutional Reserve Bitcoin Cold Vault',
        asset: 'BTC',
        totalBalance: 14250.8,
        balanceUsd: 969054400,
        coldStorageSharePct: 94.5,
        coldStorageBalance: 13467.0,
        warmStorageBalance: 783.8,
        thresholdScheme: '3_OF_5',
        quorumThreshold: 3,
        totalSigners: 5,
        policyRuleId: 'POL-TIER1-TREASURY',
        lastAuditTimestamp: '2026-10-09 11:00 UTC',
        merkleLeafHash: '0x9fa10283c7104b901a84f0912cb84910ea091283c0192834019283c019283a01',
        onChainAddress: 'bc1q9v8z89q27834yx0192834190823901923841092',
      },
      {
        id: 'VAULT-ETH-STAKE-02',
        name: 'Prime Staked Ethereum Reserve Vault',
        asset: 'ETH',
        totalBalance: 248900.0,
        balanceUsd: 647140000,
        coldStorageSharePct: 91.2,
        coldStorageBalance: 226996.8,
        warmStorageBalance: 21903.2,
        thresholdScheme: '3_OF_5',
        quorumThreshold: 3,
        totalSigners: 5,
        policyRuleId: 'POL-TIER1-TREASURY',
        lastAuditTimestamp: '2026-10-09 11:00 UTC',
        merkleLeafHash: '0x3819ca0182410a829104b0198234810293840192834019283019283019283019',
        onChainAddress: '0x71C8fb9622d8D1665922329A80D5972449f216F8',
      },
      {
        id: 'VAULT-USDC-SETTLE-03',
        name: 'Tier-1 Cash Settlement & Stablecoin Reserve',
        asset: 'USDC',
        totalBalance: 382400000.0,
        balanceUsd: 382400000,
        coldStorageSharePct: 88.0,
        coldStorageBalance: 336512000.0,
        warmStorageBalance: 45888000.0,
        thresholdScheme: '3_OF_5',
        quorumThreshold: 3,
        totalSigners: 5,
        policyRuleId: 'POL-TIER1-TREASURY',
        lastAuditTimestamp: '2026-10-09 11:00 UTC',
        merkleLeafHash: '0x8192304810293840192830491820394810293840192834019283019283401928',
        onChainAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      },
      {
        id: 'VAULT-SOL-LIQ-04',
        name: 'Solana High-Velocity Collateral Vault',
        asset: 'SOL',
        totalBalance: 489500.0,
        balanceUsd: 73425000,
        coldStorageSharePct: 85.0,
        coldStorageBalance: 416075.0,
        warmStorageBalance: 73425.0,
        thresholdScheme: '2_OF_3',
        quorumThreshold: 2,
        totalSigners: 3,
        policyRuleId: 'POL-HOT-REBALANCE',
        lastAuditTimestamp: '2026-10-09 11:00 UTC',
        merkleLeafHash: '0x0192834019283019283401928301928340192830192834019283019283401928',
        onChainAddress: 'So11111111111111111111111111111111111111112',
      },
    ];

    const activeSigningSessions: MpcSigningSession[] = [
      {
        id: 'MPC-TX-9041',
        vaultId: 'VAULT-BTC-COLD-01',
        asset: 'BTC',
        amount: 85.5,
        destinationAddress: 'bc1qwintermute8923481029384019283401928340',
        destinationLabel: 'Wintermute Prime OTC Settlement Safe',
        notionalUsd: 5814000,
        requestedBy: 'Managing Director, Quant Execution',
        initiatedAt: '2 mins ago',
        timeLockRemainingSec: 24,
        requiredApprovals: 3,
        collectedApprovals: ['SIGNER-1', 'SIGNER-2'],
        signaturesShares: [
          {
            signerId: 'SIGNER-1',
            shareHash: '0x7f9a1...client_enclave_share',
            timestamp: '11:48:12 UTC',
          },
          {
            signerId: 'SIGNER-2',
            shareHash: '0x3e18b...trustee_sgx_share',
            timestamp: '11:48:19 UTC',
          },
        ],
        policyCompliancePassed: true,
        status: 'TIMELOCKED',
      },
      {
        id: 'MPC-TX-9038',
        vaultId: 'VAULT-ETH-STAKE-02',
        asset: 'ETH',
        amount: 1200.0,
        destinationAddress: '0x3819CumberlandPrimeBilateralDeposit829104',
        destinationLabel: 'Cumberland DRW Margin Sweep',
        notionalUsd: 3120000,
        requestedBy: 'Head of Prime Collateral Management',
        initiatedAt: '12 mins ago',
        timeLockRemainingSec: 0,
        requiredApprovals: 3,
        collectedApprovals: ['SIGNER-1', 'SIGNER-2', 'SIGNER-4'],
        signaturesShares: [
          { signerId: 'SIGNER-1', shareHash: '0x12a9...', timestamp: '11:38:00 UTC' },
          { signerId: 'SIGNER-2', shareHash: '0x991f...', timestamp: '11:38:10 UTC' },
          { signerId: 'SIGNER-4', shareHash: '0x44ab...', timestamp: '11:38:22 UTC' },
        ],
        policyCompliancePassed: true,
        status: 'BROADCASTED',
        broadcastTxHash: '0x8891029384c71829384019283401928340192834019283401928340192834019',
      },
    ];

    const porAudits: ProofOfReservesAudit[] = [
      {
        auditId: 'POR-Q4-2026-MAZARS',
        auditorFirm: 'Mazars Financial / Chainlink PoR Enclave',
        rootHash: '0x4f81092834c01928340192834019283401928340192834019283401928340192',
        blockHeightSnapshot: 21098412,
        timestamp: '2026-10-09 11:00 UTC',
        totalReserveAssetsUsd: 2072019400,
        totalUserLiabilitiesUsd: 1976500000,
        collateralizationRatioPct: 104.83,
        isSolvent: true,
        zkSnarkProofHash: '0xzkSNARK_groth16_proof_verified_valid_solvency_tree_v3',
      },
    ];

    const merkleUserLeaves: MerklePorProofNode[] = [
      {
        liabilityAccountId: 'ACC-JANE-STREET-QUANT',
        accountCategory: 'Market Making Collateral',
        claimedBalanceUsd: 185400000,
        leafHash: '0x8192a09182390192830192830192830192830192830192830192830192830192',
        merklePath: [
          '0x1a823901...sibling_L1',
          '0x99fe0291...sibling_L2',
          '0x44bd0192...sibling_L3',
          '0x8820c019...sibling_L4',
        ],
        isVerified: true,
      },
      {
        liabilityAccountId: 'ACC-GALAXY-DIGITAL-OTC',
        accountCategory: 'Prime Brokerage Reserve',
        claimedBalanceUsd: 142000000,
        leafHash: '0x9910293840192834019283401928340192834019283401928340192834019283',
        merklePath: [
          '0x3c901928...sibling_L1',
          '0x77ba0192...sibling_L2',
          '0x12dc0918...sibling_L3',
        ],
        isVerified: true,
      },
      {
        liabilityAccountId: 'ACC-WINTERMUTE-ARBITRAGE',
        accountCategory: 'Algorithmic Desk Escrow',
        claimedBalanceUsd: 96800000,
        leafHash: '0x4481029384019283401928340192834019283401928340192834019283401928',
        merklePath: [
          '0x55aa0192...sibling_L1',
          '0x66bb0192...sibling_L2',
          '0x77cc0192...sibling_L3',
        ],
        isVerified: true,
      },
      {
        liabilityAccountId: 'ACC-BREVAN-HOWARD-MACRO',
        accountCategory: 'Macro Discretionary Margin',
        claimedBalanceUsd: 215000000,
        leafHash: '0x2281029384019283401928340192834019283401928340192834019283401928',
        merklePath: [
          '0x11aa0192...sibling_L1',
          '0x22bb0192...sibling_L2',
        ],
        isVerified: true,
      },
    ];

    const totalAumSecuredUsd = vaults.reduce((acc, v) => acc + v.balanceUsd, 0);

    return {
      vaults,
      keyShareHolders,
      activeSigningSessions,
      policyRules,
      porAudits,
      merkleUserLeaves,
      selectedVaultId: 'VAULT-BTC-COLD-01',
      totalAumSecuredUsd,
      coldStorageWeightedPct: 92.4,
      activeTimelockPendingUsd: 5814000,
      porCoverageRatioPct: 104.83,
    };
  }

  private startHeartbeatSimulation() {
    this.timer = setInterval(() => {
      // Countdown time lock on active sessions
      let hasUpdate = false;
      const updatedSessions = this.state.activeSigningSessions.map((session) => {
        if (session.status === 'TIMELOCKED' && session.timeLockRemainingSec > 0) {
          hasUpdate = true;
          const nextSec = session.timeLockRemainingSec - 1;
          return {
            ...session,
            timeLockRemainingSec: nextSec,
            status: nextSec === 0 ? ('QUORUM_REACHED' as const) : ('TIMELOCKED' as const),
          };
        }
        return session;
      });

      if (hasUpdate) {
        this.state = {
          ...this.state,
          activeSigningSessions: updatedSessions,
        };
        this.notify();
      }
    }, 1000);
  }

  public getState(): MpcCustodyState {
    return this.state;
  }

  public subscribe(listener: (state: MpcCustodyState) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public selectVault(vaultId: string) {
    this.state = {
      ...this.state,
      selectedVaultId: vaultId,
    };
    this.notify();
  }

  /**
   * Co-sign an MPC session using a specific enclave key share
   */
  public coSignSession(sessionId: string, signerId: string): boolean {
    const session = this.state.activeSigningSessions.find((s) => s.id === sessionId);
    if (!session) return false;
    if (session.collectedApprovals.includes(signerId)) return false;

    const signer = this.state.keyShareHolders.find((k) => k.id === signerId);
    if (!signer) return false;

    soundService.playClick();

    const updatedApprovals = [...session.collectedApprovals, signerId];
    const newShare = {
      signerId,
      shareHash: `0x${Math.random().toString(16).substring(2, 10)}...enclave_sig_ok`,
      timestamp: new Date().toLocaleTimeString() + ' UTC',
    };

    const isQuorum = updatedApprovals.length >= session.requiredApprovals;
    const isTimelocked = session.timeLockRemainingSec > 0;

    const nextStatus = isQuorum
      ? isTimelocked
        ? ('TIMELOCKED' as const)
        : ('QUORUM_REACHED' as const)
      : ('PENDING_APPROVALS' as const);

    const updatedSessions = this.state.activeSigningSessions.map((s) => {
      if (s.id === sessionId) {
        return {
          ...s,
          collectedApprovals: updatedApprovals,
          signaturesShares: [...s.signaturesShares, newShare],
          status: nextStatus,
        };
      }
      return s;
    });

    this.state = {
      ...this.state,
      activeSigningSessions: updatedSessions,
    };

    if (isQuorum) {
      soundService.playSuccess();
    }

    this.notify();
    return true;
  }

  /**
   * Broadcast completed transaction on-chain once quorum is achieved
   */
  public broadcastSession(sessionId: string): string | null {
    const session = this.state.activeSigningSessions.find((s) => s.id === sessionId);
    if (!session) return null;
    if (session.status !== 'QUORUM_REACHED') return null;

    soundService.playOrderPlaced();

    const txHash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;

    const updatedSessions = this.state.activeSigningSessions.map((s) => {
      if (s.id === sessionId) {
        return {
          ...s,
          status: 'BROADCASTED' as const,
          broadcastTxHash: txHash,
        };
      }
      return s;
    });

    // Also deduct balance from vault
    const updatedVaults = this.state.vaults.map((v) => {
      if (v.id === session.vaultId) {
        const nextBal = Math.max(0, v.totalBalance - session.amount);
        return {
          ...v,
          totalBalance: nextBal,
          balanceUsd: Math.max(0, v.balanceUsd - session.notionalUsd),
          warmStorageBalance: Math.max(0, v.warmStorageBalance - session.amount),
        };
      }
      return v;
    });

    this.state = {
      ...this.state,
      activeSigningSessions: updatedSessions,
      vaults: updatedVaults,
      totalAumSecuredUsd: updatedVaults.reduce((a, b) => a + b.balanceUsd, 0),
      activeTimelockPendingUsd: Math.max(0, this.state.activeTimelockPendingUsd - session.notionalUsd),
    };

    this.notify();
    return txHash;
  }

  /**
   * Initiate new institutional withdrawal session under MPC threshold policy
   */
  public createSigningSession(
    vaultId: string,
    amount: number,
    destAddress: string,
    destLabel: string
  ): MpcSigningSession {
    const vault = this.state.vaults.find((v) => v.id === vaultId) || this.state.vaults[0];
    const unitPrice = vault.balanceUsd / (vault.totalBalance || 1);
    const notionalUsd = Math.round(amount * unitPrice);

    soundService.playClick();

    const sessionId = `MPC-TX-${Math.floor(1000 + Math.random() * 9000)}`;
    const newSession: MpcSigningSession = {
      id: sessionId,
      vaultId: vault.id,
      asset: vault.asset,
      amount,
      destinationAddress: destAddress,
      destinationLabel: destLabel || 'Institutional Counterparty Escrow',
      notionalUsd,
      requestedBy: 'Managing Director, Chief Risk Officer',
      initiatedAt: 'Just now',
      timeLockRemainingSec: 15, // 15-second simulation timelock
      requiredApprovals: vault.quorumThreshold,
      collectedApprovals: ['SIGNER-1'], // Client primary auto-approves initiation
      signaturesShares: [
        {
          signerId: 'SIGNER-1',
          shareHash: `0x${Math.random().toString(16).substring(2, 10)}...primary_sig`,
          timestamp: new Date().toLocaleTimeString() + ' UTC',
        },
      ],
      policyCompliancePassed: true,
      status: 'TIMELOCKED',
    };

    this.state = {
      ...this.state,
      activeSigningSessions: [newSession, ...this.state.activeSigningSessions],
      activeTimelockPendingUsd: this.state.activeTimelockPendingUsd + notionalUsd,
    };

    this.notify();
    return newSession;
  }

  /**
   * Verify individual user cryptographic Merkle inclusion in Proof of Reserves
   */
  public verifyMerkleLeaf(leafAccountId: string): boolean {
    soundService.playClick();
    const updatedLeaves = this.state.merkleUserLeaves.map((node) => {
      if (node.liabilityAccountId === leafAccountId) {
        return {
          ...node,
          isVerified: true,
        };
      }
      return node;
    });

    this.state = {
      ...this.state,
      merkleUserLeaves: updatedLeaves,
    };

    soundService.playSuccess();
    this.notify();
    return true;
  }
}

export const mpcCustodyService = new MpcCustodyService();
