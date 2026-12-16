import React, { useState, useEffect, useMemo } from 'react';
import { fpgaAccelerationService } from '../../services/quant/fpgaAccelerationService';
import { soundService } from '../../services/system/soundService';
import {
  FpgaAccelerationState,
  KernelBypassDriver,
  FpgaPipelineStage,
  ColocationVenue,
  TickToTradeRecord,
  FpgaFirmwareProfile,
} from '../../types';

interface FpgaAccelerationStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const FpgaAccelerationStudio: React.FC<FpgaAccelerationStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<FpgaAccelerationState>(fpgaAccelerationService.getState());
  const [activeTab, setActiveTab] = useState<'PIPELINE' | 'COLO_MESH' | 'PTP_CLOCK' | 'TICKS' | 'FIRMWARE'>('PIPELINE');
  const [selectedStageId, setSelectedStageId] = useState<string>('STAGE_1_PHY_RX');
  const [selectedVenueId, setSelectedVenueId] = useState<string>('NY4');
  const [manualSymbol, setManualSymbol] = useState<string>('BTC/USDT');

  useEffect(() => {
    const unsubscribe = fpgaAccelerationService.subscribe(newState => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const selectedStage = useMemo(() => {
    return state.pipelineStages.find(s => s.id === selectedStageId) || state.pipelineStages[0];
  }, [state.pipelineStages, selectedStageId]);

  const selectedVenue = useMemo(() => {
    return state.colocationVenues.find(v => v.id === selectedVenueId) || state.colocationVenues[0];
  }, [state.colocationVenues, selectedVenueId]);

  const totalPipelineLatencyNs = useMemo(() => {
    return state.pipelineStages.reduce((acc, curr) => acc + curr.latencyNs, 0);
  }, [state.pipelineStages]);

  const handleDriverChange = (driver: KernelBypassDriver) => {
    fpgaAccelerationService.setDriver(driver);
  };

  const handleProfileSelect = (profileId: string) => {
    fpgaAccelerationService.setFirmwareProfile(profileId);
  };

  const handleToggleRoute = (venueId: string) => {
    fpgaAccelerationService.toggleRouteFailover(venueId);
  };

  const handleInjectTick = () => {
    fpgaAccelerationService.triggerTickInjection(manualSymbol);
  };

  const handleRunBurst = () => {
    fpgaAccelerationService.runBenchmarkBurst(1850);
  };

  const handleToggleStreaming = () => {
    fpgaAccelerationService.toggleStreaming();
  };

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-y-auto">
      {/* 1. Header Banner (Standalone only) */}
      {!embedded && (
        <header className="shrink-0 px-4 py-2.5 bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm sm:text-base font-display font-semibold tracking-tight text-ink-primary">
                FPGA Hardware Acceleration &amp; Colo Mesh
              </h1>
              <span className="text-[11px] font-mono tabular-nums text-accent">
                {state.latencyPercentiles.p50Ns}ns p50
              </span>
            </div>
            <p className="text-[11px] text-ink-muted truncate mt-0.5">
              AMD Alveo U50 UltraScale+ · Sub-Nanosecond PTP IEEE 1588 Clock · Equinix Microwave Cross-Connects
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunBurst}
              disabled={state.benchmarkBurstActive}
              className={`px-3 py-1.5 text-xs font-mono tabular-nums font-semibold rounded-lg border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                state.benchmarkBurstActive
                  ? 'bg-accent text-black border-accent'
                  : 'bg-accent-soft text-accent border-accent/40 hover:bg-accent hover:text-black'
              }`}
            >
              <i className={`fa-solid ${state.benchmarkBurstActive ? 'fa-spinner fa-spin' : 'fa-bolt'}`}></i>
              <span>{state.benchmarkBurstActive ? 'Burst Active (1.8M PPS)' : 'Test Burst (1.8M PPS)'}</span>
            </button>

            <button
              type="button"
              onClick={handleInjectTick}
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-play text-[10px]"></i>
              <span>Inject Tick</span>
            </button>

            <button
              type="button"
              onClick={handleToggleStreaming}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                state.isStreaming
                  ? 'bg-sky-500/15 text-sky-400 border-sky-500/30 hover:bg-sky-500/25'
                  : 'bg-surface-card text-ink-muted border-line hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${state.isStreaming ? 'fa-signal' : 'fa-pause'} text-[11px]`}></i>
              <span>{state.isStreaming ? 'Streaming' : 'Paused'}</span>
            </button>

            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={onOpenOneTerminal}
                className="px-2.5 py-1.5 text-xs font-medium bg-surface-card text-ink-secondary hover:text-ink-primary border border-line rounded-lg transition whitespace-nowrap shrink-0"
              >
                Cockpit
              </button>
            )}

            {onBackToTrade && (
              <button
                type="button"
                onClick={onBackToTrade}
                className="px-2.5 py-1.5 text-xs font-medium bg-surface-card text-ink-muted hover:text-ink-primary border border-line rounded-lg transition whitespace-nowrap shrink-0"
              >
                Markets
              </button>
            )}
          </div>
        </header>
      )}

      {/* Embedded Compact Toolbar */}
      {embedded && (
        <div className="shrink-0 px-4 py-2 bg-surface-elevated/40 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-ink-muted">
            <span>Alveo U50 <strong className="text-ink-primary">{state.device.clockFreqMhz} MHz</strong></span>
            <span>p50 <strong className="text-accent">{state.latencyPercentiles.p50Ns} ns</strong></span>
            <span>PTP Drift <strong className="text-emerald-400">{state.clockSync.offsetFromUtcNs > 0 ? `+${state.clockSync.offsetFromUtcNs}` : state.clockSync.offsetFromUtcNs} ns</strong></span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleRunBurst}
              disabled={state.benchmarkBurstActive}
              className={`px-2.5 py-1 text-[11px] font-mono tabular-nums font-semibold rounded border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                state.benchmarkBurstActive
                  ? 'bg-accent text-black border-accent'
                  : 'bg-accent-soft text-accent border-accent/40 hover:bg-accent hover:text-black'
              }`}
            >
              <i className={`fa-solid ${state.benchmarkBurstActive ? 'fa-spinner fa-spin' : 'fa-bolt'}`}></i>
              <span>{state.benchmarkBurstActive ? 'Burst Active' : 'Test Burst (1.8M PPS)'}</span>
            </button>
            <button
              type="button"
              onClick={handleInjectTick}
              className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 rounded transition whitespace-nowrap shrink-0"
            >
              Inject Tick
            </button>
            <button
              type="button"
              onClick={handleToggleStreaming}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition whitespace-nowrap shrink-0 ${
                state.isStreaming
                  ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                  : 'bg-surface-card text-ink-muted border-line'
              }`}
            >
              {state.isStreaming ? 'Streaming' : 'Paused'}
            </button>
          </div>
        </div>
      )}

      {/* 2. Top Metric Ribbon (6 Institutional Telemetry Cards) */}
      <div className="p-4 pb-2 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>Tick-to-Trade (p50)</span>
            <i className="fa-solid fa-stopwatch text-accent"></i>
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-accent flex items-baseline gap-1">
            <span>{state.latencyPercentiles.p50Ns}</span>
            <span className="text-xs font-medium">ns</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums flex items-center justify-between">
            <span>Min: {state.latencyPercentiles.minNs}ns</span>
            <span className="text-emerald-400 font-semibold">p99: {state.latencyPercentiles.p99Ns}ns</span>
          </div>
        </div>

        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>Bypass Driver</span>
            <i className="fa-solid fa-network-wired text-sky-400"></i>
          </div>
          <div className="text-sm font-semibold font-mono text-sky-400 truncate">
            {state.activeDriver === 'FPGA_HARDWARE_DIRECT'
              ? 'FPGA Direct Zero-Copy'
              : state.activeDriver === 'SOLARFLARE_EF_VI'
              ? 'Solarflare EF_VI'
              : state.activeDriver === 'DPDK_USERSPACE'
              ? 'DPDK Userspace'
              : 'Kernel Sockets (BSD)'}
          </div>
          <div className="text-[10px] text-ink-secondary mt-1 font-mono">
            PCIe Gen4 x16 · Zero Copy
          </div>
        </div>

        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>PTP Time Drift</span>
            <i className="fa-solid fa-satellite-dish text-emerald-400"></i>
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 flex items-baseline gap-1">
            <span>{state.clockSync.offsetFromUtcNs > 0 ? `+${state.clockSync.offsetFromUtcNs}` : state.clockSync.offsetFromUtcNs}</span>
            <span className="text-xs font-medium">ns</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums flex items-center justify-between">
            <span className="text-emerald-400">LOCKED</span>
            <span>Jitter: {state.clockSync.phaseJitterNs}ns</span>
          </div>
        </div>

        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>Core Frequency</span>
            <i className="fa-solid fa-gauge-high text-indigo-400"></i>
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-ink-primary flex items-baseline gap-1">
            <span>{state.device.clockFreqMhz}</span>
            <span className="text-xs text-ink-muted font-medium">MHz</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums flex items-center justify-between">
            <span>{state.device.dieTemperatureC}°C</span>
            <span>{state.device.powerDrawWatts}W Draw</span>
          </div>
        </div>

        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>Active Colo Hubs</span>
            <i className="fa-solid fa-tower-broadcast text-rose-400"></i>
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-ink-primary flex items-baseline gap-1">
            <span>{state.colocationVenues.length}</span>
            <span className="text-xs text-ink-muted font-sans">Hubs Active</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums flex items-center justify-between">
            <span className="text-accent">NY4 &amp; Aurora uW</span>
            <span className="text-emerald-400">99.999% SLA</span>
          </div>
        </div>

        <div className="bg-surface-card p-3 rounded-lg border border-line-subtle">
          <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-ink-muted mb-1">
            <span>Dispatched Notional</span>
            <i className="fa-solid fa-coins text-accent"></i>
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-accent flex items-baseline gap-1">
            <span>${(state.totalDispatchedVolumeUsd / 1000000).toFixed(1)}</span>
            <span className="text-xs font-medium">M</span>
          </div>
          <div className="text-[10px] text-ink-muted mt-1 font-mono tabular-nums flex items-center justify-between">
            <span>Fills: {(state.device.txOrdersDispatched / 1000000).toFixed(2)}M</span>
            <span className="text-emerald-400">0 Drops</span>
          </div>
        </div>
      </div>

      {/* 3. Driver Selector Bar */}
      <div className="px-4 py-2">
        <div className="bg-surface-card p-2.5 rounded-lg border border-line-subtle flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-sans font-semibold text-ink-muted uppercase tracking-wider">
            Kernel-Bypass Networking Stack
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { id: 'FPGA_HARDWARE_DIRECT', label: 'FPGA Direct (Hardware AXI)', latency: '114ns', icon: 'fa-microchip' },
                { id: 'SOLARFLARE_EF_VI', label: 'Solarflare Onload EF_VI', latency: '394ns', icon: 'fa-bolt' },
                { id: 'DPDK_USERSPACE', label: 'DPDK Userspace Poll Mode', latency: '874ns', icon: 'fa-layer-group' },
                { id: 'KERNEL_SOCKETS', label: 'Linux OS Kernel Sockets', latency: '4,214ns', icon: 'fa-server' },
              ] as const
            ).map(drv => {
              const isActive = state.activeDriver === drv.id;
              return (
                <button
                  key={drv.id}
                  type="button"
                  onClick={() => handleDriverChange(drv.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-semibold border transition flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-accent-soft text-accent border-accent/50'
                      : 'bg-surface-elevated text-ink-secondary border-line-subtle hover:border-line hover:text-ink-primary'
                  }`}
                >
                  <i className={`fa-solid ${drv.icon} text-[11px]`}></i>
                  <span className="font-sans">{drv.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${isActive ? 'bg-accent/20 text-accent' : 'bg-surface-primary text-ink-muted'}`}>
                    {drv.latency}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Tab Navigation */}
      <div className="px-4 pt-1 border-b border-line-subtle overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-4">
          {[
            { id: 'PIPELINE', label: 'FPGA Pipeline Architecture', icon: 'fa-microchip' },
            { id: 'COLO_MESH', label: 'Equinix Microwave & Fiber Mesh', icon: 'fa-tower-broadcast' },
            { id: 'PTP_CLOCK', label: 'IEEE 1588 Nanosecond PTP Sync', icon: 'fa-satellite-dish' },
            { id: 'TICKS', label: 'Sub-Microsecond Tick-to-Trade Log', icon: 'fa-stopwatch' },
            { id: 'FIRMWARE', label: 'Firmware Profiles & Bitstreams', icon: 'fa-code-branch' },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as typeof activeTab);
                  soundService.playClick();
                }}
                className={`py-2.5 text-xs font-medium border-b-2 transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-accent text-ink-primary font-semibold'
                    : 'border-transparent text-ink-muted hover:text-ink-primary'
                }`}
              >
                <i className={`fa-solid ${tab.icon} text-[11px]`}></i>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Main Content Area */}
      <div className="p-4 flex-1">
        {/* TAB 1: FPGA Pipeline Architecture */}
        {activeTab === 'PIPELINE' && (
          <div className="space-y-4">
            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <div className="flex flex-wrap items-center justify-between pb-3 border-b border-line-subtle mb-4 gap-2">
                <div>
                  <h2 className="text-sm font-display font-semibold text-ink-primary flex items-center gap-2">
                    <i className="fa-solid fa-diagram-project text-accent"></i>
                    <span>AXI Stream Hardware Processing Pipeline (Sub-130ns Budget)</span>
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Deterministic zero-allocation clock stages executed on AMD Alveo U50 FPGA logic cells.
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span className="text-xs text-ink-muted">Aggregated Pipeline Latency: </span>
                  <span className="text-sm font-bold text-accent">{totalPipelineLatencyNs} ns</span>
                  <span className="text-xs text-ink-muted"> (~58 clock cycles @ 450MHz)</span>
                </div>
              </div>

              {/* Pipeline Stage Flow Visualizer */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
                {state.pipelineStages.map((stage: FpgaPipelineStage, idx: number) => {
                  const isSelected = stage.id === selectedStageId;
                  return (
                    <div
                      key={stage.id}
                      onClick={() => {
                        setSelectedStageId(stage.id);
                        soundService.playClick();
                      }}
                      className={`cursor-pointer p-3 rounded-lg border transition ${
                        isSelected
                          ? 'bg-accent-soft border-accent/60'
                          : 'bg-surface-elevated border-line-subtle hover:border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                        <span className="text-ink-muted font-semibold">STAGE 0{idx + 1}</span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                          {stage.status === 'ACTIVE_ARMED' ? 'ARMED' : stage.status}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-ink-primary mb-2 line-clamp-1">{stage.name}</div>
                      <div className="flex items-baseline justify-between font-mono tabular-nums mb-2">
                        <span className="text-base font-bold text-accent">{stage.latencyNs} ns</span>
                        <span className="text-[10px] text-ink-muted">{stage.hardwareClockCycles} cycles</span>
                      </div>

                      <div className="w-full bg-surface-primary rounded h-1.5 overflow-hidden">
                        <div
                          className="bg-accent h-full transition-all duration-300"
                          style={{ width: `${stage.fifoBufferPct}%` }}
                        ></div>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-ink-muted mt-1">
                        <span>FIFO: {stage.fifoBufferPct}%</span>
                        <span>{stage.throughputMpps} Mpps</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Stage Inspector */}
              <div className="mt-4 p-4 bg-surface-elevated rounded-lg border border-line-subtle">
                <div className="flex flex-wrap items-center justify-between mb-3 pb-2 border-b border-line-subtle gap-2">
                  <div className="flex items-center gap-2">
                    <i className="fa-solid fa-microchip text-accent"></i>
                    <span className="text-xs font-display font-semibold text-ink-primary">
                      Hardware Micro-Architecture Inspector: {selectedStage.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold border border-accent/30">
                    LATENCY: {selectedStage.latencyNs} NS ({selectedStage.hardwareClockCycles} CLK CYCLES)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono tabular-nums">
                  <div className="space-y-1.5">
                    <span className="text-ink-muted font-sans text-[11px]">Hardware Description:</span>
                    <p className="text-ink-secondary font-sans leading-relaxed bg-surface-primary p-2.5 rounded border border-line-subtle">
                      {selectedStage.description}
                    </p>
                  </div>
                  <div className="space-y-2 bg-surface-primary p-2.5 rounded border border-line-subtle">
                    <div className="text-ink-muted font-sans text-[11px] font-semibold">FPGA Register Specifications:</div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>AXI Stream Width:</span>
                      <span className="text-ink-primary font-semibold">512-bit @ 450MHz</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>Throughput Capacity:</span>
                      <span className="text-accent font-semibold">{selectedStage.throughputMpps} Mpps</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>FIFO Buffer Level:</span>
                      <span className="text-emerald-400 font-semibold">{selectedStage.fifoBufferPct}% Fill</span>
                    </div>
                  </div>
                  <div className="space-y-2 bg-surface-primary p-2.5 rounded border border-line-subtle">
                    <div className="text-ink-muted font-sans text-[11px] font-semibold">Hardware Safety &amp; Fallbacks:</div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>Overrun Protection:</span>
                      <span className="text-emerald-400 font-semibold">Zero-Drop Backpressure</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>ECC Error Correction:</span>
                      <span className="text-emerald-400 font-semibold">Single-Bit Auto Fix</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>Hardware Watchdog:</span>
                      <span className="text-sky-400 font-semibold">Auto-Reset (1.2 us)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Device Telemetry Table */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
                <h3 className="text-xs font-display font-semibold text-ink-primary mb-3 flex items-center gap-2">
                  <i className="fa-solid fa-server text-sky-400"></i>
                  <span>AMD Alveo U50 Hardware Telemetry</span>
                </h3>
                <div className="space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">Chipset:</span>
                    <span className="text-ink-primary font-semibold">{state.device.chipset}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">PCIe Host Interface:</span>
                    <span className="text-ink-primary font-semibold">{state.device.pcieGen}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">Logic Cell Utilization:</span>
                    <span className="text-accent font-semibold">{state.device.logicCellUtilizationPct}% (872k / 1.29M)</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">UltraRAM &amp; BRAM Blocks:</span>
                    <span className="text-sky-400 font-semibold">{state.device.bramUtilizationPct}% (28.4 MB cache)</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-ink-muted font-sans">DSP Multiplier Slices:</span>
                    <span className="text-emerald-400 font-semibold">{state.device.dspSlicesUsed} / {state.device.totalDspSlices} Slices</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
                <h3 className="text-xs font-display font-semibold text-ink-primary mb-3 flex items-center gap-2">
                  <i className="fa-solid fa-chart-line text-emerald-400"></i>
                  <span>Latency Percentile Profile (Nanoseconds)</span>
                </h3>
                <div className="space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">Minimum Hardware Path (p0):</span>
                    <span className="text-emerald-400 font-bold">{state.latencyPercentiles.minNs} ns</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">Median Tick-to-Trade (p50):</span>
                    <span className="text-accent font-bold">{state.latencyPercentiles.p50Ns} ns</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">90th Percentile (p90):</span>
                    <span className="text-ink-primary font-bold">{state.latencyPercentiles.p90Ns} ns</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-line-subtle">
                    <span className="text-ink-muted font-sans">99th Percentile (p99):</span>
                    <span className="text-rose-400 font-bold">{state.latencyPercentiles.p99Ns} ns</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-ink-muted font-sans">Worst Case Tail (p99.99):</span>
                    <span className="text-rose-400 font-bold">{state.latencyPercentiles.p99_99Ns} ns</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Equinix Microwave & Fiber Mesh */}
        {activeTab === 'COLO_MESH' && (
          <div className="space-y-4">
            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <div className="flex flex-wrap items-center justify-between pb-3 border-b border-line-subtle mb-4 gap-2">
                <div>
                  <h2 className="text-sm font-display font-semibold text-ink-primary flex items-center gap-2">
                    <i className="fa-solid fa-tower-broadcast text-rose-400"></i>
                    <span>Global Exchange Colocation &amp; Microwave Routing Topology</span>
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Direct dark fiber and line-of-sight microwave links connecting tier-1 financial datacenter campuses.
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-emerald-400">
                  {state.colocationVenues.length} Venues Monitored (Zero Line Drops)
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.colocationVenues.map((venue: ColocationVenue) => {
                  const isSelected = venue.id === selectedVenueId;
                  const isMicrowave = venue.activeRoute === 'MICROWAVE_PRIMARY';
                  return (
                    <div
                      key={venue.id}
                      onClick={() => {
                        setSelectedVenueId(venue.id);
                        soundService.playClick();
                      }}
                      className={`p-4 rounded-lg border transition cursor-pointer ${
                        isSelected
                          ? 'bg-accent-soft border-accent/60'
                          : 'bg-surface-elevated border-line-subtle hover:border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold text-ink-primary flex items-center gap-1.5">
                          <i className="fa-solid fa-building-circle-check text-rose-400"></i>
                          <span>{venue.venueName}</span>
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono font-semibold bg-surface-subtle text-ink-secondary">
                          {venue.location}
                        </span>
                      </div>

                      <div className="text-[11px] text-ink-muted mb-3">{venue.facility}</div>

                      <div className="grid grid-cols-2 gap-2 p-2 bg-surface-primary rounded border border-line-subtle text-xs font-mono tabular-nums mb-3">
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">Microwave RTT</div>
                          <div className="text-sm font-bold text-accent">{venue.microwaveRttMs} ms</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-sans text-ink-muted">Dark Fiber RTT</div>
                          <div className="text-sm font-bold text-sky-400">{venue.fiberRttMs} ms</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-line-subtle">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-ink-muted">Active Link:</span>
                          <span
                            className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                              isMicrowave ? 'bg-accent-soft text-accent' : 'bg-sky-500/15 text-sky-400'
                            }`}
                          >
                            {isMicrowave ? 'MICROWAVE' : 'DARK FIBER'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleRoute(venue.id);
                          }}
                          className="px-2 py-1 text-[10px] font-mono font-semibold bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary border border-line rounded transition flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <i className="fa-solid fa-arrows-rotate text-[9px]"></i>
                          <span>Failover</span>
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1">
                        {venue.exchangesDirectFed.map(ex => (
                          <span
                            key={ex}
                            className="text-[9px] font-mono bg-surface-primary text-ink-muted px-1.5 py-0.5 rounded border border-line-subtle"
                          >
                            {ex}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <h3 className="text-xs font-display font-semibold text-ink-primary mb-2 flex items-center gap-2">
                <i className="fa-solid fa-circle-nodes text-rose-400"></i>
                <span>Cross-Connect Diagnostic: {selectedVenue.venueName}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                  <span className="text-ink-muted font-sans text-[10px]">Cross-Connect Media</span>
                  <div className="text-ink-primary font-semibold mt-1">{selectedVenue.crossConnectType}</div>
                </div>
                <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                  <span className="text-ink-muted font-sans text-[10px]">Packet Jitter</span>
                  <div className="text-emerald-400 font-semibold mt-1">{selectedVenue.packetJitterNs} ns RMS</div>
                </div>
                <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                  <span className="text-ink-muted font-sans text-[10px]">Uptime SLA</span>
                  <div className="text-sky-400 font-semibold mt-1">{selectedVenue.linkHealthPct}%</div>
                </div>
                <div className="bg-surface-elevated p-2.5 rounded border border-line-subtle">
                  <span className="text-ink-muted font-sans text-[10px]">GPS Coordinates</span>
                  <div className="text-accent font-semibold mt-1">
                    {selectedVenue.latitude.toFixed(3)}, {selectedVenue.longitude.toFixed(3)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: IEEE 1588 Nanosecond PTP Sync */}
        {activeTab === 'PTP_CLOCK' && (
          <div className="space-y-4">
            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <div className="flex flex-wrap items-center justify-between pb-3 border-b border-line-subtle mb-4 gap-2">
                <div>
                  <h2 className="text-sm font-display font-semibold text-ink-primary flex items-center gap-2">
                    <i className="fa-solid fa-satellite-dish text-emerald-400"></i>
                    <span>IEEE 1588-2019 High-Precision Time Protocol (PTP Grandmaster)</span>
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Hardware timestamping at the PHY layer synchronized with GPS-disciplined Rubidium Atomic Oscillators.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {state.clockSync.syncState}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-5 font-mono tabular-nums">
                <div className="bg-surface-elevated p-4 rounded-lg border border-line-subtle">
                  <div className="text-[10px] font-sans uppercase text-ink-muted mb-1">Offset From UTC</div>
                  <div className="text-2xl font-bold text-emerald-400">
                    {state.clockSync.offsetFromUtcNs > 0
                      ? `+${state.clockSync.offsetFromUtcNs}`
                      : state.clockSync.offsetFromUtcNs}{' '}
                    ns
                  </div>
                  <div className="text-[10px] text-ink-muted mt-1">Target: &lt; 5.0 ns threshold</div>
                </div>

                <div className="bg-surface-elevated p-4 rounded-lg border border-line-subtle">
                  <div className="text-[10px] font-sans uppercase text-ink-muted mb-1">Phase Jitter (RMS)</div>
                  <div className="text-2xl font-bold text-sky-400">{state.clockSync.phaseJitterNs} ns</div>
                  <div className="text-[10px] text-ink-muted mt-1">Sub-nanosecond clock stability</div>
                </div>

                <div className="bg-surface-elevated p-4 rounded-lg border border-line-subtle">
                  <div className="text-[10px] font-sans uppercase text-ink-muted mb-1">Frequency Drift</div>
                  <div className="text-2xl font-bold text-accent">{state.clockSync.frequencyDriftPpb} ppb</div>
                  <div className="text-[10px] text-ink-muted mt-1">Parts-per-billion variance</div>
                </div>

                <div className="bg-surface-elevated p-4 rounded-lg border border-line-subtle">
                  <div className="text-[10px] font-sans uppercase text-ink-muted mb-1">Allan Deviation</div>
                  <div className="text-2xl font-bold text-ink-primary">{state.clockSync.allanDeviation.toExponential(1)}</div>
                  <div className="text-[10px] text-ink-muted mt-1">Short-term frequency stability</div>
                </div>
              </div>

              <div className="p-4 bg-surface-elevated rounded-lg border border-line-subtle space-y-3">
                <div className="text-xs font-display font-semibold text-ink-primary flex items-center gap-2">
                  <i className="fa-solid fa-atom text-sky-400"></i>
                  <span>Grandmaster Reference Oscillator Details</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="bg-surface-primary p-3 rounded border border-line-subtle">
                    <div className="text-ink-muted font-sans text-[10px]">Grandmaster Clock ID</div>
                    <div className="text-ink-primary font-semibold mt-1 text-[11px] truncate">{state.clockSync.grandmasterId}</div>
                  </div>
                  <div className="bg-surface-primary p-3 rounded border border-line-subtle">
                    <div className="text-ink-muted font-sans text-[10px]">Oscillator Standard</div>
                    <div className="text-emerald-400 font-semibold mt-1">Rubidium GPSDO (Holdover &gt; 24h)</div>
                  </div>
                  <div className="bg-surface-primary p-3 rounded border border-line-subtle">
                    <div className="text-ink-muted font-sans text-[10px]">Hardware Timestamp Servos</div>
                    <div className="text-accent font-semibold mt-1 flex flex-wrap gap-1">
                      {state.clockSync.correctionServos.map(s => (
                        <span key={s} className="px-1.5 py-0.5 rounded bg-surface-elevated text-[10px]">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Sub-Microsecond Tick-to-Trade Log */}
        {activeTab === 'TICKS' && (
          <div className="space-y-4">
            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <div className="flex flex-wrap items-center justify-between pb-3 border-b border-line-subtle mb-4 gap-3">
                <div>
                  <h2 className="text-sm font-display font-semibold text-ink-primary flex items-center gap-2">
                    <i className="fa-solid fa-stopwatch text-accent"></i>
                    <span>Real-Time Nanosecond Tick-to-Trade Execution Audit</span>
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    End-to-end packet breakdown from Ethernet PHY ingress to matching engine OUCH egress.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={manualSymbol}
                    onChange={e => setManualSymbol(e.target.value)}
                    className="bg-surface-primary text-xs font-mono text-ink-primary border border-line rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-accent"
                  >
                    <option value="BTC/USDT">BTC/USDT</option>
                    <option value="ETH/USDT">ETH/USDT</option>
                    <option value="SOL/USDT">SOL/USDT</option>
                    <option value="BNB/USDT">BNB/USDT</option>
                    <option value="AVAX/USDT">AVAX/USDT</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleInjectTick}
                    className="px-3 py-1.5 text-xs font-semibold bg-accent-soft text-accent border border-accent/40 hover:bg-accent hover:text-black rounded-lg transition whitespace-nowrap shrink-0"
                  >
                    Trigger Packet
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-line-subtle text-[10px] font-sans text-ink-muted uppercase tracking-wider">
                      <th className="py-2.5 px-3">Packet ID</th>
                      <th className="py-2.5 px-3">Symbol</th>
                      <th className="py-2.5 px-3">Ingress PHY</th>
                      <th className="py-2.5 px-3">ITCH Parse</th>
                      <th className="py-2.5 px-3">Risk Gate</th>
                      <th className="py-2.5 px-3">Logic Trigger</th>
                      <th className="py-2.5 px-3">OUCH Egress</th>
                      <th className="py-2.5 px-3 text-accent">Total Latency</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {state.recentTicks.map((tick: TickToTradeRecord) => (
                      <tr key={tick.id} className="hover:bg-surface-subtle/60 transition">
                        <td className="py-2 px-3 text-ink-muted">{tick.id}</td>
                        <td className="py-2 px-3 font-semibold text-ink-primary">{tick.symbol}</td>
                        <td className="py-2 px-3 text-ink-secondary">{tick.ingressTimeNs} ns</td>
                        <td className="py-2 px-3 text-ink-secondary">{tick.bookParseNs} ns</td>
                        <td className="py-2 px-3 text-ink-secondary">{tick.riskGateNs} ns</td>
                        <td className="py-2 px-3 text-ink-secondary">{tick.strategyLogicNs} ns</td>
                        <td className="py-2 px-3 text-ink-secondary">{tick.egressEncodeNs} ns</td>
                        <td className="py-2 px-3 font-bold text-accent">
                          {tick.totalTickToTradeNs} ns
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              tick.action.includes('BUY')
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : tick.action.includes('SELL')
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-sky-500/15 text-sky-400'
                            }`}
                          >
                            {tick.action}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              tick.verdict.includes('TAKER')
                                ? 'bg-accent-soft text-accent'
                                : tick.verdict.includes('MAKER')
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-surface-subtle text-ink-muted'
                            }`}
                          >
                            {tick.verdict}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: Firmware Bitstream Profiles & Register Map */}
        {activeTab === 'FIRMWARE' && (
          <div className="space-y-4">
            <div className="bg-surface-card p-4 rounded-xl border border-line-subtle">
              <div className="flex items-center justify-between pb-3 border-b border-line-subtle mb-4">
                <div>
                  <h2 className="text-sm font-display font-semibold text-ink-primary flex items-center gap-2">
                    <i className="fa-solid fa-code-branch text-sky-400"></i>
                    <span>Hardware FPGA Firmware Bitstream Profiles</span>
                  </h2>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    Hot-reloadable synthesis profiles tailored for ultra-fast sniping, high-throughput quoting, or cross-datacenter arbitrage.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {state.firmwareProfiles.map((profile: FpgaFirmwareProfile) => {
                  const isActive = profile.active;
                  return (
                    <div
                      key={profile.id}
                      className={`p-4 rounded-lg border transition ${
                        isActive
                          ? 'bg-accent-soft border-accent/50'
                          : 'bg-surface-elevated border-line-subtle hover:border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold text-ink-primary">{profile.name}</span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                            isActive ? 'bg-accent/20 text-accent border border-accent/30' : 'bg-surface-primary text-ink-muted'
                          }`}
                        >
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </div>

                      <div className="text-[11px] text-ink-muted mb-3">{profile.description}</div>

                      <div className="space-y-1.5 text-xs font-mono tabular-nums bg-surface-primary p-3 rounded border border-line-subtle mb-4">
                        <div className="flex justify-between">
                          <span className="text-ink-muted font-sans">Target Latency:</span>
                          <span className="text-accent font-semibold">{profile.targetLatencyNs} ns</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted font-sans">Max Active Symbols:</span>
                          <span className="text-sky-400 font-semibold">{profile.maxSymbols} Symbols</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted font-sans">Risk Check Mode:</span>
                          <span className="text-emerald-400 font-semibold">{profile.riskCheckStrictness}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted font-sans">Bitstream File:</span>
                          <span className="text-ink-secondary text-[10px] truncate max-w-[140px]">
                            {profile.hardwareEngineBitstream}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleProfileSelect(profile.id)}
                        disabled={isActive}
                        className={`w-full py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                          isActive
                            ? 'bg-accent/20 text-accent cursor-default'
                            : 'bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line'
                        }`}
                      >
                        <i className={`fa-solid ${isActive ? 'fa-check' : 'fa-upload'}`}></i>
                        <span>{isActive ? 'Current Profile' : 'Hot-Reload Firmware'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
