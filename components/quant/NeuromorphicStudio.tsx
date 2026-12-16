import React, { useState, useEffect, useMemo } from 'react';
import { NeuromorphicState } from '@/types';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface NeuromorphicStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onNavigateMcp?: () => void;
  onNavigateRl?: () => void;
  onNavigateQapo?: () => void;
}

export const NeuromorphicStudio: React.FC<NeuromorphicStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<NeuromorphicState | null>(null);
  const [activeTab, setActiveTab] = useState<'SPIKE_RASTER' | 'SIGNAL_BLOTTER' | 'LOIHI_TOPOLOGY' | 'STDP_PLASTICITY'>('SPIKE_RASTER');
  const [isInjecting, setIsInjecting] = useState<boolean>(false);
  const [selectedChannelFilter, setSelectedChannelFilter] = useState<string>('ALL');

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/v1/neuromorphic/status');
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to fetch neuromorphic status', e);
    }
  };

  const handleInjectBurst = async (intensity: 'LOW' | 'MEDIUM' | 'HIGH' = 'HIGH') => {
    soundService.playClick();
    setIsInjecting(true);
    try {
      const res = await fetch('/api/v1/neuromorphic/burst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intensity }),
      });
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
        soundService.playOrderPlaced();
      }
    } catch {
      soundService.playRiskRejected();
    } finally {
      setIsInjecting(false);
    }
  };

  const handleSelectMode = async (mode: NeuromorphicState['systemMode']) => {
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/neuromorphic/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (data.success && data.state) {
        setState(data.state);
      }
    } catch (e) {
      console.warn('Failed to switch neuromorphic mode', e);
    }
  };

  const handleExportState = () => {
    soundService.playClick();
    if (!state) return;
    const payload = {
      timestamp: new Date().toISOString(),
      systemMode: state.systemMode,
      totalProcessedEvents: state.totalProcessedEvents,
      averageReactionLatencyNs: state.averageReactionLatencyNs,
      powerEfficiencyFactor: state.powerEfficiencyFactor,
      stdpSynapticWeightDrift: state.stdpSynapticWeightDrift,
      cores: state.cores,
      recentSignalsCount: state.liveSignals.length,
      signals: state.liveSignals,
    };
    exportService.exportToJson(`neuromorphic_hft_state_${Date.now()}`, payload);
  };

  const filteredSpikes = useMemo(() => {
    if (!state) return [];
    if (selectedChannelFilter === 'ALL') return state.activeSpikes;
    return state.activeSpikes.filter((s) => s.channel === selectedChannelFilter);
  }, [state, selectedChannelFilter]);

  const neuroControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center bg-surface-card border border-line rounded-lg p-0.5">
        <button
          type="button"
          onClick={() => handleSelectMode('ASYNCHRONOUS_SPIKING')}
          className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono transition-colors duration-150 rounded whitespace-nowrap ${
            state?.systemMode === 'ASYNCHRONOUS_SPIKING'
              ? 'bg-purple-500/15 text-purple-300 font-semibold border border-purple-500/40'
              : 'text-ink-muted hover:text-ink-primary'
          }`}
          title="Asynchronous Spiking on Intel Loihi 2 hardware (sub-100ns latency)"
        >
          Loihi 2 (AER)
        </button>
        <button
          type="button"
          onClick={() => handleSelectMode('SYNCHRONOUS_EMULATION')}
          className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px] font-mono transition-colors duration-150 rounded whitespace-nowrap ${
            state?.systemMode === 'SYNCHRONOUS_EMULATION'
              ? 'bg-surface-elevated text-ink-primary font-semibold'
              : 'text-ink-muted hover:text-ink-primary'
          }`}
          title="Synchronous CPU Clock Emulation baseline (~1.45 microseconds)"
        >
          CPU Clock (1.45µs)
        </button>
      </div>

      <button
        type="button"
        onClick={() => handleInjectBurst('HIGH')}
        disabled={isInjecting}
        className="min-h-[36px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1 text-xs font-mono bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/50 rounded transition-colors duration-150 disabled:opacity-50 whitespace-nowrap"
        title="Inject real-time high-velocity L3 order book event burst"
      >
        <i className="fa-solid fa-bolt text-[10px]" aria-hidden="true"></i>
        <span>{isInjecting ? 'Injecting...' : 'Inject L3 Burst'}</span>
      </button>

      <button
        type="button"
        onClick={handleExportState}
        className="min-h-[36px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-primary border border-line rounded transition-colors duration-150 whitespace-nowrap"
        title="Export Neuromorphic hardware telemetry to JSON"
      >
        <i className="fa-solid fa-download text-[10px]" aria-hidden="true"></i>
        <span>Export</span>
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary select-none overflow-hidden font-sans">
      {!embedded && (
        <>
          <header className="shrink-0 px-4 sm:px-5 py-3 border-b border-line-subtle bg-surface-elevated flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary flex items-center gap-2">
                <i className="fa-solid fa-bolt-lightning text-purple-400 text-xs" aria-hidden="true"></i>
                <span>Neuromorphic Event-Driven HFT &amp; Spiking Neural Network</span>
              </h1>
              <span className="text-xs font-mono text-ink-muted">
                Intel Loihi 2 · AER
              </span>
              <span className="text-xs font-mono text-emerald-400">
                Clockless Mesh Active
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {neuroControls}

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono bg-accent-soft hover:bg-accent/20 text-accent border border-accent/40 rounded transition-colors duration-150"
                >
                  Terminal F1
                </button>
              )}

              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono bg-surface-card hover:bg-surface-subtle text-ink-secondary border border-line rounded transition-colors duration-150"
                >
                  Close
                </button>
              )}
            </div>
          </header>

          <section className="shrink-0 px-4 sm:px-5 py-2.5 bg-surface-elevated/50 border-b border-line-subtle grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Reaction Latency</div>
              <div className="text-sm font-semibold text-purple-400 mt-0.5">
                {state?.averageReactionLatencyNs ?? 78}
                <span className="text-[10px] text-ink-muted ml-1">ns</span>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Power Efficiency</div>
              <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                {state?.powerEfficiencyFactor ?? 142.5}x
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">L3 Events Ingested</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">
                {state ? state.totalProcessedEvents.toLocaleString() : '14,829,000'}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">STDP Plastic Drift</div>
              <div className="text-sm font-semibold text-cyan-400 mt-0.5">
                +{state?.stdpSynapticWeightDrift ?? 0.042} Δw
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Active Neurons</div>
              <div className="text-sm font-semibold text-ink-primary mt-0.5">
                {state ? state.cores.reduce((acc, c) => acc + c.activeNeuronCount, 0).toLocaleString() : '2,560'}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-sans text-ink-muted tracking-wider uppercase">Synaptic Mesh</div>
              <div className="text-sm font-semibold text-amber-400 mt-0.5">
                {state ? (state.cores.reduce((acc, c) => acc + c.synapseCount, 0) / 1000000).toFixed(2) : '3.67'}M
              </div>
            </div>
          </section>
        </>
      )}

      {/* Navigation Tabs + Embedded Controls */}
      <nav className="shrink-0 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-surface-elevated/40 text-xs font-mono">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'SPIKE_RASTER', icon: 'fa-braille', label: 'AER Spike Raster Plot' },
            { id: 'SIGNAL_BLOTTER', icon: 'fa-list-check', label: 'Sub-Microsecond Signal Blotter' },
            { id: 'LOIHI_TOPOLOGY', icon: 'fa-microchip', label: 'Intel Loihi 2 Mesh Topology' },
            { id: 'STDP_PLASTICITY', icon: 'fa-chart-line', label: 'STDP Plasticity Curve' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(tab.id as any);
              }}
              className={`min-h-[44px] sm:min-h-0 py-2.5 transition-colors duration-150 border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-purple-400 text-purple-400 font-medium'
                  : 'border-transparent text-ink-muted hover:text-ink-primary'
              }`}
            >
              <i className={`fa-solid ${tab.icon} text-[10px]`} aria-hidden="true"></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {embedded && <div className="py-1.5">{neuroControls}</div>}
      </nav>

      {/* Main Studio Viewport */}
      <main className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto">
        {!state ? (
          <InstantLoader
            variant="foundry"
            rows={5}
            message="Synchronizing Intel Loihi 2 AER Mesh..."
            subtext="Streaming clockless spike events, LIF neuron potentials, and STDP synaptic weights"
          />
        ) : (
          <>
            {activeTab === 'SPIKE_RASTER' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-network-wired text-purple-400 text-xs" aria-hidden="true"></i>
                      <span>Real-Time Spiking Raster Plot (AER Asynchronous Representation)</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Action potentials firing when Leaky Integrate-and-Fire (LIF) membrane potentials exceed V_th = 20.0 mV.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-ink-muted">Event Channel:</span>
                    <select
                      value={selectedChannelFilter}
                      onChange={(e) => setSelectedChannelFilter(e.target.value)}
                      className="min-h-[44px] sm:min-h-0 px-2.5 py-1 bg-surface-elevated border border-line rounded text-ink-primary text-xs focus:outline-none focus:border-purple-400"
                    >
                      <option value="ALL">All Channels ({state.activeSpikes.length})</option>
                      <option value="BID_DEPTH_SPIKE">Bid Depth Spikes</option>
                      <option value="ASK_DEPTH_SPIKE">Ask Depth Spikes</option>
                      <option value="SWEEP_PRESSURE">Aggressive Sweeps</option>
                      <option value="CANCEL_BURST">Cancellation Bursts</option>
                      <option value="MOTOR_PULL_QUOTE">Motor: Pull Quote</option>
                      <option value="MOTOR_AGGRESSIVE_TAKE">Motor: Aggressive Take</option>
                    </select>
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-mono text-ink-muted border-b border-line-subtle pb-2">
                    <span className="uppercase text-[10px] tracking-wider">
                      Neuron Array Index (0 - 255) vs Asynchronous Time (ns offset)
                    </span>
                    <div className="flex flex-wrap items-center gap-4 text-[11px]">
                      <span className="text-sky-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-sky-400" /> Sensory Input (AER)
                      </span>
                      <span className="text-purple-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-purple-400" /> Recurrent LOB Layer
                      </span>
                      <span className="text-emerald-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-emerald-400" /> Motor Execution Output
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full h-72 bg-surface-primary border border-line-subtle rounded overflow-hidden p-2">
                    <svg className="w-full h-full" viewBox="0 0 800 240" preserveAspectRatio="none">
                      {[60, 120, 180].map((y, i) => (
                        <line key={i} x1="0" y1={y} x2="800" y2={y} stroke="currentColor" className="text-line-subtle" strokeDasharray="3 3" />
                      ))}
                      {[200, 400, 600].map((x, i) => (
                        <line key={i} x1={x} y1="0" x2={x} y2="240" stroke="currentColor" className="text-line-subtle" strokeDasharray="3 3" />
                      ))}

                      {filteredSpikes.map((spike, idx) => {
                        const x = (idx / Math.max(1, filteredSpikes.length)) * 760 + 20;
                        const y = 220 - (spike.neuronIndex / 256) * 200;
                        const color =
                          spike.layer === 'MOTOR_EXECUTION'
                            ? '#10b981'
                            : spike.layer === 'RECURRENT_INTERMEDIATE'
                            ? '#c084fc'
                            : '#38bdf8';

                        return (
                          <g key={spike.id}>
                            <circle cx={x} cy={y} r="3" fill={color} opacity="0.9" />
                            <line x1={x} y1={y - 5} x2={x} y2={y + 5} stroke={color} strokeWidth="1.5" />
                          </g>
                        );
                      })}
                    </svg>

                    <div className="hidden sm:block absolute top-2 left-3 text-[10px] font-mono text-ink-muted bg-surface-card/90 px-2 py-0.5 rounded border border-line-subtle">
                      Neuron #255 (Sensory Inflow)
                    </div>
                    <div className="hidden sm:block absolute bottom-2 left-3 text-[10px] font-mono text-ink-muted bg-surface-card/90 px-2 py-0.5 rounded border border-line-subtle">
                      Neuron #0 (Motor Output)
                    </div>
                    <div className="hidden sm:block absolute bottom-2 right-3 text-[10px] font-mono tabular-nums text-purple-400 bg-surface-card/90 px-2 py-0.5 rounded border border-purple-500/40">
                      Sparse Arrival Rate: ~485 Hz / neuron
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono tabular-nums">
                      <thead className="bg-surface-elevated border-b border-line-subtle text-ink-muted text-[10px] uppercase tracking-wider">
                        <tr>
                          <th className="px-3 py-2">Event ID</th>
                          <th className="px-3 py-2">Neuron Index</th>
                          <th className="px-3 py-2">Layer</th>
                          <th className="px-3 py-2">Channel</th>
                          <th className="px-3 py-2">Membrane Potential</th>
                          <th className="px-3 py-2">Timestamp (AER)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle">
                        {filteredSpikes.slice(0, 8).map((spk) => (
                          <tr key={spk.id} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                            <td className="px-3 py-2 text-ink-primary font-medium">{spk.id}</td>
                            <td className="px-3 py-2 text-cyan-400">Neuron #{spk.neuronIndex}</td>
                            <td className="px-3 py-2 text-ink-secondary text-[11px]">{spk.layer}</td>
                            <td className="px-3 py-2 font-medium text-purple-300">{spk.channel}</td>
                            <td className="px-3 py-2 text-emerald-400">{spk.potentialMv} mV</td>
                            <td className="px-3 py-2 text-ink-muted text-[11px]">{spk.timestampNs} ns</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'SIGNAL_BLOTTER' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-list-check text-purple-400 text-xs" aria-hidden="true"></i>
                      <span>Sub-Microsecond Neuromorphic Signal Blotter</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Decisions generated by motor neurons in &lt; 100 nanoseconds, preempting predatory sweeps.
                    </p>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-ink-muted">
                    <span>Active Signals: </span>
                    <span className="text-ink-primary font-semibold">{state.liveSignals.length} recorded</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {state.liveSignals.map((sig) => (
                    <div
                      key={sig.signalId}
                      className="p-4 bg-surface-card border border-line rounded-xl hover:border-purple-500/50 transition-colors duration-150 space-y-2 text-xs font-mono tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-ink-primary font-semibold">{sig.signalId}</span>
                          <span className="text-ink-muted">·</span>
                          <span className="text-cyan-400 font-medium">{sig.symbol}</span>
                          <span className="text-ink-muted">·</span>
                          <span className="text-purple-300 font-semibold uppercase">{sig.action.replace(/_/g, ' ')}</span>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-emerald-400 font-semibold">{sig.reactionLatencyNs} ns reaction</span>
                          <span className="text-ink-muted">{new Date(sig.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-ink-muted pt-1">
                        <div>
                          <span>Confidence: </span>
                          <span className="text-ink-primary font-medium">{sig.confidencePct}%</span>
                        </div>
                        <div>
                          <span>Adverse Selection Avoided: </span>
                          <span className="text-emerald-400 font-medium">+{sig.adverseSelectionPreventedBps} bps</span>
                        </div>
                        <div>
                          <span>Firing Motor Ensemble: </span>
                          <span className="text-ink-secondary font-medium">{sig.firingNeuronCount} neurons</span>
                        </div>
                        <div>
                          <span>Hardware: </span>
                          <span className="text-purple-300">Intel Loihi 2 Asynch</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'LOIHI_TOPOLOGY' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-microchip text-purple-400 text-xs" aria-hidden="true"></i>
                      <span>Intel Loihi 2 Superconducting Neuromorphic Mesh Specifications</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      On-chip asynchronous neuromorphic cores processing Level-3 tick events without synchronous global clocks.
                    </p>
                  </div>

                  <div className="text-xs font-mono text-emerald-400 font-medium">
                    {state.cores.length} Cores Online
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {state.cores.map((core) => (
                    <div key={core.coreId} className="bg-surface-card border border-line rounded-xl p-5 space-y-3 font-mono tabular-nums text-xs">
                      <div className="border-b border-line-subtle pb-2 flex justify-between items-center">
                        <span className="text-ink-primary font-semibold text-xs">{core.coreId}</span>
                        <span className="text-purple-400 text-[10px]">{core.architecture}</span>
                      </div>

                      <div className="space-y-2 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Active Neurons:</span>
                          <span className="text-ink-primary">{core.activeNeuronCount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Synapses:</span>
                          <span className="text-ink-primary">{core.synapseCount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Decay Constant (τ_m):</span>
                          <span className="text-cyan-400">{core.leakTimeConstantTauMs} ms</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Firing Threshold (V_th):</span>
                          <span className="text-amber-400">{core.thresholdVoltageMv} mV</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">STDP Learning Rate (η):</span>
                          <span className="text-purple-300">{core.stdpLearningRate}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Sub-Microsecond Latency:</span>
                          <span className="text-emerald-400 font-semibold">{core.subMicrosecondLatencyNs} ns</span>
                        </div>
                        <div className="flex justify-between border-t border-line-subtle pt-2">
                          <span className="text-ink-muted">Power Dissipation:</span>
                          <span className="text-ink-primary font-semibold">{core.powerDissipationMilliwatts} mW</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'STDP_PLASTICITY' && (
              <div className="space-y-4 max-w-7xl mx-auto">
                <div className="bg-surface-card border border-line rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-primary tracking-tight flex items-center gap-2">
                      <i className="fa-solid fa-chart-line text-purple-400 text-xs" aria-hidden="true"></i>
                      <span>Spike-Timing-Dependent Plasticity (STDP) Learning Curve</span>
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      On-chip synaptic adaptation without backpropagation: causal pre-before-post timing potentiates (+Δw), anti-causal depresses (-Δw).
                    </p>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-cyan-400">
                    <span>Plastic Learning Rate η = 0.015</span>
                  </div>
                </div>

                <div className="bg-surface-card border border-line rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-mono text-ink-muted border-b border-line-subtle pb-2">
                    <span className="uppercase text-[10px] tracking-wider">Synaptic Weight Delta Δw vs Timing Δt = t_post - t_pre</span>
                    <div className="flex flex-wrap items-center gap-4 text-[11px]">
                      <span className="text-emerald-400 flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-emerald-400" /> Long-Term Potentiation (LTP)
                      </span>
                      <span className="text-rose-400 flex items-center gap-1.5">
                        <span className="w-2.5 h-0.5 bg-rose-400" /> Long-Term Depression (LTD)
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full h-64 bg-surface-primary border border-line-subtle rounded overflow-hidden">
                    <svg className="w-full h-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                      <line x1="300" y1="0" x2="300" y2="240" stroke="currentColor" className="text-line" strokeWidth="1.5" />
                      <line x1="0" y1="120" x2="600" y2="120" stroke="currentColor" className="text-line" strokeWidth="1.5" />

                      <path
                        d="M 50,121 Q 200,123 270,140 Q 295,155 299,220"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="2.5"
                      />

                      <path
                        d="M 301,20 Q 305,85 330,100 Q 400,117 550,119"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2.5"
                      />
                    </svg>

                    <div className="hidden sm:block absolute top-4 right-6 text-[10px] font-mono text-emerald-400 bg-surface-card/90 px-2 py-0.5 rounded border border-emerald-500/30">
                      Causal Preemption: Reinforces winning cancel signals
                    </div>
                    <div className="hidden sm:block absolute bottom-4 left-6 text-[10px] font-mono text-rose-400 bg-surface-card/90 px-2 py-0.5 rounded border border-rose-500/30">
                      Anti-Causal Pruning: Suppresses false cancellations
                    </div>
                  </div>

                  <div className="flex justify-between text-[10px] font-mono text-ink-muted">
                    <span>Δt &lt; 0 (Anti-causal post-pre)</span>
                    <span>Δt = 0 (Coincident tick)</span>
                    <span>Δt &gt; 0 (Causal pre-post)</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
