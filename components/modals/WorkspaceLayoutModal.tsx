import React, { useState } from 'react';
import { SavedWorkspaceLayout, WorkspacePreset, InterfaceDensity, ColorTheme } from '@/types';
import { themeService } from '@/services/system/themeService';
import { soundService } from '@/services/system/soundService';

interface WorkspaceLayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPreset?: WorkspacePreset;
  currentDensity?: InterfaceDensity;
  currentTheme: ColorTheme;
  symbol?: string;
  onApplyLayout: (layout: SavedWorkspaceLayout) => void;
}

export const WorkspaceLayoutModal: React.FC<WorkspaceLayoutModalProps> = ({
  isOpen,
  onClose,
  currentPreset = 'CLASSIC',
  currentDensity = 'STANDARD',
  currentTheme,
  symbol = 'BTCUSDT',
  onApplyLayout,
}) => {
  const [layouts, setLayouts] = useState<SavedWorkspaceLayout[]>(() => themeService.getSavedLayouts());
  const [activeLayoutId, setActiveLayoutId] = useState<string | null>(() => themeService.getActiveLayoutId());
  const [newLayoutName, setNewLayoutName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const refreshLayouts = () => {
    setLayouts(themeService.getSavedLayouts());
    setActiveLayoutId(themeService.getActiveLayoutId());
  };

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLayoutName.trim()) return;

    soundService.playSubmit();
    const created = themeService.saveLayout({
      name: newLayoutName.trim(),
      preset: (currentPreset as WorkspacePreset) || 'CLASSIC',
      density: (currentDensity as InterfaceDensity) || 'STANDARD',
      theme: currentTheme,
      symbol,
      indicators: { vol: true, ma: true, ema: true, bb: false, rsi: true, macd: false },
      features: {
        volumeProfile: true,
        ordersOnChart: true,
        brackets: true,
        rightPanelMode: 'DOM_LADDER',
      },
    });

    setNewLayoutName('');
    setIsSaving(false);
    refreshLayouts();
    onApplyLayout(created);
  };

  const handleLoad = (layout: SavedWorkspaceLayout) => {
    soundService.playClick();
    themeService.setActiveLayoutId(layout.id);
    setActiveLayoutId(layout.id);
    onApplyLayout(layout);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundService.playClick();
    themeService.deleteLayout(id);
    refreshLayouts();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-surface-card border border-line rounded-xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Workspace layouts"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between bg-surface-elevated">
          <div>
            <h2 className="font-display text-lg font-bold text-ink-primary tracking-tight">
              Saved Workspace Layouts
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Save and sync multi-panel trading desk presets across sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workspace layouts"
            className="w-9 h-9 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-muted hover:text-ink-primary flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col gap-4 max-h-[65vh] overflow-y-auto custom-scrollbar">
          {!isSaving ? (
            <button
              type="button"
              onClick={() => setIsSaving(true)}
              className="w-full min-h-[42px] px-4 rounded-lg border border-dashed border-accent/60 hover:border-accent bg-accent-soft text-accent text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-plus text-xs" aria-hidden="true"></i>
              <span>Save Current Layout Preset</span>
            </button>
          ) : (
            <form
              onSubmit={handleSaveCurrent}
              className="bg-surface-elevated p-3.5 rounded-lg border border-accent/40 flex flex-col gap-2.5 animate-fadeIn"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-ink-primary">
                <span>Save New Workspace Profile</span>
                <button
                  type="button"
                  onClick={() => setIsSaving(false)}
                  className="text-ink-muted hover:text-ink-primary text-xs"
                >
                  Cancel
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Layout Name (e.g., Dual Scalper & VPVR)"
                  value={newLayoutName}
                  onChange={(e) => setNewLayoutName(e.target.value)}
                  autoFocus
                  className="flex-1 bg-surface-primary border border-line rounded-lg text-xs px-3 min-h-[38px] text-ink-primary focus:outline-none focus:border-accent placeholder-ink-muted"
                />
                <button
                  type="submit"
                  disabled={!newLayoutName.trim()}
                  className="px-4 min-h-[38px] bg-accent text-black text-xs font-semibold rounded-lg hover:brightness-110 disabled:opacity-40 transition-colors"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {/* List of Layouts */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted font-mono">
              Saved Profiles ({layouts.length})
            </span>

            {layouts.map((l) => {
              const isActive = activeLayoutId === l.id;
              return (
                <div
                  key={l.id}
                  className={`rounded-lg border transition-colors flex items-center justify-between group ${
                    isActive
                      ? 'border-accent bg-surface-elevated'
                      : 'border-line-subtle bg-surface-elevated/60 hover:bg-surface-elevated hover:border-line'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoad(l)}
                    className="flex-1 flex items-center gap-3 p-3.5 text-left min-w-0"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                        isActive
                          ? 'bg-accent text-black'
                          : 'bg-surface-card border border-line text-ink-muted group-hover:text-ink-primary'
                      }`}
                    >
                      <i className="fa-solid fa-desktop"></i>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-ink-primary group-hover:text-accent transition-colors truncate">
                          {l.name}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-mono font-semibold text-accent">
                            · Active
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-ink-muted font-mono">
                        <span>Preset: {l.preset}</span>
                        <span>·</span>
                        <span>Density: {l.density}</span>
                        <span>·</span>
                        <span>Theme: {l.theme}</span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 pr-3 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleDelete(l.id, e)}
                      className="w-8 h-8 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-rose-500/15 text-ink-muted hover:text-rose-400 text-xs"
                      title="Delete profile"
                      aria-label={`Delete ${l.name}`}
                    >
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                    <i className="fa-solid fa-chevron-right text-[11px] text-ink-muted group-hover:text-accent" aria-hidden="true"></i>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-surface-elevated border-t border-line-subtle flex items-center justify-between text-xs text-ink-muted">
          <span>Stores panel arrangements, density & indicator presets.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[34px] rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-primary font-medium transition-colors text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
