import React, { useState, useEffect } from 'react';
import { WorkspacePreset, InterfaceDensity } from '@/types';
import { soundService } from '@/services/system/soundService';

interface WorkspaceToolbarProps {
  currentPreset: WorkspacePreset;
  onSelectPreset: (preset: WorkspacePreset) => void;
  density: InterfaceDensity;
  onToggleDensity: () => void;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  onOpenRiskModal?: () => void;
}

const PRESETS: { id: WorkspacePreset; label: string; title: string }[] = [
  { id: 'CLASSIC', label: 'Classic', title: 'Balanced 3-column trading terminal' },
  { id: 'SCALPER', label: 'DOM Ladder', title: 'High-speed DOM ladder & execution dock' },
  { id: 'ANALYST', label: 'Analyst', title: 'Maximized candlestick chart canvas' },
  { id: 'ORDER_FLOW', label: 'Order Flow', title: 'Microstructure depth & order book split' },
];

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  currentPreset,
  onSelectPreset,
  density,
  onToggleDensity,
  isZenMode,
  onToggleZenMode,
  onOpenRiskModal,
}) => {
  const [isAudioMuted, setIsAudioMuted] = useState(soundService.getIsMuted());

  useEffect(() => {
    setIsAudioMuted(soundService.getIsMuted());
  }, []);

  const handleAudioToggle = () => {
    const muted = soundService.toggleMute();
    setIsAudioMuted(muted);
  };

  return (
    <div className="bg-surface-elevated border-b border-line-subtle px-3 py-1 flex items-center justify-between text-xs select-none shrink-0 gap-2">
      <div className="flex items-center gap-1 p-0.5 rounded-md bg-surface-primary border border-line-subtle overflow-x-auto custom-scrollbar">
        {PRESETS.map((p) => {
          const isActive = currentPreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                onSelectPreset(p.id);
              }}
              className={`px-2.5 py-1 rounded font-medium text-xs transition-colors shrink-0 whitespace-nowrap ${
                isActive
                  ? 'bg-surface-card text-accent font-semibold shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
              title={p.title}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleDensity();
          }}
          className="px-2.5 py-1 rounded-md bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs font-medium transition-colors whitespace-nowrap"
          title={`Toggle Interface Density: ${density}`}
        >
          {density === 'COMPACT' ? 'Compact' : 'Standard'}
        </button>

        <button
          type="button"
          onClick={handleAudioToggle}
          className={`w-8 h-7 rounded-md border transition-colors text-xs flex items-center justify-center ${
            !isAudioMuted
              ? 'bg-accent-soft text-accent border-accent/30'
              : 'bg-surface-card text-ink-muted hover:text-ink-primary border-line'
          }`}
          title={!isAudioMuted ? 'Acoustic chimes: ON' : 'Acoustic chimes: MUTED'}
        >
          <i className={`fa-solid ${!isAudioMuted ? 'fa-volume-high' : 'fa-volume-xmark'}`}></i>
        </button>

        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleZenMode();
          }}
          className={`w-8 h-7 rounded-md border transition-colors text-xs flex items-center justify-center ${
            isZenMode
              ? 'bg-accent text-black border-accent'
              : 'bg-surface-card text-ink-muted hover:text-ink-primary border-line'
          }`}
          title={isZenMode ? 'Exit Focus Mode' : 'Chart Focus Mode'}
        >
          <i className={`fa-solid ${isZenMode ? 'fa-minimize' : 'fa-maximize'}`}></i>
        </button>

        {onOpenRiskModal && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenRiskModal();
            }}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary hover:text-ink-primary text-xs font-medium transition-colors whitespace-nowrap"
            title="Configure Pre-Trade Risk Bands & Collars"
          >
            <i className="fa-solid fa-shield-halved text-accent text-[11px]"></i>
            <span>Risk Guard</span>
          </button>
        )}
      </div>
    </div>
  );
};
