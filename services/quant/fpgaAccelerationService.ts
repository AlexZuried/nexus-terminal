import {
  FpgaAccelerationState,
  KernelBypassDriver,
  FpgaPipelineStage,
  FpgaDeviceTelemetry,
  ColocationVenue,
  PtpClockSyncState,
  TickToTradeRecord,
  FpgaFirmwareProfile,
} from '../../types';
import { soundService } from '../system/soundService';

class FpgaAccelerationService {
  private state: FpgaAccelerationState;
  private listeners: Array<(state: FpgaAccelerationState) => void> = [];
  private simulationTimer: NodeJS.Timeout | null = null;
  private burstTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = this.getInitialState();
    this.startLiveSimulation();
  }

  private getInitialState(): FpgaAccelerationState {
    const pipelineStages: FpgaPipelineStage[] = [
      {
        id: 'STAGE_1_PHY_RX',
        name: 'PHY / MAC 25GbE Ingress',
        description: 'Multi-rate optical PCS/PMA physical framing with zero-jitter hardware timestamping.',
        latencyNs: 24,
        hardwareClockCycles: 11,
        status: 'ACTIVE_ARMED',
        throughputMpps: 37.2,
        fifoBufferPct: 14,
      },
      {
        id: 'STAGE_2_ITCH_PARSER',
        name: 'ITCH / SBE Binary Decoder',
        description: 'Combinatorial packet unroller and mold UDP sequence verifier. Zero-alloc AXI stream.',
        latencyNs: 28,
        hardwareClockCycles: 13,
        status: 'ACTIVE_ARMED',
        throughputMpps: 35.8,
        fifoBufferPct: 18,
      },
      {
        id: 'STAGE_3_L2_CACHE',
        name: 'L2 Top-of-Book BBO Cache',
        description: 'Ultra-fast dual-port UltraRAM book sorter. Sub-20ns best bid/ask delta evaluator.',
        latencyNs: 18,
        hardwareClockCycles: 8,
        status: 'ACTIVE_ARMED',
        throughputMpps: 42.0,
        fifoBufferPct: 22,
      },
      {
        id: 'STAGE_4_RISK_GATE',
        name: 'Hardware Pre-Trade Risk Gates',
        description: 'Pipelined price collars, notional limits, credit ceiling, and fat-finger interlocks.',
        latencyNs: 16,
        hardwareClockCycles: 7,
        status: 'ACTIVE_ARMED',
        throughputMpps: 45.1,
        fifoBufferPct: 9,
      },
      {
        id: 'STAGE_5_LOGIC_TRIGGER',
        name: 'Microstructure Alpha Logic',
        description: 'Microsecond pegging, quote skew replenishment, and Avellaneda-Stoikov spread solver.',
        latencyNs: 26,
        hardwareClockCycles: 12,
        status: 'ACTIVE_ARMED',
        throughputMpps: 38.4,
        fifoBufferPct: 25,
      },
      {
        id: 'STAGE_6_WIRE_TX',
        name: 'Zero-Copy OUCH / FIX Wire Egress',
        description: 'Hardware TCP/IP stack serialization directly to 25GbE laser transceivers.',
        latencyNs: 20,
        hardwareClockCycles: 9,
        status: 'ACTIVE_ARMED',
        throughputMpps: 41.5,
        fifoBufferPct: 12,
      },
    ];

    const device: FpgaDeviceTelemetry = {
      deviceId: 'FPGA-ALVEO-U50-01',
      model: 'AMD Xilinx Alveo U50 UltraScale+',
      chipset: 'XCU50-FSVH2104-2-E',
      pcieGen: 'PCIe Gen4 x16 (31.5 GB/s)',
      clockFreqMhz: 450,
      dieTemperatureC: 47.8,
      powerDrawWatts: 58.4,
      logicCellUtilizationPct: 67.4,
      bramUtilizationPct: 71.2,
      dspSlicesUsed: 1248,
      totalDspSlices: 5952,
      rxPacketsProcessed: 2841920512,
      txOrdersDispatched: 19482012,
      droppedPackets: 0,
      status: 'ONLINE_OPTIMAL',
    };

    const colocationVenues: ColocationVenue[] = [
      {
        id: 'NY4',
        venueName: 'Equinix NY4',
        facility: 'Secaucus Data Center (NJ, USA)',
        location: 'Secaucus, NJ',
        latitude: 40.7895,
        longitude: -74.0565,
        crossConnectType: 'MICROWAVE_DIRECT',
        microwaveRttMs: 0.08,
        fiberRttMs: 0.42,
        packetJitterNs: 1.2,
        activeRoute: 'MICROWAVE_PRIMARY',
        linkHealthPct: 99.999,
        exchangesDirectFed: ['NASDAQ', 'BATS', 'Coinbase Institutional', 'Gemini NY'],
      },
      {
        id: 'AURORA',
        venueName: 'CME Aurora Colocation',
        facility: 'Aurora Data Center (IL, USA)',
        location: 'Aurora, IL',
        latitude: 41.7606,
        longitude: -88.3201,
        crossConnectType: 'MICROWAVE_DIRECT',
        microwaveRttMs: 4.12,
        fiberRttMs: 7.45,
        packetJitterNs: 2.1,
        activeRoute: 'MICROWAVE_PRIMARY',
        linkHealthPct: 99.998,
        exchangesDirectFed: ['CME Globex', 'CBOT', 'NYMEX', 'CBOE'],
      },
      {
        id: 'LD4',
        venueName: 'Equinix LD4',
        facility: 'Slough Trading Hub (UK)',
        location: 'Slough, UK',
        latitude: 51.5105,
        longitude: -0.595,
        crossConnectType: 'FIBER_SINGLE_MODE',
        microwaveRttMs: 33.2,
        fiberRttMs: 33.8,
        packetJitterNs: 3.8,
        activeRoute: 'FIBER_FAILOVER',
        linkHealthPct: 99.995,
        exchangesDirectFed: ['LSE', 'Euronext', 'EBS Spot FX', 'Wintermute EMEA'],
      },
      {
        id: 'TY3',
        venueName: 'Equinix TY3',
        facility: 'Tokyo Financial Campus (JP)',
        location: 'Tokyo, Japan',
        latitude: 35.6762,
        longitude: 139.6503,
        crossConnectType: 'FIBER_SINGLE_MODE',
        microwaveRttMs: 82.5,
        fiberRttMs: 88.4,
        packetJitterNs: 5.4,
        activeRoute: 'FIBER_FAILOVER',
        linkHealthPct: 99.991,
        exchangesDirectFed: ['JPX', 'SBI VC Trade', 'Binance Tokyo Direct', 'Bybit JP'],
      },
      {
        id: 'SG1',
        venueName: 'Equinix SG1',
        facility: 'Singapore Ayer Rajah Hub',
        location: 'Ayer Rajah, Singapore',
        latitude: 1.29027,
        longitude: 103.851959,
        crossConnectType: 'FIBER_SINGLE_MODE',
        microwaveRttMs: 89.2,
        fiberRttMs: 94.6,
        packetJitterNs: 6.1,
        activeRoute: 'FIBER_FAILOVER',
        linkHealthPct: 99.994,
        exchangesDirectFed: ['SGX', 'Deribit SG1 Node', 'OKX APAC', 'BitMEX Gateway'],
      },
    ];

    const clockSync: PtpClockSyncState = {
      grandmasterId: '00:0F:53:FF:FE:21:A4:00 (GPS-RUBIDIUM-01)',
      sourceType: 'GPS_RUBIDIUM_GPSDO',
      offsetFromUtcNs: 1.4,
      phaseJitterNs: 0.8,
      frequencyDriftPpb: -0.02,
      syncState: 'LOCKED_SUB_NANOSECOND',
      lastSyncTimestampNs: Date.now() * 1000000,
      allanDeviation: 1.2e-13,
      correctionServos: ['PI_SERVO_CORE_0', 'KALMAN_DRIFT_FILTER', 'HARDWARE_PHY_TIMESTAMP'],
    };

    const firmwareProfiles: FpgaFirmwareProfile[] = [
      {
        id: 'PROFILE_ULTRA_SNIPER',
        name: 'Ultra-HFT Sniper (Sub-120ns)',
        codeName: 'APOLLO-SNIPER-V4.2',
        description: 'Optimized for single-symbol top-of-book penny jumps and immediate cross-venue liquidity taking.',
        targetLatencyNs: 118,
        maxSymbols: 16,
        riskCheckStrictness: 'STRICT_COLOCATED',
        hardwareEngineBitstream: 'alveo_u50_sniper_v42.bit (Build 0x8F32)',
        active: true,
      },
      {
        id: 'PROFILE_MARKET_MAKER',
        name: 'Two-Sided Market Making (Avellaneda)',
        codeName: 'ARES-QUOTER-V6.1',
        description: 'Maintains continuous tight-spread liquidity quotes across 64 pairs with auto-inventory dampening.',
        targetLatencyNs: 132,
        maxSymbols: 64,
        riskCheckStrictness: 'HIGH_THROUGHPUT',
        hardwareEngineBitstream: 'alveo_u50_quoter_v61.bit (Build 0x7E19)',
        active: false,
      },
      {
        id: 'PROFILE_CROSS_EXCHANGE_ARB',
        name: 'Triangular & Cross-Venue Arb Mesh',
        codeName: 'HERMES-MESH-V5.0',
        description: 'Simultaneous book correlation across NY4, CME Aurora, and LD4 with atomic cancel-replace loops.',
        targetLatencyNs: 145,
        maxSymbols: 128,
        riskCheckStrictness: 'ARBITRAGE_FAST',
        hardwareEngineBitstream: 'alveo_u50_hermes_v50.bit (Build 0x9C44)',
        active: false,
      },
    ];

    const initialTicks: TickToTradeRecord[] = [
      {
        id: 'TICK-908124',
        symbol: 'BTC/USDT',
        timestamp: new Date().toISOString(),
        ingressTimeNs: 24,
        bookParseNs: 28,
        riskGateNs: 16,
        strategyLogicNs: 26,
        egressEncodeNs: 20,
        totalTickToTradeNs: 114,
        action: 'IOC_LIMIT_BUY',
        price: 67420.5,
        qty: 1.5,
        matchedVenue: 'Equinix NY4',
        verdict: 'EXECUTED_TAKER',
      },
      {
        id: 'TICK-908125',
        symbol: 'ETH/USDT',
        timestamp: new Date().toISOString(),
        ingressTimeNs: 24,
        bookParseNs: 29,
        riskGateNs: 16,
        strategyLogicNs: 25,
        egressEncodeNs: 21,
        totalTickToTradeNs: 115,
        action: 'PASSIVE_POST',
        price: 3512.2,
        qty: 18.0,
        matchedVenue: 'CME Aurora',
        verdict: 'EXECUTED_MAKER',
      },
      {
        id: 'TICK-908126',
        symbol: 'SOL/USDT',
        timestamp: new Date().toISOString(),
        ingressTimeNs: 23,
        bookParseNs: 27,
        riskGateNs: 15,
        strategyLogicNs: 24,
        egressEncodeNs: 19,
        totalTickToTradeNs: 108,
        action: 'BOOK_CANCEL',
        price: 154.8,
        qty: 45.0,
        matchedVenue: 'Equinix NY4',
        verdict: 'NO_OP',
      },
      {
        id: 'TICK-908127',
        symbol: 'BTC/USDT',
        timestamp: new Date().toISOString(),
        ingressTimeNs: 25,
        bookParseNs: 30,
        riskGateNs: 17,
        strategyLogicNs: 28,
        egressEncodeNs: 22,
        totalTickToTradeNs: 122,
        action: 'IOC_LIMIT_SELL',
        price: 67419.0,
        qty: 0.8,
        matchedVenue: 'Equinix LD4',
        verdict: 'EXECUTED_TAKER',
      },
    ];

    return {
      activeDriver: 'FPGA_HARDWARE_DIRECT',
      device,
      pipelineStages,
      colocationVenues,
      clockSync,
      firmwareProfiles,
      activeProfileId: 'PROFILE_ULTRA_SNIPER',
      recentTicks: initialTicks,
      isStreaming: true,
      benchmarkBurstActive: false,
      simulatedBurstRateKpps: 1450,
      latencyPercentiles: {
        p50Ns: 124,
        p90Ns: 136,
        p99Ns: 148,
        p99_99Ns: 182,
        minNs: 98,
        maxNs: 210,
      },
      totalDispatchedVolumeUsd: 842500000,
    };
  }

  public getState(): FpgaAccelerationState {
    return this.state;
  }

  public subscribe(listener: (state: FpgaAccelerationState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(listener => listener(this.state));
  }

  public setDriver(driver: KernelBypassDriver) {
    this.state.activeDriver = driver;

    // Recalculate stage latency and total percentiles based on driver choice
    let driverOverheadNs = 0;
    if (driver === 'FPGA_HARDWARE_DIRECT') driverOverheadNs = 0;
    else if (driver === 'SOLARFLARE_EF_VI') driverOverheadNs = 280;
    else if (driver === 'DPDK_USERSPACE') driverOverheadNs = 760;
    else if (driver === 'KERNEL_SOCKETS') driverOverheadNs = 4100;

    const base50 = 124 + driverOverheadNs;
    this.state.latencyPercentiles = {
      p50Ns: base50,
      p90Ns: base50 + Math.round(driverOverheadNs * 0.15) + 12,
      p99Ns: base50 + Math.round(driverOverheadNs * 0.3) + 24,
      p99_99Ns: base50 + Math.round(driverOverheadNs * 0.5) + 58,
      minNs: Math.max(98, 98 + Math.round(driverOverheadNs * 0.8)),
      maxNs: base50 + Math.round(driverOverheadNs * 0.8) + 86,
    };

    soundService.playSuccessSound?.();
    this.notify();
  }

  public setFirmwareProfile(profileId: string) {
    this.state.activeProfileId = profileId;
    this.state.firmwareProfiles = this.state.firmwareProfiles.map(p => ({
      ...p,
      active: p.id === profileId,
    }));

    const selected = this.state.firmwareProfiles.find(p => p.id === profileId);
    if (selected) {
      this.state.device.clockFreqMhz = profileId === 'PROFILE_ULTRA_SNIPER' ? 475 : profileId === 'PROFILE_MARKET_MAKER' ? 450 : 425;
      this.state.latencyPercentiles.p50Ns = selected.targetLatencyNs;
    }

    soundService.playOrderPlacedSound?.();
    this.notify();
  }

  public toggleRouteFailover(venueId: string) {
    this.state.colocationVenues = this.state.colocationVenues.map(v => {
      if (v.id === venueId) {
        const nextRoute = v.activeRoute === 'MICROWAVE_PRIMARY' ? 'FIBER_FAILOVER' : 'MICROWAVE_PRIMARY';
        return {
          ...v,
          activeRoute: nextRoute,
          packetJitterNs: nextRoute === 'MICROWAVE_PRIMARY' ? Number((v.packetJitterNs * 0.7).toFixed(1)) : Number((v.packetJitterNs * 1.4).toFixed(1)),
        };
      }
      return v;
    });

    soundService.playBellSound?.();
    this.notify();
  }

  public triggerTickInjection(manualSymbol?: string) {
    const symbols = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'AVAX/USDT'];
    const sym = manualSymbol || symbols[Math.floor(Math.random() * symbols.length)];
    const venues = ['Equinix NY4', 'CME Aurora', 'Equinix LD4'];
    const chosenVenue = venues[Math.floor(Math.random() * venues.length)];

    let driverJitter = 0;
    if (this.state.activeDriver === 'SOLARFLARE_EF_VI') driverJitter = 280;
    if (this.state.activeDriver === 'DPDK_USERSPACE') driverJitter = 760;
    if (this.state.activeDriver === 'KERNEL_SOCKETS') driverJitter = 4100;

    const ingress = 22 + Math.floor(Math.random() * 5);
    const bookParse = 26 + Math.floor(Math.random() * 6);
    const riskGate = 15 + Math.floor(Math.random() * 4);
    const strategy = 24 + Math.floor(Math.random() * 5);
    const egress = 18 + Math.floor(Math.random() * 5);
    const total = ingress + bookParse + riskGate + strategy + egress + driverJitter;

    const actions: TickToTradeRecord['action'][] = ['IOC_LIMIT_BUY', 'IOC_LIMIT_SELL', 'PASSIVE_POST', 'BOOK_CANCEL'];
    const chosenAction = actions[Math.floor(Math.random() * actions.length)];
    const prices: Record<string, number> = {
      'BTC/USDT': 67450 + (Math.random() * 40 - 20),
      'ETH/USDT': 3515 + (Math.random() * 6 - 3),
      'SOL/USDT': 155.2 + (Math.random() * 1 - 0.5),
      'BNB/USDT': 592.4 + (Math.random() * 2 - 1),
      'AVAX/USDT': 28.6 + (Math.random() * 0.4 - 0.2),
    };

    const newRecord: TickToTradeRecord = {
      id: `TICK-${Math.floor(100000 + Math.random() * 900000)}`,
      symbol: sym,
      timestamp: new Date().toISOString(),
      ingressTimeNs: ingress,
      bookParseNs: bookParse,
      riskGateNs: riskGate,
      strategyLogicNs: strategy,
      egressEncodeNs: egress,
      totalTickToTradeNs: total,
      action: chosenAction,
      price: Number((prices[sym] || 100).toFixed(2)),
      qty: Number((0.5 + Math.random() * 10).toFixed(2)),
      matchedVenue: chosenVenue,
      verdict: chosenAction === 'BOOK_CANCEL' ? 'NO_OP' : chosenAction === 'PASSIVE_POST' ? 'EXECUTED_MAKER' : 'EXECUTED_TAKER',
    };

    this.state.recentTicks = [newRecord, ...this.state.recentTicks.slice(0, 19)];
    this.state.device.rxPacketsProcessed += 14;
    this.state.device.txOrdersDispatched += 1;
    this.state.totalDispatchedVolumeUsd += newRecord.price * newRecord.qty;

    soundService.playClickSound?.();
    this.notify();
  }

  public runBenchmarkBurst(rateKpps: number = 1850) {
    if (this.state.benchmarkBurstActive) return;

    this.state.benchmarkBurstActive = true;
    this.state.simulatedBurstRateKpps = rateKpps;
    soundService.playSuccessSound?.();
    this.notify();

    let count = 0;
    this.burstTimer = setInterval(() => {
      count++;
      this.triggerTickInjection();
      this.state.device.dieTemperatureC = Number((47.8 + (count * 0.4)).toFixed(1));
      this.state.device.powerDrawWatts = Number((58.4 + (count * 1.2)).toFixed(1));

      if (count >= 12) {
        if (this.burstTimer) clearInterval(this.burstTimer);
        this.state.benchmarkBurstActive = false;
        this.state.device.dieTemperatureC = 48.2;
        this.state.device.powerDrawWatts = 59.1;
        soundService.playBellSound?.();
        this.notify();
      }
    }, 250);
  }

  public toggleStreaming() {
    this.state.isStreaming = !this.state.isStreaming;
    soundService.playClickSound?.();
    this.notify();
  }

  private startLiveSimulation() {
    if (this.simulationTimer) clearInterval(this.simulationTimer);

    this.simulationTimer = setInterval(() => {
      if (!this.state.isStreaming) return;

      // Small jitter drift on PTP clock
      const driftDelta = (Math.random() - 0.5) * 0.08;
      this.state.clockSync.offsetFromUtcNs = Number((this.state.clockSync.offsetFromUtcNs + driftDelta).toFixed(2));
      this.state.clockSync.phaseJitterNs = Number((0.7 + Math.random() * 0.3).toFixed(2));
      this.state.clockSync.lastSyncTimestampNs = Date.now() * 1000000;

      // Random background tick
      if (Math.random() > 0.4) {
        this.triggerTickInjection();
      } else {
        this.notify();
      }
    }, 2000);
  }
}

export const fpgaAccelerationService = new FpgaAccelerationService();
